// Section views for the dashboard: each returns the HTML for one page,
// and the matching bind function wires its controls. Every figure comes
// from the store, so an entry written on one page shows up on all the
// others. The bento cells always agree with each other.
//
// Copy rules for every string in this file: no em dashes, at most 14
// words per sentence, numbers first, no instructions about the page
// itself. One design system at every width: the same components and
// the same labels on desktop and phone.

import { CATEGORIES, categoryById } from "./data.js";
import {
  state, save, nextId, money, totalSpent, spentByCategory, spentByBucket,
  savingsRate, billsTotal, unpaidBillsTotal,
} from "./store.js";
import { categoryBars, monthChart, progressRule, verdictBar, paceGraph, goalRing, sparkline, sankey } from "./charts.js";
import { icon, iconTile, billTile, goalTile, goalMark } from "./icons.js";
import { numField, dateField, selectField, enhanceControls, confirmDialog, toast, fieldError } from "./controls.js";

// The dashboard's present day: the seed figures run to late November 2026.
const TODAY = 28;
const DAYS_IN_MONTH = 30;
const PACE_PCT = (TODAY / DAYS_IN_MONTH) * 100;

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

/* ---------------- Chart tooltip ---------------- */

// One glass tooltip serves every chart. Elements carry data-tip as
// "Title|row|row"; the pace graph builds richer HTML itself. The
// listeners live on the document, so they survive every re-render.
let tipEl = null;

function ensureTip() {
  if (!tipEl) {
    tipEl = document.createElement("div");
    tipEl.className = "chart-tip";
    tipEl.setAttribute("role", "tooltip");
    document.body.appendChild(tipEl);
  }
  return tipEl;
}

function positionTip(x, y) {
  const el = ensureTip();
  const pad = 14;
  const w = el.offsetWidth, h = el.offsetHeight;
  let left = x + pad, top = y + pad;
  if (left + w > window.innerWidth - 8) left = x - w - pad;
  if (top + h > window.innerHeight - 8) top = y - h - pad;
  el.style.left = Math.max(8, left) + "px";
  el.style.top = Math.max(8, top) + "px";
}

function showTip(html, x, y) {
  const el = ensureTip();
  el.innerHTML = html;
  el.classList.add("show");
  positionTip(x, y);
}

function hideTip() {
  if (tipEl) tipEl.classList.remove("show");
}

function tipHtml(text) {
  const parts = String(text).split("|");
  const title = parts.shift();
  return `<div class="tip-title">${esc(title)}</div>` +
    parts.map((p) => `<div class="tip-row">${esc(p)}</div>`).join("");
}

function tipTarget(event) {
  return event.target && event.target.closest ? event.target.closest("[data-tip]") : null;
}

document.addEventListener("pointerover", (event) => {
  const t = tipTarget(event);
  if (t) showTip(tipHtml(t.dataset.tip), event.clientX, event.clientY);
});
document.addEventListener("pointermove", (event) => {
  const t = tipTarget(event);
  if (!t) return;
  // Re-show after a scroll hid the tip under a stationary pointer.
  if (!tipEl || !tipEl.classList.contains("show")) showTip(tipHtml(t.dataset.tip), event.clientX, event.clientY);
  else positionTip(event.clientX, event.clientY);
});
document.addEventListener("pointerout", (event) => {
  const t = tipTarget(event);
  if (t && !t.contains(event.relatedTarget)) hideTip();
});
document.addEventListener("focusin", (event) => {
  const t = tipTarget(event);
  if (t) {
    const r = t.getBoundingClientRect();
    showTip(tipHtml(t.dataset.tip), r.left, r.bottom);
  }
});
document.addEventListener("focusout", (event) => {
  if (tipTarget(event)) hideTip();
});
window.addEventListener("scroll", hideTip, { passive: true, capture: true });
window.addEventListener("hashchange", hideTip);

/* ---------------- The month (dashboard) ---------------- */

// The one-bar segment the reader picked. "Still yours" is the answer the
// page exists to give, so it starts selected.
let verdictPick = "yours";
let verdictDetails = {};

function monthFigures() {
  const spent = totalSpent();
  const byCat = spentByCategory();
  const savedAmt = (byCat.find((s) => s.category.id === "savings") || { amount: 0 }).amount;
  const wentOut = spent - savedAmt;
  const stillYours = state.income - spent;
  const unpaid = unpaidBillsTotal();
  const balance = stillYours - unpaid;
  const daysLeft = Math.max(0, DAYS_IN_MONTH - TODAY);
  return { spent, byCat, savedAmt, wentOut, stillYours, unpaid, balance, daysLeft };
}

// Debt payoff maths, shared by the dashboard's debt-free cell and the
// debt page: how many months a payment takes to clear a balance, and
// the interest paid along the way.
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

function debtFreeDate(months) {
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = (10 + months) % 12; // November 2026 is month index 10
  const year = 2026 + Math.floor((10 + months) / 12);
  return `${names[idx]} ${year}`;
}

// A KPI delta chip: triangle plus percent against last month. Colour
// follows whether the direction is good for the household.
function deltaChip(current, previous, prevLabel, downIsGood) {
  if (!previous) return "";
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.round(Math.abs(pct));
  if (rounded === 0) return `<span class="delta flat">flat vs ${prevLabel}</span>`;
  const up = pct > 0;
  const good = downIsGood ? !up : up;
  return `<span class="delta ${good ? "good" : "bad"}">${icon(up ? "triUp" : "triDown", 10)} ${up ? "up" : "down"} ${rounded}% vs ${prevLabel}</span>`;
}

function kpiCard({ label, mark, hueA, hueB, value, series, chip }) {
  return `<section class="cell kpi span-3" aria-label="${label}">
    <div class="kpi-head">${iconTile({ icon: mark, hueA, hueB }, 36)}<span class="kpi-label">${label}</span></div>
    <p class="kpi-figure" data-count="${value}" data-format="money0">${"$" + Math.round(value).toLocaleString("en-US")}</p>
    <div class="kpi-foot">${sparkline(series, hueA, hueB)}${chip}</div>
  </section>`;
}

