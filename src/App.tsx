import { useEffect, useRef } from "react";
import { House, Luggage, User } from "lucide-react";

import { Toasts } from "@/components/app/ui";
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
    document.title = `${NAV_ITEMS.find((n) => n.id === active)!.label}, TripVault`;
  }, [place, active]);

  // The panel under the mouse catches the light where the mouse is.
  useEffect(() => {
    const light = (e: PointerEvent) => {
      const panel = e.pointerType === "mouse" && (e.target as Element).closest<HTMLElement>(".glass-lit");
      if (!panel) return;
      const box = panel.getBoundingClientRect();
      panel.style.setProperty("--mx", `${e.clientX - box.left}px`);
      panel.style.setProperty("--my", `${e.clientY - box.top}px`);
    };
    document.addEventListener("pointermove", light, { passive: true });
    return () => document.removeEventListener("pointermove", light);
  }, []);

  return (
    <>
      <NotchNav
        items={NAV_ITEMS}
        activeId={active}
        onActiveChange={go}
      >
        <main ref={top} key={place} className="page mx-auto w-full max-w-[1800px]">
          {active === "home" && <Home />}
          {active === "trips" && (id ? <TripDetails id={id} /> : <Trips />)}
          {active === "profile" && <Profile />}
        </main>
      </NotchNav>
      <Toasts />
    </>
  );
}
