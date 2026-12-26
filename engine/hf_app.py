"""
VisOra Neural Identity Engine v3.5 — Free Hugging Face Spaces (Gradio SDK) Entrypoint.
Runs the complete VisOra FastAPI + Direct-ONNX + FAISS + WebSocket engine on port 7860
inside Hugging Face's FREE Gradio Space runtime (2 vCPU, 16 GB RAM, $0/month).

All VisOra API & WebSocket endpoints remain live at their exact paths:
  - GET  /
  - GET  /health
  - GET  /docs
  - GET  /api/v1/health
  - POST /api/v1/enroll, /api/v1/enroll/batch, /api/v1/audit/frame, /api/v1/audit/tiled
  - WS   /api/v1/ws/audit/{session_id}

Note: Runs pure FastAPI + Uvicorn without mounting Gradio Blocks so Gradio 5/6's
Node SSR worker never spawns or collides with port 7860.
"""

import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
if ROOT_DIR.name == "engine":
    ROOT_DIR = ROOT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

os.environ["GRADIO_SSR_MODE"] = "false"
os.environ.setdefault("PORT", "7860")
os.environ.setdefault("VISORA_ENGINE_HOST", "0.0.0.0")
os.environ.setdefault("VISORA_ENGINE_PORT", "7860")
os.environ.setdefault("VISORA_MODEL_NAME", "buffalo_s")

# Download & verify SCRFD + ArcFace 512D + Dual-Scale MiniFASNet ONNX weights before booting API
from engine.scripts.prepare_models import prepare

prepare(os.getenv("VISORA_MODEL_NAME", "buffalo_s"))

import uvicorn
from engine.main import app as visora_app

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    print(f"[*] Launching VisOra Neural Identity Engine (FastAPI/Uvicorn) on 0.0.0.0:{port}...", flush=True)
    uvicorn.run(visora_app, host="0.0.0.0", port=port, reload=False, access_log=True)
