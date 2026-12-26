import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BedDouble, Bus, Ellipsis, ShoppingBag, Ticket, Utensils, X, type LucideIcon } from "lucide-react";

import { formatPaise } from "@/lib/money";
import { Problem, type Category, type Person } from "@/lib/store";
import { cn } from "@/lib/utils";

export const focus = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1";

export function Button({ tone = "plain", small, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "plain" | "primary" | "quiet" | "bad"; small?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[scale,filter,background-color] duration-200 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 [&_svg]:size-4",
        focus,
        small ? "h-9 px-3.5 text-[13px]" : "h-11 px-5 text-sm",
        { plain: "glass-drop hover:bg-[var(--drop-hover)]", primary: "glass-primary hover:brightness-110", quiet: "hover:bg-[var(--drop)]", bad: "glass-drop text-bad hover:bg-[var(--drop-hover)]" }[tone],
        className
      )}
      {...props}
    />
  );
}

export const Panel = ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => <section className={cn("glass-panel glass-lit round-panel min-w-0 p-4.5 sm:p-5", className)} {...props} />;

export function PageHead({ title, children, back }: { title: string; children?: ReactNode; back?: ReactNode }) {
  return (
    <header className="mb-4">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl leading-[1.05] font-semibold text-balance wrap-anywhere sm:text-5xl">{title}</h1>
        {children && <div className="flex flex-wrap justify-end gap-2 max-sm:grow">{children}</div>}
      </div>
    </header>
  );
}

export function SectionHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 in-data-tall:min-h-9">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="px-2 py-7 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-[46ch] text-sm text-pretty text-muted-foreground">{text}</p>
      {children && <div className="mt-4 flex justify-center">{children}</div>}
    </div>
  );
}

const box = cn("h-12 w-full rounded-2xl border border-line bg-[var(--field)] px-4 text-foreground placeholder:text-muted-foreground/70 focus:border-ring", focus);

