import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from '../entities/comment.entity';
import { CreateCommentDto } from '../dto/social.dto';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentsRepo: Repository<Comment>,
  ) {}

  async createComment(userId: string, postId: string, dto: CreateCommentDto): Promise<Comment> {
    // Enforce 1-level depth
    if (dto.parent_comment_id) {
      const parent = await this.commentsRepo.findOne({ where: { id: dto.parent_comment_id } });
      if (!parent) {
        throw new HttpException('Parent comment not found', HttpStatus.NOT_FOUND);
      }
      if (parent.parent_comment_id) {
        throw new HttpException('Cannot reply to a reply. Maximum comment depth is 1.', HttpStatus.BAD_REQUEST);
      }
    }

    const comment = this.commentsRepo.create({
      post_id: postId,
      author_id: userId,
      content: dto.content,
      parent_comment_id: dto.parent_comment_id,
    });

    return this.commentsRepo.save(comment);
  }

  async deleteComment(userId: string, commentId: string): Promise<void> {
    const comment = await this.commentsRepo.findOne({ where: { id: commentId } });
    if (!comment) throw new HttpException('Comment not found', HttpStatus.NOT_FOUND);
    if (comment.author_id !== userId) throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);

    await this.commentsRepo.remove(comment);
  }

  async getComments(postId: string): Promise<Comment[]> {
    return this.commentsRepo.find({
      where: { post_id: postId },
      relations: { author: true },
      order: { created_at: 'ASC' },
    });
  }
}
