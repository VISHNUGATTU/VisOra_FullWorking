"""
VisOra Neural Identity Engine v3.0 — REST & Full-Duplex WebSocket API Routes.
Features:
  - Batched ArcFace 512D + FAISS IDSelector filtered search
  - Atomic Batch Enrollment (/enroll/batch) & Multi-Template Enrollment
  - Decoupled WBF SAHI Adaptive Tiling (/audit/tiled)
  - Binary Frame Ingestion (/audit/frame/upload) + Persistent WebSocket Streaming (/ws/audit/{session_id})
  - Dual-Layer Anti-Spoofing (Multi-ROI POS+CHROM rPPG + Instant Passive PAD + Multi-Sensor Fusion)
  - Live Engine Telemetry & Profiling (/metrics)
"""

import asyncio
import json
import time
from datetime import datetime, timezone
from typing import List, Optional
import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, WebSocket, WebSocketDisconnect

from engine.core.config import MODEL_PROFILES, config
from engine.core.pipeline import NeuralPipeline, pipeline
from engine.core.vector_store import vector_store
from engine.core.tiling import adaptive_tiler
from engine.core.auditor import session_manager
from engine.core.camera_worker import camera_manager
from engine.core.scheduler import schedule_manager
from engine.core.liveness import passive_pad_analyzer, rppg_detector
from engine.core.sensor_fusion import FusionResult, SensorTelemetry, sensor_fusion_engine
from engine.api.schemas import (
    BatchEnrollmentPayload,
    BatchEnrollmentResponse,
    CameraRegisterPayload,
    EnrollmentPayload,
    EnrollmentResponse,
    FusionEvaluatePayload,
    FusionEvaluateResponse,
    HydrateVectorsPayload,
    IdentifiedFaceResult,
    IdentifyPayload,
    IdentifyResponse,
    PassivePADPayload,
    PassivePADResponse,
    PresenceBreakdownResponse,
    RPPGLivenessPayload,
    RPPGLivenessResponse,
    ScheduleRegisterPayload,
    ScheduleRegisterResponse,
    SessionCreatePayload,
    SessionSummaryResponse,
    StreamFramePayload,
    StreamFrameResponse,
    TiledAuditPayload,
    TiledAuditResponse,
    VerifyPayload,
    VerifyResponse,
)

router = APIRouter(prefix="/api/v1", tags=["VisOra Neural Identity Engine v3"])


def _load_image_from_payload(image_url: Optional[str], image_base64: Optional[str]) -> np.ndarray:
    if image_url and image_url.strip():
        return NeuralPipeline.load_from_url(image_url.strip())
    if image_base64 and image_base64.strip():
        return NeuralPipeline.load_from_base64(image_base64.strip())
    raise HTTPException(status_code=400, detail="Must provide either 'image_url' or 'image_base64'.")


def _build_telemetry(t_payload) -> Optional[SensorTelemetry]:
    if not t_payload:
        return None
    if isinstance(t_payload, dict):
        return SensorTelemetry(
            pir_motion_detected=t_payload.get("pir_motion_detected"),
            pir_intensity=t_payload.get("pir_intensity"),
            thermal_surface_temp=t_payload.get("thermal_surface_temp"),
            thermal_ambient_temp=t_payload.get("thermal_ambient_temp"),
            device_id=t_payload.get("device_id") or "EDGE_NODE_01",
        )
    return SensorTelemetry(
        pir_motion_detected=t_payload.pir_motion_detected,
        pir_intensity=t_payload.pir_intensity,
        thermal_surface_temp=t_payload.thermal_surface_temp,
        thermal_ambient_temp=t_payload.thermal_ambient_temp,
        device_id=t_payload.device_id or "EDGE_NODE_01",
    )


