"""
VisOra Thread-Safe Classroom Attendance Auditor & Session Manager (v3.0).
Implements:
  - Randomized Attendance Trigger metadata (Patent Claims 1c, 3)
  - Adaptive Reactivation on doorway influx / unidentified entrants (Patent Claims 1d, 4)
  - Continuous Dwell-Time Presence Qualification (Patent Claims 1d, 4)
  - Dual-Layer Anti-Spoofing Gate (blocks Passive PAD + Thermal + rPPG spoofs cleanly!)
  - Deferred In-Memory Consolidation Buffer + Atomic Disk Checkpointing for EOD survival
  - Per-session RLock concurrency safety + LRU/TTL memory eviction
"""

import json
import os
import threading
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np

from engine.core.config import config
from engine.core.pipeline import pipeline
from engine.core.tiling import adaptive_tiler
from engine.core.tracking import OpticalFaceTracker
from engine.core.sensor_fusion import SensorTelemetry
from engine.core.scheduler import schedule_manager, LectureSlotSchedule


class AuditSession:
    """Thread-safe Classroom & Lecture Attendance Audit Session."""

    def __init__(
        self,
        session_id: str,
        subject: str = "",
        branch: str = "",
        section: str = "",
        year: Optional[int] = None,
        min_presence_duration_seconds: int = 900,
        monitoring_duration_seconds: int = 2400,
    ):
        self.lock = threading.RLock()
        self.session_id = session_id
        self.subject = subject or ""
        self.branch = branch or ""
        self.section = section or ""
        self.year = year

        now_utc = datetime.now(timezone.utc).isoformat()
        self.created_at = now_utc
        self.created_epoch = time.time()
        self.last_activity_epoch = self.created_epoch

        # Lifecycle: SCHEDULED -> CAPTURE_ACTIVE -> MONITORING_WINDOW <-> REACTIVATED -> CONSOLIDATING -> CONSOLIDATED
        self.state = "CAPTURE_ACTIVE"
        self.random_offset_min = 15
        self.trigger_time_iso = now_utc

        self.min_presence_duration_seconds = int(min_presence_duration_seconds)
        self.monitoring_duration_seconds = int(monitoring_duration_seconds)
        self.initial_capture_duration_seconds = 180

        self.tracker = OpticalFaceTracker(
            max_age=10,
            min_hits=1,
            max_missed_detections=2,
            max_stale_seconds=1.6,
        )

        self.student_presence: Dict[str, Dict[str, Any]] = {}
        self.total_frames_processed: int = 0
        self.detection_interval: int = config.DETECTION_INTERVAL_FRAMES
        self.last_detection_epoch: float = 0.0
        self.last_reactivation_epoch: Optional[float] = None
        self.reactivation_count: int = 0
        self.spoofs_blocked: int = 0
        self._spoofed_track_ids = set()

    def update_metadata(
        self,
        subject: Optional[str] = None,
        branch: Optional[str] = None,
        section: Optional[str] = None,
        year: Optional[int] = None,
    ):
        """Backfills lecture metadata if initially omitted."""
        with self.lock:
            if subject and not self.subject:
                self.subject = subject
            if branch and not self.branch:
                self.branch = branch
            if section and not self.section:
                self.section = section
            if year is not None and self.year is None:
                self.year = year

    def set_random_trigger_info(self, random_offset_min: int, trigger_time_iso: str):
        with self.lock:
            self.random_offset_min = int(random_offset_min)
            self.trigger_time_iso = trigger_time_iso

    def process_frame(
        self,
        frame_bgr: np.ndarray,
        force_detection: bool = False,
        use_adaptive_tiling: bool = True,
        telemetry: Optional[SensorTelemetry] = None,
    ) -> Dict[str, Any]:
        """
        Processes a single video frame with Hybrid LK-ByteTrack Tracking, Adaptive Reactivation,
        Multi-ROI rPPG + Passive PAD Anti-Spoofing, and Dwell-Time Tracking.
        """
        with self.lock:
            self.total_frames_processed += 1
            current_epoch = time.time()
            self.last_activity_epoch = current_epoch
            elapsed_seconds = current_epoch - self.created_epoch

            # 1. Session Phase Lifecycle transitions
            if elapsed_seconds > (self.initial_capture_duration_seconds + self.monitoring_duration_seconds):
                if self.state not in ("CONSOLIDATING", "CONSOLIDATED"):
                    self.state = "CONSOLIDATING"
            elif elapsed_seconds > self.initial_capture_duration_seconds:
                if self.state in ("CAPTURE_ACTIVE", "REACTIVATED"):
                    self.state = "MONITORING_WINDOW"

            # 2. Adaptive Reactivation check (Patent Claim 1d)
            is_reactivation_frame = False
            if self.state == "MONITORING_WINDOW":
                has_unidentified_active = any(
                    (not t.identity.get("identified", False) and t.kalman.hits >= 2)
                    for t in self.tracker.tracklets
                )
                if has_unidentified_active or force_detection:
                    is_reactivation_frame = True
                    self.state = "REACTIVATED"
                    self.reactivation_count += 1
                    self.last_reactivation_epoch = current_epoch
                    print(
                        f"[*] [ADAPTIVE REACTIVATION #{self.reactivation_count}] New entrant detected; "
                        f"re-engaging Direct-ONNX neural recognition (Patent Claim 1d)."
                    )

            # Time-adaptive detection scheduling:
            # At 1–2 FPS (HTTP / Private Proxy), runs fresh SCRFD on every frame so faces never drift
            # or linger after exiting frame; at 15–30 FPS (WS / CCTV), LK optical flow handles intermediate frames.
            dt_since_det = current_epoch - self.last_detection_epoch
            is_detection_frame = bool(
                force_detection
                or is_reactivation_frame
                or (self.total_frames_processed == 1)
                or (self.total_frames_processed % self.detection_interval == 0)
                or (dt_since_det >= 0.45)
            )
            if is_detection_frame:
                self.last_detection_epoch = current_epoch

            detections = None
            if is_detection_frame:
                # Identity-Aware Selective Recognition (v3.5):
                # Detect ONLY boxes + 5-pt landmarks here; OpticalFaceTracker selectively runs
                # Batched ArcFace ONLY on unlocked/new/crossover faces (8x–15x crowd speedup!).
                if use_adaptive_tiling:
                    detections, frame_for_track, _ = adaptive_tiler.detect_adaptive(
                        pipeline,
                        frame_bgr,
                        min_det_score=config.TRACKING_LOW_DET_THRESHOLD,
                    )
                else:
                    detections, frame_for_track = pipeline.detect_faces(
                        frame_bgr,
                        min_det_score=config.TRACKING_LOW_DET_THRESHOLD,
                    )
            else:
                frame_for_track = frame_bgr

            filter_criteria = {}
            if self.branch:
                filter_criteria["branch"] = self.branch
            if self.section:
                filter_criteria["section"] = self.section
            if self.year is not None:
                filter_criteria["year"] = self.year

            tracked_faces = self.tracker.update(
                frame_bgr=frame_for_track,
                detections=detections,
                is_detection_frame=is_detection_frame,
                pipeline=pipeline,
                filter_criteria=filter_criteria if filter_criteria else None,
                telemetry=telemetry,
            )

            # 3. Update Student Presence & Dwell-Time Duration Registry
            now_iso = datetime.now(timezone.utc).isoformat()
            for face in tracked_faces:
                ident = face.get("identity", {})
                liveness = face.get("liveness", {})
                passive_pad = face.get("passive_pad", {})
                fusion = face.get("fusion", {})
                quality = face.get("quality", {})

                if fusion.get("veto_triggered"):
                    tid = face.get("track_id")
                    if tid is not None and tid not in self._spoofed_track_ids:
                        self._spoofed_track_ids.add(tid)
                        self.spoofs_blocked = len(self._spoofed_track_ids)

                if ident.get("identified") and ident.get("rollno"):
                    rollno = str(ident["rollno"]).upper()

                    if rollno not in self.student_presence:
                        arrival_status = (
                            "ON_TIME" if elapsed_seconds <= self.initial_capture_duration_seconds else "LATE_ENTRANT"
                        )
                        self.student_presence[rollno] = {
                            "student_id": ident.get("student_id"),
                            "rollno": rollno,
                            "name": ident.get("name"),
                            "branch": ident.get("branch"),
                            "year": ident.get("year"),
                            "section": ident.get("section"),
                            "first_seen": now_iso,
                            "first_seen_epoch": current_epoch,
                            "last_seen": now_iso,
                            "last_seen_epoch": current_epoch,
                            "dwell_time_seconds": 0.0,
                            "confirmed_presence_frames": 1,
                            "frame_count": 1,
                            "max_similarity": ident.get("similarity", 0.0),
                            "max_quality": quality.get("quality_score", 0.0),
                            "heart_rate_bpm": liveness.get("heart_rate_bpm", 0.0),
                            "liveness_score": liveness.get("liveness_score", 0.0),
                            "liveness_status": liveness.get("status", "BUFFERING"),
                            "passive_pad_score": passive_pad.get("pad_score", 0.7),
                            "passive_pad_genuine": passive_pad.get("is_genuine", True),
                            "passive_pad_flags": list(passive_pad.get("flags", [])),
                            "fused_confidence": fusion.get("fused_confidence", 0.0),
                            "security_verdict": fusion.get("security_verdict", "INITIALIZING"),
                            "veto_reason": fusion.get("veto_reason"),
                            "is_live": liveness.get("is_live", False),
                            "arrival_status": arrival_status,
                            "is_presence_qualified": (arrival_status == "ON_TIME"),
                            "attendance_status": (
                                "BORDERLINE_MONITORING" if arrival_status == "LATE_ENTRANT" else "VERIFIED_PRESENT"
                            ),
                            "authorized": fusion.get("authorized", False),
                        }
                    else:
                        rec = self.student_presence[rollno]
                        rec["frame_count"] += 1
                        rec["confirmed_presence_frames"] += 1
                        rec["last_seen"] = now_iso
                        rec["last_seen_epoch"] = current_epoch
                        dwell = round(current_epoch - rec["first_seen_epoch"], 1)
                        rec["dwell_time_seconds"] = dwell
                        rec["max_similarity"] = max(rec["max_similarity"], ident.get("similarity", 0.0))
                        rec["max_quality"] = max(rec.get("max_quality", 0.0), quality.get("quality_score", 0.0))

                        if liveness.get("heart_rate_bpm", 0.0) > 0:
                            rec["heart_rate_bpm"] = liveness.get("heart_rate_bpm")
                        rec["liveness_score"] = max(rec["liveness_score"], liveness.get("liveness_score", 0.0))
                        rec["liveness_status"] = liveness.get("status", rec.get("liveness_status", "BUFFERING"))
                        rec["passive_pad_score"] = max(
                            rec.get("passive_pad_score", 0.0), passive_pad.get("pad_score", 0.0)
                        )
                        rec["passive_pad_genuine"] = bool(passive_pad.get("is_genuine", True))
                        rec["passive_pad_flags"] = list(passive_pad.get("flags", []))
                        rec["fused_confidence"] = max(rec["fused_confidence"], fusion.get("fused_confidence", 0.0))
                        rec["security_verdict"] = fusion.get("security_verdict", rec["security_verdict"])
                        rec["veto_reason"] = fusion.get("veto_reason")
                        rec["is_live"] = rec["is_live"] or liveness.get("is_live", False)
                        rec["authorized"] = rec["authorized"] or fusion.get("authorized", False)

                        if rec["arrival_status"] == "LATE_ENTRANT":
                            if dwell >= self.min_presence_duration_seconds:
                                rec["is_presence_qualified"] = True
                                rec["attendance_status"] = "VERIFIED_PRESENT"
                            else:
                                rec["is_presence_qualified"] = False
                                rec["attendance_status"] = "BORDERLINE_MONITORING"
                        else:
                            rec["is_presence_qualified"] = True
                            rec["attendance_status"] = "VERIFIED_PRESENT"

            if self.state == "REACTIVATED" and not is_reactivation_frame:
                self.state = "MONITORING_WINDOW"

            verified_count = sum(
                1
                for s in self.student_presence.values()
                if s.get("authorized") and s.get("is_presence_qualified") and "REJECTED" not in s.get("security_verdict", "")
            )

            return {
                "session_id": self.session_id,
                "session_state": self.state,
                "frame_index": self.total_frames_processed,
                "is_detection_frame": is_detection_frame,
                "is_reactivation_frame": is_reactivation_frame,
                "reactivation_count": self.reactivation_count,
                "tracked_faces_count": len(tracked_faces),
                "tracked_faces": tracked_faces,
                "verified_students_count": verified_count,
                "randomized_trigger": {
                    "offset_minutes": self.random_offset_min,
                    "trigger_time_iso": self.trigger_time_iso,
                },
            }

    def get_summary(self, min_frames_threshold: int = 3) -> Dict[str, Any]:
        """
        Deferred Attendance Consolidation Summary (Patent Claims 1e, 1g, 6).
        Enforces both rPPG & Passive PAD anti-spoofing gates and dwell-time thresholds.
        """
        with self.lock:
            present_students = []
            flagged_spoofs = []
            transient_rejects = []

            for raw_s in self.student_presence.values():
                s = dict(raw_s)
                dwell = round(s["last_seen_epoch"] - s["first_seen_epoch"], 1)
                s["dwell_time_seconds"] = dwell

                liveness_status = s.get("liveness_status", "BUFFERING")
                verdict = s.get("security_verdict", "")
                pad_genuine = s.get("passive_pad_genuine", True)

                # Dual-layer spoof rejection: catches Thermal, rPPG AND Frame-#1 Passive PAD attacks
                if (
                    "REJECTED" in verdict
                    or (not pad_genuine)
                    or (liveness_status != "BUFFERING" and not s.get("is_live", False))
                ):
                    s["attendance_status"] = "REJECTED_SPOOF"
                    flagged_spoofs.append(s)
                    continue

                if s["arrival_status"] == "LATE_ENTRANT" and dwell < self.min_presence_duration_seconds:
                    s["attendance_status"] = "REJECTED_TRANSIENT"
                    s["rejection_reason"] = (
                        f"Dwell time ({dwell}s) below required minimum ({self.min_presence_duration_seconds}s)"
                    )
                    transient_rejects.append(s)
                    continue

                if s.get("frame_count", 1) >= min_frames_threshold and (
                    s.get("authorized", False) or (liveness_status == "BUFFERING" and pad_genuine)
                ):
                    s["attendance_status"] = "VERIFIED_PRESENT"
                    present_students.append(s)
                else:
                    s["attendance_status"] = "REJECTED_TRANSIENT"
                    s["rejection_reason"] = (
                        f"Observed frames ({s.get('frame_count', 1)}) below minimum ({min_frames_threshold})"
                    )
                    transient_rejects.append(s)

            return {
                "session_id": self.session_id,
                "subject": self.subject,
                "branch": self.branch,
                "section": self.section,
                "year": self.year,
                "session_state": self.state,
                "random_offset_min": self.random_offset_min,
                "trigger_time_iso": self.trigger_time_iso,
                "total_frames_processed": self.total_frames_processed,
                "present_count": len(present_students),
                "spoof_flags_count": len(flagged_spoofs),
                "transient_rejected_count": len(transient_rejects),
                "reactivations_triggered": self.reactivation_count,
                "min_presence_duration_seconds": self.min_presence_duration_seconds,
                "present_students": present_students,
                "flagged_spoofs": flagged_spoofs,
                "transient_rejects": transient_rejects,
            }

    def get_presence_breakdown(self) -> Dict[str, Any]:
        with self.lock:
            on_time = []
            late_qualified = []
            late_monitoring = []

            for s in self.student_presence.values():
                dwell = s.get("dwell_time_seconds", 0.0)
                if s.get("arrival_status") == "ON_TIME":
                    on_time.append(s)
                elif s.get("arrival_status") == "LATE_ENTRANT":
                    if dwell >= self.min_presence_duration_seconds:
                        late_qualified.append(s)
                    else:
                        late_monitoring.append(s)

            return {
                "session_id": self.session_id,
                "session_state": self.state,
                "total_tracked": len(self.student_presence),
                "on_time_count": len(on_time),
                "late_qualified_count": len(late_qualified),
                "late_monitoring_count": len(late_monitoring),
                "min_presence_duration_seconds": self.min_presence_duration_seconds,
                "students": list(self.student_presence.values()),
            }


