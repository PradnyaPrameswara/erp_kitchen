import asyncio
from app.database import engine
from sqlalchemy import text

async def alter_db():
    async with engine.begin() as conn:
        try:
            await conn.execute(text("ALTER TABLE sales_orders ADD COLUMN order_type VARCHAR(20) DEFAULT 'DINE_IN' NOT NULL"))
            print('Added order_type column')
        except Exception as e:
            print('Error or already exists:', e)

asyncio.run(alter_db())
