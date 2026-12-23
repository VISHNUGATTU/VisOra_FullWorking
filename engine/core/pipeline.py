"""
VisOra Neural Pipeline Facade (v3.0).
Orchestrates:
  - Automatic model discovery & download fallback (buffalo_s / buffalo_l / antelopev2)
  - Decoupled SCRFD face detection + LAB-space CLAHE low-light recovery
  - Face Image Quality Assessment (FIQA: sharpness, 3D pose, exposure)
  - Umeyama 5-point canonical alignment + Batched ArcFace 512D embedding extraction
  - Batched Horizontal-Flip TTA for enrollment & 1:1 verification
"""

import base64
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np
import requests

from engine.core.config import config
from engine.core.inference import SCRFDDetector, BatchedArcFaceRecognizer, align_face_112
from engine.core.quality import face_quality_assessor


class NeuralPipeline:
    """
    VisOra v3.0 Direct-ONNX Neural Core Pipeline.
    Decouples detection from recognition so Adaptive Tiling (SAHI) and Optical Tracking
    never waste CPU cycles extracting embeddings for duplicate or low-quality boxes.
    """

    def __init__(self):
        self._ready = False
        self.profile = config.PROFILE
        self.model_dir = config.MODELS_DIR / self.profile.name

        det_path, rec_path = self._resolve_model_paths()
        print(
            f"[*] Initializing VisOra Direct-ONNX Pipeline '{self.profile.name}' "
            f"({det_path.name} + {rec_path.name}) on {config.EXECUTION_PROVIDERS} "
            f"[intra_threads={config.ORT_INTRA_OP_THREADS}]..."
        )
        self.detector = SCRFDDetector(det_path, det_size=config.DET_SIZE)
        self.recognizer = BatchedArcFaceRecognizer(rec_path)
        self._ready = True
        print(
            f"[+] Direct-ONNX Pipeline ready (det_size={config.DET_SIZE}, "
            f"dynamic_batch={self.recognizer.supports_dynamic_batch}, "
            f"fingerprint={config.model_fingerprint})."
        )

    def _resolve_model_paths(self) -> Tuple[Path, Path]:
        """Locates ONNX model weights locally (project models dir or ~/.insightface) or downloads them."""
        candidates = [
            self.model_dir,
            Path.home() / ".insightface" / "models" / self.profile.name,
        ]
        for folder in candidates:
            det_p = folder / self.profile.det_file
            rec_p = folder / self.profile.rec_file
            if det_p.exists() and rec_p.exists() and det_p.stat().st_size > 500_000 and rec_p.stat().st_size > 1_000_000:
                return det_p, rec_p

        # Auto-download via prepare_models helper
        from engine.scripts.prepare_models import prepare
        prepare(profile_name=self.profile.name)
        det_p = self.model_dir / self.profile.det_file
        rec_p = self.model_dir / self.profile.rec_file
        if not (det_p.exists() and rec_p.exists()):
            raise FileNotFoundError(
                f"Required ONNX models missing in {self.model_dir}: {self.profile.det_file}, {self.profile.rec_file}"
            )
        return det_p, rec_p

    def is_ready(self) -> bool:
        """Readiness check for Kubernetes / Docker / Render probes."""
        return bool(self._ready and self.detector is not None and self.recognizer is not None)

    @staticmethod
    def enhance_low_light(img_bgr: np.ndarray) -> np.ndarray:
        """Applies gentle LAB-space CLAHE to recover facial contrast in dim/backlit classrooms."""
        lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB)
        l_chan, a_chan, b_chan = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
        l_enhanced = clahe.apply(l_chan)
        merged = cv2.merge((l_enhanced, a_chan, b_chan))
        return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)

    @staticmethod
    def load_from_bytes(data: bytes) -> np.ndarray:
        """Decode raw image bytes into an OpenCV BGR numpy array."""
        np_arr = np.frombuffer(data, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Failed to decode image from provided bytes.")
        return img

    @staticmethod
    def load_from_base64(b64_string: str) -> np.ndarray:
        """Decode a Base64 string (with or without data URI header) into an image."""
        if "," in b64_string:
            b64_string = b64_string.split(",", 1)[1]
        decoded = base64.b64decode(b64_string)
        return NeuralPipeline.load_from_bytes(decoded)

    @staticmethod
    def load_from_url(url: str) -> np.ndarray:
        """Download an image from a URL (e.g. Cloudinary) and decode it."""
        headers = {"User-Agent": f"VisOra-Neural-Engine/{config.VERSION}"}
        resp = requests.get(url, headers=headers, timeout=15)
        if resp.status_code != 200:
            raise ValueError(f"Failed to fetch image from URL. HTTP status: {resp.status_code}")
        return NeuralPipeline.load_from_bytes(resp.content)

    def detect_faces(
        self,
        img_bgr: np.ndarray,
        min_det_score: Optional[float] = None,
        allow_low_light_fallback: bool = True,
    ) -> Tuple[List[Dict], np.ndarray]:
        """
        Detection-only pass (SCRFD 5-point landmarks, NO ArcFace inference).
        Returns (list of detection dicts with bbox/det_score/landmarks, image_used_for_alignment).
        """
        if img_bgr is None or img_bgr.size == 0:
            return [], img_bgr

        threshold = config.DETECTION_THRESHOLD if min_det_score is None else min_det_score
        img_used = img_bgr
        dets, kpss = self.detector.detect(img_bgr, score_threshold=threshold)

        # Low-light CLAHE fallback if no faces found in dim/backlit classroom
        if allow_low_light_fallback and dets.shape[0] == 0:
            mean_luma = float(np.mean(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)))
            if mean_luma < 90.0:
                enhanced = self.enhance_low_light(img_bgr)
                dets_enh, kpss_enh = self.detector.detect(enhanced, score_threshold=threshold)
                if dets_enh.shape[0] > 0:
                    dets, kpss = dets_enh, kpss_enh
                    img_used = enhanced

        results: List[Dict] = []
        for idx in range(dets.shape[0]):
            bbox = [float(c) for c in dets[idx, :4]]
            det_score = float(dets[idx, 4])
            landmarks = (
                [[float(pt[0]), float(pt[1])] for pt in kpss[idx]]
                if (kpss is not None and idx < kpss.shape[0])
                else []
            )
            results.append({
                "bbox": bbox,
                "det_score": det_score,
                "landmarks": landmarks,
            })
        return results, img_used

    def attach_embeddings_and_quality(
        self,
        img_bgr: np.ndarray,
        detections: List[Dict],
        use_flip_tta: bool = False,
        compute_quality: bool = True,
    ) -> List[Dict]:
        """
        Given deduplicated detections (bbox + 5-pt landmarks), aligns all faces,
        runs ONE batched ArcFace ONNX pass, and computes Face Quality Assessment (FIQA).
        """
        if not detections:
            return []

        h, w = img_bgr.shape[:2]
        aligned_crops: List[np.ndarray] = []

        for det in detections:
            lmk = det.get("landmarks")
            if lmk and len(lmk) == 5:
                aligned = align_face_112(img_bgr, np.asarray(lmk, dtype=np.float32), 112)
            else:
                # Fallback crop if landmarks unavailable
                x1, y1, x2, y2 = [int(v) for v in det["bbox"]]
                x1, y1 = max(0, x1), max(0, y1)
                x2, y2 = min(w, x2), min(h, y2)
                crop = img_bgr[y1:y2, x1:x2]
                aligned = cv2.resize(crop, (112, 112)) if crop.size > 0 else np.zeros((112, 112, 3), dtype=np.uint8)
            aligned_crops.append(aligned)

        # Single batched ONNX call for all faces!
        embeddings = self.recognizer.extract_batch(aligned_crops, use_flip_tta=use_flip_tta)

        enriched: List[Dict] = []
        for idx, det in enumerate(detections):
            item = dict(det)
            item["embedding"] = embeddings[idx]
            item["gender"] = None
            item["age"] = None
            if compute_quality:
                item["quality"] = face_quality_assessor.assess(
                    img_bgr=img_bgr,
                    bbox=item["bbox"],
                    det_score=item["det_score"],
                    landmarks=item.get("landmarks"),
                )
            enriched.append(item)
        return enriched

    def process_image(
        self,
        img_bgr: np.ndarray,
        min_det_score: Optional[float] = None,
        use_flip_tta: bool = False,
        compute_quality: bool = True,
    ) -> List[Dict]:
        """
        Full end-to-end single-frame detection + batched 512D ArcFace extraction + FIQA.
        """
        detections, img_used = self.detect_faces(img_bgr, min_det_score=min_det_score)
        if not detections:
            return []
        return self.attach_embeddings_and_quality(
            img_used,
            detections,
            use_flip_tta=use_flip_tta,
            compute_quality=compute_quality,
        )

    def extract_enrollment_embedding(
        self,
        img_bgr: np.ndarray,
        enforce_quality: bool = False,
    ) -> Tuple[np.ndarray, float, List[float], Dict]:
        """
        Extracts a high-precision 512D ArcFace embedding for student enrollment or 1:1 verification.
        Uses batched Horizontal-Flip Test-Time Augmentation (TTA) for pose symmetry and computes FIQA.
        Returns (embedding, det_score, bbox, quality_dict).
        """
        detections, img_used = self.detect_faces(img_bgr, min_det_score=config.DETECTION_THRESHOLD)
        if not detections:
            raise ValueError("No face detected in the enrollment image. Please provide a clear, front-facing portrait.")

        # Select the largest, highest-confidence primary subject
        best_det = max(
            detections,
            key=lambda f: ((f["bbox"][2] - f["bbox"][0]) * (f["bbox"][3] - f["bbox"][1])) * (0.5 + 0.5 * f["det_score"]),
        )
        bw = best_det["bbox"][2] - best_det["bbox"][0]
        bh = best_det["bbox"][3] - best_det["bbox"][1]
        if bw < config.MIN_FACE_SIZE or bh < config.MIN_FACE_SIZE:
            raise ValueError(
                f"Detected face is too small ({int(bw)}x{int(bh)}px). Minimum required is {config.MIN_FACE_SIZE}px."
            )

        enriched = self.attach_embeddings_and_quality(
            img_used,
            [best_det],
            use_flip_tta=True,
            compute_quality=True,
        )[0]

        quality = enriched["quality"]
        if enforce_quality and quality["quality_score"] < config.MIN_ENROLL_QUALITY:
            raise ValueError(
                f"Enrollment image quality too low (score={quality['quality_score']}, grade={quality['grade']}, "
                f"sharpness={quality['sharpness']}, yaw={quality['pose']['yaw_deg']}°). "
                "Please provide a well-lit, sharp, front-facing portrait."
            )

        return enriched["embedding"], enriched["det_score"], enriched["bbox"], quality


# Singleton instance
pipeline = NeuralPipeline()
