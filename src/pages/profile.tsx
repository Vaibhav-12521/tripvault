import { useState } from "react";
import type { FormEvent } from "react";
import { KeyRound, LogOut } from "lucide-react";

import { Avatar, Button, Confirm, Field, FormError, PageHead, Panel, reason, SectionHead, Segments, toast } from "@/components/app/ui";
import { eraseAll, ME, personOf, savePerson, saveSettings, useData, type Settings } from "@/lib/store";

const NOTICES: { id: keyof Settings; label: string; text: string }[] = [
  { id: "tripSoon", label: "Upcoming trip", text: "When a trip starts within a week." },
  { id: "unpaid", label: "Unpaid money", text: "When you owe someone, or they owe you." },
  { id: "overBudget", label: "Over budget", text: "When a trip costs more than its budget." },
];
const savedTheme = () => { try { return localStorage.getItem("tripvault-theme") ?? "auto"; } catch { return "auto"; } };

export function Profile() {
  const d = useData();
  const [me, setMe] = useState(d.me);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(savedTheme);
  const [erasing, setErasing] = useState(false);
  const save = (e: FormEvent) => { e.preventDefault(); try { savePerson({ ...me, id: ME }); setError(""); toast("Profile saved."); } catch (x) { setError(reason(x)); } };
  const pickTheme = (t: string) => { setTheme(t); try { localStorage.setItem("tripvault-theme", t); } catch { /* the choice lasts until the page closes */ } dispatchEvent(new Event("themechange")); };
  return (
    <>
      <PageHead title="Profile" />
      <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-2 xl:grid-cols-3 xl:grid-rows-[auto_1fr]">
        <div className="grid gap-4 *:min-w-0 xl:contents">
          <Panel className="xl:row-span-2">
            <div className="mb-5 flex items-center gap-4"><Avatar person={personOf(d, ME)} size="lg" /><div className="min-w-0"><h2 className="text-lg font-semibold wrap-anywhere">{d.me.name || "Add your name"}</h2><p className="text-sm wrap-anywhere text-muted-foreground">{d.me.email || "No email yet"}</p></div></div>
            <form onSubmit={save} noValidate className="grid gap-4 *:min-w-0">
              <Field label="Name" value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} autoComplete="name" maxLength={60} />
              <Field label="Email" type="email" value={me.email} onChange={(e) => setMe({ ...me, email: e.target.value })} autoComplete="email" />
              <Field label="Phone" type="tel" value={me.phone} onChange={(e) => setMe({ ...me, phone: e.target.value })} autoComplete="tel" />
              <FormError text={error} /><Button type="submit" tone="primary" className="justify-self-start">Save profile</Button>
            </form>
          </Panel>
          <Panel className="xl:col-start-2 xl:row-start-2"><SectionHead title="Password and login" /><p className="mb-4 text-sm text-muted-foreground">There is no login yet, so there is no password to change. These start working once accounts are connected.</p><div className="flex flex-wrap gap-2"><Button disabled><KeyRound />Change password</Button><Button disabled><LogOut />Log out</Button></div></Panel>
        </div>
        <div className="grid gap-4 *:min-w-0 xl:contents">
          <Panel className="xl:col-start-2 xl:row-start-1"><SectionHead title="Notifications" /><p className="text-sm text-muted-foreground">Shown on your Home page.</p>
            <ul className="mt-1 divide-y divide-line">{NOTICES.map((n) => <li key={n.id}><label className="flex min-h-16 items-center gap-4 py-2"><span className="flex-1"><span className="block font-medium">{n.label}</span><span className="block text-[13px] text-muted-foreground">{n.text}</span></span>
              <input type="checkbox" role="switch" checked={d.settings[n.id]} onChange={(e) => saveSettings({ [n.id]: e.target.checked })} className="relative h-7 w-12 shrink-0 appearance-none rounded-full bg-[var(--line)] outline-none transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white before:shadow-md before:transition-transform checked:bg-primary checked:before:translate-x-5 focus-visible:ring-2 focus-visible:ring-ring" /></label></li>)}</ul>
          </Panel>
          <Panel className="xl:col-start-3 xl:row-span-2 xl:row-start-1"><SectionHead title="Account settings" /><p className="mb-2 text-sm font-medium">Appearance</p><Segments label="Appearance" value={theme} options={[{ id: "auto", label: "Automatic" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }]} onChange={pickTheme} />
            <div className="mt-6 border-t border-line pt-5"><p className="text-sm font-medium">Your data</p><p className="mt-1 mb-3 text-sm text-muted-foreground">Everything is saved in this browser only. Clearing your browsing data deletes it.</p><Button tone="bad" onClick={() => setErasing(true)}>Erase everything</Button></div>
          </Panel>
        </div>
      </div>
      {erasing && <Confirm title="Erase everything?" text="All trips, expenses, payments and friends are deleted from this browser. This can't be undone." action="Erase everything" onYes={() => { eraseAll(); setMe({ id: ME, name: "", email: "", phone: "" }); }} onClose={() => setErasing(false)} />}
    </>
  );
}
