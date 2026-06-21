import asyncio
from app.database import engine

async def test():
    try:
        async with engine.begin() as conn:
            await conn.run_sync(lambda sync_conn: print('Connected to PostgreSQL successfully!'))
    except Exception as e:
        print(f"Error connecting: {e}")

if __name__ == '__main__':
    asyncio.run(test())
