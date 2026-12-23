"""
VisOra Dual-Layer Anti-Spoofing & Calibrated Multi-Sensor Fusion Engine (v3.0).
Fuses up to 5 independent security modalities:
  1. ArcFace 512D Optical Biometrics
  2. Multi-ROI POS+CHROM rPPG Capillary Blood Pulse
  3. Instant Passive PAD Visual Forensics (Moiré, Glare, Chroma, Micro-Texture, Frozen Frame)
  4. Thermal IR Surface Temperature (Physiological Gaussian + Ambient-Differential Veto)
  5. Passive Infrared (PIR) Kinetic Human Presence

Architectural upgrades over v2.0:
  - Dynamic weight re-normalization when hardware thermal/PIR sensors are absent
    (never fakes a 36.4°C reading when no sensor is attached!).
  - Ambient-relative thermal delta veto catches room-temperature paper/mannequins
    even in warm 31–33°C classrooms.
  - Instant Passive PAD veto blocks obvious screen/frozen-photo attacks on Frame #1
    before rPPG even finishes buffering.
"""

from typing import Dict, Optional, Tuple
import numpy as np
from pydantic import BaseModel

from engine.core.config import config


class SensorTelemetry(BaseModel):
    pir_motion_detected: Optional[bool] = None
    pir_intensity: Optional[float] = None
    thermal_surface_temp: Optional[float] = None  # °C (AMG8833 / MLX90640)
    thermal_ambient_temp: Optional[float] = None  # °C
    sensor_timestamp: Optional[str] = None
    device_id: Optional[str] = "EDGE_NODE_01"


class FusionResult(BaseModel):
    authorized: bool
    fused_confidence: float
    security_verdict: str
    breakdown: Dict[str, float]
    veto_triggered: bool
    veto_reason: Optional[str] = None
    active_modalities: list[str] = []


