"use client";

import { useState, useEffect } from "react";
import { useForm, Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { CreatePetDto, PetSpecies, PetGender, ActivityStatus, ProfileVisibility } from "@/types/pet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

const petSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  species: z.enum(["dog", "cat", "bird", "fish"] as [PetSpecies, ...PetSpecies[]]),
  gender: z.enum(["male", "female", "unknown"] as [PetGender, ...PetGender[]]),
  age: z.preprocess((val) => (val === null || val === "" || (typeof val === 'number' && Number.isNaN(val)) ? undefined : val), z.number().optional()),
  weight: z.preprocess((val) => (val === null || val === "" || (typeof val === 'number' && Number.isNaN(val)) ? undefined : val), z.number().optional()),
  neutered: z.boolean().optional(),
  bio: z.string().optional(),
  activity_status: z.enum(["active", "looking_for_playmates", "available_for_breeding", "retired", "deceased"] as [ActivityStatus, ...ActivityStatus[]]).optional(),
  visibility: z.enum(["public", "friends_only", "private"] as [ProfileVisibility, ...ProfileVisibility[]]).optional(),
  breed_ids: z.array(z.string()).optional(),
});

type PetFormValues = z.infer<typeof petSchema>;

interface BreedOption {
  id: string;
  name: string;
  species: string;
}

interface PetFormProps {
  initialData?: Partial<PetFormValues> & { photos?: string[] };
  onSubmit: (data: CreatePetDto) => void;
  isLoading?: boolean;
}

