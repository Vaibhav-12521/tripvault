import { useState } from "react";
import type { CSSProperties, FormEvent, MouseEvent } from "react";
import { ArrowLeft, MapPin, Pencil, Plus, Search, Trash2, X } from "lucide-react";

import { ExpenseForm, FriendForm, TripForm } from "@/components/app/forms";
import { CategorySplit, countPeople, DueList, ExpenseList, PaymentList, statusText, TripFolder } from "@/components/app/lists";
import { Avatar, Button, Confirm, Dialog, Empty, Field, focus, FormError, Meter, Money, nights, Panel, range, reason, SectionHead, shut, toast } from "@/components/app/ui";
import { TripMap } from "@/components/ui/glass-folder-cards";
import { formatPaise, parseRupees, plainRupees } from "@/lib/money";
import { go } from "@/lib/route";
import { cn } from "@/lib/utils";
import { dues, endOf, ME, nameOf, newest, newestTrips, newId, personOf, Problem, removeFriend, removeTrip, saveTrip, spentOn, standings, startOf, statusOf, sum, useData, type Person, type Standing, type Trip } from "@/lib/store";

const BackLink = ({ to, children }: { to: string; children: string }) => <a href={`#/${to}`} className="mb-1 inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="size-4" />{children}</a>;

export function Trips() {
  const d = useData();
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const all = newestTrips(d.trips);
  const having = (status: string) => all.filter((t) => statusOf(t) === status);
  const sorted = [...having("now"), ...having("upcoming").reverse(), ...having("past")];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = sorted.filter((t) => {
    const text = [t.name, ...t.stops.map((s) => s.place), ...t.members.map((id) => nameOf(d, id))].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  return (
    <>
      <h1 className="sr-only">Trips</h1>
      {/* Level with the navbar. Where space is short, search is a round button that opens across the bar when tapped. */}
      <div className="relative -mt-14 mb-5 flex h-11 items-center justify-between gap-3 md:-mt-13">
        {all.length > 0 && (
          <div className="trip-search glass-panel group h-11 rounded-full focus-within:ring-2 focus-within:ring-ring">
            <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4" aria-hidden="true" />
            <input type="search" aria-label="Search trips by name, place or friend" placeholder="Search trips" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" enterKeyHint="search"
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
              className="size-full cursor-pointer rounded-full bg-transparent pr-11 pl-10 outline-none placeholder:text-muted-foreground focus:cursor-text [&::-webkit-search-cancel-button]:hidden" />
            {/* Keeps the cursor in the box while pressed, so the box doesn't close before the tap counts. */}
            <button type="button" aria-label={query ? "Clear search" : "Close search"} data-empty={!query || undefined} onPointerDown={(e) => e.preventDefault()}
              onClick={(e) => { const box = e.currentTarget.parentElement!.querySelector("input")!; if (query) { setQuery(""); box.focus(); } else { box.blur(); e.currentTarget.blur(); } }}
              className="absolute top-0 right-0 grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" /></button>
            {query && <i aria-hidden="true" className="trip-search-on absolute top-0 right-0 size-3 rounded-full bg-ring" />}
          </div>
        )}
        <Button tone="primary" className="ml-auto max-sm:size-11 max-sm:px-0" title="New trip" onClick={() => setCreating(true)}><Plus /><span className="max-sm:sr-only">New trip</span></Button>
      </div>
      {!all.length ? <Panel><Empty title="No trips yet" text="Give it a name, add one or more places with dates, and pick who's going."><Button tone="primary" onClick={() => setCreating(true)}><Plus />New trip</Button></Empty></Panel>
        : found.length ? <div className="folder-all" style={{ "--total": all.length } as CSSProperties}>{found.map((t) => <TripFolder key={t.id} trip={t} />)}</div>
        : <Panel><Empty title="No trips found" text="Try a trip name, a place or a friend's name." /></Panel>}
      <p role="status" className="sr-only">{words.length > 0 && `${found.length} ${found.length === 1 ? "trip" : "trips"} found`}</p>
      {creating && <TripForm onClose={() => setCreating(false)} onSaved={(id) => go(`trips/${id}`)} />}
    </>
  );
}

export function TripDetails({ id }: { id: string }) {
  const d = useData();
  const [form, setForm] = useState<"edit" | "expense" | "friends" | "delete" | null>(null);
  const [member, setMember] = useState<string | null>(null);
  const trip = d.trips.find((t) => t.id === id);
  if (!trip) return <><BackLink to="trips">Trips</BackLink><Panel><Empty title="This trip isn't here" text="It may have been deleted." /></Panel></>;
  const expenses = newest(d.expenses.filter((e) => e.trip === id));
  const payments = newest(d.payments.filter((p) => p.trip === id));
  const owed = dues(d, trip).map((x) => ({ ...x, trip }));
  const spent = spentOn(d, id);
  const left = trip.budget === null ? null : trip.budget - spent;
  const money = [["Total budget", trip.budget, ""], ["Total expenses", spent, ""], ["Paid back", sum(payments.map((p) => p.amount)), payments.length ? "text-good" : ""], ["Still unpaid", sum(owed.map((x) => x.amount)), owed.length ? "text-bad" : ""]] as const;
  return (
    <>
      <div className="relative -mt-14 mb-5 flex h-11 items-center justify-between gap-3 md:-mt-13">
        <a href="#/trips" className={cn("glass-drop inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors hover:bg-[var(--drop-hover)] max-sm:w-11 max-sm:justify-center max-sm:px-0", focus)}><ArrowLeft className="size-4" /><span className="max-sm:sr-only">All trips</span></a>
        <Button tone="primary" title="Add expense" className="max-sm:size-11 max-sm:px-0" onClick={() => setForm("expense")}><Plus /><span className="max-sm:sr-only">Add expense</span></Button>
      </div>

      <div className="grid gap-4 *:min-w-0 lg:grid-cols-[1.35fr_1fr]">
        <section className="round-panel flex flex-col overflow-hidden shadow-[0_14px_30px_-14px_var(--glass-shadow)]">
          <TripMap seed={trip.id} places={trip.stops.map((s) => s.place)} className="min-h-36 flex-1 sm:min-h-44" />
          <div className="trip-front -mt-6 p-4.5 pt-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className={cn("min-w-0 font-display text-4xl leading-[1.05] font-semibold text-balance wrap-anywhere sm:text-5xl", trip.name.length > 28 && "text-3xl sm:text-4xl")}>{trip.name}</h1>
              <div className="flex gap-2"><Button onClick={() => setForm("edit")}><Pencil />Edit</Button><Button aria-label="Delete trip" title="Delete trip" className="w-11 px-0" onClick={() => setForm("delete")}><Trash2 /></Button></div>
            </div>
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
              {([["Dates", range(startOf(trip), endOf(trip))], ["Length", nights(startOf(trip), endOf(trip))], ["Going", countPeople(trip)], ["Status", statusText(trip)]] as const).map(([k, v]) => <div key={k}><dt className="text-[13px] text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
          </div>
        </section>

        <Panel className="flex flex-col justify-between gap-5" aria-label="Money">
          {left !== null ? (
            <div>
              <p className="text-muted-foreground">{left < 0 ? "Over budget by" : "Left to spend"}</p>
              <p className={cn("mb-3 text-5xl leading-tight font-semibold tracking-tight sm:text-6xl", left < 0 && "text-bad")}><Money paise={Math.abs(left)} /></p>
              <Meter value={spent} max={trip.budget!} label="Trip budget used, in rupees" className="h-2.5" />
            </div>
          ) : (
            <div>
              <p className="text-muted-foreground">Spent so far</p>
              <p className="mb-3 text-5xl leading-tight font-semibold tracking-tight sm:text-6xl"><Money paise={spent} /></p>
              <Button small onClick={() => setForm("edit")}>Set budgets</Button>
            </div>
          )}
          <dl className="flex flex-wrap gap-x-6 gap-y-4 border-t border-line pt-4">{money.map(([k, v, tint]) => <div key={k} className="grow basis-[40%]"><dt className="text-sm text-muted-foreground">{k}</dt><dd className={cn("text-2xl leading-tight font-semibold", tint)}>{v === null ? "Not set" : <Money paise={v} />}</dd></div>)}</dl>
        </Panel>
      </div>

      <section className="mt-7">
        <SectionHead title="Friends on this trip"><Button small onClick={() => setForm("friends")}><Plus />Add friends</Button></SectionHead>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,258px),1fr))] gap-2.5 sm:gap-3.5">{standings(d, trip).map((s) => <li key={s.id} className="min-w-0"><PersonCard trip={trip} standing={s} onOpen={() => setMember(s.id)} /></li>)}</ul>
      </section>

      <div className="mt-7 grid items-start gap-4 *:min-w-0 lg:grid-cols-[1.35fr_1fr]">
        <Panel><SectionHead title="Payment records">{expenses.length > 0 && <Button small aria-label="Add a payment record" onClick={() => setForm("expense")}><Plus />Add</Button>}</SectionHead>
          {expenses.length ? <ExpenseList expenses={expenses} /> : <Empty title="No payments yet" text="Add what someone paid, choose who it was for, and everyone's balance is worked out for you."><Button tone="primary" onClick={() => setForm("expense")}><Plus />Add the first one</Button></Empty>}
        </Panel>
        <div className="grid gap-4 *:min-w-0">
          <Panel>
            <SectionHead title="Settle up" />
            {owed.length ? <DueList dues={owed} /> : <p className="text-sm text-muted-foreground">{spent ? "Everyone is settled." : "Who pays whom shows up here once there are expenses."}</p>}
            {payments.length > 0 && <div className="mt-3 border-t border-line pt-4"><h3 className="font-semibold">Payment history</h3><PaymentList payments={payments} /></div>}
          </Panel>
          {expenses.length > 0 && <Panel><SectionHead title="By category" /><CategorySplit expenses={expenses} /></Panel>}
          {(trip.stops.length > 1 || trip.stops[0].place !== trip.name) && (
            <Panel>
              <SectionHead title="Itinerary" />
              <ol>{trip.stops.map((s, i) => (
                <li key={i} className="relative flex gap-3 pb-4 last:pb-0"><span className="glass-drop z-1 grid size-8 shrink-0 place-items-center rounded-full"><MapPin className="size-4" /></span>{i < trip.stops.length - 1 && <i className="absolute top-8 bottom-0 left-[15.5px] w-px bg-[var(--line)]" />}<span className="min-w-0"><strong className="block font-medium wrap-anywhere">{s.place}</strong><span className="block text-[13px] text-muted-foreground">{range(s.start, s.end)}</span></span></li>
              ))}</ol>
            </Panel>
          )}
        </div>
      </div>
      {form === "edit" && <TripForm trip={trip} onClose={() => setForm(null)} />}
      {form === "expense" && <ExpenseForm tripId={id} onClose={() => setForm(null)} />}
      {form === "friends" && <AddFriends trip={trip} onClose={() => setForm(null)} />}
      {member && trip.members.includes(member) && <Member trip={trip} id={member} onClose={() => setMember(null)} />}
      {form === "delete" && <Confirm title={`Delete ${trip.name}?`} text={`Its ${expenses.length} expenses and ${payments.length} payments go too. This can't be undone.`} action="Delete trip" onYes={() => { removeTrip(trip); go("trips"); }} onClose={() => setForm(null)} />}
    </>
  );
}

