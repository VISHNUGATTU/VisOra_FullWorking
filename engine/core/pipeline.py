import io
import base64
import requests
import numpy as np
import cv2
import insightface
from typing import List, Dict, Tuple, Optional
from engine.core.config import config

class NeuralPipeline:
    """
    VisOra Neural Core Pipeline.
    Combines RetinaFace (face detection & 5-point landmark alignment) with
    ArcFace (Additive Angular Margin Loss deep representation) to yield
    normalized 512D feature embeddings.
    """

    def __init__(self):
        self._ready = False
        print(f"[*] Initializing InsightFace pipeline with model '{config.MODEL_NAME}' from root '{config.INSIGHTFACE_ROOT}' on {config.EXECUTION_PROVIDERS}...")
        self.app = insightface.app.FaceAnalysis(
            name=config.MODEL_NAME,
            root=config.INSIGHTFACE_ROOT,
            providers=config.EXECUTION_PROVIDERS,
            allowed_modules=["detection", "recognition"]
        )
        ctx_id = 0 if "CUDAExecutionProvider" in config.EXECUTION_PROVIDERS else -1
        self.app.prepare(ctx_id=ctx_id, det_size=config.DET_SIZE)
        self._ready = True
        print(f"[+] InsightFace Neural Pipeline loaded and ready (det_size={config.DET_SIZE}, ctx_id={ctx_id}).")

    def is_ready(self) -> bool:
        """Readiness check for Kubernetes / Docker / Render probes."""
        return bool(self._ready and self.app is not None)

    @staticmethod
    def _enhance_low_light(img_bgr: np.ndarray) -> np.ndarray:
        """Applies gentle LAB-space CLAHE to recover facial contrast in dim/backlit classrooms."""
        lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB)
        l_chan, a_chan, b_chan = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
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
        headers = {"User-Agent": "VisOra-Neural-Engine/1.0"}
        resp = requests.get(url, headers=headers, timeout=12)
        if resp.status_code != 200:
            raise ValueError(f"Failed to fetch image from URL. HTTP status: {resp.status_code}")
        return NeuralPipeline.load_from_bytes(resp.content)

    def process_image(self, img_bgr: np.ndarray, min_det_score: Optional[float] = None) -> List[Dict]:
        """
        Runs full face detection, alignment, and 512D embedding extraction.
        Automatically applies LAB-space CLAHE fallback on low-light frames if needed.
        Returns a list of detected face dictionaries.
        """
        if img_bgr is None or img_bgr.size == 0:
            return []

        if min_det_score is None:
            min_det_score = config.DETECTION_THRESHOLD

        faces = self.app.get(img_bgr)

        # Low-light CLAHE fallback if no faces found in a dark/backlit frame
        if not faces:
            mean_luma = float(np.mean(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)))
            if mean_luma < 85.0:
                enhanced = self._enhance_low_light(img_bgr)
                faces = self.app.get(enhanced)

        results = []

        for face in faces:
            det_score = float(face.det_score)
            if det_score < min_det_score:
                continue

            # Ensure embedding is L2-normalized float32
            raw_emb = face.normed_embedding if hasattr(face, "normed_embedding") else face.embedding
            emb = np.array(raw_emb, dtype=np.float32)
            norm = np.linalg.norm(emb)
            if norm > 0:
                emb = emb / norm

            bbox = [float(coord) for coord in face.bbox]
            kps = [[float(p[0]), float(p[1])] for p in face.kps] if hasattr(face, "kps") else []

            results.append({
                "bbox": bbox,
                "det_score": det_score,
                "landmarks": kps,
                "embedding": emb,
                "gender": int(face.gender) if hasattr(face, "gender") else None,
                "age": int(face.age) if hasattr(face, "age") else None
            })

        return results

    def extract_enrollment_embedding(self, img_bgr: np.ndarray) -> Tuple[np.ndarray, float, List[float]]:
        """
        Extracts a high-accuracy 512D embedding for enrolling or verifying a student.
        Uses horizontal-flip Test-Time Augmentation (TTA) averaging for pose invariance
        and validates minimum face dimensions.
        Returns (embedding, det_score, bbox).
        """
        faces = self.process_image(img_bgr, min_det_score=config.DETECTION_THRESHOLD)
        if not faces:
            raise ValueError("No face detected in the enrollment image. Please provide a clear, front-facing portrait.")

        # Select the largest bounding box area
        best_face = max(faces, key=lambda f: (f["bbox"][2] - f["bbox"][0]) * (f["bbox"][3] - f["bbox"][1]))
        bw = best_face["bbox"][2] - best_face["bbox"][0]
        bh = best_face["bbox"][3] - best_face["bbox"][1]
        if bw < config.MIN_FACE_SIZE or bh < config.MIN_FACE_SIZE:
            raise ValueError(
                f"Detected face is too small ({int(bw)}x{int(bh)}px). Please provide a closer, clearer image."
            )

        emb = best_face["embedding"].copy()

        # Horizontal-flip TTA: averages original and mirrored 512D embeddings for improved ArcFace accuracy
        try:
            flipped_img = cv2.flip(img_bgr, 1)
            flipped_faces = self.process_image(flipped_img, min_det_score=config.DETECTION_THRESHOLD)
            if flipped_faces:
                best_flipped = max(
                    flipped_faces,
                    key=lambda f: (f["bbox"][2] - f["bbox"][0]) * (f["bbox"][3] - f["bbox"][1])
                )
                combined = emb + best_flipped["embedding"]
                norm = np.linalg.norm(combined)
                if norm > 0:
                    emb = (combined / norm).astype(np.float32)
        except Exception:
            pass

        return emb, best_face["det_score"], best_face["bbox"]

# Singleton instance
pipeline = NeuralPipeline()
