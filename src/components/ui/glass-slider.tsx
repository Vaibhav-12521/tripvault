"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from "framer-motion";

import { bend, LiquidGlass, type GlassShape } from "@/components/ui/liquid-glass";
import type { NotchItemData } from "@/components/ui/adaptive-notch-navigation-bar";
import { cn } from "@/lib/utils";

// Untransformed size: the lens is drawn once and then only moved and scaled.
const pill: GlassShape = (_, { offsetWidth: w, offsetHeight: h }) => {
  const r = h / 2;
  return `M${r} 0H${w - r}${bend(w - r, 0, w, 0, w, r)}${bend(w, r, w, h, w - r, h)}H${r}${bend(r, h, 0, h, 0, r)}${bend(0, r, 0, 0, r, 0)}Z`;
};

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
/** Past either end the glass follows less and less. */
const resist = (at: number, max: number) => {
  const over = at - clamp(at, max);
  return clamp(at, max) + (Math.sign(over) * Math.abs(over) * 0.3) / (1 + Math.abs(over));
};

export interface GlassSliderProps {
  items: NotchItemData[];
  activeId: string;
  onSelect: (id: string) => void;
}

/** Tabs under a drop of liquid glass that can be tapped, dragged or flicked from one to the next. */
export function GlassSlider({ items, activeId, onSelect }: GlassSliderProps) {
  const rail = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const max = items.length - 1;
  const active = Math.max(0, items.findIndex((i) => i.id === activeId));

  // Places are counted in tabs, not pixels: every tab is as wide as the glass.
  const at = useMotionValue(active);
  const reach = useMotionValue(0); // from the finger to the middle of the glass
  const held = useMotionValue(0); // 0 resting, 1 lifted
  const speed = useVelocity(at);
  const stretch = useSpring(useTransform(speed, (v) => (still ? 0 : Math.min(Math.abs(v) / 14, 1) * 0.2)), { stiffness: 500, damping: 34 });

  const x = useTransform(at, (n) => `${n * 100}%`);
  const y = useTransform(held, (h) => h * 2);
  const scaleX = useTransform(() => 1 + (still ? 0 : held.get() * 0.12) + stretch.get());
  const scaleY = useTransform(() => 1 + (still ? 0 : held.get() * 0.16) - stretch.get() * 0.6);
  const resting = useTransform(held, (h) => 1 - h * 0.85);
  const lens = useTransform(held, (h) => (h < 0.02 ? "hidden" : "visible"));

  const drag = useRef<{ id: number; from: number; finger: number; moved: boolean; trail: { t: number; at: number }[] } | null>(null);
  const [over, setOver] = useState<number | null>(null);

  const spring = (duration: number, bounce = 0) => (still ? { duration: 0 } : ({ type: "spring", duration, bounce } as const));
  const settle = (to: number, bounce = 0) => { animate(at, to, spring(0.42, bounce)); };

  useEffect(() => { if (!drag.current) settle(active, 0.15); }, [active]);

  const follow = () => {
    const d = drag.current;
    if (!d) return;
    at.set(resist(d.finger + reach.get(), max));
    setOver(Math.round(clamp(at.get(), max)));
  };
  const fingerAt = (e: { clientX: number }) => {
    const box = rail.current!.getBoundingClientRect();
    return ((e.clientX - box.left) / box.width) * items.length - 0.5;
  };

  const press = (e: PointerEvent) => {
    if (drag.current || e.button !== 0) return;
    rail.current!.setPointerCapture(e.pointerId);
    at.stop();
    const finger = fingerAt(e);
    drag.current = { id: e.pointerId, from: e.clientX, finger, moved: false, trail: [{ t: e.timeStamp, at: finger }] };
    reach.jump(at.get() - finger);
    animate(held, 1, spring(0.25));
    // Pressed beside the glass: it comes to the finger. Pressed on it: it stays where it was grabbed.
    if (Math.abs(reach.get()) > 0.5) animate(reach, 0, { ...spring(0.3), onUpdate: follow });
    setOver(Math.round(clamp(finger, max)));
  };
  const slide = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.from) < 5) return;
    d.moved = true;
    d.finger = fingerAt(e);
    // Browsers bundle quick movements into one event; the bundle has every step.
    const steps = e.nativeEvent.getCoalescedEvents?.() ?? [];
    d.trail.push(...(steps.length ? steps : [e]).map((s) => ({ t: s.timeStamp, at: fingerAt(s) })));
    d.trail = d.trail.filter((p) => e.timeStamp - p.t < 100);
    follow();
  };
  const release = (e: PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    reach.stop();
    setOver(null);
    animate(held, 0, spring(0.45));
    // A flick carries on in the direction it was going, up to one more tab.
    // Speed over the last tenth of a second, in tabs per second; a finger that paused has none.
    const recent = d.trail.filter((p) => e.timeStamp - p.t < 100);
    const span = recent.length > 1 ? e.timeStamp - recent[0].t : 0;
    const flick = span ? ((recent.at(-1)!.at - recent[0].at) / span) * 1000 : 0;
    const carry = Math.max(-0.9, Math.min(0.9, flick * 0.1));
    const to = Math.round(clamp(d.moved ? at.get() + carry : d.finger, max));
    const go = cancelled || items[to].disabled ? active : to;
    settle(go, d.moved ? 0.25 : 0.15);
    if (go !== active) onSelect(items[go].id);
  };

  const place = { x, y, scaleX, scaleY, width: `${100 / items.length}%` };
  return (
    <div
      ref={rail}
      onPointerDown={press}
      onPointerMove={slide}
      onPointerUp={release}
      onPointerCancel={(e) => release(e, true)}
      onLostPointerCapture={(e) => release(e, true)}
      className="relative grid touch-none auto-cols-fr grid-flow-col select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]"
    >
      <motion.span aria-hidden="true" style={{ ...place, opacity: resting }} className="glass-drop absolute inset-y-0 left-0 rounded-full" />
      {items.map(({ id, label, icon: Icon, badge, disabled }, i) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === activeId}
          disabled={disabled}
          // Fingers and mice are handled above; this is for keyboards and screen readers.
          onClick={(e) => { if (e.detail === 0) onSelect(id); }}
          className={cn(
            "relative flex h-9 items-center justify-center gap-1.5 rounded-full px-2.5 max-[389px]:px-3.5 text-[13px] leading-none font-semibold outline-none transition-colors duration-150 sm:gap-2 sm:px-4 sm:text-sm",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            (over ?? active) === i ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            disabled && "pointer-events-none opacity-40"
          )}
        >
          <span className={cn("flex items-center gap-1.5 transition-transform duration-200 ease-out sm:gap-2", over === i && "motion-safe:scale-108")}>
            {Icon && <Icon className="size-4 shrink-0 max-[389px]:size-5" />}
            {/* On the narrowest phones the icons stand alone, leaving room beside the bar. */}
            <span className={cn(Icon && "max-[389px]:sr-only")}>{label}</span>
          </span>
          {badge && <span className="rounded-full bg-[var(--drop-low)] px-1.5 py-0.5 text-[10px] font-bold">{badge}</span>}
        </button>
      ))}
      {/* Lifted, the glass is clear and lies over the labels, bending them at its edge. */}
      <motion.span
        aria-hidden="true"
        data-lens
        style={{ ...place, visibility: lens, "--held": held } as never}
        className="pointer-events-none absolute inset-y-0 left-0 [--glass-body:linear-gradient(rgb(255_255_255/0.16),rgb(255_255_255/0.04))] [&_[data-pane]]:backdrop-blur-none [&_[data-pane]]:opacity-(--held) [&_svg]:opacity-(--held)"
      >
        <LiquidGlass shape={pill} depth={10} strength={7} blur={0} />
      </motion.span>
    </div>
  );
}
