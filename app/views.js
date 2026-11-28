// Section views for the account book: each returns the HTML for one page,
// and the matching bind function wires its controls. Every figure comes
// from the store, so an entry written on one page shows up on all the others.

import { CATEGORIES, categoryById } from "./data.js";
import {
  state, save, nextId, money, totalSpent, spentByCategory, spentByBucket,
  savingsRate, billsTotal, unpaidBillsTotal,
} from "./store.js";
import { categoryBars, monthChart, progressRule } from "./charts.js";

// The book's present day: the seed figures run to late November 2026.
const TODAY = 28;

function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function fmtDate(iso) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${months[m - 1]}`;
}

function head(title, lede) {
  return `<div class="page-head"><h1>${title}</h1><p class="lede">${lede}</p></div>`;
}

function dueNote(bill) {
  if (bill.paid) return "";
  if (bill.dueDay < TODAY) return ` <span class="due-soon">overdue</span>`;
  if (bill.dueDay - TODAY <= 3) return ` <span class="due-soon">due soon</span>`;
  return "";
}

/* ---------------- The month (dashboard) ---------------- */

export function dashboardView() {
  const spent = totalSpent();
  const unpaid = unpaidBillsTotal();
  const left = state.income - spent;
  const balance = left - unpaid;
  const rate = Math.round(savingsRate() * 100);
  const inBlack = left >= 0;

  const verdictWord = inBlack
    ? `The household is <strong>in the black</strong>. Income of ${money(state.income)} against ${money(spent)} spent so far; after the ${money(unpaid)} of bills still due, ${money(balance)} remains for the rest of the month.`
    : `The household is <strong>in the red</strong>. Spending of ${money(spent)} has passed income of ${money(state.income)} by ${money(-left)}, with ${money(unpaid)} of bills still due.`;

  const latest = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
    .map((e) => `<tr><td class="date">${fmtDate(e.date)}</td><td>${esc(e.name)}</td><td>${categoryById(e.category).label}</td><td class="num">${money(e.amount)}</td></tr>`).join("");

  // Marginalia: what needs attention, written as notes in the margin.
  const notes = [];
  const overdue = state.bills.filter((b) => !b.paid && b.dueDay < TODAY).sort((a, b) => a.dueDay - b.dueDay);
  const dueSoon = state.bills.filter((b) => !b.paid && b.dueDay >= TODAY && b.dueDay - TODAY <= 3).sort((a, b) => a.dueDay - b.dueDay);
  if (overdue.length) {
    const sum = overdue.reduce((s, b) => s + Number(b.amount || 0), 0);
    const names = overdue.map((b) => esc(b.name)).join(", ");
    notes.push(`<div class="note-item"><p><span class="note-amt">${money(sum)}</span> of bills are overdue — ${names}. <a href="#/bills">Bills page</a></p></div>`);
  }
  if (dueSoon.length) {
    const sum = dueSoon.reduce((s, b) => s + Number(b.amount || 0), 0);
    const names = dueSoon.map((b) => `${esc(b.name)} (day ${b.dueDay})`).join(", ");
    notes.push(`<div class="note-item"><p><span class="note-amt">${money(sum)}</span> falls due within three days — ${names}. <a href="#/bills">Bills page</a></p></div>`);
  }
  const buckets = spentByBucket();
  const targets = { needs: 50, wants: 30, savings: 20 };
  const bucketNames = { needs: "Needs", wants: "Wants", savings: "Savings & debt" };
  const overBuckets = Object.keys(targets).filter((k) => buckets[k] > (state.income * targets[k]) / 100);
  if (overBuckets.length) {
    for (const k of overBuckets) {
      const overBy = buckets[k] - (state.income * targets[k]) / 100;
      notes.push(`<div class="note-item"><p><strong>${bucketNames[k]}</strong> are ${money(overBy)} past the ${targets[k]}% line of the plan. <a href="#/plan">Budget plan</a></p></div>`);
    }
  } else {
    notes.push(`<div class="note-item"><p>All three buckets sit inside the 50/30/20 plan this month. <a href="#/plan">Budget plan</a></p></div>`);
  }
  const nearest = [...state.goals].sort((a, b) => (b.saved / b.target) - (a.saved / a.target))[0];
  if (nearest) {
    const pct = Math.round((nearest.saved / nearest.target) * 100);
    notes.push(`<div class="note-item"><p><strong>${esc(nearest.name)}</strong> is ${pct}% saved — ${money(Math.max(0, nearest.target - nearest.saved))} to go. <a href="#/goals">Savings page</a></p></div>`);
  }
  notes.push(`<div class="note-item"><p>Savings rate is <span class="note-amt">${rate}%</span> of income; the plan asks for 20%.</p></div>`);

  const months = [...state.history, { month: "Nov", income: state.income, spent: Math.round(spent) }];
  const accounts = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    return `<div class="account">
      <div class="account-head"><span class="account-name">${esc(g.name)}</span><span class="account-fig">${money(g.saved)} of ${money(g.target)} — ${pct}%</span></div>
      ${progressRule(pct)}
    </div>`;
  }).join("");

  return `
    ${head("The month so far", "What came in, what went out, and what is still to pay — the Rivera household, November 2026.")}
    <div class="verdict">
      <div>
        <p class="verdict-line">Balance after spending, November</p>
        <span class="verdict-figure${inBlack ? "" : " negative"}">${money(left)}</span>
        <p class="verdict-word">${verdictWord}</p>
      </div>
      <table class="statement">
        <caption>The account in brief</caption>
        <tr><td>Income</td><td class="num">${money(state.income)}</td></tr>
        <tr><td>Spent so far (${state.expenses.length} entries)</td><td class="num">${money(spent)}</td></tr>
        <tr><td>Bills still due</td><td class="num">${money(unpaid)}</td></tr>
        <tr class="total"><td>Balance</td><td class="num">${money(balance)}</td></tr>
      </table>
    </div>
    <div class="spread">
      <section>
        <h2>Latest entries</h2>
        <p class="block-sub">The most recent lines written in the book.</p>
        <div class="table-scroll"><table class="ledger">
          <thead><tr><th>Date</th><th>Entry</th><th>Category</th><th class="num">Amount</th></tr></thead>
          <tbody>${latest}</tbody>
        </table></div>
        <div class="total-line"><span>Spent in November</span><span class="total-fig">${money(spent)}</span></div>
        <p class="see-all"><a href="#/expenses">All entries</a></p>
      </section>
      <aside class="margin-note">
        <h2>Needs attention</h2>
        ${notes.join("")}
      </aside>
    </div>
    <div class="spread spread-even">
      <section>
        <h3 class="chart-title">Where did November's money go?</h3>
        <p class="chart-answer">Housing takes the largest share, as it does most months; the rest is spread across food, bills and the savings transfer.</p>
        ${categoryBars(spentByCategory())}
      </section>
      <section>
        <h3 class="chart-title">Did we live within our means?</h3>
        <p class="chart-answer">Six months of income against spending. Every month finished with something left over; November is still being written.</p>
        ${monthChart(months)}
      </section>
    </div>
    <section class="block">
      <h2>Savings accounts</h2>
      <p class="block-sub">Three named pots, filled a little at a time.</p>
      ${accounts}
      <p class="see-all"><a href="#/goals">Savings page</a></p>
    </section>`;
}

/* ---------------- Budget plan (50/30/20) ---------------- */

export function planView() {
  const buckets = spentByBucket();
  const targets = { needs: 50, wants: 30, savings: 20 };
  const labels = { needs: "Needs", wants: "Wants", savings: "Savings & debt" };
  const rows = Object.keys(targets).map((key) => {
    const actual = buckets[key];
    const targetAmt = (state.income * targets[key]) / 100;
    const share = state.income ? (actual / state.income) * 100 : 0;
    const over = actual > targetAmt;
    return `
      <div class="bucket">
        <div class="bucket-head"><span class="bucket-name">${labels[key]}</span><span class="bucket-fig">${money(actual)} of ${money(targetAmt)}</span></div>
        ${progressRule(share, { over, tickAt: targets[key] })}
        <p class="bucket-verdict${over ? " over" : ""}">${over
          ? `${money(actual - targetAmt)} past the ${targets[key]}% line — this bucket is over its share of the plan.`
          : `${Math.round(share)}% of income, inside the ${targets[key]}% line with ${money(targetAmt - actual)} to spare.`}</p>
      </div>`;
  }).join("");
  return `
    ${head("The 50/30/20 plan", "A rule of thumb worth keeping: half of take-home pay for needs, a third for wants, a fifth for savings and debt. The red tick on each line marks where the plan says spending should stop.")}
    <div class="spread spread-even">
      <section>
        <h2>Take-home pay</h2>
        <p class="block-sub">Every page of the book works from this figure.</p>
        <label for="income-input">Monthly income after tax ($)</label>
        <input id="income-input" type="number" min="0" step="10" value="${state.income}">
        <label for="income-range">Or slide to try another income</label>
        <input id="income-range" type="range" min="1500" max="10000" step="50" value="${state.income}">
        <table class="statement" style="margin-top:18px">
          <caption>What the plan allows each month</caption>
          <tr><td>Needs — 50%</td><td class="num" id="t-needs"></td></tr>
          <tr><td>Wants — 30%</td><td class="num" id="t-wants"></td></tr>
          <tr><td>Savings &amp; debt — 20%</td><td class="num" id="t-savings"></td></tr>
        </table>
        <p class="muted" style="margin-top:12px">The figure is kept in this browser, and the whole book re-adds itself around it.</p>
      </section>
      <section>
        <h2>November against the plan</h2>
        <p class="block-sub">Each line fills to what was actually spent; the red tick is the plan's limit.</p>
        ${rows}
        <p class="muted" style="margin-top:14px">Housing is the heavy line in most households. When needs run past half, trim wants first and protect the savings fifth — it is the slice that makes next month easier.</p>
      </section>
    </div>`;
}

export function bindPlan(rerender) {
  const input = document.getElementById("income-input");
  const range = document.getElementById("income-range");
  const paint = () => {
    document.getElementById("t-needs").textContent = money(state.income * 0.5);
    document.getElementById("t-wants").textContent = money(state.income * 0.3);
    document.getElementById("t-savings").textContent = money(state.income * 0.2);
  };
  paint();
  const apply = (value) => {
    state.income = Math.max(0, Number(value) || 0);
    save();
    input.value = state.income;
    range.value = state.income;
    paint();
  };
  input.addEventListener("change", () => { apply(input.value); rerender(); });
  range.addEventListener("input", () => apply(range.value));
  range.addEventListener("change", rerender);
}

/* ---------------- Entries (expenses) ---------------- */

let expenseFilter = "all";
let editingId = null;

export function expensesView() {
  const options = CATEGORIES.map((c) =>
    `<option value="${c.id}" ${expenseFilter === c.id ? "selected" : ""}>${c.label}</option>`).join("");
  const list = state.expenses
    .filter((e) => expenseFilter === "all" || e.category === expenseFilter)
    .sort((a, b) => b.date.localeCompare(a.date));
  const rows = list.map((e) => {
    if (e.id === editingId) {
      return `<tr>
        <td><input id="edit-name" value="${esc(e.name)}" aria-label="Entry name"></td>
        <td><input id="edit-date" type="date" value="${e.date}" aria-label="Entry date"></td>
        <td><select id="edit-cat" aria-label="Entry category">${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === e.category ? "selected" : ""}>${c.label}</option>`).join("")}</select></td>
        <td class="num"><input id="edit-amount" type="number" min="0" step="0.01" value="${e.amount}" aria-label="Entry amount"></td>
        <td class="row-actions"><button class="small" data-save="${e.id}">Save</button><button class="quiet small" data-cancel="1">Cancel</button></td>
      </tr>`;
    }
    return `<tr>
      <td>${esc(e.name)}</td><td class="date">${fmtDate(e.date)}</td>
      <td>${categoryById(e.category).label}</td>
      <td class="num">${money(e.amount)}</td>
      <td class="row-actions"><button class="quiet small" data-edit="${e.id}">Edit</button><button class="danger small" data-del="${e.id}">Delete</button></td>
    </tr>`;
  }).join("");
  const totals = spentByCategory().map((s) =>
    `<tr><td>${s.category.label}</td><td class="num">${money(s.amount)}</td></tr>`).join("");
  return `
    ${head("Expense entries", "Every dollar out, written down as it happens. Add a line, correct a mistake, and the month re-adds itself.")}
    <div class="spread spread-wide-right">
      <section>
        <h2>Write a new entry</h2>
        <label for="new-name">What was it?</label>
        <input id="new-name" placeholder="e.g. Weekly groceries">
        <div class="form-row">
          <div class="field"><label for="new-amount">Amount ($)</label><input id="new-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
          <div class="field"><label for="new-date">Date</label><input id="new-date" type="date" value="2026-11-28"></div>
        </div>
        <label for="new-cat">Category</label>
        <select id="new-cat">${CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("")}</select>
        <button id="add-expense">Add entry</button>
        <h3 style="margin-top:26px">Totals by category</h3>
        <div class="table-scroll"><table class="ledger"><tbody>${totals}</tbody></table></div>
        <div class="total-line"><span>All spending</span><span class="total-fig">${money(totalSpent())}</span></div>
      </section>
      <section>
        <h2>November entries</h2>
        <label for="filter">Show category</label>
        <select id="filter"><option value="all" ${expenseFilter === "all" ? "selected" : ""}>All categories</option>${options}</select>
        <div class="table-scroll"><table class="ledger" style="margin-top:12px">
          <thead><tr><th>Entry</th><th>Date</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead>
          <tbody>${rows || `<tr><td colspan="5"><span class="empty-note">No entries under this heading yet. Write the first one on the left.</span></td></tr>`}</tbody>
        </table></div>
      </section>
    </div>`;
}

