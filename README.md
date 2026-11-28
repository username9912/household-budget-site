# HearthLedger — Household Budget Site

![make.fun bounty](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)
![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/username9912/household-budget-site/rank.svg)
![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/username9912/household-budget-site/reward.svg)

An entry in the make.fun bounty [Make the best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457).

HearthLedger is a household budget site that runs entirely from its own static files — no build step, no network requests, nothing loaded from another origin. Open `app/index.html` in a desktop browser or on a phone and it works.

## What's inside

The dashboard opens with one number — **$1,625.17 safe to spend** of November's $4,850 income, after every bill still due — over a spending pace graph (actual spending against the even-pace line), the month in one stacked bar (went out / saved / still yours) whose slices can be picked to read each slice's story, category bars measured against monthly budgets with a tick at today's pace, next bills in due order, and a debt-free date. Six sections, all working:

- **The month (dashboard)** — safe-to-spend verdict with pace graph, the one-bar month split, category pace bars (9 categories), next bills, latest entries, closest goal with progress ring, six months of income vs spending with each month's surplus, what needs attention, debt-free date, and November in numbers.
- **Budget plan** — the 50/30/20 rule: set take-home pay (type it or slide it) and see November measured against needs, wants and savings targets, each with its verdict in words.
- **Entries** — add, edit and delete expense entries with dates and categories, filter by category, totals per category. Saved in your browser.
- **Bills** — every regular payment with its due day, overdue and due-soon marked, tick them off as paid (struck through and stamped), add new ones.
- **Savings** — three named accounts with progress, add contributions, open new accounts, and a months-to-finish estimate at 20% of income.
- **Debt payoff** — balance, APR, monthly payment and an extra payment: months to clear the debt and interest kept out of the bank's hands.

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
