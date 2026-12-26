export interface Balance { id: string; balance: number }
export interface Transfer { from: string; to: string; amount: number }

/** Above this many unsettled people the exact search gets slow, so the last step falls back to a greedy match. */
export const EXACT_LIMIT = 16;

/**
 * The fewest payments that bring every balance to zero.
 *
 * n people can always settle in n-1 payments. Each time a smaller group's balances cancel out by
 * themselves, one payment is saved. So: find the largest number of such groups (search over subsets),
 * then settle inside each group.
 *
 * A balance above 0 is owed money, below 0 owes money. Balances must add up to 0.
 */
export function settle(people: Balance[]): Transfer[] {
  const open = people.filter((p) => p.balance !== 0).map((p) => ({ ...p }));
  const sum = open.reduce((n, p) => n + p.balance, 0);
  if (sum !== 0) throw new Error(`Balances must add up to zero (off by ${sum})`);

  const out: Transfer[] = [];
  // Exact opposites always belong together; pairing them first keeps the search small.
  for (const p of open) {
    if (!p.balance) continue;
    const q = open.find((x) => x !== p && x.balance === -p.balance);
    if (q) {
      out.push(p.balance < 0 ? pay(p, q, q.balance) : pay(q, p, p.balance));
      p.balance = q.balance = 0;
    }
  }
  const rest = open.filter((p) => p.balance);
  const groups = rest.length <= EXACT_LIMIT ? zeroSumGroups(rest) : [rest];
  for (const g of groups) out.push(...settleGroup(g));
  return out;
}

const pay = (from: Balance, to: Balance, amount: number): Transfer => ({ from: from.id, to: to.id, amount });

function zeroSumGroups(list: Balance[]): Balance[][] {
  const n = list.length;
  if (!n) return [];
  const size = 1 << n;
  const sums = new Float64Array(size);
  const best = new Uint8Array(size);
  for (let mask = 1; mask < size; mask++) {
    const low = mask & -mask;
    sums[mask] = sums[mask ^ low] + list[31 - Math.clz32(low)].balance;
    let b = 0;
    for (let m = mask; m; m &= m - 1) b = Math.max(b, best[mask ^ (m & -m)]);
    best[mask] = b + (sums[mask] === 0 ? 1 : 0);
  }
  // Walk back from "everyone", closing a group whenever the people still left cancel out.
  const groups: Balance[][] = [];
  let mask = size - 1, group: Balance[] = [];
  while (mask) {
    const target = best[mask] - (sums[mask] === 0 ? 1 : 0);
    let bit = 0;
    for (let m = mask; m; m &= m - 1) if (best[mask ^ (m & -m)] === target) { bit = m & -m; break; }
    group.push(list[31 - Math.clz32(bit)]);
    mask ^= bit;
    if (sums[mask] === 0) { groups.push(group); group = []; }
  }
  return groups;
}

/** Biggest debtor pays biggest creditor until done: at most (people - 1) payments. */
function settleGroup(group: Balance[]): Transfer[] {
  const people = group.map((p) => ({ ...p }));
  const out: Transfer[] = [];
  for (;;) {
    const to = people.reduce((a, b) => (b.balance > a.balance ? b : a));
    const from = people.reduce((a, b) => (b.balance < a.balance ? b : a));
    if (to.balance <= 0) return out;
    const amount = Math.min(to.balance, -from.balance);
    out.push(pay(from, to, amount));
    to.balance -= amount;
    from.balance += amount;
  }
}
