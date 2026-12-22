"use client";

import { PetForm } from "@/components/pets/PetForm";
import { useCreatePet } from "@/hooks/use-pets";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CreatePetDto } from "@/types/pet";

export default function NewPetPage() {
  const router = useRouter();
  const { mutate: createPet, isPending } = useCreatePet();

  const handleSubmit = (data: CreatePetDto) => {
    createPet(data, {
      onSuccess: (pet) => {
        router.push(`/pets/${pet.id}`);
      },
      onError: (err) => {
        console.error("Failed to create pet:", err);
        // Could add a toast notification here
      }
    });
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/pets" className={buttonVariants({ variant: "ghost", size: "icon", className: "rounded-full" })}>
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add New Pet</h1>
          <p className="text-muted-foreground">Create a profile for your furry (or scaly) friend.</p>
        </div>
      </div>

      <div className="bg-card border rounded-xl p-6 shadow-sm">
        <PetForm onSubmit={handleSubmit} isLoading={isPending} />
      </div>
    </div>
  );
}
