import { useEffect, useState, useCallback } from 'react';

export const useWebSocket = (url: string) => {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [notifications, setNotifications] = useState<Array<any>>([]);
  const [isConnected, setIsConnected] = useState<boolean>(false);

  const connect = useCallback((token: string) => {
    const wsUrl = `${url}?token=${token}`;
    const websocket = new WebSocket(wsUrl);

    websocket.onopen = () => {
      setIsConnected(true);
      console.log('WebSocket connected');
    };

    websocket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'notification') {
        setNotifications(prev => [data.data, ...prev]);
        // In a real app, you might want to show a toast or update a badge
        console.log('Received notification:', data.data);
      }
    };

    websocket.onclose = () => {
      setIsConnected(false);
      setWs(null);
      console.log('WebSocket disconnected');
    };

    websocket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    setWs(websocket);
  }, [url]);

  const disconnect = useCallback(() => {
    if (ws) {
      ws.close();
    }
  }, [ws]);

  const sendMessage = useCallback((message: string) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }, [ws]);

  // Clear notifications on unmount or when disconnecting
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return { ws, notifications, isConnected, connect, disconnect, sendMessage };
};