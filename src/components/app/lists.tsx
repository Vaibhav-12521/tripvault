// Pieces that more than one page shows.
import { useState } from "react";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";

import { CATEGORIES, endOf, ME, dues, nameOf, newest, personOf, removeExpense, removePayment, spentOn, startOf, statusOf, sum, today, useData } from "@/lib/store";
import type { Activity, Expense, Payment, Person, Trip } from "@/lib/store";
import type { Transfer } from "@/lib/settle";
import { GlassFolder, type FolderPaper } from "@/components/ui/glass-folder-cards";
import { ExpenseForm, PaymentForm } from "./forms";
import { Avatar, Button, CategoryIcon, Confirm, day, Dialog, Empty, Money, range } from "./ui";

const PLACES = (t: Trip) => t.stops.map((s) => s.place).join(", ");
const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today())) / 864e5);
export function statusText(t: Trip) {
  const days = daysTo(startOf(t));
  if (statusOf(t) === "past") return "Trip over";
  return days <= 0 ? `Day ${1 - days} of ${daysTo(endOf(t)) - days + 1}` : days === 1 ? "Tomorrow" : `In ${days} days`;
}
export const countPeople = (t: Trip) => (t.members.length === 1 ? "Just you" : `${t.members.length} people`);

export function Faces({ people, max = 4 }: { people: Person[]; max?: number }) {
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  return <span className="faces" aria-hidden="true">{shown.map((p) => <Avatar key={p.id} person={p} size="sm" />)}{people.length > shown.length && <span className="grid size-7 place-items-center rounded-full bg-[var(--paper)] text-[11px] font-semibold text-[var(--paper-ink)]">+{people.length - shown.length}</span>}</span>;
}

/** The trip's ticket: where, who and when. */
export const ticket = (t: Trip): FolderPaper => ({ id: t.id, kind: "ticket", content: <><span className="paper-row"><b>{PLACES(t)}</b><span>{countPeople(t)}</span></span>{t.stops.slice(0, 4).map((s, i) => <span key={i} className="paper-row"><span>{s.place}</span><span>{range(s.start, s.end)}</span></span>)}</> });

/** A trip as a folder of its own papers: the ticket, who owes what, and the latest receipt. */
export function TripFolder({ trip }: { trip: Trip }) {
  const d = useData();
  const [adding, setAdding] = useState(false);
  const spent = spentOn(d, trip.id);
  const last = newest(d.expenses.filter((e) => e.trip === trip.id))[0];
  const owed = dues(d, trip);
  const over = trip.budget !== null && spent > trip.budget;
  const papers: FolderPaper[] = [
    ticket(trip),
    ...(spent ? [{ id: trip.id + "slip", kind: "slip" as const, content: owed.length ? <>{owed.slice(0, 4).map((x) => <span key={x.from + x.to} className="paper-row"><span>{nameOf(d, x.from)} {x.from === ME ? "pay" : "pays"} {x.to === ME ? "you" : nameOf(d, x.to)}</span><b><Money paise={x.amount} /></b></span>)}</> : <b>Everyone is settled</b> }] : []),
    ...(last ? [{ id: last.id, kind: "receipt" as const, content: <><span className="paper-row"><b>{last.title}</b><b><Money paise={last.amount} /></b></span><span className="paper-row"><span>{nameOf(d, last.paidBy)} paid</span><span>{day(last.date)}</span></span>{last.shares[ME] !== undefined && <span className="paper-row"><span>Your share</span><Money paise={last.shares[ME]} /></span>}</> }] : []),
  ];
  return (
    <>
      <GlassFolder
        title={trip.name} href={`#/trips/${trip.id}`} seed={trip.id} stops={trip.stops.length} papers={papers} detail={range(startOf(trip), endOf(trip))} status={statusText(trip)}
        figure={<Money paise={trip.budget ?? spent} />}
        figureNote={trip.budget === null ? "spent so far" : over ? <span className="font-semibold text-bad"><Money paise={spent - trip.budget} /> over budget</span> : spent ? <>budget, <Money paise={spent} /> spent</> : "total budget"}
        people={<span className="folder-people"><Faces people={trip.members.map((id) => personOf(d, id))} />{countPeople(trip)}</span>}
        addLabel={`Add an expense to ${trip.name}`} onAdd={() => setAdding(true)}
      />
      {adding && <ExpenseForm tripId={trip.id} onClose={() => setAdding(false)} />}
    </>
  );
}

