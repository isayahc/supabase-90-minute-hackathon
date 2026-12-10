"""Run consecutive physical pick/place tasks in one MuJoCo scene."""
from __future__ import annotations
import argparse
import copy
import json
from pathlib import Path
import sys
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
OI = ROOT / "factory/cache/OpenIndustries"
BASE = OI / "benchmarks/native-render/so101/json/five-cans"
sys.path.insert(0, str(OI / "tools/native-runtime"))
sys.path.insert(0, str(BASE.parents[1]))
from json_workcell import JsonCell
from native_trajectory import record_trial, RecordedReplay
from native_mujoco_scene import project_model
from native_render import render_gif
import mujoco as mj

def run(output: Path, quantity: int) -> dict[str, Any]:
    """Reuse one model and state, retaining placed objects between tasks."""
    cell = JsonCell(BASE / "workcell.json", BASE / "robot-adapter.json", BASE / "task.json")
    template = copy.deepcopy(cell.task)
    # Two distinct destinations on the existing receiving tray, separated by > can diameter.
    destinations = [(0.14, -0.115), (0.19, -0.165)]
    times, states, reports = [], [], []
    for index in range(quantity):
        unit = f"can{index}"
        task = copy.deepcopy(template)
        x, y = destinations[index]
        task["references"]["object"]["body"] = unit
        task["references"]["destination"]["position"] = [x, y, 0.05]
        for key in ("body", "geom", "freeJoint"):
            task["success"][key] = unit
        task["success"]["center"] = [x, y]
        task["success"]["tolerance"] = [0.025, 0.025]
        cell.task = task
        cell.validate_task()
        cell.phase, cell.running, cell.error = "ready", False, None
        cell.index, cell.phase_index, cell.phase_time = 0, -1, cell.d.time
        cell.target, cell.events = None, []
        t, s, report = record_trial(cell, task)
        report["unit"] = unit
        reports.append(report)
        times.extend(t)
        states.extend(s)
        if not report["success"]:
            break
    # Recheck every previously placed object in final shared state.
    final = []
    for report in reports:
        unit = report["unit"]
        idx = int(unit[3:])
        x, y = destinations[idx]
        pos = cell.d.body(unit).xpos
        a, b = cell.m.geom(unit).id, cell.m.geom("accept-tray").id
        supported = any({c.geom1,c.geom2} == {a,b} for c in cell.d.contact)
        adr = cell.m.joint(unit).dofadr[0]
        speed = float(sum(v*v for v in cell.d.qvel[adr:adr+6])**0.5)
        final.append({"unit":unit,"position":pos.tolist(),"verified":bool(supported and abs(pos[0]-x)<0.025 and abs(pos[1]-y)<0.025 and speed<0.03)})
    result = {"requested":quantity,"success":len(reports)==quantity and all(r["success"] for r in reports) and all(f["verified"] for f in final),"trials":reports,"final":final,"continuous_scene":True}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.with_suffix(".json").write_text(json.dumps(result,indent=2))
    view = json.loads((BASE/"render.json").read_text())
    doc, bindings = project_model(cell.m,set(view["exclude"]),view["room"])
    render_gif(doc,output,width=view["width"],height=view["height"],fps=view["fps"],duration=times[-1],motion="physics",physics_factory=lambda scene:RecordedReplay(scene,bindings,times,states,result),room_guides=view["roomGuides"],azimuth=view["azimuth"],elevation=view["elevation"],loop=view["loop"],frame_instances={b["instanceId"] for b in bindings if b["body"]!=0})
    return result

def main() -> None:
    """Render the continuous two-unit experiment and fail on invalid placement."""
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quantity",type=int,choices=[1,2],default=2)
    parser.add_argument("--output",type=Path,default=ROOT/"demo/factory-v2.gif")
    args=parser.parse_args()
    result=run(args.output.resolve(),args.quantity)
    if not result["success"]:
        raise SystemExit("Continuous placement failed; inspect evidence")

if __name__=="__main__":
    main()
