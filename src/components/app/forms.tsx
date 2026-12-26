import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";

import { formatPaise, parseRupees, plainRupees } from "@/lib/money";
import { CATEGORIES, equalShares, ME, METHODS, nameOf, newestTrips, newId, personOf, Problem, saveExpense, savePayment, savePerson, saveTrip, sum, today, useData } from "@/lib/store";
import type { Category, Expense, Person, Trip } from "@/lib/store";
import type { Transfer } from "@/lib/settle";
import { Avatar, Button, CategoryIcon, Dialog, Field, FormError, Money, reason, Segments, Select, toast } from "./ui";

/** A dialog with a form in it. Problems show inside the form; nothing typed is lost. */
function FormDialog({ title, action, done, onSave, onClose, children }: { title: string; action: string; done: string; onSave: () => void; onClose: () => void; children: ReactNode }) {
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    try { onSave(); toast(done); onClose(); } catch (x) { setError(reason(x)); }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} onChange={() => setError("")} noValidate className="grid gap-4">
        {children}
        <FormError text={error} />
        <Button type="submit" tone="primary" className="mt-1 w-full">{action}</Button>
      </form>
    </Dialog>
  );
}

const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) => (
  <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
    <input type="checkbox" className="size-[18px] shrink-0 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {children}
  </label>
);

export function FriendForm({ friend, onClose, onSaved }: { friend?: Person; onClose: () => void; onSaved?: (id: string) => void }) {
  const [p, set] = useState<Person>(friend ?? { id: newId(), name: "", email: "", phone: "" });
  return (
    <FormDialog title={friend ? "Edit friend" : "Add a friend"} action={friend ? "Save" : "Add friend"} done={friend ? "Saved." : "Friend added."} onClose={onClose} onSave={() => { savePerson(p); onSaved?.(p.id); }}>
      <Field label="Name" value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} autoFocus maxLength={60} autoComplete="off" />
      <Field label="Phone (optional)" type="tel" value={p.phone} onChange={(e) => set({ ...p, phone: e.target.value })} autoComplete="off" />
      <Field label="Email (optional)" type="email" value={p.email} onChange={(e) => set({ ...p, email: e.target.value })} autoComplete="off" />
    </FormDialog>
  );
}

