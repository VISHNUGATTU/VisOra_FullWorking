"""
VisOra Neural Identity Engine v3.0 — Configuration & Model Profile Registry.
Supports seamless switching between CPU-lightweight (buffalo_s), high-accuracy
classroom crowd (buffalo_l), and institutional ultra-precision (antelopev2)
ONNX model packs with automatic ONNX Runtime hardware acceleration detection.
"""

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Tuple

import onnxruntime as ort
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env", override=False)


def _resolve_writable_dir(preferred: Path, fallback_name: str) -> Path:
    """Uses preferred dir when writable, falling back cleanly to /tmp on read-only cloud containers."""
    try:
        preferred.mkdir(parents=True, exist_ok=True)
        probe = preferred / ".write_probe"
        probe.touch(exist_ok=True)
        probe.unlink(missing_ok=True)
        return preferred
    except OSError:
        alt = Path("/tmp") / "visora_engine" / fallback_name
        alt.mkdir(parents=True, exist_ok=True)
        return alt


DATA_DIR = _resolve_writable_dir(
    Path(os.getenv("VISORA_DATA_DIR", str(BASE_DIR / "data"))), "data"
)
MODELS_DIR = _resolve_writable_dir(
    Path(os.getenv("VISORA_MODELS_DIR", str(BASE_DIR / "models"))), "models"
)
INDEX_DIR = DATA_DIR / "index"
CACHE_DIR = DATA_DIR / "cache"
SESSIONS_DIR = DATA_DIR / "sessions"

for _d in (MODELS_DIR, INDEX_DIR, CACHE_DIR, SESSIONS_DIR):
    _d.mkdir(parents=True, exist_ok=True)


@dataclass(frozen=True)
class ModelProfile:
    """Descriptor for an InsightFace-compatible ONNX detection + recognition pack."""
    name: str
    det_file: str
    rec_file: str
    download_url: str
    embedding_dim: int = 512
    default_det_size: int = 640
    recommended_threshold: float = 0.38
    description: str = ""


MODEL_PROFILES: Dict[str, ModelProfile] = {
    "buffalo_s": ModelProfile(
        name="buffalo_s",
        det_file="det_500m.onnx",
        rec_file="w600k_mbf.onnx",
        download_url="https://github.com/deepinsight/insightface/releases/download/model-zoo/buffalo_s.zip",
        embedding_dim=512,
        default_det_size=640,
        recommended_threshold=0.38,
        description="Lightweight SCRFD-500M + MobileFaceNet ArcFace 512D (~16 MB, ideal for edge/free-tier CPU)"
    ),
    "buffalo_l": ModelProfile(
        name="buffalo_l",
        det_file="det_10g.onnx",
        rec_file="w600k_r50.onnx",
        download_url="https://github.com/deepinsight/insightface/releases/download/model-zoo/buffalo_l.zip",
        embedding_dim=512,
        default_det_size=640,
        recommended_threshold=0.40,
        description="High-accuracy SCRFD-10GF + ResNet50 ArcFace 512D (~183 MB, optimal for dense lecture halls)"
    ),
    "antelopev2": ModelProfile(
        name="antelopev2",
        det_file="scrfd_10g_bnkps.onnx",
        rec_file="glintr100.onnx",
        download_url="https://github.com/deepinsight/insightface/releases/download/model-zoo/antelopev2.zip",
        embedding_dim=512,
        default_det_size=640,
        recommended_threshold=0.42,
        description="Institutional SCRFD-10GF + Glint360K ResNet100 ArcFace 512D (~278 MB, maximum accuracy)"
    ),
}


def detect_execution_providers() -> List[str]:
    """
    Auto-selects the fastest available ONNX Runtime execution providers.
    Can be overridden via VISORA_ORT_PROVIDERS (comma-separated).
    """
    env_override = os.getenv("VISORA_ORT_PROVIDERS", "").strip()
    available = set(ort.get_available_providers())

    if env_override:
        requested = [p.strip() for p in env_override.split(",") if p.strip()]
        valid = [p for p in requested if p in available]
        if valid:
            return valid

    priority = [
        "CUDAExecutionProvider",
        "TensorrtExecutionProvider",
        "OpenVINOExecutionProvider",
        "DmlExecutionProvider",
        "CoreMLExecutionProvider",
        "CPUExecutionProvider",
    ]
    selected = [p for p in priority if p in available]
    return selected or ["CPUExecutionProvider"]


