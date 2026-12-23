"""
VisOra Dual-Engine Visual Anti-Spoofing Core (v3.5).
Combines TWO orthogonal, production-grade visual liveness defenses:
  1. Multi-ROI POS + CHROM Hybrid rPPG (Remote Photoplethysmography):
     - Uses SCRFD 5-point landmarks to isolate 3 anatomically clean skin ROIs
       (Forehead, Left Cheek, Right Cheek), strictly excluding eyes, eyebrows, hair, and mouth
       so eye blinks cannot masquerade as cardiac pulsation.
     - Resamples non-uniformly timestamped frames onto a uniform temporal grid
       before Butterworth bandpass filtering and FFT PSD.
     - Fuses Plane-Orthogonal-to-Skin (POS, Wang et al. IEEE TBME) with CHROM (de Haan & Jeanne).
  2. Dual-Scale Neural Face Anti-Spoofing (MiniFASNetV2 2.7x + MiniFASNetV1SE 4.0x Ensemble)
     + Physics Multi-Cue Forensics (PassivePADAnalyzer):
     - Executes in ~4 ms CPU on EVERY detection frame (closes the buffering-window spoof gap!).
     - 2.7x MiniFASNetV2 analyzes skin texture & print/screen surface artifacts.
     - 4.0x MiniFASNetV1SE analyzes phone bezels, fingers, paper edges & depth discontinuity.
     - Outputs explicit 3-class probabilities: [paper_prob, real_prob, screen_prob] fused with
       frozen-frame temporal rigidity, 2D FFT Moiré & specular screen glare checks.
"""

from pathlib import Path
from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np
import scipy.signal as signal
from scipy.fft import rfft, rfftfreq

from engine.core.config import config


