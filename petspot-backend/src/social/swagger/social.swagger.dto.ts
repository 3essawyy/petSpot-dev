import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePostApiDto {
  @ApiProperty({ description: 'The caption of the post', example: 'Having a great time at the park!' })
  caption: string;

  @ApiPropertyOptional({ description: 'List of media URLs (images/videos)', example: ['https://cdn.petspot.app/foo.jpg'] })
  media_urls?: string[];

  @ApiPropertyOptional({ description: 'City location string', example: 'Cairo' })
  location_city?: string;
}

export class CreateCommentApiDto {
  @ApiProperty({ description: 'The comment text', example: 'So cute!' })
  content: string;

  @ApiPropertyOptional({ description: 'Optional ID of the parent comment if replying', example: 'uuid-string' })
  parent_comment_id?: string;
}

export class CreateStoryApiDto {
  @ApiProperty({ description: 'Media URL for the story', example: 'https://cdn.petspot.app/story.jpg' })
  media_url: string;
}

export class MediaUploadApiDto {
  @ApiProperty({ description: 'MIME type of the media file to upload', example: 'image/webp', enum: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'] })
  mime_type: string;
}