def _match_detected_faces(
    img_bgr: np.ndarray,
    detected_faces: List[dict],
    top_k: int = 1,
    threshold: Optional[float] = None,
    filter_criteria: Optional[dict] = None,
    include_passive_pad: bool = True,
) -> List[IdentifiedFaceResult]:
    if not detected_faces:
        return []

    emb_matrix = np.vstack([f["embedding"] for f in detected_faces]).astype(np.float32)
    search_results = vector_store.search_batch(
        query_embeddings=emb_matrix,
        top_k=top_k,
        threshold=threshold or config.COSINE_THRESHOLD,
        filter_criteria=filter_criteria if filter_criteria else None,
    )

    # Batch Dual-Scale MiniFASNet Neural PAD across all detected faces in ONE ONNX pass!
    neural_pads = (
        passive_pad_analyzer.run_neural_ensemble_batch(img_bgr, [f["bbox"] for f in detected_faces])
        if (include_passive_pad and passive_pad_analyzer.has_neural_pad)
        else [None] * len(detected_faces)
    )

    matches: List[IdentifiedFaceResult] = []
    for face, search_res, n_pad in zip(detected_faces, search_results, neural_pads):
        pad_info = (
            passive_pad_analyzer.analyze(img_bgr, face["bbox"], precomputed_neural=n_pad)
            if include_passive_pad
            else None
        )
        matches.append(
            IdentifiedFaceResult(
                bbox=face["bbox"],
                det_score=round(face["det_score"], 4),
                landmarks=face.get("landmarks", []),
                gender=face.get("gender"),
                age=face.get("age"),
                identified=search_res["identified"],
                similarity=search_res["similarity"],
                margin=search_res.get("margin"),
                cohort_zscore=search_res.get("cohort_zscore"),
                student_id=search_res.get("student_id"),
                rollno=search_res.get("rollno"),
                name=search_res.get("name"),
                branch=search_res.get("branch"),
                year=search_res.get("year"),
                section=search_res.get("section"),
                quality=face.get("quality"),
                passive_pad=pad_info,
            )
        )
    return matches


# ================= HEALTH, STATS & LIVE TELEMETRY =================

@router.get("/health")
def health_check():
    """Engine health, model profile, hardware providers, active sessions, and FAISS status."""
    stats = vector_store.get_stats()
    return {
        "status": "healthy",
        "app_name": config.APP_NAME,
        "version": config.VERSION,
        "engine_codename": config.ENGINE_CODENAME,
        "patent": config.PATENT_REF,
        "model": config.MODEL_NAME,
        "model_fingerprint": config.model_fingerprint,
        "providers": config.EXECUTION_PROVIDERS,
        "neural_antispoof_models": [m["name"] for m in passive_pad_analyzer.neural_models],
        "active_audit_sessions": len(session_manager.sessions),
        "registered_cameras": len(camera_manager.cameras),
        "vector_store": stats,
    }


@router.get("/stats")
def vector_stats():
    """FAISS vector store statistics & model compatibility diagnostics."""
    return vector_store.get_stats()


@router.get("/metrics")
def engine_metrics():
    """Operational metrics, frame latency percentiles, and available model profiles."""
    return {
        "success": True,
        "engine": config.APP_NAME,
        "version": config.VERSION,
        "codename": config.ENGINE_CODENAME,
        "active_profile": {
            "name": config.PROFILE.name,
            "detector": config.PROFILE.det_file,
            "recognizer": config.PROFILE.rec_file,
            "description": config.PROFILE.description,
            "dynamic_batch": pipeline.recognizer.supports_dynamic_batch,
            "providers": config.EXECUTION_PROVIDERS,
            "ort_intra_threads": config.ORT_INTRA_OP_THREADS,
            "neural_antispoof_models": [m["name"] for m in passive_pad_analyzer.neural_models],
        },
        "available_profiles": {k: v.description for k, v in MODEL_PROFILES.items()},
        "vector_store": vector_store.get_stats(),
        "auditor": session_manager.get_metrics(),
        "cameras": camera_manager.list_cameras(),
        "scheduled_slots": len(schedule_manager.scheduled_slots),
    }


# ================= CORE ENROLLMENT & IDENTIFICATION =================

@router.post("/enroll", response_model=EnrollmentResponse)
def enroll_student(payload: EnrollmentPayload):
    """Enrolls or updates a student's 512D ArcFace embedding with horizontal-flip TTA & FIQA."""
    try:
        img_bgr = _load_image_from_payload(payload.image_url, payload.image_base64)
        emb, det_score, bbox, quality = pipeline.extract_enrollment_embedding(
            img_bgr, enforce_quality=payload.enforce_quality
        )

        extra_meta = {
            "name": payload.name,
            "branch": payload.branch or "",
            "year": payload.year,
            "section": payload.section or "",
            "enrolled_at": datetime.now(timezone.utc).isoformat(),
            "quality_score": quality.get("quality_score"),
        }

        vector_store.add_or_update_student(
            student_id=payload.student_id,
            rollno=payload.rollno,
            embedding=emb,
            extra_meta=extra_meta,
            append_template=payload.append_template,
        )

        return EnrollmentResponse(
            success=True,
            message="Student face successfully enrolled in Direct-ONNX 512D FAISS index.",
            student_id=payload.student_id,
            rollno=payload.rollno,
            name=payload.name,
            embedding_dim=len(emb),
            det_score=round(det_score, 4),
            bbox=bbox,
            quality=quality,
            embedding=[round(float(x), 6) for x in emb.tolist()],
        )
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Enrollment failed: {str(e)}")


