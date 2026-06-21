import asyncio
from sqlalchemy import text
from app.database import engine

async def migrate():
    print("Starting migration...")
    async with engine.begin() as conn:
        try:
            await conn.execute(text("ALTER TABLE products ADD COLUMN menu_status VARCHAR(20) NOT NULL DEFAULT 'APPROVED'"))
            print("Added menu_status")
        except Exception as e:
            print("menu_status already exists or error:", e)
            
        try:
            await conn.execute(text("ALTER TABLE products ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT TRUE"))
            print("Added is_published")
        except Exception as e:
            print("is_published already exists or error:", e)
            
        try:
            await conn.execute(text("ALTER TABLE products ADD COLUMN approved_by VARCHAR(36)"))
            print("Added approved_by")
        except Exception as e:
            print("approved_by already exists or error:", e)
            
        try:
            await conn.execute(text("ALTER TABLE products ADD COLUMN approved_at TIMESTAMP WITHOUT TIME ZONE"))
            print("Added approved_at")
        except Exception as e:
            print("approved_at already exists or error:", e)
            
    print("Migration complete.")
    await engine.dispose()

if __name__ == "__main__":
    asyncio.run(migrate())
