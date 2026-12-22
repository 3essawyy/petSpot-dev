import { Pet, CreatePetDto, UpdatePetDto } from '../../types/pet';

export const getPets = async (): Promise<Pet[]> => {
  const res = await fetch('/api/pets');
  if (!res.ok) throw new Error('Failed to fetch pets');
  const json = await res.json();
  return json.data || json;
};

export const getPet = async (id: string): Promise<Pet> => {
  const res = await fetch(`/api/pets/${id}`);
  if (!res.ok) throw new Error('Failed to fetch pet');
  const json = await res.json();
  return json.data || json;
};

export const createPet = async (data: CreatePetDto): Promise<Pet> => {
  const res = await fetch('/api/pets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create pet');
  const json = await res.json();
  return json.data || json;
};

export const updatePet = async (id: string, data: UpdatePetDto): Promise<Pet> => {
  const res = await fetch(`/api/pets/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update pet');
  const json = await res.json();
  return json.data || json;
};

export const deletePet = async (id: string): Promise<void> => {
  const res = await fetch(`/api/pets/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete pet');
};