class RPPGLivenessDetector:
    """Multi-ROI POS + CHROM Hybrid Remote Photoplethysmography Engine."""

    def __init__(
        self,
        fps: float = 30.0,
        min_bpm: float = 45.0,
        max_bpm: float = 160.0,
        snr_threshold_db: Optional[float] = None,
        min_power_threshold: float = 0.04,
        min_buffer_size: Optional[int] = None,
    ):
        self.fps = fps
        self.min_freq = min_bpm / 60.0  # 0.75 Hz
        self.max_freq = max_bpm / 60.0  # 2.67 Hz
        self.snr_threshold_db = config.RPPG_SNR_THRESHOLD_DB if snr_threshold_db is None else snr_threshold_db
        self.min_power_threshold = min_power_threshold
        self.min_buffer_size = config.RPPG_MIN_BUFFER if min_buffer_size is None else min_buffer_size

    def extract_multi_skin_rois(
        self,
        frame_bgr: np.ndarray,
        bbox: List[float],
        landmarks: Optional[List[List[float]]] = None,
    ) -> List[np.ndarray]:
        """Extracts Forehead, Left Cheek, and Right Cheek ROIs strictly avoiding eyes & mouth."""
        h, w = frame_bgr.shape[:2]
        x1 = max(0, int(bbox[0]))
        y1 = max(0, int(bbox[1]))
        x2 = min(w, int(bbox[2]))
        y2 = min(h, int(bbox[3]))
        bw = x2 - x1
        bh = y2 - y1
        if bw < 28 or bh < 28:
            return []

        rois: List[np.ndarray] = []

        if landmarks and len(landmarks) >= 5:
            pts = np.asarray(landmarks[:5], dtype=np.float32)
            left_eye, right_eye, nose, left_mouth, right_mouth = pts
            eye_y = 0.5 * (left_eye[1] + right_eye[1])
            eye_dist = max(8.0, float(np.hypot(right_eye[0] - left_eye[0], right_eye[1] - left_eye[1])))
            mouth_y = 0.5 * (left_mouth[1] + right_mouth[1])

            # 1. Forehead ROI: strictly above eyes/eyebrows
            fh_x1 = max(x1, int(min(left_eye[0], right_eye[0]) - 0.10 * eye_dist))
            fh_x2 = min(x2, int(max(left_eye[0], right_eye[0]) + 0.10 * eye_dist))
            fh_y1 = max(y1, int(y1 + 0.05 * bh))
            fh_y2 = min(y2, int(eye_y - 0.22 * eye_dist))
            if fh_x2 - fh_x1 >= 8 and fh_y2 - fh_y1 >= 6:
                rois.append(frame_bgr[fh_y1:fh_y2, fh_x1:fh_x2])

            # 2. Left & Right Cheek ROIs: below eyes, lateral to nose
            cheek_top = int(eye_y + 0.18 * eye_dist)
            cheek_bot = int(min(y2, nose[1] + 0.35 * max(4.0, mouth_y - nose[1])))

            lc_x1 = max(x1, int(left_eye[0] - 0.25 * eye_dist))
            lc_x2 = min(x2, int(nose[0] - 0.12 * eye_dist))
            if lc_x2 - lc_x1 >= 6 and cheek_bot - cheek_top >= 6:
                rois.append(frame_bgr[cheek_top:cheek_bot, lc_x1:lc_x2])

            rc_x1 = max(x1, int(nose[0] + 0.12 * eye_dist))
            rc_x2 = min(x2, int(right_eye[0] + 0.25 * eye_dist))
            if rc_x2 - rc_x1 >= 6 and cheek_bot - cheek_top >= 6:
                rois.append(frame_bgr[cheek_top:cheek_bot, rc_x1:rc_x2])

        if not rois:
            fh = frame_bgr[int(y1 + 0.08 * bh) : int(y1 + 0.28 * bh), int(x1 + 0.22 * bw) : int(x1 + 0.78 * bw)]
            ck = frame_bgr[int(y1 + 0.45 * bh) : int(y1 + 0.68 * bh), int(x1 + 0.18 * bw) : int(x1 + 0.82 * bw)]
            if fh.size > 0:
                rois.append(fh)
            if ck.size > 0:
                rois.append(ck)

        return [r for r in rois if r is not None and r.size > 0]

    def extract_skin_roi(
        self,
        frame_bgr: np.ndarray,
        bbox: List[float],
        landmarks: Optional[List[List[float]]] = None,
    ) -> Optional[np.ndarray]:
        rois = self.extract_multi_skin_rois(frame_bgr, bbox, landmarks)
        return rois[0] if rois else None

    @staticmethod
    def compute_roi_mean_rgb(roi_bgr: np.ndarray) -> np.ndarray:
        ycrcb = cv2.cvtColor(roi_bgr, cv2.COLOR_BGR2YCrCb)
        lower_skin = np.array([20, 132, 76], dtype=np.uint8)
        upper_skin = np.array([245, 175, 128], dtype=np.uint8)
        mask = cv2.inRange(ycrcb, lower_skin, upper_skin)

        skin_pixels = roi_bgr[mask > 0]
        if len(skin_pixels) >= 24:
            mean_bgr = np.mean(skin_pixels, axis=0)
            return np.array([mean_bgr[2], mean_bgr[1], mean_bgr[0]], dtype=np.float32)

        mean_bgr = np.mean(roi_bgr, axis=(0, 1))
        return np.array([mean_bgr[2], mean_bgr[1], mean_bgr[0]], dtype=np.float32)

    def extract_fused_skin_rgb(
        self,
        frame_bgr: np.ndarray,
        bbox: List[float],
        landmarks: Optional[List[List[float]]] = None,
    ) -> Optional[np.ndarray]:
        rois = self.extract_multi_skin_rois(frame_bgr, bbox, landmarks)
        if not rois:
            return None

        weighted_sum = np.zeros(3, dtype=np.float64)
        total_weight = 0.0
        for roi in rois:
            w_area = float(roi.shape[0] * roi.shape[1])
            weighted_sum += self.compute_roi_mean_rgb(roi).astype(np.float64) * w_area
            total_weight += w_area

        if total_weight <= 0:
            return None
        return (weighted_sum / total_weight).astype(np.float32)

    @staticmethod
    def _resample_uniform(
        rgb_buffer: np.ndarray,
        timestamps: Optional[List[float]] = None,
        fallback_fps: float = 30.0,
    ) -> Tuple[np.ndarray, float]:
        n = len(rgb_buffer)
        if not timestamps or len(timestamps) != n or n < 4:
            return rgb_buffer.astype(np.float32), float(fallback_fps)

        t = np.asarray(timestamps, dtype=np.float64)
        span = float(t[-1] - t[0])
        if span <= 0.25:
            return rgb_buffer.astype(np.float32), float(fallback_fps)

        measured_fps = float(np.clip((n - 1) / span, 5.0, 60.0))
        if np.any(np.diff(t) <= 0):
            return rgb_buffer.astype(np.float32), measured_fps

        t_uniform = np.linspace(t[0], t[-1], num=n)
        resampled = np.empty_like(rgb_buffer, dtype=np.float32)
        for ch in range(3):
            resampled[:, ch] = np.interp(t_uniform, t, rgb_buffer[:, ch])
        return resampled, measured_fps

    def _compute_method_metrics(self, bvp_raw: np.ndarray, fps: float) -> Dict:
        n = len(bvp_raw)
        bvp_detrended = signal.detrend(bvp_raw, type="linear")

        nyq = 0.5 * fps
        eff_max_freq = min(self.max_freq, 0.92 * nyq)
        low = max(0.01, self.min_freq / nyq) if nyq > 0 else 0.01
        high = min(0.99, eff_max_freq / nyq) if nyq > 0 else 0.99

        if low >= high or n <= 15 or nyq <= self.min_freq:
            bvp_filtered = bvp_detrended - np.mean(bvp_detrended)
        else:
            b_filt, a_filt = signal.butter(2, [low, high], btype="bandpass")
            bvp_filtered = signal.filtfilt(b_filt, a_filt, bvp_detrended)

        bvp_var = float(np.var(bvp_filtered))

        window = np.hamming(n)
        bvp_windowed = bvp_filtered * window
        fft_len = max(256, 1 << int(np.ceil(np.log2(max(n, 256)))))
        fft_vals = rfft(bvp_windowed, n=fft_len)
        freqs = rfftfreq(fft_len, d=1.0 / fps)
        psd = np.abs(fft_vals) ** 2

        cardiac_mask = (freqs >= self.min_freq) & (freqs <= eff_max_freq)
        if not np.any(cardiac_mask) or float(np.sum(psd[cardiac_mask])) <= 0.0:
            return {"valid": False, "dominant_freq": 0.0, "peak_val": 0.0, "bvp_var": bvp_var, "snr_db": -99.0}

        cardiac_psd = psd[cardiac_mask]
        cardiac_freqs = freqs[cardiac_mask]
        peak_idx = int(np.argmax(cardiac_psd))
        dominant_freq = float(cardiac_freqs[peak_idx])
        peak_val = float(cardiac_psd[peak_idx])

        peak_delta = 0.18
        peak_mask = (freqs >= dominant_freq - peak_delta) & (freqs <= dominant_freq + peak_delta)
        sig_power = float(np.sum(psd[peak_mask]))
        noise_mask = cardiac_mask & ~peak_mask

        n_noise_bins = max(1, int(np.sum(noise_mask)))
        n_sig_bins = max(1, int(np.sum(peak_mask)))
        noise_density = (float(np.sum(psd[noise_mask])) / n_noise_bins) + 1e-8
        snr = sig_power / (noise_density * n_sig_bins)
        snr_db = float(10.0 * np.log10(max(1e-4, snr)))

        return {
            "valid": True,
            "dominant_freq": dominant_freq,
            "peak_val": peak_val,
            "bvp_var": bvp_var,
            "snr_db": snr_db,
        }

    def analyze_pulse(
        self,
        rgb_temporal_buffer: np.ndarray,
        effective_fps: Optional[float] = None,
        timestamps: Optional[List[float]] = None,
    ) -> Dict:
        arr = np.asarray(rgb_temporal_buffer, dtype=np.float32)
        n = len(arr)
        if n < self.min_buffer_size:
            return {
                "is_live": False,
                "liveness_score": 0.0,
                "heart_rate_bpm": 0.0,
                "snr_db": -99.0,
                "dominant_freq_hz": 0.0,
                "status": "BUFFERING",
                "message": f"Buffering multi-ROI capillary frames ({n}/{self.min_buffer_size} needed)",
            }

        fallback_fps = effective_fps or self.fps
        if timestamps and len(timestamps) == n:
            arr, fps = self._resample_uniform(arr, timestamps, fallback_fps=fallback_fps)
        else:
            fps = float(fallback_fps)

        mean_rgb = np.mean(arr, axis=0) + 1e-6
        norm_rgb = (arr / mean_rgb) - 1.0
        r, g, b = norm_rgb[:, 0], norm_rgb[:, 1], norm_rgb[:, 2]

        # CHROM
        x_chrom = 3.0 * r - 2.0 * g
        y_chrom = 1.5 * r + g - 1.5 * b
        alpha_c = float(np.std(x_chrom)) / (float(np.std(y_chrom)) + 1e-6)
        bvp_chrom = x_chrom - alpha_c * y_chrom

        # POS
        s1_pos = g - b
        s2_pos = g + b - 2.0 * r
        alpha_p = float(np.std(s1_pos)) / (float(np.std(s2_pos)) + 1e-6)
        bvp_pos = s1_pos + alpha_p * s2_pos

        m_chrom = self._compute_method_metrics(bvp_chrom, fps)
        m_pos = self._compute_method_metrics(bvp_pos, fps)

        if not m_chrom["valid"] and not m_pos["valid"]:
            return {
                "is_live": False,
                "liveness_score": 0.0,
                "heart_rate_bpm": 0.0,
                "snr_db": -99.0,
                "dominant_freq_hz": 0.0,
                "status": "REJECTED_NO_PULSE",
                "message": "Zero cardiac pulse activity detected",
            }

        if m_pos["valid"] and (not m_chrom["valid"] or m_pos["snr_db"] >= m_chrom["snr_db"]):
            primary, secondary, algo = m_pos, m_chrom, "POS+CHROM"
        else:
            primary, secondary, algo = m_chrom, m_pos, "CHROM+POS"

        dominant_freq = primary["dominant_freq"]
        snr_db = primary["snr_db"]
        peak_val = max(primary["peak_val"], secondary["peak_val"] if secondary["valid"] else 0.0)
        bvp_var = max(primary["bvp_var"], secondary["bvp_var"] if secondary["valid"] else 0.0)

        consensus = (
            secondary["valid"]
            and abs(primary["dominant_freq"] - secondary["dominant_freq"]) <= 0.12
            and secondary["snr_db"] >= (self.snr_threshold_db - 1.0)
        )
        effective_snr = snr_db + (0.6 if consensus else 0.0)
        heart_rate_bpm = round(dominant_freq * 60.0, 1)

        has_pulsation = bool(peak_val >= self.min_power_threshold and bvp_var >= 8e-5)
        is_live = bool(has_pulsation and (effective_snr >= self.snr_threshold_db))

        if not has_pulsation:
            liveness_score = round(float(min(0.20, (peak_val / max(1e-6, self.min_power_threshold)) * 0.20)), 4)
        else:
            liveness_score = round(float(1.0 / (1.0 + np.exp(-0.85 * (effective_snr - self.snr_threshold_db)))), 4)

        status = "AUTHENTIC_LIVING_PULSE" if is_live else "REJECTED_SPOOF_ATTACK"
        return {
            "is_live": is_live,
            "liveness_score": liveness_score,
            "heart_rate_bpm": heart_rate_bpm,
            "snr_db": round(snr_db, 2),
            "dominant_freq_hz": round(dominant_freq, 3),
            "algorithm": algo,
            "method_consensus": consensus,
            "effective_fps": round(fps, 1),
            "status": status,
            "message": (
                f"Pulse verified at {heart_rate_bpm} BPM (SNR: {round(snr_db, 2)} dB, {algo})"
                if is_live
                else "Spoof alert: lack of coherent physiological blood pulse"
            ),
        }


