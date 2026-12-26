"""
VisOra Neural Identity Engine v3.5 — Free Hugging Face Spaces (Gradio SDK) Entrypoint.
Runs the complete VisOra FastAPI + Direct-ONNX + FAISS + WebSocket engine on port 7860
inside Hugging Face's FREE Gradio Space runtime (2 vCPU, 16 GB RAM, $0/month).

All VisOra API & WebSocket endpoints remain live at their exact paths:
  - GET  /health
  - GET  /api/v1/health
  - POST /api/v1/enroll, /api/v1/enroll/batch, /api/v1/audit/frame, /api/v1/audit/tiled
  - WS   /api/v1/ws/audit/{session_id}
A live status dashboard is also mounted at /ui.
"""

import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
if ROOT_DIR.name == "engine":
    ROOT_DIR = ROOT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

os.environ.setdefault("PORT", "7860")
os.environ.setdefault("VISORA_ENGINE_HOST", "0.0.0.0")
os.environ.setdefault("VISORA_ENGINE_PORT", "7860")
os.environ.setdefault("VISORA_MODEL_NAME", "buffalo_s")

# Download & verify SCRFD + ArcFace 512D + Dual-Scale MiniFASNet ONNX weights before booting API
from engine.scripts.prepare_models import prepare

prepare(os.getenv("VISORA_MODEL_NAME", "buffalo_s"))

import uvicorn
from engine.main import app as visora_app
from engine.core.config import config
from engine.core.vector_store import vector_store

# Mount a lightweight Gradio status panel at /ui without disturbing FastAPI /, /health, or /api/v1/*
try:
    import gradio as gr

    def _get_live_status():
        stats = vector_store.get_stats()
        return {
            "engine": config.APP_NAME,
            "version": config.VERSION,
            "model": config.MODEL_NAME,
            "providers": config.EXECUTION_PROVIDERS,
            "enrolled_vectors": stats["total_enrolled"],
            "unique_students": stats["unique_students"],
            "status": "ONLINE",
        }

    with gr.Blocks(title="VisOra Neural Identity Engine v3.5") as status_ui:
        gr.Markdown(
            "# VisOra Neural Identity Engine v3.5\n"
            "**Status:** Online on Hugging Face Spaces (Direct-ONNX SCRFD + ArcFace 512D + MiniFASNet + FAISS)\n\n"
            "- Health Probe: `/health`\n"
            "- OpenAPI Docs: `/docs`\n"
            "- Live Biometric WebSocket: `/api/v1/ws/audit/{session_id}`"
        )
        out = gr.JSON(label="Live Engine Telemetry", value=_get_live_status)
        gr.Button("Refresh Telemetry").click(fn=_get_live_status, outputs=out)

    gr.mount_gradio_app(visora_app, status_ui, path="/ui")
except Exception as gr_err:
    print(f"[*] Gradio status panel mount skipped ({gr_err}); running pure FastAPI on port 7860.")

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(visora_app, host="0.0.0.0", port=port, reload=False, access_log=True)