export function TripForm({ trip, onClose, onSaved }: { trip?: Trip; onClose: () => void; onSaved?: (id: string) => void }) {
  const d = useData();
  const [t, set] = useState<Trip>(trip ?? { id: newId(), name: "", stops: [{ place: "", start: "", end: "" }], budget: null, members: [ME] });
  const [budget, setBudget] = useState(trip?.budget ? plainRupees(trip.budget) : "");
  const [adding, setAdding] = useState(false);
  const stop = (i: number, change: Partial<Trip["stops"][number]>) => set({ ...t, stops: t.stops.map((s, n) => (n === i ? { ...s, ...change } : s)) });
  const save = () => {
    const amount = budget.trim() ? parseRupees(budget) : null;
    if (budget.trim() && !amount) throw new Problem("Enter the budget as a number, like 50000, or leave it empty.");
    saveTrip({ ...t, budget: amount });
    onSaved?.(t.id);
  };
  return (
    <>
      <FormDialog title={trip ? "Edit trip" : "New trip"} action={trip ? "Save trip" : "Create trip"} done={trip ? "Trip saved." : "Trip created."} onClose={onClose} onSave={save}>
        <Field label="Trip name" value={t.name} onChange={(e) => set({ ...t, name: e.target.value })} placeholder="Goa with the gang" autoFocus maxLength={80} />
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Where and when</legend>
          {t.stops.map((s, i) => (
            <div key={i} className="grid gap-3 rounded-3xl border border-line p-3.5">
              <div className="flex items-end gap-2">
                <Field label={t.stops.length > 1 ? `Stop ${i + 1}` : "Destination"} className="flex-1" value={s.place} onChange={(e) => stop(i, { place: e.target.value })} placeholder="Panjim" maxLength={80} />
                {t.stops.length > 1 && <Button tone="quiet" className="size-12 px-0" aria-label={`Remove stop ${i + 1}`} onClick={() => set({ ...t, stops: t.stops.filter((_, n) => n !== i) })}><Trash2 /></Button>}
              </div>
              <div className="grid gap-2 min-[480px]:grid-cols-2">
                <Field label="From" type="date" value={s.start} onChange={(e) => stop(i, { start: e.target.value, end: s.end && s.end >= e.target.value ? s.end : e.target.value })} />
                <Field label="To" type="date" min={s.start} value={s.end} onChange={(e) => stop(i, { end: e.target.value })} />
              </div>
            </div>
          ))}
          <Button small className="justify-self-start" onClick={() => { const end = t.stops.at(-1)?.end ?? ""; set({ ...t, stops: [...t.stops, { place: "", start: end, end }] }); }}><Plus />Add another stop</Button>
        </fieldset>
        <Field label="Budget in ₹ (optional)" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="50000" hint="For the whole group." />
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Who's going</legend>
          <ul className="divide-y divide-line">
            <li className="flex min-h-12 items-center gap-3 pl-[30px]"><Avatar person={personOf(d, ME)} size="sm" />You</li>
            {d.friends.map((f) => (
              <li key={f.id}><Check checked={t.members.includes(f.id)} onChange={(on) => set({ ...t, members: on ? [...t.members, f.id] : t.members.filter((x) => x !== f.id) })}><Avatar person={f} size="sm" /><span className="min-w-0 wrap-anywhere">{f.name}</span></Check></li>
            ))}
          </ul>
          <Button small className="mt-2" onClick={() => setAdding(true)}><Plus />Add a new friend</Button>
        </fieldset>
      </FormDialog>
      {adding && <FriendForm onClose={() => setAdding(false)} onSaved={(id) => set((x) => ({ ...x, members: [...x.members, id] }))} />}
    </>
  );
}

