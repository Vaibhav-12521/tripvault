import { useState } from "react";
import { Bell, Plus } from "lucide-react";

import { ExpenseForm, TripForm } from "@/components/app/forms";
import { ActivityList, CategorySplit, TripFolder } from "@/components/app/lists";
import { Button, day, Empty, Money, PageHead, Panel, SectionHead } from "@/components/app/ui";
import { formatPaise } from "@/lib/money";
import { go } from "@/lib/route";
import { cn } from "@/lib/utils";
import { ME, newestTrips, spentOn, standings, startOf, statusOf, sum, today, useData } from "@/lib/store";

export function Home() {
  const d = useData();
  const [form, setForm] = useState<"trip" | "expense" | null>(null);
  const upcoming = d.trips.filter((t) => statusOf(t) === "upcoming").sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const mine = d.trips.map((trip) => ({ trip, balance: standings(d, trip).find((s) => s.id === ME)?.balance ?? 0 }));

  const days = upcoming[0] ? Math.round((Date.parse(startOf(upcoming[0])) - Date.parse(today())) / 864e5) : Infinity;
  const notices = [
    d.settings.tripSoon && days <= 7 && { text: `${upcoming[0].name} starts ${days === 1 ? "tomorrow" : `in ${days} days`}, on ${day(startOf(upcoming[0]))}.`, to: `trips/${upcoming[0].id}` },
    ...(d.settings.unpaid ? mine.filter((x) => x.balance).map(({ trip, balance }) => ({ text: balance < 0 ? `You owe ${formatPaise(-balance)} on ${trip.name}.` : `Friends owe you ${formatPaise(balance)} on ${trip.name}.`, to: `trips/${trip.id}` })) : []),
    ...(d.settings.overBudget ? d.trips.filter((t) => t.budget !== null && statusOf(t) !== "past" && spentOn(d, t.id) > t.budget).map((t) => ({ text: `${t.name} is ${formatPaise(spentOn(d, t.id) - t.budget!)} over budget.`, to: `trips/${t.id}` })) : []),
  ].filter((x) => !!x);

  const counts = [["Total trips", d.trips.length], ["Upcoming trips", upcoming.length], ["Total friends", d.friends.length]] as const;
  return (
    <>
      <PageHead title={d.me.name ? `Hi ${d.me.name.split(" ")[0]}` : "Home"}>
        {d.trips.length > 0 && <Button className="max-sm:flex-1" onClick={() => setForm("expense")}><Plus />Add expense</Button>}
        <Button tone="primary" className="max-sm:flex-1" onClick={() => setForm("trip")}><Plus />New trip</Button>
      </PageHead>
      <div data-tall className="grid gap-x-5 gap-y-4 *:min-w-0 md:grid-cols-2 lg:grid-cols-[1fr_clamp(320px,26vw,430px)]">
        <Panel className={cn("flex gap-10", !notices.length && "md:col-span-2")}>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-5">
          <dl><dt className="text-muted-foreground">Total travel expenses</dt><dd className="mt-1 text-5xl leading-none font-semibold tracking-tight lg:text-7xl"><Money paise={sum(d.expenses.map((e) => e.amount))} /></dd></dl>
          <dl className="grid grid-cols-3 gap-4 border-t border-line pt-4">{counts.map(([label, n]) => <div key={label} className="flex flex-col justify-between gap-1"><dt className="text-sm leading-tight text-muted-foreground">{label}</dt><dd className="text-3xl leading-none font-semibold tabular-nums">{n}</dd></div>)}</dl>
          </div>
          {d.expenses.length > 0 && <div className="flex-1 max-lg:hidden"><h2 className="mb-3 text-muted-foreground">Where it went</h2><CategorySplit expenses={d.expenses} /></div>}
        </Panel>
        {notices.length > 0 && <Panel className="pb-2 sm:pb-2.5"><h2 className="mb-1 text-lg font-semibold tracking-tight">Reminders</h2>
          <ul className="-mx-2 divide-y divide-line md:max-h-76 md:overflow-y-auto">{notices.map((n) => <li key={n.text}><a href={`#/${n.to}`} className="flex min-h-11 items-center gap-3 rounded-2xl px-2 py-2 leading-snug outline-none hover:bg-[var(--field)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><Bell className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{n.text}</a></li>)}</ul></Panel>}
        <div className="mt-1 md:max-lg:col-span-2">
          <SectionHead title="Recent trips">{d.trips.length > 0 && <Button small tone="quiet" onClick={() => go("trips")}>All trips</Button>}</SectionHead>
          {d.trips.length ? <div className="folder-recent">{newestTrips(d.trips).slice(0, 4).map((t) => <TripFolder key={t.id} trip={t} />)}</div>
            : <Panel><Empty title="No trips yet" text="Create your first trip, add your friends, then log what everyone pays."><Button tone="primary" onClick={() => setForm("trip")}><Plus />New trip</Button></Empty></Panel>}
        </div>
        <div className="mt-1 md:max-lg:col-span-2">
          <SectionHead title="Recent activities" />
          <Panel className="py-3 sm:py-3">{d.activity.length ? <ActivityList items={d.activity.slice(0, 7)} /> : <Empty title="Nothing yet" text="Trips, expenses and payments you add show up here." />}</Panel>
        </div>
      </div>
      {form === "trip" && <TripForm onClose={() => setForm(null)} onSaved={(id) => go(`trips/${id}`)} />}
      {form === "expense" && <ExpenseForm onClose={() => setForm(null)} />}
    </>
  );
}