export function PetForm({ initialData, onSubmit, isLoading }: PetFormProps) {
  const form = useForm<PetFormValues>({
    resolver: zodResolver(petSchema) as Resolver<PetFormValues>,
    defaultValues: {
      name: initialData?.name || "",
      species: initialData?.species || "dog",
      gender: initialData?.gender || "unknown",
      age: initialData?.age,
      weight: initialData?.weight,
      neutered: initialData?.neutered || false,
      bio: initialData?.bio || "",
      activity_status: initialData?.activity_status || "active",
      visibility: initialData?.visibility || "public",
      breed_ids: initialData?.breed_ids || [],
    },
  });

  const species = form.watch("species");
  const [breedQuery, setBreedQuery] = useState("");
  const [breeds, setBreeds] = useState<BreedOption[]>([]);
  const [isBreedDropdownOpen, setIsBreedDropdownOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  // When species changes, reset the breed field
  useEffect(() => {
    if (species && species !== initialData?.species) {
      form.setValue("breed_ids", []);
      setBreedQuery("");
    }
  }, [species, form, initialData]);

  // Pre-populate breed name if initialData has breed_ids
  useEffect(() => {
    if (initialData?.breed_ids && initialData.breed_ids.length > 0) {
      const breedId = initialData.breed_ids[0];
      const loadInitialBreed = async () => {
        try {
          const res = await fetch(`/api/breeds?species=${initialData.species || "dog"}`);
          if (res.ok) {
            const data = await res.json();
            const list = data.data || data;
            if (Array.isArray(list)) {
              const matched = (list as BreedOption[]).find((b) => b.id === breedId);
              if (matched) {
                setBreedQuery(matched.name);
              }
            }
          }
        } catch (err) {
          console.error("Error loading initial breed name:", err);
        }
      };
      loadInitialBreed();
    }
    if (initialData?.photos && initialData.photos.length > 0) {
      setPreviewUrl(initialData.photos[0]);
    }
  }, [initialData]);

  // When breedQuery or species changes, fetch breeds
  useEffect(() => {
    if (!species) return;
    const fetchBreeds = async () => {
      try {
        const url = `/api/breeds?species=${species}&q=${encodeURIComponent(breedQuery)}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const list = data.data || data;
          if (Array.isArray(list)) {
            setBreeds(list as BreedOption[]);
          }
        }
      } catch (err) {
        console.error("Failed to fetch breeds", err);
      }
    };

    const delayDebounce = setTimeout(() => {
      fetchBreeds();
    }, 150);

    return () => clearTimeout(delayDebounce);
  }, [species, breedQuery]);

  // Close breed dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (isBreedDropdownOpen && !(e.target as HTMLElement).closest(".breed-select-container")) {
        setIsBreedDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isBreedDropdownOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl("");
    }
  };

  const handleSubmit = form.handleSubmit((data) => {
    onSubmit(data as unknown as CreatePetDto);
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-sm font-medium">Name</label>
          <Input {...form.register("name")} placeholder="Rex" />
          {form.formState.errors.name && <p className="text-red-500 text-xs">{form.formState.errors.name.message}</p>}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Species</label>
          <Select 
            onValueChange={(val) => form.setValue("species", val as PetSpecies)} 
            defaultValue={form.getValues("species")}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select species" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dog">Dog</SelectItem>
              <SelectItem value="cat">Cat</SelectItem>
              <SelectItem value="bird">Bird</SelectItem>
              <SelectItem value="fish">Fish</SelectItem>
            </SelectContent>
          </Select>
          {form.formState.errors.species && <p className="text-red-500 text-xs">{form.formState.errors.species.message}</p>}
        </div>

        {/* Breed autocomplete dropdown, only visible after species is selected */}
        {species && (
          <div className="space-y-2 relative breed-select-container">
            <label className="text-sm font-medium">Breed</label>
            <Input
              id="breed-search"
              placeholder="Search breed..."
              value={breedQuery}
              onChange={(e) => {
                setBreedQuery(e.target.value);
                setIsBreedDropdownOpen(true);
              }}
              onFocus={() => setIsBreedDropdownOpen(true)}
            />
            {isBreedDropdownOpen && breeds.length > 0 && (
              <div className="absolute z-50 w-full mt-1 bg-popover text-popover-foreground border rounded-md shadow-md max-h-60 overflow-auto">
                {breeds.map((breed) => (
                  <div
                    key={breed.id}
                    className="px-4 py-2 hover:bg-accent hover:text-accent-foreground cursor-pointer text-sm"
                    onClick={() => {
                      form.setValue("breed_ids", [breed.id]);
                      setBreedQuery(breed.name);
                      setIsBreedDropdownOpen(false);
                    }}
                  >
                    {breed.name}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium">Gender</label>
          <Select 
            onValueChange={(val) => form.setValue("gender", val as PetGender)} 
            defaultValue={form.getValues("gender")}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select gender" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="unknown">Unknown</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Age (Years)</label>
          <Input type="number" step="0.5" {...form.register("age", { valueAsNumber: true })} placeholder="2.5" />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Weight (kg)</label>
          <Input type="number" step="0.1" {...form.register("weight", { valueAsNumber: true })} placeholder="12.5" />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Activity Status</label>
          <Select 
            onValueChange={(val) => form.setValue("activity_status", val as ActivityStatus)} 
            defaultValue={form.getValues("activity_status")}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="looking_for_playmates">Looking for Playmates</SelectItem>
              <SelectItem value="available_for_breeding">Available for Breeding</SelectItem>
              <SelectItem value="retired">Retired</SelectItem>
              <SelectItem value="deceased">Deceased</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Visibility</label>
          <Select 
            onValueChange={(val) => form.setValue("visibility", val as ProfileVisibility)} 
            defaultValue={form.getValues("visibility")}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select visibility" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="public">Public</SelectItem>
              <SelectItem value="friends_only">Friends Only</SelectItem>
              <SelectItem value="private">Private</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Bio</label>
        <Textarea {...form.register("bio")} placeholder="Tell us about your pet..." className="resize-none" rows={4} />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Photo</label>
        <Input
          type="file"
          accept="image/*"
          onChange={handleFileChange}
        />
        {previewUrl && (
          <div className="mt-4">
            <img src={previewUrl} alt="Preview" className="w-32 h-32 object-cover rounded-lg border shadow-sm" />
          </div>
        )}
      </div>

      <div className="flex items-center space-x-2">
        <Checkbox 
          id="neutered" 
          checked={form.watch("neutered")}
          onCheckedChange={(checked) => form.setValue("neutered", !!checked)}
        />
        <label htmlFor="neutered" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
          Spayed / Neutered
        </label>
      </div>

      <Button type="submit" className="w-full sm:w-auto" disabled={isLoading}>
        {isLoading ? "Saving..." : "Save Pet Profile"}
      </Button>
    </form>
  );
}
