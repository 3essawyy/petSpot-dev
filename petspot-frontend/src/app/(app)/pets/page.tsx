"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Dog, Cat, CheckCircle2, Sparkles, X, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Pet {
  id: string;
  name: string;
  species: string;
  breed_ids?: string[];
  age: number;
  weight: number;
  neutered: boolean;
  photos: string[];
  personality_tags?: string[];
  activity_status?: string;
  visibility?: string;
  bio?: string;
}

export default function PetsPage() {
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePetId, setActivePetId] = useState<string | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);

  // Form state
  const [newPetName, setNewPetName] = useState("");
  const [newPetSpecies, setNewPetSpecies] = useState<"dog" | "cat" | "other">("dog");
  const [newPetGender, setNewPetGender] = useState<"male" | "female" | "unknown">("male");
  const [newPetBreed, setNewPetBreed] = useState("");
  const [newPetAge, setNewPetAge] = useState(2);
  const [newPetWeight, setNewPetWeight] = useState(10);
  const [newPetBio, setNewPetBio] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>(["Friendly"]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchPets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pets");
      const json = await res.json();
      const loadedPets = json?.data || json || [];
      if (Array.isArray(loadedPets)) {
        setPets(loadedPets);
        if (loadedPets.length > 0 && !activePetId) {
          setActivePetId(loadedPets[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch user pets:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchPets();
  }, []);

  const activePet = pets.find((p) => p.id === activePetId) || pets[0];

  const handleCreatePet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPetName.trim()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        name: newPetName.trim(),
        species: newPetSpecies,
        gender: newPetGender,
        age: Number(newPetAge),
        weight: Number(newPetWeight),
        neutered: true,
        bio: newPetBio.trim() || undefined,
        personality_tags: selectedTags,
        activity_status: "active",
        visibility: "public",
      };

      const res = await fetch("/api/pets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsWizardOpen(false);
        setNewPetName("");
        setNewPetBreed("");
        setNewPetBio("");
        setNewPetGender("male");
        await fetchPets();
      } else {
        const errorData = await res.json();
        console.error("Failed to create pet response error:", errorData);
        alert(errorData.message || "Failed to register pet. Please check fields.");
      }
    } catch (err) {
      console.error("Failed to create pet:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#FFF8F6] p-4 md:p-8 font-sans">
      <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: ACTIVE PET PROFILE BANNER (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          {loading ? (
            <Card className="bg-white border-3 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[#FF6B35]" />
            </Card>
          ) : activePet ? (
            <Card className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-0 overflow-hidden relative">
              {/* Header Bar */}
              <div className="h-10 bg-[#FDFF00] border-b-2 border-black flex items-center px-4 justify-between">
                <span className="font-extrabold text-xs uppercase tracking-wider text-black flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-black" /> ACTIVE PET PROFILE
                </span>
                <Badge variant="outline" className="font-bold text-[10px] bg-white border border-black uppercase">
                  {activePet.species}
                </Badge>
              </div>

              {/* Photo Area */}
              <div className="h-72 w-full relative border-b-3 border-black overflow-hidden bg-neutral-100">
                <img
                  src={
                    activePet.photos?.[0] ||
                    (activePet.species === "cat"
                      ? "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80"
                      : "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80")
                  }
                  alt={activePet.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-4 left-4 bg-white border-2 border-black px-3 py-1 font-extrabold text-lg shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                  {activePet.name}
                </div>
              </div>

              {/* Quick Specs */}
              <div className="p-6 flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary" className="font-bold text-xs border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    {activePet.species.toUpperCase()}
                  </Badge>
                  <Badge variant="accent" className="font-bold text-xs border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    {activePet.age} Years Old
                  </Badge>
                  <Badge variant="outline" className="font-bold text-xs bg-white border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    {activePet.weight} kg
                  </Badge>
                </div>

                {activePet.bio && (
                  <p className="text-xs font-medium text-neutral-700 bg-neutral-50 p-3 border-2 border-black">
                    &quot;{activePet.bio}&quot;
                  </p>
                )}

                {/* Personality Tags */}
                {activePet.personality_tags && activePet.personality_tags.length > 0 && (
                  <div className="pt-2">
                    <h3 className="font-extrabold text-xs uppercase text-neutral-600 mb-2">
                      Personality
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {activePet.personality_tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1 border-2 border-black bg-[#00E5FF] font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  onClick={() => setIsWizardOpen(true)}
                  className="w-full bg-[#FF6B35] text-white font-bold uppercase text-sm py-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mt-2"
                >
                  + Register New Pet
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="bg-white border-3 border-black p-8 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
              <Dog className="w-12 h-12 mx-auto mb-3 text-neutral-400" />
              <h3 className="font-extrabold text-lg text-black uppercase">No Pets Found</h3>
              <p className="text-xs text-neutral-600 mb-4">You haven&apos;t registered any pets yet.</p>
              <Button
                onClick={() => setIsWizardOpen(true)}
                className="bg-[#FF6B35] text-white font-bold uppercase text-xs shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
              >
                + Register First Pet
              </Button>
            </Card>
          )}
        </section>

        {/* RIGHT COLUMN: PET PACK GRID (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-extrabold uppercase tracking-tight text-black flex items-center gap-2">
              My Pet Pack ({pets.length})
            </h2>
            <Button
              onClick={() => setIsWizardOpen(true)}
              className="bg-[#00E5FF] text-black border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] font-bold text-xs uppercase gap-1"
            >
              <Plus className="w-4 h-4" /> Add Pet
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {pets.map((pet) => {
              const isSelected = pet.id === activePetId;
              return (
                <Card
                  key={pet.id}
                  onClick={() => setActivePetId(pet.id)}
                  className={`bg-white border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] p-4 flex flex-col gap-3 cursor-pointer transition-all ${
                    isSelected ? "bg-[#FDFF00]/20 ring-4 ring-[#FDFF00]" : "hover:bg-neutral-50"
                  }`}
                >
                  <div className="aspect-square w-full border-2 border-black overflow-hidden relative rounded-md shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <img
                      src={
                        pet.photos?.[0] ||
                        (pet.species === "cat"
                          ? "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80"
                          : "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80")
                      }
                      alt={pet.name}
                      className="w-full h-full object-cover"
                    />
                    {isSelected && (
                      <div className="absolute top-2 right-2 bg-[#00F5D4] text-black border-2 border-black p-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-extrabold text-lg text-black">{pet.name}</h4>
                      <p className="text-xs font-bold text-neutral-500 uppercase">{pet.species}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/pets/${pet.id}`}
                        onClick={(e: React.MouseEvent) => e.stopPropagation()}
                        className="text-xs font-bold underline text-black hover:text-[#FF6B35]"
                      >
                        View
                      </Link>
                      {isSelected ? (
                        <Badge variant="secondary" className="font-bold text-[10px] border-2 border-black">
                          ACTIVE
                        </Badge>
                      ) : (
                        <Button variant="ghost" size="sm" className="font-bold text-xs border border-black">
                          Select
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}

            {/* Add Pet CTA */}
            <div
              onClick={() => setIsWizardOpen(true)}
              className="border-3 border-dashed border-black bg-white/50 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-6 flex flex-col items-center justify-center text-center gap-3 min-h-[220px] cursor-pointer hover:bg-white transition-all rounded-xl"
            >
              <div className="w-14 h-14 rounded-full border-2 border-black bg-[#FDFF00] flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                <Plus className="w-7 h-7 text-black stroke-[3]" />
              </div>
              <div>
                <h4 className="font-extrabold text-base uppercase text-black">Register Pet</h4>
                <p className="text-xs font-medium text-neutral-600 mt-1">Add another furry family member</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* REGISTRATION MODAL */}
      {isWizardOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <Card className="max-w-[540px] w-full bg-white border-3 border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] p-6 relative">
            <button
              onClick={() => setIsWizardOpen(false)}
              className="absolute top-4 right-4 p-1.5 border-2 border-black bg-neutral-100 hover:bg-neutral-200"
            >
              <X className="w-4 h-4 text-black" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <span className="bg-[#FDFF00] border-2 border-black px-2.5 py-0.5 font-bold text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                Pet Registration
              </span>
              <h2 className="text-xl font-extrabold uppercase text-black">Create Pet Profile</h2>
            </div>

            <form onSubmit={handleCreatePet} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-extrabold uppercase">Species</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewPetSpecies("dog")}
                    className={`py-2 px-3 border-2 border-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      newPetSpecies === "dog" ? "bg-[#FF6B35] text-white" : "bg-white text-black"
                    }`}
                  >
                    <Dog className="w-4 h-4" /> Dog
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPetSpecies("cat")}
                    className={`py-2 px-3 border-2 border-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      newPetSpecies === "cat" ? "bg-[#FF6B35] text-white" : "bg-white text-black"
                    }`}
                  >
                    <Cat className="w-4 h-4" /> Cat
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPetSpecies("other")}
                    className={`py-2 px-3 border-2 border-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      newPetSpecies === "other" ? "bg-[#FF6B35] text-white" : "bg-white text-black"
                    }`}
                  >
                    🐾 Other
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold uppercase">Gender</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewPetGender("male")}
                    className={`py-2 px-3 border-2 border-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      newPetGender === "male" ? "bg-[#00E5FF] text-black" : "bg-white text-black"
                    }`}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPetGender("female")}
                    className={`py-2 px-3 border-2 border-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      newPetGender === "female" ? "bg-[#FF007A] text-white" : "bg-white text-black"
                    }`}
                  >
                    Female
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPetGender("unknown")}
                    className={`py-2 px-3 border-2 border-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                      newPetGender === "unknown" ? "bg-neutral-500 text-white" : "bg-white text-black"
                    }`}
                  >
                    Unknown
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold uppercase">Pet Name</label>
                  <Input
                    required
                    value={newPetName}
                    onChange={(e) => setNewPetName(e.target.value)}
                    placeholder="e.g. Sultan"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold uppercase">Breed</label>
                  <Input
                    value={newPetBreed}
                    onChange={(e) => setNewPetBreed(e.target.value)}
                    placeholder="e.g. Persian"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold uppercase">Age (Years)</label>
                  <Input
                    type="number"
                    min="0"
                    max="30"
                    value={newPetAge}
                    onChange={(e) => setNewPetAge(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold uppercase">Weight (kg)</label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={newPetWeight}
                    onChange={(e) => setNewPetWeight(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold uppercase">Bio</label>
                <Input
                  value={newPetBio}
                  onChange={(e) => setNewPetBio(e.target.value)}
                  placeholder="Short pet bio..."
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold uppercase">Personality Traits</label>
                <div className="flex flex-wrap gap-2">
                  {["Friendly", "Energetic", "Calm", "Kid-Friendly", "Talkative", "Loves Parks"].map((trait) => {
                    const isSelected = selectedTags.includes(trait);
                    return (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => toggleTag(trait)}
                        className={`px-3 py-1 border-2 border-black text-xs font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                          isSelected ? "bg-[#00E5FF] text-black" : "bg-white text-black"
                        }`}
                      >
                        {trait} {isSelected && "✓"}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#FF6B35] text-white font-bold uppercase text-base py-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mt-4"
              >
                {isSubmitting ? "Saving..." : "Save & Register Pet 🐾"}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
