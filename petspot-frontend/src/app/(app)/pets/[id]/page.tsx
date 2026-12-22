"use client";

import { use, useState } from "react";
import { usePet, useUpdatePet, useDeletePet } from "@/hooks/use-pets";
import { PetForm } from "@/components/pets/PetForm";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChevronLeft, Edit, Trash2, Camera } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Badge } from "@/components/ui/badge";
import { CreatePetDto } from "@/types/pet";

export default function PetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { data: pet, isLoading, error } = usePet(id);
  const { mutate: updatePet, isPending: isUpdating } = useUpdatePet();
  const { mutate: deletePet, isPending: isDeleting } = useDeletePet();
  
  const [isEditing, setIsEditing] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  if (isLoading) return <div className="p-8 text-center">Loading pet details...</div>;
  if (error || !pet) return <div className="p-8 text-center text-red-500">Failed to load pet</div>;

  const isOwner = user?.id === pet.owner_id;
  console.log(`[DEBUG] isOwner: ${isOwner}, user.id: ${user?.id}, pet.owner_id: ${pet?.owner_id}, pet.owner: ${JSON.stringify((pet as { owner?: unknown })?.owner)}`);

  const handleUpdate = (data: unknown) => {
    updatePet({ id, data: data as Partial<CreatePetDto> }, {
      onSuccess: () => {
        setIsEditing(false);
        setSuccessMessage("Pet profile saved successfully!");
        setTimeout(() => setSuccessMessage(""), 5000);
      }
    });
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this pet profile? This cannot be undone.")) {
      deletePet(id, {
        onSuccess: () => {
          router.push("/pets");
        }
      });
    }
  };

  const displayImage = pet.photos?.[0] || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?q=80&w=1200&auto=format&fit=crop';

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl space-y-8">
      {successMessage && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400 p-4 rounded-xl text-sm font-medium">
          {successMessage}
        </div>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/pets" className={buttonVariants({ variant: "ghost", size: "icon", className: "rounded-full" })}>
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-3xl font-bold tracking-tight capitalize">{pet.name}&apos;s Profile</h1>
        </div>
        {isOwner && !isEditing && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              <Edit className="w-4 h-4 mr-2" /> Edit
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              <Trash2 className="w-4 h-4 mr-2" /> Delete
            </Button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="bg-card border rounded-xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Edit Profile</h2>
            <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
          </div>
          <PetForm initialData={pet} onSubmit={handleUpdate} isLoading={isUpdating} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-2xl overflow-hidden border shadow-sm relative group aspect-square">
              <img src={displayImage} alt={pet.name} className="w-full h-full object-cover" />
              {isOwner && (
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Button variant="secondary" className="rounded-full shadow-lg">
                    <Camera className="w-4 h-4 mr-2" /> Update Photo
                  </Button>
                </div>
              )}
            </div>
            
            <div className="bg-card border rounded-xl p-6 space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">At a Glance</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Species</span>
                  <span className="font-medium capitalize">{pet.species}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Gender</span>
                  <span className="font-medium capitalize">{pet.gender}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Age</span>
                  <span className="font-medium">{pet.age ? `${pet.age} years` : 'Unknown'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Weight</span>
                  <span className="font-medium">{pet.weight ? `${pet.weight} kg` : 'Unknown'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Neutered</span>
                  <span className="font-medium">{pet.neutered ? 'Yes' : 'No'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="bg-card border rounded-xl p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-lg mb-2">About {pet.name}</h3>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {pet.bio || "No bio provided yet."}
                </p>
              </div>

              {pet.personality_tags && pet.personality_tags.length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3">Personality</h3>
                  <div className="flex flex-wrap gap-2">
                    {pet.personality_tags.map(tag => (
                      <Badge key={tag} variant="secondary" className="capitalize text-sm py-1 px-3">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-4 pt-4 border-t">
                <div className="flex-1 bg-muted/30 p-4 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">Current Status</span>
                    <span className="font-semibold capitalize">{pet.activity_status.replace(/_/g, ' ')}</span>
                  </div>
                </div>
                <div className="flex-1 bg-muted/30 p-4 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">Visibility</span>
                    <span className="font-semibold capitalize">{pet.visibility.replace(/_/g, ' ')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
