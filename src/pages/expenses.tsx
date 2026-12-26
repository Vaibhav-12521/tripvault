import { useState } from "react";
import { Plus, Search } from "lucide-react";

import { ExpenseForm, TripForm } from "@/components/app/forms";
import { BudgetBar, CategorySplit, DueList, ExpenseList, PaymentList } from "@/components/app/lists";
import { Avatar, Button, Empty, Money, PageHead, Panel, SectionHead, Segments, Select } from "@/components/app/ui";
import { go } from "@/lib/route";
import { allDues, CATEGORIES, nameOf, newest, newestTrips, personOf, standings, sum, useData } from "@/lib/store";

const VIEWS = [{ id: "history", label: "History" }, { id: "people", label: "By friend" }, { id: "settle", label: "Settle up" }, { id: "payments", label: "Payments" }] as const;
type View = (typeof VIEWS)[number]["id"];

export function Expenses({ view: wanted }: { view: string }) {
  const d = useData();
  const view: View = VIEWS.find((v) => v.id === wanted)?.id ?? "history";
  const [tripId, setTrip] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [form, setForm] = useState<"expense" | "trip" | null>(null);

  if (!d.trips.length) return (
    <><PageHead title="Expenses" /><Panel><Empty title="Create a trip first" text="Every expense belongs to a trip, so TripVault knows who to split it with."><Button tone="primary" onClick={() => setForm("trip")}><Plus />New trip</Button></Empty></Panel>
      {form && <TripForm onClose={() => setForm(null)} />}</>
  );

  const trips = d.trips.filter((t) => !tripId || t.id === tripId);
  const inTrip = <T extends { trip: string }>(x: T) => !tripId || x.trip === tripId;
  const expenses = newest(d.expenses.filter(inTrip));
  const payments = newest(d.payments.filter(inTrip));
  const dues = allDues(d, trips);
  const budgeted = trips.filter((t) => t.budget !== null);
  const found = expenses.filter((e) => (!category || e.category === category) && `${e.title} ${e.note} ${nameOf(d, e.paidBy)}`.toLowerCase().includes(q.trim().toLowerCase()));
  const all = trips.flatMap((t) => standings(d, t));
  const people = [...new Set(all.map((s) => s.id))].map((id) => { const mine = all.filter((s) => s.id === id); return { id, paid: sum(mine.map((s) => s.paid)), share: sum(mine.map((s) => s.share)), balance: sum(mine.map((s) => s.balance)) }; }).sort((a, b) => b.share - a.share);

  return (
    <>
      <PageHead title="Expenses">
        {d.trips.length > 1 && <Select label="Trip" hideLabel className="w-48" value={tripId} onChange={(e) => setTrip(e.target.value)}><option value="">All trips</option>{newestTrips(d.trips).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}
        <Button tone="primary" onClick={() => setForm("expense")}><Plus />Add expense</Button>
      </PageHead>
      <div className="grid items-start gap-4 *:min-w-0 lg:grid-cols-[1fr_1.5fr]">
        <div className="grid gap-4 *:min-w-0">
          <Panel>
            <p className="text-sm text-muted-foreground">Total spent</p>
            <p className="mb-3 text-4xl font-bold tracking-tight"><Money paise={sum(expenses.map((e) => e.amount))} /></p>
            {budgeted.length > 0 && <BudgetBar spent={sum(budgeted.flatMap((t) => d.expenses.filter((e) => e.trip === t.id).map((e) => e.amount)))} budget={sum(budgeted.map((t) => t.budget!))} />}
            {budgeted.length > 0 && budgeted.length < trips.length && <p className="mt-1 text-[13px] text-muted-foreground">Counts only the {budgeted.length === 1 ? "trip" : `${budgeted.length} trips`} with a budget.</p>}
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
              <div><dt className="text-sm text-muted-foreground">Paid back</dt><dd className="text-xl font-semibold text-good"><Money paise={sum(payments.map((p) => p.amount))} /></dd></div>
              <div><dt className="text-sm text-muted-foreground">Still unpaid</dt><dd className="text-xl font-semibold text-bad"><Money paise={sum(dues.map((x) => x.amount))} /></dd></div>
            </dl>
          </Panel>
          <Panel><SectionHead title="By category" /><CategorySplit expenses={expenses} /></Panel>
        </div>
        <Panel>
          <Segments label="What to show" value={view} options={[...VIEWS]} onChange={(v) => go(`expenses/${v}`)} />
          <div className="mt-4">
            {view === "history" && (expenses.length ? <>
              <div className="mb-2 grid gap-2 sm:grid-cols-[1fr_170px]">
                <label className="relative block"><Search className="absolute top-4 left-4 size-4 text-muted-foreground" aria-hidden="true" /><input type="search" aria-label="Search expenses" placeholder="Search expenses" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 w-full rounded-2xl border border-line bg-[var(--field)] pr-4 pl-11 outline-none placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-ring" /></label>
                <Select label="Category" hideLabel value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
              </div>
              {found.length ? <ExpenseList expenses={found} showTrip={!tripId && d.trips.length > 1} /> : <Empty title="Nothing matches" text="Try another word or category." />}
            </> : <Empty title="No expenses yet" text="Add the first one and TripVault splits it for you." />)}
            {view === "people" && <ul className="divide-y divide-line">{people.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3"><Avatar person={personOf(d, p.id)} /><span className="min-w-0 flex-1"><strong className="block font-medium wrap-anywhere">{nameOf(d, p.id)}</strong><span className="block text-[13px] text-muted-foreground">paid <Money paise={p.paid} /> · share <Money paise={p.share} /></span></span>{p.balance === 0 ? <span className="text-sm text-muted-foreground">settled</span> : <span className="text-right"><Money paise={p.balance} signed className="block font-semibold" /><span className="block text-[13px] text-muted-foreground">{p.balance > 0 ? "to get back" : "to pay"}</span></span>}</li>
            ))}</ul>}
            {view === "settle" && (dues.length ? <><p className="text-sm text-muted-foreground">The fewest payments that settle {trips.length > 1 ? "each trip" : "this trip"}.</p><DueList dues={dues} showTrip={trips.length > 1} /></> : <Empty title="Everyone is settled" text="When someone owes money, it shows up here." />)}
            {view === "payments" && (payments.length ? <PaymentList payments={payments} showTrip={trips.length > 1} /> : <Empty title="No payments yet" text="Mark a payment as paid under Settle up and it's kept here." />)}
          </div>
        </Panel>
      </div>
      {form === "expense" && <ExpenseForm tripId={tripId} onClose={() => setForm(null)} />}
    </>
  );
}
