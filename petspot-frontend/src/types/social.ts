export interface SocialProfile {
  id: string;
  display_name: string;
  avatar_url?: string | null;
  location_city?: string | null;
  is_verified?: boolean;
}

export interface Post {
  id: string;
  author_id: string;
  author: SocialProfile;
  caption: string;
  media_urls: string[];
  location_city: string | null;
  is_hidden: boolean;
  is_liked?: boolean;
  like_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  author: SocialProfile;
  content: string;
  parent_comment_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePostDto {
  caption: string;
  media_urls?: string[];
  location_city?: string;
}

export interface CreateCommentDto {
  content: string;
  parent_comment_id?: string;
}

export interface FeedQueryDto {
  cursor?: string;
  limit?: number;
}
