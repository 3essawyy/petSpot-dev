export type PetSpecies = 'dog' | 'cat' | 'bird' | 'fish';
export type PetGender = 'male' | 'female' | 'unknown';
export type ActivityStatus = 'active' | 'looking_for_playmates' | 'available_for_breeding' | 'retired' | 'deceased';
export type ProfileVisibility = 'public' | 'friends_only' | 'private';

export interface Pet {
  id: string;
  owner_id: string;
  name: string;
  species: PetSpecies;
  breed_ids: string[];
  age?: number;
  gender: PetGender;
  weight?: number;
  neutered: boolean;
  photos: string[];
  bio?: string;
  personality_tags: string[];
  activity_status: ActivityStatus;
  visibility: ProfileVisibility;
  verification_badges: string[];
  is_deceased: boolean;
  location?: { type: 'Point', coordinates: [number, number] };
  created_at: string;
  updated_at: string;
}

export interface CreatePetDto {
  name: string;
  species: PetSpecies;
  breed_ids?: string[];
  age?: number;
  gender: PetGender;
  weight?: number;
  neutered?: boolean;
  bio?: string;
  personality_tags?: string[];
  activity_status?: ActivityStatus;
  visibility?: ProfileVisibility;
  location?: { lat: number; lng: number };
}

export type UpdatePetDto = Partial<CreatePetDto>;
