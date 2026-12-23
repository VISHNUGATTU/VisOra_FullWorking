"""
VisOra Face Image Quality Assessment (FIQA) & 5-Point Landmark Pose Estimator.
Evaluates every detected face in <0.5 ms CPU time so:
  - Enrollment rejects blurry, occluded, or extreme-profile photos with actionable guidance.
  - Tracking weights high-quality frontal frames heavily during multi-frame ArcFace fusion.
  - Anti-spoofing receives real-time 3D head-pose telemetry for micro-parallax verification.
"""

from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np


class FaceQualityAssessor:
    """Lightweight, deterministic Face Image Quality Assessment (FIQA) engine."""

    @staticmethod
    def estimate_pose_from_5pt(landmarks: List[List[float]]) -> Dict[str, float]:
        """
        Estimates approximate head pose (yaw, pitch, roll in degrees) from SCRFD 5-point landmarks:
          0: left_eye, 1: right_eye, 2: nose, 3: left_mouth, 4: right_mouth.
        Returns dict with yaw_deg, pitch_deg, roll_deg, frontal_score in [0, 1].
        """
        if not landmarks or len(landmarks) < 5:
            return {
                "yaw_deg": 0.0,
                "pitch_deg": 0.0,
                "roll_deg": 0.0,
                "frontal_score": 0.5,
            }

        pts = np.asarray(landmarks, dtype=np.float32)
        left_eye, right_eye, nose, left_mouth, right_mouth = pts[:5]

        # 1. Roll angle from eye-line slope
        dx_eye = float(right_eye[0] - left_eye[0])
        dy_eye = float(right_eye[1] - left_eye[1])
        eye_dist = float(np.hypot(dx_eye, dy_eye)) + 1e-6
        roll_deg = float(np.degrees(np.arctan2(dy_eye, max(1e-6, abs(dx_eye)))))

        # 2. Yaw proxy from nose horizontal asymmetry relative to eye midpoint
        eye_mid = 0.5 * (left_eye + right_eye)
        mouth_mid = 0.5 * (left_mouth + right_mouth)
        # Project nose offset onto eye axis
        eye_unit = np.array([dx_eye / eye_dist, dy_eye / eye_dist], dtype=np.float32)
        nose_offset_x = float(np.dot(nose - eye_mid, eye_unit))
        # Normalized ratio ~0 when frontal, ~±0.5 at ~45° yaw
        yaw_ratio = float(np.clip(nose_offset_x / (0.5 * eye_dist), -1.2, 1.2))
        yaw_deg = float(np.clip(yaw_ratio * 55.0, -75.0, 75.0))

        # 3. Pitch proxy from vertical ratio of eye-to-nose vs eye-to-mouth
        face_vert = float(np.linalg.norm(mouth_mid - eye_mid)) + 1e-6
        vert_unit = (mouth_mid - eye_mid) / face_vert
        nose_vert_ratio = float(np.dot(nose - eye_mid, vert_unit) / face_vert)
        # Typical frontal nose ratio is ~0.50 (between eye line and mouth line)
        pitch_deg = float(np.clip((nose_vert_ratio - 0.50) * 110.0, -55.0, 55.0))

        # Frontal quality score decays smoothly with pose angle
        yaw_penalty = min(1.0, abs(yaw_deg) / 55.0)
        pitch_penalty = min(1.0, abs(pitch_deg) / 45.0)
        roll_penalty = min(1.0, abs(roll_deg) / 40.0)
        frontal_score = float(np.clip(1.0 - (0.50 * yaw_penalty + 0.30 * pitch_penalty + 0.20 * roll_penalty), 0.0, 1.0))

        return {
            "yaw_deg": round(yaw_deg, 1),
            "pitch_deg": round(pitch_deg, 1),
            "roll_deg": round(roll_deg, 1),
            "frontal_score": round(frontal_score, 4),
        }

    @staticmethod
    def compute_sharpness(crop_bgr: np.ndarray) -> float:
        """Computes normalized focus sharpness using Laplacian variance on a canonical 112x112 crop."""
        if crop_bgr is None or crop_bgr.size == 0:
            return 0.0
        resized = cv2.resize(crop_bgr, (112, 112), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
        return float(cv2.Laplacian(gray, cv2.CV_64F).var())

    @staticmethod
    def compute_illumination(crop_bgr: np.ndarray) -> Tuple[float, float, float]:
        """
        Evaluates luminance health (mean brightness, contrast std, illumination score in [0, 1]).
        Penalizes severe under-exposure (<40) and blown-out over-exposure (>225).
        """
        if crop_bgr is None or crop_bgr.size == 0:
            return 0.0, 0.0, 0.0
        gray = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2GRAY)
        mean_luma = float(np.mean(gray))
        std_luma = float(np.std(gray))

        # Ideal mean brightness centered near 130 with comfortable tolerance
        brightness_score = float(np.exp(-((mean_luma - 130.0) ** 2) / (2.0 * 65.0 ** 2)))
        # Ideal contrast std >= 35
        contrast_score = float(np.clip(std_luma / 45.0, 0.0, 1.0))
        illum_score = 0.65 * brightness_score + 0.35 * contrast_score
        return round(mean_luma, 1), round(std_luma, 1), round(float(np.clip(illum_score, 0.0, 1.0)), 4)

    @classmethod
    def assess(
        cls,
        img_bgr: np.ndarray,
        bbox: List[float],
        det_score: float,
        landmarks: Optional[List[List[float]]] = None,
    ) -> Dict:
        """
        Computes a comprehensive Face Quality Assessment dictionary:
          - quality_score: composite score in [0.0, 1.0]
          - sharpness: raw Laplacian variance
          - brightness / contrast
          - face_size_px: min(width, height)
          - pose: {yaw_deg, pitch_deg, roll_deg, frontal_score}
          - grade: EXCELLENT | GOOD | FAIR | POOR
        """
        h, w = img_bgr.shape[:2]
        x1 = max(0, int(bbox[0]))
        y1 = max(0, int(bbox[1]))
        x2 = min(w, int(bbox[2]))
        y2 = min(h, int(bbox[3]))

        bw = max(1, x2 - x1)
        bh = max(1, y2 - y1)
        min_side = min(bw, bh)

        crop = img_bgr[y1:y2, x1:x2]
        sharpness = cls.compute_sharpness(crop)
        mean_luma, std_luma, illum_score = cls.compute_illumination(crop)
        pose = cls.estimate_pose_from_5pt(landmarks or [])

        # Normalize individual sub-scores into [0, 1]
        sharpness_score = float(np.clip(sharpness / 180.0, 0.0, 1.0))
        size_score = float(np.clip((min_side - 20.0) / 100.0, 0.0, 1.0))
        det_norm = float(np.clip((det_score - 0.30) / 0.65, 0.0, 1.0))

        composite = (
            0.30 * sharpness_score
            + 0.25 * pose["frontal_score"]
            + 0.20 * size_score
            + 0.15 * illum_score
            + 0.10 * det_norm
        )
        composite = round(float(np.clip(composite, 0.0, 1.0)), 4)

        if composite >= 0.72:
            grade = "EXCELLENT"
        elif composite >= 0.50:
            grade = "GOOD"
        elif composite >= 0.30:
            grade = "FAIR"
        else:
            grade = "POOR"

        return {
            "quality_score": composite,
            "grade": grade,
            "sharpness": round(sharpness, 2),
            "sharpness_score": round(sharpness_score, 4),
            "brightness": mean_luma,
            "contrast": std_luma,
            "illumination_score": illum_score,
            "face_size_px": int(min_side),
            "pose": pose,
        }


face_quality_assessor = FaceQualityAssessor()
