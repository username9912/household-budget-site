# HearthLedger — Household Budget Site

![make.fun bounty](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)
![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/username9912/pilot-household-budget/rank.svg)
![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/username9912/pilot-household-budget/reward.svg)

An entry in the make.fun bounty [Make the best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457).

HearthLedger is a household budget site that runs entirely from its own static files — no build step, no network requests, nothing loaded from another origin. Open `app/index.html` in a desktop browser or on a phone and it works.

## What's inside

- **Dashboard** — monthly income, spending so far, what's left, savings rate, a category donut chart, six months of income vs spending, next bills due and goal progress.
- **Budget Plan** — the 50/30/20 rule: set take-home pay (type it or slide it) and see November measured against needs, wants and savings targets.
- **Expense tracker** — add, edit and delete entries with dates and categories, filter by category, totals per category. Saved in your browser.
- **Bills & subscriptions** — every regular payment with its due day, tick them off as paid, add new ones.
- **Savings goals** — progress bars per goal, add contributions, start new goals, and a months-to-finish estimate at 20% of income.
- **Debt payoff calculator** — balance, APR, monthly payment and an extra payment: months to clear the debt and interest saved.

All figures are prefilled with a realistic household month (the Rivera household, November) so every page shows real numbers immediately; every control changes them and the change persists in `localStorage`.

## Run it

```
node serve.ts        # or any static server with app/ at its root
```

Hand-in (what the grader runs):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `app/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library in `vendor/makefun-frontend.ts`.

## Layout

- `app/index.html` — page shell and navigation
- `app/style.css` — the whole look: warm paper, deep teal, amber
- `app/data.js` — categories and the seed household figures
- `app/store.js` — state, localStorage persistence, money totals
- `app/charts.js` — SVG donut and bar charts, progress bars
- `app/views.js` — one renderer + control binder per section
- `app/main.js` — hash router
- `screenshots/` — real renders of the running site (dashboard, expenses, plan, phone)

MIT licensed. Built with an AI coding agent for the bounty above.
