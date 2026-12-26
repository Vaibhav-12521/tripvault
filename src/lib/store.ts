// Everything TripVault remembers, and every rule about changing it.
// It is saved in this browser for now. Moving to Supabase means changing `load` and `commit` here, not the screens.
import { useSyncExternalStore } from "react";

import { formatPaise } from "./money";
import { settle, type Transfer } from "./settle";

export const CATEGORIES = [
  { id: "food", label: "Food" },
  { id: "hotel", label: "Hotel" },
  { id: "transport", label: "Transport" },
  { id: "activities", label: "Activities" },
  { id: "shopping", label: "Shopping" },
  { id: "other", label: "Other" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export const METHODS = ["UPI", "Cash", "Bank transfer", "Card"];

export const ME = "me";
export interface Person { id: string; name: string; email: string; phone: string }
export interface Stop { place: string; start: string; end: string }
/** `budgets` is what each person plans to spend. With it, `budget` is always their sum; older trips have only `budget`, one amount for the group. */
export interface Trip { id: string; name: string; stops: Stop[]; budget: number | null; budgets?: Record<string, number>; members: string[] }
export interface Expense {
  id: string; trip: string; title: string; amount: number; category: Category; paidBy: string; date: string;
  split: "equal" | "exact"; shares: Record<string, number>; note: string;
}
export interface Payment { id: string; trip: string; from: string; to: string; amount: number; date: string; method: string }
export interface Activity { id: string; at: number; text: string; trip?: string }
export interface Settings { tripSoon: boolean; unpaid: boolean; overBudget: boolean }
export interface Data {
  me: Person; friends: Person[]; trips: Trip[]; expenses: Expense[]; payments: Payment[]; activity: Activity[]; settings: Settings;
}

const KEY = "tripvault-1";
const empty = (): Data => ({
  me: { id: ME, name: "", email: "", phone: "" },
  friends: [], trips: [], expenses: [], payments: [], activity: [],
  settings: { tripSoon: true, unpaid: true, overBudget: true },
});

function load(): Data {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? { ...empty(), ...JSON.parse(saved) } : empty();
  } catch {
    return empty();
  }
}

let data = load();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

function commit(next: Partial<Data>, text?: string, trip?: string) {
  const merged = { ...data, ...next };
  if (text) merged.activity = [{ id: newId(), at: Date.now(), text, trip }, ...merged.activity].slice(0, 200);
  localStorage.setItem(KEY, JSON.stringify(merged)); // throws when full, before anything on screen changes
  data = merged;
  tell();
}

// Another tab changed something.
addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { data = load(); tell(); } });

export const useData = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => void listeners.delete(f); }, () => data);

export const newId = () => crypto.randomUUID();
const put = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

