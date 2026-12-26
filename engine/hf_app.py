"""
VisOra Neural Identity Engine v3.5 — Free Hugging Face Spaces (Gradio 6 SDK) Entrypoint.
Boots via native Gradio `demo.launch(ssr_mode=False, prevent_thread_lock=True)` so
Hugging Face's managed `sdk: gradio` runtime (2 vCPU, 16 GB RAM, $0/month) stays
100% healthy with zero Node SSR port conflicts, while attaching every VisOra FastAPI
HTTP & WebSocket route directly onto Gradio's underlying FastAPI `App` ahead of
Gradio's catch-all routes:
  - GET  /                   (Gradio live status dashboard)
  - GET  /health             (VisOra health probe)
  - GET  /ready              (VisOra readiness probe)
  - GET  /api/v1/health      (VisOra engine & FAISS telemetry)
  - POST /api/v1/enroll, /api/v1/enroll/batch, /api/v1/enroll/vectors
  - POST /api/v1/audit/session/create, /api/v1/audit/frame, /api/v1/audit/tiled
  - WS   /api/v1/ws/audit/{session_id}
"""

import atexit
import gc
import os
import signal
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
if ROOT_DIR.name == "engine":
    ROOT_DIR = ROOT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

# Prevent Gradio 5/6 Node SSR worker from spawning and colliding with port 7860
os.environ["GRADIO_SSR_MODE"] = "false"
os.environ.setdefault("VISORA_ENGINE_HOST", "0.0.0.0")
os.environ.setdefault("VISORA_MODEL_NAME", "buffalo_s")

# 1. Download & verify SCRFD + ArcFace 512D + Dual-Scale MiniFASNet ONNX weights
from engine.scripts.prepare_models import prepare

prepare(os.getenv("VISORA_MODEL_NAME", "buffalo_s"))

# 2. Initialize VisOra Neural Pipeline, FAISS store, PAD & FastAPI router
import numpy as np
from engine.core.config import config
from engine.core.pipeline import pipeline
from engine.core.vector_store import vector_store
from engine.core.scheduler import schedule_manager
from engine.core.auditor import session_manager
from engine.core.camera_worker import camera_manager
from engine.core.liveness import passive_pad_analyzer
from engine.api.routes import router as api_router
from engine.main import app as visora_app, root_health, readiness_probe


def _warmup_models():
    stats = vector_store.get_stats()
    print("\n============================================================", flush=True)
    print(f"  {config.APP_NAME} v{config.VERSION} [{config.ENGINE_CODENAME}]", flush=True)
    print(f"  {config.PATENT_REF}", flush=True)
    print(f"  Profile: {config.MODEL_NAME} ({config.PROFILE.det_file} + {config.PROFILE.rec_file})", flush=True)
    print(f"  Providers: {config.EXECUTION_PROVIDERS} | ORT Threads: {config.ORT_INTRA_OP_THREADS}", flush=True)
    print(f"  Neural PAD: {[m['name'] for m in passive_pad_analyzer.neural_models] or ['Physics-Only']}", flush=True)
    print(f"  FAISS Index: {stats['total_enrolled']} vectors ({stats['unique_students']} unique students)", flush=True)
    print("============================================================\n", flush=True)
    try:
        dummy = np.zeros((320, 320, 3), dtype=np.uint8)
        pipeline.detect_faces(dummy, allow_low_light_fallback=False)
        pipeline.recognizer.extract_batch([np.zeros((112, 112, 3), dtype=np.uint8)])
        print("[+] Direct-ONNX detector & batched recognizer warm-up completed.", flush=True)
    except Exception as warmup_err:
        print(f"[*] Warm-up note: {warmup_err}", flush=True)


def _graceful_cleanup():
    try:
        camera_manager.stop_all()
        vector_store.save()
        session_manager.persist_history()
        if hasattr(schedule_manager, "scheduler") and schedule_manager.scheduler.running:
            schedule_manager.scheduler.shutdown(wait=False)
        gc.collect()
    except Exception:
        pass


