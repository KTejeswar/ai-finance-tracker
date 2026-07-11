from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, status
from app.services.notification_service import manager
from app.api.v1.endpoints.dependencies import get_current_user
from app.models.user import UserInDB
import json

router = APIRouter()

@router.websocket("/ws/notifications")
async def websocket_endpoint(websocket: WebSocket, token: str):
    """
    WebSocket endpoint for real-time notifications.
    """
    # Verify the token to get the user
    from jose import JWTError, jwt
    from app.core.config import settings
    from app.core.security import verify_token

    try:
        payload = verify_token(token)
        if payload is None:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        user_id: str = payload.get("sub")
        if user_id is None:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
    except JWTError:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Connect the user
    await manager.connect(websocket, user_id)
    try:
        while True:
            # Keep the connection alive and handle any incoming messages (if needed)
            data = await websocket.receive_text()
            # We can handle incoming messages from the client if necessary
            # For now, we just keep the connection open
    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id)