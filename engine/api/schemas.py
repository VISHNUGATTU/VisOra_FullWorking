"""
VisOra Neural Identity Engine v3.0 — Pydantic Request & Response Schemas.
100% backward-compatible with VisOra v2.0 Node.js server and React frontend,
extended with Face Quality (FIQA), Passive PAD, Multi-Template Enrollment,
Batch Enrollment, and Engine Telemetry schemas.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class EnrollmentPayload(BaseModel):
    student_id: str = Field(..., description="Unique MongoDB student ObjectId")
    rollno: str = Field(..., description="Student roll number, e.g. 23071A6788")
    name: str = Field(..., description="Student full name")
    branch: Optional[str] = Field(None, description="Department or Branch (e.g., CSE-DS)")
    year: Optional[int] = Field(None, description="Academic year (1-4)")
    section: Optional[str] = Field(None, description="Section (e.g., A, B)")
    image_url: Optional[str] = Field(None, description="Cloudinary or public image URL")
    image_base64: Optional[str] = Field(None, description="Base64 encoded face image")
    append_template: bool = Field(False, description="Add as additional multi-pose template instead of replacing")
    enforce_quality: bool = Field(False, description="Reject low-quality/blurry portraits if True")


class EnrollmentResponse(BaseModel):
    success: bool
    message: str
    student_id: str
    rollno: str
    name: str
    embedding_dim: int = 512
    det_score: float
    bbox: List[float]
    quality: Optional[Dict[str, Any]] = None
    embedding: Optional[List[float]] = None


class VectorRecordPayload(BaseModel):
    student_id: str
    rollno: str
    name: str
    branch: Optional[str] = ""
    year: Optional[int] = None
    section: Optional[str] = ""
    embedding: List[float]


class HydrateVectorsPayload(BaseModel):
    records: List[VectorRecordPayload]


class BatchEnrollmentPayload(BaseModel):
    students: List[EnrollmentPayload] = Field(..., description="List of student records to enroll atomically")


class BatchEnrollmentResponse(BaseModel):
    success: bool
    total: int
    enrolled: int
    failed: int
    errors: List[Dict[str, Any]] = []
    elapsed_ms: float


class IdentifyPayload(BaseModel):
    image_url: Optional[str] = Field(None, description="Public image URL")
    image_base64: Optional[str] = Field(None, description="Base64 encoded snapshot or video frame")
    top_k: int = Field(1, description="Number of top matches to consider")
    threshold: Optional[float] = Field(None, description="Custom cosine similarity threshold")
    filter_branch: Optional[str] = Field(None, description="Filter candidates by branch")
    filter_year: Optional[int] = Field(None, description="Filter candidates by year")
    filter_section: Optional[str] = Field(None, description="Filter candidates by section")
    include_passive_pad: bool = Field(True, description="Run instant Passive PAD anti-spoof forensics")


class IdentifiedFaceResult(BaseModel):
    bbox: List[float]
    det_score: float
    landmarks: List[List[float]]
    gender: Optional[int] = None
    age: Optional[int] = None
    identified: bool
    similarity: float
    margin: Optional[float] = None
    cohort_zscore: Optional[float] = None
    student_id: Optional[str] = None
    rollno: Optional[str] = None
    name: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[int] = None
    section: Optional[str] = None
    quality: Optional[Dict[str, Any]] = None
    passive_pad: Optional[Dict[str, Any]] = None


class IdentifyResponse(BaseModel):
    success: bool
    faces_detected: int
    matches: List[IdentifiedFaceResult]
    inference_time_ms: float


class VerifyPayload(BaseModel):
    student_id: Optional[str] = None
    rollno: Optional[str] = None
    image_url: Optional[str] = None
    image_base64: Optional[str] = None
    threshold: Optional[float] = None


class VerifyResponse(BaseModel):
    verified: bool
    similarity: float
    threshold: float
    student_id: Optional[str]
    rollno: Optional[str]
    name: Optional[str]
    quality: Optional[Dict[str, Any]] = None


# ================= PHASE 2: ADAPTIVE TILING & OPTICAL TRACKING =================

class TiledAuditPayload(BaseModel):
    image_url: Optional[str] = None
    image_base64: Optional[str] = None
    tile_w: int = Field(640, description="Tile width in pixels")
    tile_h: int = Field(640, description="Tile height in pixels")
    overlap_ratio: float = Field(0.20, description="Tile overlap ratio")
    threshold: Optional[float] = None
    filter_branch: Optional[str] = None
    filter_year: Optional[int] = None
    filter_section: Optional[str] = None


class TiledAuditResponse(BaseModel):
    success: bool
    image_dimensions: List[int]
    tiles_evaluated: int = 1
    faces_detected: int
    matches: List[IdentifiedFaceResult]
    latency_ms: float


class SensorTelemetryPayload(BaseModel):
    pir_motion_detected: Optional[bool] = Field(None, description="PIR motion sensor trigger")
    pir_intensity: Optional[float] = Field(None, description="PIR signal magnitude [0.0 to 1.0]")
    thermal_surface_temp: Optional[float] = Field(None, description="Target surface temperature in °C")
    thermal_ambient_temp: Optional[float] = Field(None, description="Ambient room temperature in °C")
    device_id: Optional[str] = "EDGE_NODE_01"


class StreamFramePayload(BaseModel):
    session_id: str = Field(..., description="Active auditing session or camera identifier")
    image_base64: Optional[str] = None
    image_url: Optional[str] = None
    force_detection: bool = Field(False, description="Force neural re-detection on this frame")
    use_adaptive_tiling: bool = Field(True, description="Enable adaptive tiling on detection frames")
    telemetry: Optional[SensorTelemetryPayload] = None
    # Optional lecture metadata fallback so filtering & deferred consolidation work automatically
    subject: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[int] = None
    section: Optional[str] = None


class TrackedFaceResult(BaseModel):
    track_id: int
    bbox: List[float]
    det_score: float
    landmarks: List[List[float]]
    frames_tracked: int
    time_since_update: int
    is_interpolated: bool
    identity_locked: Optional[bool] = False
    quality: Optional[Dict[str, Any]] = None
    identity: Dict[str, Any]
    liveness: Dict[str, Any]
    passive_pad: Optional[Dict[str, Any]] = None
    fusion: Dict[str, Any]


class StreamFrameResponse(BaseModel):
    success: bool
    session_id: str
    session_state: Optional[str] = "CAPTURE_ACTIVE"
    frame_index: int
    is_detection_frame: bool
    is_reactivation_frame: Optional[bool] = False
    reactivation_count: Optional[int] = 0
    tracked_faces_count: int
    tracked_faces: List[TrackedFaceResult]
    verified_students_count: int
    processing_time_ms: float
    randomized_trigger: Optional[Dict[str, Any]] = None


class SessionCreatePayload(BaseModel):
    session_id: str
    subject: Optional[str] = ""
    branch: Optional[str] = ""
    section: Optional[str] = ""
    year: Optional[int] = None
    min_presence_duration_seconds: Optional[int] = 900
    monitoring_duration_seconds: Optional[int] = 2400


class SessionSummaryResponse(BaseModel):
    session_id: str
    subject: str
    branch: str
    section: str
    year: Optional[int]
    session_state: Optional[str] = "CONSOLIDATED"
    random_offset_min: Optional[int] = 15
    trigger_time_iso: Optional[str] = None
    total_frames_processed: int
    present_count: int
    spoof_flags_count: int = 0
    transient_rejected_count: Optional[int] = 0
    reactivations_triggered: Optional[int] = 0
    min_presence_duration_seconds: Optional[int] = 900
    present_students: List[Dict[str, Any]]
    flagged_spoofs: List[Dict[str, Any]] = []
    transient_rejects: Optional[List[Dict[str, Any]]] = []


# ================= PHASE 2 & 3: SCHEDULER & PRESENCE =================

class ScheduleRegisterPayload(BaseModel):
    slot_id: str = Field(..., description="Unique timetable slot ID")
    subject: str = Field(..., description="Course or lecture title")
    branch: str = Field(..., description="Department, e.g. CSE-DS")
    year: int = Field(..., description="Year of study (1-4)")
    section: str = Field(..., description="Section, e.g. B")
    start_time: str = Field(..., description="Slot start time (HH:MM), e.g. 09:00")
    end_time: str = Field(..., description="Slot end time (HH:MM), e.g. 10:00")
    min_offset_min: Optional[int] = Field(10, description="Minimum randomized trigger delay in minutes")
    max_offset_min: Optional[int] = Field(25, description="Maximum randomized trigger delay in minutes")
    min_presence_duration_min: Optional[int] = Field(15, description="Required minimum dwell time in minutes")
    room: Optional[str] = Field("ROOM_101", description="Assigned lecture room")
    run_relative_seconds: Optional[int] = Field(None, description="Fast-forward trigger offset in seconds")


class ScheduleRegisterResponse(BaseModel):
    success: bool
    message: str
    slot: Dict[str, Any]


class PresenceBreakdownResponse(BaseModel):
    success: bool
    session_id: str
    session_state: str
    total_tracked: int
    on_time_count: int
    late_qualified_count: int
    late_monitoring_count: int
    min_presence_duration_seconds: int
    students: List[Dict[str, Any]]


# ================= PHASE 3: ANTI-SPOOFING & SENSOR FUSION =================

class RPPGLivenessPayload(BaseModel):
    rgb_buffer: List[List[float]] = Field(..., description="List of [R, G, B] averages over consecutive frames")
    fps: float = Field(30.0, description="Effective frame rate")
    timestamps: Optional[List[float]] = Field(None, description="Optional per-frame UNIX timestamps for uniform resampling")


class RPPGLivenessResponse(BaseModel):
    is_live: bool
    liveness_score: float
    heart_rate_bpm: float
    snr_db: float
    dominant_freq_hz: float
    algorithm: Optional[str] = "POS+CHROM"
    method_consensus: Optional[bool] = False
    status: str
    message: str


class PassivePADPayload(BaseModel):
    image_url: Optional[str] = None
    image_base64: Optional[str] = None


class PassivePADResponse(BaseModel):
    success: bool
    faces_evaluated: int
    results: List[Dict[str, Any]]
    latency_ms: float


class FusionEvaluatePayload(BaseModel):
    face_similarity: float = Field(..., description="Cosine similarity score from ArcFace 512D")
    rppg_liveness_score: float = Field(..., description="rPPG liveness confidence [0.0 to 1.0]")
    is_rppg_live: bool = Field(..., description="Whether cardiac pulse was verified")
    passive_pad_score: Optional[float] = Field(None, description="Optional Passive PAD score [0.0 to 1.0]")
    is_pad_genuine: Optional[bool] = Field(None, description="Optional Passive PAD genuine verdict")
    telemetry: Optional[SensorTelemetryPayload] = None


class FusionEvaluateResponse(BaseModel):
    authorized: bool
    fused_confidence: float
    security_verdict: str
    breakdown: Dict[str, float]
    veto_triggered: bool
    veto_reason: Optional[str]
    active_modalities: List[str] = []


# ================= PHASE 4: HEADLESS RTSP / CCTV CAMERA STREAMS =================

class CameraRegisterPayload(BaseModel):
    camera_id: str = Field(..., description="Unique camera identifier, e.g. CAM_ROOM_101")
    room: str = Field(..., description="Classroom identifier matched by APScheduler, e.g. ROOM_101")
    stream_source: str = Field(..., description="RTSP URL, HTTP stream, local video path, or webcam index ('0')")
    session_id: Optional[str] = None
    subject: Optional[str] = ""
    branch: Optional[str] = ""
    year: Optional[int] = None
    section: Optional[str] = ""
    target_fps: float = Field(6.0, description="Target background auditing FPS [1..30]")
    use_adaptive_tiling: bool = Field(True, description="Enable SAHI tiling on CCTV frames")
    auto_start: bool = Field(False, description="Start auditing immediately instead of waiting for APScheduler")
    max_frames: Optional[int] = Field(None, description="Optional frame cap (useful for finite video file audits)")

