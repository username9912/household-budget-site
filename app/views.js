// Section views: each returns the HTML for one page of the site, and the
// matching bind function wires its controls. Every figure comes from the
// store, so edits on one page show up on all the others.

import { CATEGORIES, categoryById } from "./data.js";
import {
  state, save, nextId, money, totalSpent, spentByCategory, spentByBucket,
  savingsRate, billsTotal, unpaidBillsTotal,
} from "./store.js";
import { donutChart, barChart, progressBar } from "./charts.js";

function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function head(title, lede) {
  return `<div class="page-head"><h1>${title}</h1><p class="lede">${lede}</p></div>`;
}

/* ---------------- Dashboard ---------------- */

export function dashboardView() {
  const spent = totalSpent();
  const left = state.income - spent;
  const rate = Math.round(savingsRate() * 100);
  const slices = spentByCategory();
  const legend = slices.map((s) =>
    `<li><span class="dot" style="background:${s.category.color}"></span>${s.category.label}<span class="amt">${money(s.amount)}</span></li>`
  ).join("");
  const months = [...state.history, { month: "Nov", income: state.income, spent: Math.round(spent) }];
  const upcoming = [...state.bills].filter((b) => !b.paid).sort((a, b) => a.dueDay - b.dueDay).slice(0, 4)
    .map((b) => `<tr><td>${esc(b.name)}</td><td>Day ${b.dueDay}</td><td class="num">${money(b.amount)}</td></tr>`).join("");
  const topGoals = state.goals.map((g) => `
    <div class="goal">
      <div class="goal-head"><strong>${esc(g.name)}</strong><span>${money(g.saved)} of ${money(g.target)}</span></div>
      ${progressBar((g.saved / g.target) * 100, "#2e7d4f")}
    </div>`).join("");
  return `
    ${head("November at a glance", "The Rivera household's money this month: what came in, where it went, and what is still to pay.")}
    <div class="grid grid-stats">
      <section class="card"><div class="stat-label">Monthly income</div><div class="stat-value">${money(state.income)}</div><div class="stat-note">Two salaries, paid on the 1st</div></section>
      <section class="card"><div class="stat-label">Spent so far</div><div class="stat-value">${money(spent)}</div><div class="stat-note">${state.expenses.length} entries logged</div></section>
      <section class="card"><div class="stat-label">Left this month</div><div class="stat-value ${left >= 0 ? "good" : "warn"}">${money(left)}</div><div class="stat-note">${money(unpaidBillsTotal())} of bills still due</div></section>
      <section class="card"><div class="stat-label">Savings rate</div><div class="stat-value">${rate}%</div><div class="stat-note">Target: 20% of income</div></section>
    </div>
    <div class="grid grid-two" style="margin-top:16px">
      <section class="card">
        <h2>Where the money went</h2>
        <div class="chart-wrap">${donutChart(slices, 190)}<ul class="legend">${legend}</ul></div>
      </section>
      <section class="card">
        <h2>Income vs spending</h2>
        ${barChart(months, 420, 210)}
        <p class="muted"><span class="dot" style="background:#0f5257;display:inline-block"></span> Income &nbsp; <span class="dot" style="background:#e0a32e;display:inline-block"></span> Spent — last six months.</p>
      </section>
    </div>
    <div class="grid grid-two" style="margin-top:16px">
      <section class="card">
        <h2>Next bills due</h2>
        <table><thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th></tr></thead><tbody>${upcoming}</tbody></table>
        <p><a href="#/bills">See all bills</a></p>
      </section>
      <section class="card">
        <h2>Savings goals</h2>
        ${topGoals}
        <p><a href="#/goals">Manage goals</a></p>
      </section>
    </div>`;
}

/* ---------------- Budget plan (50/30/20) ---------------- */

