"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState<string>(
    token ? "Verifying your PetSpot account..." : "No verification token was provided in the URL."
  );

  useEffect(() => {
    if (!token) return;

    const verifyToken = async () => {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();

        if (res.ok) {
          setStatus("success");
          setMessage(data.message || "Your email address has been verified successfully!");
        } else {
          setStatus("error");
          setMessage(data.message || "The verification link is invalid or has expired.");
        }
      } catch (_err: unknown) {
        setStatus("error");
        setMessage("A network error occurred while verifying your email. Please try again.");
      }
    };

    verifyToken();
  }, [token]);

  return (
    <div className="min-h-screen bg-[#FFF8F6] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative Grid Pattern Background */}
      <div 
        className="absolute inset-0 opacity-10 pointer-events-none" 
        style={{ backgroundImage: 'radial-gradient(#000000 1.5px, transparent 1.5px)', backgroundSize: '24px 24px' }} 
      />

      <div className="relative z-10 w-full max-w-[560px]">
        {/* Brand Header */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <Link href="/" className="flex items-center gap-2 border-2 border-black bg-white px-4 py-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-x-[1px] hover:-translate-y-[1px] transition-all">
            <img src="/logo2.png" alt="PetSpot Logo" className="h-9 w-9 object-contain" />
            <span className="font-playwrite text-2xl font-bold tracking-tight text-black">PetSpot</span>
          </Link>
        </div>

        {/* Verification Card */}
        <Card className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-8 text-center relative overflow-hidden">
          {/* Header Accent Bar */}
          <div className="absolute top-0 left-0 right-0 h-4 bg-[#FDFF00] border-b-2 border-black flex items-center px-4" />

          <div className="pt-4 flex flex-col items-center gap-6">
            {status === "loading" && (
              <>
                <div className="w-24 h-24 bg-[#00E5FF] border-3 border-black rounded-full flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] animate-pulse">
                  <Loader2 className="w-12 h-12 text-black animate-spin" />
                </div>
                <h1 className="font-sans text-2xl font-extrabold uppercase tracking-tight text-black">
                  Verifying Account...
                </h1>
                <p className="text-sm font-medium text-neutral-700 max-w-sm">
                  {message}
                </p>
              </>
            )}

            {status === "success" && (
              <>
                <div className="w-24 h-24 bg-[#00F5D4] border-3 border-black rounded-full flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <CheckCircle2 className="w-14 h-14 text-black" />
                </div>
                <div>
                  <span className="inline-block bg-[#FDFF00] border-2 border-black px-3 py-1 text-xs font-bold uppercase tracking-wider mb-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    Account Activated
                  </span>
                  <h1 className="font-sans text-3xl font-extrabold uppercase tracking-tight text-black">
                    Email Verified!
                  </h1>
                </div>
                <p className="text-base font-medium text-neutral-800 max-w-md">
                  {message} Welcome to PetSpot — your Cairo pet community awaits!
                </p>
                <Button 
                  onClick={() => router.push('/login')} 
                  size="lg" 
                  className="w-full bg-[#FF6B35] text-white hover:bg-[#ff5a1f] font-bold text-base uppercase tracking-wider gap-2 mt-2"
                >
                  Continue to Sign In
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </>
            )}

            {status === "error" && (
              <>
                <div className="w-24 h-24 bg-[#FF007A] border-3 border-black rounded-full flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <AlertTriangle className="w-14 h-14 text-white" />
                </div>
                <div>
                  <span className="inline-block bg-[#FF007A] text-white border-2 border-black px-3 py-1 text-xs font-bold uppercase tracking-wider mb-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    Verification Failed
                  </span>
                  <h1 className="font-sans text-2xl font-extrabold uppercase tracking-tight text-black">
                    Link Invalid or Expired
                  </h1>
                </div>
                <p className="text-sm font-medium text-neutral-700 max-w-md">
                  {message}
                </p>

                <div className="w-full grid grid-cols-1 gap-3 mt-2">
                  <Button 
                    onClick={() => router.push('/login')} 
                    variant="outline"
                    className="w-full font-bold uppercase text-sm"
                  >
                    Back to Sign In
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#FFF8F6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-black" />
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  );
}