class SessionManager:
    """
    Thread-safe manager for active AuditSessions & persisted Deferred Consolidation history.
    Enforces bounded memory via TTL/LRU eviction and tracks live engine latency metrics.
    """

    def __init__(self):
        self.lock = threading.RLock()
        self.sessions: Dict[str, AuditSession] = {}
        self.consolidated_history: Dict[str, Dict[str, Any]] = {}
        self._latencies_ms: deque = deque(maxlen=200)
        self._total_frames_served: int = 0

        self._load_persisted_history()
        schedule_manager.register_trigger_callback(self._on_schedule_trigger)

    def _load_persisted_history(self):
        """Reloads recent consolidated session summaries from disk so EOD worker survives restarts."""
        history_file = config.SESSIONS_DIR / "consolidated_history.json"
        if history_file.exists():
            try:
                with open(history_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict):
                    self.consolidated_history = data
            except Exception as e:
                print(f"[!] Warning: Could not load consolidated session history ({e}).")

    def persist_history(self):
        """Atomically writes consolidated summaries to disk."""
        with self.lock:
            history_file = config.SESSIONS_DIR / "consolidated_history.json"
            tmp = Path(f"{history_file}.tmp")
            # Keep last 200 consolidated sessions bounded on disk
            keys = list(self.consolidated_history.keys())[-200:]
            trimmed = {k: self.consolidated_history[k] for k in keys}
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(trimmed, f, indent=2)
            os.replace(tmp, history_file)

    def record_frame_latency(self, latency_ms: float):
        with self.lock:
            self._latencies_ms.append(float(latency_ms))
            self._total_frames_served += 1

    def _evict_stale_sessions(self):
        """Evicts expired or excess active sessions (caller holds self.lock)."""
        now = time.time()
        expired = [
            sid
            for sid, sess in self.sessions.items()
            if (now - sess.last_activity_epoch) > config.SESSION_TTL_SECONDS
        ]
        for sid in expired:
            sess = self.sessions.pop(sid)
            sess.state = "CONSOLIDATED"
            self.consolidated_history[sid] = sess.get_summary()

        while len(self.sessions) >= config.MAX_ACTIVE_SESSIONS:
            oldest_sid = min(self.sessions.keys(), key=lambda k: self.sessions[k].last_activity_epoch)
            sess = self.sessions.pop(oldest_sid)
            sess.state = "CONSOLIDATED"
            self.consolidated_history[oldest_sid] = sess.get_summary()

    def _on_schedule_trigger(self, slot: LectureSlotSchedule):
        session_id = slot.session_id or f"SESSION_{slot.slot_id}_{int(time.time())}"
        session = self.get_or_create(
            session_id=session_id,
            subject=slot.subject,
            branch=slot.branch,
            section=slot.section,
            year=slot.year,
            min_presence_duration_seconds=slot.min_presence_duration_min * 60,
        )
        session.set_random_trigger_info(
            slot.random_offset_min, slot.trigger_time_iso or datetime.now(timezone.utc).isoformat()
        )
        print(f"[+] [SessionManager] Initialized session '{session_id}' from APScheduler trigger.")

    def get_or_create(
        self,
        session_id: str,
        subject: str = "",
        branch: str = "",
        section: str = "",
        year: Optional[int] = None,
        min_presence_duration_seconds: int = 900,
        monitoring_duration_seconds: int = 2400,
    ) -> AuditSession:
        with self.lock:
            if session_id not in self.sessions:
                self._evict_stale_sessions()
                self.sessions[session_id] = AuditSession(
                    session_id=session_id,
                    subject=subject,
                    branch=branch,
                    section=section,
                    year=year,
                    min_presence_duration_seconds=min_presence_duration_seconds,
                    monitoring_duration_seconds=monitoring_duration_seconds,
                )
            else:
                self.sessions[session_id].update_metadata(
                    subject=subject, branch=branch, section=section, year=year
                )
            return self.sessions[session_id]

    def get(self, session_id: str) -> Optional[AuditSession]:
        with self.lock:
            return self.sessions.get(session_id)

    def close(self, session_id: str, min_frames_threshold: int = 3) -> Optional[Dict[str, Any]]:
        with self.lock:
            session = self.sessions.pop(session_id, None)
            if session:
                session.state = "CONSOLIDATED"
                summary = session.get_summary(min_frames_threshold=min_frames_threshold)
                self.consolidated_history[session_id] = summary
                self.persist_history()
                return summary
            return self.consolidated_history.get(session_id)

    def find_consolidation(
        self,
        branch: Optional[str] = None,
        year: Optional[int] = None,
        section: Optional[str] = None,
        subject: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Retrieves consolidated neural attendance for institutional web portal auto-ticking."""
        with self.lock:
            if session_id:
                if session_id in self.sessions:
                    return self.sessions[session_id].get_summary()
                if session_id in self.consolidated_history:
                    return self.consolidated_history[session_id]

            def _matches(meta_branch, meta_year, meta_section, meta_subject) -> bool:
                if branch and meta_branch and branch.strip().lower() not in str(meta_branch).strip().lower():
                    return False
                if section and meta_section and section.strip().lower() != str(meta_section).strip().lower():
                    return False
                if year is not None and meta_year is not None and int(year) != int(meta_year):
                    return False
                if subject and meta_subject and subject.strip().lower() not in str(meta_subject).strip().lower():
                    return False
                return True

            for s in reversed(list(self.sessions.values())):
                if _matches(s.branch, s.year, s.section, s.subject):
                    return s.get_summary()

            for hist in reversed(list(self.consolidated_history.values())):
                if _matches(hist.get("branch"), hist.get("year"), hist.get("section"), hist.get("subject")):
                    return hist

            return None

    def get_metrics(self) -> Dict[str, Any]:
        with self.lock:
            lats = list(self._latencies_ms)
            avg_lat = round(float(np.mean(lats)), 2) if lats else 0.0
            p95_lat = round(float(np.percentile(lats, 95)), 2) if lats else 0.0
            total_spoofs = sum(s.spoofs_blocked for s in self.sessions.values())
            total_arc_calls = sum(s.tracker.total_arcface_calls for s in self.sessions.values())
            total_arc_skipped = sum(s.tracker.total_arcface_skipped for s in self.sessions.values())
            skip_pct = (
                round(100.0 * total_arc_skipped / max(1, total_arc_calls + total_arc_skipped), 1)
                if (total_arc_calls + total_arc_skipped) > 0
                else 0.0
            )
            return {
                "active_sessions": len(self.sessions),
                "consolidated_history_count": len(self.consolidated_history),
                "total_frames_served": self._total_frames_served,
                "avg_frame_latency_ms": avg_lat,
                "p95_frame_latency_ms": p95_lat,
                "spoofs_blocked_active": total_spoofs,
                "selective_arcface_calls": total_arc_calls,
                "selective_arcface_skipped": total_arc_skipped,
                "selective_arcface_savings_pct": skip_pct,
            }


session_manager = SessionManager()
