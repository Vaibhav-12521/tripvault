import { useState } from "react";
import { ChevronRight, Pencil, Plus, Send, Trash2 } from "lucide-react";

import { FriendForm } from "@/components/app/forms";
import { DueList, ExpenseList, PaymentList, TripCard } from "@/components/app/lists";
import { Avatar, Button, Confirm, Empty, Money, PageHead, Panel, SectionHead } from "@/components/app/ui";
import { go } from "@/lib/route";
import { allDues, newest, newestTrips, removeFriend, standings, statusOf, sum, useData, type Data } from "@/lib/store";
import { BackLink } from "./trips";

function totals(d: Data, id: string) {
  const mine = d.trips.filter((t) => t.members.includes(id)).flatMap((t) => standings(d, t).filter((s) => s.id === id));
  return { trips: mine.length, paid: sum(mine.map((s) => s.paid)), share: sum(mine.map((s) => s.share)), balance: sum(mine.map((s) => s.balance)) };
}

export function Friends() {
  const d = useData();
  const [adding, setAdding] = useState(false);
  const friends = [...d.friends].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <PageHead title="Friends"><Button tone="primary" onClick={() => setAdding(true)}><Plus />Add friend</Button></PageHead>
      <Panel>
        {friends.length ? <ul className="-mx-2 divide-y divide-line">{friends.map((f) => { const t = totals(d, f.id); return (
          <li key={f.id}><a href={`#/friends/${f.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-3 outline-none hover:bg-[var(--field)] focus-visible:ring-2 focus-visible:ring-ring">
            <Avatar person={f} /><span className="min-w-0 flex-1"><strong className="block font-medium wrap-anywhere">{f.name}</strong><span className="block text-[13px] text-muted-foreground">{t.trips === 1 ? "1 trip" : `${t.trips} trips`} · paid <Money paise={t.paid} /></span></span>
            {t.balance !== 0 && <span className="text-right"><Money paise={t.balance} signed className="block font-semibold" /><span className="block text-[13px] text-muted-foreground">{t.balance > 0 ? "to get back" : "to pay"}</span></span>}<ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </a></li>); })}</ul>
          : <Empty title="No friends yet" text="Add the people you travel with. You can log expenses for them right away."><Button tone="primary" onClick={() => setAdding(true)}><Plus />Add friend</Button></Empty>}
      </Panel>
      <Panel className="mt-4 flex flex-wrap items-center gap-4"><div className="min-w-[220px] flex-1"><h2 className="font-semibold">Invite friends</h2><p className="text-sm text-muted-foreground">Invite links start working once accounts are connected.</p></div><Button disabled><Send />Invite</Button></Panel>
      {adding && <FriendForm onClose={() => setAdding(false)} />}
    </>
  );
}

export function FriendProfile({ id }: { id: string }) {
  const d = useData();
  const [form, setForm] = useState<"edit" | "delete" | null>(null);
  const f = d.friends.find((x) => x.id === id);
  if (!f) return <><BackLink to="friends">Friends</BackLink><Panel><Empty title="This friend isn't here" text="They may have been removed." /></Panel></>;
  const t = totals(d, id);
  const trips = newestTrips(d.trips.filter((x) => x.members.includes(id)));
  const pending = allDues(d, trips).filter((x) => x.from === id || x.to === id);
  const records = newest(d.expenses.filter((e) => e.shares[id] || e.paidBy === id));
  const payments = newest(d.payments.filter((p) => p.from === id || p.to === id));
  const groups = [{ title: "Current and upcoming trips", list: trips.filter((x) => statusOf(x) !== "past") }, { title: "Previous trips", list: trips.filter((x) => statusOf(x) === "past") }];
  return (
    <>
      <PageHead title={f.name} back={<BackLink to="friends">Friends</BackLink>}>
        <Button aria-label="Remove friend" title="Remove friend" className="w-11 px-0" onClick={() => setForm("delete")}><Trash2 /></Button><Button onClick={() => setForm("edit")}><Pencil />Edit</Button>
      </PageHead>
      <div className="grid items-start gap-4 *:min-w-0 lg:grid-cols-[1fr_1.35fr]">
        <div className="grid gap-4 *:min-w-0">
          <Panel>
            <div className="flex items-center gap-4"><Avatar person={f} size="lg" /><div className="min-w-0 text-sm text-muted-foreground"><p className="wrap-anywhere">{f.phone || "No phone number"}</p><p className="wrap-anywhere">{f.email || "No email"}</p></div></div>
            <dl className="mt-5 divide-y divide-line border-t border-line">{[["Trips together", t.trips], ["Total amount paid", <Money paise={t.paid} />], ["Their share of costs", <Money paise={t.share} />], [t.balance < 0 ? "Still has to pay" : "Should get back", <Money paise={Math.abs(t.balance)} className={t.balance < 0 ? "text-bad" : t.balance > 0 ? "text-good" : ""} />]].map(([k, v]) => <div key={String(k)} className="flex justify-between gap-3 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
          </Panel>
          <Panel><SectionHead title="Pending payments" />{pending.length ? <DueList dues={pending} showTrip /> : <p className="text-sm text-muted-foreground">Nothing pending.</p>}{payments.length > 0 && <><h3 className="mt-5 text-sm font-semibold">Paid</h3><PaymentList payments={payments} showTrip /></>}</Panel>
        </div>
        <div className="grid gap-4 *:min-w-0">
          {groups.map((g) => g.list.length > 0 && <section key={g.title}><SectionHead title={g.title} /><div className="grid gap-3 sm:grid-cols-2">{g.list.map((x) => <TripCard key={x.id} trip={x} />)}</div></section>)}
          {!trips.length && <Panel><Empty title="No trips together yet" text="Open a trip and choose Add friends." /></Panel>}
          {records.length > 0 && <Panel><SectionHead title="Spending records" /><ExpenseList expenses={records} showTrip who={id} /></Panel>}
        </div>
      </div>
      {form === "edit" && <FriendForm friend={f} onClose={() => setForm(null)} />}
      {form === "delete" && <Confirm title={`Remove ${f.name}?`} text="They disappear from your friends list." action="Remove friend" onYes={() => { removeFriend(f); go("friends"); }} onClose={() => setForm(null)} />}
    </>
  );
}
