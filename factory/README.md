# Factory assets
From repository root:
```bash
python factory/fetch_assets.py
pip install -e './factory/cache/OpenIndustries[native-render,physics]'
cd factory/cache/OpenIndustries
python benchmarks/native-render/so101/json/run_json.py --config benchmarks/native-render/so101/json/five-cans --output /tmp/five-cans.gif
```
This reuses the existing OI MuJoCo benchmark, including hash-verified upstream SO-101 meshes. It processes can0 only; it is not the canonical OF/FormaRust production worker yet. The OF checkout contains conveyor STEP fixtures, not a running conveyor integration.

Optional warehouse objects (ProjectSim by Kaedim, CC BY 4.0): sign in and accept the access form at https://huggingface.co/datasets/projectsim/warehouse-manipulation-and-states, then from the hackathon repo root:
```bash
pip install huggingface_hub
hf auth login
python factory/fetch_assets.py --warehouse
```
The script selects one variant per class and records the dataset revision and paths. GLB is static visual geometry; MJCF carries simulation definitions. No external geometry is inserted into the workcell automatically. Dorner CAD requires manual access/license review. NVIDIA USD assets are deferred to avoid a conversion dependency. No downloaded binary assets are checked into this repo.
