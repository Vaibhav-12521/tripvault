import { useState } from "react";
import { Bell, Plus } from "lucide-react";

import { ExpenseForm, TripForm } from "@/components/app/forms";
import { ActivityList, TripCard } from "@/components/app/lists";
import { Button, day, Empty, Money, PageHead, Panel, SectionHead } from "@/components/app/ui";
import { formatPaise } from "@/lib/money";
import { go } from "@/lib/route";
import { allDues, ME, newestTrips, spentOn, startOf, statusOf, sum, today, useData } from "@/lib/store";

export function Dashboard() {
  const d = useData();
  const [form, setForm] = useState<"trip" | "expense" | null>(null);
  const upcoming = d.trips.filter((t) => statusOf(t) === "upcoming").sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const dues = allDues(d);
  const owe = sum(dues.filter((x) => x.from === ME).map((x) => x.amount));
  const owed = sum(dues.filter((x) => x.to === ME).map((x) => x.amount));

  const days = upcoming[0] ? Math.round((Date.parse(startOf(upcoming[0])) - Date.parse(today())) / 864e5) : Infinity;
  const notices = [
    d.settings.tripSoon && days <= 7 && { text: `${upcoming[0].name} starts ${days === 1 ? "tomorrow" : `in ${days} days`}, on ${day(startOf(upcoming[0]))}.`, to: `trips/${upcoming[0].id}` },
    d.settings.unpaid && owe > 0 && { text: `You owe ${formatPaise(owe)}.`, to: "expenses/settle" },
    d.settings.unpaid && owed > 0 && { text: `Friends owe you ${formatPaise(owed)}.`, to: "expenses/settle" },
    ...(d.settings.overBudget ? d.trips.filter((t) => t.budget !== null && statusOf(t) !== "past" && spentOn(d, t.id) > t.budget).map((t) => ({ text: `${t.name} is ${formatPaise(spentOn(d, t.id) - t.budget!)} over budget.`, to: `trips/${t.id}` })) : []),
  ].filter((x) => !!x);

  const stats = [
    { label: "Total trips", value: d.trips.length, to: "trips" },
    { label: "Total travel expenses", value: <Money paise={sum(d.expenses.map((e) => e.amount))} />, to: "expenses" },
    { label: "Upcoming trips", value: upcoming.length, to: "trips" },
    { label: "Total friends", value: d.friends.length, to: "friends" },
  ];
  return (
    <>
      <PageHead title={d.me.name ? `Hi ${d.me.name.split(" ")[0]}` : "Dashboard"}>
        {d.trips.length > 0 && <Button onClick={() => setForm("expense")}><Plus />Add expense</Button>}
        <Button tone="primary" onClick={() => setForm("trip")}><Plus />New trip</Button>
      </PageHead>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <a key={s.label} href={`#/${s.to}`} className="glass-panel rounded-[26px] p-4 outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
            <span className="block text-sm text-muted-foreground">{s.label}</span><strong className="mt-1 block text-2xl font-bold tracking-tight sm:text-3xl">{s.value}</strong>
          </a>
        ))}
      </div>
      {notices.length > 0 && <Panel className="mt-3 py-2 sm:py-2" aria-label="Notifications"><ul className="divide-y divide-line">{notices.map((n) => <li key={n.text}><a href={`#/${n.to}`} className="flex min-h-12 items-center gap-3 rounded-xl py-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"><Bell className="size-4 shrink-0" aria-hidden="true" />{n.text}</a></li>)}</ul></Panel>}
      <div data-tall className="mt-7 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <SectionHead title="Recent trips">{d.trips.length > 0 && <Button small tone="quiet" onClick={() => go("trips")}>All trips</Button>}</SectionHead>
          {d.trips.length ? <div className="grid gap-3 sm:grid-cols-2">{newestTrips(d.trips).slice(0, 4).map((t) => <TripCard key={t.id} trip={t} />)}</div>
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
