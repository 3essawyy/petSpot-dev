"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3001";

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socketInstance = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      autoConnect: true,
    });

    socketRef.current = socketInstance;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(socketInstance);

    socketInstance.on("connect", () => {
      setIsConnected(true);
    });

    socketInstance.on("disconnect", () => {
      setIsConnected(false);
    });

    return () => {
      socketInstance.disconnect();
    };
  }, []);

  const joinThread = useCallback((threadId: string) => {
    if (socketRef.current) {
      socketRef.current.emit("join_thread", { thread_id: threadId });
    }
  }, []);

  const leaveThread = useCallback((threadId: string) => {
    if (socketRef.current) {
      socketRef.current.emit("leave_thread", { thread_id: threadId });
    }
  }, []);

  const sendMessage = useCallback((senderUserId: string, threadId: string, text: string) => {
    if (socketRef.current) {
      socketRef.current.emit("send_message", {
        sender_user_id: senderUserId,
        dto: {
          thread_id: threadId,
          content_text: text,
          message_type: "text",
        },
      });
    }
  }, []);

  const startTyping = useCallback((threadId: string, userId: string) => {
    if (socketRef.current) {
      socketRef.current.emit("typing_start", { thread_id: threadId, user_id: userId });
    }
  }, []);

  const stopTyping = useCallback((threadId: string, userId: string) => {
    if (socketRef.current) {
      socketRef.current.emit("typing_stop", { thread_id: threadId, user_id: userId });
    }
  }, []);

  const onNewMessage = useCallback((callback: (message: Record<string, unknown>) => void) => {
    if (socketRef.current) {
      socketRef.current.on("new_message", callback);
      return () => {
        socketRef.current?.off("new_message", callback);
      };
    }
    return () => {};
  }, []);

  const onUserTyping = useCallback((callback: (data: { thread_id: string; user_id: string; is_typing: boolean }) => void) => {
    if (socketRef.current) {
      socketRef.current.on("user_typing", callback);
      return () => {
        socketRef.current?.off("user_typing", callback);
      };
    }
    return () => {};
  }, []);

  return {
    socket,
    isConnected,
    joinThread,
    leaveThread,
    sendMessage,
    startTyping,
    stopTyping,
    onNewMessage,
    onUserTyping,
  };
}
