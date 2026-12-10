"""Check connectivity and seeded inventory without simulating production."""
import os
from dotenv import load_dotenv
from supabase import create_client

def main() -> None:
    """Read the factory and inventory from the configured Supabase project."""
    load_dotenv()
    client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    factories = client.table("factories").select("*").execute().data
    inventory = client.table("inventory").select("*").execute().data
    if not factories or not inventory:
        raise RuntimeError("Apply the factory migration first")
    print("Connected:", factories)
    print("Inventory:", inventory)

if __name__ == "__main__":
    main()
