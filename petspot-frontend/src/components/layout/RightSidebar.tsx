"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";

export function RightSidebar() {
  return (
    <aside className="hidden lg:flex w-80 flex-col border-l border-white/10 bg-background/50 backdrop-blur-xl h-screen sticky top-0">
      <ScrollArea className="flex-1 px-6 py-6">
        {/* Active Pet Context Placeholder */}
        <div className="mb-8 bg-white/5 rounded-2xl p-4 border border-white/10">
          <h3 className="font-semibold text-sm mb-3 text-muted-foreground">Active Pet</h3>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
              ?
            </div>
            <div>
              <p className="text-sm font-medium">Select a pet</p>
              <p className="text-xs text-muted-foreground">to post & interact</p>
            </div>
          </div>
          <Button variant="outline" className="w-full mt-4 border-white/10 bg-white/5 hover:bg-white/10 text-xs">
            Switch Pet
          </Button>
        </div>

        {/* Trending Communities Placeholder */}
        <div>
          <h3 className="font-semibold text-sm mb-4 text-muted-foreground">Trending Communities</h3>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-lg bg-white/10 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium">#GoldenRetrievers</p>
                  <p className="text-xs text-muted-foreground">1.2k posts today</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </ScrollArea>
    </aside>
  );
}
