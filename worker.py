"""Execute one real workcell trial per order; persist only verified placement."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from typing import Any
from uuid import uuid4

ROOT = Path(__file__).resolve().parent
OI = ROOT / "factory/cache/OpenIndustries"
BASE = OI / "benchmarks/native-render/so101/json"

def simulate(output: Path) -> dict[str, Any]:
    """Run pinned MuJoCo benchmark and validate fresh placement evidence."""
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        fresh = Path(tmp) / "trial.gif"
        subprocess.run([sys.executable, str(BASE / "run_json.py"),
                        "--config", str(BASE / "five-cans"),
                        "--output", str(fresh), "--verify-only"],
                       cwd=OI, check=True, timeout=180)
        report = json.loads(fresh.with_suffix(".render.json").read_text())
        if not all(report.get(k) is True for k in
                   ("success", "placement_verified", "bilateral_contact_observed")):
            raise RuntimeError("Physical placement was not verified")
        if report.get("warnings") != 0 or report.get("equality_constraints") != 0:
            raise RuntimeError("Unexpected simulation warnings or constraints")
        output.write_text(json.dumps(report, indent=2))
        return report

def run_order(output: Path) -> None:
    """Claim a queued order and record a verified single-unit execution."""
    from dotenv import load_dotenv
    from supabase import create_client
    load_dotenv(ROOT / ".env")
    db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    orders = db.rpc("claim_order").execute().data
    if not orders:
        print("No queued orders")
        return
    order = orders[0]
    oid = order["id"]
    try:
        if order["quantity"] != 1:
            raise RuntimeError("MVP supports one unit per physical trial; multi-unit continuity not implemented")
        db.table("machine_events").insert({"id": str(uuid4()), "order_id": oid, "kind": "started"}).execute()
        simulate(output)
        db.rpc("record_placement", {"p_event": str(uuid4()), "p_order": oid, "p_unit": "can0"}).execute()
        print(f"Verified placement recorded for {oid}")
    except Exception:
        # Never overwrite a completed order if a successful RPC response was lost.
        changed = db.table("production_orders").update({"status": "failed"}).eq("id", oid).eq("status", "running").execute().data
        if changed:
            db.table("machine_events").insert({"id": str(uuid4()), "order_id": oid, "kind": "failed"}).execute()
        raise

def main() -> None:
    """Run a physics-only smoke check or process one real Supabase order."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--output", type=Path, default=ROOT / "demo/placement.json")
    args = parser.parse_args()
    if args.verify_only:
        simulate(args.output.resolve())
        print("Verified physical placement")
    else:
        run_order(args.output.resolve())

if __name__ == "__main__":
    main()
