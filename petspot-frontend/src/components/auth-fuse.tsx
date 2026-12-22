"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "@/lib/auth-context";
import { ArrowLeft, Check, Sparkles } from "lucide-react";

export function AuthUI({ defaultIsSignIn = true }: { defaultIsSignIn?: boolean }) {
  const [isSignIn, setIsSignIn] = useState(defaultIsSignIn);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isGatewayView, setIsGatewayView] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState("");

  const router = useRouter();
  const { refreshUser } = useAuth();

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cooldown > 0) {
      timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to sign in");
      }

      await refreshUser();
      window.location.href = "/pets";
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    const emailStr = ((formData.get("email") as string) || "").trim();
    const username = ((formData.get("username") as string) || "").trim();
    const password = formData.get("password") as string;
    const confirmPassword = formData.get("confirmPassword") as string;
    const name = formData.get("name") as string;
    let rawPhone = ((formData.get("phone") as string) || "").trim();

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    if (rawPhone) {
      if (rawPhone.startsWith("0")) {
        rawPhone = "+20" + rawPhone.substring(1);
      } else if (!rawPhone.startsWith("+20")) {
        rawPhone = "+20" + rawPhone;
      }
    }

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailStr,
          username,
          password,
          display_name: name,
          account_type: "pet_owner",
          phone: rawPhone || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.message || "Failed to sign up";
        throw new Error(Array.isArray(msg) ? msg[0].message || msg[0] : msg);
      }

      setRegisteredEmail(emailStr);
      setIsGatewayView(true);
      setCooldown(60);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const triggerResend = async (email: string) => {
    if (cooldown > 0 || isLoading) return;
    setIsLoading(true);
    setResendStatus("");

    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to resend email");
      }

      setResendStatus("Verification link resent successfully! Check your inbox.");
      setCooldown(60);
    } catch (err: unknown) {
      setResendStatus(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = () => triggerResend(registeredEmail);

  const handleResendFromLogin = async () => {
    const emailInput = document.getElementsByName("email")[0] as HTMLInputElement;
    const emailStr = (emailInput?.value || "").trim();
    if (!emailStr) {
      setError("Please fill in the email field first");
      return;
    }
    await triggerResend(emailStr);
  };

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: credentialResponse.credential }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError("Google login failed");
        return;
      }

      await refreshUser();
      window.location.href = "/pets";
    } catch (err) {
      setError("Error during Google login");
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FFF8F6] font-sans selection:bg-[#00E5FF] text-[#261814]">
      {/* Back Button */}
      <Link
        href="/"
        className="absolute top-6 left-6 z-50 flex items-center gap-2 border-2 border-black bg-white px-4 py-1.5 text-xs font-extrabold uppercase shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Home
      </Link>

      {/* LEFT HERO PANEL (Stitch Style) */}
      <section className="w-full md:w-1/2 bg-[#FF6B35] relative overflow-hidden flex flex-col items-center justify-center p-8 md:p-16 border-b-3 md:border-b-0 md:border-r-3 border-black">
        <div className="relative z-10 w-full max-w-lg">
          <div className="mb-8">
            <div className="flex items-center gap-3 bg-white border-2 border-black px-4 py-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] inline-flex mb-8">
              <img src="/logo2.png" alt="PetSpot Logo" className="w-10 h-10 object-contain" />
              <span className="font-playwrite text-2xl font-bold text-black">PetSpot</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white leading-none mb-6 uppercase tracking-tight">
              Cairo&apos;s #1 <br />
              <span className="text-black bg-[#00E5FF] px-3 border-2 border-black">Pet Community</span>
            </h1>
            <p className="font-sans font-bold text-base md:text-lg text-white max-w-sm mb-8">
              Join the pack! Share moments, find vets, and match your pets with friends in Egypt.
            </p>
          </div>

          {/* Floating Sticker Cards */}
          <div className="relative h-60 w-full hidden sm:block">
            <div className="absolute top-0 left-0 w-48 bg-white border-2 border-black p-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rotate-[-4deg]">
              <div className="w-full aspect-square bg-neutral-100 mb-2 overflow-hidden border-2 border-black">
                <img
                  src="https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=300&q=80"
                  alt="Habibi"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-black">Habibi, 3y</span>
                <span className="bg-[#FF6B35] text-white text-[10px] font-extrabold px-2 py-0.5 border border-black">CAIRO</span>
              </div>
            </div>

            <div className="absolute top-8 right-0 w-40 bg-white border-2 border-black p-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rotate-[6deg]">
              <div className="w-full aspect-square bg-neutral-100 mb-2 overflow-hidden border-2 border-black">
                <img
                  src="https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=300&q=80"
                  alt="Cleo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-black">Cleo, 1y</span>
                <span className="bg-[#00E5FF] text-black text-[10px] font-extrabold px-2 py-0.5 border border-black">GIZA</span>
              </div>
            </div>
          </div>

          <div className="mt-8 inline-flex items-center gap-3 bg-[#FDFF00] border-2 border-black px-4 py-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rotate-[-1deg]">
            <Sparkles className="w-5 h-5 text-black" />
            <span className="font-extrabold text-xs uppercase tracking-wider text-black">Join 50k+ pets in Egypt</span>
          </div>
        </div>
      </section>

      {/* RIGHT AUTH PANEL */}
      <section className="w-full md:w-1/2 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md bg-white border-3 border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative">
          
          {isGatewayView ? (
            <div className="flex flex-col items-center text-center gap-6">
              <div className="w-20 h-20 bg-[#00F5D4] border-3 border-black rounded-full flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <span className="text-3xl">✉️</span>
              </div>

              <div>
                <span className="inline-block bg-[#FDFF00] border-2 border-black px-3 py-1 text-xs font-extrabold uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] mb-2">
                  Check Your Email
                </span>
                <h2 className="text-2xl font-extrabold uppercase text-black">Verification Link Sent</h2>
                <p className="text-xs font-medium text-neutral-700 mt-2">
                  We sent an activation link to <span className="font-bold text-[#FF6B35] underline">{registeredEmail}</span>.
                </p>
              </div>

              <button
                onClick={() => { window.location.href = '/login'; }}
                className="w-full py-3 bg-[#FF6B35] text-white font-extrabold uppercase border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
              >
                Proceed to Sign In
              </button>

              <div className="w-full">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || isLoading}
                  className="w-full py-2.5 bg-[#FDFF00] text-black font-extrabold uppercase border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] disabled:bg-neutral-100 disabled:text-neutral-400 disabled:shadow-none disabled:translate-x-[3px] disabled:translate-y-[3px] transition-all text-xs"
                >
                  {cooldown > 0 ? `Resend link in ${cooldown}s` : "Resend Verification Email ✉️"}
                </button>
                {resendStatus && (
                  <p className="text-[11px] font-bold text-neutral-700 bg-[#00F5D4]/10 p-2 border border-black mt-2">
                    {resendStatus}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Toggle Tabs */}
              <div className="flex gap-0 mb-6 border-2 border-black overflow-hidden shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <button
                  type="button"
                  onClick={() => { setIsSignIn(false); setError(""); }}
                  className={`flex-1 py-3 font-extrabold text-xs uppercase tracking-wider transition-all ${
                    !isSignIn ? "bg-[#00E5FF] text-black border-r-2 border-black" : "bg-white text-neutral-600 hover:bg-neutral-100"
                  }`}
                >
                  SIGN UP
                </button>
                <button
                  type="button"
                  onClick={() => { setIsSignIn(true); setError(""); }}
                  className={`flex-1 py-3 font-extrabold text-xs uppercase tracking-wider transition-all ${
                    isSignIn ? "bg-[#00E5FF] text-black border-l-2 border-black" : "bg-white text-neutral-600 hover:bg-neutral-100"
                  }`}
                >
                  LOG IN
                </button>
              </div>

              {error && (
                <div className="mb-4 text-xs font-extrabold text-red-600 bg-red-50 p-3 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  {error === "EMAIL_NOT_VERIFIED" ? (
                    <div className="flex flex-col gap-2">
                      <span className="text-left block">Your email is not verified yet. Please check your inbox or resend the verification email below.</span>
                      <button
                        type="button"
                        onClick={handleResendFromLogin}
                        disabled={cooldown > 0 || isLoading}
                        className="mt-1 py-1.5 bg-[#FDFF00] text-black font-extrabold text-[11px] uppercase border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] disabled:bg-neutral-100 disabled:text-neutral-400 disabled:shadow-none disabled:translate-x-[2px] disabled:translate-y-[2px] transition-all self-start px-3"
                      >
                        {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Email ✉️"}
                      </button>
                      {resendStatus && (
                        <p className="text-[10px] text-neutral-600 font-bold mt-1 text-left">{resendStatus}</p>
                      )}
                    </div>
                  ) : (
                    error
                  )}
                </div>
              )}

              {/* SIGN IN FORM */}
              {isSignIn ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Email Address</label>
                    <input
                      name="email"
                      type="email"
                      required
                      placeholder="youssef@example.com"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Password</label>
                    <input
                      name="password"
                      type="password"
                      required
                      placeholder="••••••••"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-4 mt-2 bg-[#00E5FF] text-black font-extrabold text-sm uppercase tracking-wider border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    {isLoading ? "Signing In..." : "Welcome Back 🐾"}
                  </button>
                </form>
              ) : (
                /* SIGN UP FORM */
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Username</label>
                    <input
                      name="username"
                      type="text"
                      required
                      placeholder="youssef_ahmed"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Full Name</label>
                    <input
                      name="name"
                      type="text"
                      required
                      placeholder="Youssef Ahmed"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Email Address</label>
                    <input
                      name="email"
                      type="email"
                      required
                      placeholder="youssef@example.com"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Phone Number</label>
                    <div className="flex gap-2">
                      <div className="flex items-center gap-1 bg-[#FDFF00] border-2 border-black px-3 font-extrabold text-xs text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        <span>🇪🇬 +20</span>
                      </div>
                      <input
                        name="phone"
                        type="tel"
                        placeholder="01012345678"
                        className="flex-1 p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Password</label>
                    <input
                      name="password"
                      type="password"
                      required
                      placeholder="••••••••"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-xs uppercase tracking-wider">Confirm Password</label>
                    <input
                      name="confirmPassword"
                      type="password"
                      required
                      placeholder="••••••••"
                      className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-4 mt-2 bg-[#FF6B35] text-white font-extrabold text-sm uppercase tracking-wider border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    {isLoading ? "Creating Account..." : "Create Account 🐾"}
                  </button>
                </form>
              )}

              {/* Social Login */}
              <div className="mt-6 pt-6 border-t-2 border-black text-center">
                <p className="font-extrabold text-xs uppercase text-neutral-500 mb-3">Or continue with</p>
                <div className="flex flex-col gap-2 items-center w-full">
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => setError("Google login failed")}
                    shape="rectangular"
                    theme="outline"
                  />
                  {process.env.NODE_ENV === "development" && (
                    <button
                      type="button"
                      onClick={() => handleGoogleSuccess({ credential: "mock_google_token" })}
                      className="w-full py-2 border-2 border-dashed border-[#FF6B35] text-[#FF6B35] font-extrabold text-xs uppercase hover:bg-[#FF6B35]/10 transition-colors"
                    >
                      Dev Bypass (Mock Google Login)
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}