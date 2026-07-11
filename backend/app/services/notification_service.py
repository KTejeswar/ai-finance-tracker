import json
from typing import Dict, List
from fastapi import WebSocket
from redis import asyncio as aioredis
from app.core.config import settings

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}
        self.redis = None

    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, websocket: WebSocket, user_id: str):
        if user_id in self.active_connections:
            self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_personal_message(self, message: str, user_id: str):
        if user_id in self.active_connections:
            for connection in list(self.active_connections[user_id]):
                try:
                    await connection.send_text(message)
                except:
                    # Remove broken connections
                    if connection in self.active_connections[user_id]:
                        self.active_connections[user_id].remove(connection)

    async def broadcast(self, message: str):
        for user_id in self.active_connections:
            await self.send_personal_message(message, user_id)

    async def init_redis(self):
        print("Redis connection bypassed. Operating in-memory.")
        self.redis = None

    async def close_redis(self):
        pass

# Initialize manager
manager = ConnectionManager()

# Notification types
NOTIFICATION_TYPES = {
    "BUDGET_ALERT": "budget_alert",
    "SPENDING_WARNING": "spending_warning",
    "GOAL_COMPLETION": "goal_completion",
    "SYSTEM": "system"
}

async def create_notification(
    user_id: str,
    type: str,
    title: str,
    message: str
):
    """
    Create a notification and send it to the user via WebSocket if connected.
    """
    notification = {
        "id": f"notif_{int(datetime.now().timestamp())}",
        "type": type,
        "title": title,
        "message": message,
        "timestamp": datetime.now().isoformat(),
        "is_read": False
    }

    # In a real app, we would save this to the database
    # For now, we'll just send it via WebSocket if the user is connected

    # Send via WebSocket
    await manager.send_personal_message(
        json.dumps({
            "type": "notification",
            "data": notification
        }),
        user_id
    )

    return notification

# Import datetime at the top to avoid issues
from datetime import datetime