/* ---------- reading ---------- */
export const today = () => { const d = new Date(); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const personOf = (d: Data, id: string): Person =>
  id === ME ? { ...d.me, name: d.me.name || "You" } : d.friends.find((f) => f.id === id) ?? { id, name: "Someone", email: "", phone: "" };
export const nameOf = (d: Data, id: string) => (id === ME ? "You" : personOf(d, id).name);
export const startOf = (t: Trip) => t.stops.map((s) => s.start).sort()[0];
export const endOf = (t: Trip) => t.stops.map((s) => s.end).sort().at(-1)!;
export const statusOf = (t: Trip) => (endOf(t) < today() ? "past" : startOf(t) > today() ? "upcoming" : "now");
export const newestTrips = (trips: Trip[]) => [...trips].sort((a, b) => startOf(b).localeCompare(startOf(a)));
export const newest = <T extends { date: string }>(list: T[]) => list.map((x, i) => ({ x, i })).sort((a, b) => b.x.date.localeCompare(a.x.date) || b.i - a.i).map(({ x }) => x);
export const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/**
 * One person's money on a trip. Four separate things: `budget` is what they planned, `share` is their own part of the
 * costs, `paid` is what they paid out for anyone, and `left` is budget minus share. Paying for others never uses up a budget.
 */
export interface Standing { id: string; budget: number | null; left: number | null; paid: number; share: number; sent: number; received: number; balance: number }

/** Where everyone on a trip stands. Above zero: should get money back. */
export function standings(d: Data, trip: Trip): Standing[] {
  const expenses = d.expenses.filter((e) => e.trip === trip.id);
  const payments = d.payments.filter((p) => p.trip === trip.id);
  return trip.members.map((id) => {
    const paid = sum(expenses.filter((e) => e.paidBy === id).map((e) => e.amount));
    const share = sum(expenses.map((e) => e.shares[id] ?? 0));
    const sent = sum(payments.filter((p) => p.from === id).map((p) => p.amount));
    const received = sum(payments.filter((p) => p.to === id).map((p) => p.amount));
    const budget = trip.budgets?.[id] ?? null;
    return { id, budget, left: budget === null ? null : budget - share, paid, share, sent, received, balance: paid - share + sent - received };
  });
}
export const dues = (d: Data, trip: Trip): Transfer[] => settle(standings(d, trip).map(({ id, balance }) => ({ id, balance })));
export const spentOn = (d: Data, trip: string) => sum(d.expenses.filter((e) => e.trip === trip).map((e) => e.amount));

/* ---------- changing ---------- */
export class Problem extends Error {}

/** Shares that add up to the amount exactly; leftover paise go one each to the first people. */
export function equalShares(amount: number, people: string[]): Record<string, number> {
  const base = Math.floor(amount / people.length);
  return Object.fromEntries(people.map((id, i) => [id, base + (i < amount - base * people.length ? 1 : 0)]));
}

/** `people` are new friends made while filling in the trip; they are saved with it or not at all. */
export function saveTrip(trip: Trip, text?: string, people: Person[] = []) {
  if (!trip.name.trim()) throw new Problem("Give the trip a name.");
  if (!trip.stops.length || trip.stops.some((s) => !s.place.trim())) throw new Problem("Every stop needs a place.");
  if (trip.stops.some((s) => !s.start || !s.end)) throw new Problem("Every stop needs its dates.");
  if (trip.stops.some((s) => s.end < s.start)) throw new Problem("A stop can't end before it starts.");
  if (trip.stops.some((s) => s.place.trim().length > 80) || trip.name.trim().length > 80) throw new Problem("Keep names under 80 letters.");
  const friends = people.reduce((list, p) => [...list, checkFriend(p, list)], data.friends);
  const used = new Set([
    ...data.expenses.filter((e) => e.trip === trip.id).flatMap((e) => [e.paidBy, ...Object.keys(e.shares)]),
    ...data.payments.filter((p) => p.trip === trip.id).flatMap((p) => [p.from, p.to]),
  ]);
  const gone = [...used].find((id) => !trip.members.includes(id));
  if (gone) throw new Problem(`${nameOf(data, gone)} has expenses or payments on this trip, so they have to stay on it.`);
  const stops = [...trip.stops].map((s) => ({ ...s, place: s.place.trim() })).sort((a, b) => a.start.localeCompare(b.start));
  const old = data.trips.some((t) => t.id === trip.id);
  const saved: Trip = { ...trip, name: trip.name.trim(), stops };
  if (trip.budgets) {
    saved.budgets = Object.fromEntries(trip.members.filter((id) => trip.budgets![id] !== undefined).map((id) => [id, trip.budgets![id]]));
    if (Object.values(saved.budgets).some((n) => !Number.isSafeInteger(n) || n < 0)) throw new Problem("A budget has to be a number, like 5000.");
    const all = Object.values(saved.budgets);
    saved.budget = all.length ? sum(all) : null;
  }
  commit({ friends, trips: put(data.trips, saved) }, text ?? `${old ? "Changed" : "Created"} the trip ${trip.name.trim()}`, trip.id);
}
export function removeTrip(trip: Trip) {
  commit(
    { trips: data.trips.filter((t) => t.id !== trip.id), expenses: data.expenses.filter((e) => e.trip !== trip.id), payments: data.payments.filter((p) => p.trip !== trip.id) },
    `Deleted the trip ${trip.name}`
  );
}

export function saveExpense(e: Expense) {
  const trip = data.trips.find((t) => t.id === e.trip);
  if (!trip) throw new Problem("Pick a trip.");
  if (!e.title.trim()) throw new Problem("Say what it was for.");
  if (!(e.amount > 0)) throw new Problem("Enter an amount, like 1250 or 99.50.");
  if (!e.date) throw new Problem("Pick a date.");
  const people = Object.keys(e.shares);
  if (!people.length) throw new Problem("Pick at least one person to split with.");
  if (![e.paidBy, ...people].every((id) => trip.members.includes(id))) throw new Problem("Everyone on an expense has to be on the trip.");
  const gap = e.amount - sum(Object.values(e.shares));
  if (gap) throw new Problem(`The shares are ${formatPaise(Math.abs(gap))} ${gap > 0 ? "short of" : "over"} the total.`);
  const old = data.expenses.some((x) => x.id === e.id);
  commit({ expenses: put(data.expenses, { ...e, title: e.title.trim(), note: e.note.trim() }) }, `${old ? "Changed" : "Added"} ${e.title.trim()}, ${formatPaise(e.amount)}`, e.trip);
}
export function removeExpense(e: Expense) {
  commit({ expenses: data.expenses.filter((x) => x.id !== e.id) }, `Deleted ${e.title}, ${formatPaise(e.amount)}`, e.trip);
}

export function savePayment(p: Payment) {
  const trip = data.trips.find((t) => t.id === p.trip);
  const owed = trip && dues(data, trip).find((x) => x.from === p.from && x.to === p.to);
  if (!owed) throw new Problem("This is already settled.");
  if (!(p.amount > 0)) throw new Problem("Enter an amount, like 1250 or 99.50.");
  if (p.amount > owed.amount) throw new Problem(`Only ${formatPaise(owed.amount)} is owed.`);
  if (!p.date) throw new Problem("Pick a date.");
  commit({ payments: [...data.payments, p] }, `${nameOf(data, p.from)} paid ${p.to === ME ? "you" : nameOf(data, p.to)} ${formatPaise(p.amount)}`, p.trip);
}
export function removePayment(p: Payment) {
  commit({ payments: data.payments.filter((x) => x.id !== p.id) }, `Removed the ${formatPaise(p.amount)} payment from ${p.from === ME ? "you" : nameOf(data, p.from)} to ${p.to === ME ? "you" : nameOf(data, p.to)}`, p.trip);
}

function checkPerson(p: Person): Person {
  const person = { ...p, name: p.name.trim(), email: p.email.trim(), phone: p.phone.trim() };
  if (!person.name) throw new Problem("Enter a name.");
  if (person.email && !/^\S+@\S+\.\S+$/.test(person.email)) throw new Problem("Enter an email like name@example.com, or leave it empty.");
  if (person.phone && !/^\+?[\d\s-]{7,16}$/.test(person.phone)) throw new Problem("Enter a phone number with digits only, or leave it empty.");
  return person;
}
function checkFriend(p: Person, friends: Person[]): Person {
  const person = checkPerson(p);
  const twin = friends.find((f) => f.id !== p.id && f.name.toLowerCase() === person.name.toLowerCase());
  if (twin) throw new Problem(`You already have a friend called ${twin.name}. Add a last name to tell them apart.`);
  return person;
}
export function savePerson(p: Person) {
  if (p.id === ME) return commit({ me: checkPerson(p) });
  const person = checkFriend(p, data.friends);
  const old = data.friends.some((f) => f.id === p.id);
  commit({ friends: put(data.friends, person) }, old ? undefined : `Added ${person.name} as a friend`);
}
export function removeFriend(p: Person) {
  const trip = data.trips.find((t) => t.members.includes(p.id));
  if (trip) throw new Problem(`${p.name} is on ${trip.name}. Take them off their trips first.`);
  commit({ friends: data.friends.filter((f) => f.id !== p.id) }, `Removed ${p.name} from friends`);
}
export const saveSettings = (s: Partial<Settings>) => commit({ settings: { ...data.settings, ...s } });
export const eraseAll = () => commit(empty());