def _attach_visora_routes(target_app, port: int):
    """Register all VisOra HTTP + WebSocket routes and prepend them ahead of Gradio's catch-all routes."""
    before_count = len(target_app.router.routes)
    target_app.include_router(api_router)
    target_app.add_api_route("/health", root_health, methods=["GET"])
    target_app.add_api_route("/ready", readiness_probe, methods=["GET"])
    added_routes = target_app.router.routes[before_count:]
    target_app.router.routes[:] = added_routes + target_app.router.routes[:before_count]
    print(
        f"[+] Attached {len(added_routes)} route entries "
        f"(api_router has {len(api_router.routes)} endpoints) to Gradio server.",
        flush=True,
    )
    # Self-verify live /api/v1/health route immediately
    try:
        import urllib.request
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/v1/health", timeout=5) as resp:
            print(f"[+] Live self-check GET /api/v1/health -> HTTP {resp.status}", flush=True)
    except Exception as probe_err:
        print(f"[!] Live self-check GET /api/v1/health warning: {probe_err}", flush=True)


def _build_gradio_blocks():
    import gradio as gr

    def _get_live_status():
        stats = vector_store.get_stats()
        return {
            "engine": config.APP_NAME,
            "version": config.VERSION,
            "patent": config.PATENT_REF,
            "model": config.MODEL_NAME,
            "providers": config.EXECUTION_PROVIDERS,
            "enrolled_vectors": stats["total_enrolled"],
            "unique_students": stats["unique_students"],
            "status": "ONLINE",
        }

    with gr.Blocks() as demo:
        gr.Markdown(
            "# VisOra Neural Identity Engine v3.5\n"
            "**Status:** Online (Direct-ONNX SCRFD + ArcFace 512D + Dual-Scale MiniFASNet + FAISS)\n\n"
            "- Health Probe: `/health` and `/api/v1/health`\n"
            "- Biometric API: `/api/v1/*`"
        )
        telemetry = gr.JSON(label="Live Engine Telemetry", value=_get_live_status)
        gr.Button("Refresh Telemetry").click(fn=_get_live_status, outputs=telemetry)

    return demo


def main():
    atexit.register(_graceful_cleanup)
    port = int(os.getenv("GRADIO_SERVER_PORT") or os.getenv("PORT") or "7860")
    print(
        f"[*] Booting VisOra on port={port} (SPACE_ID={os.getenv('SPACE_ID', 'local')}, "
        f"SPACES_ZERO_GPU={os.getenv('SPACES_ZERO_GPU', 'false')}, "
        f"GRADIO_SSR_MODE={os.getenv('GRADIO_SSR_MODE')})",
        flush=True,
    )

    try:
        import gradio as gr  # noqa: F401
        use_gradio = True
    except ImportError:
        use_gradio = False

    if use_gradio:
        _warmup_models()
        demo = _build_gradio_blocks()

        def _handle_sigterm(signum, frame):
            print(f"[*] Received signal {signum}; shutting down VisOra cleanly...", flush=True)
            demo.is_running = False

        signal.signal(signal.SIGTERM, _handle_sigterm)
        signal.signal(signal.SIGINT, _handle_sigterm)

        launch_kwargs = {
            "server_name": "0.0.0.0",
            "server_port": port,
            "prevent_thread_lock": True,
            "share": False,
        }
        # Disable Gradio 5/6 Node SSR mode cleanly if supported by installed Gradio version
        try:
            import inspect
            sig = inspect.signature(demo.launch)
            if "ssr_mode" in sig.parameters:
                launch_kwargs["ssr_mode"] = False
        except Exception:
            pass

        launch_result = demo.launch(**launch_kwargs)
        gradio_app = getattr(demo, "app", None)
        if gradio_app is None and isinstance(launch_result, tuple) and len(launch_result) > 0:
            gradio_app = launch_result[0]
        if gradio_app is None or not hasattr(gradio_app, "router"):
            raise RuntimeError(f"Gradio launched without exposing FastAPI app instance (got {type(gradio_app)}).")

        _attach_visora_routes(gradio_app, port)
        print(f"[+] VisOra Neural Identity Engine live inside Gradio on http://0.0.0.0:{port}", flush=True)
        demo.block_thread()
    else:
        import uvicorn
        print(f"[*] Gradio not installed locally; launching standalone FastAPI on 0.0.0.0:{port}...", flush=True)
        uvicorn.run(visora_app, host="0.0.0.0", port=port, reload=False, access_log=True)


if __name__ == "__main__":
    main()