export function bindExpenses(rerender) {
  document.getElementById("add-expense").addEventListener("click", () => {
    const name = document.getElementById("new-name").value.trim();
    const amount = Number(document.getElementById("new-amount").value);
    if (!name || !(amount > 0)) return;
    state.expenses.push({
      id: nextId("e"), name, amount,
      category: document.getElementById("new-cat").value,
      date: document.getElementById("new-date").value || "2026-11-28",
    });
    save(); rerender();
  });
  document.getElementById("filter").addEventListener("change", (ev) => {
    expenseFilter = ev.target.value; rerender();
  });
  document.querySelectorAll("[data-del]").forEach((btn) => btn.addEventListener("click", () => {
    state.expenses = state.expenses.filter((e) => e.id !== btn.dataset.del);
    save(); rerender();
  }));
  document.querySelectorAll("[data-edit]").forEach((btn) => btn.addEventListener("click", () => {
    editingId = btn.dataset.edit; rerender();
  }));
  document.querySelectorAll("[data-cancel]").forEach((btn) => btn.addEventListener("click", () => {
    editingId = null; rerender();
  }));
  document.querySelectorAll("[data-save]").forEach((btn) => btn.addEventListener("click", () => {
    const entry = state.expenses.find((e) => e.id === btn.dataset.save);
    if (entry) {
      entry.name = document.getElementById("edit-name").value.trim() || entry.name;
      entry.date = document.getElementById("edit-date").value || entry.date;
      entry.category = document.getElementById("edit-cat").value;
      entry.amount = Math.max(0, Number(document.getElementById("edit-amount").value) || 0);
    }
    editingId = null; save(); rerender();
  }));
}

