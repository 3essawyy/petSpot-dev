import Link from "next/link";
import { cookies } from "next/headers";
import { Sparkles, ArrowRight, ShieldCheck, Heart, Rss, Stethoscope } from "lucide-react";

export default async function LandingPage() {
  const cookieStore = await cookies();
  const isLoggedIn = cookieStore.has('access_token');

  return (
    <div className="min-h-screen bg-[#FFF8F6] text-[#261814] font-sans selection:bg-[#00E5FF]">
      {/* Top Navbar */}
      <nav className="fixed top-0 right-0 left-0 h-20 z-50 bg-white border-b-3 border-black flex items-center justify-between px-4 md:px-10 w-full shadow-[0px_4px_0px_0px_rgba(0,0,0,1)]">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo2.png" alt="PetSpot Logo" className="h-10 w-10 object-contain p-1 bg-[#FF6B35] border-2 border-black rounded-md shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" />
            <span className="font-playwrite text-2xl font-bold tracking-tight text-black">PetSpot</span>
          </Link>

          <div className="hidden md:flex gap-6">
            <Link href="/" className="text-black font-extrabold border-b-2 border-black py-1 text-sm uppercase tracking-wider">
              Home
            </Link>
            <Link href="/feed" className="text-neutral-700 font-bold hover:text-black transition-colors text-sm uppercase tracking-wider">
              Social Feed
            </Link>
            <Link href="/matchmaking" className="text-neutral-700 font-bold hover:text-black transition-colors text-sm uppercase tracking-wider">
              Match Deck
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isLoggedIn ? (
            <Link
              href="/pets"
              className="bg-[#00E5FF] text-black border-2 border-black px-5 py-2 font-extrabold text-xs uppercase tracking-wider shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            >
              Dashboard 🐾
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-block border-2 border-black px-4 py-2 bg-white text-black font-extrabold text-xs uppercase tracking-wider shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="bg-[#FF6B35] text-white border-2 border-black px-5 py-2 font-extrabold text-xs uppercase tracking-wider shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] transition-all"
              >
                Join Pack
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <header className="pt-28 pb-20 md:pt-40 md:pb-32 relative overflow-hidden bg-[#FF6B35] border-b-3 border-black">
        <div className="max-w-[1160px] mx-auto px-4 md:px-10 relative z-10 flex flex-col items-center text-center">
          <span className="bg-[#00E5FF] text-black border-2 border-black px-4 py-1.5 mb-6 font-extrabold text-xs uppercase tracking-widest shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
            LIVE IN CAIRO & GIZA 🇪🇬
          </span>

          <h1 className="font-playwrite text-6xl md:text-8xl text-white mb-4 drop-shadow-[4px_4px_0px_rgba(0,0,0,1)]">
            PetSpot
          </h1>

          <p className="font-sans font-extrabold text-2xl md:text-4xl max-w-3xl text-black mb-10 uppercase tracking-tight leading-tight">
            Egypt&apos;s #1 Social &amp; Matchmaking <br className="hidden md:block" /> Hub for Pets
          </p>

          <Link
            href={isLoggedIn ? "/pets" : "/signup"}
            className="bg-[#FDFF00] text-black border-3 border-black px-10 py-5 text-xl font-extrabold uppercase tracking-wider shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[-4px] hover:translate-y-[-4px] hover:shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer inline-block"
          >
            {isLoggedIn ? "Go to Dashboard 🐾" : "Join the Pack 🐾"}
          </Link>

          {/* Floating Sticker Cards */}
          <div className="absolute top-16 left-6 hidden lg:block rotate-[-6deg]">
            <div className="bg-white p-2 border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-48">
              <img
                src="https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=300&q=80"
                alt="Simo"
                className="w-full aspect-square object-cover border-2 border-black"
              />
              <div className="p-2 text-left">
                <p className="font-extrabold text-sm text-black">Simo, 2y</p>
                <span className="text-[10px] uppercase font-extrabold text-[#FF007A] bg-[#FF007A]/10 px-1 border border-black">Top Match</span>
              </div>
            </div>
          </div>

          <div className="absolute bottom-16 right-12 hidden lg:block rotate-[8deg]">
            <div className="bg-[#00E5FF] p-2 border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-56">
              <img
                src="https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=300&q=80"
                alt="Cleo"
                className="w-full aspect-square object-cover border-2 border-black"
              />
              <div className="p-2 text-left bg-white border-t-2 border-black mt-2">
                <p className="font-extrabold text-sm text-black">Cleo, 4y</p>
                <p className="text-[10px] font-bold text-neutral-600">Zamalek, Cairo</p>
              </div>
            </div>
          </div>

          <div className="absolute top-32 right-32 hidden xl:block rotate-[4deg]">
            <div className="bg-[#FDFF00] p-3 border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-40 text-black">
              <Sparkles className="w-8 h-8 mb-1" />
              <p className="font-extrabold text-xs uppercase leading-tight">100% Verified Profiles</p>
            </div>
          </div>
        </div>
      </header>

      {/* Value Props Section */}
      <section className="py-20 px-4 md:px-10 bg-[#FFF8F6]">
        <div className="max-w-[1160px] mx-auto">
          <h2 className="text-3xl md:text-5xl font-extrabold text-center mb-16 uppercase tracking-tight">
            Built for the <span className="bg-[#00E5FF] border-2 border-black px-3 py-0.5">Cairo Pet Fam</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Social Feed Card */}
            <div className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform">
              <div>
                <div className="w-14 h-14 bg-[#FF6B35] border-2 border-black flex items-center justify-center mb-6 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-white">
                  <span className="text-2xl font-bold">📱</span>
                </div>
                <h3 className="text-xl font-extrabold uppercase mb-3">Social Feed</h3>
                <p className="text-sm font-medium text-neutral-700 mb-6 leading-relaxed">
                  Connect with local pet owners in Cairo and beyond. Share updates, photos, and find walking groups.
                </p>
              </div>
              <Link href="/feed" className="border-t-2 border-black pt-4 flex items-center justify-between font-extrabold text-xs uppercase tracking-wider text-black hover:text-[#FF6B35]">
                <span>Explore Cairo Pets</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Match Deck Card */}
            <div className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform">
              <div>
                <div className="w-14 h-14 bg-[#FF007A] border-2 border-black flex items-center justify-center mb-6 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-white">
                  <Heart className="w-7 h-7 fill-white" />
                </div>
                <h3 className="text-xl font-extrabold uppercase mb-3">Match Deck</h3>
                <p className="text-sm font-medium text-neutral-700 mb-6 leading-relaxed">
                  Find the perfect playdate for your pet based on temperament, size, and location.
                </p>
              </div>
              <Link href="/matchmaking" className="border-t-2 border-black pt-4 flex items-center justify-between font-extrabold text-xs uppercase tracking-wider text-black hover:text-[#FF007A]">
                <span>Find Playdates</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Vets & Services Card */}
            <div className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] p-6 flex flex-col justify-between hover:-translate-y-1 transition-transform">
              <div>
                <div className="w-14 h-14 bg-[#00E5FF] border-2 border-black flex items-center justify-center mb-6 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-black">
                  <span className="text-2xl font-bold">🩺</span>
                </div>
                <h3 className="text-xl font-extrabold uppercase mb-3">Vets & Services</h3>
                <p className="text-sm font-medium text-neutral-700 mb-6 leading-relaxed">
                  Access verified local pet care. From emergency 24/7 vets in New Cairo to top groomers in Maadi.
                </p>
              </div>
              <Link href="/pets" className="border-t-2 border-black pt-4 flex items-center justify-between font-extrabold text-xs uppercase tracking-wider text-black hover:text-[#00E5FF]">
                <span>View Directory</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Footer Section */}
      <section className="py-20 bg-[#FDFF00] border-t-3 border-black text-center px-4">
        <div className="max-w-2xl mx-auto flex flex-col items-center gap-6">
          <h2 className="text-4xl md:text-5xl font-extrabold uppercase tracking-tight text-black">
            Ready to join the pack?
          </h2>
          <p className="text-base font-bold text-neutral-800 max-w-lg">
            Create your pet&apos;s profile today and start connecting with thousands of local pet owners across Egypt.
          </p>
          <Link
            href={isLoggedIn ? "/pets" : "/signup"}
            className="bg-[#FF6B35] text-white border-3 border-black px-8 py-4 font-extrabold text-lg uppercase tracking-wider shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            {isLoggedIn ? "Go to Dashboard 🐾" : "Create Free Account 🐾"}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t-3 border-black py-8 px-4 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2">
            <img src="/logo2.png" alt="PetSpot Logo" className="h-6 w-6 object-contain" />
            <span className="font-playwrite text-xl font-bold text-black">PetSpot</span>
          </div>
          <p className="text-xs font-bold text-neutral-600">
            © {new Date().getFullYear()} PetSpot Egypt. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
