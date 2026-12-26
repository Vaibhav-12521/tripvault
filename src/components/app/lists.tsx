// Pieces that more than one page shows.
import { useState } from "react";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";

import { CATEGORIES, endOf, ME, nameOf, personOf, removeExpense, removePayment, spentOn, startOf, sum, useData } from "@/lib/store";
import type { Activity, Expense, Payment, Trip } from "@/lib/store";
import type { Transfer } from "@/lib/settle";
import { ExpenseForm, PaymentForm } from "./forms";
import { Avatar, Button, CategoryIcon, Confirm, day, Dialog, Empty, Faces, Meter, Money, range } from "./ui";

export const route = (t: Trip) => t.stops.map((s) => s.place).join(" → ");

export function TripCard({ trip }: { trip: Trip }) {
  const d = useData();
  const spent = spentOn(d, trip.id);
  return (
    <a href={`#/trips/${trip.id}`} className="glass-panel flex flex-col gap-3 rounded-[28px] p-5 outline-none transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]">
      <span>
        <strong className="block text-lg leading-tight font-semibold tracking-tight wrap-anywhere">{trip.name}</strong>
        <span className="mt-1 block text-sm wrap-anywhere text-muted-foreground">{route(trip)}</span>
        <span className="block text-sm text-muted-foreground">{range(startOf(trip), endOf(trip))}</span>
      </span>
      <span className="mt-auto flex items-center justify-between gap-3"><Faces people={trip.members.map((id) => personOf(d, id))} /><Money paise={spent} className="text-lg font-semibold" /></span>
      {trip.budget !== null && <BudgetBar spent={spent} budget={trip.budget} />}
    </a>
  );
}

export function BudgetBar({ spent, budget }: { spent: number; budget: number }) {
  const left = budget - spent;
  return (
    <span className="grid gap-1.5">
      <Meter value={spent} max={budget} label="Budget used, in rupees" />
      <span className="flex justify-between gap-3 text-[13px] text-muted-foreground"><span>Budget <Money paise={budget} /></span><span className={left < 0 ? "font-semibold text-bad" : ""}><Money paise={Math.abs(left)} /> {left < 0 ? "over" : "left"}</span></span>
    </span>
  );
}