/* ---------------- Bills ---------------- */

export function billsView() {
  const rows = [...state.bills].sort((a, b) => a.dueDay - b.dueDay).map((b) => `
    <tr class="${b.paid ? "paid" : ""}">
      <td><span class="bill-name">${esc(b.name)}</span>${b.paid ? `<span class="stamp">Paid</span>` : dueNote(b)}</td>
      <td class="due">Day ${b.dueDay}</td>
      <td class="num">${money(b.amount)}</td>
      <td class="row-actions">
        <button class="quiet small" data-toggle="${b.id}">${b.paid ? "Mark unpaid" : "Mark paid"}</button>
        <button class="danger small" data-delbill="${b.id}">Delete</button>
      </td>
    </tr>`).join("");
  const fixedShare = state.income ? Math.round((billsTotal() / state.income) * 100) : 0;
  return `
    ${head("Bills & subscriptions", "Every regular payment in one list, in the order it falls due, so nothing lands as a surprise. Paid bills are struck through and stamped.")}
    <div class="spread spread-even">
      <section>
        <h2>The month's bills</h2>
        <div class="table-scroll"><table class="ledger">
          <thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <div class="total-line"><span>Still to pay</span><span class="total-fig">${money(unpaidBillsTotal())}</span></div>
        <p class="muted" style="margin-top:10px">All bills together come to ${money(billsTotal())} a month — ${fixedShare}% of income before a single grocery is bought.</p>
      </section>
      <section>
        <h2>Add a bill</h2>
        <label for="bill-name">Name</label>
        <input id="bill-name" placeholder="e.g. Car insurance">
        <div class="form-row">
          <div class="field"><label for="bill-amount">Amount ($)</label><input id="bill-amount" type="number" min="0" step="0.01"></div>
          <div class="field"><label for="bill-day">Due day of month</label><input id="bill-day" type="number" min="1" max="31" value="15"></div>
        </div>
        <button id="add-bill">Add bill</button>
        <h3 style="margin-top:26px">A note on subscriptions</h3>
        <p class="muted">Streaming, the gym, apps — small lines that are easy to forget and hard to notice. If one went unused this month, cancel it and write the money into a savings account instead. The book will show the difference within a month.</p>
      </section>
    </div>`;
}

