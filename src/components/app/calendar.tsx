// Date fields that open a calendar inside the form, for one day or for a first and last day.
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { today } from "@/lib/store";
import { cn } from "@/lib/utils";
import { day, focus, nights } from "./ui";

const plus = (iso: string, days: number) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
const plusMonth = (iso: string, n: number) => { const d = new Date(iso.slice(0, 8) + "01"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const title = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const spoken = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });

function Calendar({ start, end, onPick }: { start: string; end: string; onPick: (iso: string) => void }) {
  const [at, setAt] = useState(start || today()); // the day the arrow keys are on; its month is the one shown
  const grid = useRef<HTMLDivElement>(null);
  const move = useRef(false);
  const first = at.slice(0, 8) + "01";
  const blanks = (new Date(first).getUTCDay() + 6) % 7;
  const count = Math.round((Date.parse(plusMonth(first, 1)) - Date.parse(first)) / 864e5);
  useEffect(() => { if (move.current) grid.current!.querySelector<HTMLElement>(`[data-day="${at}"]`)?.focus(); move.current = false; }, [at]);
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: () => plus(at, -1), ArrowRight: () => plus(at, 1), ArrowUp: () => plus(at, -7), ArrowDown: () => plus(at, 7), PageUp: () => plusMonth(at, -1), PageDown: () => plusMonth(at, 1) }[e.key];
    if (!to) return;
    e.preventDefault();
    move.current = true;
    setAt(to());
  };
  const turn = cn("grid size-10 place-items-center rounded-full transition-colors hover:bg-[var(--drop-hover)]", focus);
  return (
    <div className="calendar mt-2 rounded-3xl bg-[var(--field)] p-3">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" className={turn} onClick={() => setAt(plusMonth(at, -1))}><ChevronLeft className="size-4" /></button>
        <p aria-live="polite" className="font-semibold">{title.format(new Date(first))}</p>
        <button type="button" aria-label="Next month" className={turn} onClick={() => setAt(plusMonth(at, 1))}><ChevronRight className="size-4" /></button>
      </div>
      <div className="mt-1 grid grid-cols-7 text-center text-xs text-muted-foreground" aria-hidden="true">{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d} className="py-1.5">{d}</span>)}</div>
      <div ref={grid} className="grid grid-cols-7 gap-y-0.5" onKeyDown={keys}>
        {Array.from({ length: count }, (_, i) => {
          const iso = plus(first, i);
          const edge = iso === start || iso === end;
          const inside = !!start && !!end && start !== end && iso >= start && iso <= end;
          return (
            <button key={iso} type="button" data-day={iso} aria-label={spoken.format(new Date(iso))} aria-pressed={edge || inside} tabIndex={iso === at ? 0 : -1} onClick={() => { setAt(iso); onPick(iso); }}
              style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              className={cn("group/day h-10 text-sm tabular-nums outline-none", inside && "bg-[color-mix(in_oklab,var(--primary)_24%,transparent)]", inside && iso === start && "rounded-l-full", inside && iso === end && "rounded-r-full")}>
              <span className={cn("mx-auto grid size-10 place-items-center rounded-full transition-colors group-focus-visible/day:ring-2 group-focus-visible/day:ring-ring", edge ? "glass-primary font-semibold" : "group-hover/day:bg-[var(--drop-hover)]", iso === today() && !edge && "font-bold underline underline-offset-4")}>{i + 1}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DayButton({ label, value, open, onClick }: { label: string; value: string; open: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-expanded={open} aria-label={`${label}: ${value ? spoken.format(new Date(value)) : "choose a date"}`} onClick={onClick}
      className={cn("min-w-0 flex-1 rounded-2xl border border-line bg-[var(--field)] px-4 py-2.5 text-left transition-colors hover:bg-[var(--drop-hover)]", focus, open && "border-ring")}>
      <span className="block text-[13px] text-muted-foreground">{label}</span>
      <span className="block truncate font-semibold tabular-nums">{value ? day(value) : "Choose"}</span>
      <span className="block text-[13px] text-muted-foreground">{value ? weekday.format(new Date(value)) : "\u00a0"}</span>
    </button>
  );
}

export function DateRange({ start, end, onChange }: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  const [open, setOpen] = useState<"start" | "end" | null>(null);
  const pick = (iso: string) => {
    if (open === "start" || !start || iso < start) { onChange(iso, end && end >= iso ? end : ""); setOpen("end"); }
    else { onChange(start, iso); setOpen(null); }
  };
  return (
    <div>
      <div className="flex gap-2">
        <DayButton label="Departure" value={start} open={open === "start"} onClick={() => setOpen(open === "start" ? null : "start")} />
        <DayButton label="Return" value={end} open={open === "end"} onClick={() => setOpen(open === "end" ? null : "end")} />
      </div>
      {open && <><p role="status" className="mt-3 text-sm text-muted-foreground">{open === "start" ? "Choose the day you leave." : "Now choose the day you come back."}</p><Calendar start={start} end={end} onPick={pick} /></>}
      {start && end && !open && <p role="status" className="mt-2 text-sm font-medium">{nights(start, end)}</p>}
    </div>
  );
}

export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-1.5 text-sm font-medium">{label}</p>
      <button type="button" aria-expanded={open} aria-label={`${label}: ${value ? spoken.format(new Date(value)) : "choose"}`} onClick={() => setOpen(!open)} className={cn("h-12 w-full rounded-2xl border border-line bg-[var(--field)] px-4 text-left tabular-nums transition-colors hover:bg-[var(--drop-hover)]", focus, open && "border-ring")}>{value ? day(value) : "Choose"}</button>
      {open && <Calendar start={value} end={value} onPick={(iso) => { onChange(iso); setOpen(false); }} />}
    </div>
  );
}