/** What a person's money needs next: nothing, to be paid, or to pay. */
const moneyText = (s: Standing) => (s.balance > 0 ? "Gets back" : s.balance < 0 ? "Has to pay" : s.share || s.paid ? "All settled" : "Nothing spent yet");

/** One friend's budget: the ring round their picture fills up as their own share of the costs grows. */
function PersonCard({ trip, standing: s, onOpen }: { trip: Trip; standing: Standing; onOpen: () => void }) {
  const d = useData();
  const used = s.budget === null ? 0 : s.budget ? Math.min(1, s.share / s.budget) : s.share ? 1 : 0;
  const over = s.left !== null && s.left < 0;
  return (
    <Panel className="h-full p-0 sm:p-0">
      <button type="button" onClick={onOpen} aria-label={`${nameOf(d, s.id)}: open their money on ${trip.name}`} className={cn("round-panel flex size-full flex-col gap-3 p-4 sm:gap-4 sm:p-4.5 text-left", focus)}>
        <span className="flex w-full items-center gap-3">
          <span className="relative grid size-13 shrink-0 place-items-center">
            <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="var(--line)" strokeWidth="3" />{used > 0 && <circle cx="26" cy="26" r="24" fill="none" stroke={over ? "var(--bad-fill)" : "var(--good-fill)"} strokeWidth="3" strokeLinecap="round" pathLength="1" strokeDasharray={`${used} 1`} className="transition-[stroke-dasharray] duration-500" />}</svg>
            <Avatar person={personOf(d, s.id)} />
          </span>
          <span className="min-w-0 flex-1"><strong className="line-clamp-2 leading-tight font-semibold wrap-anywhere">{nameOf(d, s.id)}</strong><span className={cn("text-[13px]", s.balance > 0 ? "text-good" : s.balance < 0 ? "text-bad" : "text-muted-foreground")}>{moneyText(s)}{s.balance !== 0 && <> <Money paise={Math.abs(s.balance)} className="font-semibold" /></>}</span></span>
        </span>
        <span className="mt-auto block w-full">
          {s.left === null ? <span className="block text-2xl leading-tight font-semibold text-muted-foreground">No budget</span> : <span className={cn("block text-3xl leading-tight font-semibold tracking-tight", over && "text-bad")}><Money paise={Math.abs(s.left)} /> <span className="text-base font-medium tracking-normal">{over ? "over" : "remaining"}</span></span>}
          <span className="mt-2 flex justify-between gap-3 border-t border-line pt-2 text-sm"><span><span className="text-muted-foreground">Budget</span> {s.budget === null ? "not set" : <Money paise={s.budget} className="font-semibold" />}</span><span><span className="text-muted-foreground">Spent</span> <Money paise={s.share} className="font-semibold" /></span></span>
        </span>
      </button>
    </Panel>
  );
}

