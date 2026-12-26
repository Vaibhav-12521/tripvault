import { useState } from "react";
import { ArrowLeft, MapPin, Pencil, Plus, Trash2 } from "lucide-react";

import { ExpenseForm, TripForm } from "@/components/app/forms";
import { BudgetBar, CategorySplit, DueList, ExpenseList, PaymentList, TripCard } from "@/components/app/lists";
import { Avatar, Button, Confirm, Empty, Money, PageHead, Panel, range, SectionHead } from "@/components/app/ui";
import { go } from "@/lib/route";
import { dues, endOf, ME, nameOf, newest, newestTrips, personOf, removeTrip, spentOn, standings, startOf, statusOf, useData } from "@/lib/store";

export const BackLink = ({ to, children }: { to: string; children: string }) => <a href={`#/${to}`} className="mb-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="size-4" />{children}</a>;

export function Trips() {
  const d = useData();
  const [creating, setCreating] = useState(false);
  const all = newestTrips(d.trips);
  const groups = [
    { title: "Happening now", list: all.filter((t) => statusOf(t) === "now") },
    { title: "Upcoming trips", list: all.filter((t) => statusOf(t) === "upcoming").reverse(), none: "No trips coming up." },
    { title: "Past trips", list: all.filter((t) => statusOf(t) === "past"), none: "Trips move here once their last day has passed." },
  ];
  return (
    <>
      <PageHead title="Trips"><Button tone="primary" onClick={() => setCreating(true)}><Plus />New trip</Button></PageHead>
      {!all.length ? <Panel><Empty title="No trips yet" text="Give it a name, add one or more places with dates, and pick who's going."><Button tone="primary" onClick={() => setCreating(true)}><Plus />New trip</Button></Empty></Panel>
        : groups.map((g) => (g.list.length > 0 || g.none) && (
          <section key={g.title} className="mb-8"><SectionHead title={g.title} />
            {g.list.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.list.map((t) => <TripCard key={t.id} trip={t} />)}</div> : <Panel className="py-4 text-sm text-muted-foreground sm:py-4">{g.none}</Panel>}
          </section>
        ))}
      {creating && <TripForm onClose={() => setCreating(false)} onSaved={(id) => go(`trips/${id}`)} />}
    </>
  );
}

export function TripDetails({ id }: { id: string }) {
  const d = useData();
  const [form, setForm] = useState<"edit" | "expense" | "delete" | null>(null);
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
        <Button onClick={() => setForm("edit")}><Pencil />Edit</Button>
        <Button tone="primary" onClick={() => setForm("expense")}><Plus />Add expense</Button>
      </PageHead>
      <div className="grid items-start gap-4 *:min-w-0 lg:grid-cols-[1fr_1.35fr]">
        <div className="grid gap-4 *:min-w-0">
          <Panel>
            <p className="text-sm text-muted-foreground">{range(startOf(trip), endOf(trip))}</p>
            <p className="mt-1 mb-3 text-4xl font-bold tracking-tight"><Money paise={spent} /></p>
            {trip.budget !== null ? <BudgetBar spent={spent} budget={trip.budget} /> : <Button small onClick={() => setForm("edit")}>Set a budget</Button>}
          </Panel>
          <Panel>
            <SectionHead title="Itinerary" />
            <ol>{trip.stops.map((s, i) => (
              <li key={i} className="relative flex gap-3 pb-4 last:pb-0"><span className="glass-drop z-1 grid size-8 shrink-0 place-items-center rounded-full"><MapPin className="size-4" /></span>{i < trip.stops.length - 1 && <i className="absolute top-8 bottom-0 left-[15.5px] w-px bg-[var(--line)]" />}<span className="min-w-0"><strong className="block font-medium wrap-anywhere">{s.place}</strong><span className="block text-[13px] text-muted-foreground">{range(s.start, s.end)}</span></span></li>
            ))}</ol>
          </Panel>
          <Panel>
            <SectionHead title="Trip members"><Button small onClick={() => setForm("edit")}><Plus />Add friends</Button></SectionHead>
            <ul className="divide-y divide-line">{standings(d, trip).map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5"><Avatar person={personOf(d, s.id)} />
                <span className="min-w-0 flex-1">{s.id === ME ? <span className="font-medium">You</span> : <a href={`#/friends/${s.id}`} className="font-medium wrap-anywhere underline-offset-2 hover:underline">{nameOf(d, s.id)}</a>}<span className="block text-[13px] text-muted-foreground">paid <Money paise={s.paid} /> · share <Money paise={s.share} /></span></span>
                {s.balance === 0 ? <span className="text-sm text-muted-foreground">settled</span> : <Money paise={s.balance} signed className="font-semibold" />}
              </li>
            ))}</ul>
          </Panel>
        </div>
        <div className="grid gap-4 *:min-w-0">
          <Panel>
            <SectionHead title="Settle up" />
            {owed.length ? <DueList dues={owed} /> : <p className="text-sm text-muted-foreground">{spent ? "Everyone is settled." : "Who pays whom shows up here once there are expenses."}</p>}
            {payments.length > 0 && <><h3 className="mt-5 text-sm font-semibold">Paid</h3><PaymentList payments={payments} /></>}
          </Panel>
          <Panel><SectionHead title="Expenses" />{expenses.length ? <ExpenseList expenses={expenses} /> : <Empty title="No expenses yet" text="Add the first one and TripVault splits it for you." />}</Panel>
          {expenses.length > 0 && <Panel><SectionHead title="By category" /><CategorySplit expenses={expenses} /></Panel>}
        </div>
      </div>
      {form === "edit" && <TripForm trip={trip} onClose={() => setForm(null)} />}
      {form === "expense" && <ExpenseForm tripId={id} onClose={() => setForm(null)} />}
      {form === "delete" && <Confirm title={`Delete ${trip.name}?`} text={`Its ${expenses.length} expenses and ${payments.length} payments go too. This can't be undone.`} action="Delete trip" onYes={() => { removeTrip(trip); go("trips"); }} onClose={() => setForm(null)} />}
    </>
  );
}
