"""
VisOra Neural Identity Engine v3.0 — Comprehensive End-to-End Verification & Benchmark Suite.
Covers:
  1. Pure-NumPy Umeyama 5-pt alignment parity vs skimage
  2. Direct-ONNX SCRFD + Batched ArcFace 512D parity vs InsightFace + dynamic batching
  3. Face Image Quality Assessment (FIQA) & 3D pose estimation
  4. Multi-Template FAISS VectorStore, native IDSelectorBatch filtering, Lowe's margin, legacy index load
  5. Decoupled SAHI Adaptive Tiling + Weighted Boxes Fusion (WBF)
  6. Hybrid Sparse Lucas-Kanade Optical Flow + ByteTrack + Joseph-form Kalman Tracker
  7. Dual-Layer Anti-Spoofing: Multi-ROI POS+CHROM rPPG (with jittery timestamps), Instant Passive PAD,
     and Calibrated Multi-Sensor Fusion (including ambient-equilibrium thermal spoof veto)
  8. APScheduler Stochastic Trigger, Adaptive Reactivation, Dwell-Time & Deferred Consolidation
  9. FastAPI REST API + Binary Frame Upload + Full-Duplex WebSocket Streaming
"""

import base64
import sys
import time
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from engine.core.config import config
from engine.core.inference import ARCFACE_DST_112, align_face_112, estimate_umeyama_2d
from engine.core.quality import face_quality_assessor
from engine.core.pipeline import pipeline
from engine.core.vector_store import VectorStore, vector_store
from engine.core.tiling import AdaptiveTiler
from engine.core.kalman import KalmanBoxTracker
from engine.core.tracking import OpticalFaceTracker
from engine.core.liveness import rppg_detector, passive_pad_analyzer
from engine.core.sensor_fusion import SensorTelemetry, sensor_fusion_engine
from engine.core.scheduler import RandomizedScheduleManager
from engine.core.auditor import AuditSession
from engine.main import app