@router.post("/enroll/batch", response_model=BatchEnrollmentResponse)
def enroll_students_batch(payload: BatchEnrollmentPayload):
    """High-throughput atomic batch enrollment with a single FAISS index persistence flush."""
    t0 = time.perf_counter()
    ready_records = []
    errors = []

    for item in payload.students:
        try:
            img_bgr = _load_image_from_payload(item.image_url, item.image_base64)
            emb, _, _, quality = pipeline.extract_enrollment_embedding(
                img_bgr, enforce_quality=item.enforce_quality
            )
            ready_records.append({
                "student_id": item.student_id,
                "rollno": item.rollno,
                "embedding": emb,
                "append_template": item.append_template,
                "extra_meta": {
                    "name": item.name,
                    "branch": item.branch or "",
                    "year": item.year,
                    "section": item.section or "",
                    "enrolled_at": datetime.now(timezone.utc).isoformat(),
                    "quality_score": quality.get("quality_score"),
                },
            })
        except Exception as exc:
            errors.append({"student_id": item.student_id, "rollno": item.rollno, "error": str(exc)})

    enrolled = vector_store.add_batch(ready_records) if ready_records else 0
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return BatchEnrollmentResponse(
        success=True,
        total=len(payload.students),
        enrolled=enrolled,
        failed=len(errors),
        errors=errors,
        elapsed_ms=elapsed_ms,
    )


@router.post("/enroll/vectors")
def hydrate_precomputed_vectors(payload: HydrateVectorsPayload):
    """
    Ultra-fast FAISS hydration from precomputed 512D embeddings persisted in MongoDB.
    Restores hundreds of student vectors in milliseconds after ephemeral cloud restarts (e.g. Render).
    """
    t0 = time.perf_counter()
    ready = []
    skipped = 0
    for rec in payload.records:
        if len(rec.embedding) != config.EMBEDDING_DIM:
            skipped += 1
            continue
        ready.append({
            "student_id": rec.student_id,
            "rollno": rec.rollno,
            "embedding": np.asarray(rec.embedding, dtype=np.float32),
            "append_template": False,
            "extra_meta": {
                "name": rec.name,
                "branch": rec.branch or "",
                "year": rec.year,
                "section": rec.section or "",
                "enrolled_at": datetime.now(timezone.utc).isoformat(),
            },
        })

    loaded = vector_store.add_batch(ready) if ready else 0
    return {
        "success": True,
        "hydrated": loaded,
        "skipped": skipped,
        "total_enrolled": vector_store.get_stats()["total_enrolled"],
        "elapsed_ms": round((time.perf_counter() - t0) * 1000.0, 2),
    }


@router.post("/enroll/upload", response_model=EnrollmentResponse)
async def enroll_student_upload(
    file: UploadFile = File(...),
    student_id: str = Form(...),
    rollno: str = Form(...),
    name: str = Form(...),
    branch: Optional[str] = Form(None),
    year: Optional[int] = Form(None),
    section: Optional[str] = Form(None),
    append_template: bool = Form(False),
):
    """Enrolls a student via direct multipart image upload."""
    try:
        content = await file.read()
        img_bgr = NeuralPipeline.load_from_bytes(content)
        emb, det_score, bbox, quality = pipeline.extract_enrollment_embedding(img_bgr)

        extra_meta = {
            "name": name,
            "branch": branch or "",
            "year": year,
            "section": section or "",
            "enrolled_at": datetime.now(timezone.utc).isoformat(),
            "quality_score": quality.get("quality_score"),
        }

        vector_store.add_or_update_student(
            student_id=student_id,
            rollno=rollno,
            embedding=emb,
            extra_meta=extra_meta,
            append_template=append_template,
        )

        return EnrollmentResponse(
            success=True,
            message="Student face successfully enrolled via file upload.",
            student_id=student_id,
            rollno=rollno,
            name=name,
            embedding_dim=len(emb),
            det_score=round(det_score, 4),
            bbox=bbox,
            quality=quality,
        )
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload enrollment failed: {str(e)}")