export function ExpenseForm({ expense, tripId, paidBy, onClose }: { expense?: Expense; tripId?: string; paidBy?: string; onClose: () => void }) {
  const d = useData();
  const trips = newestTrips(d.trips);
  const [trip, setTrip] = useState(() => trips.find((t) => t.id === (expense?.trip ?? tripId)) ?? trips[0]);
  const [amount, setAmount] = useState(expense ? plainRupees(expense.amount) : "");
  const [e, set] = useState(() => ({ title: expense?.title ?? "", category: (expense?.category ?? "food") as Category, paidBy: expense?.paidBy ?? paidBy ?? ME, date: expense?.date ?? today(), split: expense?.split ?? ("equal" as const), note: expense?.note ?? "" }) as Pick<Expense, "title" | "category" | "paidBy" | "date" | "split" | "note">);
  const [on, setOn] = useState<string[]>(expense ? Object.keys(expense.shares) : trip.members);
  const [exact, setExact] = useState<Record<string, string>>(() => (expense?.split === "exact" ? Object.fromEntries(Object.entries(expense.shares).map(([id, n]) => [id, plainRupees(n)])) : {}));

  const total = parseRupees(amount) ?? 0;
  const people = trip.members.filter((id) => on.includes(id));
  const shares = e.split === "equal" ? equalShares(total, people.length ? people : [""]) : Object.fromEntries(people.map((id) => [id, parseRupees(exact[id] || "0") ?? 0]));
  const gap = total - sum(Object.values(shares));

  return (
    <FormDialog title={expense ? "Edit expense" : "Add expense"} action={expense ? "Save expense" : "Add expense"} done={expense ? "Expense saved." : "Expense added."} onClose={onClose}
      onSave={() => saveExpense({ ...e, id: expense?.id ?? newId(), trip: trip.id, amount: total, shares: people.length ? shares : {} })}>
      <Field label="Amount in ₹" inputMode="decimal" value={amount} onChange={(x) => setAmount(x.target.value)} placeholder="0" autoFocus autoComplete="off" />
      <Field label="What was it for?" value={e.title} onChange={(x) => set({ ...e, title: x.target.value })} placeholder="Dinner at the beach" maxLength={80} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Category</legend>
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map((c) => (
            <label key={c.id} className="relative flex flex-col items-center gap-1 rounded-3xl border border-line py-2.5 text-[13px] font-medium has-checked:border-transparent has-checked:glass-drop has-focus-visible:ring-2 has-focus-visible:ring-ring">
              <input type="radio" name="category" className="absolute inset-0 opacity-0" checked={e.category === c.id} onChange={() => set({ ...e, category: c.id })} />
              <CategoryIcon id={c.id} />{c.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {!expense && trips.length > 1 && (
          <Select label="Trip" className="sm:col-span-2" value={trip.id} onChange={(x) => { const t = trips.find((y) => y.id === x.target.value)!; setTrip(t); setOn(t.members); setExact({}); if (!t.members.includes(e.paidBy)) set({ ...e, paidBy: ME }); }}>
            {trips.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        )}
        <Select label="Paid by" value={e.paidBy} onChange={(x) => set({ ...e, paidBy: x.target.value })}>{trip.members.map((id) => <option key={id} value={id}>{nameOf(d, id)}</option>)}</Select>
        <Field label="Date" type="date" value={e.date} onChange={(x) => set({ ...e, date: x.target.value })} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Split</legend>
        <Segments label="How to split" value={e.split} options={[{ id: "equal", label: "Equally" }, { id: "exact", label: "Exact amounts" }]} onChange={(split) => set({ ...e, split })} />
        <ul className="mt-2 divide-y divide-line">
          {trip.members.map((id) => (
            <li key={id} className="flex items-center gap-3">
              <Check checked={on.includes(id)} onChange={(yes) => setOn(yes ? [...on, id] : on.filter((x) => x !== id))}><Avatar person={personOf(d, id)} size="sm" /><span className="min-w-0 wrap-anywhere">{nameOf(d, id)}</span></Check>
              {on.includes(id) && (e.split === "equal" ? <Money paise={shares[id] ?? 0} className="font-medium" /> : (
                <input aria-label={`${nameOf(d, id)}'s share in rupees`} inputMode="decimal" placeholder="0" value={exact[id] ?? ""} onChange={(x) => setExact({ ...exact, [id]: x.target.value })}
                  className="h-10 w-28 rounded-xl border border-line bg-[var(--field)] px-3 text-right tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              ))}
            </li>
          ))}
        </ul>
        {e.split === "exact" && total > 0 && <p aria-live="polite" className={gap ? "mt-2 text-sm font-medium text-bad" : "mt-2 text-sm font-medium text-good"}>{gap === 0 ? "Adds up." : `${formatPaise(Math.abs(gap))} ${gap > 0 ? "still to assign" : "too much"}.`}</p>}
      </fieldset>
      <Field label="Note (optional)" value={e.note} onChange={(x) => set({ ...e, note: x.target.value })} maxLength={300} />
    </FormDialog>
  );
}

export function PaymentForm({ due, onClose }: { due: Transfer & { trip: Trip }; onClose: () => void }) {
  const d = useData();
  const [amount, setAmount] = useState(plainRupees(due.amount));
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState(METHODS[0]);
  return (
    <FormDialog title={`${nameOf(d, due.from)} paid ${due.to === ME ? "you" : nameOf(d, due.to)}`} action="Mark as paid" done="Payment saved." onClose={onClose}
      onSave={() => savePayment({ id: newId(), trip: due.trip.id, from: due.from, to: due.to, amount: parseRupees(amount) ?? 0, date, method })}>
      <p className="text-sm text-muted-foreground">For {due.trip.name}. Only save this once the money has really been paid.</p>
      <Field label="Amount in ₹" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} hint={`${formatPaise(due.amount)} is owed. A smaller amount is fine; the rest stays unpaid.`} />
      <div className="grid gap-3 min-[480px]:grid-cols-2">
        <Field label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Select label="How" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</Select>
      </div>
    </FormDialog>
  );
}