export function bindBills(rerender) {
  document.getElementById("add-bill").addEventListener("click", () => {
    const name = document.getElementById("bill-name").value.trim();
    const amount = Number(document.getElementById("bill-amount").value);
    const dueDay = Math.min(31, Math.max(1, Number(document.getElementById("bill-day").value) || 1));
    if (!name || !(amount > 0)) return;
    state.bills.push({ id: nextId("b"), name, amount, dueDay, paid: false });
    save(); rerender();
  });
  document.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", () => {
    const bill = state.bills.find((b) => b.id === btn.dataset.toggle);
    if (bill) bill.paid = !bill.paid;
    save(); rerender();
  }));
  document.querySelectorAll("[data-delbill]").forEach((btn) => btn.addEventListener("click", () => {
    state.bills = state.bills.filter((b) => b.id !== btn.dataset.delbill);
    save(); rerender();
  }));
}

/* ---------------- Savings goals ---------------- */

export function goalsView() {
  const accounts = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    const left = Math.max(0, g.target - g.saved);
    return `
      <div class="account">
        <div class="account-head"><span class="account-name">${esc(g.name)}</span><span class="account-fig">${money(g.saved)} of ${money(g.target)}</span></div>
        ${progressRule(pct)}
        <p class="progress-note">${left > 0 ? `${pct}% saved — ${money(left)} still to find.` : "Fully saved. This account has reached its figure."}</p>
        <div class="account-form">
          <div class="field"><label for="add-${g.id}">Add to this account ($)</label><input id="add-${g.id}" type="number" min="0" step="5" placeholder="0" data-goal-input="${g.id}"></div>
          <button class="small" data-goal-add="${g.id}">Add</button>
          <button class="danger small" data-goal-del="${g.id}">Delete</button>
        </div>
      </div>`;
  }).join("");
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  const monthly = Math.max(1, state.income * 0.2);
  const monthsLeft = Math.max(1, Math.ceil((totalTarget - totalSaved) / monthly));
  return `
    ${head("Savings goals", "Named pots, filled a little at a time. A goal with a name and a figure behaves better than a vague intention to save.")}
    <div class="spread spread-even">
      <section>
        <h2>The accounts</h2>
        ${accounts}
        <div class="total-line"><span>Saved across all goals</span><span class="total-fig">${money(totalSaved)} of ${money(totalTarget)}</span></div>
      </section>
      <section>
        <h2>Open a new account</h2>
        <label for="goal-name">What is it for?</label>
        <input id="goal-name" placeholder="e.g. School fees next term">
        <label for="goal-target">Target amount ($)</label>
        <input id="goal-target" type="number" min="0" step="10" placeholder="1000">
        <button id="add-goal">Open account</button>
        <h3 style="margin-top:26px">How long will it take?</h3>
        <p class="muted">Putting aside ${money(monthly)} a month — the plan's 20% — finishes every open goal in about ${monthsLeft} month${monthsLeft === 1 ? "" : "s"}. Small regular amounts beat occasional large ones, because they survive busy months.</p>
      </section>
    </div>`;
}

