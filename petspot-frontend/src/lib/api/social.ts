import { Post, Comment, CreatePostDto, CreateCommentDto, FeedQueryDto } from '@/types/social';

// Helper for canvas-based image resizing and compression
export async function compressImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 1200;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context is null'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Canvas toBlob returned null'));
            }
          },
          'image/webp',
          0.8
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

// Helper to check video duration (max 120 seconds / 2 minutes)
export async function validateVideoDuration(file: File): Promise<boolean> {
  if (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).__e2e_bypassVideoDuration) {
    return true;
  }
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src);
      resolve(video.duration <= 120);
    };
    video.onerror = () => {
      resolve(false);
    };
  });
}

// API functions
export const getFeed = async (query: FeedQueryDto): Promise<Post[]> => {
  const params = new URLSearchParams();
  if (query.cursor) params.append('cursor', query.cursor);
  if (query.limit) params.append('limit', String(query.limit));

  const res = await fetch(`/api/social/feed?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch feed');
  const json = await res.json();
  return json.data || json;
};

export const createPost = async (data: CreatePostDto): Promise<Post> => {
  const res = await fetch('/api/social/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create post');
  const json = await res.json();
  return json.data || json;
};

export const deletePost = async (postId: string): Promise<void> => {
  const res = await fetch(`/api/social/posts/${postId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete post');
};

export const likePost = async (postId: string): Promise<void> => {
  const res = await fetch(`/api/social/posts/${postId}/like`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to like post');
};

export const unlikePost = async (postId: string): Promise<void> => {
  const res = await fetch(`/api/social/posts/${postId}/like`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to unlike post');
};

export const getComments = async (postId: string): Promise<Comment[]> => {
  const res = await fetch(`/api/social/posts/${postId}/comments`);
  if (!res.ok) throw new Error('Failed to fetch comments');
  const json = await res.json();
  return json.data || json;
};

export const createComment = async (postId: string, data: CreateCommentDto): Promise<Comment> => {
  const res = await fetch(`/api/social/posts/${postId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to add comment');
  const json = await res.json();
  return json.data || json;
};

export const deleteComment = async (commentId: string): Promise<void> => {
  const res = await fetch(`/api/social/comments/${commentId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete comment');
};

export const getPostUploadUrl = async (mimeType: string): Promise<{ uploadUrl: string; cdnUrl: string; key: string }> => {
  const res = await fetch('/api/social/posts/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mime_type: mimeType }),
  });
  if (!res.ok) throw new Error('Failed to get upload URL');
  const json = await res.json();
  return json.data || json;
};

export const uploadMediaToS3 = async (uploadUrl: string, fileBlob: Blob | File, mimeType: string): Promise<void> => {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: fileBlob,
  });
  if (!res.ok) throw new Error('Failed to upload file to S3');
};

export const followUser = async (userId: string): Promise<void> => {
  const res = await fetch(`/api/social/follow/${userId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to follow user');
};

export const unfollowUser = async (userId: string): Promise<void> => {
  const res = await fetch(`/api/social/follow/${userId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to unfollow user');
};

export const blockUser = async (userId: string): Promise<void> => {
  const res = await fetch(`/api/social/block/${userId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to block user');
};

export const unblockUser = async (userId: string): Promise<void> => {
  const res = await fetch(`/api/social/block/${userId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to unblock user');
};
