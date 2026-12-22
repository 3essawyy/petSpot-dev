"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Dog, HeartHandshake, MessageSquare, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserMenu } from "./UserMenu";

const navigation = [
  { name: "Social Feed", href: "/feed", icon: Home },
  { name: "Match Deck", href: "/matchmaking", icon: HeartHandshake, badge: "HOT" },
  { name: "My Pets", href: "/pets", icon: Dog },
  { name: "Messages", href: "/messages", icon: MessageSquare },
  { name: "Profile", href: "/profile", icon: User },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:w-64 flex-col border-r-3 border-black bg-white dark:bg-neutral-900 h-screen sticky top-0 z-40">
      {/* Brand Header */}
      <div className="flex h-20 items-center px-6 border-b-2 border-black dark:border-white">
        <Link href="/feed" className="flex items-center gap-3 text-black dark:text-white hover:opacity-90 transition-all">
          <div className="p-1.5 bg-[#FF6B35] border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] rounded-md">
            <img src="/logo2.png" alt="PetSpot Logo" className="h-7 w-7 object-contain" />
          </div>
          <span className="font-playwrite text-2xl font-bold tracking-tight text-black dark:text-white">PetSpot</span>
        </Link>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-2 px-4 py-6 overflow-y-auto">
        {navigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "group flex items-center justify-between px-4 py-3 text-sm font-bold rounded-md border-2 border-black transition-all duration-100",
                isActive
                  ? "bg-[#FDFF00] text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] translate-x-[-1px] translate-y-[-1px]"
                  : "bg-white text-black hover:bg-neutral-100 dark:bg-neutral-800 dark:text-white dark:border-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
              )}
            >
              <div className="flex items-center gap-3">
                <item.icon
                  className={cn(
                    "h-5 w-5 stroke-[2.5]",
                    isActive ? "text-black" : "text-black dark:text-white"
                  )}
                  aria-hidden="true"
                />
                <span>{item.name}</span>
              </div>
              {item.badge && (
                <span className="bg-[#FF007A] text-white text-[10px] font-extrabold px-1.5 py-0.5 border border-black shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] uppercase">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Menu Area */}
      <div className="p-4 border-t-2 border-black dark:border-white mt-auto bg-neutral-50 dark:bg-neutral-900">
        <UserMenu />
      </div>
    </aside>
  );
}

