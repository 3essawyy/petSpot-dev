"use client";

import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, KeyRound, X, User, PawPrint, Shield, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const [showChangePw, setShowChangePw] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmNewPw, setConfirmNewPw] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    if (newPw !== confirmNewPw) {
      setError("Passwords do not match");
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPw,
          new_password: newPw,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error("[CHANGE PASSWORD API ERROR]:", data);
        throw new Error(data.message || "Failed to change password");
      }

      setSuccess("Password changed successfully!");
      setCurrentPw("");
      setNewPw("");
      setConfirmNewPw("");
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "An error occurred";
      setError(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto w-full min-h-screen pb-16 font-sans text-[#261814]">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-[#FFF8F6] border-b-3 border-black px-4 md:px-6 py-4 flex items-center justify-between shadow-[0px_4px_0px_0px_rgba(0,0,0,1)] mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#FF6B35] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-white">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold uppercase tracking-tight">Account Profile</h1>
            <p className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider">Manage your PetSpot identity & security</p>
          </div>
        </div>

        <span className="bg-[#00E5FF] text-black border-2 border-black px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hidden sm:inline-block">
          Cairo & Giza 🇪🇬
        </span>
      </div>

      <div className="px-4 md:px-6 space-y-8">
        {/* Main User Card */}
        <div className="bg-white border-3 border-black p-6 md:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden">
          <div className="absolute top-4 right-4 hidden sm:flex items-center gap-1.5 bg-[#FDFF00] border-2 border-black px-3 py-1 text-xs font-extrabold uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Verified Pack Member</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <Avatar className="h-28 w-28 border-3 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-[#FF6B35]">
              <AvatarImage src={user.avatar_url || ""} alt={user.display_name} className="object-cover" />
              <AvatarFallback className="bg-[#FF6B35] text-white text-4xl font-extrabold uppercase">
                {user.display_name?.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight text-black">{user.display_name}</h2>
              <p className="text-sm font-bold text-neutral-700 bg-[#FFF8F6] border-2 border-black inline-block px-3 py-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                {user.email}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center bg-[#00E5FF] border-2 border-black px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <Shield className="w-3.5 h-3.5 mr-1" />
                  {user.account_type ? user.account_type.replace('_', ' ') : 'Pet Owner'}
                </span>

                {user.phone && (
                  <span className="inline-flex items-center bg-[#FDFF00] border-2 border-black px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    🇪🇬 {user.phone}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Grid */}
        <div className="space-y-4">
          <h3 className="text-lg font-extrabold uppercase tracking-wider text-black border-b-3 border-black pb-2 flex items-center gap-2">
            <span>Quick Actions</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => router.push("/pets")}
              className="w-full flex items-center justify-center gap-2 py-4 px-4 bg-[#FDFF00] text-black font-extrabold text-xs uppercase tracking-wider border-3 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:bg-[#f6f800] transition-all"
            >
              <PawPrint className="w-4 h-4" />
              My Pet Pack
            </button>

            <button
              type="button"
              onClick={() => {
                setError("");
                setSuccess("");
                setShowChangePw(true);
              }}
              className="w-full flex items-center justify-center gap-2 py-4 px-4 bg-[#00E5FF] text-black font-extrabold text-xs uppercase tracking-wider border-3 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:bg-[#00d0e8] transition-all"
            >
              <KeyRound className="w-4 h-4" />
              Change Password
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-4 px-4 bg-[#FF007A] text-white font-extrabold text-xs uppercase tracking-wider border-3 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:bg-[#e0006b] transition-all"
            >
              <LogOut className="w-4 h-4" />
              Log Out
            </button>
          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      {showChangePw && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border-3 border-black w-full max-w-md p-6 md:p-8 relative shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <button
              onClick={() => setShowChangePw(false)}
              className="absolute top-4 right-4 text-black hover:bg-neutral-100 p-1 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-6 border-b-3 border-black pb-3">
              <KeyRound className="w-6 h-6 text-[#FF6B35]" />
              <h2 className="text-xl font-extrabold uppercase tracking-tight text-black">Change Password</h2>
            </div>

            {error && (
              <div className="mb-4 text-xs font-extrabold text-red-600 bg-red-50 p-3 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                {error}
              </div>
            )}

            {success && (
              <div className="mb-4 text-xs font-extrabold text-green-700 bg-green-50 p-3 border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                {success}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1">
                <label className="font-extrabold text-xs uppercase tracking-wider">Current Password</label>
                <input
                  type="password"
                  name="current_password"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  required
                  placeholder="Enter current password"
                  className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-xs uppercase tracking-wider">New Password</label>
                <input
                  type="password"
                  name="new_password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  required
                  placeholder="Enter new password"
                  className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-xs uppercase tracking-wider">Confirm New Password</label>
                <input
                  type="password"
                  name="confirm_new_password"
                  value={confirmNewPw}
                  onChange={(e) => setConfirmNewPw(e.target.value)}
                  required
                  placeholder="Confirm new password"
                  className="w-full p-3 bg-[#FFF8F6] border-2 border-black font-medium text-sm focus:bg-white outline-none"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t-2 border-black mt-6">
                <button
                  type="button"
                  onClick={() => setShowChangePw(false)}
                  className="px-4 py-2 bg-white text-black font-extrabold text-xs uppercase border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[#FF6B35] text-white font-extrabold text-xs uppercase border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  {isSubmitting ? "Updating..." : "Update Password 🐾"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

