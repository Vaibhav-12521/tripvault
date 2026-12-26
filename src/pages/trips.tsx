import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { ArrowLeft, ChevronRight, MapPin, Pencil, Plus, Search, Trash2, X } from "lucide-react";

import { ExpenseForm, FriendForm, TripForm } from "@/components/app/forms";
import { BudgetBar, CategorySplit, DueList, ExpenseList, PaymentList, TripFolder } from "@/components/app/lists";
import { Avatar, Button, Confirm, Dialog, Empty, Field, FormError, Money, PageHead, Panel, range, reason, SectionHead, toast } from "@/components/app/ui";
import { go } from "@/lib/route";
import { dues, endOf, ME, nameOf, newest, newestTrips, newId, personOf, removeFriend, removeTrip, savePerson, saveTrip, spentOn, standings, startOf, statusOf, sum, useData, type Person, type Trip } from "@/lib/store";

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
  return (
    <>
      <PageHead title={trip.name} back={<BackLink to="trips">Trips</BackLink>}>
        <Button aria-label="Delete trip" title="Delete trip" className="w-11 px-0" onClick={() => setForm("delete")}><Trash2 /></Button>
        <Button className="max-sm:flex-1" onClick={() => setForm("edit")}><Pencil />Edit</Button>
        <Button tone="primary" className="max-sm:flex-1" onClick={() => setForm("expense")}><Plus />Add expense</Button>
      </PageHead>
      <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-[1fr_1.2fr] md:grid-rows-[auto_1fr] xl:grid-cols-[1fr_1.1fr_1.6fr] xl:grid-rows-none">
        <div className="grid gap-4 *:min-w-0 max-md:contents">
          <Panel>
            <p className="text-sm text-muted-foreground">{range(startOf(trip), endOf(trip))}</p>
            <p className="mt-1 mb-3 text-4xl font-bold tracking-tight"><Money paise={spent} /></p>
            {trip.budget !== null ? <BudgetBar spent={spent} budget={trip.budget} /> : <Button small onClick={() => setForm("edit")}>Set a budget</Button>}
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
              <div><dt className="text-sm text-muted-foreground">Paid back</dt><dd className="text-xl font-semibold text-good"><Money paise={sum(payments.map((p) => p.amount))} /></dd></div>
              <div><dt className="text-sm text-muted-foreground">Still unpaid</dt><dd className="text-xl font-semibold text-bad"><Money paise={sum(owed.map((x) => x.amount))} /></dd></div>
            </dl>
          </Panel>
          <Panel>
            <SectionHead title="Itinerary" />
            <ol>{trip.stops.map((s, i) => (
              <li key={i} className="relative flex gap-3 pb-4 last:pb-0"><span className="glass-drop z-1 grid size-8 shrink-0 place-items-center rounded-full"><MapPin className="size-4" /></span>{i < trip.stops.length - 1 && <i className="absolute top-8 bottom-0 left-[15.5px] w-px bg-[var(--line)]" />}<span className="min-w-0"><strong className="block font-medium wrap-anywhere">{s.place}</strong><span className="block text-[13px] text-muted-foreground">{range(s.start, s.end)}</span></span></li>
            ))}</ol>
          </Panel>
        </div>
        <div className="grid gap-4 *:min-w-0 max-md:contents">
          <Panel>
            <SectionHead title="Trip members"><Button small onClick={() => setForm("friends")}><Plus />Add friends</Button></SectionHead>
            <ul className="-mx-2 divide-y divide-line">{standings(d, trip).map((s) => (
              <li key={s.id}><button type="button" onClick={() => setMember(s.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left outline-none hover:bg-[var(--field)] focus-visible:ring-2 focus-visible:ring-ring"><Avatar person={personOf(d, s.id)} />
                <span className="min-w-0 flex-1"><strong className="block font-medium wrap-anywhere">{nameOf(d, s.id)}</strong><span className="block text-[13px] text-muted-foreground">paid <Money paise={s.paid} />, share <Money paise={s.share} /></span></span>
                {s.balance === 0 ? <span className="text-sm text-muted-foreground">settled</span> : <span className="text-right"><Money paise={s.balance} signed className="block font-semibold" /><span className="block text-[13px] text-muted-foreground">{s.balance > 0 ? "to get back" : "to pay"}</span></span>}<ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button></li>
            ))}</ul>
          </Panel>
          {expenses.length > 0 && <Panel className="max-md:order-last"><SectionHead title="By category" /><CategorySplit expenses={expenses} /></Panel>}
        </div>
        <div className="grid gap-4 *:min-w-0 max-md:contents md:max-xl:col-start-2 md:max-xl:row-span-2 md:max-xl:row-start-1">
          <Panel>
            <SectionHead title="Settle up" />
            {owed.length ? <DueList dues={owed} /> : <p className="text-sm text-muted-foreground">{spent ? "Everyone is settled." : "Who pays whom shows up here once there are expenses."}</p>}
          </Panel>
          <Panel><SectionHead title="Expense history" />{expenses.length ? <ExpenseList expenses={expenses} /> : <Empty title="No expenses yet" text="Add the first one and TripVault splits it for you." />}</Panel>
          <Panel><SectionHead title="Payment history" />{payments.length ? <PaymentList payments={payments} /> : <p className="text-sm text-muted-foreground">Payments you mark as paid are kept here.</p>}</Panel>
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

/** Type a new friend's name, or pick someone you already added. */
function AddFriends({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const d = useData();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Person | null>(null);
  const others = d.friends.filter((f) => !trip.members.includes(f.id));
  const join = (f: Person) => { saveTrip({ ...trip, members: [...trip.members, f.id] }, `Added ${f.name} to ${trip.name}`); toast(`${f.name} is on the trip.`); };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const known = others.find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
    const f = known ?? { id: newId(), name: name.trim(), email: "", phone: "" };
    try { if (!known) savePerson(f); join(f); setName(""); setError(""); } catch (x) { setError(reason(x)); }
  };
  return (
    <Dialog title="Add friends to trip" onClose={onClose}>
      <form onSubmit={add} noValidate className="grid gap-3">
        <div className="flex items-end gap-2"><Field label="Friend's name" className="flex-1" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} autoFocus autoComplete="off" maxLength={60} /><Button type="submit" tone="primary" className="h-12">Add</Button></div>
        <FormError text={error} />
      </form>
      {others.length > 0 && <><h3 className="mt-6 text-sm font-semibold">Friends you've added before</h3>
        <ul className="mt-1 divide-y divide-line">{others.map((f) => (
          <li key={f.id} className="flex items-center gap-3 py-2.5"><Avatar person={f} size="sm" /><span className="min-w-0 flex-1 wrap-anywhere">{f.name}</span>
            {!d.trips.some((t) => t.members.includes(f.id)) && <Button small tone="quiet" className="w-9 px-0" aria-label={`Delete ${f.name}`} title="Delete" onClick={() => setRemoving(f)}><Trash2 /></Button>}
            <Button small aria-label={`Add ${f.name}`} onClick={() => { try { join(f); setError(""); } catch (x) { setError(reason(x)); } }}><Plus />Add</Button></li>
        ))}</ul></>}
      <Button className="mt-6 w-full" onClick={onClose}>Done</Button>
      {removing && <Confirm title={`Delete ${removing.name}?`} text="They disappear from your friends." action="Delete friend" onYes={() => removeFriend(removing)} onClose={() => setRemoving(null)} />}
    </Dialog>
  );
}

/** One person's money on this trip. */
function Member({ trip, id, onClose }: { trip: Trip; id: string; onClose: () => void }) {
  const d = useData();
  const [form, setForm] = useState<"expense" | "edit" | null>(null);
  const [error, setError] = useState("");
  const person = personOf(d, id);
  const s = standings(d, trip).find((x) => x.id === id)!;
  const expenses = newest(d.expenses.filter((e) => e.trip === trip.id && (e.paidBy === id || e.shares[id] !== undefined)));
  const contact = [person.phone, person.email].filter(Boolean).join(", ");
  const leave = () => { try { saveTrip({ ...trip, members: trip.members.filter((x) => x !== id) }, `Took ${person.name} off ${trip.name}`); onClose(); } catch (x) { setError(reason(x)); } };
  const facts = [["Paid", s.paid, ""], ["Share", s.share, ""], [s.balance < 0 ? "Has to pay" : "Gets back", Math.abs(s.balance), s.balance < 0 ? "text-bad" : s.balance > 0 ? "text-good" : ""]] as const;
  return (
    <Dialog title={nameOf(d, id)} onClose={onClose}>
      {contact && <p className="-mt-3 mb-4 text-sm wrap-anywhere text-muted-foreground">{contact}</p>}
      <dl className="grid grid-cols-3 gap-2">{facts.map(([k, v, tint]) => <div key={k}><dt className="text-[13px] text-muted-foreground">{k}</dt><dd className={`text-lg font-semibold ${tint}`}><Money paise={v} /></dd></div>)}</dl>
      <Button tone="primary" className="mt-5 w-full" onClick={() => setForm("expense")}><Plus />{id === ME ? "Add an expense you paid" : "Add an expense they paid"}</Button>
      <h3 className="mt-6 mb-1 text-sm font-semibold">{id === ME ? "Your expenses" : "Their expenses"}</h3>
      {expenses.length ? <ExpenseList expenses={expenses} who={id} /> : <p className="text-sm text-muted-foreground">Nothing on this trip yet.</p>}
      {id !== ME && <div className="mt-5 grid gap-3 border-t border-line pt-5"><FormError text={error} /><div className="flex flex-wrap gap-2"><Button onClick={() => setForm("edit")}><Pencil />Edit</Button><Button tone="bad" onClick={leave}>Take off trip</Button></div></div>}
      {form === "expense" && <ExpenseForm tripId={trip.id} paidBy={id} onClose={() => setForm(null)} />}
      {form === "edit" && <FriendForm friend={person} onClose={() => setForm(null)} />}
    </Dialog>
  );
}
