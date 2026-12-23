# VisOra Neural Identity Engine v3.5 ("Invisible Auditor" Direct-ONNX + Neural FAS Core)
**Patent Application No:** `202641036876` (Published by Indian Patent Office)

VisOra v3.5 is a production-hardened, pure **ONNX Runtime** biometric auditing engine combining **Direct SCRFD + Batched ArcFace 512D**, **Identity-Aware Selective Recognition**, **Decoupled WBF SAHI Tiling**, **Sparse Lucas-Kanade + ByteTrack Optical Tracking**, **3-Tier Anti-Spoofing (Dual-Scale MiniFASNetV2/V1SE Neural FAS + Multi-ROI POS/CHROM rPPG + Calibrated PIR/Thermal Fusion)**, **Headless RTSP/CCTV Classroom Ingestion**, **Raw Binary WebSocket Streaming**, and **Sub-Millisecond FAISS `IDSelectorBatch` Search**.

---

## Core Architecture (v3.5)

- **Direct Pure-ONNX Runtime Core (`core/inference.py`, `core/pipeline.py`)**: Tuned `SessionOptions` (`ORT_ENABLE_ALL`, thread pinning, auto hardware providers: CUDA / DirectML / OpenVINO / CoreML / CPU), decoupled **SCRFDDetector** (`det_500m`, `det_10g`, `scrfd_10g_bnkps`), pure-NumPy **Umeyama 5-point alignment**, and **Batched ArcFace 512D** dynamic `(N, 3, 112, 112)` inference with `>= 0.9999` InsightFace parity and zero Cython build dependencies.
- **Identity-Aware Selective ArcFace Recognition (`core/tracking.py`, `core/auditor.py`)**: Runs detection-only SCRFD + spatial ByteTrack matching first, then executes ArcFace ONLY on unlocked, brand-new, spatially overlapping, or periodic heartbeat-reverify faces — cutting steady-state crowd ArcFace compute by **80–90%**.
- **3-Tier Anti-Spoofing (`core/liveness.py`, `core/sensor_fusion.py`)**:
  - **Tier 1 — Dual-Scale Neural MiniFASNet Ensemble (Frame #1, ~11 ms CPU)**: Runs `2.7_80x80_MiniFASNetV2.onnx` (skin micro-texture & print edges) + `4_0_0_80x80_MiniFASNetV1SE.onnx` (phone bezel, hands, depth context) in batched ONNX mode, fused with physics Moiré/glare/frozen-frame forensics to block paper printouts and OLED screen replays immediately.
  - **Tier 2 — Multi-ROI POS + CHROM Hybrid rPPG**: Uses 5-point landmarks to isolate Forehead + Left Cheek + Right Cheek (strictly excluding eyes/blinks) with timestamp-uniform resampling for jitter immunity.
  - **Tier 3 — Calibrated PIR + Thermal Fusion**: Dynamic weight renormalization when hardware sensors are absent, plus absolute (`<31°C` / `>41.5°C`) and ambient-differential (`T_skin - T_ambient`) thermal vetoes.
- **Headless RTSP / IP CCTV Camera Manager (`core/camera_worker.py`)**: Ingests `rtsp://` classroom CCTV cameras, USB cameras, or MP4 feeds in background zero-backlog threads, auto-binds to **APScheduler** stochastic triggers by `room`, and serves HUD-annotated live snapshots (`/api/v1/cameras/{camera_id}/snapshot`).
- **Multi-Template FAISS Vector Store (`core/vector_store.py`)**: Native `faiss.IDSelectorBatch` section filtering (**30 µs** on 10,000 students), multi-template gallery per student, atomic batch enrollment (`/api/v1/enroll/batch`), Cohort Z-Score & Lowe's margin open-set rejection, and model-space fingerprinting.
- **Production Security & Streaming (`main.py`, `api/routes.py`)**: Raw binary JPEG WebSocket stream (`/api/v1/ws/audit/{session_id}`), optional `X-VisOra-API-Key` guard (`VISORA_ENGINE_API_KEY`), per-session `RLock`, LRU/TTL session eviction, and disk-checkpointed deferred consolidation.

---

## Model Profiles (`VISORA_MODEL_NAME`)

| Profile | Detector + Recognizer | Size | Best For |
| :--- | :--- | :---: | :--- |
| `buffalo_s` *(default)* | `det_500m.onnx` + `w600k_mbf.onnx` (512D) | ~16 MB | Ultra-fast CPU, Render/cloud free tier, existing v2 FAISS indexes |
| `buffalo_l` | `det_10g.onnx` + `w600k_r50.onnx` (512D) | ~183 MB | Dense 60+ student lecture halls & angled views |
| `antelopev2` | `scrfd_10g_bnkps.onnx` + `glintr100.onnx` (512D) | ~278 MB | Maximum institutional precision (10,000+ identities) |

Pre-download any profile + Dual-Scale MiniFASNet Neural PAD models:
```bash
python engine/scripts/prepare_models.py buffalo_l
```

---

## Verification Suite
```bash
pytest engine/tests/test_visora_engine.py -v
```
