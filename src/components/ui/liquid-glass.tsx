"use client";

import { useId, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** The outline of a piece of glass, in pixels, for a box of the given size. */
export type GlassShape = (box: DOMRect, layer: HTMLElement) => string;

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
  /** Other elements whose size the outline depends on. */
  watch?: string;
  className?: string;
  "data-position"?: string;
}

/** A sheet of clear glass that fills its parent, sits behind the parent's content and bends what is behind it. */
export function LiquidGlass({ shape, depth = 18, strength = 70, watch, className, ...data }: LiquidGlassProps) {
  const id = "glass" + useId().replace(/\W/g, "");
  const layer = useRef<HTMLDivElement>(null);
  const last = useRef("");

  useLayoutEffect(() => {
    const el = layer.current!;
    const pane = el.querySelector<HTMLElement>("[data-pane]")!;
    const image = el.querySelector("feImage")!;
    let timer = 0;
    const draw = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const d = shape(box, el);
      if (d === last.current) return;
      last.current = d;
      pane.style.clipPath = `path(evenodd, "${d}")`;
      el.querySelectorAll("[data-outline]").forEach((p) => p.setAttribute("d", d));
      if (!canBend()) return;
      clearTimeout(timer);
      timer = window.setTimeout(
        () => {
          image.setAttribute("href", lensMap(d, box.width, box.height, depth));
          image.setAttribute("width", String(box.width));
          image.setAttribute("height", String(box.height));
          pane.style.backdropFilter = `blur(1.5px) url(#${id}) saturate(1.35) brightness(var(--glass-lift))`;
        },
        pane.style.backdropFilter ? 40 : 0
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

  // Each colour bends by a slightly different amount, which gives real glass its faint coloured fringe.
  const colours = [
    ["r", strength * 1.08, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["g", strength, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["b", strength * 0.92, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"],
  ] as const;

  return (
    <div ref={layer} aria-hidden="true" {...data} className={cn("pointer-events-none absolute inset-0", className)}>
      <div data-pane className="absolute inset-0 bg-[image:var(--glass-body)] backdrop-blur-md" />
      <svg className="absolute inset-0 size-full overflow-visible">
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage x="0" y="0" preserveAspectRatio="none" result="lens" />
          {colours.map(([name, scale, only]) => [
            <feDisplacementMap key={name} in="SourceGraphic" in2="lens" scale={scale} xChannelSelector="R" yChannelSelector="G" result={name} />,
            <feColorMatrix key={name + "only"} in={name} values={only} result={name + "1"} />,
          ])}
          <feBlend in="r1" in2="g1" mode="screen" result="rg" />
          <feBlend in="rg" in2="b1" mode="screen" />
        </filter>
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
