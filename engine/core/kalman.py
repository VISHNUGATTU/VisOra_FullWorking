"""
VisOra 7-State Bounding-Box Kalman Filter (v3.0).
Tracks facial bounding boxes [cx, cy, area, aspect_ratio, vx, vy, vs] with:
  - Numerically stable Joseph-form covariance updates
  - Velocity damping during coasting frames to prevent box runaway
  - Aspect-ratio clamping for human facial geometry
  - Instance-scoped thread-safe track IDs
"""

import threading
from typing import List, Optional
import numpy as np


class KalmanBoxTracker:
    """7-state constant-velocity Kalman Filter for smooth bounding-box state estimation."""

    _global_lock = threading.Lock()
    count = 0

    def __init__(self, bbox: List[float], track_id: Optional[int] = None):
        self.dim_x = 7
        self.dim_z = 4

        # State transition matrix F: pos += vel
        self.F = np.eye(self.dim_x, dtype=np.float32)
        self.F[0, 4] = 1.0
        self.F[1, 5] = 1.0
        self.F[2, 6] = 1.0

        # Measurement matrix H: observe [cx, cy, s, r]
        self.H = np.zeros((self.dim_z, self.dim_x), dtype=np.float32)
        for i in range(self.dim_z):
            self.H[i, i] = 1.0

        # Measurement noise R (optical/detector measurement uncertainty)
        self.R = np.eye(self.dim_z, dtype=np.float32)
        self.R[2:, 2:] *= 10.0

        # State covariance P
        self.P = np.eye(self.dim_x, dtype=np.float32) * 10.0
        self.P[4:, 4:] *= 500.0

        # Process noise Q
        self.Q = np.eye(self.dim_x, dtype=np.float32) * 0.01
        self.Q[4:, 4:] *= 0.01
        self.Q[6, 6] *= 0.01

        self.x = np.zeros((self.dim_x, 1), dtype=np.float32)
        self.x[: self.dim_z] = self.convert_bbox_to_z(bbox)

        if track_id is not None:
            self.id = int(track_id)
        else:
            with KalmanBoxTracker._global_lock:
                self.id = KalmanBoxTracker.count
                KalmanBoxTracker.count += 1

        self.time_since_update = 0
        self.hits = 1
        self.hit_streak = 1
        self.age = 0
        self.history: List[List[float]] = []

    @staticmethod
    def convert_bbox_to_z(bbox: List[float]) -> np.ndarray:
        """Converts [x1, y1, x2, y2] -> [center_x, center_y, area, aspect_ratio]^T."""
        w = max(1.0, float(bbox[2]) - float(bbox[0]))
        h = max(1.0, float(bbox[3]) - float(bbox[1]))
        cx = float(bbox[0]) + w * 0.5
        cy = float(bbox[1]) + h * 0.5
        s = w * h
        r = float(np.clip(w / h, 0.45, 2.0))
        return np.array([[cx], [cy], [s], [r]], dtype=np.float32)

    @staticmethod
    def convert_x_to_bbox(x: np.ndarray) -> List[float]:
        """Converts [center_x, center_y, area, aspect_ratio]^T -> [x1, y1, x2, y2]."""
        s = max(16.0, float(x[2, 0]))
        r = float(np.clip(x[3, 0], 0.45, 2.0))
        w = float(np.sqrt(s * r))
        h = max(4.0, s / max(1e-4, w))
        cx = float(x[0, 0])
        cy = float(x[1, 0])
        return [cx - w * 0.5, cy - h * 0.5, cx + w * 0.5, cy + h * 0.5]

    def predict(self) -> List[float]:
        """Advances the state vector with velocity damping on unmeasured coasting frames."""
        if (self.x[6, 0] + self.x[2, 0]) <= 16.0:
            self.x[6, 0] = 0.0

        # Apply gentle velocity damping when coasting without measurement to avoid drift
        if self.time_since_update > 0:
            self.x[4:7, 0] *= 0.88

        self.x = self.F @ self.x
        self.x[2, 0] = max(16.0, float(self.x[2, 0]))
        self.x[3, 0] = float(np.clip(self.x[3, 0], 0.45, 2.0))

        self.P = (self.F @ self.P @ self.F.T) + self.Q

        self.age += 1
        if self.time_since_update > 0:
            self.hit_streak = 0
        self.time_since_update += 1

        pred_box = self.convert_x_to_bbox(self.x)
        self.history.append(pred_box)
        if len(self.history) > 15:
            self.history.pop(0)
        return pred_box

    def update(self, bbox: List[float], measurement_scale: float = 1.0, count_as_hit: bool = True):
        """
        Updates the state vector with an observed bounding box [x1, y1, x2, y2].
        - measurement_scale > 1.0 increases measurement noise R (used for optical-flow updates
          compared to high-precision SCRFD neural detections).
        """
        if count_as_hit:
            self.time_since_update = 0
            self.history = []
            self.hits += 1
            self.hit_streak += 1

        z = self.convert_bbox_to_z(bbox)
        y = z - (self.H @ self.x)
        R_eff = self.R * float(measurement_scale)
        S = (self.H @ self.P @ self.H.T) + R_eff
        K = self.P @ self.H.T @ np.linalg.inv(S)

        self.x = self.x + (K @ y)
        self.x[2, 0] = max(16.0, float(self.x[2, 0]))
        self.x[3, 0] = float(np.clip(self.x[3, 0], 0.45, 2.0))

        # Joseph-form covariance update for guaranteed symmetry & positive definiteness
        I_KH = np.eye(self.dim_x, dtype=np.float32) - (K @ self.H)
        self.P = (I_KH @ self.P @ I_KH.T) + (K @ R_eff @ K.T)

    def get_state(self) -> List[float]:
        return self.convert_x_to_bbox(self.x)

    def get_velocity_magnitude(self) -> float:
        return float(np.hypot(float(self.x[4, 0]), float(self.x[5, 0])))
