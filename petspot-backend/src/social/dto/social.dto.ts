import { z } from 'zod';

export const CreatePostSchema = z.object({
  caption: z.string().min(1).max(2200),
  media_urls: z.array(z.string().url()).max(10).optional(),
  location_city: z.string().max(100).optional(),
}).strict();
export type CreatePostDto = z.infer<typeof CreatePostSchema>;

export const CreateCommentSchema = z.object({
  content: z.string().min(1).max(500),
  parent_comment_id: z.string().uuid().optional(),
}).strict();
export type CreateCommentDto = z.infer<typeof CreateCommentSchema>;

export const CreateStorySchema = z.object({
  media_url: z.string().url(),
}).strict();
export type CreateStoryDto = z.infer<typeof CreateStorySchema>;

export const FeedQuerySchema = z.object({
  cursor: z.string().datetime().optional(), // ISO date string
  limit: z.coerce.number().min(1).max(50).default(20),
  page: z.coerce.number().min(1).optional(),
}).strict();
export type FeedQueryDto = z.infer<typeof FeedQuerySchema>;

export const MediaUploadSchema = z.object({
  mime_type: z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'video/x-matroska',
  ], {
    errorMap: () => ({ message: 'Unsupported media MIME type' }),
  }),
}).strict();
export type MediaUploadDto = z.infer<typeof MediaUploadSchema>;
