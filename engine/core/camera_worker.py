"""
VisOra Headless Classroom Camera & RTSP/CCTV Stream Manager (v3.5).
Turns VisOra into a true zero-touch "Invisible Auditor":
  - Ingests RTSP IP CCTV streams (rtsp://...), USB webcams (0), or local classroom MP4 feeds
    directly in background threads without requiring a browser tab to stay open!
  - Uses a dedicated latest-frame capture buffer so network/RTSP latency stays near 0 ms.
  - Automatically hooks into APScheduler stochastic triggers: when a timetable slot fires for
    room="ROOM_101", the registered classroom camera autonomously attaches to the AuditSession,
    verifies students, and populates the Deferred Consolidation Buffer for portal auto-ticking!
  - Renders live annotated HUD JPEG snapshots for remote faculty/admin monitoring.
"""

import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Union
import cv2
import numpy as np

from engine.core.auditor import session_manager
from engine.core.scheduler import LectureSlotSchedule, schedule_manager
from engine.core.sensor_fusion import SensorTelemetry


def render_annotated_hud(frame_bgr: np.ndarray, tracked_faces: List[Dict], label: str = "") -> np.ndarray:
    """Draws sleek VisOra Invisible Auditor corner reticles + PAD/rPPG telemetry onto a frame copy."""
    canvas = frame_bgr.copy()
    for face in tracked_faces:
        x1, y1, x2, y2 = [int(v) for v in face["bbox"]]
        ident = face.get("identity", {})
        liveness = face.get("liveness", {})
        pad = face.get("passive_pad", {})
        fusion = face.get("fusion", {})

        is_spoof = bool(
            fusion.get("veto_triggered")
            or liveness.get("status") == "REJECTED_SPOOF_ATTACK"
            or pad.get("is_genuine") is False
        )
        is_id = bool(ident.get("identified"))
        is_live = bool(liveness.get("is_live"))

        if is_spoof:
            color = (68, 68, 239)   # BGR Red
        elif is_id and is_live:
            color = (129, 185, 16)  # BGR Emerald
        elif is_id:
            color = (241, 102, 99)  # BGR Indigo
        else:
            color = (11, 158, 245)  # BGR Amber

        bw = max(1, x2 - x1)
        corner = min(22, int(bw * 0.25))
        cv2.line(canvas, (x1, y1), (x1 + corner, y1), color, 2)
        cv2.line(canvas, (x1, y1), (x1, y1 + corner), color, 2)
        cv2.line(canvas, (x2, y1), (x2 - corner, y1), color, 2)
        cv2.line(canvas, (x2, y1), (x2, y1 + corner), color, 2)
        cv2.line(canvas, (x1, y2), (x1 + corner, y2), color, 2)
        cv2.line(canvas, (x1, y2), (x1, y2 - corner), color, 2)
        cv2.line(canvas, (x2, y2), (x2 - corner, y2), color, 2)
        cv2.line(canvas, (x2, y2), (x2, y2 - corner), color, 2)

        title = f"{ident.get('rollno')} {ident.get('name')}" if is_id else f"Track #{face.get('track_id')}"
        if is_spoof:
            sub = f"SPOOF: {pad.get('attack_type') or fusion.get('security_verdict')}"
        elif is_live:
            sub = f"LIVE {int(ident.get('similarity', 0)*100)}% | {liveness.get('heart_rate_bpm', 0)} BPM"
        else:
            sub = f"PAD {int(pad.get('pad_score', 0)*100)}% | rPPG Buffering"

        top_y = max(28, y1 - 6)
        cv2.putText(canvas, title, (x1, top_y - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.48, color, 2, cv2.LINE_AA)
        cv2.putText(canvas, sub, (x1, top_y), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (240, 240, 240), 1, cv2.LINE_AA)

    if label:
        cv2.putText(canvas, label, (14, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (16, 220, 120), 2, cv2.LINE_AA)
    return canvas


class CameraWorker:
    """Dedicated zero-backlog background worker auditing an RTSP / USB / MP4 video stream."""

    def __init__(
        self,
        camera_id: str,
        room: str,
        stream_source: Union[str, int],
        session_id: Optional[str] = None,
        subject: str = "",
        branch: str = "",
        year: Optional[int] = None,
        section: str = "",
        target_fps: float = 6.0,
        use_adaptive_tiling: bool = True,
        max_frames: Optional[int] = None,
    ):
        self.camera_id = camera_id
        self.room = room.strip().upper()
        self.stream_source = stream_source
        self.session_id = session_id or f"CAM_{self.room}_{int(time.time())}"
        self.subject = subject
        self.branch = branch
        self.year = year
        self.section = section
        self.target_fps = max(1.0, min(30.0, float(target_fps)))
        self.use_adaptive_tiling = bool(use_adaptive_tiling)
        self.max_frames = max_frames

        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._snapshot_lock = threading.Lock()
        self._meta_lock = threading.Lock()
        self._latest_snapshot_jpeg: Optional[bytes] = None

        self.status = "REGISTERED"  # REGISTERED | RUNNING | RECONNECTING | STOPPED | COMPLETED | ERROR
        self.frames_audited = 0
        self.last_faces_count = 0
        self.verified_count = 0
        self.last_latency_ms = 0.0
        self.last_error: Optional[str] = None
        self.started_at: Optional[str] = None
        self.telemetry: Optional[SensorTelemetry] = None

    def attach_session(
        self,
        session_id: str,
        subject: str = "",
        branch: str = "",
        year: Optional[int] = None,
        section: str = "",
    ):
        with self._meta_lock:
            self.session_id = session_id
            self.subject = subject or self.subject
            self.branch = branch or self.branch
            self.year = year if year is not None else self.year
            self.section = section or self.section

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self.started_at = datetime.now(timezone.utc).isoformat()
        self.status = "RUNNING"
        self._thread = threading.Thread(target=self._run_loop, name=f"VisOraCam-{self.camera_id}", daemon=True)
        self._thread.start()

    def stop(self, timeout: float = 3.0):
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=timeout)
        if self.status not in ("COMPLETED", "ERROR"):
            self.status = "STOPPED"

    def is_running(self) -> bool:
        return bool(self._thread and self._thread.is_alive() and not self._stop_event.is_set())

    def get_snapshot_jpeg(self) -> Optional[bytes]:
        with self._snapshot_lock:
            return self._latest_snapshot_jpeg

    def _run_loop(self):
        interval = 1.0 / self.target_fps
        backoff = 1.0
        is_file_source = isinstance(self.stream_source, str) and not self.stream_source.lower().startswith(
            ("rtsp://", "http://", "https://")
        )

        while not self._stop_event.is_set():
            cap = cv2.VideoCapture(self.stream_source)
            if not cap.isOpened():
                self.last_error = f"Unable to open camera source '{self.stream_source}'"
                if is_file_source:
                    self.status = "ERROR"
                    return
                self.status = "RECONNECTING"
                self._stop_event.wait(min(15.0, backoff))
                backoff = min(15.0, backoff * 1.8)
                continue

            backoff = 1.0
            self.status = "RUNNING"
            self.last_error = None
            active_session_id = None
            session = None

            try:
                while not self._stop_event.is_set():
                    loop_t0 = time.perf_counter()
                    # Hot-swap AuditSession safely if APScheduler attaches a new lecture while running
                    with self._meta_lock:
                        desired_sid = self.session_id
                        desired_meta = (self.subject, self.branch, self.section, self.year)
                    if session is None or desired_sid != active_session_id:
                        session = session_manager.get_or_create(
                            session_id=desired_sid,
                            subject=desired_meta[0],
                            branch=desired_meta[1],
                            section=desired_meta[2],
                            year=desired_meta[3],
                        )
                        active_session_id = desired_sid

                    ok, frame = cap.read()
                    if not ok or frame is None:
                        if is_file_source:
                            self.status = "COMPLETED"
                            return
                        break  # Trigger RTSP reconnect

                    res = session.process_frame(
                        frame_bgr=frame,
                        force_detection=False,
                        use_adaptive_tiling=self.use_adaptive_tiling,
                        telemetry=self.telemetry,
                    )
                    dt_ms = (time.perf_counter() - loop_t0) * 1000.0
                    session_manager.record_frame_latency(dt_ms)

                    self.frames_audited += 1
                    self.last_faces_count = res["tracked_faces_count"]
                    self.verified_count = res["verified_students_count"]
                    self.last_latency_ms = round(dt_ms, 2)

                    # Render live HUD snapshot every 2nd frame for lightweight monitoring
                    if self.frames_audited == 1 or self.frames_audited % 2 == 0:
                        annotated = render_annotated_hud(
                            frame,
                            res["tracked_faces"],
                            label=f"VisOra {self.room} | {self.session_id} | {self.last_latency_ms:.0f}ms",
                        )
                        enc_ok, buf = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 75])
                        if enc_ok:
                            with self._snapshot_lock:
                                self._latest_snapshot_jpeg = buf.tobytes()

                    if self.max_frames and self.frames_audited >= self.max_frames:
                        self.status = "COMPLETED"
                        return

                    elapsed = time.perf_counter() - loop_t0
                    if elapsed < interval:
                        self._stop_event.wait(interval - elapsed)
            finally:
                cap.release()

            if is_file_source:
                self.status = "COMPLETED"
                return
            self.status = "RECONNECTING"
            self._stop_event.wait(1.0)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "camera_id": self.camera_id,
            "room": self.room,
            "stream_source": str(self.stream_source),
            "session_id": self.session_id,
            "subject": self.subject,
            "branch": self.branch,
            "year": self.year,
            "section": self.section,
            "target_fps": self.target_fps,
            "status": self.status,
            "is_running": self.is_running(),
            "frames_audited": self.frames_audited,
            "last_faces_count": self.last_faces_count,
            "verified_count": self.verified_count,
            "last_latency_ms": self.last_latency_ms,
            "started_at": self.started_at,
            "last_error": self.last_error,
        }


