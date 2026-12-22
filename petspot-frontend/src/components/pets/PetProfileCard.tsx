import { Pet } from "@/types/pet";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, ShieldCheck, MapPin } from "lucide-react";

export function PetProfileCard({ pet }: { pet: Pet }) {
  // Mock image for now since photo upload is later
  const displayImage = pet.photos?.[0] || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?q=80&w=600&auto=format&fit=crop';

  return (
    <Card className="overflow-hidden group hover:shadow-lg transition-all duration-300">
      <div className="relative h-64 overflow-hidden">
        <img
          src={displayImage}
          alt={pet.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-4 right-4 flex flex-col gap-2">
          {pet.verification_badges?.includes('health_checked') && (
            <Badge variant="secondary" className="bg-white/90 backdrop-blur shadow-sm text-primary">
              <ShieldCheck className="w-3 h-3 mr-1" />
              Verified
            </Badge>
          )}
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
          <h3 className="text-2xl font-bold text-white capitalize flex items-center gap-2">
            {pet.name}
            {pet.gender === 'male' ? (
              <span className="text-blue-400 text-lg">♂</span>
            ) : pet.gender === 'female' ? (
              <span className="text-pink-400 text-lg">♀</span>
            ) : null}
          </h3>
          <p className="text-white/90 text-sm capitalize">
            {pet.species} • {pet.age ? `${pet.age} yrs` : 'Age unknown'}
          </p>
        </div>
      </div>
      <CardContent className="pt-6">
        <div className="flex flex-wrap gap-2 mb-4">
          {pet.personality_tags?.map(tag => (
            <Badge key={tag} variant="outline" className="capitalize text-muted-foreground">
              {tag}
            </Badge>
          ))}
        </div>
        
        {pet.bio && (
          <p className="text-sm text-muted-foreground line-clamp-3">
            {pet.bio}
          </p>
        )}
      </CardContent>
      <CardFooter className="flex justify-between items-center border-t bg-muted/20 px-6 py-4">
        <div className="flex items-center text-sm text-muted-foreground capitalize">
          <Activity className="w-4 h-4 mr-1.5 opacity-70" />
          {pet.activity_status.replace(/_/g, ' ')}
        </div>
        {pet.location && (
          <div className="flex items-center text-sm text-muted-foreground">
            <MapPin className="w-4 h-4 mr-1 opacity-70" />
            Local
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
