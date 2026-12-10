"""Acquire pinned factory sources and optionally selected ProjectSim assets."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"

def checkout(name: str, url: str, revision: str) -> Path:
    """Fetch an exact repository revision into a local cache."""
    path = CACHE / name
    if not path.exists():
        path.mkdir(parents=True)
        subprocess.run(["git", "init", str(path)], check=True)
        subprocess.run(["git", "-C", str(path), "remote", "add", "origin", url], check=True)
    subprocess.run(["git", "-C", str(path), "fetch", "--depth=1", "origin", revision], check=True)
    subprocess.run(["git", "-C", str(path), "checkout", "--detach", "FETCH_HEAD"], check=True)
    return path

def download_warehouse() -> None:
    """Download one complete variant per class; requires approved HF access."""
    from huggingface_hub import HfApi, snapshot_download
    repo = "projectsim/warehouse-manipulation-and-states"
    api = HfApi()
    rev = api.dataset_info(repo).sha
    paths = api.list_repo_files(repo, repo_type="dataset", revision=rev)
    selected: dict[str, str] = {}
    for cls in ("cardboard_box", "pallet_boxes", "logistics_cage"):
        variants = sorted({p.split("/")[2] for p in paths if p.startswith(f"assets/{cls}/") and len(p.split("/")) >= 4 and p.endswith(".glb")})
        if not variants:
            raise RuntimeError(f"No GLB variant for {cls}")
        selected[cls] = variants[0]
    snapshot_download(repo, repo_type="dataset", revision=rev, allow_patterns=[f"assets/{cls}/{variant}/**" for cls, variant in selected.items()], local_dir=CACHE / "projectsim")
    (CACHE / "warehouse-lock.json").write_text(json.dumps({"revision":rev,"variants":selected},indent=2))

def main() -> None:
    """Fetch and verify the baseline robot; optionally fetch warehouse assets."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--warehouse", action="store_true")
    args = parser.parse_args()
    sources = json.loads((ROOT / "assets.json").read_text())["sources"]
    oi = checkout("OpenIndustries", sources[0]["repo"], sources[0]["revision"])
    checkout("OpenForma", sources[1]["repo"], sources[1]["revision"])
    subprocess.run([sys.executable, str(oi / "benchmarks/native-render/so101/fetch_assets.py")], check=True)
    if args.warehouse:
        download_warehouse()
    print(f"Factory source assets available in {CACHE}")

if __name__ == "__main__":
    main()
