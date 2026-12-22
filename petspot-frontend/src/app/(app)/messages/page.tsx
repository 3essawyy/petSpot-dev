"use client";

import React, { useState, useEffect } from "react";
import { Search, Send, Paperclip, MoreVertical, CheckCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSocket } from "@/hooks/useSocket";

interface Message {
  id: string;
  sender_user_id: string;
  content_text: string;
  created_at: string;
  is_mine?: boolean;
}

interface ChatThread {
  id: string;
  pet_name: string;
  owner_name: string;
  avatar_url?: string;
  last_message?: string;
  updated_at?: string;
  unread_count?: number;
  is_online?: boolean;
}

export default function MessagesPage() {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const { isConnected, joinThread, sendMessage, onNewMessage } = useSocket();

  const fetchThreads = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/messages/conversations");
      const json = await res.json();
      const loadedThreads = json?.data || json || [];
      if (Array.isArray(loadedThreads)) {
        setThreads(loadedThreads);
        if (loadedThreads.length > 0 && !activeThreadId) {
          setActiveThreadId(loadedThreads[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch message threads:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchThreads();
  }, []);

  useEffect(() => {
    if (activeThreadId) {
      joinThread(activeThreadId);
    }
  }, [activeThreadId, joinThread]);

  useEffect(() => {
    const cleanup = onNewMessage((msg) => {
      if (msg && msg.thread_id === activeThreadId) {
        const formattedMsg: Message = {
          id: String(msg.id || `msg_${Date.now()}`),
          sender_user_id: String(msg.sender_user_id || msg.sender_id || ""),
          content_text: String(msg.content_text || msg.content || ""),
          created_at: String(msg.created_at || new Date().toISOString()),
          is_mine: false,
        };
        setMessages((prev) => [...prev, formattedMsg]);
      }
    });
    return cleanup;
  }, [activeThreadId, onNewMessage]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeThreadId) return;

    sendMessage("user", activeThreadId, inputText.trim());

    const optimisticMsg: Message = {
      id: `temp_${Date.now()}`,
      sender_user_id: "user",
      content_text: inputText.trim(),
      created_at: new Date().toISOString(),
      is_mine: true,
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setInputText("");
  };

  const filteredThreads = threads.filter(
    (t) =>
      (t.pet_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.owner_name || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-[calc(100vh-80px)] bg-[#FFF8F6] p-4 md:p-6 flex flex-col font-sans">
      <Card className="flex-1 bg-white border-3 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] grid grid-cols-1 md:grid-cols-12 overflow-hidden p-0">
        
        {/* LEFT COLUMN: THREAD LIST (4 cols) */}
        <div className="md:col-span-4 border-r-2 border-black flex flex-col bg-white">
          <div className="p-4 border-b-2 border-black bg-neutral-50 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-extrabold uppercase tracking-tight text-black flex items-center gap-2">
                Messages
                {isConnected && (
                  <Badge className="bg-[#00F5D4] text-black font-bold border border-black text-[10px]">
                    LIVE
                  </Badge>
                )}
              </h1>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <Input
                placeholder="Search chats..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 bg-white border-2 border-black text-xs font-bold"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y-2 divide-neutral-100">
            {loading ? (
              <div className="p-8 flex items-center justify-center">
                <RefreshCw className="w-6 h-6 animate-spin text-[#FF6B35]" />
              </div>
            ) : filteredThreads.length > 0 ? (
              filteredThreads.map((thread) => {
                const isActive = thread.id === activeThreadId;
                return (
                  <div
                    key={thread.id}
                    onClick={() => setActiveThreadId(thread.id)}
                    className={`p-3.5 flex items-center gap-3 cursor-pointer transition-all ${
                      isActive
                        ? "bg-[#FDFF00] text-black font-bold shadow-[inset_4px_0px_0px_0px_rgba(0,0,0,1)]"
                        : "hover:bg-neutral-50 text-black"
                    }`}
                  >
                    <div className="relative">
                      <img
                        src={
                          thread.avatar_url ||
                          "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=150&q=80"
                        }
                        alt={thread.pet_name || "Pet"}
                        className="w-11 h-11 rounded-md border-2 border-black object-cover shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-bold text-sm truncate">{thread.pet_name || "Pet Chat"}</span>
                      </div>
                      <p className="text-xs text-neutral-600 truncate font-medium">{thread.last_message || "No messages yet"}</p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-6 text-center text-xs font-bold text-neutral-500">
                No active chat threads found.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: CHAT TIMELINE (8 cols) */}
        <div className="md:col-span-8 flex flex-col bg-[#FFF8F6] justify-between">
          {activeThread ? (
            <>
              {/* Header */}
              <div className="h-16 px-6 bg-white border-b-2 border-black flex items-center justify-between shadow-[0px_2px_0px_0px_rgba(0,0,0,1)] z-10">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <img
                      src={
                        activeThread.avatar_url ||
                        "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=150&q=80"
                      }
                      alt={activeThread.pet_name || "Pet"}
                      className="w-10 h-10 rounded-md border-2 border-black object-cover shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-base text-black flex items-center gap-2">
                      {activeThread.pet_name || "Pet Spot Chat"}
                    </h2>
                    <span className="text-[10px] font-bold text-[#00F5D4] bg-black px-1.5 py-0.2 rounded-sm uppercase">
                      Connected
                    </span>
                  </div>
                </div>

                <Button variant="ghost" size="icon" className="border-2 border-black">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </div>

              {/* Message History */}
              <div className="flex-1 p-6 overflow-y-auto space-y-4">
                {messages.length > 0 ? (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.is_mine ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[75%] p-4 rounded-lg border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-sm font-medium ${
                          msg.is_mine ? "bg-[#FDFF00] text-black" : "bg-white text-black"
                        }`}
                      >
                        <p>{msg.content_text}</p>
                        <div className="flex items-center justify-end gap-1 mt-1 text-[10px] font-bold text-neutral-600">
                          <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          {msg.is_mine && <CheckCheck className="w-3.5 h-3.5 text-black" />}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-xs font-bold text-neutral-500">
                    Send a message to start the conversation! 🐾
                  </div>
                )}
              </div>

              {/* Form Input */}
              <form onSubmit={handleSendMessage} className="p-4 bg-white border-t-2 border-black flex items-center gap-3">
                <Button type="button" variant="outline" size="icon" className="shrink-0 border-2 border-black">
                  <Paperclip className="w-4 h-4" />
                </Button>

                <Input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type your message..."
                  className="flex-1 h-11 bg-white border-2 border-black font-medium text-sm focus:bg-white"
                />

                <Button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="bg-[#FF6B35] text-white font-bold uppercase h-11 px-5 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] gap-2"
                >
                  Send
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <h3 className="font-extrabold text-lg text-black uppercase mb-2">No Active Thread</h3>
              <p className="text-xs font-medium text-neutral-600">Select a thread from the list or match with a pet to start chatting.</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
