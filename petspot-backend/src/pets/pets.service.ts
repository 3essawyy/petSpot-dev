import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pet } from './entities/pet.entity';
import { CreatePetDto } from './dto/create-pet.dto';
import { UpdatePetDto } from './dto/update-pet.dto';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class PetsService {
  private readonly s3: S3Client;

  constructor(
    @InjectRepository(Pet)
    private readonly petsRepo: Repository<Pet>,
    private readonly configService: ConfigService,
  ) {
    const awsEndpoint = this.configService.get<string>('AWS_ENDPOINT');
    const forcePathStyle = this.configService.get<boolean>('AWS_FORCE_PATH_STYLE');

    const isLocal = awsEndpoint?.includes('localhost') || awsEndpoint?.includes('127.0.0.1');

    this.s3 = new S3Client({
      region: this.configService.get<string>('AWS_REGION') || 'eu-central-1',
      credentials: {
        accessKeyId: isLocal ? 'minioadmin' : (this.configService.get<string>('AWS_ACCESS_KEY_ID') || 'minioadmin'),
        secretAccessKey: isLocal ? 'minioadmin' : (this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || 'minioadmin'),
      },
      ...(awsEndpoint && { endpoint: awsEndpoint }),
      ...(forcePathStyle && { forcePathStyle: true }),
    });
  }

  async create(ownerId: string, createPetDto: CreatePetDto): Promise<Pet> {
    const petData: Record<string, unknown> = {
      owner_id: ownerId,
      ...createPetDto,
    };

    if (createPetDto.location) {
      petData.location = () => `ST_SetSRID(ST_MakePoint(${createPetDto.location!.lng}, ${createPetDto.location!.lat}), 4326)`;
    }

    const pet = this.petsRepo.create(petData);
    return this.petsRepo.save(pet);
  }

  async findAllByOwner(ownerId: string): Promise<Pet[]> {
    return this.petsRepo.find({ where: { owner_id: ownerId } });
  }

  async findOne(id: string): Promise<Pet> {
    const pet = await this.petsRepo.findOne({ where: { id } });
    if (!pet) {
      throw new NotFoundException(`Pet with ID ${id} not found`);
    }
    return pet;
  }

  async update(ownerId: string, id: string, updatePetDto: UpdatePetDto): Promise<Pet> {
    const pet = await this.findOne(id);
    if (pet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only update your own pets');
    }

    const updateData: Record<string, unknown> = { ...updatePetDto };
    
    if (updatePetDto.location) {
      updateData.location = () => `ST_SetSRID(ST_MakePoint(${updatePetDto.location!.lng}, ${updatePetDto.location!.lat}), 4326)`;
    } else if (updatePetDto.location === null) {
      updateData.location = null;
    }

    await this.petsRepo.update(id, updateData);
    return this.findOne(id);
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const pet = await this.findOne(id);
    if (pet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only delete your own pets');
    }
    
    await this.petsRepo.delete(id);
  }

  async getPhotoUploadUrl(ownerId: string, id: string): Promise<{ uploadUrl: string, cdnUrl: string, photoId: string }> {
    const pet = await this.findOne(id);
    if (pet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only upload photos for your own pets');
    }
    
    if (pet.photos.length >= 10) {
      throw new BadRequestException('Maximum of 10 photos allowed per pet');
    }

    const photoId = uuidv4();
    const key = `pets/${id}/photos/${photoId}.webp`;
    const bucket = this.configService.get<string>('S3_BUCKET_NAME') || 'petspot-media';

    try {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: 'image/webp',
      });

      const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 300 }); // 5 min

      const cloudFrontDomain = this.configService.get<string>('CLOUDFRONT_DOMAIN') || '';
      const region = this.configService.get<string>('AWS_REGION') || 'eu-central-1';
      const awsEndpoint = this.configService.get<string>('AWS_ENDPOINT');

      let cdnUrl: string;
      if (cloudFrontDomain) {
        cdnUrl = `https://${cloudFrontDomain}/${key}`;
      } else if (awsEndpoint) {
        cdnUrl = `${awsEndpoint}/${bucket}/${key}`;
      } else {
        cdnUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
      }

      return { uploadUrl, cdnUrl, photoId };
    } catch (err) {
      throw new BadRequestException('Failed to generate pet photo upload URL');
    }
  }

  async addPhoto(ownerId: string, id: string, photoId: string): Promise<Pet> {
    const pet = await this.findOne(id);
    if (pet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only update your own pets');
    }
    
    if (!pet.photos.includes(photoId)) {
      pet.photos.push(photoId);
      await this.petsRepo.save(pet);
    }
    
    return pet;
  }

  async removePhoto(ownerId: string, id: string, photoId: string): Promise<Pet> {
    const pet = await this.findOne(id);
    if (pet.owner_id !== ownerId) {
      throw new ForbiddenException('You can only update your own pets');
    }
    
    pet.photos = pet.photos.filter(p => p !== photoId);
    await this.petsRepo.save(pet);
    
    return pet;
  }
}
