"use client";

import React, { useState, useEffect } from "react";
import { Heart, X, Sparkles, MapPin, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Candidate {
  id: string;
  name: string;
  species: string;
  breed: string;
  age: number;
  gender: string;
  photoUrl: string;
  locationCity: string;
  distanceKm: number;
  bio: string;
  personalityTags: string[];
}

export default function MatchmakingPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchCandidates = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/matchmaking/candidates");
      const json = await res.json();
      const candidateData = json?.data || json || [];
      if (Array.isArray(candidateData)) {
        setCandidates(candidateData);
      }
    } catch (err) {
      console.error("Failed to fetch matchmaking candidates:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCandidates();
  }, []);

  const currentCandidate = candidates[currentIndex];

  const handleSwipe = async (direction: "like" | "pass" | "superlike") => {
    if (!currentCandidate) return;

    try {
      await fetch("/api/matchmaking/candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_pet_id: currentCandidate.id,
          action: direction.toUpperCase(),
        }),
      });
    } catch (err) {
      console.error("Failed to post swipe action:", err);
    } finally {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#FFF8F6] p-4 md:p-8 flex flex-col items-center justify-center font-sans">
      <div className="max-w-[480px] w-full flex flex-col gap-6">
        
        {/* Header Title Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-[#FDFF00] border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] rounded-md">
              <Sparkles className="w-5 h-5 text-black" />
            </span>
            <h1 className="text-2xl font-extrabold uppercase tracking-tight text-black">
              Match Deck
            </h1>
          </div>

          <Badge variant="outline" className="font-bold text-xs bg-white border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            CAIRO • 15 KM
          </Badge>
        </div>

        {/* Swipe Card Stack */}
        {loading ? (
          <Card className="bg-white border-3 border-black p-12 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[#FF6B35]" />
          </Card>
        ) : currentCandidate ? (
          <Card className="bg-white border-3 border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] p-0 overflow-hidden flex flex-col relative">
            
            {/* Candidate Photo */}
            <div className="h-96 w-full relative border-b-3 border-black bg-neutral-100 overflow-hidden">
              <img
                src={
                  currentCandidate.photoUrl ||
                  "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80"
                }
                alt={currentCandidate.name}
                className="w-full h-full object-cover"
              />

              <div className="absolute top-4 left-4 bg-[#FDFF00] border-2 border-black px-3 py-1 font-extrabold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] uppercase">
                {currentCandidate.species} • {currentCandidate.breed}
              </div>

              <div className="absolute bottom-4 left-4 bg-white border-2 border-black px-3 py-1 font-extrabold text-lg shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center gap-2">
                <span>{currentCandidate.name}, {currentCandidate.age} y/o</span>
              </div>
            </div>

            {/* Candidate Details */}
            <div className="p-6 flex flex-col gap-4 bg-white">
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-600">
                <MapPin className="w-4 h-4 text-[#FF6B35]" />
                <span>{currentCandidate.locationCity || "New Cairo"} ({currentCandidate.distanceKm || 3} km away)</span>
              </div>

              {currentCandidate.bio && (
                <p className="text-xs font-medium text-neutral-700 bg-neutral-50 p-3 border-2 border-black">
                  &quot;{currentCandidate.bio}&quot;
                </p>
              )}

              {/* Personality Tags */}
              {currentCandidate.personalityTags && currentCandidate.personalityTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {currentCandidate.personalityTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 border-2 border-black bg-[#00E5FF] font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-black"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Swipe Action Buttons */}
            <div className="p-4 bg-neutral-50 border-t-3 border-black flex items-center justify-evenly">
              <Button
                onClick={() => handleSwipe("pass")}
                className="w-14 h-14 rounded-full border-3 border-black bg-white hover:bg-neutral-100 text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <X className="w-7 h-7 stroke-[3] text-red-600" />
              </Button>

              <Button
                onClick={() => handleSwipe("superlike")}
                className="px-5 h-12 rounded-full border-3 border-black bg-[#FDFF00] hover:bg-[#FDFF00]/80 text-black font-extrabold text-xs uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Super Like ⭐
              </Button>

              <Button
                onClick={() => handleSwipe("like")}
                className="w-14 h-14 rounded-full border-3 border-black bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <Heart className="w-7 h-7 stroke-[3] fill-white" />
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="bg-white border-3 border-black p-10 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full border-2 border-black bg-[#FDFF00] flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <Sparkles className="w-8 h-8 text-black" />
            </div>
            <div>
              <h3 className="font-extrabold text-xl uppercase text-black">Deck Completed!</h3>
              <p className="text-xs font-medium text-neutral-600 mt-1">You&apos;ve seen all nearby pet candidates in your area.</p>
            </div>
            <Button
              onClick={() => {
                setCurrentIndex(0);
                fetchCandidates();
              }}
              className="bg-[#00E5FF] text-black font-bold uppercase text-xs px-6 py-2.5 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
            >
              Refresh Candidate Deck 🔄
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}
