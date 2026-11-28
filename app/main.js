// Router: reads the hash route, renders the matching section into #app,
// marks the active nav link, and binds that section's controls.

import {
  dashboardView, planView, bindPlan, expensesView, bindExpenses,
  billsView, bindBills, goalsView, bindGoals, debtView, bindDebt,
} from "./views.js";

const routes = {
  dashboard: { view: dashboardView, bind: null },
  plan: { view: planView, bind: bindPlan },
  expenses: { view: expensesView, bind: bindExpenses },
  bills: { view: billsView, bind: bindBills },
  goals: { view: goalsView, bind: bindGoals },
  debt: { view: debtView, bind: bindDebt },
};

function currentRoute() {
  const name = location.hash.replace(/^#\//, "").split("/")[0];
  return routes[name] ? name : "dashboard";
}

function render() {
  const name = currentRoute();
  const route = routes[name];
  document.getElementById("app").innerHTML = route.view();
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === name);
  });
  if (route.bind) route.bind(render);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", render);
render();