class Config:
    # Service Information
    APP_NAME: str = "VisOra Neural Identity Engine"
    VERSION: str = "3.5.0"
    ENGINE_CODENAME: str = "Invisible Auditor Direct-ONNX + Neural FAS Core"
    PATENT_REF: str = "Indian Patent App No: 202641036876"

    # Security (optional shared API key for production protection of mutating routes)
    API_KEY: str = os.getenv("VISORA_ENGINE_API_KEY", "").strip()

    # Directory Paths
    BASE_DIR: Path = BASE_DIR
    DATA_DIR: Path = DATA_DIR
    MODELS_DIR: Path = MODELS_DIR
    INDEX_DIR: Path = INDEX_DIR
    CACHE_DIR: Path = CACHE_DIR
    SESSIONS_DIR: Path = SESSIONS_DIR

    # Model & Inference Settings
    MODEL_NAME: str = os.getenv("VISORA_MODEL_NAME", "buffalo_s").strip()
    INSIGHTFACE_ROOT: str = os.getenv("INSIGHTFACE_ROOT", str(BASE_DIR))
    PROFILE: ModelProfile = MODEL_PROFILES.get(MODEL_NAME, MODEL_PROFILES["buffalo_s"])

    _DET_DIM: int = int(os.getenv("VISORA_DET_SIZE", str(PROFILE.default_det_size)))
    DET_SIZE: Tuple[int, int] = (_DET_DIM, _DET_DIM)
    EMBEDDING_DIM: int = PROFILE.embedding_dim
    EXECUTION_PROVIDERS: List[str] = detect_execution_providers()

    # ONNX Runtime CPU Threading Tuning (prevents CFS thrashing on low-vCPU cloud containers like Render)
    _CPU_CORES: int = os.cpu_count() or 4
    _DEFAULT_THREADS: int = 1 if os.getenv("RENDER") else max(2, min(4, _CPU_CORES // 2))
    ORT_INTRA_OP_THREADS: int = int(os.getenv("VISORA_ORT_INTRA_THREADS", str(_DEFAULT_THREADS)))
    ORT_INTER_OP_THREADS: int = int(os.getenv("VISORA_ORT_INTER_THREADS", "1"))

    # Detection, Matching & Face Quality Thresholds
    DETECTION_THRESHOLD: float = float(os.getenv("DETECTION_THRESHOLD", "0.50"))
    TRACKING_LOW_DET_THRESHOLD: float = float(os.getenv("VISORA_TRACKING_LOW_DET_THRESHOLD", "0.28"))
    COSINE_THRESHOLD: float = float(os.getenv("COSINE_THRESHOLD", str(PROFILE.recommended_threshold)))
    OPEN_SET_MARGIN: float = float(os.getenv("VISORA_OPEN_SET_MARGIN", "0.04"))
    MIN_FACE_SIZE: int = int(os.getenv("VISORA_MIN_FACE_SIZE", "32"))
    MIN_ENROLL_QUALITY: float = float(os.getenv("VISORA_MIN_ENROLL_QUALITY", "0.22"))
    MAX_TEMPLATES_PER_STUDENT: int = int(os.getenv("VISORA_MAX_TEMPLATES", "5"))

    # Adaptive Tiling & Selective Recognition Tracking
    TILE_MAX_WORKERS: int = int(os.getenv("VISORA_TILE_WORKERS", "2"))
    DETECTION_INTERVAL_FRAMES: int = int(os.getenv("VISORA_DETECTION_INTERVAL", "5"))
    REVERIFY_HEARTBEAT_DETS: int = int(os.getenv("VISORA_REVERIFY_HEARTBEAT", "20"))
    MAX_ACTIVE_SESSIONS: int = int(os.getenv("VISORA_MAX_SESSIONS", "64"))
    SESSION_TTL_SECONDS: int = int(os.getenv("VISORA_SESSION_TTL_SECONDS", "14400"))  # 4 hours

    # Anti-Spoofing
    RPPG_MIN_BUFFER: int = int(os.getenv("VISORA_RPPG_MIN_BUFFER", "25"))
    RPPG_MAX_BUFFER: int = int(os.getenv("VISORA_RPPG_MAX_BUFFER", "90"))
    RPPG_SNR_THRESHOLD_DB: float = float(os.getenv("VISORA_RPPG_SNR_DB", "2.0"))
    PASSIVE_PAD_THRESHOLD: float = float(os.getenv("VISORA_PASSIVE_PAD_THRESHOLD", "0.45"))

    # Vector Storage (FAISS)
    INDEX_PATH: Path = INDEX_DIR / "faiss_index.bin"
    METADATA_PATH: Path = INDEX_DIR / "metadata.json"

    # Server settings
    HOST: str = os.getenv("VISORA_ENGINE_HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", os.getenv("VISORA_ENGINE_PORT", "8000")))

    @property
    def model_fingerprint(self) -> str:
        """Identifies the vector space so incompatible embedding models are immediately detected."""
        return f"{self.PROFILE.name}:{self.PROFILE.rec_file}:{self.EMBEDDING_DIM}d"


config = Config()