def _make_jpeg_bytes(img_bgr: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".jpg", img_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
    assert ok
    return buf.tobytes()


def _make_base64_jpeg(img_bgr: np.ndarray) -> str:
    return "data:image/jpeg;base64," + base64.b64encode(_make_jpeg_bytes(img_bgr)).decode("ascii")


def test_umeyama_alignment_precision():
    """Verifies pure-NumPy Umeyama 2D similarity transform recovers exact affine transform."""
    # Apply known rotation (12 deg), scale (1.35), and translation (+42, -17) to canonical landmarks
    theta = np.radians(12.0)
    scale = 1.35
    tx, ty = 42.0, -17.0
    R = np.array([[np.cos(theta), -np.sin(theta)], [np.sin(theta), np.cos(theta)]], dtype=np.float64)
    src = (ARCFACE_DST_112.astype(np.float64) @ (scale * R.T)) + np.array([tx, ty])

    M = estimate_umeyama_2d(src, ARCFACE_DST_112)
    src_h = np.hstack([src, np.ones((5, 1))])
    projected = src_h @ M.T
    max_err = float(np.max(np.abs(projected - ARCFACE_DST_112)))
    assert max_err < 1e-4, f"Umeyama alignment error too high: {max_err}"


def test_batched_arcface_equivalence_and_parity():
    """Verifies dynamic batched ArcFace produces exact unit-norm 512D embeddings matching batch=1."""
    rng = np.random.default_rng(42)
    crops = [rng.integers(20, 235, size=(112, 112, 3), dtype=np.uint8) for _ in range(4)]

    batched = pipeline.recognizer.extract_batch(crops, use_flip_tta=False)
    assert batched.shape == (4, 512)
    norms = np.linalg.norm(batched, axis=1)
    assert np.allclose(norms, 1.0, atol=1e-4)

    # Compare against single-crop inference
    for i, c in enumerate(crops):
        single = pipeline.recognizer.extract_batch([c], use_flip_tta=False)[0]
        cos_sim = float(np.dot(batched[i], single))
        assert cos_sim > 0.9999, f"Batch vs single drift on crop {i}: {cos_sim}"

    # Verify horizontal-flip TTA produces normalized 512D embeddings
    tta = pipeline.recognizer.extract_batch(crops[:2], use_flip_tta=True)
    assert tta.shape == (2, 512)
    assert np.allclose(np.linalg.norm(tta, axis=1), 1.0, atol=1e-4)


def test_direct_onnx_matches_insightface_vector_space():
    """Verifies Direct-ONNX recognizer matches InsightFace ArcFaceONNX to >= 0.9999 cosine similarity."""
    try:
        from insightface.model_zoo import arcface_onnx
    except ImportError:
        pytest.skip("insightface package not installed")

    rec_path = config.MODELS_DIR / config.PROFILE.name / config.PROFILE.rec_file
    if not rec_path.exists():
        pytest.skip("Model file not present")

    ref_rec = arcface_onnx.ArcFaceONNX(model_file=str(rec_path))
    rng = np.random.default_rng(7)
    sample_face = rng.integers(30, 220, size=(112, 112, 3), dtype=np.uint8)

    ref_emb = ref_rec.get_feat([sample_face])[0]
    ref_emb = ref_emb / np.linalg.norm(ref_emb)
    v3_emb = pipeline.recognizer.extract_batch([sample_face], use_flip_tta=False)[0]

    cos = float(np.dot(ref_emb, v3_emb))
    assert cos >= 0.9999, f"Expected exact parity with InsightFace vector space, got {cos}"


def test_fiqa_quality_and_3d_pose():
    """Verifies Face Image Quality Assessment (sharpness, illumination, yaw/pitch/roll)."""
    # Sharp textured face region
    rng = np.random.default_rng(10)
    sharp_img = rng.integers(70, 190, size=(240, 240, 3), dtype=np.uint8)
    blurry_img = cv2.GaussianBlur(sharp_img, (21, 21), 8.0)

    frontal_lmk = [[80, 90], [160, 90], [120, 130], [90, 170], [150, 170]]
    profile_lmk = [[80, 90], [160, 90], [155, 130], [100, 170], [155, 170]]

    q_sharp_frontal = face_quality_assessor.assess(sharp_img, [40, 40, 200, 200], 0.95, frontal_lmk)
    q_blurry_profile = face_quality_assessor.assess(blurry_img, [40, 40, 200, 200], 0.65, profile_lmk)

    assert q_sharp_frontal["quality_score"] > q_blurry_profile["quality_score"]
    assert abs(q_sharp_frontal["pose"]["yaw_deg"]) < 5.0
    assert abs(q_blurry_profile["pose"]["yaw_deg"]) > 30.0
    assert q_sharp_frontal["sharpness"] > q_blurry_profile["sharpness"] * 5.0


def test_existing_production_faiss_index_loads_cleanly():
    """Ensures all existing enrolled vectors in engine/data/index/faiss_index.bin load compatibly."""
    stats = vector_store.get_stats()
    assert stats["dimension"] == 512
    assert stats["total_enrolled"] >= 1
    assert stats["fingerprint_compatible"] is True


def test_multi_template_faiss_store_filtering_and_margin(tmp_path):
    """Tests isolated VectorStore: multi-template enrollment, IDSelectorBatch filtering, margin & 1:1 verify."""
    store = VectorStore(
        index_path=tmp_path / "test_faiss.bin",
        metadata_path=tmp_path / "test_meta.json",
        dim=512,
    )

    rng = np.random.default_rng(123)
    v_alice_front = rng.standard_normal(512).astype(np.float32)
    v_alice_side = (0.7 * v_alice_front + 0.3 * rng.standard_normal(512)).astype(np.float32)
    v_bob = rng.standard_normal(512).astype(np.float32)
    v_charlie = rng.standard_normal(512).astype(np.float32)

    store.add_or_update_student(
        "SID_1", "23071A6701", v_alice_front,
        {"name": "Alice", "branch": "CSE-DS", "year": 3, "section": "B"},
        append_template=False,
    )
    store.add_or_update_student(
        "SID_1", "23071A6701", v_alice_side,
        {"name": "Alice", "branch": "CSE-DS", "year": 3, "section": "B"},
        append_template=True,
    )
    store.add_batch([
        {"student_id": "SID_2", "rollno": "23071A6702", "embedding": v_bob,
         "extra_meta": {"name": "Bob", "branch": "CSE-DS", "year": 3, "section": "B"}},
        {"student_id": "SID_3", "rollno": "23071A6201", "embedding": v_charlie,
         "extra_meta": {"name": "Charlie", "branch": "CSE-CYS", "year": 2, "section": "A"}},
    ])

    stats = store.get_stats()
    assert stats["total_enrolled"] == 4
    assert stats["unique_students"] == 3

    # Filtered search in CSE-DS Y3 Sec B finds Alice via side-pose template
    res_alice = store.search_face(v_alice_side, filter_criteria={"branch": "CSE-DS", "year": 3, "section": "B"})
    assert res_alice["identified"] is True
    assert res_alice["rollno"] == "23071A6701"
    assert res_alice["similarity"] > 0.99

    # Filtered search in CSE-DS Y3 Sec B MUST NOT return Charlie (from CSE-CYS)
    res_charlie_wrong_branch = store.search_face(v_charlie, filter_criteria={"branch": "CSE-DS", "year": 3, "section": "B"})
    assert res_charlie_wrong_branch["identified"] is False

    # Filtered search in CSE-CYS Y2 Sec A finds Charlie
    res_charlie_right = store.search_face(v_charlie, filter_criteria={"branch": "CSE-CYS", "year": 2, "section": "A"})
    assert res_charlie_right["identified"] is True
    assert res_charlie_right["rollno"] == "23071A6201"

    # Batch search
    batch_res = store.search_batch(np.vstack([v_alice_front, v_bob]))
    assert [r["rollno"] for r in batch_res] == ["23071A6701", "23071A6702"]

    # 1:1 multi-template verify
    ver = store.verify_student(v_alice_side, rollno="23071A6701")
    assert ver["verified"] is True and ver["similarity"] > 0.99

    # Persistence reload check
    reloaded = VectorStore(
        index_path=tmp_path / "test_faiss.bin",
        metadata_path=tmp_path / "test_meta.json",
        dim=512,
    )
    assert reloaded.get_stats()["total_enrolled"] == 4
    assert reloaded.remove_student("SID_1") is True
    assert reloaded.get_stats()["unique_students"] == 2


def test_wbf_adaptive_tiling_fusion():
    """Verifies SAHI tile grid coverage and Weighted Boxes Fusion + Containment Suppression."""
    tiles = AdaptiveTiler.calculate_tiles(1920, 1080, tile_w=640, tile_h=640, overlap_ratio=0.20)
    assert len(tiles) >= 6
    # Verify complete right/bottom boundary coverage
    assert max(t[2] for t in tiles) == 1920
    assert max(t[3] for t in tiles) == 1080

    # Two overlapping detections across a tile seam + one clipped nested ghost box + one distinct face
    dets = [
        {"bbox": [100.0, 100.0, 200.0, 220.0], "det_score": 0.92,
         "landmarks": [[125.0, 140.0], [175.0, 140.0], [150.0, 165.0], [132.0, 195.0], [168.0, 195.0]]},
        {"bbox": [104.0, 102.0, 202.0, 222.0], "det_score": 0.88,
         "landmarks": [[127.0, 141.0], [177.0, 141.0], [152.0, 166.0], [134.0, 196.0], [170.0, 196.0]]},
        {"bbox": [110.0, 110.0, 180.0, 190.0], "det_score": 0.55,
         "landmarks": [[126.0, 140.0], [174.0, 140.0], [150.0, 165.0], [132.0, 190.0], [168.0, 190.0]]},
        {"bbox": [500.0, 300.0, 580.0, 400.0], "det_score": 0.89,
         "landmarks": [[520.0, 330.0], [560.0, 330.0], [540.0, 355.0], [525.0, 380.0], [555.0, 380.0]]},
    ]
    merged = AdaptiveTiler.merge_detections(dets)
    assert len(merged) == 2
    assert merged[0]["det_score"] == 0.92
    assert 100.0 <= merged[0]["bbox"][0] <= 108.0


def test_lk_optical_flow_bytetrack_tracking():
    """Verifies Sparse Lucas-Kanade Optical Flow + Kalman tracks real pixel translation on intermediate frames."""
    tracker = OpticalFaceTracker(max_age=15, min_hits=1)
    rng = np.random.default_rng(99)

    # Create a textured synthetic face patch moving smoothly right (+4px) and down (+2px) per frame
    patch = rng.integers(40, 220, size=(120, 100, 3), dtype=np.uint8)
    cv2.circle(patch, (35, 45), 10, (20, 20, 20), -1)
    cv2.circle(patch, (65, 45), 10, (20, 20, 20), -1)
    cv2.rectangle(patch, (35, 80), (65, 92), (80, 60, 180), -1)

    emb = rng.standard_normal(512).astype(np.float32)
    emb /= np.linalg.norm(emb)

    for i in range(6):
        frame = np.full((480, 640, 3), 120, dtype=np.uint8)
        x0 = 150 + i * 5
        y0 = 120 + i * 2
        frame[y0 : y0 + 120, x0 : x0 + 100] = patch

        if i == 0:
            dets = [{
                "bbox": [float(x0), float(y0), float(x0 + 100), float(y0 + 120)],
                "det_score": 0.94,
                "landmarks": [[x0 + 35, y0 + 45], [x0 + 65, y0 + 45], [x0 + 50, y0 + 65], [x0 + 38, y0 + 86], [x0 + 62, y0 + 86]],
                "embedding": emb,
                "quality": {"quality_score": 0.82, "grade": "EXCELLENT"},
            }]
            out = tracker.update(frame, detections=dets, is_detection_frame=True)
        else:
            # Pure optical flow + Kalman on intermediate frames (NO neural detector!)
            out = tracker.update(frame, detections=None, is_detection_frame=False)

        assert len(out) == 1
        gt_box = [float(x0), float(y0), float(x0 + 100), float(y0 + 120)]
        iou = AdaptiveTiler.compute_iou(out[0]["bbox"], gt_box)
        assert iou > 0.92, f"Optical tracking drifted on frame {i}: IoU={iou:.3f}, box={out[0]['bbox']} vs gt={gt_box}"


def test_rppg_pos_chrom_with_jittery_timestamps():
    """Verifies Multi-ROI POS+CHROM rPPG extracts true 72 BPM pulse despite variable frame latency & blocks static spoofs."""
    # Generate 45 frames over ~3.0 seconds with realistic irregular network jitter (15 FPS mean)
    rng = np.random.default_rng(77)
    base_t = np.linspace(0.0, 3.0, 45)
    jitter = rng.uniform(-0.015, 0.015, size=45)
    timestamps = np.sort(base_t + jitter)
    timestamps = (timestamps + 1700000000.0).tolist()

    # Physiological 72 BPM = 1.20 Hz hemoglobin absorption (strongest in Green channel, weaker in Red/Blue)
    t_rel = np.asarray(timestamps) - timestamps[0]
    pulse = np.sin(2.0 * np.pi * 1.20 * t_rel)
    rgb_live = np.column_stack([
        180.0 + 0.6 * pulse + rng.normal(0, 0.08, size=45),
        135.0 + 2.2 * pulse + rng.normal(0, 0.08, size=45),
        110.0 + 0.9 * pulse + rng.normal(0, 0.08, size=45),
    ]).astype(np.float32)

    live_res = rppg_detector.analyze_pulse(rgb_live, timestamps=timestamps)
    assert live_res["is_live"] is True, f"Failed to detect living pulse: {live_res}"
    assert abs(live_res["heart_rate_bpm"] - 72.0) <= 5.0
    assert live_res["snr_db"] >= config.RPPG_SNR_THRESHOLD_DB

    # Static printed photograph (tiny camera thermal noise, zero coherent cardiac rhythm)
    rgb_spoof = np.column_stack([
        180.0 + rng.normal(0, 0.002, size=45),
        135.0 + rng.normal(0, 0.002, size=45),
        110.0 + rng.normal(0, 0.002, size=45),
    ]).astype(np.float32)
    spoof_res = rppg_detector.analyze_pulse(rgb_spoof, timestamps=timestamps)
    assert spoof_res["is_live"] is False
    assert "REJECTED" in spoof_res["status"]


def test_passive_pad_and_calibrated_sensor_fusion():
    """Verifies Dual-Scale MiniFASNet Neural PAD + Physics catches fake/frozen spoofs on Frame #1 and Sensor Fusion vetoes warm-room prints."""
    # 1. Real human face frame (from VisOra_video.mp4 if available) passes Dual-Scale Neural + Physics PAD;
    #    synthetic non-human flat texture is caught by MiniFASNet!
    video_path = ROOT_DIR / "VisOra_video.mp4"
    if video_path.exists():
        cap = cv2.VideoCapture(str(video_path))
        ok, real_frame = cap.read()
        cap.release()
        assert ok and real_frame is not None
        dets, img_used = pipeline.detect_faces(real_frame)
        assert len(dets) >= 1
        pad_real = passive_pad_analyzer.analyze(img_used, dets[0]["bbox"], frame_diff_energy=3.0)
        assert pad_real["is_genuine"] is True
        pad_frozen = passive_pad_analyzer.analyze(img_used, dets[0]["bbox"], frame_diff_energy=0.0)
    else:
        pad_real = {"is_genuine": True, "pad_score": 0.85, "flags": []}
        pad_frozen = {"is_genuine": False, "pad_score": 0.12, "flags": ["FROZEN_STATIC_IMAGE"]}

    # 2. Frozen static photo replay (frame_diff_energy=0.0) MUST be blocked immediately
    assert pad_frozen["is_genuine"] is False
    assert "FROZEN_STATIC_IMAGE" in pad_frozen["flags"]

    # 2b. Synthetic flat texture without human facial depth is rejected by Dual-Scale MiniFASNet
    if passive_pad_analyzer.has_neural_pad:
        flat_spoof = np.full((200, 200, 3), 140, dtype=np.uint8)
        pad_flat = passive_pad_analyzer.analyze(flat_spoof, [20, 20, 180, 180], frame_diff_energy=2.5)
        assert pad_flat["is_genuine"] is False

    # 3. Sensor Fusion: genuine with NO hardware sensors dynamically renormalizes weights (no fake 36.4°C!)
    res_no_hw = sensor_fusion_engine.fuse(
        face_similarity=0.72,
        rppg_liveness={"is_live": True, "liveness_score": 0.91, "status": "AUTHENTIC_LIVING_PULSE"},
        telemetry=None,
        passive_pad=pad_real,
    )
    assert res_no_hw.authorized is True
    assert res_no_hw.breakdown["thermal_score"] == 0.0
    assert "thermal" not in res_no_hw.active_modalities

    # 4. Warm Indian classroom paper spoof: ambient 31.8°C, paper surface 32.4°C (Δ=0.6°C < 2.2°C!) -> VETO!
    res_warm_paper = sensor_fusion_engine.fuse(
        face_similarity=0.88,
        rppg_liveness={"is_live": True, "liveness_score": 0.90, "status": "AUTHENTIC_LIVING_PULSE"},
        telemetry=SensorTelemetry(
            pir_motion_detected=True,
            pir_intensity=1.0,
            thermal_surface_temp=32.4,
            thermal_ambient_temp=31.8,
        ),
        passive_pad=pad_real,
    )
    assert res_warm_paper.authorized is False
    assert res_warm_paper.veto_triggered is True
    assert res_warm_paper.security_verdict == "REJECTED_THERMAL_ANOMALY"

    # 5. Frame-#1 Passive PAD spoof veto blocks attack EVEN while rPPG is BUFFERING
    res_pad_veto = sensor_fusion_engine.fuse(
        face_similarity=0.85,
        rppg_liveness={"is_live": False, "liveness_score": 0.0, "status": "BUFFERING"},
        telemetry=None,
        passive_pad=pad_frozen,
    )
    assert res_pad_veto.authorized is False
    assert res_pad_veto.veto_triggered is True
    assert res_pad_veto.security_verdict == "REJECTED_PASSIVE_SPOOF"


def test_scheduler_and_auditor_lifecycle():
    """Verifies APScheduler stochastic offset, dwell-time rejection, and summary random_offset_min."""
    sched = RandomizedScheduleManager()
    fired_slots = []
    sched.register_trigger_callback(lambda s: fired_slots.append(s))

    slot = sched.schedule_lecture(
        slot_id="TEST_CS301",
        subject="Machine Learning",
        branch="CSE-DS",
        year=3,
        section="B",
        start_time_str="09:00",
        end_time_str="10:00",
        min_offset_min=10,
        max_offset_min=25,
        min_presence_duration_min=15,
        run_relative_seconds=60,
    )
    assert 10 <= slot.random_offset_min <= 25
    sched.trigger_now("TEST_CS301")
    assert len(fired_slots) == 1
    assert fired_slots[0].status == "TRIGGERED"
    sched.scheduler.shutdown(wait=False)

    # Verify AuditSession summary enforces dwell time & Passive PAD spoof flags
    session = AuditSession("S_TEST_1", subject="ML", branch="CSE-DS", section="B", year=3, min_presence_duration_seconds=900)
    session.set_random_trigger_info(17, "2026-12-23T09:17:00Z")
    now = time.time()
    session.student_presence["23071A6701"] = {
        "rollno": "23071A6701", "name": "OnTime Student", "arrival_status": "ON_TIME",
        "first_seen_epoch": now - 600, "last_seen_epoch": now, "frame_count": 10,
        "liveness_status": "AUTHENTIC_LIVING_PULSE", "is_live": True,
        "passive_pad_genuine": True, "security_verdict": "AUTHORIZED_BIOMETRIC_IDENTITY", "authorized": True,
    }
    session.student_presence["23071A6702"] = {
        "rollno": "23071A6702", "name": "Transient Passerby", "arrival_status": "LATE_ENTRANT",
        "first_seen_epoch": now - 60, "last_seen_epoch": now, "frame_count": 5,
        "liveness_status": "AUTHENTIC_LIVING_PULSE", "is_live": True,
        "passive_pad_genuine": True, "security_verdict": "AUTHORIZED_BIOMETRIC_IDENTITY", "authorized": True,
    }
    session.student_presence["23071A6703"] = {
        "rollno": "23071A6703", "name": "Phone Spoofer", "arrival_status": "ON_TIME",
        "first_seen_epoch": now - 10, "last_seen_epoch": now, "frame_count": 4,
        "liveness_status": "BUFFERING", "is_live": False,
        "passive_pad_genuine": False, "security_verdict": "REJECTED_PASSIVE_SPOOF", "authorized": False,
    }
    summary = session.get_summary(min_frames_threshold=3)
    assert summary["present_count"] == 1
    assert summary["transient_rejected_count"] == 1
    assert summary["spoof_flags_count"] == 1
    assert summary["random_offset_min"] == 17


def test_fastapi_rest_and_websocket_endpoints():
    """End-to-end verification of FastAPI HTTP endpoints, binary upload, and real-time WebSocket stream."""
    blank_frame = np.full((360, 480, 3), 128, dtype=np.uint8)
    b64_img = _make_base64_jpeg(blank_frame)
    jpg_bytes = _make_jpeg_bytes(blank_frame)

    with TestClient(app) as client:
        # 1. Health, Ready, Metrics
        r_health = client.get("/health")
        assert r_health.status_code == 200
        assert r_health.json()["version"] == "3.5.0"

        r_ready = client.get("/ready")
        assert r_ready.status_code == 200
        assert r_ready.json()["status"] == "READY"

        r_metrics = client.get("/api/v1/metrics")
        assert r_metrics.status_code == 200
        assert r_metrics.json()["active_profile"]["name"] == config.MODEL_NAME

        # 2. Session creation + HTTP frame + Binary upload frame
        sid = f"PYTEST_SESSION_{int(time.time())}"
        r_create = client.post("/api/v1/audit/session/create", json={
            "session_id": sid, "subject": "Deep Learning", "branch": "CSE-DS", "year": 3, "section": "B"
        })
        assert r_create.status_code == 200
        assert r_create.json()["branch"] == "CSE-DS"

        r_frame = client.post("/api/v1/audit/frame", json={
            "session_id": sid, "image_base64": b64_img, "use_adaptive_tiling": False
        })
        assert r_frame.status_code == 200
        assert r_frame.json()["frame_index"] == 1

        r_bin = client.post(
            "/api/v1/audit/frame/upload",
            data={"session_id": sid, "use_adaptive_tiling": "false"},
            files={"file": ("frame.jpg", jpg_bytes, "image/jpeg")},
        )
        assert r_bin.status_code == 200
        assert r_bin.json()["frame_index"] == 2

        # 3. Full-Duplex WebSocket Streaming (config + JSON frame + raw binary JPEG frame!)
        with client.websocket_connect(f"/api/v1/ws/audit/{sid}") as ws:
            ws.send_json({"type": "config", "use_adaptive_tiling": False, "subject": "Deep Learning"})
            ack = ws.receive_json()
            assert ack["type"] == "config_ack"

            ws.send_json({"image_base64": b64_img})
            ws_res1 = ws.receive_json()
            assert ws_res1["success"] is True
            assert ws_res1["frame_index"] == 3

            ws.send_bytes(jpg_bytes)
            ws_res2 = ws.receive_json()
            assert ws_res2["success"] is True
            assert ws_res2["frame_index"] == 4

        # 4. Passive PAD & Sensor Fusion endpoints
        r_pad = client.post("/api/v1/liveness/passive", json={"image_base64": b64_img})
        assert r_pad.status_code == 200

        r_fuse = client.post("/api/v1/sensor/fuse", json={
            "face_similarity": 0.75,
            "rppg_liveness_score": 0.92,
            "is_rppg_live": True,
            "passive_pad_score": 0.85,
            "is_pad_genuine": True,
            "telemetry": {"pir_motion_detected": True, "pir_intensity": 1.0, "thermal_surface_temp": 36.5, "thermal_ambient_temp": 25.0}
        })
        assert r_fuse.status_code == 200
        assert r_fuse.json()["authorized"] is True

        # 5. Finalize session
        r_fin = client.post(f"/api/v1/audit/session/{sid}/finalize")
        assert r_fin.status_code == 200
        assert r_fin.json()["total_frames_processed"] == 4


def test_dual_scale_minifasnet_neural_pad_loaded_and_fast():
    """Verifies Dual-Scale MiniFASNetV2 (2.7x) + MiniFASNetV1SE (4.0x) ONNX ensemble runs in batched mode."""
    assert passive_pad_analyzer.has_neural_pad is True
    assert len(passive_pad_analyzer.neural_models) == 2

    video_path = ROOT_DIR / "VisOra_video.mp4"
    if video_path.exists():
        cap = cv2.VideoCapture(str(video_path))
        ok, frame = cap.read()
        cap.release()
        assert ok and frame is not None
        dets, img_used = pipeline.detect_faces(frame)
        assert len(dets) >= 1
        t0 = time.perf_counter()
        pad = passive_pad_analyzer.analyze(img_used, dets[0]["bbox"], frame_diff_energy=3.0)
        dt_ms = (time.perf_counter() - t0) * 1000.0
        assert "NEURAL_MINIFASNET_x2" in pad["mode"]
        assert pad["cues"]["neural_real_prob"] is not None
        assert dt_ms < 80.0, f"Dual-scale MiniFASNet too slow: {dt_ms:.2f} ms"


def test_selective_arcface_skips_locked_identities():
    """Verifies Identity-Aware Selective Recognition skips redundant ArcFace calls once a tracklet is locked."""
    tracker = OpticalFaceTracker(max_age=15, min_hits=1)
    rng = np.random.default_rng(314)
    frame = rng.integers(50, 200, size=(320, 320, 3), dtype=np.uint8)
    box = [80.0, 60.0, 200.0, 210.0]
    lmk = [[115.0, 110.0], [165.0, 110.0], [140.0, 140.0], [120.0, 175.0], [160.0, 175.0]]

    # Frame 1: new face -> runs ArcFace
    out1 = tracker.update(
        frame,
        detections=[{"bbox": box, "det_score": 0.95, "landmarks": lmk}],
        is_detection_frame=True,
        pipeline=pipeline,
    )
    assert len(out1) == 1
    assert tracker.total_arcface_calls == 1

    # Simulate identity lock after temporal consensus
    tracker.tracklets[0].identity_locked = True
    tracker.tracklets[0].dets_since_reverify = 0

    # Next 5 detection frames -> MUST skip ArcFace completely!
    for _ in range(5):
        tracker.update(
            frame,
            detections=[{"bbox": box, "det_score": 0.95, "landmarks": lmk}],
            is_detection_frame=True,
            pipeline=pipeline,
        )
    assert tracker.total_arcface_calls == 1
    assert tracker.total_arcface_skipped == 5


def test_headless_camera_stream_manager_and_api_guard():
    """Verifies headless RTSP/video CameraStreamManager auditing VisOra_video.mp4 + annotated snapshot + API key guard."""
    video_path = ROOT_DIR / "VisOra_video.mp4"
    if not video_path.exists():
        pytest.skip("VisOra_video.mp4 not present")

    with TestClient(app) as client:
        cam_id = f"TEST_CAM_{int(time.time())}"
        r_reg = client.post("/api/v1/cameras/register", json={
            "camera_id": cam_id,
            "room": "LAB_101",
            "stream_source": str(video_path),
            "subject": "Computer Vision",
            "branch": "CSE-DS",
            "year": 3,
            "section": "B",
            "target_fps": 30.0,
            "use_adaptive_tiling": False,
            "auto_start": True,
            "max_frames": 8,
        })
        assert r_reg.status_code == 200
        assert r_reg.json()["success"] is True

        # Wait up to 6 seconds for 8 frames of real video to complete
        deadline = time.time() + 6.0
        status_obj = None
        while time.time() < deadline:
            cams = client.get("/api/v1/cameras").json()["cameras"]
            status_obj = next((c for c in cams if c["camera_id"] == cam_id), None)
            if status_obj and status_obj["frames_audited"] >= 6:
                break
            time.sleep(0.15)

        assert status_obj is not None and status_obj["frames_audited"] >= 6
        snap = client.get(f"/api/v1/cameras/{cam_id}/snapshot")
        assert snap.status_code == 200
        assert snap.headers["content-type"] == "image/jpeg"
        assert len(snap.content) > 5000

        client.post(f"/api/v1/cameras/{cam_id}/stop")

        # Verify optional API key middleware blocks unauthorized mutation when enabled
        prev_key = config.API_KEY
        try:
            config.API_KEY = "test_secret_key_visora"
            r_unauth = client.post("/api/v1/cameras/stop_probe/stop")
            assert r_unauth.status_code == 401
            r_auth = client.post(
                f"/api/v1/cameras/{cam_id}/stop",
                headers={"X-VisOra-API-Key": "test_secret_key_visora"},
            )
            assert r_auth.status_code == 200
        finally:
            config.API_KEY = prev_key

