# Supabase setup

Factory asset metadata uses `public.factory_assets` so this app can share a
project with an existing `public.assets` table.

1. Create a new Supabase project at https://supabase.com/dashboard.
2. Open SQL Editor and run the entire `migrations/20261210000000_factory.sql` file once.
3. Copy `.env.example` to `.env` at repository root and fill in project URL and server-only service role key.
4. Run from the repository root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python smoke.py
```

The smoke check is read-only. It does not fabricate production events.

Authenticated dashboard users can read the shared demo factory and insert production orders; no anonymous access. Enable an Auth provider and sign in before using the browser API. Never expose the service role key to the browser. This is a single shared demo, not tenant isolation.

Worker contract: call RPC `claim_order` to atomically obtain an order, execute physical actions in OF/FormaRust, then call `record_placement` with p_event (UUID), p_order (order UUID), p_unit (stable physical unit identifier) only after confirmed placement. On failure, the service worker must update order status and write a failed event. Order ID doubles as the run/command identifier. Inventory and successful placement are committed atomically; duplicate unit IDs per order do not count twice. Worker should run one physical cell at a time. No automatic recovery of abandoned running orders yet.

Realtime publication includes orders, inventory, machines and events. Initial inventory is five cans. No cloud resources are provisioned by this commit.