export function dashboardView() {
  const f = monthFigures();
  const inBlack = f.stillYours >= 0;
  const safePerDay = f.daysLeft > 0 ? f.balance / f.daysLeft : f.balance;

  // The month in one line: every $100 of income, split three ways.
  const went100 = state.income ? Math.round((f.wentOut / state.income) * 100) : 0;
  const saved100 = state.income ? Math.round((f.savedAmt / state.income) * 100) : 0;
  const yours100 = 100 - went100 - saved100;
  const per100 = inBlack
    ? `Of every $100 in, <span class="fig-spent">$${went100}</span> went out. <span class="fig-saved">$${saved100}</span> was saved. <span class="fig-yours">$${yours100}</span> is still yours.`
    : `Of every $100 in, <span class="fig-spent">$${went100}</span> went out. <span class="fig-saved">$${saved100}</span> was saved. The month is $${Math.abs(yours100)} over.`;

  const segments = [
    { id: "spent", label: "Went out", amount: f.wentOut },
    { id: "saved", label: "Saved", amount: f.savedAmt },
    { id: "yours", label: "Still yours", amount: f.stillYours },
  ].map((s) => ({ ...s, selected: s.id === verdictPick }));

  const housing = (f.byCat.find((s) => s.category.id === "housing") || { amount: 0 }).amount;
  const groceries = f.byCat.find((s) => s.category.id === "groceries") || { amount: 0 };
  const groceryShops = state.expenses.filter((e) => e.category === "groceries").length;
  const smallStuff = ["dining", "fun", "shopping"]
    .reduce((sum, id) => sum + ((f.byCat.find((s) => s.category.id === id) || { amount: 0 }).amount), 0);
  const housingShare = f.wentOut ? Math.round((housing / f.wentOut) * 100) : 0;
  const emergency = state.goals.find((g) => g.id === "g1") || state.goals[0];
  const washer = state.goals.find((g) => g.id === "g3");

  verdictDetails = {
    spent: `Went out: <span class="fig">${money(f.wentOut)}</span> across ${state.expenses.length - 1} entries. Housing alone is <span class="fig">${money(housing)}</span>, ${housingShare}% of it. Groceries came to <span class="fig">${money(groceries.amount)}</span> in ${groceryShops} weekly shops. Dining, cinema and boots together: <span class="fig">${money(smallStuff)}</span>.`,
    saved: `Saved: <span class="fig">${money(f.savedAmt)}</span> this month, ${saved100}% of income. The plan asks for 20%. The emergency fund holds <span class="fig">${money(emergency.saved)}</span> of ${money(emergency.target)}.${washer ? ` The washing machine needs <span class="fig">${money(Math.max(0, washer.target - washer.saved))}</span> more.` : ""}`,
    yours: `Still yours: <span class="fig">${money(f.stillYours)}</span>. Bills still due take <span class="fig">${money(f.unpaid)}</span>. That leaves <span class="fig">${money(f.balance)}</span>, or <span class="fig">${money(safePerDay)}</span> a day for ${f.daysLeft} day${f.daysLeft === 1 ? "" : "s"}.`,
  };

  // Pace insight: where the actual line sits against the even pace.
  const idealToday = state.income * (TODAY / DAYS_IN_MONTH);
  const paceGap = idealToday - f.wentOut;
  const paceInsight = paceGap >= 0
    ? `Spending is <span class="fig">${money(paceGap)}</span> under pace. November ends with room to spare.`
    : `Spending is <span class="fig">${money(-paceGap)}</span> ahead of pace. The last ${f.daysLeft} days need care.`;

  // Streak: consecutive months, this one included, that stayed under pace.
  let streak = paceGap >= 0 ? 1 : 0;
  for (let i = state.history.length - 1; i >= 0; i--) {
    if (state.history[i].spent < state.history[i].income) streak += 1;
    else break;
  }
  const streakChip = streak >= 2
    ? `<span class="streak-chip">${icon("flame", 14)} ${streak} months under pace</span>` : "";

  // KPI row: four small cards with six-month sparklines and delta chips.
  const hist = state.history;
  const prev = hist[hist.length - 1] || { month: "Oct", income: 0, spent: 0, saved: 0, billsDue: 0 };
  const wentSeries = [...hist.map((h) => h.spent - h.saved), f.wentOut];
  const kpis = [
    kpiCard({
      label: "Income", mark: "banknote", hueA: "#60A5FA", hueB: "#3B82F6", value: state.income,
      series: [...hist.map((h) => h.income), state.income],
      chip: deltaChip(state.income, prev.income, prev.month, false),
    }),
    kpiCard({
      label: "Spent", mark: "card", hueA: "#FF7A59", hueB: "#E85D3F", value: f.wentOut,
      series: wentSeries,
      chip: deltaChip(f.wentOut, prev.spent - prev.saved, prev.month, true),
    }),
    kpiCard({
      label: "Saved", mark: "piggy", hueA: "#34D399", hueB: "#10B981", value: f.savedAmt,
      series: [...hist.map((h) => h.saved), f.savedAmt],
      chip: deltaChip(f.savedAmt, prev.saved, prev.month, false),
    }),
    kpiCard({
      label: "Bills due", mark: "receipt", hueA: "#FFC24B", hueB: "#F59E0B", value: f.unpaid,
      series: [...hist.map((h) => h.billsDue), f.unpaid],
      chip: deltaChip(f.unpaid, prev.billsDue, prev.month, true),
    }),
  ].join("");

  // Next bills, in the order they fall due.
  const unpaidBills = state.bills.filter((b) => !b.paid).sort((a, b) => a.dueDay - b.dueDay);
  const billRows = unpaidBills.slice(0, 4).map((b) => {
    const stateText = b.dueDay < TODAY ? "Overdue" : b.dueDay === TODAY ? "Due today" : `In ${b.dueDay - TODAY} days`;
    const stateClass = b.dueDay < TODAY ? "overdue" : b.dueDay === TODAY ? "today" : "soon";
    return `<div class="bill-row">
      ${billTile(b.name, 36)}
      <span class="bill-date">${b.dueDay} <small>Nov</small></span>
      <span class="bill-main"><p class="bill-name-txt">${esc(b.name)}</p><span class="bill-state ${stateClass}">${stateText}</span></span>
      <span class="bill-amt">${money(b.amount)}</span>
    </div>`;
  }).join("");

  const nearestGoal = [...state.goals].sort((a, b) => (b.saved / b.target) - (a.saved / a.target))[0];
  const nearestPct = nearestGoal ? (nearestGoal.saved / nearestGoal.target) * 100 : 0;
  const nearestMark = nearestGoal ? goalMark(nearestGoal.name) : null;
  const otherGoals = state.goals.filter((g) => g !== nearestGoal).map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    const mark = goalMark(g.name);
    return `<div>
      <div class="mini-goal-head"><span class="name">${goalTile(g.name, 28)}${esc(g.name)}</span><span class="fig">${money(g.saved)} of ${money(g.target)} · ${pct}%</span></div>
      ${progressRule(pct, { hueA: mark.a, hueB: mark.b })}
    </div>`;
  }).join("");

  // Debt-free cell: what the extra payment buys, both paces side by side.
  const d = state.debt;
  const boosted = payoff(d.balance, d.apr, d.payment + d.extra);
  const basePayoff = payoff(d.balance, d.apr, d.payment);
  const debtCell = isFinite(boosted.months) && isFinite(basePayoff.months)
    ? `<p class="cell-label">Debt-free by</p>
       <div class="debt-compare">
         <div>
           <p class="cell-metric">${debtFreeDate(boosted.months)}</p>
           <p class="insight">Paying <span class="fig">${money(d.payment + d.extra)}</span> a month clears the <span class="fig">${money(d.balance)}</span> in ${boosted.months} months. Interest along the way: <span class="fig">${money(boosted.interest)}</span>.</p>
         </div>
         <div>
           <p class="cell-metric muted-metric">${debtFreeDate(basePayoff.months)}</p>
           <p class="insight">At <span class="fig">${money(d.payment)}</span> a month it takes ${basePayoff.months} months. Interest: <span class="fig">${money(basePayoff.interest)}</span>. The extra payment buys freedom <span class="fig">${basePayoff.months - boosted.months} months</span> sooner.</p>
         </div>
       </div>
       <p class="see-all"><a href="#/debt">Debt payoff</a></p>`
    : `<p class="cell-label">Debt-free by</p>
       <p class="cell-metric">Not yet</p>
       <p class="insight">The current payment does not cover the interest on <span class="fig">${money(d.balance)}</span>. The debt page shows what it would take.</p>
       <p class="see-all"><a href="#/debt">Debt payoff</a></p>`;

  // November in numbers: the same figures every other cell uses.
  const paidCount = state.bills.filter((b) => b.paid).length;
  const statsCell = `<p class="cell-label">November in numbers</p>
    <table class="statement">
      <tr><td>Income</td><td class="num">${money(state.income)}</td></tr>
      <tr><td>Went out</td><td class="num">${money(f.wentOut)}</td></tr>
      <tr><td>Saved</td><td class="num">${money(f.savedAmt)}</td></tr>
      <tr><td>Savings rate</td><td class="num">${Math.round(savingsRate() * 100)}%</td></tr>
      <tr><td>Entries written</td><td class="num">${state.expenses.length}</td></tr>
      <tr><td>Bills paid</td><td class="num">${paidCount} of ${state.bills.length}</td></tr>
    </table>
    <p class="insight">Every figure here comes from the same entries. Change one entry and the whole month re-adds itself.</p>`;

  const latest = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
    .map((e) => {
      const cat = categoryById(e.category);
      return `<tr><td class="date">${fmtDate(e.date)}</td><td>${esc(e.name)}</td><td><span class="cat-pill">${iconTile(cat, 24)}${cat.label}</span></td><td class="num">${money(e.amount)}</td></tr>`;
    }).join("");

  // What needs attention, in order of urgency.
  const notes = [];
  const overdue = state.bills.filter((b) => !b.paid && b.dueDay < TODAY).sort((a, b) => a.dueDay - b.dueDay);
  const dueSoon = state.bills.filter((b) => !b.paid && b.dueDay >= TODAY && b.dueDay - TODAY <= 3).sort((a, b) => a.dueDay - b.dueDay);
  if (overdue.length) {
    const sum = overdue.reduce((s, b) => s + Number(b.amount || 0), 0);
    const names = overdue.map((b) => esc(b.name)).join("; ");
    notes.push(`<div class="note-item"><p><span class="note-amt">${money(sum)}</span> of bills are overdue. ${names}. <a href="#/bills">Bills page</a></p></div>`);
  }
  if (dueSoon.length) {
    const sum = dueSoon.reduce((s, b) => s + Number(b.amount || 0), 0);
    const names = dueSoon.map((b) => `${esc(b.name)} (day ${b.dueDay})`).join("; ");
    notes.push(`<div class="note-item"><p><span class="note-amt">${money(sum)}</span> falls due within three days. ${names}. <a href="#/bills">Bills page</a></p></div>`);
  }
  const buckets = spentByBucket();
  const targets = { needs: 50, wants: 30, savings: 20 };
  const bucketNames = { needs: "Needs", wants: "Wants", savings: "Savings & debt" };
  const overBuckets = Object.keys(targets).filter((k) => buckets[k] > (state.income * targets[k]) / 100);
  if (overBuckets.length) {
    for (const k of overBuckets) {
      const overBy = buckets[k] - (state.income * targets[k]) / 100;
      notes.push(`<div class="note-item"><p><strong>${bucketNames[k]}</strong> are ${money(overBy)} past the ${targets[k]}% line. <a href="#/plan">Budget plan</a></p></div>`);
    }
  } else {
    notes.push(`<div class="note-item"><p>All three buckets sit inside the 50/30/20 plan this month. <a href="#/plan">Budget plan</a></p></div>`);
  }
  if (nearestGoal) {
    const pct = Math.round((nearestGoal.saved / nearestGoal.target) * 100);
    notes.push(`<div class="note-item"><p><strong>${esc(nearestGoal.name)}</strong> is ${pct}% saved. ${money(Math.max(0, nearestGoal.target - nearestGoal.saved))} to go. <a href="#/goals">Savings page</a></p></div>`);
  }
  notes.push(`<div class="note-item"><p>Savings rate is <span class="note-amt">${saved100}%</span> of income. The plan asks for 20%.</p></div>`);

  const months = [...state.history, { month: "Nov", income: state.income, spent: Math.round(f.spent) }];
  const surplusMonths = months.filter((m) => m.income - m.spent >= 0).length;
  const bestMonth = [...state.history].sort((a, b) => (b.income - b.spent) - (a.income - a.spent))[0];
  const topCat = f.byCat[0];
  const secondCat = f.byCat[1];
  const topShare = f.spent ? Math.round((topCat.amount / f.spent) * 100) : 0;

  return `
  <div class="bento">
    <section class="cell cell-hero span-7" aria-label="Safe to spend">
      <div class="hero-top">
        <p class="cell-label">Safe to spend · rest of November</p>
        ${streakChip}
      </div>
      <p class="hero-figure${f.balance < 0 ? " negative" : ""}" data-count="${f.balance}" data-format="money">${money(f.balance)}</p>
      <p class="hero-sub"><span class="fig">${money(safePerDay)}</span> a day for the ${f.daysLeft} day${f.daysLeft === 1 ? "" : "s"} left. Left from <span class="fig">${money(state.income)}</span> in. Bills due are already counted.</p>
      <div class="pace-wrap"></div>
      <p class="insight">${paceInsight}</p>
    </section>

    <section class="cell span-5" aria-label="November in one bar">
      <p class="cell-label">November in one bar</p>
      ${verdictBar(segments)}
      <p class="verdict-detail" id="verdict-detail">${verdictDetails[verdictPick]}</p>
      <p class="per100">${per100}</p>
      <div class="onebar-stats">
        <span>Income <strong>${money(state.income)}</strong></span>
        <span>Spent <strong>${money(f.spent)}</strong></span>
        <span>Bills due <strong>${money(f.unpaid)}</strong></span>
      </div>
    </section>

    ${kpis}

    <section class="cell span-7" aria-label="Where it went">
      <p class="cell-label">Where it went · against budget</p>
      ${categoryBars(f.byCat, PACE_PCT)}
      <p class="insight">${topCat.category.label} took <span class="fig">${money(topCat.amount)}</span>. That is ${topShare}% of all spending. ${secondCat.category.label} are second at <span class="fig">${money(secondCat.amount)}</span>. The savings transfer is the only other line over $200.</p>
    </section>

    <section class="cell span-5" aria-label="Next bills">
      <p class="cell-label">Next bills</p>
      ${billRows || `<p class="empty-note">Every bill is paid. Nothing is waiting to leave the house.</p>`}
      <div class="total-line"><span>Still to pay</span><span class="total-fig">${money(f.unpaid)}</span></div>
      <p class="see-all"><a href="#/bills">All bills</a></p>
    </section>

    <section class="cell span-7" aria-label="Latest entries">
      <p class="cell-label">Latest entries</p>
      <div class="table-scroll"><table class="ledger">
        <thead><tr><th>Date</th><th>Entry</th><th>Category</th><th class="num">Amount</th></tr></thead>
        <tbody>${latest}</tbody>
      </table></div>
      <div class="total-line"><span>Spent in November</span><span class="total-fig">${money(f.spent)}</span></div>
      <p class="see-all"><a href="#/expenses">All entries</a></p>
    </section>

    <section class="cell span-5" aria-label="Closest goal">
      <p class="cell-label">Closest goal</p>
      ${nearestGoal ? `<div class="goal-flex">
        ${goalRing(nearestPct, nearestMark.a, nearestMark.b, `${nearestGoal.name.replace(/[|"]/g, "")}|${money(nearestGoal.saved)} of ${money(nearestGoal.target)}|${money(Math.max(0, nearestGoal.target - nearestGoal.saved))} to go · ${Math.round(nearestPct)}% saved`)}
        <div>
          <p class="cell-title">${esc(nearestGoal.name)}</p>
          <p class="cell-metric">${money(nearestGoal.saved)} <small>of ${money(nearestGoal.target)}</small></p>
          <p class="insight">${money(Math.max(0, nearestGoal.target - nearestGoal.saved))} to go. The nearest of the three pots to done.</p>
        </div>
      </div>
      <div class="mini-goals">${otherGoals}</div>` : `<p class="empty-note">No savings goals yet. Open the first one on the Savings page.</p>`}
      <p class="see-all"><a href="#/goals">Savings page</a></p>
    </section>

    <section class="cell span-7" aria-label="Income against spending by month">
      <p class="cell-label">Did we live within our means?</p>
      <div class="month-wrap"></div>
      <p class="insight">${surplusMonths} of the last ${months.length} months finished with money left over. ${bestMonth.month} left the most before November, <span class="fig">+$${(bestMonth.income - bestMonth.spent).toLocaleString("en-US")}</span>. November so far leaves <span class="fig">+${money(f.stillYours)}</span> with ${f.daysLeft} days still to run.</p>
    </section>

    <section class="cell span-5" aria-label="Needs attention">
      <p class="cell-label">Needs attention</p>
      ${notes.join("")}
    </section>

    <section class="cell span-7" aria-label="Debt-free date">
      ${debtCell}
    </section>

    <section class="cell span-5" aria-label="November in numbers">
      ${statsCell}
    </section>
  </div>`;
}