/** Type a new friend's name, or pick someone you already added. */
function AddFriends({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const d = useData();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Person | null>(null);
  const others = d.friends.filter((f) => !trip.members.includes(f.id));
  const join = (f: Person, isNew = false) => {
    const budget = amount.trim() ? parseRupees(amount) : null;
    if (amount.trim() && budget === null) throw new Problem("Enter the budget as a number, like 5000, or leave it empty.");
    saveTrip({ ...trip, members: [...trip.members, f.id], budgets: budget === null ? trip.budgets : { ...trip.budgets, [f.id]: budget } }, `Added ${f.name.trim()} to ${trip.name}`, isNew ? [f] : []);
    toast(`${f.name.trim()} is on the trip.`); setName(""); setAmount(""); setError("");
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const known = others.find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
    try { join(known ?? { id: newId(), name, email: "", phone: "" }, !known); } catch (x) { setError(reason(x)); }
  };
  return (
    <Dialog title="Add friends" onClose={onClose} footer={<Button onClick={(e) => shut(e.currentTarget)}>Done</Button>}>
      <form onSubmit={add} noValidate>
        <div className="flex flex-wrap items-end gap-2"><Field label="Friend's name" className="min-w-40 flex-1" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} autoFocus autoComplete="off" maxLength={60} /><Field label="Budget in ₹" className="w-28" inputMode="decimal" placeholder="5000" value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} autoComplete="off" /><Button type="submit" tone="primary" className="h-12">Add</Button></div>
        <FormError text={error} />
        {trip.budget !== null && !trip.budgets && <p className="mt-3 text-[13px] text-muted-foreground">This trip has one budget of {formatPaise(trip.budget)} for the group. A personal budget replaces it.</p>}
      </form>
      {others.length > 0 && <><h3 className="mt-6 text-sm font-semibold">Friends you've added before</h3>
        <ul className="mt-1 divide-y divide-line">{others.map((f) => (
          <li key={f.id} className="flex items-center gap-3 py-2.5"><Avatar person={f} size="sm" /><span className="min-w-0 flex-1 wrap-anywhere">{f.name}</span>
            {!d.trips.some((t) => t.members.includes(f.id)) && <Button small tone="quiet" className="w-9 px-0" aria-label={`Delete ${f.name}`} title="Delete" onClick={() => setRemoving(f)}><Trash2 /></Button>}
            <Button small aria-label={`Add ${f.name}`} onClick={() => { try { join(f); } catch (x) { setError(reason(x)); } }}><Plus />Add</Button></li>
        ))}</ul></>}
      {removing && <Confirm title={`Delete ${removing.name}?`} text="They disappear from your friends." action="Delete friend" onYes={() => removeFriend(removing)} onClose={() => setRemoving(null)} />}
    </Dialog>
  );
}