class CameraStreamManager:
    """Manages registered classroom RTSP/CCTV cameras and binds them to APScheduler triggers."""

    def __init__(self):
        self.lock = threading.RLock()
        self.cameras: Dict[str, CameraWorker] = {}
        schedule_manager.register_trigger_callback(self._on_schedule_trigger)

    def _on_schedule_trigger(self, slot: LectureSlotSchedule):
        """Autonomously starts the registered classroom CCTV camera when a stochastic trigger fires!"""
        room_key = (slot.room or "").strip().upper()
        if not room_key:
            return
        with self.lock:
            matched = [cam for cam in self.cameras.values() if cam.room == room_key]
        for cam in matched:
            cam.attach_session(
                session_id=slot.session_id or f"SESSION_{slot.slot_id}_{int(time.time())}",
                subject=slot.subject,
                branch=slot.branch,
                year=slot.year,
                section=slot.section,
            )
            cam.start()
            print(
                f"[+] [CameraStreamManager] Autonomously activated headless CCTV '{cam.camera_id}' "
                f"in {room_key} for session '{cam.session_id}'."
            )

    def register_camera(
        self,
        camera_id: str,
        room: str,
        stream_source: Union[str, int],
        session_id: Optional[str] = None,
        subject: str = "",
        branch: str = "",
        year: Optional[int] = None,
        section: str = "",
        target_fps: float = 6.0,
        use_adaptive_tiling: bool = True,
        auto_start: bool = False,
        max_frames: Optional[int] = None,
    ) -> CameraWorker:
        with self.lock:
            if camera_id in self.cameras:
                self.cameras[camera_id].stop()
            worker = CameraWorker(
                camera_id=camera_id,
                room=room,
                stream_source=stream_source,
                session_id=session_id,
                subject=subject,
                branch=branch,
                year=year,
                section=section,
                target_fps=target_fps,
                use_adaptive_tiling=use_adaptive_tiling,
                max_frames=max_frames,
            )
            self.cameras[camera_id] = worker
            if auto_start:
                worker.start()
            return worker

    def get(self, camera_id: str) -> Optional[CameraWorker]:
        with self.lock:
            return self.cameras.get(camera_id)

    def list_cameras(self) -> List[Dict[str, Any]]:
        with self.lock:
            return [c.to_dict() for c in self.cameras.values()]

    def stop_all(self):
        with self.lock:
            cams = list(self.cameras.values())
        for c in cams:
            c.stop()


camera_manager = CameraStreamManager()