export function bindGoals(rerender) {
  document.getElementById("add-goal").addEventListener("click", () => {
    const name = document.getElementById("goal-name").value.trim();
    const target = Number(document.getElementById("goal-target").value);
    if (!name || !(target > 0)) return;
    state.goals.push({ id: nextId("g"), name, target, saved: 0 });
    save(); rerender();
  });
  document.querySelectorAll("[data-goal-add]").forEach((btn) => btn.addEventListener("click", () => {
    const goal = state.goals.find((g) => g.id === btn.dataset.goalAdd);
    const input = document.querySelector(`[data-goal-input="${btn.dataset.goalAdd}"]`);
    const amount = Number(input.value);
    if (goal && amount > 0) goal.saved = Math.min(goal.target, goal.saved + amount);
    save(); rerender();
  }));
  document.querySelectorAll("[data-goal-del]").forEach((btn) => btn.addEventListener("click", () => {
    state.goals = state.goals.filter((g) => g.id !== btn.dataset.goalDel);
    save(); rerender();
  }));
}

/* ---------------- Debt payoff ---------------- */

function payoff(balance, apr, payment) {
  let owed = balance, months = 0, interest = 0;
  const monthlyRate = apr / 100 / 12;
  while (owed > 0 && months < 600) {
    const due = owed * monthlyRate;
    interest += due;
    owed += due - payment;
    months += 1;
    if (payment <= due && months > 1) return { months: Infinity, interest };
  }
  return { months, interest };
}

