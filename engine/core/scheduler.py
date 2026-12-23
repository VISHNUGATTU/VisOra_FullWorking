"""
VisOra APScheduler Stochastic Timetable Trigger Engine (v3.0).
Patent Claims 1c, 3, 10c: Schedules randomized attendance capture windows
(T_trigger = T_start + U(t_min, t_max)) to defeat proxy manipulation and
premeditated early departures.
"""

import random
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.date import DateTrigger


class LectureSlotSchedule:
    """Represents a scheduled lecture slot with a stochastic attendance capture trigger."""

    def __init__(
        self,
        slot_id: str,
        subject: str,
        branch: str,
        year: int,
        section: str,
        start_time_str: str,
        end_time_str: str,
        min_offset_min: int = 10,
        max_offset_min: int = 25,
        min_presence_duration_min: int = 15,
        room: str = "ROOM_101",
    ):
        self.slot_id = slot_id
        self.subject = subject
        self.branch = branch
        self.year = year
        self.section = section
        self.start_time_str = start_time_str
        self.end_time_str = end_time_str
        self.min_offset_min = int(min_offset_min)
        self.max_offset_min = max(int(min_offset_min), int(max_offset_min))
        self.min_presence_duration_min = int(min_presence_duration_min)
        self.room = room

        self.random_offset_min = random.randint(self.min_offset_min, self.max_offset_min)
        self.created_at = datetime.now(timezone.utc).isoformat()
        self.status = "PENDING"  # PENDING -> TRIGGERED -> MONITORING -> COMPLETED
        self.session_id: Optional[str] = None
        self.trigger_time_iso: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "slot_id": self.slot_id,
            "subject": self.subject,
            "branch": self.branch,
            "year": self.year,
            "section": self.section,
            "start_time": self.start_time_str,
            "end_time": self.end_time_str,
            "room": self.room,
            "random_offset_min": self.random_offset_min,
            "min_presence_duration_min": self.min_presence_duration_min,
            "status": self.status,
            "session_id": self.session_id,
            "trigger_time_iso": self.trigger_time_iso,
            "patent_claims": [
                "Claim 1c (Randomized Trigger)",
                "Claim 1d (Adaptive Reactivation)",
                "Claim 1g (Deferred Sync)",
            ],
        }


class RandomizedScheduleManager:
    """Thread-safe APScheduler manager for stochastic institutional timetable triggers."""

    def __init__(self):
        self.lock = threading.RLock()
        self.scheduler = BackgroundScheduler(daemon=True)
        self.scheduled_slots: Dict[str, LectureSlotSchedule] = {}
        self.trigger_callbacks: List[Callable[[LectureSlotSchedule], None]] = []
        self._is_running = False

    def start(self):
        with self.lock:
            if not self._is_running:
                self.scheduler.start()
                self._is_running = True
                print("[+] APScheduler Stochastic Automation Engine online (Patent Claims 1c, 3).")

    def register_trigger_callback(self, callback: Callable[[LectureSlotSchedule], None]):
        with self.lock:
            self.trigger_callbacks.append(callback)

    def schedule_lecture(
        self,
        slot_id: str,
        subject: str,
        branch: str,
        year: int,
        section: str,
        start_time_str: str,
        end_time_str: str,
        min_offset_min: int = 10,
        max_offset_min: int = 25,
        min_presence_duration_min: int = 15,
        room: str = "ROOM_101",
        run_relative_seconds: Optional[int] = None,
    ) -> LectureSlotSchedule:
        self.start()

        slot = LectureSlotSchedule(
            slot_id=slot_id,
            subject=subject,
            branch=branch,
            year=year,
            section=section,
            start_time_str=start_time_str,
            end_time_str=end_time_str,
            min_offset_min=min_offset_min,
            max_offset_min=max_offset_min,
            min_presence_duration_min=min_presence_duration_min,
            room=room,
        )

        now = datetime.now()
        if run_relative_seconds is not None:
            trigger_dt = now + timedelta(seconds=max(0, int(run_relative_seconds)))
        else:
            try:
                start_h, start_m = map(int, start_time_str.split(":"))
                slot_start_dt = now.replace(hour=start_h, minute=start_m, second=0, microsecond=0)
                trigger_dt = slot_start_dt + timedelta(minutes=slot.random_offset_min)
                if trigger_dt < now:
                    trigger_dt = now + timedelta(seconds=10)
            except Exception:
                trigger_dt = now + timedelta(minutes=slot.random_offset_min)

        slot.trigger_time_iso = trigger_dt.isoformat()
        with self.lock:
            self.scheduled_slots[slot_id] = slot
            self.scheduler.add_job(
                func=self._execute_capture_trigger,
                trigger=DateTrigger(run_date=trigger_dt),
                args=[slot_id],
                id=f"job_capture_{slot_id}",
                replace_existing=True,
            )

        print(
            f"[*] [APScheduler] Lecture '{subject}' ({branch} Y{year}-{section}) scheduled | "
            f"Stochastic offset: +{slot.random_offset_min}m -> Trigger: {trigger_dt.strftime('%H:%M:%S')}"
        )
        return slot

    def _execute_capture_trigger(self, slot_id: str):
        with self.lock:
            slot = self.scheduled_slots.get(slot_id)
            if not slot:
                return
            slot.status = "TRIGGERED"
            slot.session_id = f"SESSION_{slot.branch}_{slot.year}{slot.section}_{slot.slot_id}_{int(time.time())}"
            callbacks = list(self.trigger_callbacks)

        print(
            f"[*] [APScheduler Trigger Fired] {slot.subject} ({slot.branch}-{slot.section}) | "
            f"+{slot.random_offset_min}m -> Session: {slot.session_id}"
        )

        for cb in callbacks:
            try:
                cb(slot)
            except Exception as e:
                print(f"[!] Error in schedule trigger callback: {e}")

    def trigger_now(self, slot_id: str) -> Optional[LectureSlotSchedule]:
        with self.lock:
            slot = self.scheduled_slots.get(slot_id)
        if slot:
            self._execute_capture_trigger(slot_id)
            return slot
        return None

    def get_all_slots(self) -> List[Dict[str, Any]]:
        with self.lock:
            return [slot.to_dict() for slot in self.scheduled_slots.values()]

    def get_slot(self, slot_id: str) -> Optional[LectureSlotSchedule]:
        with self.lock:
            return self.scheduled_slots.get(slot_id)


schedule_manager = RandomizedScheduleManager()
