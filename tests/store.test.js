import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createServer } from "vite";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v) };
globalThis.addEventListener = () => {};
const vite = await createServer({ server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, cacheDir: "node_modules/.vite-test", appType: "custom", logLevel: "error" });
const s = await vite.ssrLoadModule("/src/lib/store.ts");
const { settle } = await vite.ssrLoadModule("/src/lib/settle.ts");
const { parseRupees, formatPaise } = await vite.ssrLoadModule("/src/lib/money.ts");
after(() => vite.close());

const data = () => JSON.parse(saved.get("tripvault-1"));
const friend = (name) => { const p = { id: s.newId(), name, email: "", phone: "" }; s.savePerson(p); return p.id; };
const trip = (x = {}) => { const t = { id: s.newId(), name: "Goa", stops: [{ place: "Panjim", start: "2026-12-01", end: "2026-12-05" }], budget: null, members: [s.ME], ...x }; s.saveTrip(t); return t; };
const spend = (t, by, rupees, people = t.members, x = {}) => { const e = { id: s.newId(), trip: t.id, title: "x", amount: rupees * 100, category: "food", paidBy: by, date: "2026-12-02", split: "equal", shares: s.equalShares(rupees * 100, people), note: "", ...x }; s.saveExpense(e); return e; };

test("rupees in and out", () => {
  assert.equal(parseRupees("₹1,25,000.5"), 12500050);
  for (const bad of ["", "-5", "1.234", "1e5", "abc"]) assert.equal(parseRupees(bad), null);
  assert.equal(formatPaise(-1050), "-₹10.50");
});

test("equal shares never lose a paisa", () => {
  for (let i = 0; i < 300; i++) {
    const n = 1 + (i % 17), amount = 1 + i * 7919, v = Object.values(s.equalShares(amount, Array.from({ length: n }, (_, k) => "p" + k)));
    assert.equal(s.sum(v), amount); assert.ok(Math.max(...v) - Math.min(...v) <= 1);
  }
});

test("settling brings random groups to zero with fewer payments than people", () => {
  for (let i = 0; i < 200; i++) {
    const b = Array.from({ length: 2 + (i % 8) }, () => Math.floor(Math.random() * 2000) - 1000); b.push(-s.sum(b));
    const people = b.map((balance, k) => ({ id: "p" + k, balance })), out = settle(people), left = Object.fromEntries(people.map((p) => [p.id, p.balance]));
    for (const t of out) { left[t.from] += t.amount; left[t.to] -= t.amount; }
    assert.ok(Object.values(left).every((x) => x === 0)); assert.ok(out.length < people.length);
  }
});

test("a whole trip: expenses, who pays whom, part payment, undo", () => {
  const [aman, rohit, vikas, sahil] = ["Aman", "Rohit", "Vikas", "Sahil"].map(friend), t = trip({ members: [s.ME, aman, rohit, vikas, sahil] });
  for (const [who, n] of [[s.ME, 8000], [aman, 6000], [rohit, 5000], [vikas, 4000], [sahil, 2000]]) spend(t, who, n);
  let dues = s.dues(data(), t);
  assert.deepEqual(dues.map((d) => [d.from, d.to, d.amount]).sort(), [[sahil, s.ME, 300000], [vikas, aman, 100000]].sort());
  const pay = (amount) => ({ id: s.newId(), trip: t.id, from: sahil, to: s.ME, amount, date: "2026-12-06", method: "UPI" });
  assert.throws(() => s.savePayment(pay(300001)), /Only ₹3,000/);
  assert.throws(() => s.savePayment({ ...pay(100), from: rohit }), /already settled/);
  const p = pay(100000); s.savePayment(p);
  assert.equal(s.dues(data(), t).find((d) => d.from === sahil).amount, 200000);
  s.removePayment(p);
  assert.equal(s.dues(data(), t).find((d) => d.from === sahil).amount, 300000);
  assert.throws(() => s.saveTrip({ ...t, members: [s.ME, aman] }), /have to stay/);
  assert.throws(() => s.removeFriend(data().friends[0]), /is on Goa/);
  s.removeTrip(t);
  assert.equal(data().expenses.length + data().payments.length + data().trips.length, 0);
  s.removeFriend(data().friends[0]);
});

