import { useState } from "react";
import { Bell, Plus } from "lucide-react";

import { ExpenseForm, TripForm } from "@/components/app/forms";
import { ActivityList, TripFolder } from "@/components/app/lists";
import { Button, day, Empty, Money, PageHead, Panel, SectionHead } from "@/components/app/ui";
import { formatPaise } from "@/lib/money";
import { go } from "@/lib/route";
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
        {d.trips.length > 0 && <Button onClick={() => setForm("expense")}><Plus />Add expense</Button>}
        <Button tone="primary" onClick={() => setForm("trip")}><Plus />New trip</Button>
      </PageHead>
      <Panel className="py-0 sm:py-0">
        <dl className="flex flex-wrap items-end gap-x-7 gap-y-4 py-5 sm:gap-x-10">
          <div className="grow basis-60"><dt className="text-muted-foreground">Total travel expenses</dt><dd className="text-5xl leading-none font-semibold tracking-tight sm:text-6xl"><Money paise={sum(d.expenses.map((e) => e.amount))} /></dd></div>
          <div className="flex items-end gap-x-6 sm:gap-x-10">{counts.map(([label, n]) => <div key={label} className="flex flex-col"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-3xl leading-none font-semibold tabular-nums">{n}</dd></div>)}</div>
        </dl>
        {notices.length > 0 && <ul aria-label="Reminders" className="divide-y divide-line border-t border-line">{notices.map((n) => <li key={n.text}><a href={`#/${n.to}`} className="flex min-h-12 items-center gap-3 rounded-xl py-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"><Bell className="size-4 shrink-0" aria-hidden="true" />{n.text}</a></li>)}</ul>}
      </Panel>
      <div data-tall className="mt-7 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <SectionHead title="Recent trips">{d.trips.length > 0 && <Button small tone="quiet" onClick={() => go("trips")}>All trips</Button>}</SectionHead>
          {d.trips.length ? <div className="grid justify-items-center gap-x-7 gap-y-4 -mt-5 sm:grid-cols-2 sm:justify-items-start">{newestTrips(d.trips).slice(0, 4).map((t) => <TripFolder key={t.id} trip={t} />)}</div>
            : <Panel><Empty title="No trips yet" text="Create your first trip, add your friends, then log what everyone pays."><Button tone="primary" onClick={() => setForm("trip")}><Plus />New trip</Button></Empty></Panel>}
        </div>
        <div>
          <SectionHead title="Recent activities" />
          <Panel className="py-3 sm:py-3">{d.activity.length ? <ActivityList items={d.activity.slice(0, 7)} /> : <Empty title="Nothing yet" text="Trips, expenses and payments you add show up here." />}</Panel>
        </div>
      </div>
      {form === "trip" && <TripForm onClose={() => setForm(null)} onSaved={(id) => go(`trips/${id}`)} />}
      {form === "expense" && <ExpenseForm onClose={() => setForm(null)} />}
    </>
  );
}
