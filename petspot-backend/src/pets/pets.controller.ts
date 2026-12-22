import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, UsePipes } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { PetsService } from './pets.service';
import { CreatePetDto, CreatePetSchema, CreatePetDtoSwagger } from './dto/create-pet.dto';
import { UpdatePetDto, UpdatePetSchema, UpdatePetDtoSwagger } from './dto/update-pet.dto';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthUser } from '../common/types/auth.types';

@ApiTags('Pets')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('pets')
export class PetsController {
  constructor(private readonly petsService: PetsService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(CreatePetSchema))
  @ApiOperation({ summary: 'Create a pet' })
  @ApiBody({ type: CreatePetDtoSwagger })
  @ApiResponse({ status: 201, description: 'Pet created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() createPetDto: CreatePetDto
  ) {
    return this.petsService.create(user.id, createPetDto);
  }

  @Get()
  @ApiOperation({ summary: "List current user's pets" })
  @ApiResponse({ status: 200, description: 'List of pets' })
  findAll(@CurrentUser() user: AuthUser) {
    return this.petsService.findAllByOwner(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get pet by ID' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiResponse({ status: 200, description: 'Pet found' })
  @ApiResponse({ status: 404, description: 'Pet not found' })
  findOne(@Param('id') id: string) {
    return this.petsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update pet' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: UpdatePetDtoSwagger })
  @ApiResponse({ status: 200, description: 'Pet updated successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Pet not found' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdatePetSchema)) updatePetDto: UpdatePetDto
  ) {
    return this.petsService.update(user.id, id, updatePetDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete pet' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiResponse({ status: 200, description: 'Pet deleted successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Pet not found' })
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.petsService.remove(user.id, id);
  }

  @Post(':id/photos/upload-url')
  @ApiOperation({ summary: 'Get presigned URL for photo upload' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiResponse({ status: 201, description: 'Upload URL generated' })
  getPhotoUploadUrl(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.petsService.getPhotoUploadUrl(user.id, id);
  }

  @Post(':id/photos')
  @ApiOperation({ summary: 'Add photo to pet gallery' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ schema: { type: 'object', properties: { photoId: { type: 'string' } } } })
  @ApiResponse({ status: 201, description: 'Photo added' })
  addPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body('photoId') photoId: string
  ) {
    return this.petsService.addPhoto(user.id, id, photoId);
  }

  @Delete(':id/photos/:photoId')
  @ApiOperation({ summary: 'Remove photo from pet gallery' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'photoId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Photo removed' })
  removePhoto(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('photoId') photoId: string
  ) {
    return this.petsService.removePhoto(user.id, id, photoId);
  }
}
