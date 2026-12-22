"use client";

import React, { useState, useEffect } from "react";
import { Heart, MessageSquare, Share2, Send, Image as ImageIcon, Video, Sparkles, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Author {
  id: string;
  display_name: string;
  avatar_url?: string;
  location_city?: string;
}

interface Post {
  id: string;
  caption: string;
  media_urls?: string[];
  location_city?: string;
  like_count: number;
  comment_count: number;
  created_at: string;
  author?: Author;
  is_liked?: boolean;
}

interface CommentItem {
  id: string;
  content: string;
  author?: { display_name?: string };
}

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCaption, setNewCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileType, setFileType] = useState<"image" | "video" | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, CommentItem[]>>({});
  const [commentText, setCommentText] = useState("");
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/social/feed");
      const json = await res.json();
      const feedData = json?.data || json || [];
      if (Array.isArray(feedData)) {
        setPosts(feedData);
      }
    } catch (err) {
      console.error("Failed to fetch feed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchFeed();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith("video/")) {
      const videoEl = document.createElement("video");
      videoEl.preload = "metadata";
      videoEl.onerror = () => {
        setSelectedFile(file);
      };
      videoEl.onloadedmetadata = () => {
        window.URL.revokeObjectURL(videoEl.src);
        if (videoEl.duration > 120) {
          setFileError("Video duration exceeds 2 minutes limit.");
          setSelectedFile(null);
        } else {
          setSelectedFile(file);
        }
      };
      videoEl.src = URL.createObjectURL(file);
    } else {
      setSelectedFile(file);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaption.trim()) return;

    setIsSubmitting(true);
    try {
      const mediaUrls: string[] = [];

      if (selectedFile) {
        try {
          const uploadRes = await fetch("/api/social/upload-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mime_type: selectedFile.type || "image/jpeg",
              file_size_bytes: selectedFile.size || 1024,
            }),
          });

          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            const payloadData = uploadData.data || uploadData;
            const uploadUrl = payloadData.uploadUrl;
            const cdnUrl = payloadData.cdnUrl;

            if (uploadUrl) {
              await fetch(uploadUrl, {
                method: "PUT",
                headers: { "Content-Type": selectedFile.type || "image/jpeg" },
                body: selectedFile,
              });
              if (cdnUrl) {
                mediaUrls.push(cdnUrl);
              }
            }
          }
        } catch (uploadErr) {
          console.error("Media upload failed, proceeding with text post:", uploadErr);
        }
      }

      const payload = {
        caption: newCaption.trim(),
        location_city: "Cairo",
        media_urls: mediaUrls,
      };

      const res = await fetch("/api/social/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setNewCaption("");
        setSelectedFile(null);
        await fetchFeed();
      }
    } catch (err) {
      console.error("Failed to create post:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLike = async (postId: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              is_liked: !p.is_liked,
              like_count: p.is_liked ? p.like_count - 1 : p.like_count + 1,
            }
          : p
      )
    );
  };

  const handleToggleComments = async (postId: string) => {
    if (activeCommentPostId === postId) {
      setActiveCommentPostId(null);
    } else {
      setActiveCommentPostId(postId);
      fetchComments(postId);
    }
  };

  const fetchComments = async (postId: string) => {
    try {
      const res = await fetch(`/api/social/posts/${postId}/comments`);
      const json = await res.json();
      const list = json?.data || json || [];
      if (Array.isArray(list)) {
        setCommentsMap((prev) => ({ ...prev, [postId]: list }));
      }
    } catch (err) {
      console.error("Failed to fetch comments:", err);
    }
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    const content = commentText.trim();
    setCommentText("");

    try {
      const res = await fetch(`/api/social/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (res.ok) {
        await fetchComments(postId);
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, comment_count: p.comment_count + 1 } : p))
        );
      }
    } catch (err) {
      console.error("Failed to add comment:", err);
    }
  };

  const handleDeleteComment = async (commentId: string, postId: string) => {
    setCommentsMap((prev) => ({
      ...prev,
      [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
    }));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comment_count: Math.max(0, p.comment_count - 1) } : p))
    );
    try {
      await fetch(`/api/social/comments/${commentId}`, { method: "DELETE" });
    } catch (err) {
      console.error("Failed to delete comment:", err);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#FFF8F6] p-4 md:p-6 font-sans">
      <div className="max-w-[640px] mx-auto flex flex-col gap-6">
        
        {/* CREATE POST CARD */}
        <Card className="bg-white border-3 border-black p-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col gap-3">
          <form onSubmit={handleCreatePost} className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 border-2 border-black bg-[#FDFF00] overflow-hidden shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <img
                  src="https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=150&q=80"
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              </div>
              <Input
                value={newCaption}
                onChange={(e) => setNewCaption(e.target.value)}
                placeholder="What's your pet thinking today?"
                className="flex-1 h-11 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white"
              />
            </div>

            {fileError && (
              <p className="text-xs font-bold text-red-600 bg-red-50 p-2 border border-black">
                {fileError}
              </p>
            )}

            <div className="flex items-center justify-between pt-1 border-t-2 border-neutral-100">
              <div className="flex items-center gap-2">
                <label className="cursor-pointer p-2 border-2 border-black bg-[#00E5FF] hover:bg-[#00E5FF]/80 text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-bold text-xs flex items-center gap-1">
                  <ImageIcon className="w-4 h-4" /> Photo
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
                <label className="cursor-pointer p-2 border-2 border-black bg-[#FF007A] hover:bg-[#FF007A]/80 text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-bold text-xs flex items-center gap-1">
                  <Video className="w-4 h-4" /> Video (Max 2m)
                  <input type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
                </label>
                {selectedFile && (
                  <span className="text-xs font-bold text-neutral-600 truncate max-w-[120px]">
                    {selectedFile.name}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                disabled={!newCaption.trim() || isSubmitting}
                className="bg-[#FF6B35] text-white font-bold uppercase text-xs px-4 h-9 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] gap-1.5"
              >
                Post <Send className="w-3.5 h-3.5" />
              </Button>
            </div>
          </form>
        </Card>

        {/* FEED STREAM */}
        {loading ? (
          <Card className="bg-white border-3 border-black p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[#FF6B35]" />
          </Card>
        ) : posts.length > 0 ? (
          posts.map((post) => (
            <Card
              key={post.id}
              className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
            >
              {/* Post Header */}
              <div className="p-4 border-b-2 border-black bg-neutral-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 border-2 border-black rounded-md bg-[#00F5D4] overflow-hidden shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <img
                      src={
                        post.author?.avatar_url ||
                        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                      }
                      alt={post.author?.display_name || "Pet Parent"}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-black">
                      {post.author?.display_name || "Pet Parent"}
                    </h3>
                    <p className="text-[10px] font-bold text-neutral-500 uppercase">
                      {post.location_city || "Cairo"} • {new Date(post.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const authorId = post.author?.id || post.id;
                      setFollowingMap((prev) => ({ ...prev, [authorId]: !prev[authorId] }));
                    }}
                    className={`font-bold text-xs border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      followingMap[post.author?.id || post.id]
                        ? "bg-neutral-200 text-black"
                        : "bg-[#00E5FF] text-black"
                    }`}
                  >
                    {followingMap[post.author?.id || post.id] ? "Unfollow" : "Follow"}
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const authorId = post.author?.id || post.id;
                      setPosts((prev) => prev.filter((p) => (p.author?.id || p.id) !== authorId));
                    }}
                    className="font-bold text-xs border-2 border-black bg-red-100 hover:bg-red-200 text-red-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                  >
                    Block User
                  </Button>

                  <Badge variant="outline" className="font-bold text-[10px] border border-black bg-[#FDFF00]">
                    COMMUNITY
                  </Badge>
                </div>
              </div>

              {/* Caption */}
              <div className="p-4 font-medium text-sm text-black leading-relaxed">
                {post.caption}
              </div>

              {/* Media Container */}
              {post.media_urls && post.media_urls.length > 0 && (
                <div className="w-full border-y-2 border-black bg-neutral-900 max-h-[420px] overflow-hidden">
                  <img
                    src={post.media_urls[0]}
                    alt="Post Media"
                    className="w-full h-full object-cover max-h-[420px]"
                  />
                </div>
              )}

              {/* Action Bar */}
              <div className="p-3 bg-white flex items-center justify-between border-t-2 border-black">
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => handleLike(post.id)}
                    variant="outline"
                    size="sm"
                    className={`border-2 border-black font-bold text-xs gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      post.is_liked ? "bg-[#FF007A] text-white" : "bg-white text-black"
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${post.is_liked ? "fill-white" : ""}`} />
                    {post.like_count} Likes
                  </Button>

                  <Button
                    onClick={() => handleToggleComments(post.id)}
                    variant="outline"
                    size="sm"
                    className="border-2 border-black bg-white text-black font-bold text-xs gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {post.comment_count} Comments
                  </Button>
                </div>

                <Button variant="ghost" size="icon" className="border-2 border-black">
                  <Share2 className="w-4 h-4 text-black" />
                </Button>
              </div>

              {/* Inline Comments Drawer */}
              {activeCommentPostId === post.id && (
                <div className="p-4 border-t-2 border-black bg-neutral-50 flex flex-col gap-3">
                  <form onSubmit={(e) => handleAddComment(e, post.id)} className="flex items-center gap-2">
                    <Input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add a comment..."
                      className="flex-1 h-9 bg-white border-2 border-black text-xs font-medium focus:bg-white"
                    />
                    <Button type="submit" size="sm" className="bg-[#FF6B35] text-white font-bold text-xs border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      Send
                    </Button>
                  </form>

                  <div className="flex flex-col gap-2 mt-2">
                    {(commentsMap[post.id] || []).map((c) => (
                      <div key={c.id} className="group p-2 bg-white border-2 border-black rounded flex items-center justify-between shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-extrabold text-neutral-600">{c.author?.display_name || "User"}</span>
                          <span className="text-xs font-medium text-black">{c.content}</span>
                        </div>
                        <Button
                          title="Delete Comment"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDeleteComment(c.id, post.id);
                          }}
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-800 text-xs p-1 h-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))
        ) : (
          <Card className="bg-white border-3 border-black p-8 text-center shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
            <Sparkles className="w-12 h-12 mx-auto mb-3 text-[#FF6B35]" />
            <h3 className="font-extrabold text-lg text-black uppercase">No Posts Yet</h3>
            <p className="text-xs text-neutral-600">Be the first pet owner to post on PetSpot!</p>
          </Card>
        )}
      </div>
    </div>
  );
}
