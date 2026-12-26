"use client";

// Based on "Glassmorphism Folder Cards" by @kedhareswer (21st.dev). The folder, hinge, glass and noise field are
// theirs; here the artwork is a contour map, the files are a trip's own papers, and the list comes from the app.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import "./glass-folder-cards.css";

export interface FolderPaper {
  id: string;
  kind: "ticket" | "receipt" | "slip";
  content: ReactNode;
}

export interface GlassFolderProps {
  title: string;
  href: string;
  detail: ReactNode;
  figure: ReactNode;
  figureNote?: ReactNode;
  /** Decides the folder's map, so the same trip always gets the same one. */
  seed: string;
  /** How many places are marked on the map. */
  stops: number;
  /** Back to front, three at most. A paper with a new id drops in. */
  papers: FolderPaper[];
  people?: ReactNode;
  status?: ReactNode;
  addLabel?: string;
  onAdd?: () => void;
}

/* ---------- the map ---------- */
const MAPS = [
  { low: "#ead9b8", high: "#b48a55", line: "#6f4c2b" }, // dune
  { low: "#d9dec6", high: "#6d8060", line: "#374a32" }, // pine
  { low: "#efd3c2", high: "#ad634b", line: "#6b3326" }, // clay
  { low: "#d4dfdb", high: "#5d8583", line: "#2b4d4e" }, // lagoon
  { low: "#dfddd6", high: "#7c8088", line: "#41464f" }, // slate
  { low: "#e8d3cd", high: "#8c5a5c", line: "#532f35" }, // madder
];
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
function rng(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth gradient noise in three octaves. */
function terrain(seed: number) {
  const r = rng(seed);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const perm = [...p, ...p];
  const grad = Array.from({ length: 256 }, () => { const a = r() * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x: number, y: number) => {
    const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y;
    const at = (i: number, j: number) => { const g = grad[perm[((X + i) & 255) + perm[(Y + j) & 255]]]; return g[0] * (u - i) + g[1] * (v - j); };
    const a = at(0, 0), b = at(1, 0), c = at(0, 1), d = at(1, 1), s = ease(u), t = ease(v);
    return a + s * (b - a) + t * (c - a + s * (d - c - b + a));
  };
  return (x: number, y: number) => noise(x, y) + noise(x * 2 + 7, y * 2 + 3) * 0.45 + noise(x * 4 + 1, y * 4 + 9) * 0.16;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function drawMap(canvas: HTMLCanvasElement, seed: number, density: number, width = W, tall = 150) { // the folder's glass hides the rest
  const w = Math.round(width * density), h = Math.round(tall * density);
  canvas.width = w; canvas.height = h;
  const height = terrain(seed);
  const map = MAPS[seed % MAPS.length];
  const [low, high, line] = [map.low, map.high, map.line].map(rgb);
  const g = canvas.getContext("2d")!;
  const image = g.createImageData(w, h);
  const field = new Float32Array((w + 1) * (h + 1));
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) field[y * (w + 1) + x] = (height((x / density) * 0.0125, (y / density) * 0.0165) + 0.75) * 9;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const k = y * (w + 1) + x, f = field[k];
      const slope = Math.hypot(field[k + 1] - f, field[k + w + 1] - f) || 1e-4;
      const nearest = Math.round(f);
      const thick = (nearest % 4 === 0 ? 0.75 : 0.35) * density;
      const ink = Math.max(0, Math.min(1, thick + 0.5 - Math.abs(f - nearest) / slope)) * (nearest % 4 === 0 ? 0.6 : 0.4);
      const tone = Math.max(0, Math.min(1, Math.floor(f) / 13));
      for (let c = 0; c < 3; c++) { const base = low[c] + (high[c] - low[c]) * tone; image.data[i + c] = base + (line[c] - base) * ink; }
      image.data[i + 3] = 255;
    }
  g.putImageData(image, 0, 0);
}

/** The trip's stops along the strip of map that shows above the papers. */
function placeStops(seed: number, count: number) {
  const r = rng(seed + 5);
  const n = Math.min(count, 7);
  return Array.from({ length: n }, (_, i) => ({ x: n === 1 ? 96 : 34 + (i * 252) / (n - 1) + (r() - 0.5) * 14, y: 52 + (r() - 0.5) * 24 }));
}

/** The same map, wide: the inside of the folder, at the top of the trip's own page. */
export function TripMap({ seed, places, className }: { seed: string; places: string[]; className?: string }) {
  const map = useRef<HTMLCanvasElement>(null);
  const number = useMemo(() => hash(seed), [seed]);
  useEffect(() => drawMap(map.current!, number, 1.4, 760, 170), [number]);
  const r = rng(number + 5);
  const marks = places.slice(0, 7).map((place, i, all) => ({ place, x: all.length === 1 ? 24 : 9 + (i * 76) / (all.length - 1), y: 34 + (r() - 0.5) * 22 }));
  return (
    <div aria-hidden="true" className={cn("relative overflow-hidden", className)} style={{ color: MAPS[number % MAPS.length].line }}>
      <canvas ref={map} className="absolute inset-0 size-full object-cover" />
      <div className="folder-dim" />
      <svg className="trip-route absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {marks.slice(1).map((b, i) => { const a = marks[i]; return <path key={i} vectorEffect="non-scaling-stroke" d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + (i % 2 ? 14 : -14)} ${b.x} ${b.y}`} />; })}
      </svg>
      {marks.map((m, i) => (
        <span key={i} className={cn("absolute flex -translate-y-1.5 items-start gap-1.5", m.x > 70 ? "translate-x-[calc(6px-100%)] flex-row-reverse" : "-translate-x-1.5")} style={{ left: `${m.x}%`, top: `${m.y}%` }}>
          <i className="size-3 shrink-0 rounded-full border-[2.5px] border-current bg-[var(--paper)]" />
          <span className={cn("-mt-1.5 max-w-36 truncate rounded-md bg-[var(--paper)] px-2 py-0.5 text-[13px] font-semibold text-[var(--paper-ink)] shadow-sm", marks.length > 2 && "max-md:hidden")}>{m.place}</span>
        </span>
      ))}
    </div>
  );
}

/* ---------- the folder, drawn at 340 × 272 and scaled to fit ---------- */
const W = 340, H = 272, HEADROOM = 8, FRONT_H = 198;
const BACK = "M0 56A22 22 0 0 1 22 34L146 34C170 34 172 0 198 0L318 0A22 22 0 0 1 340 22L340 250A22 22 0 0 1 318 272L22 272A22 22 0 0 1 0 250Z";
const FRONT = "M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L318 32A22 22 0 0 1 340 54L340 176A22 22 0 0 1 318 198L22 198A22 22 0 0 1 0 176Z";
const FRONT_MASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="340" height="198" viewBox="0 0 340 198"><path d="${FRONT}"/></svg>`)}")`;

export function GlassFolder({ title, href, detail, figure, figureNote, seed, stops, papers, people, status, addLabel, onAdd }: GlassFolderProps) {
  const rim = "rim" + useId().replace(/\W/g, "");
  const root = useRef<HTMLElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const [open, setOpen] = useState(false);
  const number = useMemo(() => hash(seed), [seed]);
  const marks = useMemo(() => placeStops(number, stops), [number, stops]);

  useLayoutEffect(() => {
    const fit = () => setScale(root.current!.clientWidth / W);
    fit();
    const size = new ResizeObserver(fit);
    size.observe(root.current!);
    return () => size.disconnect();
  }, []);
  useEffect(() => drawMap(map.current!, number, Math.min(2, devicePixelRatio || 1)), [number]);

  // A paper that wasn't here a moment ago drops in, and the pocket gives a little under it.
  const known = useRef(papers.map((p) => p.id));
  const [dropped, setDropped] = useState("");
  const ids = papers.map((p) => p.id).join();
  useLayoutEffect(() => {
    const fresh = papers.find((p) => !known.current.includes(p.id));
    known.current = papers.map((p) => p.id);
    if (!fresh) return;
    setDropped(fresh.id);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      front.current!.animate({ scale: ["1", "1.018 .975", ".996 1.006", "1"] }, { duration: 700, delay: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, [ids]);

  // The papers rise first, then the trip's page takes over. Opening in a new tab works as for any link.
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []);
  const enter = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    if (open) return;
    setOpen(true);
    leaving.current = window.setTimeout(() => { location.hash = href.slice(1); }, 380);
  };

  // Light and depth follow the mouse without re-rendering.
  const lean = (x: number, y: number) => { root.current!.style.setProperty("--px", x.toFixed(3)); root.current!.style.setProperty("--py", y.toFixed(3)); };

  return (
    <article
      ref={root}
      className="folder"
      data-open={open || undefined}
      style={{ height: (H + HEADROOM) * scale }}
      onPointerMove={(e) => { if (e.pointerType === "touch") return; const b = root.current!.getBoundingClientRect(); lean(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1); }}
      onPointerLeave={() => lean(0, 0)}
    >
      <div className="folder-stage" style={{ transform: `translateY(${HEADROOM * scale}px) scale(${scale})` }}>
        <div className="folder-lean">
          <div className="folder-shadow" />
          <div className="folder-back" style={{ clipPath: `path("${BACK}")` }} aria-hidden="true">
            <canvas ref={map} className="folder-map" />
            <svg className="folder-route" viewBox="0 0 340 150" style={{ color: MAPS[number % MAPS.length].line }}>
              {marks.slice(1).map((b, i) => { const a = marks[i], bow = i % 2 ? 12 : -12; return <path key={i} d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + bow} ${b.x} ${b.y}`} />; })}
              {marks.map((m, i) => <circle key={i} cx={m.x} cy={m.y} r="4.5" />)}
            </svg>
            <div className="folder-dim" />
          </div>
          <svg className="folder-edge" viewBox="0 0 340 272" aria-hidden="true"><path d={BACK} /></svg>

          <div ref={front} className="folder-front">
            {/* Masked, not clipped: graphics cards ignore a clip on tilted glass and blur the whole rectangle. */}
            <div className="folder-frost" style={{ maskImage: FRONT_MASK }} />
            <svg className="folder-rim" viewBox={`0 0 ${W} ${FRONT_H}`} aria-hidden="true">
              <defs><linearGradient id={rim} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--glass-edge)" /><stop offset=".4" stopColor="var(--glass-edge)" stopOpacity=".35" /><stop offset="1" stopColor="var(--glass-edge)" stopOpacity=".15" /></linearGradient></defs>
              <path d={FRONT} stroke={`url(#${rim})`} />
            </svg>
            <div className="folder-figure">{figure}{figureNote && <span>{figureNote}</span>}</div>
            {status && <div className="folder-status">{status}</div>}
            <div className="folder-label">
              {people}
              <h3>{title}</h3>
              <p>{detail}</p>
            </div>
          </div>

          <div className="folder-papers" aria-hidden="true">
            {papers.map((p, i) => {
              const tilt = rng(hash(p.id));
              return (
                <span key={p.id} data-drop={p.id === dropped || undefined} className="folder-paper"
                  style={{ "--slot": papers.length > 1 ? (i / (papers.length - 1)) * 2 - 1 : 0, "--depth": Math.max(papers.length, 2) - 1 - i, "--jx": `${((tilt() - 0.5) * 10).toFixed(1)}px`, "--jr": `${((tilt() - 0.5) * 2.4).toFixed(2)}deg`, zIndex: i } as CSSProperties}>
                  <span className={`paper paper-${p.kind}`}>{p.content}</span>
                </span>
              );
            })}
          </div>
          <a href={href} className="folder-hit" aria-label={`Open ${title}`} title={title} onClick={enter} />
          {onAdd && <button type="button" className="folder-add" aria-label={addLabel} title="Add expense" onClick={onAdd}><Plus /></button>}
        </div>
      </div>
    </article>
  );
}
