// Router: reads the hash route, renders the matching section into #app,
// marks the active nav link, sets the page title, binds controls, and
// animates the headline numbers counting up. On window resize the
// width-fitted charts are redrawn at their new container width.

import {
  dashboardView, bindDashboard, planView, bindPlan, expensesView, bindExpenses,
  billsView, bindBills, goalsView, bindGoals, debtView, bindDebt, fitCharts,
} from "./views.js";

const routes = {
  dashboard: { view: dashboardView, bind: bindDashboard, title: "The month so far" },
  plan: { view: planView, bind: bindPlan, title: "Budget plan" },
  expenses: { view: expensesView, bind: bindExpenses, title: "Expense entries" },
  bills: { view: billsView, bind: bindBills, title: "Bills & subscriptions" },
  goals: { view: goalsView, bind: bindGoals, title: "Savings goals" },
  debt: { view: debtView, bind: bindDebt, title: "Debt payoff" },
};

function currentRoute() {
  const name = location.hash.replace(/^#\//, "").split("/")[0];
  return routes[name] ? name : "dashboard";
}

function formatCount(value, format) {
  if (format === "money0") {
    return "$" + Math.round(value).toLocaleString("en-US");
  }
  return "$" + value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Count every [data-count] figure up from zero over 900ms, ease-out.
// The final text is always the exact formatted value, and readers who
// prefer reduced motion get the final value at once.
function countUp() {
  const els = document.querySelectorAll("[data-count]");
  if (!els.length) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const el of els) {
    const target = Number(el.dataset.count) || 0;
    const format = el.dataset.format || "money";
    if (reduced) {
      el.textContent = formatCount(target, format);
      continue;
    }
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatCount(target * eased, format);
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = formatCount(target, format);
    };
    requestAnimationFrame(step);
  }
}

function render() {
  const name = currentRoute();
  const route = routes[name];
  document.getElementById("app").innerHTML = route.view();
  document.title = `${route.title} · HearthLedger`;
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === name);
  });
  if (route.bind) route.bind(render);
  countUp();
  window.scrollTo(0, 0);
}

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(fitCharts, 150);
});

window.addEventListener("hashchange", render);
render();