export function ExpenseList({ expenses, who = ME }: { expenses: Expense[]; who?: string }) {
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
              <span className="min-w-0 flex-1"><strong className="block font-medium wrap-anywhere">{e.title}</strong><span className="block text-[13px] text-muted-foreground">{nameOf(d, e.paidBy)} paid on {day(e.date)}, {CATEGORIES.find((c) => c.id === e.category)!.label.toLowerCase()}</span></span>
              <span className="text-right"><Money paise={e.amount} className="block font-semibold" />{e.shares[who] !== undefined && <span className="block text-[13px] whitespace-nowrap text-muted-foreground">{who === ME ? "your" : "their"} share <Money paise={e.shares[who]} /></span>}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && mode === "view" && (
        <Dialog title={open.title} onClose={() => { if (mode === "view") close(); }} footer={<><Button tone="bad" onClick={() => setMode("delete")}><Trash2 />Delete</Button><Button tone="primary" onClick={() => setMode("edit")}><Pencil />Edit</Button></>}>
          <p className="text-4xl font-bold tracking-tight"><Money paise={open.amount} /></p>
          <p className="mt-1 text-sm text-muted-foreground">{nameOf(d, open.paidBy)} paid on {day(open.date)}. {CATEGORIES.find((c) => c.id === open.category)!.label}, {d.trips.find((t) => t.id === open.trip)?.name}</p>
          {open.note && <p className="mt-3 wrap-anywhere">{open.note}</p>}
          <h3 className="mt-5 text-sm font-semibold">Split {open.split === "equal" ? "equally" : "by exact amounts"}</h3>
          <ul className="mt-1 divide-y divide-line">{Object.entries(open.shares).map(([id, n]) => <li key={id} className="flex items-center gap-3 py-2.5"><Avatar person={personOf(d, id)} size="sm" /><span className="min-w-0 flex-1 wrap-anywhere">{nameOf(d, id)}</span><Money paise={n} className="font-medium" /></li>)}</ul>
        </Dialog>
      )}
      {open && mode === "edit" && <ExpenseForm expense={open} onClose={close} />}
      {open && mode === "delete" && <Confirm title={`Delete ${open.title}?`} text="Everyone's balance will be worked out again without it. This can't be undone." action="Delete expense" onYes={() => removeExpense(open)} onClose={close} />}
    </>
  );
}

export function DueList({ dues: list }: { dues: (Transfer & { trip: Trip })[] }) {
  const d = useData();
  const [paying, setPaying] = useState<(Transfer & { trip: Trip }) | null>(null);
  return (
    <>
      <ul className="divide-y divide-line">
        {list.map((x) => (
          <li key={x.trip.id + x.from + x.to} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3.5">
            <span className="flex min-w-[210px] flex-1 items-center gap-2.5">
              <Avatar person={personOf(d, x.from)} size="sm" /><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><Avatar person={personOf(d, x.to)} size="sm" />
              <span className="min-w-0"><span className="block wrap-anywhere"><strong className="font-semibold">{nameOf(d, x.from)}</strong> {x.from === ME ? "pay" : "pays"} <strong className="font-semibold">{x.to === ME ? "you" : nameOf(d, x.to)}</strong></span></span>
            </span>
            <span className="ml-auto flex items-center gap-3"><Money paise={x.amount} className="text-lg font-semibold" /><Button small onClick={() => setPaying(x)}>Mark as paid</Button></span>
          </li>
        ))}
      </ul>
      {paying && <PaymentForm due={paying} onClose={() => setPaying(null)} />}
    </>
  );
}

export function PaymentList({ payments }: { payments: Payment[] }) {
  const d = useData();
  const [removing, setRemoving] = useState<Payment | null>(null);
  return (
    <>
      <ul className="divide-y divide-line">
        {payments.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1"><span className="block font-medium wrap-anywhere">{nameOf(d, p.from)} paid {p.to === ME ? "you" : nameOf(d, p.to)}</span><span className="block text-[13px] text-muted-foreground">{day(p.date)}, {p.method}</span></span>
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
  return <ul className="divide-y divide-line">{items.map((a) => { const trip = d.trips.find((t) => t.id === a.trip); return <li key={a.id} className="py-2.5"><p className="wrap-anywhere">{a.text}</p><p className="text-[13px] text-muted-foreground">{ago(a.at)}{trip && <>, <a className="underline-offset-2 hover:underline" href={`#/trips/${trip.id}`}>{trip.name}</a></>}</p></li>; })}</ul>;
}
