# Execution bridge
Install the pinned workcell and Supabase dependencies:
```bash
python factory/fetch_assets.py
pip install -r requirements.txt -e './factory/cache/OpenIndustries[native-render,physics]'
python worker.py --verify-only
```
With the migration applied and .env configured, submit a quantity-one order and run `python worker.py`. It claims one order, runs a fresh physics trial, verifies bilateral contact and placement, then records inventory and progress atomically. Multi-unit orders fail explicitly. Each trial starts a fresh simulated cell; this is not continuous scene execution or a canonical FormaRust integration. Run only one worker for this demo. CI verifies physics without credentials; live Supabase writes require a configured project.