export function bindDashboard() {
  const detail = document.getElementById("verdict-detail");
  document.querySelectorAll("[data-vseg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      verdictPick = btn.dataset.vseg;
      document.querySelectorAll("[data-vseg]").forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.vseg === verdictPick ? "true" : "false"));
      if (detail && verdictDetails[verdictPick]) detail.innerHTML = verdictDetails[verdictPick];
    });
  });
  fitCharts();
}

/* ---------------- Charts that fit their container ---------------- */

// The pace graph, month chart and Sankey are drawn at the pixel width
// of their container, so their labels stay the same size on a phone as
// on a desktop. Called after every render and on window resize.
// Crosshair wiring for the pace graph: the pointer picks the nearest
// day, arrow keys walk it day by day. The tooltip reads the day back:
// spent so far, even pace, and the gap between them.
function wirePace(wrap) {
  const svg = wrap.querySelector(".pace-graph");
  if (!svg || !svg.dataset.pace) return;
  const d = JSON.parse(svg.dataset.pace);
  const cross = svg.querySelector(".pace-cross");
  const line = svg.querySelector(".pace-cross-line");
  const dotA = svg.querySelector(".pace-cross-actual");
  const dotI = svg.querySelector(".pace-cross-ideal");
  const x = (day) => d.padL + (day / d.dim) * d.plotW;
  const y = (val) => d.padT + d.plotH - (val / d.maxY) * d.plotH;
  let curDay = d.today;
  const show = (day, cx, cy) => {
    day = Math.max(1, Math.min(d.today, Math.round(day)));
    curDay = day;
    const pt = d.pts[day - 1];
    const spent = pt ? pt[1] : 0;
    const ideal = d.income * (day / d.dim);
    const gap = ideal - spent;
    const px = x(day).toFixed(1);
    line.setAttribute("x1", px);
    line.setAttribute("x2", px);
    dotA.setAttribute("cx", px);
    dotA.setAttribute("cy", y(spent).toFixed(1));
    dotI.setAttribute("cx", px);
    dotI.setAttribute("cy", y(ideal).toFixed(1));
    cross.classList.add("on");
    const verdict = gap >= 0
      ? `<span class="tip-good">Under pace by ${money(gap)}</span>`
      : `<span class="tip-bad">Ahead of pace by ${money(-gap)}</span>`;
    showTip(
      `<div class="tip-title">Nov ${day} · day ${day} of ${d.dim}</div>` +
      `<div class="tip-row">Spent so far <strong>${money(spent)}</strong></div>` +
      `<div class="tip-row">Even pace <strong>${money(ideal)}</strong></div>` +
      `<div class="tip-row">${verdict}</div>`,
      cx, cy
    );
  };
  const hide = () => { cross.classList.remove("on"); hideTip(); };
  svg.addEventListener("pointermove", (event) => {
    const r = svg.getBoundingClientRect();
    const sx = (event.clientX - r.left) * (d.w / r.width);
    show(((sx - d.padL) / d.plotW) * d.dim, event.clientX, event.clientY);
  });
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("focus", () => {
    const r = svg.getBoundingClientRect();
    show(curDay, r.left + (x(curDay) / d.w) * r.width, r.top + 30);
  });
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const r = svg.getBoundingClientRect();
    const next = Math.max(1, Math.min(d.today, curDay + (event.key === "ArrowRight" ? 1 : -1)));
    show(next, r.left + (x(next) / d.w) * r.width, r.top + 30);
  });
}