export function ExpenseList({ expenses, showTrip, who = ME }: { expenses: Expense[]; showTrip?: boolean; who?: string }) {
  const d = useData();
  const [openId, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const open = d.expenses.find((e) => e.id === openId);
  const close = () => { setOpen(null); setMode("view"); };
  return (
    <>
      <ul className="-mx-2 divide-y divide-line">
        {expenses.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setOpen(e.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left outline-none hover:bg-[var(--field)] focus-visible:ring-2 focus-visible:ring-ring">
              <CategoryIcon id={e.category} />
              <span className="min-w-0 flex-1"><strong className="block font-medium wrap-anywhere">{e.title}</strong><span className="block text-[13px] text-muted-foreground">{nameOf(d, e.paidBy)} paid · {day(e.date)}{showTrip && ` · ${d.trips.find((t) => t.id === e.trip)?.name}`}</span></span>
              <span className="text-right"><Money paise={e.amount} className="block font-semibold" />{e.shares[who] !== undefined && <span className="block text-[13px] whitespace-nowrap text-muted-foreground">{who === ME ? "your" : "their"} share <Money paise={e.shares[who]} /></span>}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && mode === "view" && (
        <Dialog title={open.title} onClose={close}>
          <p className="text-4xl font-bold tracking-tight"><Money paise={open.amount} /></p>
          <p className="mt-1 text-sm text-muted-foreground">{nameOf(d, open.paidBy)} paid on {day(open.date)} · {CATEGORIES.find((c) => c.id === open.category)!.label} · {d.trips.find((t) => t.id === open.trip)?.name}</p>
          {open.note && <p className="mt-3 wrap-anywhere">{open.note}</p>}
          <h3 className="mt-5 text-sm font-semibold">Split {open.split === "equal" ? "equally" : "by exact amounts"}</h3>
          <ul className="mt-1 divide-y divide-line">{Object.entries(open.shares).map(([id, n]) => <li key={id} className="flex items-center gap-3 py-2.5"><Avatar person={personOf(d, id)} size="sm" /><span className="min-w-0 flex-1 wrap-anywhere">{nameOf(d, id)}</span><Money paise={n} className="font-medium" /></li>)}</ul>
          <div className="mt-6 flex justify-end gap-2"><Button tone="bad" onClick={() => setMode("delete")}><Trash2 />Delete</Button><Button tone="primary" onClick={() => setMode("edit")}><Pencil />Edit</Button></div>
        </Dialog>
      )}
      {open && mode === "edit" && <ExpenseForm expense={open} onClose={close} />}
      {open && mode === "delete" && <Confirm title={`Delete ${open.title}?`} text="Everyone's balance will be worked out again without it. This can't be undone." action="Delete expense" onYes={() => removeExpense(open)} onClose={close} />}
    </>
  );
}

export function DueList({ dues, showTrip }: { dues: (Transfer & { trip: Trip })[]; showTrip?: boolean }) {
  const d = useData();
  const [paying, setPaying] = useState<(Transfer & { trip: Trip }) | null>(null);
  return (
    <>
      <ul className="divide-y divide-line">
        {dues.map((x) => (
          <li key={x.trip.id + x.from + x.to} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3.5">
            <span className="flex min-w-[210px] flex-1 items-center gap-2.5">
              <Avatar person={personOf(d, x.from)} size="sm" /><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><Avatar person={personOf(d, x.to)} size="sm" />
              <span className="min-w-0"><span className="block wrap-anywhere"><strong className="font-semibold">{nameOf(d, x.from)}</strong> {x.from === ME ? "pay" : "pays"} <strong className="font-semibold">{x.to === ME ? "you" : nameOf(d, x.to)}</strong></span>{showTrip && <span className="block text-[13px] text-muted-foreground">{x.trip.name}</span>}</span>
            </span>
            <span className="ml-auto flex items-center gap-3"><Money paise={x.amount} className="text-lg font-semibold" /><Button small onClick={() => setPaying(x)}>Mark as paid</Button></span>
          </li>
        ))}
      </ul>
      {paying && <PaymentForm due={paying} onClose={() => setPaying(null)} />}
    </>
  );
}

export function PaymentList({ payments, showTrip }: { payments: Payment[]; showTrip?: boolean }) {
  const d = useData();
  const [removing, setRemoving] = useState<Payment | null>(null);
  return (
    <>
      <ul className="divide-y divide-line">
        {payments.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1"><span className="block font-medium wrap-anywhere">{nameOf(d, p.from)} paid {p.to === ME ? "you" : nameOf(d, p.to)}</span><span className="block text-[13px] text-muted-foreground">{day(p.date)} · {p.method}{showTrip && ` · ${d.trips.find((t) => t.id === p.trip)?.name}`}</span></span>
            <Money paise={p.amount} className="font-semibold" />
            <Button small tone="quiet" className="w-9 px-0" aria-label="Remove this payment" title="Remove" onClick={() => setRemoving(p)}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      {removing && <Confirm title="Remove this payment?" text="The money will show as unpaid again." action="Remove payment" onYes={() => removePayment(removing)} onClose={() => setRemoving(null)} />}
    </>
  );
}

/** Where the money went: one bar, with every amount written out below it. */
export function CategorySplit({ expenses }: { expenses: Expense[] }) {
  const total = sum(expenses.map((e) => e.amount));
  const parts = CATEGORIES.map((c) => ({ ...c, amount: sum(expenses.filter((e) => e.category === c.id).map((e) => e.amount)) })).filter((c) => c.amount);
  if (!total) return <Empty title="Nothing spent yet" text="Food, hotel, transport and other costs show up here." />;
  return (
    <>
      <div className="flex h-7 gap-0.5 overflow-hidden rounded-xl" aria-hidden="true">{parts.map((c) => <span key={c.id} title={`${c.label}: ${Math.round((c.amount / total) * 100)}%`} style={{ flexGrow: c.amount, flexBasis: 0, minWidth: 4, background: `var(--${c.id})` }} />)}</div>
      <ul className="mt-3">{parts.map((c) => <li key={c.id} className="flex items-center gap-2.5 py-1.5"><i className="size-2.5 rounded-[3px]" style={{ background: `var(--${c.id})` }} /><span className="flex-1">{c.label}</span><span className="text-sm text-muted-foreground tabular-nums">{Math.round((c.amount / total) * 100)}%</span><Money paise={c.amount} className="min-w-24 text-right font-medium" /></li>)}</ul>
    </>
  );
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const stamp = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const ago = (at: number) => { const m = Math.round((at - Date.now()) / 60000); return m > -1 ? "just now" : m > -60 ? relative.format(m, "minute") : m > -1440 ? relative.format(Math.round(m / 60), "hour") : stamp.format(at); };
export function ActivityList({ items }: { items: Activity[] }) {
  const d = useData();
  return <ul className="divide-y divide-line">{items.map((a) => { const trip = d.trips.find((t) => t.id === a.trip); return <li key={a.id} className="py-2.5"><p className="wrap-anywhere">{a.text}</p><p className="text-[13px] text-muted-foreground">{ago(a.at)}{trip && <> · <a className="underline-offset-2 hover:underline" href={`#/trips/${trip.id}`}>{trip.name}</a></>}</p></li>; })}</ul>;
}
