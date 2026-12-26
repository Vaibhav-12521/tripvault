"use client";

import { useCallback, useState } from "react";

import type { ComponentType, HTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { GlassSlider } from "@/components/ui/glass-slider";
import { bend, LiquidGlass, type Band, type GlassShape } from "@/components/ui/liquid-glass";

export type NotchPosition = "top" | "bottom";

export interface NotchItemData {
  id: string;
  label: string;
  icon?: LucideIcon | ComponentType<{ className?: string }>;
  badge?: string;
  disabled?: boolean;
}

const NOTCH_ROUND = 22;
const NOTCH_FLARE = 16;

/** The whole frame with its notches as one piece of glass, so there are no joins between them. */
const frameShape: GlassShape = (box, layer) => {
  const root = layer.parentElement!;
  const panel = root.querySelector("[data-panel]")!.getBoundingClientRect();
  const framed = panel.left > box.left;
  // With no frame (phones) the opening runs just past the screen, so no edge light shows there.
  const gap = framed ? panel.left - box.left : -3;
  const round = framed ? 18 : 0;
  const W = box.width;
  const H = box.height;
  const [x0, x1, y0, y1] = [gap, W - gap, gap, H - gap];
  const bottom = layer.dataset.position === "bottom";
  const notches = [...root.querySelectorAll("[data-notch]")]
    .map((e) => e.getBoundingClientRect())
    .filter((n) => n.width)
    .map((n) => ({
      l: n.left - box.left,
      r: n.right - box.left,
      h: bottom ? box.bottom - n.top : n.bottom - box.top,
    }))
    .sort((a, b) => a.l - b.l);

  let at = [0, 0];
  let d = "";
  // Drawn for the top, then turned over for the bottom.
  const Y = (y: number) => (bottom ? H - y : y);
  const go = (x: number, y: number) => { d += `${d ? "L" : "M"}${x} ${Y(y)}`; at = [x, y]; };
  const turn = (cx: number, cy: number, x: number, y: number) => { d += bend(at[0], Y(at[1]), cx, Y(cy), x, Y(y)); at = [x, y]; };

  const first = notches[0];
  const last = notches.at(-1);
  const leftTop = first && first.l <= x0 + 1 ? first.h : y0;
  const rightTop = last && last.r >= x1 - 1 ? last.h : y0;
  go(x0, leftTop + round);
  turn(x0, leftTop, x0 + round, leftTop);
  for (const n of notches) {
    if (n.l > x0 + 1) {
      go(n.l - NOTCH_FLARE, y0);
      turn(n.l, y0, n.l, y0 + NOTCH_FLARE);
      go(n.l, n.h - NOTCH_ROUND);
      turn(n.l, n.h, n.l + NOTCH_ROUND, n.h);
    }
    if (n.r < x1 - 1) {
      go(n.r - NOTCH_ROUND, n.h);
      turn(n.r, n.h, n.r, n.h - NOTCH_ROUND);
      go(n.r, y0 + NOTCH_FLARE);
      turn(n.r, y0, n.r + NOTCH_FLARE, y0);
    }
  }
  go(x1 - round, rightTop);
  turn(x1, rightTop, x1, rightTop + round);
  go(x1, y1 - round);
  turn(x1, y1, x1 - round, y1);
  go(x0 + round, y1);
  turn(x0, y1, x0, y1 - round);
  return `M-40 -40H${W + 40}V${H + 40}H-40Z${d}Z`;
};

/** The strips along the screen edges that the frame's glass lies in, with room for what it bends into view. */
const frameBands = (box: DOMRect, layer: HTMLElement): Band[] => {
  const root = layer.parentElement!;
  const gap = Math.max(0, root.querySelector("[data-panel]")!.getBoundingClientRect().left - box.left);
  const bottom = layer.dataset.position === "bottom";
  const notch = Math.max(0, ...[...root.querySelectorAll("[data-notch]")].map((e) => e.getBoundingClientRect()).filter((n) => n.width).map((n) => (bottom ? box.bottom - n.top : n.bottom - box.top)));
  const spare = 32;
  const w = box.width;
  const deep = Math.ceil(notch) + spare; // the side with the notches
  const thin = gap ? gap + 18 + spare : 0; // the opposite side, with its rounded corners
  const side = gap + spare;
  const h = box.height - deep - thin;
  const main = { x: 0, y: bottom ? box.height - deep : 0, w, h: deep };
  if (!gap) return [main];
  const y = bottom ? thin : deep;
  return [main, { x: 0, y: bottom ? 0 : box.height - thin, w, h: thin }, { x: 0, y, w: side, h }, { x: w - side, y, w: side, h }];
};

export interface NotchNavProps extends HTMLAttributes<HTMLDivElement> {
  items: NotchItemData[];
  activeId?: string;
  defaultActiveId?: string;
  position?: NotchPosition;
  logo?: ReactNode;
  rightContent?: ReactNode;
  showLogo?: boolean;
  showRightContent?: boolean;
  children?: ReactNode;
  onActiveChange?: (id: string) => void;
}

export function NotchNav({
  items,
  activeId: controlledActiveId,
  defaultActiveId,
  position = "top",
  logo,
  rightContent,
  showLogo = true,
  showRightContent = true,
  children,
  onActiveChange,
  className,
  ...props
}: NotchNavProps) {
  const [internalActiveId, setInternalActiveId] = useState<string>(
    defaultActiveId || items[0]?.id || ""
  );

  const isBottom = position === "bottom";

  const activeId =
    controlledActiveId !== undefined
      ? controlledActiveId
      : internalActiveId;

  const handleSelect = useCallback(
    (id: string) => {
      if (controlledActiveId === undefined) {
        setInternalActiveId(id);
      }
      onActiveChange?.(id);
    },
    [controlledActiveId, onActiveChange]
  );

  return (
    <div
      className={cn(
        "fixed inset-x-0 top-0 h-dvh overflow-hidden scene p-0 md:p-2 transition-colors duration-200",
        className
      )}
      {...props}
    >
      <LiquidGlass shape={frameShape} bands={frameBands} watch="[data-notch]" data-position={position} className="z-45" />

      <div data-panel className="relative flex h-full w-full flex-col rounded-none md:rounded-2xl text-foreground antialiased transition-colors duration-200">
        {/* 1. Desktop Left Logo Notch */}
        {showLogo && logo && (
          <aside
            aria-label="Brand logo notch"
            data-notch
            className={cn(
              "hidden xl:flex absolute left-0 z-50 h-10 px-5 select-none transition-colors duration-200 text-zinc-950 dark:text-zinc-50",
              isBottom
                ? "bottom-0 rounded-tr-[24px] md:items-end"
                : "top-0 rounded-br-[24px] md:items-baseline"
            )}
          >
            <div className="flex items-center dark:text-zinc-50 text-zinc-950">
              {logo}
            </div>

          </aside>
        )}

        {/* 2. Center Menu Notch, at every screen size */}
        <header
          role="tablist"
            data-notch
          aria-orientation="horizontal"
          className={cn(
            "flex w-max absolute left-1/2 -translate-x-1/2 z-50 h-11 px-2 sm:px-4 text-zinc-950 dark:text-zinc-50 select-none transition-colors duration-200",
            isBottom
              ? "bottom-0 rounded-t-[24px] items-end"
              : "top-0 rounded-b-[24px] items-start"
          )}
        >
          <GlassSlider items={items} activeId={activeId} onSelect={handleSelect} />
        </header>

        {/* 3. Desktop Right Action Notch */}
        {showRightContent && rightContent && (
          <aside
            aria-label="User actions notch"
            data-notch
            className={cn(
              "hidden xl:flex absolute right-0 z-50 h-10 px-5 select-none transition-colors duration-200 text-zinc-950 dark:text-zinc-50",
              isBottom
                ? "bottom-0 rounded-tl-[24px] md:items-end"
                : "top-0 rounded-bl-[24px] md:items-start"
            )}
          >

            <div className="flex items-center dark:text-zinc-50 text-zinc-950">
              {rightContent}
            </div>
          </aside>
        )}

        {/* Scrollable Content Viewport */}
        <div
          className={cn(
            "relative w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-gutter:stable_both-edges] rounded-none md:rounded-2xl px-3 sm:px-4 lg:px-5",
            isBottom ? "pt-3 pb-17.5" : "pt-16 pb-8"
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