export function fitCharts() {
  const pace = document.querySelector(".pace-wrap");
  if (pace) {
    pace.innerHTML = paceGraph(state.expenses, state.income, TODAY, DAYS_IN_MONTH, Math.max(280, Math.floor(pace.clientWidth)));
    wirePace(pace);
  }
  const month = document.querySelector(".month-wrap");
  if (month) {
    const f = monthFigures();
    const months = [...state.history, { month: "Nov", income: state.income, spent: Math.round(f.spent) }];
    month.innerHTML = monthChart(months, Math.max(280, Math.floor(month.clientWidth)));
  }
  const sank = document.querySelector(".sankey-wrap");
  if (sank) {
    sank.innerHTML = sankey(state.income, sankeyFlows(), Math.max(300, Math.floor(sank.clientWidth)));
  }
}

function sankeyFlows() {
  const buckets = spentByBucket();
  const byCat = spentByCategory();
  const stillYours = Math.max(0, state.income - totalSpent());
  const unpaid = unpaidBillsTotal();
  const safe = Math.max(0, stillYours - unpaid);
  const defs = [
    { id: "needs", label: "Needs", hueA: "#818CF8", hueB: "#6366F1" },
    { id: "wants", label: "Wants", hueA: "#F472B6", hueB: "#EC4899" },
    { id: "savings", label: "Savings", hueA: "#34D399", hueB: "#10B981" },
  ];
  const flows = defs.map((d) => ({
    ...d,
    amount: buckets[d.id],
    children: byCat
      .filter((s) => s.category.bucket === d.id)
      .map((s) => ({ label: s.category.label, amount: s.amount, hueA: s.category.hueA, hueB: s.category.hueB })),
  }));
  // What is left flows to its two claims: bills still due in the
  // spent coral, then the safe remainder in the Still yours amber.
  // When bills eat everything left, Still yours stays a single
  // endpoint. No child is ever negative.
  const yoursChildren = [];
  if (safe > 0) {
    if (unpaid > 0) yoursChildren.push({ label: "Bills still due", amount: unpaid, hueA: "#FF7A59", hueB: "#E85D3F" });
    yoursChildren.push({ label: "Safe to spend", amount: safe, hueA: "#FFC24B", hueB: "#F59E0B" });
  }
  flows.push({ id: "yours", label: "Still yours", amount: stillYours, hueA: "#FFC24B", hueB: "#F59E0B", children: yoursChildren });
  return flows;
}

