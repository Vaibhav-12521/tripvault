"use client";

import { useId, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** The outline of a piece of glass, in pixels, for a box of the given size. */
export type GlassShape = (box: DOMRect, layer: HTMLElement) => string;

export interface Band { x: number; y: number; w: number; h: number }

/** The same outline measured from another corner. Outlines use absolute M, L, H, V, C and Z only. */
const shift = (d: string, dx: number, dy: number) =>
  dx || dy
    ? d.replace(/([MLHVC])([^MLHVCZ]*)/g, (_, c: string, n: string) =>
        c + n.trim().split(/\s+/).map((v, i) => +v - (c === "H" ? dx : c === "V" ? dy : i % 2 ? dy : dx)).join(" "))
    : d;

/** One corner that eases into its curve, so light runs along it without a kink. */
export function bend(x0: number, y0: number, cx: number, cy: number, x: number, y: number) {
  const k = 0.6;
  return `C${x0 + (cx - x0) * k} ${y0 + (cy - y0) * k} ${x + (cx - x) * k} ${y + (cy - y) * k} ${x} ${y}`;
}

// Only Chromium can bend what is behind an element. Elsewhere the glass is clear and lightly blurred.
const canBend = () =>
  !!(navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.some(
    (b) => b.brand === "Chromium"
  );

const STEP = 2; // the lens map is drawn at half size; it is smooth, so nothing is lost

/** A picture of the lens: red and green say how far each pixel looks sideways and up or down. */
function lensMap(path: string, width: number, height: number, depth: number) {
  const w = Math.ceil(width / STEP);
  const h = Math.ceil(height / STEP);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.filter = `blur(${depth / STEP / 2}px)`;
  g.scale(1 / STEP, 1 / STEP);
  g.fill(new Path2D(path), "evenodd");
  const a = g.getImageData(0, 0, w, h).data;
  const map = new ImageData(w, h);
  const at = (x: number, y: number) =>
    a[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4 + 3];
  const gain = (depth / STEP) * 0.32;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      map.data[i] = 128 + (at(x + 1, y) - at(x - 1, y)) * gain;
      map.data[i + 1] = 128 + (at(x, y + 1) - at(x, y - 1)) * gain;
      map.data[i + 2] = 128;
      map.data[i + 3] = 255;
    }
  g.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export interface LiquidGlassProps {
  shape: GlassShape;
  /** How far in from the edge the glass curves, in pixels. */
  depth?: number;
  /** How strongly the edge bends what is behind it, in pixels. */
  strength?: number;
  /** How frosted the glass is, in pixels. */
  blur?: number;
  /**
   * Up to four parts of the box that hold all of the glass. The browser redraws a whole lens whenever anything
   * moves behind it, so a large box with glass only along its edges needs this to stay smooth.
   */
  bands?: (box: DOMRect, layer: HTMLElement) => Band[];
  /** Other elements whose size the outline depends on. */
  watch?: string;
  className?: string;
  "data-position"?: string;
}

/** A sheet of clear glass that fills its parent, sits behind the parent's content and bends what is behind it. */
export function LiquidGlass({ shape, depth = 18, strength = 70, blur = 1.5, bands, watch, className, ...data }: LiquidGlassProps) {
  const id = "glass" + useId().replace(/\W/g, "");
  const layer = useRef<HTMLDivElement>(null);
  const last = useRef("");

  useLayoutEffect(() => {
    const el = layer.current!;
    const panes = [...el.querySelectorAll<HTMLElement>("[data-pane]")];
    const images = el.querySelectorAll("feImage");
    let timer = 0;
    const draw = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const d = shape(box, el);
      if (d === last.current) return;
      last.current = d;
      el.querySelectorAll("[data-outline]").forEach((p) => p.setAttribute("d", d));
      // offsetWidth is the size before any scaling
      const parts = bands?.(box, el) ?? [{ x: 0, y: 0, w: el.offsetWidth, h: el.offsetHeight }];
      panes.forEach((pane, i) => {
        const part = parts[i];
        pane.style.display = part ? "" : "none";
        if (!part) return;
        Object.assign(pane.style, { left: `${part.x}px`, top: `${part.y}px`, width: `${part.w}px`, height: `${part.h}px` });
        pane.style.clipPath = `path(evenodd, "${shift(d, part.x, part.y)}")`;
      });
      if (!canBend()) return;
      clearTimeout(timer);
      timer = window.setTimeout(
        () =>
          parts.forEach(({ x, y, w, h }, i) => {
            images[i].setAttribute("href", lensMap(shift(d, x, y), w, h, depth));
            images[i].setAttribute("width", String(w));
            images[i].setAttribute("height", String(h));
            panes[i].style.backdropFilter = `blur(${blur}px) url(#${id}${i}) saturate(1.35) brightness(var(--glass-lift))`;
          }),
        panes[0].style.backdropFilter ? 40 : 0
      );
    };
    draw();
    const sizes = new ResizeObserver(draw);
    sizes.observe(el);
    if (watch) el.parentElement!.querySelectorAll(watch).forEach((e) => sizes.observe(e));
    return () => {
      sizes.disconnect();
      if (timer) { clearTimeout(timer); last.current = ""; }
    };
  });

  const parts = bands ? [0, 1, 2, 3] : [0];
  // Each colour bends by a slightly different amount, which gives real glass its faint coloured fringe.
  const colours = [
    ["r", strength * 1.08, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["g", strength, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["b", strength * 0.92, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"],
  ] as const;

  return (
    <div ref={layer} aria-hidden="true" {...data} className={cn("pointer-events-none absolute inset-0", className)}>
      {parts.map((i) => <div key={i} data-pane className="absolute bg-[image:var(--glass-body)] backdrop-blur-md" />)}
      <svg className="absolute inset-0 size-full overflow-visible">
        {parts.map((i) => (
          <filter key={i} id={id + i} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage x="0" y="0" preserveAspectRatio="none" result="lens" />
            {colours.map(([name, scale, only]) => [
              <feDisplacementMap key={name} in="SourceGraphic" in2="lens" scale={scale} xChannelSelector="R" yChannelSelector="G" result={name} />,
              <feColorMatrix key={name + "only"} in={name} values={only} result={name + "1"} />,
            ])}
            <feBlend in="r1" in2="g1" mode="screen" result="rg" />
            <feBlend in="rg" in2="b1" mode="screen" />
          </filter>
        ))}
        <linearGradient id={id + "rim"} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="210" y2="120" spreadMethod="reflect">
          <stop offset="0" stopColor="var(--glass-edge)" />
          <stop offset=".55" stopColor="var(--glass-edge)" stopOpacity=".35" />
          <stop offset="1" stopColor="var(--glass-edge)" stopOpacity=".8" />
        </linearGradient>
        <clipPath id={id + "in"}>
          <path data-outline clipRule="evenodd" />
        </clipPath>
        <path data-outline fill="none" stroke="var(--glass-shadow)" strokeWidth="1" className="[filter:drop-shadow(0_5px_9px_var(--glass-shadow))]" />
        <g clipPath={`url(#${id}in)`} fill="none">
          <path data-outline stroke="var(--glass-glow)" strokeWidth="9" className="blur-[3px]" />
          <path data-outline stroke={`url(#${id}rim)`} strokeWidth="2.6" />
        </g>
      </svg>
    </div>
  );
}