export function Field({ label, hint, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <input id={id} className={box} {...props} />
      {hint && <p className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Select({ label, hideLabel, className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1.5 block text-sm font-medium"}>{label}</label>
      <select id={id} className={box} {...props}>{children}</select>
    </div>
  );
}

export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  const pill = useId();
  const still = useReducedMotion();
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-[var(--field)] p-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={cn("relative h-10 flex-1 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors", focus, value !== o.id && "text-muted-foreground hover:text-foreground")}>
          {value === o.id && <motion.span layoutId={pill} transition={still ? { duration: 0 } : { type: "spring", duration: 0.4, bounce: 0.15 }} className="glass-drop absolute inset-0 rounded-full" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

const TINTS = ["bg-[#d6e2fb] text-[#1d3f8a]", "bg-[#fadcd3] text-[#83331a]", "bg-[#cdeee6] text-[#0a5747]", "bg-[#f8e6bf] text-[#664600]", "bg-[#f6d9ea] text-[#7f2260]", "bg-[#dcebd2] text-[#30571a]"];
export const tintOf = (p: Person) => TINTS[[...p.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
export function Avatar({ person, size = "md" }: { person: Person; size?: "sm" | "md" | "lg" }) {
  const words = person.name.trim().split(/\s+/);
  const letters = ([...(words[0] ?? "")][0] ?? "?") + (words.length > 1 ? [...words.at(-1)!][0] : "");
  return <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full font-semibold uppercase", tintOf(person), { sm: "size-7 text-[11px]", md: "size-10 text-sm", lg: "size-16 text-xl" }[size])}>{letters}</span>;
}

const CATEGORY_ICONS: Record<Category, LucideIcon> = { food: Utensils, hotel: BedDouble, transport: Bus, activities: Ticket, shopping: ShoppingBag, other: Ellipsis };
export function CategoryIcon({ id }: { id: Category }) {
  const Icon = CATEGORY_ICONS[id];
  return <span className="grid size-10 shrink-0 place-items-center rounded-2xl" style={{ background: `color-mix(in oklab, var(--${id}) 24%, transparent)`, color: `color-mix(in oklab, var(--${id}) 60%, var(--foreground))` }}><Icon className="size-[18px]" /></span>;
}

export function Money({ paise, signed, className }: { paise: number; signed?: boolean; className?: string }) {
  return <span className={cn("whitespace-nowrap tabular-nums", signed && paise > 0 && "text-good", signed && paise < 0 && "text-bad", className)}>{signed && paise > 0 ? "+" : ""}{formatPaise(paise)}</span>;
}

/** A bar of how much of a budget is used. Over budget, the part beyond the line is marked. */
export function Meter({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  const over = value > max;
  const line = over && value ? (max / value) * 100 : 100;
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max / 100} aria-valuenow={Math.min(value, max) / 100} aria-valuetext={`${formatPaise(value)} of ${formatPaise(max)}`} className={cn("flex h-2 gap-0.5 overflow-hidden rounded-full bg-[var(--line)]", className)}>
      <div className="h-full bg-[var(--good-fill)] transition-[width] duration-500" style={{ width: `${over ? line : max ? (value / max) * 100 : 0}%` }} />
      {over && <div className="h-full flex-1 bg-[var(--bad-fill)]" />}
    </div>
  );
}

/** Closes a dialog with its closing movement. Its own onClose runs afterwards. */
export function shut(inside: Element) {
  const dialog = inside.closest("dialog");
  if (!dialog || dialog.dataset.closing) return;
  dialog.dataset.closing = "true";
  setTimeout(() => dialog.close(), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 160);
}

/** A sheet of glass: slides up from the bottom on phones, floats in the middle elsewhere. The footer always stays in view. */
export function Dialog({ title, onClose, wide, footer, children }: { title: string; onClose: () => void; wide?: boolean; footer?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={heading} onClose={(e) => { if (e.target === ref.current) onClose(); }} onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); shut(ref.current!); }}
      onMouseDown={(e) => { if (e.target === ref.current) shut(ref.current!); }}
      className={cn("sheet glass-panel round-sheet m-auto max-h-[calc(100dvh-24px)] flex-col overflow-hidden text-foreground open:flex [--panel:color-mix(in_oklab,var(--sheet)_88%,transparent)]", wide ? "w-[min(940px,calc(100vw-32px))]" : "w-[min(520px,calc(100vw-32px))]")}>
      <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-5 pb-3 sm:px-7 sm:pt-6">
        <h2 id={heading} className="font-display text-[26px] leading-tight font-semibold wrap-anywhere">{title}</h2>
        <button type="button" aria-label="Close" onClick={(e) => shut(e.currentTarget)} className={cn("glass-drop -mr-1.5 grid size-11 shrink-0 place-items-center rounded-full transition-[scale,background-color] duration-200 hover:bg-[var(--drop-hover)] active:scale-[0.94]", focus)}><X className="size-4" /></button>
      </div>
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 sm:px-7", footer ? "pb-5" : "pb-7")}>{children}</div>
      {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3.5 sm:px-7">{footer}</div>}
    </dialog>
  );
}

/** Asks before something is deleted. */
export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void }) {
  const [error, setError] = useState("");
  const yes = () => { try { onYes(); onClose(); } catch (e) { setError(reason(e)); } };
  return (
    <Dialog title={title} onClose={onClose} footer={<><Button autoFocus onClick={(e) => shut(e.currentTarget)}>Cancel</Button><Button tone="bad" onClick={yes}>{action}</Button></>}>
      <p className="text-pretty text-muted-foreground">{text}</p>
      <FormError text={error} />
    </Dialog>
  );
}

export const FormError = ({ text }: { text: string }) => (text ? <p role="alert" className="mt-3 rounded-2xl bg-[color-mix(in_oklab,var(--bad-fill)_20%,transparent)] px-4 py-3 text-sm font-medium text-bad">{text}</p> : null);

/* ---------- short messages ---------- */
let message: { text: string; id: number } | null = null;
const watchers = new Set<() => void>();
let timer = 0;
export function toast(text: string) {
  message = { text, id: Date.now() };
  watchers.forEach((f) => f());
  clearTimeout(timer);
  timer = window.setTimeout(() => { message = null; watchers.forEach((f) => f()); }, 3500);
}
export function Toasts() {
  const m = useSyncExternalStore((f) => { watchers.add(f); return () => void watchers.delete(f); }, () => message);
  const ref = useRef<HTMLDivElement>(null);
  // A popover, so it also shows above an open dialog.
  useEffect(() => { const el = ref.current!; if (el.matches(":popover-open")) el.hidePopover(); if (m) el.showPopover(); }, [m]);
  return <div ref={ref} popover="manual" role="status" className="pointer-events-none inset-x-4 top-auto bottom-6 m-0 w-auto justify-center overflow-visible border-0 bg-transparent p-0 open:flex">{m && <p key={m.id} className="rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-[var(--backdrop)] shadow-xl [animation:materialise_.24s]">{m.text}</p>}</div>;
}

export const reason = (e: unknown) => (e instanceof Problem ? e.message : "This couldn't be saved. Your browser's storage may be full or blocked.");
const dayText = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const day = (iso: string) => dayText.format(new Date(iso));
export const range = (a: string, b: string) => (a === b ? day(a) : dayText.formatRange(new Date(a), new Date(b)));
export const nights = (a: string, b: string) => { const n = Math.round((Date.parse(b) - Date.parse(a)) / 864e5); return n ? `${n + 1} days, ${n} ${n === 1 ? "night" : "nights"}` : "1 day"; };
