import { useEffect, useRef } from "react";
import { House, LogOut, Luggage, Map, User } from "lucide-react";

import { toast, Toasts } from "@/components/app/ui";
import { NotchNav, type NotchItemData } from "@/components/ui/adaptive-notch-navigation-bar";
import { go, useRoute } from "@/lib/route";
import { Home } from "@/pages/home";
import { Profile } from "@/pages/profile";
import { TripDetails, Trips } from "@/pages/trips";

const NAV_ITEMS: NotchItemData[] = [
  { id: "home", label: "Home", icon: House },
  { id: "trips", label: "Trips", icon: Luggage },
  { id: "profile", label: "Profile", icon: User },
];

export default function App() {
  const { page, id } = useRoute();
  const active = NAV_ITEMS.some((n) => n.id === page) ? page : "home";
  const top = useRef<HTMLElement>(null);
  const place = `${active}/${id}`;
  useEffect(() => {
    top.current!.parentElement!.scrollTop = 0;
    document.title = `${NAV_ITEMS.find((n) => n.id === active)!.label} · TripVault`;
  }, [place, active]);

  return (
    <>
      <NotchNav
        items={NAV_ITEMS}
        activeId={active}
        onActiveChange={go}
        logo={
          <div className="flex h-8.5 items-center gap-2">
            <div className="glass-drop flex size-7 items-center justify-center rounded-[10px]"><Map className="size-4" /></div>
            <span className="hidden text-sm font-bold tracking-tight sm:inline">TripVault</span>
          </div>
        }
        rightContent={
          <button type="button" aria-label="Sign out" onClick={() => toast("Signing out works once accounts are connected.")} className="flex h-8.5 items-center gap-1.5 rounded-full px-1 text-xs font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            <span className="hidden sm:inline">Sign out</span><LogOut className="size-4 sm:size-3.5" />
          </button>
        }
      >
        <main ref={top} key={place} className="mx-auto w-full max-w-6xl">
          {active === "home" && <Home />}
          {active === "trips" && (id ? <TripDetails id={id} /> : <Trips />)}
          {active === "profile" && <Profile />}
        </main>
      </NotchNav>
      <Toasts />
    </>
  );
}
