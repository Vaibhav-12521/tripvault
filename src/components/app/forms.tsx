import { useEffect, useId, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Plus, Trash2, X } from "lucide-react";

import { formatPaise, parseRupees, plainRupees } from "@/lib/money";
import { CATEGORIES, endOf, equalShares, ME, METHODS, nameOf, newestTrips, newId, personOf, Problem, saveExpense, savePayment, savePerson, saveTrip, standings, startOf, sum, today, useData } from "@/lib/store";
import type { Category, Expense, Person, Trip } from "@/lib/store";
import type { Transfer } from "@/lib/settle";
import { GlassFolder, type FolderPaper } from "@/components/ui/glass-folder-cards";
import { cn } from "@/lib/utils";
import { DateField, DateRange } from "./calendar";
import { countPeople, Faces, ticket } from "./lists";
import { Avatar, Button, CategoryIcon, Dialog, Field, focus, FormError, Money, nights, range, reason, Segments, Select, shut, tintOf, toast } from "./ui";

/** A dialog with a form in it. Problems show inside the form; nothing typed is lost. */
function FormDialog({ title, action, done, wide, onSave, onClose, children }: { title: string; action: string; done: string; wide?: boolean; onSave: () => void; onClose: () => void; children: ReactNode }) {
  const [error, setError] = useState("");
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (e.currentTarget.closest("dialog")!.dataset.closing) return; // already saved
    try { onSave(); toast(done); shut(e.currentTarget); } catch (x) { setError(reason(x)); }
  };
  return (
    <Dialog title={title} wide={wide} onClose={onClose} footer={<><div className="w-full empty:hidden [&>p]:mt-0"><FormError text={error} /></div><Button onClick={(e) => shut(e.currentTarget)}>Cancel</Button><Button type="submit" form={id} tone="primary">{action}</Button></>}>
      <form id={id} onSubmit={submit} onChange={() => setError("")} noValidate className="grid gap-4">{children}</form>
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

/** What everyone plans to spend, and what that comes to. */
function BudgetSummary({ people, amounts, group, onEven }: { people: Person[]; amounts: (number | null)[]; group: number | null; onEven: (each: number[]) => void }) {
  const set = amounts.filter((n) => n !== null);
  const total = sum(set);
  const [low, high] = [Math.min(...set), Math.max(...set)];
  const missing = amounts.length - set.length;
  const mine = amounts[0];
  return (
    <section aria-label="Budget" aria-live="polite" className="rounded-3xl bg-[var(--field)] p-4">
      <p className="text-sm text-muted-foreground">Total trip budget</p>
      <p className="text-4xl leading-tight font-semibold tracking-tight"><Money paise={set.length ? total : group ?? 0} /></p>
      <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[var(--line)]" aria-hidden="true">{people.map((p, i) => !!amounts[i] && <span key={p.id} className={cn("transition-[flex-grow] duration-500", tintOf(p))} style={{ flexGrow: amounts[i]!, flexBasis: 0 }} />)}</div>
      <p className="mt-3 text-sm text-muted-foreground">Budget per person</p>
      <p className="font-semibold">{!set.length ? (group ? "Not set, one budget for the group" : "Not set yet") : low === high ? <><Money paise={low} />{missing ? "" : " each"}</> : <><Money paise={low} /> to <Money paise={high} /></>}</p>
      {set.length > 0 && missing > 0 && <p className="text-sm text-muted-foreground">{missing} {missing === 1 ? "person has" : "people have"} no budget yet</p>}
      {!set.length && group !== null ? <Button small className="mt-3" onClick={() => onEven(Object.values(equalShares(group, people.map((p) => p.id))))}>Split it equally</Button>
        : mine !== null && people.length > 1 && (missing > 0 || low !== high) && <Button small className="mt-3" onClick={() => onEven(people.map(() => mine))}>Give everyone {formatPaise(mine)}</Button>}
    </section>
  );
}

/** New trip, or changes to one. The folder on the left is the one that ends up on the Trips page. */
export function TripForm({ trip, onClose, onSaved }: { trip?: Trip; onClose: () => void; onSaved?: (id: string) => void }) {
  const d = useData();
  const form = useId();
  const [t, set] = useState<Trip>(trip ?? { id: newId(), name: "", stops: [{ place: "", start: "", end: "" }], budget: null, members: [ME] });
  const [amounts, setAmounts] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(trip?.budgets ?? {}).map(([id, n]) => [id, plainRupees(n)])));
  const [fresh, setFresh] = useState<Person[]>([]); // friends made here, saved together with the trip
  const [typed, setTyped] = useState("");
  // With one stop, the place is the trip's name. Older trips can have a place of its own.
  const [route, setRoute] = useState(!!trip && (trip.stops.length > 1 || trip.stops[0].place !== trip.name));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Trip | null>(null);

  const change = (x: Partial<Trip>) => { set((old) => ({ ...old, ...x })); setError(""); };
  const stop = (i: number, x: Partial<Trip["stops"][number]>) => change({ stops: t.stops.map((s, n) => (n === i ? { ...s, ...x } : s)) });
  const find = (id: string) => fresh.find((p) => p.id === id) ?? personOf(d, id);
  const people = t.members.map(find);
  const others = [...d.friends, ...fresh].filter((f) => !t.members.includes(f.id));
  const matching = others.filter((f) => f.name.toLowerCase().includes(typed.trim().toLowerCase())).slice(0, 8);
  const stops = route ? t.stops : [{ ...t.stops[0], place: t.name }];
  const dated = stops.every((s) => s.start && s.end);

  const join = (id: string) => { change({ members: [...t.members, id] }); setTyped(""); };
  /** The person a typed name stands for: someone already known, or somebody new. */
  const named = (): { person: Person; isNew: boolean } => {
    const name = typed.trim();
    if (!name) throw new Problem("Type a name first.");
    const known = [...d.friends, ...fresh].find((f) => f.name.toLowerCase() === name.toLowerCase());
    if (known && t.members.includes(known.id)) throw new Problem(`${known.name} is already on this trip.`);
    return { person: known ?? { id: newId(), name, email: "", phone: "" }, isNew: !known };
  };
  const add = () => { try { const { person, isNew } = named(); if (isNew) setFresh([...fresh, person]); join(person.id); } catch (x) { setError(reason(x)); } };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (e.currentTarget.closest("dialog")!.dataset.closing || saved) return;
    try {
      const last = typed.trim() ? named() : null; // a name typed but not added yet still counts
      const members = last ? [...t.members, last.person.id] : t.members;
      const all = last?.isNew ? [...fresh, last.person] : fresh;
      const budgets: Record<string, number> = {};
      for (const id of members) {
        if (!amounts[id]?.trim()) continue;
        const n = parseRupees(amounts[id]);
        if (n === null) throw new Problem(`Enter ${id === ME ? "your" : `${all.find((p) => p.id === id)?.name ?? nameOf(d, id)}'s`} budget as a number, like 5000, or leave it empty.`);
        budgets[id] = n;
      }
      if (!t.name.trim()) throw new Problem("Say where you're going.");
      if (!dated) throw new Problem(route ? "Every stop needs its dates." : "Choose the day you leave and the day you come back.");
      // A group budget from before personal budgets stays until someone gets one of their own.
      const next: Trip = { ...t, members, stops, budgets: Object.keys(budgets).length || trip?.budgets || !trip ? budgets : undefined };
      saveTrip(next, undefined, all.filter((p) => members.includes(p.id)));
      if (trip) { toast("Trip saved."); shut(e.currentTarget); } else setSaved({ ...next, budget: Object.keys(budgets).length ? sum(Object.values(budgets)) : null });
    } catch (x) { setError(reason(x)); }
  };

  const values = t.members.map((id) => (amounts[id]?.trim() ? parseRupees(amounts[id]) : null));
  const total = sum(values.filter((n) => n !== null));
  const folder = (now: Trip, papers: FolderPaper[]) => (
    <div inert aria-hidden="true"><GlassFolder title={now.name.trim() || "Your next trip"} href="#" seed={t.id} stops={now.stops.length} papers={papers} detail={dated ? range(startOf(now), endOf(now)) : "Dates to come"}
      figure={<Money paise={saved ? saved.budget ?? 0 : total || t.budget || 0} />} figureNote="total budget" people={<span className="folder-people"><Faces people={now.members.map(find)} />{countPeople(now)}</span>} /></div>
  );

  if (saved) return (
    <Dialog key="saved" title={`${saved.name.trim()} is in your vault`} onClose={onClose} footer={<><Button onClick={(e) => shut(e.currentTarget)}>Done</Button><Button tone="primary" autoFocus onClick={() => { onClose(); onSaved?.(saved.id); }}>Open trip</Button></>}>
      <div className="saved-folder mx-auto max-w-[360px] pt-9 pb-4"><Filed>{(filed) => folder(saved, filed ? [ticket(saved)] : [])}</Filed></div>
      <p className="text-center text-muted-foreground">{nights(startOf(saved), endOf(saved))}, {countPeople(saved).toLowerCase()}{saved.budget !== null && <>, <Money paise={saved.budget} /> to spend</>}</p>
    </Dialog>
  );

  const summary = <BudgetSummary people={people} amounts={values} group={trip && !trip.budgets ? trip.budget : null} onEven={(each) => setAmounts(Object.fromEntries(t.members.map((id, i) => [id, plainRupees(each[i])])))} />;
  return (
    <Dialog key="form" title={trip ? "Edit trip" : "New trip"} wide onClose={onClose}
      footer={<><div className="w-full empty:hidden [&>p]:mt-0"><FormError text={error} /></div><Button onClick={(e) => shut(e.currentTarget)}>Cancel</Button><Button type="submit" form={form} tone="primary">{trip ? "Save trip" : "Create trip"}</Button></>}>
      <form id={form} onSubmit={save} noValidate className="grid items-start gap-x-9 gap-y-7 md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="sticky top-0 grid gap-4 max-md:hidden">{folder({ ...t, stops }, [])}{summary}</aside>
        <div className="grid min-w-0 gap-7">
          <div>
            <label htmlFor={form + "to"} className="text-sm font-medium">Where are you going?</label>
            <input id={form + "to"} value={t.name} onChange={(e) => change({ name: e.target.value })} placeholder="Goa" autoFocus={!trip} autoComplete="off" maxLength={80} aria-describedby={form + "hint"}
              className="block w-full border-b-2 border-line bg-transparent pt-1 pb-2 font-display !text-4xl font-semibold outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-ring" />
            <p id={form + "hint"} className="mt-2 text-[13px] text-muted-foreground">{route ? "This is the trip's name. The places are listed below." : "This is also the trip's name, so you can write “Goa with the gang”."}</p>
          </div>

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">{route ? "Stops" : "When"}</legend>
            {!route ? <DateRange start={t.stops[0].start} end={t.stops[0].end} onChange={(start, end) => stop(0, { start, end })} /> : (
              <ol className="grid gap-5">{t.stops.map((s, i) => (
                <li key={i} className="grid gap-2">
                  <div className="flex items-end gap-2">
                    <Field label={`Stop ${i + 1}`} className="flex-1" value={s.place} onChange={(e) => stop(i, { place: e.target.value })} placeholder="Palolem" maxLength={80} />
                    {t.stops.length > 1 && <Button tone="quiet" className="size-12 px-0" aria-label={`Remove stop ${i + 1}`} onClick={() => change({ stops: t.stops.filter((_, n) => n !== i) })}><Trash2 /></Button>}
                  </div>
                  <DateRange start={s.start} end={s.end} onChange={(start, end) => stop(i, { start, end })} />
                </li>
              ))}</ol>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button small tone="quiet" className="-ml-3.5" onClick={() => { const end = t.stops.at(-1)!.end; change({ stops: [...(route ? t.stops : stops), { place: "", start: end, end }] }); setRoute(true); }}><Plus />{route ? "Add another stop" : "Going to more than one place"}</Button>
              {route && dated && <span className="text-sm font-medium">{nights(startOf(t), endOf(t))} in all</span>}
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">Who's going, and each person's budget</legend>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {people.map((p) => {
                const name = p.id === ME ? "You" : p.name;
                return (
                  <li key={p.id} className="person-card glass-drop rounded-3xl p-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar person={p} />
                      <span className="min-w-0 flex-1 leading-tight font-semibold wrap-anywhere">{name}</span>
                      {p.id !== ME && <button type="button" aria-label={`Take ${name} off the trip`} title="Remove" onClick={() => { change({ members: t.members.filter((x) => x !== p.id) }); setFresh(fresh.filter((x) => x.id !== p.id)); }} className={cn("-my-1 -mr-1.5 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--field)] hover:text-foreground", focus)}><X className="size-4" /></button>}
                    </div>
                    <label className="mt-2.5 flex items-baseline gap-1 border-b border-line pb-1 text-2xl font-semibold transition-colors focus-within:border-ring">
                      <span className="sr-only">{p.id === ME ? "Your" : `${name}'s`} budget in rupees</span><span aria-hidden="true" className={amounts[p.id] ? "" : "text-muted-foreground"}>₹</span>
                      <input inputMode="decimal" autoComplete="off" placeholder="0" value={amounts[p.id] ?? ""} onChange={(e) => { setAmounts({ ...amounts, [p.id]: e.target.value }); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                        className="w-full min-w-0 bg-transparent !text-2xl tabular-nums outline-none placeholder:text-muted-foreground/60" />
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex gap-2">
              <input aria-label="Add a person" placeholder="Add a person by name" value={typed} onChange={(e) => { setTyped(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} autoComplete="off" maxLength={60}
                className={cn("h-12 min-w-0 flex-1 rounded-2xl border border-line bg-[var(--field)] px-4 placeholder:text-muted-foreground focus:border-ring", focus)} />
              <Button className="h-12" onClick={add}><Plus />Add</Button>
            </div>
            {matching.length > 0 && <div className="mt-2.5 flex flex-wrap items-center gap-1.5"><span className="mr-1 text-[13px] text-muted-foreground">Your friends</span>{matching.map((f) => <button key={f.id} type="button" aria-label={`Add ${f.name}`} onClick={() => join(f.id)} className={cn("flex h-10 max-w-full items-center gap-2 rounded-full border border-line pr-3.5 pl-1.5 text-sm font-medium transition-colors hover:bg-[var(--drop-hover)]", focus)}><Avatar person={f} size="sm" /><span className="truncate">{f.name}</span></button>)}</div>}
          </fieldset>
          <div className="md:hidden">{summary}</div>
        </div>
      </form>
    </Dialog>
  );
}

/** Puts the ticket in a moment after the folder shows, so it is seen dropping in. */
function Filed({ children }: { children: (filed: boolean) => ReactNode }) {
  const [filed, setFiled] = useState(false);
  useEffect(() => { const t = setTimeout(() => setFiled(true), 260); return () => clearTimeout(t); }, []);
  return children(filed);
}

export function ExpenseForm({ expense, tripId, paidBy, onClose }: { expense?: Expense; tripId?: string; paidBy?: string; onClose: () => void }) {
  const d = useData();
  const trips = newestTrips(d.trips);
  const field = useId();
  const [trip, setTrip] = useState(() => trips.find((t) => t.id === (expense?.trip ?? tripId)) ?? trips[0]);
  const [amount, setAmount] = useState(expense ? plainRupees(expense.amount) : "");
  const [e, set] = useState(() => ({ title: expense?.title ?? "", category: (expense?.category ?? "food") as Category, paidBy: expense?.paidBy ?? paidBy ?? ME, date: expense?.date ?? today(), split: expense?.split ?? ("equal" as const), note: expense?.note ?? "" }) as Pick<Expense, "title" | "category" | "paidBy" | "date" | "split" | "note">);
  const [on, setOn] = useState<string[]>(expense ? Object.keys(expense.shares) : trip.members);
  const [exact, setExact] = useState<Record<string, string>>(() => (expense?.split === "exact" ? Object.fromEntries(Object.entries(expense.shares).map(([id, n]) => [id, plainRupees(n)])) : {}));

  const total = parseRupees(amount) ?? 0;
  const people = trip.members.filter((id) => on.includes(id));
  const shares = e.split === "equal" ? equalShares(total, people.length ? people : [""]) : Object.fromEntries(people.map((id) => [id, parseRupees(exact[id] || "0") ?? 0]));
  const gap = total - sum(Object.values(shares));
  // What each person would have left of their own budget once this is saved.
  const left = Object.fromEntries(standings(d, trip).map((s) => [s.id, s.left === null ? null : s.left + (expense?.shares[s.id] ?? 0) - (people.includes(s.id) ? shares[s.id] ?? 0 : 0)]));

  return (
    <FormDialog wide title={expense ? "Edit expense" : "Add expense"} action={expense ? "Save expense" : "Add expense"} done={expense ? "Expense saved." : "Expense added."} onClose={onClose}
      onSave={() => saveExpense({ ...e, id: expense?.id ?? newId(), trip: trip.id, amount: total, shares: people.length ? shares : {} })}>
      <div className="grid gap-x-9 gap-y-6 md:grid-cols-2">
        <div className="grid min-w-0 content-start gap-4">
          <div>
            <label htmlFor={field} className="text-sm font-medium">Amount</label>
            <div className="flex items-baseline gap-1.5 border-b-2 border-line text-5xl font-semibold tracking-tight transition-colors focus-within:border-ring"><span aria-hidden="true" className={amount ? "" : "text-muted-foreground"}>₹</span>
              <input id={field} inputMode="decimal" value={amount} onChange={(x) => setAmount(x.target.value)} placeholder="0" autoFocus autoComplete="off" className="w-full min-w-0 bg-transparent pb-1 !text-5xl tabular-nums outline-none placeholder:text-muted-foreground/60" /></div>
          </div>
          <Field label="What was it for?" value={e.title} onChange={(x) => set({ ...e, title: x.target.value })} placeholder="Dinner at the beach" maxLength={80} />
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Category</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORIES.map((c) => (
                <label key={c.id} className="relative flex flex-col items-center gap-1 rounded-3xl py-2 text-[13px] font-medium transition-colors hover:bg-[var(--field)] has-checked:glass-drop has-focus-visible:ring-2 has-focus-visible:ring-ring">
                  <input type="radio" name="category" className="absolute inset-0 opacity-0" checked={e.category === c.id} onChange={() => set({ ...e, category: c.id })} />
                  <CategoryIcon id={c.id} />{c.label}
                </label>
              ))}
            </div>
          </fieldset>
          {!expense && !tripId && trips.length > 1 && (
            <Select label="Trip" value={trip.id} onChange={(x) => { const t = trips.find((y) => y.id === x.target.value)!; setTrip(t); setOn(t.members); setExact({}); if (!t.members.includes(e.paidBy)) set({ ...e, paidBy: ME }); }}>
              {trips.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          )}
          <Field label="Description (optional)" value={e.note} onChange={(x) => set({ ...e, note: x.target.value })} maxLength={300} />
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <Select label="Paid by" value={e.paidBy} onChange={(x) => set({ ...e, paidBy: x.target.value })}>{trip.members.map((id) => <option key={id} value={id}>{nameOf(d, id)}</option>)}</Select>
          <DateField label="Date" value={e.date} onChange={(date) => set({ ...e, date })} />
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-medium">Who is it for?</legend>
            <Segments label="How to split" value={e.split} options={[{ id: "equal", label: "Equally" }, { id: "exact", label: "Exact amounts" }]} onChange={(split) => set({ ...e, split })} />
            {trip.members.length > 1 && <div className="mt-2 -ml-2 flex flex-wrap">{people.length < trip.members.length && <Button small tone="quiet" onClick={() => setOn(trip.members)}>Everyone</Button>}{(people.length !== 1 || people[0] !== e.paidBy) && <Button small tone="quiet" onClick={() => setOn([e.paidBy])}>Only {e.paidBy === ME ? "you" : nameOf(d, e.paidBy)}</Button>}</div>}
            <ul className="mt-1 divide-y divide-line">
              {trip.members.map((id) => {
                const rest = left[id];
                return (
                  <li key={id} className="flex items-center gap-3">
                    <Check checked={on.includes(id)} onChange={(yes) => setOn(yes ? [...on, id] : on.filter((x) => x !== id))}><Avatar person={personOf(d, id)} size="sm" /><span className="min-w-0 py-1.5 leading-tight"><span className="block wrap-anywhere">{nameOf(d, id)}</span>{on.includes(id) && rest !== null && total > 0 && <span className={cn("block text-[13px]", rest < 0 ? "font-medium text-bad" : "text-muted-foreground")}><Money paise={Math.abs(rest)} /> {rest < 0 ? "over budget" : "of budget left"}</span>}</span></Check>
                    {on.includes(id) && (e.split === "equal" ? <Money paise={shares[id] ?? 0} className="font-medium" /> : (
                      <input aria-label={`${nameOf(d, id)}'s share in rupees`} inputMode="decimal" placeholder="0" value={exact[id] ?? ""} onChange={(x) => setExact({ ...exact, [id]: x.target.value })}
                        className={cn("h-10 w-28 rounded-xl border border-line bg-[var(--field)] px-3 text-right tabular-nums", focus)} />
                    ))}
                  </li>
                );
              })}
            </ul>
            {e.split === "exact" && total > 0 && <p aria-live="polite" className={gap ? "mt-2 text-sm font-medium text-bad" : "mt-2 text-sm font-medium text-good"}>{gap === 0 ? "Adds up." : `${formatPaise(Math.abs(gap))} ${gap > 0 ? "still to assign" : "too much"}.`}</p>}
          </fieldset>
        </div>
      </div>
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
      <DateField label="Date" value={date} onChange={setDate} />
      <Select label="How" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</Select>
    </FormDialog>
  );
}
