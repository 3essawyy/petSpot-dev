import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPets, getPet, createPet, updatePet, deletePet } from '@/lib/api/pets';
import { CreatePetDto, UpdatePetDto } from '@/types/pet';

export const usePets = () => {
  return useQuery({
    queryKey: ['pets'],
    queryFn: getPets,
  });
};

export const usePet = (id: string) => {
  return useQuery({
    queryKey: ['pets', id],
    queryFn: () => getPet(id),
    enabled: !!id,
  });
};

export const useCreatePet = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreatePetDto) => createPet(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pets'] });
    },
  });
};

export const useUpdatePet = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePetDto }) => updatePet(id, data),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['pets'] });
      queryClient.invalidateQueries({ queryKey: ['pets', variables.id] });
    },
  });
};

export const useDeletePet = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deletePet(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pets'] });
    },
  });
};
