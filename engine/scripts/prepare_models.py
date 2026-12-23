"""
VisOra Neural Identity Engine v3.5 — Build-time Model & Neural Anti-Spoofing Preparation Script.
Downloads and verifies:
  1. InsightFace-compatible Direct-ONNX Face Recognition Profile:
       - buffalo_s  (~16 MB, SCRFD-500M + MobileFaceNet 512D — lightweight CPU / free tier)
       - buffalo_l  (~183 MB, SCRFD-10GF + ResNet50 512D — dense lecture hall accuracy)
       - antelopev2 (~278 MB, SCRFD-10GF + Glint360K ResNet100 512D — institutional precision)
  2. Dual-Scale Silent-Face-Anti-Spoofing Neural PAD Ensemble (~3.5 MB total):
       - 2.7_80x80_MiniFASNetV2.onnx    (1.74 MB, 2.7x micro skin texture & print/screen surface)
       - 4_0_0_80x80_MiniFASNetV1SE.onnx (1.74 MB, 4.0x phone bezel, fingers & depth discontinuity)
"""

import os
import sys
import zipfile
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from engine.core.config import MODEL_PROFILES, MODELS_DIR, config

ANTISPOOF_DIR = MODELS_DIR / "antispoof"
ANTISPOOF_MODELS = {
    "2.7_80x80_MiniFASNetV2.onnx": [
        "https://raw.githubusercontent.com/QingHeYang/Silent-Face-Anti-Spoofing-onnx/main/onnx/2.7_80x80_MiniFASNetV2.onnx",
        "https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx/resolve/main/minifasnet_v2.onnx",
    ],
    "4_0_0_80x80_MiniFASNetV1SE.onnx": [
        "https://raw.githubusercontent.com/QingHeYang/Silent-Face-Anti-Spoofing-onnx/main/onnx/4_0_0_80x80_MiniFASNetV1SE.onnx",
    ],
}


def verify_models(profile_name: str) -> bool:
    """Check if required detection + recognition ONNX files exist and are non-corrupt."""
    profile = MODEL_PROFILES.get(profile_name, MODEL_PROFILES["buffalo_s"])
    target_dir = MODELS_DIR / profile.name
    if not target_dir.exists():
        return False
    det_path = target_dir / profile.det_file
    rec_path = target_dir / profile.rec_file
    return (
        det_path.exists()
        and det_path.stat().st_size > 500_000
        and rec_path.exists()
        and rec_path.stat().st_size > 1_000_000
    )


def verify_antispoof_models() -> bool:
    """Check if Dual-Scale MiniFASNet ONNX anti-spoofing models exist and are valid."""
    if not ANTISPOOF_DIR.exists():
        return False
    for fname in ANTISPOOF_MODELS:
        fpath = ANTISPOOF_DIR / fname
        if not fpath.exists() or fpath.stat().st_size < 1_000_000:
            return False
    return True


def prepare_antispoof() -> bool:
    """Downloads Dual-Scale MiniFASNet ONNX ensemble (~3.5 MB total) into engine/models/antispoof/."""
    ANTISPOOF_DIR.mkdir(parents=True, exist_ok=True)
    if verify_antispoof_models():
        print("[+] Dual-Scale MiniFASNet Neural PAD models verified on disk:")
        for fname in sorted(ANTISPOOF_MODELS):
            fpath = ANTISPOOF_DIR / fname
            print(f"    - {fname} ({fpath.stat().st_size / (1024 * 1024):.2f} MB)")
        return True

    all_ok = True
    for fname, urls in ANTISPOOF_MODELS.items():
        target = ANTISPOOF_DIR / fname
        if target.exists() and target.stat().st_size >= 1_000_000:
            continue
        downloaded = False
        for url in urls:
            try:
                print(f"[*] Fetching Neural PAD model {fname} from {url}...")
                tmp = ANTISPOOF_DIR / f"{fname}.tmp"
                urllib.request.urlretrieve(url, tmp)
                if tmp.stat().st_size >= 1_000_000:
                    os.replace(tmp, target)
                    print(f"    [+] Installed {fname} ({target.stat().st_size / (1024 * 1024):.2f} MB)")
                    downloaded = True
                    break
                tmp.unlink(missing_ok=True)
            except Exception as exc:
                print(f"    [!] Mirror failed for {fname}: {exc}")
        if not downloaded:
            all_ok = False
    return all_ok


def prepare(profile_name: str = None, include_antispoof: bool = True):
    name = (profile_name or os.getenv("VISORA_MODEL_NAME") or config.MODEL_NAME).strip()
    if name not in MODEL_PROFILES:
        print(f"[!] Unknown profile '{name}', falling back to 'buffalo_s'. Available: {list(MODEL_PROFILES.keys())}")
        name = "buffalo_s"

    profile = MODEL_PROFILES[name]
    target_dir = MODELS_DIR / profile.name
    target_dir.mkdir(parents=True, exist_ok=True)
    needed_files = {profile.det_file, profile.rec_file}

    print(f"[*] Verifying VisOra neural profile '{profile.name}' in: {target_dir}...")

    if verify_models(profile.name):
        print(f"[+] Profile '{profile.name}' verified on disk:")
        for fname in sorted(needed_files):
            fpath = target_dir / fname
            print(f"    - {fname} ({fpath.stat().st_size / (1024 * 1024):.2f} MB)")
    else:
        zip_path = MODELS_DIR / f"{profile.name}_temp.zip"
        try:
            def reporthook(block_num, block_size, total_size):
                if total_size > 0 and (block_num % 600 == 0 or (block_num * block_size) >= total_size):
                    percent = min(100.0, (block_num * block_size / total_size) * 100.0)
                    print(f"    Downloading {profile.name}: {percent:.1f}%")

            print(f"[*] Fetching {profile.download_url}...")
            urllib.request.urlretrieve(profile.download_url, zip_path, reporthook=reporthook)
            print("[+] Download complete. Extracting ONLY required detection & recognition ONNX files...")

            with zipfile.ZipFile(zip_path, "r") as zf:
                for item in zf.namelist():
                    basename = Path(item).name
                    if basename in needed_files:
                        out_path = target_dir / basename
                        with zf.open(item) as src, open(out_path, "wb") as dst:
                            dst.write(src.read())
                        print(f"    [+] Extracted: {basename} ({out_path.stat().st_size / (1024 * 1024):.2f} MB)")
        finally:
            if zip_path.exists():
                zip_path.unlink()

        if not verify_models(profile.name):
            print(f"[ERROR] Model verification failed for profile '{profile.name}'!")
            sys.exit(1)

    if include_antispoof:
        prepare_antispoof()

    print(f"[+] Model preparation complete for profile '{profile.name}'.")


if __name__ == "__main__":
    arg_profile = sys.argv[1] if len(sys.argv) > 1 else None
    prepare(arg_profile)