/** One person's money on this trip: their own budget, and separately what they paid and owe. */
function Member({ trip, id, onClose }: { trip: Trip; id: string; onClose: () => void }) {
  const d = useData();
  const [form, setForm] = useState<"expense" | "edit" | null>(null);
  const [error, setError] = useState("");
  const person = personOf(d, id);
  const s = standings(d, trip).find((x) => x.id === id)!;
  const [budget, setBudget] = useState(s.budget === null ? "" : plainRupees(s.budget));
  const typed = budget.trim() ? parseRupees(budget) : null;
  const expenses = newest(d.expenses.filter((e) => e.trip === trip.id && (e.paidBy === id || e.shares[id] !== undefined)));
  const contact = [person.phone, person.email].filter(Boolean).join(", ");
  const me = id === ME;
  const leave = (e: MouseEvent<HTMLElement>) => { const button = e.currentTarget; try { saveTrip({ ...trip, members: trip.members.filter((x) => x !== id) }, `Took ${person.name} off ${trip.name}`); shut(button); } catch (x) { setError(reason(x)); } };
  const saveBudget = (e: FormEvent) => {
    e.preventDefault();
    try {
      if (budget.trim() && typed === null) throw new Problem("Enter the budget as a number, like 5000, or leave it empty.");
      const { [id]: _, ...rest } = trip.budgets ?? {};
      if (typed === null && !trip.budgets) return;
      saveTrip({ ...trip, budgets: typed === null ? rest : { ...rest, [id]: typed } }, `Changed ${me ? "your" : `${person.name}'s`} budget for ${trip.name}`);
      setError(""); toast("Budget saved.");
    } catch (x) { setError(reason(x)); }
  };
  const line = (label: string, amount: number, tint = "", strong = false) => <div className="flex justify-between gap-4 py-2"><dt className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</dt><dd className={cn("font-semibold", tint)}><Money paise={amount} /></dd></div>;
  return (
    <Dialog title={nameOf(d, id)} onClose={onClose} footer={<>{!me && <Button tone="bad" className="mr-auto" onClick={leave}>Take off trip</Button>}<Button tone="primary" onClick={() => setForm("expense")}><Plus />{me ? "Add an expense you paid" : "Add an expense they paid"}</Button></>}>
      {(contact || !me) && <p className="-mt-1 mb-4 flex flex-wrap items-center gap-x-3 text-sm wrap-anywhere text-muted-foreground">{contact || "No phone or email"}{!me && <Button small tone="quiet" className="text-foreground" onClick={() => setForm("edit")}><Pencil />Edit</Button>}</p>}
      <form onSubmit={saveBudget} noValidate className="flex items-end gap-2"><Field label={me ? "Your budget in ₹" : "Their budget in ₹"} className="flex-1" inputMode="decimal" placeholder="Not set" value={budget} onChange={(e) => { setBudget(e.target.value); setError(""); }} autoComplete="off" /><Button type="submit" className="h-12" disabled={typed === s.budget && (typed !== null || !budget.trim())}>Save</Button></form>
      {trip.budget !== null && !trip.budgets && <p className="mt-2 text-[13px] text-muted-foreground">This trip has one budget of {formatPaise(trip.budget)} for the group. A personal budget replaces it.</p>}
      <FormError text={error} />
      <dl className="mt-3 divide-y divide-line">{line(me ? "Your own costs" : "Their own costs", s.share)}{s.left !== null && line(s.left < 0 ? "Over budget" : "Remaining budget", Math.abs(s.left), s.left < 0 ? "text-bad" : "text-good", true)}</dl>
      <h3 className="mt-5 text-sm font-semibold">Between friends</h3>
      <dl className="divide-y divide-line">{line(me ? "You paid for the trip" : "They paid for the trip", s.paid)}{s.sent > 0 && line("Paid back to others", s.sent)}{s.received > 0 && line("Got back from others", s.received)}{s.balance === 0 ? <div className="py-2 font-semibold">{moneyText(s)}</div> : line(moneyText(s), Math.abs(s.balance), s.balance < 0 ? "text-bad" : "text-good", true)}</dl>
      <h3 className="mt-5 mb-1 text-sm font-semibold">{me ? "Your expenses" : "Their expenses"}</h3>
      {expenses.length ? <ExpenseList expenses={expenses} who={id} /> : <p className="text-sm text-muted-foreground">Nothing on this trip yet.</p>}
      {form === "expense" && <ExpenseForm tripId={trip.id} paidBy={id} onClose={() => setForm(null)} />}
      {form === "edit" && <FriendForm friend={person} onClose={() => setForm(null)} />}
    </Dialog>
  );
}