@router.post("/identify", response_model=IdentifyResponse)
def identify_faces(payload: IdentifyPayload):
    """Sub-millisecond batched multi-face 1:N identification with FIQA & optional Passive PAD."""
    t0 = time.perf_counter()
    try:
        img_bgr = _load_image_from_payload(payload.image_url, payload.image_base64)
        detected_faces = pipeline.process_image(img_bgr)

        filter_criteria = {}
        if payload.filter_branch:
            filter_criteria["branch"] = payload.filter_branch
        if payload.filter_section:
            filter_criteria["section"] = payload.filter_section
        if payload.filter_year is not None:
            filter_criteria["year"] = payload.filter_year

        matches = _match_detected_faces(
            img_bgr=img_bgr,
            detected_faces=detected_faces,
            top_k=payload.top_k,
            threshold=payload.threshold,
            filter_criteria=filter_criteria,
            include_passive_pad=payload.include_passive_pad,
        )

        inference_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return IdentifyResponse(
            success=True,
            faces_detected=len(detected_faces),
            matches=matches,
            inference_time_ms=inference_time_ms,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Identification error: {str(e)}")


@router.post("/identify/upload", response_model=IdentifyResponse)
async def identify_faces_upload(
    file: UploadFile = File(...),
    threshold: Optional[float] = Form(None),
    filter_branch: Optional[str] = Form(None),
    filter_year: Optional[int] = Form(None),
    filter_section: Optional[str] = Form(None),
):
    """Direct multipart image file identification."""
    t0 = time.perf_counter()
    try:
        content = await file.read()
        img_bgr = NeuralPipeline.load_from_bytes(content)
        detected_faces = pipeline.process_image(img_bgr)

        filter_criteria = {}
        if filter_branch:
            filter_criteria["branch"] = filter_branch
        if filter_section:
            filter_criteria["section"] = filter_section
        if filter_year is not None:
            filter_criteria["year"] = filter_year

        matches = _match_detected_faces(
            img_bgr=img_bgr,
            detected_faces=detected_faces,
            top_k=1,
            threshold=threshold,
            filter_criteria=filter_criteria,
            include_passive_pad=True,
        )

        inference_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return IdentifyResponse(
            success=True,
            faces_detected=len(detected_faces),
            matches=matches,
            inference_time_ms=inference_time_ms,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Identification error: {str(e)}")


@router.post("/verify", response_model=VerifyResponse)
def verify_face(payload: VerifyPayload):
    """True 1:1 multi-template biometric verification against a target enrolled student."""
    try:
        img_bgr = _load_image_from_payload(payload.image_url, payload.image_base64)
        emb, _, _, quality = pipeline.extract_enrollment_embedding(img_bgr)

        verify_res = vector_store.verify_student(
            query_embedding=emb,
            student_id=payload.student_id,
            rollno=payload.rollno,
            threshold=payload.threshold or config.COSINE_THRESHOLD,
        )
        return VerifyResponse(**verify_res, quality=quality)
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Verification failed: {str(e)}")


@router.delete("/remove/{student_id}")
def remove_student(student_id: str):
    """Removes all templates for student_id from the FAISS vector index."""
    success = vector_store.remove_student(student_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Student ID '{student_id}' not found in index.")
    return {"success": True, "message": f"Student '{student_id}' removed from vector index."}


# ================= PHASE 2: ADAPTIVE TILING, TRACKING & WEBSOCKET STREAM =================

@router.post("/audit/tiled", response_model=TiledAuditResponse)
def audit_tiled(payload: TiledAuditPayload):
    """
    Decoupled SAHI Adaptive Tiling + Weighted Boxes Fusion (WBF) + Single Batched ArcFace.
    Eliminates duplicate ArcFace inference on overlapping tile seams!
    """
    t0 = time.perf_counter()
    try:
        img_bgr = _load_image_from_payload(payload.image_url, payload.image_base64)
        h, w = img_bgr.shape[:2]

        merged_dets, img_used, tiles_evaluated = adaptive_tiler.detect_adaptive(
            pipeline=pipeline,
            img_bgr=img_bgr,
            tile_size=(payload.tile_w, payload.tile_h),
            overlap_ratio=payload.overlap_ratio,
        )
        enriched = pipeline.attach_embeddings_and_quality(img_used, merged_dets, compute_quality=True)

        filter_criteria = {}
        if payload.filter_branch:
            filter_criteria["branch"] = payload.filter_branch
        if payload.filter_section:
            filter_criteria["section"] = payload.filter_section
        if payload.filter_year is not None:
            filter_criteria["year"] = payload.filter_year

        matches = _match_detected_faces(
            img_bgr=img_used,
            detected_faces=enriched,
            top_k=1,
            threshold=payload.threshold,
            filter_criteria=filter_criteria,
            include_passive_pad=True,
        )

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return TiledAuditResponse(
            success=True,
            image_dimensions=[w, h],
            tiles_evaluated=tiles_evaluated,
            faces_detected=len(matches),
            matches=matches,
            latency_ms=latency_ms,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Adaptive tiling error: {str(e)}")


@router.post("/audit/session/create")
def create_audit_session(payload: SessionCreatePayload):
    """Initializes a classroom attendance audit session with class metadata & dwell thresholds."""
    session = session_manager.get_or_create(
        session_id=payload.session_id,
        subject=payload.subject or "",
        branch=payload.branch or "",
        section=payload.section or "",
        year=payload.year,
        min_presence_duration_seconds=payload.min_presence_duration_seconds or 900,
        monitoring_duration_seconds=payload.monitoring_duration_seconds or 2400,
    )
    return {
        "success": True,
        "message": f"Audit session '{payload.session_id}' initialized.",
        "session_id": session.session_id,
        "created_at": session.created_at,
        "session_state": session.state,
        "branch": session.branch,
        "year": session.year,
        "section": session.section,
        "subject": session.subject,
        "min_presence_duration_seconds": session.min_presence_duration_seconds,
    }


@router.post("/audit/frame", response_model=StreamFrameResponse)
def audit_stream_frame(payload: StreamFramePayload):
    """
    HTTP video stream ingestion endpoint.
    Runs Direct-ONNX SCRFD + Batched ArcFace on detection frames and Sparse Lucas-Kanade
    Optical Flow + Kalman tracking on intermediate frames, with continuous rPPG + Passive PAD.
    """
    t0 = time.perf_counter()
    try:
        img_bgr = _load_image_from_payload(payload.image_url, payload.image_base64)
        session = session_manager.get_or_create(
            session_id=payload.session_id,
            subject=payload.subject or "",
            branch=payload.branch or "",
            section=payload.section or "",
            year=payload.year,
        )

        telemetry_obj = _build_telemetry(payload.telemetry)
        result = session.process_frame(
            frame_bgr=img_bgr,
            force_detection=payload.force_detection,
            use_adaptive_tiling=payload.use_adaptive_tiling,
            telemetry=telemetry_obj,
        )

        processing_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        session_manager.record_frame_latency(processing_time_ms)

        return StreamFrameResponse(
            success=True,
            session_id=result["session_id"],
            session_state=result.get("session_state", "CAPTURE_ACTIVE"),
            frame_index=result["frame_index"],
            is_detection_frame=result["is_detection_frame"],
            is_reactivation_frame=result.get("is_reactivation_frame", False),
            reactivation_count=result.get("reactivation_count", 0),
            tracked_faces_count=result["tracked_faces_count"],
            tracked_faces=result["tracked_faces"],
            verified_students_count=result["verified_students_count"],
            processing_time_ms=processing_time_ms,
            randomized_trigger=result.get("randomized_trigger"),
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Tracking frame error: {str(e)}")


@router.post("/audit/frame/upload", response_model=StreamFrameResponse)
async def audit_stream_frame_binary(
    file: UploadFile = File(...),
    session_id: str = Form(...),
    force_detection: bool = Form(False),
    use_adaptive_tiling: bool = Form(True),
    thermal_surface_temp: Optional[float] = Form(None),
    thermal_ambient_temp: Optional[float] = Form(None),
    pir_motion_detected: Optional[bool] = Form(None),
    subject: Optional[str] = Form(None),
    branch: Optional[str] = Form(None),
    year: Optional[int] = Form(None),
    section: Optional[str] = Form(None),
):
    """Low-bandwidth binary JPEG frame ingestion (33% smaller payload than Base64)."""
    t0 = time.perf_counter()
    try:
        content = await file.read()
        img_bgr = NeuralPipeline.load_from_bytes(content)
        session = session_manager.get_or_create(
            session_id=session_id,
            subject=subject or "",
            branch=branch or "",
            section=section or "",
            year=year,
        )

        telemetry_obj = None
        if thermal_surface_temp is not None or pir_motion_detected is not None:
            telemetry_obj = SensorTelemetry(
                pir_motion_detected=pir_motion_detected,
                pir_intensity=1.0 if pir_motion_detected else 0.0,
                thermal_surface_temp=thermal_surface_temp,
                thermal_ambient_temp=thermal_ambient_temp,
            )

        result = await asyncio.to_thread(
            session.process_frame,
            img_bgr,
            force_detection,
            use_adaptive_tiling,
            telemetry_obj,
        )
        processing_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        session_manager.record_frame_latency(processing_time_ms)

        return StreamFrameResponse(
            success=True,
            session_id=result["session_id"],
            session_state=result.get("session_state", "CAPTURE_ACTIVE"),
            frame_index=result["frame_index"],
            is_detection_frame=result["is_detection_frame"],
            is_reactivation_frame=result.get("is_reactivation_frame", False),
            reactivation_count=result.get("reactivation_count", 0),
            tracked_faces_count=result["tracked_faces_count"],
            tracked_faces=result["tracked_faces"],
            verified_students_count=result["verified_students_count"],
            processing_time_ms=processing_time_ms,
            randomized_trigger=result.get("randomized_trigger"),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Binary frame audit error: {str(e)}")


@router.websocket("/ws/audit/{session_id}")
async def audit_stream_websocket(websocket: WebSocket, session_id: str):
    """
    Full-Duplex Real-Time WebSocket Auditor Stream.
    Supports both:
      - Text JSON messages: {image_base64, force_detection?, use_adaptive_tiling?, telemetry?, subject?, branch?, year?, section?}
        OR control config messages: {type: "config", subject, branch, year, section, telemetry, use_adaptive_tiling}
      - Raw Binary JPEG/PNG frames (uses last configured telemetry & tiling flags for ultra-low overhead!)
    """
    await websocket.accept()
    session = session_manager.get_or_create(session_id=session_id)
    stream_cfg = {
        "use_adaptive_tiling": True,
        "telemetry": None,
    }

    try:
        while True:
            msg = await websocket.receive()
            if msg["type"] == "websocket.disconnect":
                break

            t0 = time.perf_counter()
            img_bgr = None
            force_det = False
            use_tiling = stream_cfg["use_adaptive_tiling"]
            telemetry_obj = stream_cfg["telemetry"]

            if msg.get("bytes") is not None:
                try:
                    img_bgr = NeuralPipeline.load_from_bytes(msg["bytes"])
                except Exception as decode_err:
                    await websocket.send_json({"success": False, "error": f"Invalid binary frame: {decode_err}"})
                    continue
            elif msg.get("text") is not None:
                try:
                    data = json.loads(msg["text"])
                except Exception as json_err:
                    await websocket.send_json({"success": False, "error": f"Invalid JSON payload: {json_err}"})
                    continue

                if data.get("type") == "config":
                    session.update_metadata(
                        subject=data.get("subject"),
                        branch=data.get("branch"),
                        section=data.get("section"),
                        year=data.get("year"),
                    )
                    if "use_adaptive_tiling" in data:
                        stream_cfg["use_adaptive_tiling"] = bool(data["use_adaptive_tiling"])
                    if "telemetry" in data:
                        stream_cfg["telemetry"] = _build_telemetry(data["telemetry"])
                    await websocket.send_json({"success": True, "type": "config_ack", "session_id": session_id})
                    continue

                if data.get("type") == "ping":
                    await websocket.send_json({"type": "pong", "session_id": session_id})
                    continue

                if data.get("subject") or data.get("branch") or data.get("section") or data.get("year") is not None:
                    session.update_metadata(
                        subject=data.get("subject"),
                        branch=data.get("branch"),
                        section=data.get("section"),
                        year=data.get("year"),
                    )

                b64 = data.get("image_base64")
                if not b64:
                    await websocket.send_json({"success": False, "error": "Missing image_base64 payload"})
                    continue

                try:
                    img_bgr = NeuralPipeline.load_from_base64(b64)
                except Exception as decode_err:
                    await websocket.send_json({"success": False, "error": f"Invalid base64 image: {decode_err}"})
                    continue
                force_det = bool(data.get("force_detection", False))
                use_tiling = bool(data.get("use_adaptive_tiling", stream_cfg["use_adaptive_tiling"]))
                if data.get("telemetry") is not None:
                    telemetry_obj = _build_telemetry(data["telemetry"])

            if img_bgr is None:
                continue

            result = await asyncio.to_thread(
                session.process_frame,
                img_bgr,
                force_det,
                use_tiling,
                telemetry_obj,
            )
            processing_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            session_manager.record_frame_latency(processing_time_ms)

            await websocket.send_json({
                "success": True,
                "session_id": result["session_id"],
                "session_state": result.get("session_state", "CAPTURE_ACTIVE"),
                "frame_index": result["frame_index"],
                "is_detection_frame": result["is_detection_frame"],
                "is_reactivation_frame": result.get("is_reactivation_frame", False),
                "reactivation_count": result.get("reactivation_count", 0),
                "tracked_faces_count": result["tracked_faces_count"],
                "tracked_faces": result["tracked_faces"],
                "verified_students_count": result["verified_students_count"],
                "processing_time_ms": processing_time_ms,
                "randomized_trigger": result.get("randomized_trigger"),
            })
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        try:
            await websocket.send_json({"success": False, "error": str(exc)})
        except Exception:
            pass


@router.get("/audit/session/{session_id}", response_model=SessionSummaryResponse)
def get_session_summary(session_id: str, min_frames: int = 3):
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    return session.get_summary(min_frames_threshold=min_frames)


@router.get("/audit/session/{session_id}/presence", response_model=PresenceBreakdownResponse)
def get_session_presence_breakdown(session_id: str):
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    return PresenceBreakdownResponse(success=True, **session.get_presence_breakdown())


@router.post("/audit/session/{session_id}/reactivate")
def force_session_reactivation(session_id: str):
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    with session.lock:
        session.state = "REACTIVATED"
        session.reactivation_count += 1
        session.last_reactivation_epoch = time.time()
    return {
        "success": True,
        "message": f"Adaptive reactivation #{session.reactivation_count} triggered for session '{session_id}'.",
        "session_state": session.state,
        "reactivation_count": session.reactivation_count,
    }


@router.post("/audit/session/{session_id}/finalize", response_model=SessionSummaryResponse)
def finalize_session(session_id: str, min_frames: int = 3):
    summary = session_manager.close(session_id, min_frames_threshold=min_frames)
    if not summary:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    return summary


@router.get("/audit/consolidated")
def get_consolidated_neural_attendance(
    branch: Optional[str] = None,
    year: Optional[int] = None,
    section: Optional[str] = None,
    subject: Optional[str] = None,
    session_id: Optional[str] = None,
):
    summary = session_manager.find_consolidation(
        branch=branch,
        year=year,
        section=section,
        subject=subject,
        session_id=session_id,
    )
    if not summary:
        return {
            "success": True,
            "found": False,
            "message": "No active or consolidated neural session found matching parameters.",
        }
    return {"success": True, "found": True, "summary": summary}


# ================= PHASE 2: APSCHEDULER TIMETABLE AUTOMATION =================

@router.post("/schedule/register", response_model=ScheduleRegisterResponse)
def register_lecture_schedule(payload: ScheduleRegisterPayload):
    try:
        slot = schedule_manager.schedule_lecture(
            slot_id=payload.slot_id,
            subject=payload.subject,
            branch=payload.branch,
            year=payload.year,
            section=payload.section,
            start_time_str=payload.start_time,
            end_time_str=payload.end_time,
            min_offset_min=payload.min_offset_min or 10,
            max_offset_min=payload.max_offset_min or 25,
            min_presence_duration_min=payload.min_presence_duration_min or 15,
            room=payload.room or "ROOM_101",
            run_relative_seconds=payload.run_relative_seconds,
        )
        return ScheduleRegisterResponse(
            success=True,
            message=f"Lecture '{payload.subject}' scheduled with randomized trigger offset +{slot.random_offset_min}m.",
            slot=slot.to_dict(),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to schedule lecture slot: {str(e)}")


@router.get("/schedule/slots")
def list_scheduled_slots():
    return {
        "success": True,
        "total_slots": len(schedule_manager.scheduled_slots),
        "slots": schedule_manager.get_all_slots(),
    }


@router.post("/schedule/trigger/{slot_id}")
def trigger_slot_now(slot_id: str):
    slot = schedule_manager.trigger_now(slot_id)
    if not slot:
        raise HTTPException(status_code=404, detail=f"Slot '{slot_id}' not found.")
    return {
        "success": True,
        "message": f"Randomized capture event fired for slot '{slot_id}'.",
        "slot": slot.to_dict(),
    }


# ================= PHASE 3: DUAL-LAYER ANTI-SPOOFING & SENSOR FUSION =================

@router.post("/liveness/rppg", response_model=RPPGLivenessResponse)
def evaluate_rppg_buffer(payload: RPPGLivenessPayload):
    """Multi-ROI POS + CHROM hybrid rPPG blood volume pulse evaluation."""
    buffer_arr = np.asarray(payload.rgb_buffer, dtype=np.float32)
    analysis = rppg_detector.analyze_pulse(
        buffer_arr,
        effective_fps=payload.fps,
        timestamps=payload.timestamps,
    )
    return RPPGLivenessResponse(
        is_live=analysis["is_live"],
        liveness_score=analysis["liveness_score"],
        heart_rate_bpm=analysis["heart_rate_bpm"],
        snr_db=analysis["snr_db"],
        dominant_freq_hz=analysis.get("dominant_freq_hz", 0.0),
        algorithm=analysis.get("algorithm", "POS+CHROM"),
        method_consensus=analysis.get("method_consensus", False),
        status=analysis["status"],
        message=analysis["message"],
    )


@router.post("/liveness/passive", response_model=PassivePADResponse)
def evaluate_passive_pad(payload: PassivePADPayload):
    """Instant single-frame Passive Presentation Attack Detection (Moiré, Glare, Chroma, Micro-Texture)."""
    t0 = time.perf_counter()
    try:
        img_bgr = _load_image_from_payload(payload.image_url, payload.image_base64)
        dets, img_used = pipeline.detect_faces(img_bgr)
        results = []
        for det in dets:
            pad = passive_pad_analyzer.analyze(img_used, det["bbox"])
            results.append({"bbox": det["bbox"], "det_score": round(det["det_score"], 4), "passive_pad": pad})
        return PassivePADResponse(
            success=True,
            faces_evaluated=len(results),
            results=results,
            latency_ms=round((time.perf_counter() - t0) * 1000.0, 2),
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Passive PAD evaluation failed: {str(e)}")


@router.post("/sensor/fuse", response_model=FusionEvaluateResponse)
def evaluate_sensor_fusion(payload: FusionEvaluatePayload):
    """Calibrated Multi-Modal Bayesian Sensor Fusion (ArcFace + rPPG + Passive PAD + Thermal + PIR)."""
    telemetry_obj = _build_telemetry(payload.telemetry)

    rppg_dict = {
        "is_live": payload.is_rppg_live,
        "liveness_score": payload.rppg_liveness_score,
        "status": "AUTHENTIC_LIVING_PULSE" if payload.is_rppg_live else "REJECTED_SPOOF_ATTACK",
    }

    pad_dict = None
    if payload.passive_pad_score is not None or payload.is_pad_genuine is not None:
        pad_dict = {
            "pad_score": payload.passive_pad_score if payload.passive_pad_score is not None else 0.75,
            "is_genuine": payload.is_pad_genuine if payload.is_pad_genuine is not None else True,
            "flags": [],
        }

    fusion_res: FusionResult = sensor_fusion_engine.fuse(
        face_similarity=payload.face_similarity,
        rppg_liveness=rppg_dict,
        telemetry=telemetry_obj,
        passive_pad=pad_dict,
    )

    return FusionEvaluateResponse(
        authorized=fusion_res.authorized,
        fused_confidence=fusion_res.fused_confidence,
        security_verdict=fusion_res.security_verdict,
        breakdown=fusion_res.breakdown,
        veto_triggered=fusion_res.veto_triggered,
        veto_reason=fusion_res.veto_reason,
        active_modalities=fusion_res.active_modalities,
    )


# ================= PHASE 4: HEADLESS RTSP / CCTV CAMERA STREAMS =================

@router.post("/cameras/register")
def register_camera_stream(payload: CameraRegisterPayload):
    """Registers a classroom RTSP / IP CCTV / local video stream for headless Invisible Auditing."""
    src = int(payload.stream_source) if payload.stream_source.isdigit() else payload.stream_source
    worker = camera_manager.register_camera(
        camera_id=payload.camera_id,
        room=payload.room,
        stream_source=src,
        session_id=payload.session_id,
        subject=payload.subject or "",
        branch=payload.branch or "",
        year=payload.year,
        section=payload.section or "",
        target_fps=payload.target_fps,
        use_adaptive_tiling=payload.use_adaptive_tiling,
        auto_start=payload.auto_start,
        max_frames=payload.max_frames,
    )
    return {"success": True, "camera": worker.to_dict()}


@router.get("/cameras")
def list_camera_streams():
    """Lists all registered classroom CCTV/RTSP camera streams and live auditing telemetry."""
    return {"success": True, "cameras": camera_manager.list_cameras()}


@router.post("/cameras/{camera_id}/start")
def start_camera_stream(camera_id: str):
    cam = camera_manager.get(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail=f"Camera '{camera_id}' not found.")
    cam.start()
    return {"success": True, "camera": cam.to_dict()}


@router.post("/cameras/{camera_id}/stop")
def stop_camera_stream(camera_id: str):
    cam = camera_manager.get(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail=f"Camera '{camera_id}' not found.")
    cam.stop()
    return {"success": True, "camera": cam.to_dict()}


@router.get("/cameras/{camera_id}/snapshot")
def get_camera_snapshot(camera_id: str):
    """Returns the latest HUD-annotated JPEG frame from a headless classroom camera."""
    cam = camera_manager.get(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail=f"Camera '{camera_id}' not found.")
    jpg = cam.get_snapshot_jpeg()
    if not jpg:
        raise HTTPException(status_code=404, detail=f"No snapshot available yet for camera '{camera_id}'.")
    return Response(content=jpg, media_type="image/jpeg")