export function planView() {
  const buckets = spentByBucket();
  const targets = { needs: 50, wants: 30, savings: 20 };
  const labels = { needs: "Needs — housing, food, bills", wants: "Wants — fun and extras", savings: "Savings & debt" };
  const colors = { needs: "#0f5257", wants: "#e0a32e", savings: "#2e7d4f" };
  const rows = Object.keys(targets).map((key) => {
    const actual = buckets[key];
    const targetAmt = (state.income * targets[key]) / 100;
    const pct = state.income ? Math.round((actual / state.income) * 100) : 0;
    const over = actual > targetAmt;
    return `
      <div class="split-row">
        <div class="split-head"><strong>${labels[key]}</strong><span>${money(actual)} of ${money(targetAmt)} (${pct}%, target ${targets[key]}%)</span></div>
        ${progressBar(state.income ? (actual / state.income) * 100 : 0, over ? "#c65d3b" : colors[key])}
        <p class="muted">${over ? "Over target by " + money(actual - targetAmt) : "Within target, " + money(targetAmt - actual) + " to spare"}</p>
      </div>`;
  }).join("");
  return `
    ${head("The 50/30/20 plan", "A simple rule of thumb: half of take-home pay for needs, a third for wants, a fifth for savings and debt. Set your income and see how November compares.")}
    <div class="grid grid-two">
      <section class="card">
        <h2>Your take-home pay</h2>
        <label for="income-input">Monthly income after tax ($)</label>
        <input id="income-input" type="number" min="0" step="10" value="${state.income}">
        <label for="income-range">Slide to try a different income</label>
        <input id="income-range" type="range" min="1500" max="10000" step="50" value="${state.income}">
        <p class="muted">Every page of HearthLedger uses this figure, and it is saved in your browser.</p>
        <table>
          <thead><tr><th>Bucket</th><th class="num">Target</th><th class="num">Per month</th></tr></thead>
          <tbody>
            <tr><td>Needs</td><td class="num">50%</td><td class="num" id="t-needs"></td></tr>
            <tr><td>Wants</td><td class="num">30%</td><td class="num" id="t-wants"></td></tr>
            <tr><td>Savings &amp; debt</td><td class="num">20%</td><td class="num" id="t-savings"></td></tr>
          </tbody>
        </table>
      </section>
      <section class="card">
        <h2>November against the plan</h2>
        ${rows}
        <p class="muted">Housing is the big one for most households. If needs run over 50%, trim wants first and protect the savings slice.</p>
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

/* ---------------- Expenses ---------------- */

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
        <td><input id="edit-name" value="${esc(e.name)}"></td>
        <td><input id="edit-date" type="date" value="${e.date}"></td>
        <td><select id="edit-cat">${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === e.category ? "selected" : ""}>${c.label}</option>`).join("")}</select></td>
        <td class="num"><input id="edit-amount" type="number" min="0" step="0.01" value="${e.amount}"></td>
        <td class="row-actions"><button class="small" data-save="${e.id}">Save</button><button class="small ghost" data-cancel="1">Cancel</button></td>
      </tr>`;
    }
    return `<tr>
      <td>${esc(e.name)}</td><td>${e.date}</td>
      <td><span class="dot" style="background:${categoryById(e.category).color};display:inline-block"></span> ${categoryById(e.category).label}</td>
      <td class="num">${money(e.amount)}</td>
      <td class="row-actions"><button class="small ghost" data-edit="${e.id}">Edit</button><button class="small danger" data-del="${e.id}">Delete</button></td>
    </tr>`;
  }).join("");
  const totals = spentByCategory().map((s) =>
    `<tr><td><span class="dot" style="background:${s.category.color};display:inline-block"></span> ${s.category.label}</td><td class="num">${money(s.amount)}</td></tr>`).join("");
  return `
    ${head("Expense tracker", "Log what the household spends, fix mistakes, and watch each category add up. Everything is saved in your browser.")}
    <div class="grid grid-two">
      <section class="card">
        <h2>Add an expense</h2>
        <label for="new-name">What was it?</label>
        <input id="new-name" placeholder="e.g. Weekly groceries">
        <div class="form-row">
          <div><label for="new-amount">Amount ($)</label><input id="new-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
          <div><label for="new-date">Date</label><input id="new-date" type="date" value="2026-11-28"></div>
        </div>
        <label for="new-cat">Category</label>
        <select id="new-cat">${CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("")}</select>
        <button id="add-expense">Add expense</button>
        <h3 style="margin-top:20px">Totals by category</h3>
        <table><tbody>${totals}</tbody></table>
      </section>
      <section class="card">
        <h2>November entries <span class="pill">${money(totalSpent())} total</span></h2>
        <label for="filter">Show category</label>
        <select id="filter"><option value="all" ${expenseFilter === "all" ? "selected" : ""}>All categories</option>${options}</select>
        <table>
          <thead><tr><th>Expense</th><th>Date</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead>
          <tbody>${rows || `<tr><td colspan="5" class="muted">No entries in this category yet.</td></tr>`}</tbody>
        </table>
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
  const today = 28;
  const rows = [...state.bills].sort((a, b) => a.dueDay - b.dueDay).map((b) => `
    <tr class="${b.paid ? "paid" : ""}">
      <td>${esc(b.name)} ${!b.paid && b.dueDay - today <= 3 && b.dueDay >= today ? `<span class="pill soon">due soon</span>` : ""}</td>
      <td>Day ${b.dueDay}</td>
      <td class="num">${money(b.amount)}</td>
      <td class="row-actions">
        <button class="small ${b.paid ? "ghost" : ""}" data-toggle="${b.id}">${b.paid ? "Mark unpaid" : "Mark paid"}</button>
        <button class="small danger" data-delbill="${b.id}">Delete</button>
      </td>
    </tr>`).join("");
  return `
    ${head("Bills & subscriptions", "Every regular payment in one list, so nothing lands as a surprise. Tick bills off as they are paid.")}
    <div class="grid grid-two">
      <section class="card">
        <h2>Monthly bills <span class="pill">${money(billsTotal())} / month</span></h2>
        <table><thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th><th></th></tr></thead><tbody>${rows}</tbody></table>
        <p class="muted">Still to pay this month: <strong>${money(unpaidBillsTotal())}</strong>. Fixed bills are ${Math.round((billsTotal() / state.income) * 100)}% of income.</p>
      </section>
      <section class="card">
        <h2>Add a bill</h2>
        <label for="bill-name">Name</label>
        <input id="bill-name" placeholder="e.g. Car insurance">
        <div class="form-row">
          <div><label for="bill-amount">Amount ($)</label><input id="bill-amount" type="number" min="0" step="0.01"></div>
          <div><label for="bill-day">Due day of month</label><input id="bill-day" type="number" min="1" max="31" value="15"></div>
        </div>
        <button id="add-bill">Add bill</button>
        <h3 style="margin-top:20px">Cutting subscriptions</h3>
        <p class="muted">Streaming, gym and apps are easy to forget. If a subscription went unused this month, cancel it and move the money to a savings goal instead.</p>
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

/* ---------------- Goals ---------------- */

export function goalsView() {
  const cards = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    const left = Math.max(0, g.target - g.saved);
    return `
      <div class="goal">
        <div class="goal-head"><strong>${esc(g.name)}</strong><span>${pct}%</span></div>
        ${progressBar(pct, "#2e7d4f")}
        <p class="muted">${money(g.saved)} saved of ${money(g.target)} — ${left > 0 ? money(left) + " to go" : "goal reached"}</p>
        <div class="goal-form">
          <input type="number" min="0" step="5" placeholder="Add $" data-goal-input="${g.id}" aria-label="Amount to add to ${esc(g.name)}">
          <button class="small" data-goal-add="${g.id}">Add</button>
          <button class="small danger" data-goal-del="${g.id}">Delete</button>
        </div>
      </div>`;
  }).join("");
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  return `
    ${head("Savings goals", "Name what you are saving for and watch the bars fill. Small regular amounts beat occasional big ones.")}
    <div class="grid grid-two">
      <section class="card">
        <h2>Your goals <span class="pill">${money(totalSaved)} of ${money(totalTarget)}</span></h2>
        ${cards}
      </section>
      <section class="card">
        <h2>Start a new goal</h2>
        <label for="goal-name">Goal name</label>
        <input id="goal-name" placeholder="e.g. School fees next term">
        <label for="goal-target">Target amount ($)</label>
        <input id="goal-target" type="number" min="0" step="10" placeholder="1000">
        <button id="add-goal">Add goal</button>
        <h3 style="margin-top:20px">How much a month?</h3>
        <p class="muted">Saving ${money(state.income * 0.2)} a month (20% of income) would finish all current goals in about ${Math.max(1, Math.ceil((totalTarget - totalSaved) / Math.max(1, state.income * 0.2)))} months.</p>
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
  return `
    ${head("Debt payoff calculator", "See what an extra payment does to a credit card or loan: fewer months in debt and less interest paid to the bank.")}
    <div class="grid grid-two">
      <section class="card">
        <h2>Your debt</h2>
        <label for="debt-balance">Balance owed ($)</label>
        <input id="debt-balance" type="number" min="0" step="50" value="${d.balance}">
        <label for="debt-apr">Interest rate (APR %)</label>
        <input id="debt-apr" type="number" min="0" step="0.1" value="${d.apr}">
        <label for="debt-payment">Monthly payment ($)</label>
        <input id="debt-payment" type="number" min="0" step="5" value="${d.payment}">
        <label for="debt-extra">Extra payment each month ($)</label>
        <input id="debt-extra" type="number" min="0" step="5" value="${d.extra}">
        <p class="muted">Figures update as you type and are saved in your browser.</p>
      </section>
      <section class="card">
        <h2>What the extra payment buys</h2>
        <p>Paying <strong>${money(d.payment)}</strong> a month clears the debt in <span class="big-result">${base.months} months</span>, with ${money(base.interest)} of interest.</p>
        <p>Adding <strong>${money(d.extra)}</strong> more clears it in <span class="big-result">${boosted.months} months</span>, with ${money(boosted.interest)} of interest.</p>
        <p class="good"><strong>${savedMonths} months sooner and ${money(savedInterest)} of interest saved.</strong></p>
        <p class="muted">Interest is charged monthly on the remaining balance. Paying the highest-rate debt first saves the most.</p>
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
