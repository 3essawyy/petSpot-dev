import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';

import { dataSourceOptions } from '../config/database';
import { Profile, UserRole, AccountType, AuthProvider } from '../auth/entities/profile.entity';
import { Breed, PetSpecies } from '../pets/entities/breed.entity';
import { Pet, PetGender, ActivityStatus, ProfileVisibility } from '../pets/entities/pet.entity';
import { Post } from '../social/entities/post.entity';
import { Comment } from '../social/entities/comment.entity';
import { Follow } from '../social/entities/follow.entity';
import { PostLike } from '../social/entities/post-like.entity';

dotenv.config();

// ─── MinIO / S3 Config ───────────────────────────────────────────────────────

const BUCKET = process.env.S3_BUCKET_NAME || 'petspot-media';
const ENDPOINT = process.env.AWS_ENDPOINT || 'http://localhost:9000';

const isLocal = ENDPOINT.includes('localhost') || ENDPOINT.includes('127.0.0.1');

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  endpoint: ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: isLocal ? 'minioadmin' : (process.env.AWS_ACCESS_KEY_ID || 'minioadmin'),
    secretAccessKey: isLocal ? 'minioadmin' : (process.env.AWS_SECRET_ACCESS_KEY || 'minioadmin'),
  },
});

async function ensureBucket(): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    console.log(`  [S3] Bucket "${BUCKET}" already exists.`);
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: BUCKET }));
    console.log(`  [S3] Created bucket "${BUCKET}".`);
  }

  // Ensure public read policy for media retrieval in dev
  const policy = {
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: '*',
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${BUCKET}/*`],
      },
    ],
  };

  try {
    await s3.send(new PutBucketPolicyCommand({ Bucket: BUCKET, Policy: JSON.stringify(policy) }));
    console.log(`  [S3] Applied Public Read policy to "${BUCKET}".`);
  } catch (err) {
    console.warn(`  [S3] Note: Failed to apply bucket policy: ${err}`);
  }
}

async function uploadImage(localPath: string, s3Key: string): Promise<string> {
  const buffer = fs.readFileSync(localPath);
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: s3Key,
      Body: buffer,
      ContentType: 'image/jpeg',
    }),
  );
  // Return the MinIO direct URL (acts as CloudFront proxy in dev)
  return `${ENDPOINT}/${BUCKET}/${s3Key}`;
}

// ─── Media Helpers ────────────────────────────────────────────────────────────

const MEDIA_DIR = path.join(__dirname, 'media');

function getMediaFiles(folder: 'dogs' | 'cats'): string[] {
  const dir = path.join(MEDIA_DIR, folder);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpg|jpeg|png)$/i.test(f))
    .map((f) => path.join(dir, f));
}

// Pick N evenly-spaced files from the list for variety across pets
function pickFiles(files: string[], count: number, offset = 0): string[] {
  if (files.length === 0) return [];
  const step = Math.max(1, Math.floor(files.length / count));
  const picked: string[] = [];
  for (let i = 0; i < count; i++) {
    picked.push(files[(offset + i * step) % files.length]);
  }
  return picked;
}

// ─── Date Helpers ─────────────────────────────────────────────────────────────

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  // Vary hour slightly per call so posts aren't exactly midnight
  d.setHours(Math.floor(Math.random() * 20) + 2);
  d.setMinutes(Math.floor(Math.random() * 60));
  return d;
}

// ─── DataSource ───────────────────────────────────────────────────────────────

const AppDataSource = new DataSource({
  ...dataSourceOptions,
  entities: [Profile, Breed, Pet, Post, Comment, Follow, PostLike],
});

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function run() {
  console.log('\n══════════════════════════════════════════');
  console.log('   PetSpot — Rich Database Seeder');
  console.log('══════════════════════════════════════════\n');

  // 1. Connect DB
  console.log('[1/8] Connecting to database...');
  await AppDataSource.initialize();
  console.log('  ✔ Connected.\n');

  const profilesRepo = AppDataSource.getRepository(Profile);
  const breedsRepo   = AppDataSource.getRepository(Breed);
  const petsRepo     = AppDataSource.getRepository(Pet);
  const postsRepo    = AppDataSource.getRepository(Post);
  const commentsRepo = AppDataSource.getRepository(Comment);
  const followsRepo  = AppDataSource.getRepository(Follow);
  const likesRepo    = AppDataSource.getRepository(PostLike);

  // 2. Ensure MinIO bucket
  console.log('[2/8] Ensuring MinIO bucket exists...');
  await ensureBucket();
  console.log('  ✔ Bucket ready.\n');

  // 3. Load media files
  const dogFiles = getMediaFiles('dogs');
  const catFiles = getMediaFiles('cats');
  console.log(`[3/8] Media loaded: ${dogFiles.length} dog images, ${catFiles.length} cat images.\n`);

  // ─── Seed Breeds ────────────────────────────────────────────────────────────

  console.log('[4/8] Seeding breeds...');
  const breedsToSeed = [
    { name: 'Golden Retriever',   species: PetSpecies.DOG, description: 'Friendly, intelligent, devoted.', average_size: 'Large',  average_lifespan: '10-12 years', common_traits: ['Friendly', 'Gentle', 'Intelligent'] },
    { name: 'German Shepherd',    species: PetSpecies.DOG, description: 'Strong, athletic, and intelligent.', average_size: 'Large', average_lifespan: '7-10 years',  common_traits: ['Confident', 'Smart', 'Courageous'] },
    { name: 'French Bulldog',     species: PetSpecies.DOG, description: 'Playful, smart, adaptable.',      average_size: 'Small',  average_lifespan: '10-12 years', common_traits: ['Affectionate', 'Easygoing', 'Quiet'] },
    { name: 'Labrador Retriever', species: PetSpecies.DOG, description: 'Gentle, friendly, outgoing.',     average_size: 'Large',  average_lifespan: '10-12 years', common_traits: ['Active', 'Outgoing', 'Friendly'] },
    { name: 'Siberian Husky',     species: PetSpecies.DOG, description: 'Outgoing, mischievous, loyal.',   average_size: 'Medium', average_lifespan: '12-14 years', common_traits: ['Independent', 'Stubborn', 'Playful'] },
    { name: 'Siamese',            species: PetSpecies.CAT, description: 'Vocal, affectionate, active.',    average_size: 'Medium', average_lifespan: '15-20 years', common_traits: ['Vocal', 'Social', 'Affectionate'] },
    { name: 'Persian',            species: PetSpecies.CAT, description: 'Quiet, gentle, sweet-tempered.',  average_size: 'Medium', average_lifespan: '10-15 years', common_traits: ['Quiet', 'Docile', 'Sweet'] },
    { name: 'Maine Coon',         species: PetSpecies.CAT, description: 'Large, gentle giants, playful.',  average_size: 'Large',  average_lifespan: '12-15 years', common_traits: ['Friendly', 'Gentle', 'Playful'] },
    { name: 'Bengal',             species: PetSpecies.CAT, description: 'Active, curious, and energetic.', average_size: 'Medium', average_lifespan: '12-16 years', common_traits: ['Energetic', 'Curious', 'Bold'] },
    { name: 'Sphynx',             species: PetSpecies.CAT, description: 'Hairless, friendly.',             average_size: 'Medium', average_lifespan: '8-14 years',  common_traits: ['Active', 'Inquisitive', 'Friendly'] },
    { name: 'Cockatiel',          species: PetSpecies.BIRD, description: 'Friendly, intelligent, active.', average_size: 'Small',  average_lifespan: '10-15 years', common_traits: ['Playful', 'Vocal'] },
    { name: 'Budgerigar',         species: PetSpecies.BIRD, description: 'Social, playful, quiet.',        average_size: 'Small',  average_lifespan: '5-8 years',   common_traits: ['Friendly', 'Social'] },
    { name: 'Goldfish',           species: PetSpecies.FISH, description: 'Popular freshwater fish.',       average_size: 'Small',  average_lifespan: '5-10 years',  common_traits: ['Hardy', 'Social'] },
    { name: 'Betta',              species: PetSpecies.FISH, description: 'Known for vibrant colors.',       average_size: 'Small',  average_lifespan: '2-3 years',   common_traits: ['Solitary', 'Aggressive'] },
  ];

  const breedMap = new Map<string, Breed>();
  for (const b of breedsToSeed) {
    let breed = await breedsRepo.findOneBy({ name: b.name, species: b.species });
    if (!breed) {
      breed = await breedsRepo.save(breedsRepo.create(b));
      console.log(`  + Breed: ${b.name} (${b.species})`);
    }
    breedMap.set(`${b.species}_${b.name}`, breed);
  }
  console.log('  ✔ Breeds done.\n');

  // ─── Seed Profiles ───────────────────────────────────────────────────────────

  console.log('[5/8] Seeding user profiles...');
  const passwordHash = await bcrypt.hash('Password123!', 12);

  const profilesData = [
    {
      email: 'test@petspot.app',
      display_name: 'Test Owner',
      bio: 'Proud dog parent living in New Cairo. Obsessed with my Golden.',
      location_city: 'New Cairo',
      followers_count: 24,
      following_count: 18,
      pet_count: 2,
    },
    {
      email: 'layla@petspot.app',
      display_name: 'Layla Hassan',
      bio: 'Cat mom x3 🐱 | Interior designer | Cairo. My cats run my life and I love it.',
      location_city: 'Zamalek',
      followers_count: 142,
      following_count: 87,
      pet_count: 3,
    },
    {
      email: 'omar@petspot.app',
      display_name: 'Omar Farouk',
      bio: 'German Shepherd dad 🐕 | Vet student at Cairo Uni | Passionate about animal welfare.',
      location_city: 'Heliopolis',
      followers_count: 89,
      following_count: 61,
      pet_count: 1,
    },
    {
      email: 'nour@petspot.app',
      display_name: 'Nour El-Din',
      bio: '2 dogs, 1 cat, and a husband who\'s outnumbered 😂 | Maadi, Cairo.',
      location_city: 'Maadi',
      followers_count: 210,
      following_count: 175,
      pet_count: 3,
    },
    {
      email: 'sara@petspot.app',
      display_name: 'Sara Mahmoud',
      bio: 'Rescue advocate 🐾 | Adopted 4, fostered 12 | 6th of October City.',
      location_city: '6th of October',
      followers_count: 388,
      following_count: 212,
      pet_count: 4,
    },
  ];

  const profileMap = new Map<string, Profile>();
  for (const p of profilesData) {
    let profile = await profilesRepo.findOneBy({ email: p.email });
    if (!profile) {
      profile = await profilesRepo.save(
        profilesRepo.create({
          ...p,
          password_hash: passwordHash,
          account_type: AccountType.PET_OWNER,
          auth_provider: AuthProvider.EMAIL,
          roles: [UserRole.OWNER],
          is_verified: true,
          is_active: true,
        }),
      );
      console.log(`  + Profile: ${p.display_name} <${p.email}>`);
    } else {
      // Update counts to make it look lived-in
      await profilesRepo.update(profile.id, {
        followers_count: p.followers_count,
        following_count: p.following_count,
        pet_count: p.pet_count,
        bio: p.bio,
        location_city: p.location_city,
      });
      profile = (await profilesRepo.findOneBy({ id: profile.id }))!;
    }
    profileMap.set(p.email, profile);
  }

  const testOwner = profileMap.get('test@petspot.app')!;
  const layla     = profileMap.get('layla@petspot.app')!;
  const omar      = profileMap.get('omar@petspot.app')!;
  const nour      = profileMap.get('nour@petspot.app')!;
  const sara      = profileMap.get('sara@petspot.app')!;
  console.log('  ✔ Profiles done.\n');

  // ─── Seed Pets ───────────────────────────────────────────────────────────────

  console.log('[6/8] Seeding pets (uploading photos to MinIO)...');

  const goldenBreed  = breedMap.get('dog_Golden Retriever')!;
  const shepherdBreed = breedMap.get('dog_German Shepherd')!;
  const frenchBreed  = breedMap.get('dog_French Bulldog')!;
  const labradorBreed = breedMap.get('dog_Labrador Retriever')!;
  const huskyBreed   = breedMap.get('dog_Siberian Husky')!;
  const siameseBreed = breedMap.get('cat_Siamese')!;
  const persianBreed = breedMap.get('cat_Persian')!;
  const maineCoonBreed = breedMap.get('cat_Maine Coon')!;
  const bengalBreed  = breedMap.get('cat_Bengal')!;

  interface PetSeedData {
    email: string;
    name: string;
    species: PetSpecies;
    breed_ids: string[];
    age: number;
    gender: PetGender;
    weight: number;
    neutered: boolean;
    bio: string;
    personality_tags: string[];
    activity_status: ActivityStatus;
    visibility: ProfileVisibility;
    mediaFolder: 'dogs' | 'cats';
    photoCount: number;
    photoOffset: number;
  }

  const petsToSeed: PetSeedData[] = [
    // testOwner's pets
    {
      email: 'test@petspot.app', name: 'Biscuit', species: PetSpecies.DOG,
      breed_ids: [goldenBreed.id], age: 2, gender: PetGender.MALE, weight: 28.5, neutered: true,
      bio: 'Biscuit is the definition of sunshine in dog form. Loves fetch, water, and anyone who has treats.',
      personality_tags: ['Friendly', 'Playful', 'Energetic', 'Loyal'],
      activity_status: ActivityStatus.LOOKING_FOR_PLAYMATES, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'dogs', photoCount: 3, photoOffset: 0,
    },
    {
      email: 'test@petspot.app', name: 'Cleo', species: PetSpecies.CAT,
      breed_ids: [siameseBreed.id], age: 3, gender: PetGender.FEMALE, weight: 4.2, neutered: true,
      bio: 'Cleo rules the apartment with an iron paw. Very vocal, extremely opinionated about feeding times.',
      personality_tags: ['Vocal', 'Independent', 'Affectionate', 'Curious'],
      activity_status: ActivityStatus.ACTIVE, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'cats', photoCount: 2, photoOffset: 0,
    },
    // layla's pets
    {
      email: 'layla@petspot.app', name: 'Sultan', species: PetSpecies.CAT,
      breed_ids: [persianBreed.id], age: 4, gender: PetGender.MALE, weight: 5.8, neutered: true,
      bio: 'Sultan is a Persian royalty who insists on 12 hours of sleep minimum. Named perfectly.',
      personality_tags: ['Calm', 'Gentle', 'Quiet', 'Cuddly'],
      activity_status: ActivityStatus.ACTIVE, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'cats', photoCount: 3, photoOffset: 20,
    },
    {
      email: 'layla@petspot.app', name: 'Zara', species: PetSpecies.CAT,
      breed_ids: [maineCoonBreed.id], age: 1.5, gender: PetGender.FEMALE, weight: 5.1, neutered: true,
      bio: 'Zara is the chaos agent. If something falls off the shelf, she did it on purpose.',
      personality_tags: ['Playful', 'Mischievous', 'Energetic', 'Adventurous'],
      activity_status: ActivityStatus.ACTIVE, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'cats', photoCount: 2, photoOffset: 40,
    },
    {
      email: 'layla@petspot.app', name: 'Pasha', species: PetSpecies.CAT,
      breed_ids: [bengalBreed.id], age: 2.5, gender: PetGender.MALE, weight: 4.9, neutered: false,
      bio: 'Pasha has the spirit of a leopard in a 5kg body. Loves climbing everything.',
      personality_tags: ['Bold', 'Energetic', 'Curious', 'Athletic'],
      activity_status: ActivityStatus.AVAILABLE_FOR_BREEDING, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'cats', photoCount: 2, photoOffset: 60,
    },
    // omar's pet
    {
      email: 'omar@petspot.app', name: 'Rex', species: PetSpecies.DOG,
      breed_ids: [shepherdBreed.id], age: 3, gender: PetGender.MALE, weight: 35.0, neutered: false,
      bio: 'Rex is in training to become a therapy dog. Smart, disciplined, and incredibly loving.',
      personality_tags: ['Intelligent', 'Loyal', 'Protective', 'Trainable'],
      activity_status: ActivityStatus.LOOKING_FOR_PLAYMATES, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'dogs', photoCount: 3, photoOffset: 30,
    },
    // nour's pets
    {
      email: 'nour@petspot.app', name: 'Churros', species: PetSpecies.DOG,
      breed_ids: [frenchBreed.id], age: 1.5, gender: PetGender.MALE, weight: 10.2, neutered: true,
      bio: 'Churros is a French Bulldog who snores louder than my husband and is cuter than him too.',
      personality_tags: ['Playful', 'Stubborn', 'Funny', 'Affectionate'],
      activity_status: ActivityStatus.LOOKING_FOR_PLAYMATES, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'dogs', photoCount: 2, photoOffset: 60,
    },
    {
      email: 'nour@petspot.app', name: 'Bella', species: PetSpecies.DOG,
      breed_ids: [labradorBreed.id], age: 5, gender: PetGender.FEMALE, weight: 26.0, neutered: true,
      bio: 'Bella is the family\'s gentle giant. She raised our first baby and now helps raise the second.',
      personality_tags: ['Gentle', 'Patient', 'Loyal', 'Sweet'],
      activity_status: ActivityStatus.ACTIVE, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'dogs', photoCount: 2, photoOffset: 80,
    },
    {
      email: 'nour@petspot.app', name: 'Mishmish', species: PetSpecies.CAT,
      breed_ids: [siameseBreed.id], age: 2, gender: PetGender.FEMALE, weight: 3.8, neutered: true,
      bio: 'Mishmish means apricot in Arabic and she\'s just as sweet. She and the dogs are inseparable.',
      personality_tags: ['Social', 'Gentle', 'Calm', 'Cuddly'],
      activity_status: ActivityStatus.ACTIVE, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'cats', photoCount: 2, photoOffset: 80,
    },
    // sara's pets
    {
      email: 'sara@petspot.app', name: 'Horus', species: PetSpecies.DOG,
      breed_ids: [huskyBreed.id], age: 2, gender: PetGender.MALE, weight: 23.0, neutered: true,
      bio: 'Rescued Horus from the street 2 years ago. He was skin and bones. Look at him now! 🐺',
      personality_tags: ['Independent', 'Vocal', 'Adventurous', 'Playful'],
      activity_status: ActivityStatus.LOOKING_FOR_PLAYMATES, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'dogs', photoCount: 3, photoOffset: 100,
    },
    {
      email: 'sara@petspot.app', name: 'Nefertiti', species: PetSpecies.CAT,
      breed_ids: [bengalBreed.id], age: 3, gender: PetGender.FEMALE, weight: 4.3, neutered: true,
      bio: 'Nefertiti was found in a box outside our building. Now she owns the place.',
      personality_tags: ['Confident', 'Curious', 'Athletic', 'Playful'],
      activity_status: ActivityStatus.ACTIVE, visibility: ProfileVisibility.PUBLIC,
      mediaFolder: 'cats', photoCount: 2, photoOffset: 100,
    },
  ];

  const petMap = new Map<string, Pet>();

  for (const petData of petsToSeed) {
    const owner = profileMap.get(petData.email)!;
    let pet = await petsRepo.findOneBy({ owner_id: owner.id, name: petData.name });

    if (!pet) {
      // Upload photos to MinIO
      const mediaFiles = petData.mediaFolder === 'dogs' ? dogFiles : catFiles;
      const chosenFiles = pickFiles(mediaFiles, petData.photoCount, petData.photoOffset);
      const photoUrls: string[] = [];

      // Save pet first to get its ID
      pet = await petsRepo.save(
        petsRepo.create({
          owner_id: owner.id,
          name: petData.name,
          species: petData.species,
          breed_ids: petData.breed_ids,
          age: petData.age,
          gender: petData.gender,
          weight: petData.weight,
          neutered: petData.neutered,
          bio: petData.bio,
          personality_tags: petData.personality_tags,
          activity_status: petData.activity_status,
          visibility: petData.visibility,
          photos: [],
        }),
      );

      for (const filePath of chosenFiles) {
        const imgUuid = uuidv4();
        const ext = path.extname(filePath).toLowerCase();
        const s3Key = `pets/${pet.id}/photos/${imgUuid}${ext}`;
        try {
          const url = await uploadImage(filePath, s3Key);
          photoUrls.push(url);
        } catch (err) {
          console.warn(`    [S3] Upload failed for ${filePath}: ${err}`);
        }
      }

      await petsRepo.update(pet.id, { photos: photoUrls });
      pet.photos = photoUrls;

      console.log(`  + Pet: ${petData.name} (${petData.species}) — ${photoUrls.length} photos uploaded`);
    }
    petMap.set(petData.name, pet);
  }
  console.log('  ✔ Pets done.\n');

  // ─── Seed Follows ────────────────────────────────────────────────────────────

  console.log('[7/8] Seeding social graph (follows, posts, likes, comments)...');

  const followPairs: [Profile, Profile][] = [
    [testOwner, layla], [testOwner, omar], [testOwner, sara],
    [layla, testOwner], [layla, omar], [layla, nour], [layla, sara],
    [omar, testOwner], [omar, layla], [omar, nour], [omar, sara],
    [nour, testOwner], [nour, layla], [nour, sara],
    [sara, testOwner], [sara, layla], [sara, omar], [sara, nour],
  ];

  for (const [follower, following] of followPairs) {
    const exists = await followsRepo.findOneBy({ follower_id: follower.id, following_id: following.id });
    if (!exists) {
      await followsRepo.save(followsRepo.create({ follower_id: follower.id, following_id: following.id }));
    }
  }
  console.log(`  ✔ ${followPairs.length} follow relationships seeded.`);

  // ─── Seed Posts ──────────────────────────────────────────────────────────────

  interface PostSeedData {
    email: string;
    caption: string;
    location_city: string;
    daysBack: number;
    likers: string[]; // emails of users who liked this post
    mediaFolder?: 'dogs' | 'cats';
    photoCount?: number;
    photoOffset?: number;
  }

  const postsData: PostSeedData[] = [
    {
      email: 'sara@petspot.app', daysBack: 89,
      caption: 'Day 1 with Horus 🐺 Found him shivering near Maadi Ring Road. Couldn\'t leave him. Now he\'s home. This is what rescue looks like. #AdoptDontShop #Cairo #RescueDog',
      location_city: 'Maadi',
      likers: ['test@petspot.app', 'layla@petspot.app', 'omar@petspot.app', 'nour@petspot.app'],
      mediaFolder: 'dogs', photoCount: 2, photoOffset: 150,
    },
    {
      email: 'layla@petspot.app', daysBack: 82,
      caption: 'Sultan discovered the sunbeam spot on the living room floor and has claimed it as his throne. Rent is officially raised. 🌞👑 #PersianCat #Cairo #CatTax',
      location_city: 'Zamalek',
      likers: ['test@petspot.app', 'omar@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'cats', photoCount: 1, photoOffset: 30,
    },
    {
      email: 'omar@petspot.app', daysBack: 75,
      caption: 'Rex nailed his "stay" command for 60 seconds today without breaking! 🎉 We\'ve been working on this for 3 weeks. Vet school + dog training = zero sleep but zero regrets. #GermanShepherd #DogTraining',
      location_city: 'Heliopolis',
      likers: ['test@petspot.app', 'layla@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'dogs', photoCount: 2, photoOffset: 40,
    },
    {
      email: 'nour@petspot.app', daysBack: 68,
      caption: 'Churros met Bella for the first time after we adopted him. The size difference is sending me 😭 Bella is being SO patient with him. She\'s an angel. #FrenchBulldog #Labrador #DogFamily',
      location_city: 'Maadi',
      likers: ['test@petspot.app', 'layla@petspot.app', 'omar@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'dogs', photoCount: 2, photoOffset: 70,
    },
    {
      email: 'test@petspot.app', daysBack: 60,
      caption: 'Biscuit\'s first beach day at Ain Sokhna! Absolutely FERAL energy for 4 hours straight then crashed and slept for 12. Same energy as me on a vacation honestly 🐾🌊 #GoldenRetriever #AinSokhna',
      location_city: 'Ain Sokhna',
      likers: ['layla@petspot.app', 'omar@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'dogs', photoCount: 3, photoOffset: 10,
    },
    {
      email: 'sara@petspot.app', daysBack: 55,
      caption: 'PSA: Stop abandoning your pets in the streets when you travel for Eid. Call a pet hotel, call a friend, call ME. I will take your cat. 😤 This is Nefertiti who was "left" by her family. She\'s mine now. Their loss. #RescueCat #Cairo',
      location_city: '6th of October',
      likers: ['test@petspot.app', 'layla@petspot.app', 'omar@petspot.app', 'nour@petspot.app'],
      mediaFolder: 'cats', photoCount: 2, photoOffset: 110,
    },
    {
      email: 'layla@petspot.app', daysBack: 48,
      caption: 'Zara has discovered she can open the fridge. I\'m not sure if this is impressive or a disaster. Probably both. Send help. Or more child locks. 🤦‍♀️🐱 #MaineCoon #CatsOfInstagram',
      location_city: 'Zamalek',
      likers: ['test@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'cats', photoCount: 1, photoOffset: 50,
    },
    {
      email: 'omar@petspot.app', daysBack: 41,
      caption: 'Hosting a FREE vaccination drive this Saturday at Heliopolis Community Center. Bring your dogs and cats. I\'ll be there with my classmates from Cairo Uni Vet. Spread the word 🐾💉 #VetStudent #CairoVets #PetHealth',
      location_city: 'Heliopolis',
      likers: ['test@petspot.app', 'layla@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: undefined,
    },
    {
      email: 'nour@petspot.app', daysBack: 35,
      caption: 'Mishmish and Bella have the most unlikely friendship. The cat keeps washing the dog\'s face and Bella just sits there letting it happen. My house is a telenovela. 😭❤️ #CatAndDog #Maadi',
      location_city: 'Maadi',
      likers: ['test@petspot.app', 'layla@petspot.app', 'omar@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'cats', photoCount: 2, photoOffset: 90,
    },
    {
      email: 'test@petspot.app', daysBack: 28,
      caption: 'Cleo and Biscuit have officially declared a truce after 6 months of cold war. Evidence: they were spotted sleeping 30cm apart. This is unprecedented diplomacy. 🐱🐕 #CairoLife #PetSpot',
      location_city: 'New Cairo',
      likers: ['layla@petspot.app', 'omar@petspot.app', 'nour@petspot.app'],
      mediaFolder: 'cats', photoCount: 1, photoOffset: 10,
    },
    {
      email: 'sara@petspot.app', daysBack: 21,
      caption: 'Update on Horus: 2 years post-rescue. He went from 12kg to 23kg of pure love. He now visits a children\'s hospital on Fridays as a therapy dog candidate. Life is good 🐺❤️ #HugskyUpdate #TherapyDog',
      location_city: '6th of October',
      likers: ['test@petspot.app', 'layla@petspot.app', 'omar@petspot.app', 'nour@petspot.app'],
      mediaFolder: 'dogs', photoCount: 3, photoOffset: 120,
    },
    {
      email: 'layla@petspot.app', daysBack: 14,
      caption: 'Pasha has started doing zoomies at 3am. Every. Single. Night. The vet says "he\'s just full of energy." I have no energy. We are not the same. #BengalCat #SendHelp #Zamalek',
      location_city: 'Zamalek',
      likers: ['test@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'cats', photoCount: 2, photoOffset: 70,
    },
    {
      email: 'omar@petspot.app', daysBack: 7,
      caption: 'Rex passed his Level 2 obedience test today! 🎓 He\'s the top student in his class and honestly more disciplined than I am. So proud. Graduation photo incoming. #GermanShepherd #DogTraining #CairoVets',
      location_city: 'Heliopolis',
      likers: ['test@petspot.app', 'layla@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'dogs', photoCount: 2, photoOffset: 55,
    },
    {
      email: 'nour@petspot.app', daysBack: 3,
      caption: 'Churros has a new party trick: he falls asleep mid-bark. Doesn\'t matter how excited he is. Just... flops. Our vet says he\'s fine, just "very relaxed". Cairo\'s most unbothered dog. 😂 #FrenchBulldog',
      location_city: 'Maadi',
      likers: ['test@petspot.app', 'layla@petspot.app', 'omar@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'dogs', photoCount: 1, photoOffset: 90,
    },
    {
      email: 'test@petspot.app', daysBack: 1,
      caption: 'Good morning from Biscuit who decided 5am is an acceptable time to be full of joy. I disagree. He doesn\'t care about my opinions. ☀️🐕 #GoldenRetriever #NewCairo',
      location_city: 'New Cairo',
      likers: ['layla@petspot.app', 'nour@petspot.app', 'sara@petspot.app'],
      mediaFolder: 'dogs', photoCount: 1, photoOffset: 20,
    },
  ];

  const postMap = new Map<string, Post>();

  for (const pd of postsData) {
    const author = profileMap.get(pd.email)!;
    const existing = await postsRepo.findOneBy({ author_id: author.id, caption: pd.caption });
    if (existing) {
      postMap.set(pd.caption.substring(0, 40), existing);
      continue;
    }

    // Upload post media
    const mediaUrls: string[] = [];
    if (pd.mediaFolder && pd.photoCount) {
      const mediaFiles = pd.mediaFolder === 'dogs' ? dogFiles : catFiles;
      const chosen = pickFiles(mediaFiles, pd.photoCount, pd.photoOffset ?? 0);
      for (const filePath of chosen) {
        const imgUuid = uuidv4();
        const ext = path.extname(filePath).toLowerCase();
        const s3Key = `posts/${imgUuid}${ext}`;
        try {
          const url = await uploadImage(filePath, s3Key);
          mediaUrls.push(url);
        } catch (err) {
          console.warn(`    [S3] Post upload failed: ${err}`);
        }
      }
    }

    // Build post with backdated timestamp
    const createdAt = daysAgo(pd.daysBack);
    const post = postsRepo.create({
      author_id: author.id,
      caption: pd.caption,
      media_urls: mediaUrls,
      location_city: pd.location_city,
      like_count: 0,
      comment_count: 0,
    });

    const saved = await postsRepo.save(post);
    // Backdate using raw query since TypeORM won't override @CreateDateColumn
    await AppDataSource.query(
      `UPDATE posts SET created_at = $1, updated_at = $1 WHERE id = $2`,
      [createdAt, saved.id],
    );
    saved.created_at = createdAt;

    postMap.set(pd.caption.substring(0, 40), saved);
    console.log(`  + Post by ${profileMap.get(pd.email)!.display_name}: "${pd.caption.substring(0, 50)}..."`);

    // Seed likes on this post
    let likeCount = 0;
    for (const likerEmail of pd.likers) {
      const liker = profileMap.get(likerEmail);
      if (!liker) continue;
      const existsLike = await likesRepo.findOneBy({ post_id: saved.id, user_id: liker.id });
      if (!existsLike) {
        await likesRepo.save(likesRepo.create({ post_id: saved.id, user_id: liker.id }));
        likeCount++;
      }
    }
    if (likeCount > 0) {
      await postsRepo.update(saved.id, { like_count: pd.likers.length });
    }
  }
  console.log('  ✔ Posts done.\n');

  // ─── Seed Comments ───────────────────────────────────────────────────────────

  // Pick a few posts to comment on richly
  const allPosts = await postsRepo.find({ order: { created_at: 'ASC' } });

  interface CommentSeedData {
    postIndex: number;
    authorEmail: string;
    content: string;
    replies?: { authorEmail: string; content: string }[];
  }

  const commentsData: CommentSeedData[] = [
    {
      postIndex: 0, authorEmail: 'layla@petspot.app',
      content: 'Horus is gorgeous 😭 The glow up is unreal. You\'re an angel Sara.',
      replies: [
        { authorEmail: 'sara@petspot.app', content: 'He did all the work honestly, I just fed him 😂 He\'s the strongest boy.' },
        { authorEmail: 'omar@petspot.app', content: 'As a vet student this literally made my day. Amazing transformation.' },
      ],
    },
    {
      postIndex: 0, authorEmail: 'nour@petspot.app',
      content: 'Crying at work. Don\'t tell my manager. 🥺',
      replies: [
        { authorEmail: 'sara@petspot.app', content: 'Tell your manager Horus says it\'s okay 🐺' },
      ],
    },
    {
      postIndex: 1, authorEmail: 'nour@petspot.app',
      content: 'The AUDACITY of claiming a patch of sunlight. Ultimate cat behavior.',
      replies: [
        { authorEmail: 'layla@petspot.app', content: 'He charged me 20 EGP to look at him this morning. Inflation hit everywhere.' },
        { authorEmail: 'test@petspot.app', content: 'My cat Cleo has a similar rental scheme. They\'re running a cartel.' },
      ],
    },
    {
      postIndex: 2, authorEmail: 'sara@petspot.app',
      content: 'Rex is literally goals. 60 seconds is HARD. Champion dog.',
      replies: [
        { authorEmail: 'omar@petspot.app', content: 'Thank you! He\'s been such a hard worker. Going for 90 seconds next week!' },
      ],
    },
    {
      postIndex: 4, authorEmail: 'layla@petspot.app',
      content: 'Biscuit\'s face in that water photo is pure euphoria 😂 Goals.',
      replies: [
        { authorEmail: 'test@petspot.app', content: 'He literally screamed when he saw the sea for the first time. I\'m not ready for a second trip.' },
        { authorEmail: 'nour@petspot.app', content: 'Bella did the same exact thing at her first beach trip 😂 Must be a retriever thing.' },
        { authorEmail: 'omar@petspot.app', content: 'The chaos of a beach + retriever is a special experience.' },
      ],
    },
    {
      postIndex: 6, authorEmail: 'test@petspot.app',
      content: 'Send child locks. I mean it. My friend\'s cat does this too. It\'s a Maine Coon conspiracy.',
      replies: [
        { authorEmail: 'layla@petspot.app', content: 'I bought 6 locks. She figured out 4 of them in a week. The other 2 are currently under siege.' },
      ],
    },
    {
      postIndex: 7, authorEmail: 'test@petspot.app',
      content: 'Thank you Omar! Sharing this to the New Cairo pet owners group immediately. 🙌',
      replies: [
        { authorEmail: 'omar@petspot.app', content: 'Please do! The more we can reach the better. We have enough doses for 50 pets.' },
        { authorEmail: 'sara@petspot.app', content: 'Sending all my foster network too. This is so needed.' },
      ],
    },
    {
      postIndex: 8, authorEmail: 'layla@petspot.app',
      content: 'Mishmish washing Bella\'s face is the most wholesome thing on this app. That\'s it. App complete.',
      replies: [
        { authorEmail: 'nour@petspot.app', content: 'She does it every morning after his walk. She WAITS for him at the door. My heart 💔' },
        { authorEmail: 'test@petspot.app', content: 'I need this crossover content every day. Please never stop posting.' },
      ],
    },
    {
      postIndex: 10, authorEmail: 'layla@petspot.app',
      content: 'Two years of Horus updates is the best content arc on here. The comeback story of the decade 🐺❤️',
      replies: [
        { authorEmail: 'sara@petspot.app', content: 'He writes it himself I just hold the camera 😂 All his work.' },
      ],
    },
    {
      postIndex: 12, authorEmail: 'layla@petspot.app',
      content: 'Rex is graduating before me and I\'ve been in college 3 years 😭 Congratulations to him.',
      replies: [
        { authorEmail: 'omar@petspot.app', content: 'He\'s on the dean\'s list 😂 I am not.' },
        { authorEmail: 'nour@petspot.app', content: 'Best student in the class. Frame that certificate.' },
      ],
    },
  ];

  let totalComments = 0;
  for (const cd of commentsData) {
    const post = allPosts[cd.postIndex];
    if (!post) continue;

    const author = profileMap.get(cd.authorEmail);
    if (!author) continue;

    const existingComment = await commentsRepo.findOneBy({
      post_id: post.id,
      author_id: author.id,
      content: cd.content,
    });

    let rootComment: Comment;
    if (!existingComment) {
      rootComment = await commentsRepo.save(
        commentsRepo.create({ post_id: post.id, author_id: author.id, content: cd.content }),
      );
      totalComments++;
    } else {
      rootComment = existingComment;
    }

    // Seed replies
    if (cd.replies) {
      for (const reply of cd.replies) {
        const replyAuthor = profileMap.get(reply.authorEmail);
        if (!replyAuthor) continue;
        const existsReply = await commentsRepo.findOneBy({
          post_id: post.id,
          author_id: replyAuthor.id,
          content: reply.content,
          parent_comment_id: rootComment.id,
        });
        if (!existsReply) {
          await commentsRepo.save(
            commentsRepo.create({
              post_id: post.id,
              author_id: replyAuthor.id,
              content: reply.content,
              parent_comment_id: rootComment.id,
            }),
          );
          totalComments++;
        }
      }
    }
  }

  // Update comment_count on all posts
  for (const post of allPosts) {
    const count = await commentsRepo.count({ where: { post_id: post.id } });
    await postsRepo.update(post.id, { comment_count: count });
  }

  console.log(`  ✔ ${totalComments} comments + replies seeded.\n`);

  // ─── Done ────────────────────────────────────────────────────────────────────

  console.log('══════════════════════════════════════════');
  console.log('   ✔ Seeding complete!');
  console.log('   Open http://localhost:9001 to browse MinIO media.');
  console.log('══════════════════════════════════════════\n');

  await AppDataSource.destroy();
  process.exit(0);
}

run().catch((err) => {
  console.error('\n[SEED ERROR]', err);
  process.exit(1);
});
