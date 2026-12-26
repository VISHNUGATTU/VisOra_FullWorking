"""
VisOra Neural Identity Engine v3.0 — Production FastAPI Service Entrypoint.
Direct Pure-ONNX Runtime (SCRFD + Batched ArcFace 512D) + FAISS IDSelector +
WBF Adaptive Tiling + LK-ByteTrack Optical Tracking + Multi-ROI POS/CHROM rPPG +
Instant Passive PAD + Calibrated Multi-Sensor Fusion + Full-Duplex WebSockets.
"""

import gc
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

import numpy as np
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from engine.core.config import config
from engine.core.pipeline import pipeline
from engine.core.vector_store import vector_store
from engine.core.scheduler import schedule_manager
from engine.core.auditor import session_manager
from engine.core.camera_worker import camera_manager
from engine.core.liveness import passive_pad_analyzer
from engine.api.routes import router as api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    stats = vector_store.get_stats()
    print("\n============================================================")
    print(f"  {config.APP_NAME} v{config.VERSION} [{config.ENGINE_CODENAME}]")
    print(f"  {config.PATENT_REF}")
    print(f"  Profile: {config.MODEL_NAME} ({config.PROFILE.det_file} + {config.PROFILE.rec_file})")
    print(f"  Providers: {config.EXECUTION_PROVIDERS} | ORT Threads: {config.ORT_INTRA_OP_THREADS}")
    print(f"  Neural PAD: {[m['name'] for m in passive_pad_analyzer.neural_models] or ['Physics-Only']}")
    print(f"  API Guard: {'ENABLED' if config.API_KEY else 'OPEN (dev mode)'}")
    print(f"  FAISS Index: {stats['total_enrolled']} vectors ({stats['unique_students']} unique students)")
    print("============================================================\n")

    # Warm-up both SCRFD detector and Batched ArcFace recognizer to eliminate first-request latency
    try:
        dummy_canvas = np.zeros((320, 320, 3), dtype=np.uint8)
        pipeline.detect_faces(dummy_canvas, allow_low_light_fallback=False)
        pipeline.recognizer.extract_batch([np.zeros((112, 112, 3), dtype=np.uint8)])
        print("[+] Direct-ONNX detector & batched recognizer warm-up completed.")
    except Exception as warmup_err:
        print(f"[*] Warm-up note: {warmup_err}")

    yield

    print("\n[*] Initiating graceful shutdown of VisOra Neural Identity Engine v3.5...")
    try:
        camera_manager.stop_all()
        print("  [+] Background RTSP/CCTV camera workers stopped.")

        vector_store.save()
        print("  [+] FAISS vector index & v3 metadata persisted.")

        session_manager.persist_history()
        print("  [+] Deferred consolidation history checkpointed.")

        if hasattr(schedule_manager, "scheduler") and schedule_manager.scheduler.running:
            schedule_manager.scheduler.shutdown(wait=False)
            print("  [+] APScheduler stopped.")

        gc.collect()
        print("  [+] Memory buffers released.")
    except Exception as shut_err:
        print(f"  [!] Shutdown warning: {shut_err}")
    print("[+] VisOra Neural Identity Engine shutdown complete.\n")


app = FastAPI(
    title=config.APP_NAME,
    version=config.VERSION,
    description=(
        "Invisible Auditor Neural Engine v3.0 — Direct ONNX Runtime (SCRFD + Batched ArcFace 512D), "
        "Decoupled SAHI WBF Tiling, Sparse LK + ByteTrack Optical Tracking, Multi-ROI POS+CHROM rPPG, "
        "Instant Passive PAD, Calibrated PIR/Thermal Sensor Fusion, and FAISS Sub-ms Vector Search."
    ),
    lifespan=lifespan,
)

configured_origins = os.getenv("ALLOWED_ORIGINS", "").split(",")
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://localhost:6446",
    "http://127.0.0.1:6446",
    "http://localhost:5000",
    "http://localhost:3000",
    "https://visora1.vercel.app",
] + [o.strip() for o in configured_origins if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|.*\.vercel\.app|.*\.hf\.space|.*\.onrender\.com)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def optional_api_key_guard(request: Request, call_next):
    """
    When VISORA_ENGINE_API_KEY is set, protects sensitive biometric mutation & CCTV control
    endpoints with X-VisOra-API-Key header verification.
    """
    if config.API_KEY and request.method != "OPTIONS":
        protected_prefixes = (
            "/api/v1/enroll",
            "/api/v1/remove",
            "/api/v1/cameras",
            "/api/v1/schedule",
        )
        if request.url.path.startswith(protected_prefixes):
            provided = request.headers.get("X-VisOra-API-Key", "")
            if provided != config.API_KEY:
                return JSONResponse(
                    status_code=401,
                    content={"success": False, "error": "Unauthorized", "detail": "Invalid or missing X-VisOra-API-Key"},
                )
    return await call_next(request)


app.include_router(api_router)


@app.get("/")
def root():
    stats = vector_store.get_stats()
    return {
        "engine": config.APP_NAME,
        "version": config.VERSION,
        "codename": config.ENGINE_CODENAME,
        "patent": config.PATENT_REF,
        "status": "ONLINE",
        "model": config.MODEL_NAME,
        "docs": "/docs",
        "health": "/health",
        "metrics": "/api/v1/metrics",
        "enrolled_vectors": stats["total_enrolled"],
        "unique_students": stats["unique_students"],
    }


@app.get("/health")
def root_health():
    """Standard container & orchestrator health probe."""
    stats = vector_store.get_stats()
    return {
        "status": "healthy",
        "engine": config.APP_NAME,
        "version": config.VERSION,
        "codename": config.ENGINE_CODENAME,
        "patent": config.PATENT_REF,
        "model": config.MODEL_NAME,
        "providers": config.EXECUTION_PROVIDERS,
        "active_sessions": len(session_manager.sessions),
        "vector_store": stats,
    }


@app.get("/ready")
def readiness_probe():
    """Kubernetes / Docker / Render readiness probe."""
    if pipeline.is_ready() and vector_store.index is not None:
        return {"status": "READY", "version": config.VERSION}
    return JSONResponse(status_code=503, content={"status": "INITIALIZING"})


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "InternalEngineError",
            "message": str(exc),
            "path": request.url.path,
        },
    )


if __name__ == "__main__":
    uvicorn.run(
        app,
        host=config.HOST,
        port=config.PORT,
        reload=False,
        access_log=True,
    )