class PassivePADAnalyzer:
    """
    Dual-Scale Neural Face Anti-Spoofing (MiniFASNetV2 2.7x + MiniFASNetV1SE 4.0x Ensemble)
    + Physics Multi-Cue Forensics.
    Runs in ~4 ms CPU per face on Frame #1, distinguishing:
      - Class 0: Paper / Print Attack
      - Class 1: Genuine Live Human Face
      - Class 2: Digital Screen / Phone Replay Attack
    """

    def __init__(self):
        self.neural_models: List[Dict] = []
        self._load_minifasnet_ensemble()

    def _load_minifasnet_ensemble(self):
        """Loads Dual-Scale Silent-Face-Anti-Spoofing ONNX models from engine/models/antispoof/."""
        antispoof_dir = config.MODELS_DIR / "antispoof"
        if not antispoof_dir.exists():
            return

        specs = [
            ("2.7_80x80_MiniFASNetV2.onnx", 2.7),
            ("4_0_0_80x80_MiniFASNetV1SE.onnx", 4.0),
            ("minifasnet_v2.onnx", 2.7),
        ]

        from engine.core.inference import create_ort_session

        loaded_scales = set()
        for fname, scale in specs:
            fpath = antispoof_dir / fname
            if fpath.exists() and fpath.stat().st_size >= 500_000 and scale not in loaded_scales:
                try:
                    sess = create_ort_session(fpath)
                    inp_name = sess.get_inputs()[0].name
                    self.neural_models.append({
                        "name": fname,
                        "scale": scale,
                        "session": sess,
                        "input_name": inp_name,
                    })
                    loaded_scales.add(scale)
                    print(f"[+] Loaded Neural Anti-Spoofing ONNX model: {fname} (scale={scale}x)")
                except Exception as exc:
                    print(f"[!] Warning: Could not load Neural PAD model {fname}: {exc}")

    @property
    def has_neural_pad(self) -> bool:
        return len(self.neural_models) > 0

    @staticmethod
    def _compute_context_crop(frame_bgr: np.ndarray, bbox: List[float], scale: float) -> Optional[np.ndarray]:
        """Exact Silent-Face-Anti-Spoofing scale-preserving context crop -> 80x80 BGR float32 [0..255]."""
        src_h, src_w = frame_bgr.shape[:2]
        x1, y1, x2, y2 = float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])
        box_w = max(2.0, x2 - x1)
        box_h = max(2.0, y2 - y1)

        eff_scale = min((src_h - 1.0) / box_h, min((src_w - 1.0) / box_w, scale))
        new_w = box_w * eff_scale
        new_h = box_h * eff_scale
        cx = x1 + box_w * 0.5
        cy = y1 + box_h * 0.5

        lt_x = cx - new_w * 0.5
        lt_y = cy - new_h * 0.5
        rb_x = cx + new_w * 0.5
        rb_y = cy + new_h * 0.5

        if lt_x < 0:
            rb_x -= lt_x
            lt_x = 0.0
        if lt_y < 0:
            rb_y -= lt_y
            lt_y = 0.0
        if rb_x > src_w - 1:
            lt_x -= rb_x - (src_w - 1)
            rb_x = float(src_w - 1)
        if rb_y > src_h - 1:
            lt_y -= rb_y - (src_h - 1)
            rb_y = float(src_h - 1)

        ix1 = max(0, int(lt_x))
        iy1 = max(0, int(lt_y))
        ix2 = min(src_w - 1, int(rb_x))
        iy2 = min(src_h - 1, int(rb_y))

        crop = frame_bgr[iy1 : iy2 + 1, ix1 : ix2 + 1]
        if crop.size == 0:
            return None
        resized = cv2.resize(crop, (80, 80), interpolation=cv2.INTER_LINEAR)
        # Keep raw BGR [0..255] float32 CHW per Silent-Face-Anti-Spoofing specification!
        return np.transpose(resized.astype(np.float32), (2, 0, 1))

    def run_neural_ensemble_batch(
        self,
        frame_bgr: np.ndarray,
        bboxes: List[List[float]],
    ) -> List[Optional[Dict[str, float]]]:
        """Runs Dual-Scale MiniFASNet ONNX ensemble in batched mode across all faces in a frame."""
        if not self.neural_models or not bboxes:
            return [None] * len(bboxes)

        n = len(bboxes)
        accum = np.zeros((n, 3), dtype=np.float64)
        valid_counts = np.zeros(n, dtype=np.int32)

        for model in self.neural_models:
            batch_items = []
            valid_indices = []
            for idx, box in enumerate(bboxes):
                tensor = self._compute_context_crop(frame_bgr, box, model["scale"])
                if tensor is not None:
                    batch_items.append(tensor)
                    valid_indices.append(idx)

            if not batch_items:
                continue

            batch_arr = np.stack(batch_items, axis=0)
            logits = model["session"].run(None, {model["input_name"]: batch_arr})[0]
            # Numerically stable softmax across classes: [0=paper, 1=real, 2=screen]
            shifted = logits - np.max(logits, axis=1, keepdims=True)
            exps = np.exp(shifted)
            probs = exps / np.sum(exps, axis=1, keepdims=True)

            for local_i, orig_idx in enumerate(valid_indices):
                accum[orig_idx] += probs[local_i]
                valid_counts[orig_idx] += 1

        outputs: List[Optional[Dict[str, float]]] = []
        for idx in range(n):
            if valid_counts[idx] == 0:
                outputs.append(None)
                continue
            avg = accum[idx] / float(valid_counts[idx])
            outputs.append({
                "paper_prob": round(float(avg[0]), 4),
                "real_prob": round(float(avg[1]), 4),
                "screen_prob": round(float(avg[2]), 4),
                "models_used": int(valid_counts[idx]),
            })
        return outputs

    def analyze(
        self,
        frame_bgr: np.ndarray,
        bbox: List[float],
        frame_diff_energy: Optional[float] = None,
        precomputed_neural: Optional[Dict[str, float]] = None,
    ) -> Dict:
        """
        Fuses Dual-Scale MiniFASNet Neural PAD (when loaded) with Physics Multi-Cue Forensics.
        """
        h, w = frame_bgr.shape[:2]
        x1 = max(0, int(bbox[0]))
        y1 = max(0, int(bbox[1]))
        x2 = min(w, int(bbox[2]))
        y2 = min(h, int(bbox[3]))

        if (x2 - x1) < 24 or (y2 - y1) < 24:
            return {
                "is_genuine": True,
                "pad_score": 0.65,
                "spoof_probability": 0.35,
                "attack_type": "NONE",
                "status": "PASSIVE_LOW_RES_PASS",
                "mode": "LOW_RES_BYPASS",
                "flags": [],
                "cues": {},
            }

        crop = frame_bgr[y1:y2, x1:x2]
        crop_128 = cv2.resize(crop, (128, 128), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(crop_128, cv2.COLOR_BGR2GRAY).astype(np.float32)
        flags: List[str] = []

        # --- Physics Cue 1: 2D FFT Moiré / Screen Pixel Grid ---
        f_shift = np.fft.fftshift(np.fft.fft2(gray - np.mean(gray)))
        mag = np.log1p(np.abs(f_shift))
        yy, xx = np.ogrid[:128, :128]
        dist = np.sqrt((yy - 64) ** 2 + (xx - 64) ** 2)
        hf_band = mag[(dist >= 22) & (dist <= 58)]
        moire_spike_ratio = float(np.percentile(hf_band, 99.5)) / (float(np.median(hf_band)) + 1e-6)
        moire_penalty = float(np.clip((moire_spike_ratio - 2.65) / 1.35, 0.0, 1.0))
        if moire_penalty > 0.55:
            flags.append("SCREEN_MOIRE_DETECTED")

        # --- Physics Cue 2: Specular Screen Glare & Chroma Richness ---
        hsv = cv2.cvtColor(crop_128, cv2.COLOR_BGR2HSV)
        ycrcb = cv2.cvtColor(crop_128, cv2.COLOR_BGR2YCrCb)
        glare_ratio = float(np.mean((hsv[:, :, 2] > 246) & (hsv[:, :, 1] < 22)))
        glare_penalty = float(np.clip((glare_ratio - 0.14) / 0.25, 0.0, 1.0))
        if glare_penalty > 0.50:
            flags.append("SPECULAR_SCREEN_GLARE")

        chroma_richness = min(1.0, (float(np.std(ycrcb[:, :, 1])) + float(np.std(ycrcb[:, :, 2]))) / 14.0)
        if chroma_richness < 0.28:
            flags.append("FLAT_PRINT_CHROMA")

        # --- Physics Cue 3: DoG Micro-Texture ---
        dog_energy = float(np.std(cv2.GaussianBlur(gray, (3, 3), 0.8) - cv2.GaussianBlur(gray, (7, 7), 2.0)))
        texture_score = float(np.clip(dog_energy / 6.0, 0.0, 1.0))

        # --- Physics Cue 4: Frozen Digital Frame Replay Check ---
        static_penalty = 0.0
        if frame_diff_energy is not None and frame_diff_energy < 0.15:
            static_penalty = 0.85
            flags.append("FROZEN_STATIC_IMAGE")

        physics_genuine = float(
            np.clip(
                0.35 * (1.0 - moire_penalty)
                + 0.25 * (1.0 - glare_penalty)
                + 0.20 * chroma_richness
                + 0.20 * texture_score
                - 0.55 * static_penalty,
                0.0,
                1.0,
            )
        )

        # --- Dual-Scale Neural MiniFASNet Ensemble Fusion ---
        neural_info = precomputed_neural
        if neural_info is None and self.has_neural_pad:
            neural_info = self.run_neural_ensemble_batch(frame_bgr, [bbox])[0]

        attack_type = "NONE"
        severe_physics_spoof = bool(
            "FROZEN_STATIC_IMAGE" in flags
            or moire_penalty > 0.65
            or glare_penalty > 0.60
            or (dog_energy < 1.0 and chroma_richness < 0.15)
        )

        if neural_info is not None:
            real_p = neural_info["real_prob"]
            paper_p = neural_info["paper_prob"]
            screen_p = neural_info["screen_prob"]

            # Neural MiniFASNet leads (80%), physics forensics acts as OOD safety guardrail (20% + hard cap on blatant artifacts)
            fused_genuine = 0.80 * real_p + 0.20 * physics_genuine
            if severe_physics_spoof:
                fused_genuine = min(fused_genuine, physics_genuine, 0.35)
            pad_score = round(float(np.clip(fused_genuine, 0.0, 1.0)), 4)
            mode = f"NEURAL_MINIFASNET_x{neural_info['models_used']}+PHYSICS"

            if real_p < 0.45:
                if paper_p >= screen_p:
                    attack_type = "PAPER_PRINT_ATTACK"
                    flags.append("NEURAL_PAPER_PRINT")
                else:
                    attack_type = "DIGITAL_SCREEN_REPLAY"
                    flags.append("NEURAL_SCREEN_REPLAY")
        else:
            pad_score = round(physics_genuine, 4)
            mode = "PHYSICS_MULTI_CUE"

        if "FROZEN_STATIC_IMAGE" in flags and attack_type == "NONE":
            attack_type = "FROZEN_PHOTO_REPLAY"
        elif severe_physics_spoof and attack_type == "NONE":
            attack_type = "SCREEN_OR_FLAT_PRINT_ARTIFACT"

        is_genuine = bool(pad_score >= config.PASSIVE_PAD_THRESHOLD and "FROZEN_STATIC_IMAGE" not in flags)
        status = "PASSIVE_GENUINE" if is_genuine else "PASSIVE_SPOOF_SUSPECTED"

        return {
            "is_genuine": is_genuine,
            "pad_score": pad_score,
            "spoof_probability": round(1.0 - pad_score, 4),
            "attack_type": attack_type,
            "status": status,
            "mode": mode,
            "flags": flags,
            "cues": {
                "moire_spike_ratio": round(moire_spike_ratio, 3),
                "glare_ratio": round(glare_ratio, 4),
                "chroma_richness": round(chroma_richness, 3),
                "micro_texture": round(dog_energy, 3),
                "neural_real_prob": neural_info["real_prob"] if neural_info else None,
                "neural_paper_prob": neural_info["paper_prob"] if neural_info else None,
                "neural_screen_prob": neural_info["screen_prob"] if neural_info else None,
            },
        }


rppg_detector = RPPGLivenessDetector()
passive_pad_analyzer = PassivePADAnalyzer()
