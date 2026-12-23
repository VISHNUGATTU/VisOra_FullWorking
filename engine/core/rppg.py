"""
Backward-compatibility shim for direct imports of `engine.core.rppg`.
Delegates to the upgraded Multi-ROI POS + CHROM rPPG engine in `engine.core.liveness`.
"""

from engine.core.liveness import RPPGLivenessDetector, rppg_detector

__all__ = ["RPPGLivenessDetector", "rppg_detector"]