test("bad input is refused and nothing is saved", () => {
  const meera = friend("Meera"), stranger = friend("Stranger"), t = trip({ members: [s.ME, meera] }), before = saved.get("tripvault-1");
  assert.throws(() => spend(t, s.ME, 0), /amount/);
  assert.throws(() => spend(t, stranger, 10), /on the trip/);
  assert.throws(() => spend(t, s.ME, 10, [s.ME, stranger]), /on the trip/);
  assert.throws(() => spend(t, s.ME, 10, t.members, { shares: { [s.ME]: 400 } }), /₹6 short/);
  assert.throws(() => spend(t, s.ME, 10, t.members, { shares: {} }), /at least one/);
  assert.throws(() => trip({ stops: [{ place: "A", start: "2026-12-05", end: "2026-12-01" }] }), /end before/);
  assert.throws(() => trip({ name: " " }), /name/);
  assert.throws(() => friend("meera"), /already have/);
  assert.throws(() => s.savePerson({ id: "z", name: "Z", email: "nope", phone: "" }), /email/);
  assert.equal(saved.get("tripvault-1"), before);
});

test("trips with many stops run from the first day to the last", () => {
  const t = trip({ stops: [{ place: "Kaza", start: "2026-06-05", end: "2026-06-09" }, { place: "Manali", start: "2026-06-01", end: "2026-06-05" }] });
  const kept = data().trips.find((x) => x.id === t.id);
  assert.deepEqual([kept.stops[0].place, s.startOf(kept), s.endOf(kept), s.statusOf(kept)], ["Manali", "2026-06-01", "2026-06-09", "past"]);
});

test("each person's budget: own share uses it up, paying for others doesn't", () => {
  const people = ["Rahul B", "Aman B", "Priya B"].map((name) => ({ id: s.newId(), name, email: "", phone: "" })), [rahul, aman, priya] = people.map((p) => p.id);
  const t = { id: s.newId(), name: "Goa", stops: [{ place: "Goa", start: "2026-12-01", end: "2026-12-05" }], budget: null, members: [s.ME, rahul, aman, priya], budgets: { [rahul]: 500000, [aman]: 700000, [priya]: 600000, [s.ME]: 500000 } };
  s.saveTrip(t, undefined, people);
  const kept = () => data().trips.find((x) => x.id === t.id), of = (id) => s.standings(data(), kept()).find((x) => x.id === id);
  assert.equal(kept().budget, 2300000);
  const hotel = spend(t, rahul, 8000), dinner = spend(t, s.ME, 3000, [rahul, aman]), scarf = spend(t, priya, 500, [priya]);
  assert.deepEqual([of(rahul).budget, of(rahul).share, of(rahul).paid, of(rahul).left], [500000, 350000, 800000, 150000]);
  assert.deepEqual([of(priya).share, of(priya).paid, of(priya).left], [250000, 50000, 350000]);
  s.saveExpense({ ...hotel, amount: 1600000, shares: s.equalShares(1600000, t.members) });
  assert.equal(of(rahul).left, -50000);
  s.removeExpense(hotel); s.removeExpense(dinner); s.removeExpense(scarf);
  assert.equal(of(rahul).left, 500000);
  s.saveTrip({ ...kept(), members: [s.ME, rahul, aman] });
  assert.deepEqual([kept().budget, kept().budgets[priya]], [1700000, undefined]);
  s.saveTrip({ ...kept(), budgets: {} }); assert.equal(kept().budget, null);
});

test("a trip and its new friends are saved together or not at all", () => {
  const before = saved.get("tripvault-1"), t = { id: s.newId(), name: "Leh", stops: [{ place: "Leh", start: "2026-12-01", end: "2026-12-05" }], budget: null, members: [s.ME] }, p = (name) => ({ id: s.newId(), name, email: "", phone: "" });
  assert.throws(() => s.saveTrip({ ...t, name: "" }, undefined, [p("Nobody")]), /name/);
  assert.throws(() => s.saveTrip(t, undefined, [p("Twin"), p("twin")]), /already have/);
  assert.throws(() => s.saveTrip({ ...t, budgets: { [s.ME]: -5 } }), /number/);
  assert.equal(saved.get("tripvault-1"), before);
  s.saveTrip({ ...t, budget: 2400000 }); assert.equal(data().trips.find((x) => x.id === t.id).budget, 2400000);
});
