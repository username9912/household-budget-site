// Router: reads the hash route, renders the matching section into #app,
// marks the active nav link, sets the page title, and binds controls.

import {
  dashboardView, bindDashboard, planView, bindPlan, expensesView, bindExpenses,
  billsView, bindBills, goalsView, bindGoals, debtView, bindDebt,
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

function render() {
  const name = currentRoute();
  const route = routes[name];
  document.getElementById("app").innerHTML = route.view();
  document.title = `${route.title} — HearthLedger`;
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === name);
  });
  if (route.bind) route.bind(render);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", render);
render();
