"use client";

import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { RightSidebar } from "@/components/layout/RightSidebar";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse flex flex-col items-center">
          <div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
          <p className="text-muted-foreground font-medium">Loading PetSpot...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect in useEffect
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar />
      
      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Mobile Header (visible only on small screens) */}
        <header className="md:hidden sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-white/10 h-14 flex items-center px-4 gap-2">
          <img src="/logo2.png" alt="PetSpot Logo" className="h-6 w-6 object-contain" />
          <span className="font-bold text-xl tracking-tight text-primary">PetSpot</span>
        </header>
        
        <div className="flex-1 overflow-x-hidden">
          {children}
        </div>
      </main>

      <RightSidebar />
    </div>
  );
}