/* ---------------- Budget plan (50/30/20) ---------------- */

export function planView() {
  const buckets = spentByBucket();
  const targets = { needs: 50, wants: 30, savings: 20 };
  const labels = { needs: "Needs", wants: "Wants", savings: "Savings & debt" };
  const bucketHues = {
    needs: ["#818CF8", "#6366F1"],
    wants: ["#F472B6", "#EC4899"],
    savings: ["#34D399", "#10B981"],
  };
  const rows = Object.keys(targets).map((key) => {
    const actual = buckets[key];
    const targetAmt = (state.income * targets[key]) / 100;
    const share = state.income ? (actual / state.income) * 100 : 0;
    const over = actual > targetAmt;
    const [ha, hb] = bucketHues[key];
    return `
      <div class="bucket">
        <div class="bucket-head"><span class="bucket-name">${labels[key]}</span><span class="bucket-fig">${money(actual)} of ${money(targetAmt)}</span></div>
        ${progressRule(share, { over, tickAt: targets[key], hueA: ha, hueB: hb })}
        <p class="bucket-verdict${over ? " over" : ""}">${over
          ? `${money(actual - targetAmt)} past the ${targets[key]}% line. This bucket is over its share.`
          : `${Math.round(share)}% of income, inside the ${targets[key]}% line with ${money(targetAmt - actual)} to spare.`}</p>
      </div>`;
  }).join("");
  const catRows = spentByCategory().map((s) => {
    const share = state.income ? Math.round((s.amount / state.income) * 100) : 0;
    return `<tr><td><span class="cat-pill">${iconTile(s.category, 28)}${s.category.label}</span></td><td>${labels[s.category.bucket]}</td><td class="num">${money(s.amount)}</td><td class="num">${share}%</td></tr>`;
  }).join("");
  const housingAmt = (spentByCategory().find((s) => s.category.id === "housing") || { amount: 0 }).amount;
  const pctOf = (amt) => (state.income ? Math.round((amt / state.income) * 100) : 0);
  const needsPct = pctOf(buckets.needs);
  const sankeyInsight = `Housing takes <span class="fig">${pctOf(housingAmt)}%</span> of income, Needs <span class="fig">${needsPct}%</span> ${needsPct <= 50 ? "inside" : "past"} the 50% line, Wants <span class="fig">${pctOf(buckets.wants)}%</span>.`;
  return `
    ${head("The 50/30/20 plan", "Half of take-home pay for needs. A third for wants. A fifth for savings and debt. The white tick marks where the plan says spending should stop.")}
    <section class="cell sankey-cell" aria-label="Where the money flows">
      <p class="cell-label">Where the money flows</p>
      <div class="sankey-wrap"></div>
      <p class="insight">${sankeyInsight}</p>
    </section>
    <div class="spread spread-even">
      <section>
        <h2>Take-home pay</h2>
        <p class="block-sub">Every page works from this figure.</p>
        <label for="income-input">Monthly income after tax ($)</label>
        ${numField(`id="income-input" type="number" min="0" step="10" value="${state.income}"`)}
        <label for="income-range">Or slide to try another income</label>
        <input id="income-range" type="range" min="1500" max="10000" step="50" value="${state.income}">
        <table class="statement" style="margin-top:18px">
          <caption>What the plan allows each month</caption>
          <tr><td>Needs, 50%</td><td class="num" id="t-needs"></td></tr>
          <tr><td>Wants, 30%</td><td class="num" id="t-wants"></td></tr>
          <tr><td>Savings &amp; debt, 20%</td><td class="num" id="t-savings"></td></tr>
        </table>
        <p class="muted" style="margin-top:12px">The figure is kept in this browser. The whole budget re-adds itself around it.</p>
      </section>
      <section>
        <h2>November against the plan</h2>
        <p class="block-sub">Each bar fills to what was spent. The tick is the plan limit.</p>
        ${rows}
        <p class="muted" style="margin-top:14px">Housing is the heavy line in most households. When needs pass half, trim wants first. Protect the savings fifth. It makes next month easier.</p>
      </section>
      <section>
        <h2>Every category, by bucket</h2>
        <p class="block-sub">The same figures the Sankey draws, as a table.</p>
        <div class="table-scroll"><table class="ledger">
          <thead><tr><th>Category</th><th>Bucket</th><th class="num">Spent</th><th class="num">Share</th></tr></thead>
          <tbody>${catRows}</tbody>
        </table></div>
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
  fitCharts();
  enhanceControls();
}

/* ---------------- Entries (expenses) ---------------- */

let expenseFilter = "all";
let editingId = null;

export function expensesView() {
  const catOptions = CATEGORIES.map((c) => ({ value: c.id, label: c.label, category: c }));
  const list = state.expenses
    .filter((e) => expenseFilter === "all" || e.category === expenseFilter)
    .sort((a, b) => b.date.localeCompare(a.date));
  const rows = list.map((e) => {
    if (e.id === editingId) {
      return `<tr>
        <td><input id="edit-name" value="${esc(e.name)}" aria-label="Entry name"></td>
        <td>${dateField("edit-date", e.date, "Entry date")}</td>
        <td>${selectField("edit-cat", catOptions, e.category, "Entry category")}</td>
        <td class="num">${numField(`id="edit-amount" type="number" min="0" step="0.01" value="${e.amount}" aria-label="Entry amount"`)}</td>
        <td class="row-actions"><button class="small" data-save="${e.id}">Save</button><button class="quiet small" data-cancel="1">Cancel</button></td>
      </tr>`;
    }
    const cat = categoryById(e.category);
    return `<tr>
      <td>${esc(e.name)}</td><td class="date">${fmtDate(e.date)}</td>
      <td><span class="cat-pill">${iconTile(cat, 24)}${cat.label}</span></td>
      <td class="num">${money(e.amount)}</td>
      <td class="row-actions"><button class="quiet small" data-edit="${e.id}">Edit</button><button class="danger small" data-del="${e.id}">Delete</button></td>
    </tr>`;
  }).join("");
  const totals = spentByCategory().map((s) =>
    `<tr><td><span class="cat-pill">${iconTile(s.category, 28)}${s.category.label}</span></td><td class="num">${money(s.amount)}</td></tr>`).join("");
  return `
    ${head("Expense entries", "Every dollar out, written down as it happens. Add a line or fix a mistake. The month re-adds itself.")}
    <div class="spread spread-wide-right">
      <section>
        <h2>Write a new entry</h2>
        <label for="new-name">What was it?</label>
        <input id="new-name" placeholder="e.g. Weekly groceries">
        <div class="form-row">
          <div class="field"><label for="new-amount">Amount ($)</label>${numField(`id="new-amount" type="number" min="0" step="0.01" placeholder="0.00"`)}</div>
          <div class="field"><label for="new-date">Date</label>${dateField("new-date", "2026-11-28", "Entry date")}</div>
        </div>
        <label for="new-cat">Category</label>
        ${selectField("new-cat", catOptions, catOptions[0].value, "Entry category")}
        <button id="add-expense">Add entry</button>
        <h3 style="margin-top:26px">Totals by category</h3>
        <div class="table-scroll"><table class="ledger"><tbody>${totals}</tbody></table></div>
        <div class="total-line"><span>All spending</span><span class="total-fig">${money(totalSpent())}</span></div>
      </section>
      <section>
        <h2>November entries</h2>
        <label for="filter">Show category</label>
        ${selectField("filter", [{ value: "all", label: "All categories" }, ...catOptions], expenseFilter, "Show category")}
        <div class="table-scroll"><table class="ledger" style="margin-top:12px">
          <thead><tr><th>Entry</th><th>Date</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead>
          <tbody>${rows || `<tr><td colspan="5"><span class="empty-note">No entries under this heading yet. Write the first one on the left.</span></td></tr>`}</tbody>
        </table></div>
      </section>
    </div>`;
}

export function bindExpenses(rerender) {
  document.getElementById("add-expense").addEventListener("click", () => {
    const nameEl = document.getElementById("new-name");
    const amountEl = document.getElementById("new-amount");
    const name = nameEl.value.trim();
    const amount = Number(amountEl.value);
    if (!name) { fieldError(nameEl, "Write what it was first."); return; }
    if (!(amount > 0)) { fieldError(amountEl, "Enter an amount above zero."); return; }
    state.expenses.push({
      id: nextId("e"), name, amount,
      category: document.getElementById("new-cat").value,
      date: document.getElementById("new-date").value || "2026-11-28",
    });
    save(); rerender();
    toast("Entry added. The month re-adds itself.");
  });
  document.getElementById("filter").addEventListener("change", (ev) => {
    expenseFilter = ev.target.value; rerender();
  });
  document.querySelectorAll("[data-del]").forEach((btn) => btn.addEventListener("click", async () => {
    const idx = state.expenses.findIndex((e) => e.id === btn.dataset.del);
    if (idx < 0) return;
    const entry = state.expenses[idx];
    const ok = await confirmDialog({
      title: "Delete this entry?",
      body: `<p><strong>${esc(entry.name)}</strong> · ${money(entry.amount)} · ${fmtDate(entry.date)}.</p><p>It leaves the month at once. You can undo right after.</p>`,
    });
    if (!ok) return;
    state.expenses.splice(idx, 1);
    save(); rerender();
    toast("Entry deleted.", {
      actionLabel: "Undo",
      onAction: () => { state.expenses.splice(idx, 0, entry); save(); rerender(); toast("Entry restored."); },
    });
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
    toast("Entry saved.");
  }));
  enhanceControls();
}

/* ---------------- Bills ---------------- */

export function billsView() {
  const rows = [...state.bills].sort((a, b) => a.dueDay - b.dueDay).map((b) => `
    <tr class="${b.paid ? "paid" : ""}">
      <td><span class="bill-cell">${billTile(b.name, 32)}<span class="bill-name">${esc(b.name)}</span></span>${b.paid ? `<span class="stamp">Paid</span>` : dueNote(b)}</td>
      <td class="due">Day ${b.dueDay}</td>
      <td class="num">${money(b.amount)}</td>
      <td class="row-actions">
        <button class="quiet small" data-toggle="${b.id}">${b.paid ? "Mark unpaid" : "Mark paid"}</button>
        <button class="danger small" data-delbill="${b.id}">Delete</button>
      </td>
    </tr>`).join("");
  const fixedShare = state.income ? Math.round((billsTotal() / state.income) * 100) : 0;
  return `
    ${head("Bills & subscriptions", "Every regular payment in one list, in due order. Paid bills are struck through and stamped.")}
    <div class="spread spread-even">
      <section>
        <h2>The month's bills</h2>
        <div class="table-scroll"><table class="ledger">
          <thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <div class="total-line"><span>Still to pay</span><span class="total-fig">${money(unpaidBillsTotal())}</span></div>
        <p class="muted" style="margin-top:10px">All bills together come to ${money(billsTotal())} a month. That is ${fixedShare}% of income, before a single grocery is bought.</p>
      </section>
      <section>
        <h2>Add a bill</h2>
        <label for="bill-name">Name</label>
        <input id="bill-name" placeholder="e.g. Car insurance">
        <div class="form-row">
          <div class="field"><label for="bill-amount">Amount ($)</label>${numField(`id="bill-amount" type="number" min="0" step="0.01"`)}</div>
          <div class="field"><label for="bill-day">Due day of month</label>${numField(`id="bill-day" type="number" min="1" max="31" value="15"`)}</div>
        </div>
        <button id="add-bill">Add bill</button>
        <h3 style="margin-top:26px">A note on subscriptions</h3>
        <p class="muted">Streaming, the gym, apps. Small lines are easy to forget. If one went unused this month, cancel it. Move the money to savings instead. The dashboard shows the difference within a month.</p>
      </section>
    </div>`;
}

export function bindBills(rerender) {
  document.getElementById("add-bill").addEventListener("click", () => {
    const nameEl = document.getElementById("bill-name");
    const amountEl = document.getElementById("bill-amount");
    const name = nameEl.value.trim();
    const amount = Number(amountEl.value);
    const dueDay = Math.min(31, Math.max(1, Number(document.getElementById("bill-day").value) || 1));
    if (!name) { fieldError(nameEl, "Give the bill a name first."); return; }
    if (!(amount > 0)) { fieldError(amountEl, "Enter an amount above zero."); return; }
    state.bills.push({ id: nextId("b"), name, amount, dueDay, paid: false });
    save(); rerender();
    toast("Bill added to the month.");
  });
  document.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", () => {
    const bill = state.bills.find((b) => b.id === btn.dataset.toggle);
    if (bill) bill.paid = !bill.paid;
    save(); rerender();
  }));
  document.querySelectorAll("[data-delbill]").forEach((btn) => btn.addEventListener("click", async () => {
    const idx = state.bills.findIndex((b) => b.id === btn.dataset.delbill);
    if (idx < 0) return;
    const bill = state.bills[idx];
    const ok = await confirmDialog({
      title: "Delete this bill?",
      body: `<p><strong>${esc(bill.name)}</strong> · ${money(bill.amount)} · due day ${bill.dueDay}.</p><p>It leaves the list at once. You can undo right after.</p>`,
    });
    if (!ok) return;
    state.bills.splice(idx, 1);
    save(); rerender();
    toast("Bill deleted.", {
      actionLabel: "Undo",
      onAction: () => { state.bills.splice(idx, 0, bill); save(); rerender(); toast("Bill restored."); },
    });
  }));
  enhanceControls();
}

/* ---------------- Savings goals ---------------- */

export function goalsView() {
  const accounts = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    const left = Math.max(0, g.target - g.saved);
    const mark = goalMark(g.name);
    return `
      <div class="account">
        <div class="account-head"><span class="account-name">${goalTile(g.name, 36)}${esc(g.name)}</span><span class="account-fig">${money(g.saved)} of ${money(g.target)}</span></div>
        ${progressRule(pct, { hueA: mark.a, hueB: mark.b })}
        <p class="progress-note">${left > 0 ? `${pct}% saved. ${money(left)} still to find.` : "Fully saved. This account has reached its figure."}</p>
        <div class="account-form">
          <div class="field"><label for="add-${g.id}">Add to this account ($)</label>${numField(`id="add-${g.id}" type="number" min="0" step="5" placeholder="0" data-goal-input="${g.id}"`)}</div>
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
    ${head("Savings goals", "Named pots, filled a little at a time. A named goal behaves better than a vague intention.")}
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
        ${numField(`id="goal-target" type="number" min="0" step="10" placeholder="1000"`)}
        <button id="add-goal">Open account</button>
        <h3 style="margin-top:26px">How long will it take?</h3>
        <p class="muted">Putting aside ${money(monthly)} a month finishes every open goal in about ${monthsLeft} month${monthsLeft === 1 ? "" : "s"}. Small regular amounts beat occasional large ones. They survive busy months.</p>
      </section>
    </div>`;
}

export function bindGoals(rerender) {
  document.getElementById("add-goal").addEventListener("click", () => {
    const nameEl = document.getElementById("goal-name");
    const targetEl = document.getElementById("goal-target");
    const name = nameEl.value.trim();
    const target = Number(targetEl.value);
    if (!name) { fieldError(nameEl, "Name the goal first."); return; }
    if (!(target > 0)) { fieldError(targetEl, "Enter a target above zero."); return; }
    state.goals.push({ id: nextId("g"), name, target, saved: 0 });
    save(); rerender();
    toast("Account opened. The pot starts empty.");
  });
  document.querySelectorAll("[data-goal-add]").forEach((btn) => btn.addEventListener("click", () => {
    const goal = state.goals.find((g) => g.id === btn.dataset.goalAdd);
    const input = document.querySelector(`[data-goal-input="${btn.dataset.goalAdd}"]`);
    const amount = Number(input.value);
    if (!goal) return;
    if (!(amount > 0)) { fieldError(input, "Enter an amount above zero."); return; }
    goal.saved = Math.min(goal.target, goal.saved + amount);
    save(); rerender();
    toast(`${money(amount)} added to ${esc(goal.name)}.`);
  }));
  document.querySelectorAll("[data-goal-del]").forEach((btn) => btn.addEventListener("click", async () => {
    const idx = state.goals.findIndex((g) => g.id === btn.dataset.goalDel);
    if (idx < 0) return;
    const goal = state.goals[idx];
    const ok = await confirmDialog({
      title: "Delete this account?",
      body: `<p><strong>${esc(goal.name)}</strong> · ${money(goal.saved)} saved of ${money(goal.target)}.</p><p>The account and its saved figure go at once. You can undo right after.</p>`,
    });
    if (!ok) return;
    state.goals.splice(idx, 1);
    save(); rerender();
    toast("Account deleted.", {
      actionLabel: "Undo",
      onAction: () => { state.goals.splice(idx, 0, goal); save(); rerender(); toast("Account restored."); },
    });
  }));
  enhanceControls();
}

/* ---------------- Debt payoff ---------------- */

export function debtView() {
  const d = state.debt;
  const base = payoff(d.balance, d.apr, d.payment);
  const boosted = payoff(d.balance, d.apr, d.payment + d.extra);
  const savedMonths = base.months - boosted.months;
  const savedInterest = base.interest - boosted.interest;
  const neverPays = !isFinite(base.months);
  const result = neverPays
    ? `<p class="debt-result">At ${money(d.payment)} a month the payment does not cover the interest. The balance never falls. The payment must first beat <span class="figure">${money((d.balance * d.apr) / 100 / 12)}</span> a month. That is the interest alone.</p>`
    : `<p class="debt-result">Paying <strong>${money(d.payment)}</strong> a month clears the debt in <span class="figure">${base.months} months</span> (${debtFreeDate(base.months)}). Interest along the way: ${money(base.interest)}.</p>
       <p class="debt-result">Adding <strong>${money(d.extra)}</strong> more each month clears it in <span class="figure">${boosted.months} months</span> (${debtFreeDate(boosted.months)}). Interest: ${money(boosted.interest)}.</p>
       <p class="debt-saved">The extra payment buys freedom <span class="figure">${savedMonths} months</span> sooner. It keeps <span class="figure">${money(savedInterest)}</span> out of the bank's hands.</p>`;
  return `
    ${head("Debt payoff", "What an extra payment is worth. Fewer months in debt. Less money handed to the bank as interest.")}
    <div class="spread spread-even">
      <section>
        <h2>The debt as it stands</h2>
        <label for="debt-balance">Balance owed ($)</label>
        ${numField(`id="debt-balance" type="number" min="0" step="50" value="${d.balance}"`)}
        <label for="debt-apr">Interest rate (APR %)</label>
        ${numField(`id="debt-apr" type="number" min="0" step="0.1" value="${d.apr}"`)}
        <label for="debt-payment">Monthly payment ($)</label>
        ${numField(`id="debt-payment" type="number" min="0" step="5" value="${d.payment}"`)}
        <label for="debt-extra">Extra payment each month ($)</label>
        ${numField(`id="debt-extra" type="number" min="0" step="5" value="${d.extra}"`)}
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
  enhanceControls();
}