export function debtView() {
  const d = state.debt;
  const base = payoff(d.balance, d.apr, d.payment);
  const boosted = payoff(d.balance, d.apr, d.payment + d.extra);
  const savedMonths = base.months - boosted.months;
  const savedInterest = base.interest - boosted.interest;
  const neverPays = !isFinite(base.months);
  const result = neverPays
    ? `<p class="debt-result">At ${money(d.payment)} a month the payment does not cover the interest, so the balance never falls. The payment must first beat <span class="figure">${money((d.balance * d.apr) / 100 / 12)}</span> a month — the interest alone — before the debt itself shrinks.</p>`
    : `<p class="debt-result">Paying <strong>${money(d.payment)}</strong> a month clears the debt in <span class="figure">${base.months} months</span>, with ${money(base.interest)} paid in interest along the way.</p>
       <p class="debt-result">Adding <strong>${money(d.extra)}</strong> more each month clears it in <span class="figure">${boosted.months} months</span>, with ${money(boosted.interest)} of interest.</p>
       <p class="debt-saved">The extra payment buys freedom <span class="figure">${savedMonths} months</span> sooner and keeps <span class="figure">${money(savedInterest)}</span> out of the bank's hands.</p>`;
  return `
    ${head("Debt payoff", "What an extra payment is really worth: fewer months in debt, and less of the household's money handed to the bank as interest.")}
    <div class="spread spread-even">
      <section>
        <h2>The debt as it stands</h2>
        <label for="debt-balance">Balance owed ($)</label>
        <input id="debt-balance" type="number" min="0" step="50" value="${d.balance}">
        <label for="debt-apr">Interest rate (APR %)</label>
        <input id="debt-apr" type="number" min="0" step="0.1" value="${d.apr}">
        <label for="debt-payment">Monthly payment ($)</label>
        <input id="debt-payment" type="number" min="0" step="5" value="${d.payment}">
        <label for="debt-extra">Extra payment each month ($)</label>
        <input id="debt-extra" type="number" min="0" step="5" value="${d.extra}">
        <p class="muted" style="margin-top:12px">Change a figure and the answer is reworked at once. The figures are kept in this browser.</p>
      </section>
      <section>
        <h2>What the extra payment buys</h2>
        ${result}
        <p class="muted" style="margin-top:14px">Interest is charged each month on what remains owing. With more than one debt, the extra money does the most good against the highest rate first.</p>
      </section>
    </div>`;
}

export function bindDebt(rerender) {
  const fields = [
    ["debt-balance", "balance"], ["debt-apr", "apr"],
    ["debt-payment", "payment"], ["debt-extra", "extra"],
  ];
  for (const [id, key] of fields) {
    document.getElementById(id).addEventListener("change", (ev) => {
      state.debt[key] = Math.max(0, Number(ev.target.value) || 0);
      save(); rerender();
    });
  }
}