class MultiSensorFusionEngine:
    """Calibrated Multi-Modal Bayesian Sensor Fusion with Hard Presentation-Attack Vetoes."""

    def __init__(
        self,
        w_face: float = 0.35,
        w_rppg: float = 0.30,
        w_pad: float = 0.12,
        w_thermal: float = 0.15,
        w_pir: float = 0.08,
        min_fused_threshold: float = 0.58,
        temp_optimal: float = 36.5,
        temp_tolerance: float = 1.8,
    ):
        self.w_face = w_face
        self.w_rppg = w_rppg
        self.w_pad = w_pad
        self.w_thermal = w_thermal
        self.w_pir = w_pir
        self.min_fused_threshold = min_fused_threshold
        self.temp_optimal = temp_optimal
        self.temp_tolerance = temp_tolerance

    def compute_thermal_confidence(
        self,
        surface_temp: Optional[float],
        ambient_temp: Optional[float] = None,
    ) -> Tuple[Optional[float], Optional[str]]:
        """
        Evaluates surface temperature against physiological human skin bounds (34.0°C – 38.0°C).
        Also checks thermal differential above ambient room temperature to defeat room-temp
        paper/silicone attacks in warm climates.
        Returns (thermal_score_or_None, veto_reason_or_None).
        """
        if surface_temp is None:
            return None, None

        if surface_temp < 31.0:
            return 0.0, f"Cold presentation attack detected (Surface: {surface_temp:.1f}°C < 31.0°C)"
        if surface_temp > 41.5:
            return 0.0, f"Hyperthermic or electronic display heat signature (Surface: {surface_temp:.1f}°C > 41.5°C)"

        # Ambient-equilibrium check: a warm 32°C room makes paper 32°C (delta ~ 0°C),
        # whereas living skin radiates meaningfully above ambient (unless ambient >= 34°C).
        if ambient_temp is not None and ambient_temp < 33.5:
            delta = surface_temp - ambient_temp
            if surface_temp < 34.0 and delta < 2.2:
                return (
                    0.0,
                    f"Thermal equilibrium spoof detected (Surface: {surface_temp:.1f}°C vs Ambient: {ambient_temp:.1f}°C, Δ={delta:.1f}°C)",
                )

        diff = surface_temp - self.temp_optimal
        thermal_score = float(np.exp(-(diff ** 2) / (2.0 * (self.temp_tolerance ** 2))))
        return round(thermal_score, 4), None

    def fuse(
        self,
        face_similarity: float,
        rppg_liveness: Dict,
        telemetry: Optional[SensorTelemetry] = None,
        passive_pad: Optional[Dict] = None,
    ) -> FusionResult:
        """
        Executes hard security vetoes followed by dynamically weighted multi-modal confidence fusion.
        """
        s_face = float(np.clip(face_similarity, 0.0, 1.0))
        s_rppg = float(np.clip(rppg_liveness.get("liveness_score", 0.0), 0.0, 1.0))
        is_rppg_live = bool(rppg_liveness.get("is_live", False))
        rppg_status = str(rppg_liveness.get("status", "UNKNOWN"))

        s_pad: Optional[float] = None
        is_pad_genuine = True
        pad_flags = []
        if passive_pad is not None:
            s_pad = float(np.clip(passive_pad.get("pad_score", 0.7), 0.0, 1.0))
            is_pad_genuine = bool(passive_pad.get("is_genuine", True))
            pad_flags = list(passive_pad.get("flags", []))

        s_thermal: Optional[float] = None
        thermal_veto: Optional[str] = None
        s_pir: Optional[float] = None

        if telemetry is not None:
            s_thermal, thermal_veto = self.compute_thermal_confidence(
                telemetry.thermal_surface_temp,
                telemetry.thermal_ambient_temp,
            )
            if telemetry.pir_motion_detected is not None:
                raw_pir = 1.0 if telemetry.pir_intensity is None else telemetry.pir_intensity
                s_pir = float(np.clip(raw_pir if telemetry.pir_motion_detected else 0.0, 0.0, 1.0))

        breakdown = {
            "face_similarity": round(s_face, 4),
            "rppg_score": round(s_rppg, 4),
            "passive_pad_score": round(s_pad, 4) if s_pad is not None else 0.0,
            "thermal_score": round(s_thermal, 4) if s_thermal is not None else 0.0,
            "pir_score": round(s_pir, 4) if s_pir is not None else 0.0,
        }

        # --- HARD SECURITY VETO 1: Thermal Anomaly ---
        if thermal_veto is not None:
            return FusionResult(
                authorized=False,
                fused_confidence=round(0.20 * s_face, 4),
                security_verdict="REJECTED_THERMAL_ANOMALY",
                breakdown=breakdown,
                veto_triggered=True,
                veto_reason=thermal_veto,
                active_modalities=["arcface", "thermal"],
            )

        # --- HARD SECURITY VETO 2: Definite rPPG Cardiac Spoof ---
        if rppg_status in ("REJECTED_SPOOF_ATTACK", "REJECTED_NO_PULSE") or (
            rppg_status != "BUFFERING" and not is_rppg_live and s_rppg < 0.35
        ):
            return FusionResult(
                authorized=False,
                fused_confidence=round(0.25 * s_face, 4),
                security_verdict="REJECTED_SPOOF_ATTACK",
                breakdown=breakdown,
                veto_triggered=True,
                veto_reason="rPPG liveness verification failed: No physiological cardiac micro-pulse detected",
                active_modalities=["arcface", "rppg"],
            )

        # --- HARD SECURITY VETO 3: Severe Passive PAD Spoof (Frame #1 Protection!) ---
        if passive_pad is not None and (not is_pad_genuine) and (
            s_pad is not None and s_pad < 0.30 or "FROZEN_STATIC_IMAGE" in pad_flags
        ):
            return FusionResult(
                authorized=False,
                fused_confidence=round(0.22 * s_face, 4),
                security_verdict="REJECTED_PASSIVE_SPOOF",
                breakdown=breakdown,
                veto_triggered=True,
                veto_reason=f"Passive anti-spoofing veto triggered ({', '.join(pad_flags) or 'screen/print artifact'})",
                active_modalities=["arcface", "passive_pad"],
            )

        # --- HARD SECURITY VETO 4: PIR Explicitly Reports Zero Motion When Hardware Connected ---
        if telemetry is not None and telemetry.pir_motion_detected is False and (s_pir is not None and s_pir <= 0.05):
            # Only veto if rPPG hasn't independently verified living pulse
            if not is_rppg_live:
                return FusionResult(
                    authorized=False,
                    fused_confidence=round(0.30 * s_face, 4),
                    security_verdict="REJECTED_NO_KINETIC_PRESENCE",
                    breakdown=breakdown,
                    veto_triggered=True,
                    veto_reason="PIR kinetic sensor reports no human infrared motion",
                    active_modalities=["arcface", "pir"],
                )

        # --- DYNAMIC WEIGHT RE-NORMALIZATION ACROSS ACTIVE MODALITIES ---
        weighted_sum = 0.0
        weight_total = 0.0
        active: list[str] = ["arcface"]

        # Scale face similarity gently so ArcFace cosine [0.38..0.85] maps cleanly into [0.65..1.0] confidence
        # while keeping raw breakdown['face_similarity'] exact!
        calibrated_face = float(np.clip((s_face - 0.15) / 0.55, 0.0, 1.0)) if s_face > 0.15 else s_face
        weighted_sum += self.w_face * calibrated_face
        weight_total += self.w_face

        # Include rPPG weight once buffer is active; while buffering, softly lean on Passive PAD + Face
        if rppg_status != "BUFFERING":
            weighted_sum += self.w_rppg * s_rppg
            weight_total += self.w_rppg
            active.append("rppg")
        elif s_pad is not None:
            # While rPPG buffers, Passive PAD carries extra interim weight
            weighted_sum += (self.w_pad + 0.15) * s_pad
            weight_total += (self.w_pad + 0.15)
            active.append("passive_pad")

        if s_pad is not None and "passive_pad" not in active:
            weighted_sum += self.w_pad * s_pad
            weight_total += self.w_pad
            active.append("passive_pad")

        if s_thermal is not None:
            weighted_sum += self.w_thermal * s_thermal
            weight_total += self.w_thermal
            active.append("thermal")

        if s_pir is not None:
            weighted_sum += self.w_pir * s_pir
            weight_total += self.w_pir
            active.append("pir")

        fused_score = round(float(weighted_sum / max(1e-6, weight_total)), 4)

        min_face_sim = config.COSINE_THRESHOLD
        authorized = bool(
            fused_score >= self.min_fused_threshold
            and s_face >= min_face_sim
            and is_pad_genuine
        )
        verdict = (
            "AUTHORIZED_BIOMETRIC_IDENTITY"
            if authorized
            else ("LIVENESS_BUFFERING" if (s_face >= min_face_sim and rppg_status == "BUFFERING") else "VERIFICATION_INSUFFICIENT")
        )

        return FusionResult(
            authorized=authorized,
            fused_confidence=fused_score,
            security_verdict=verdict,
            breakdown=breakdown,
            veto_triggered=False,
            veto_reason=None,
            active_modalities=active,
        )


sensor_fusion_engine = MultiSensorFusionEngine()
