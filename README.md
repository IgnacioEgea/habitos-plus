# Hábitos + · Habits +

> **Resumen en español:** Hábitos + es una PWA que une un entrenador de gimnasio con un diario de hábitos (sueño, cafeína, pasos, ánimo y energía) y los cruza con estadística honesta: solo muestra relaciones cuando hay datos suficientes (21 días) y siempre con su intervalo de confianza del 95 %. Incluye un modo demo con 12 semanas de datos sintéticos y efectos plantados: la app detecta el efecto del sueño (plantado +5 %, detectado +2,7 %, IC 1,3–4,1 %) y no se inventa efectos donde no los hay. También tiene un diario de comida, con calorías y macros en rangos, agua y suplementos, y objetivos de peso o fuerza con una proyección en rango de fechas. Funciona sin conexión, guarda todo en el móvil y está en español e inglés. Para medir el uso solo cuenta funciones de forma anónima (sin cookies ni identificadores) y tiene un panel privado de KPIs en `/#kpis`. Es el proyecto 5 de 7 de mi portfolio de diseño de producto y ciencia de datos.

A mobile-first **gym coach + daily habit tracker** that tells you, honestly, whether your habits actually move your training.

🔗 **Live app:** [habitos-plus.vercel.app](https://habitos-plus.vercel.app) (open the demo from the first screen)  
📖 **Case study:** [English](docs/case-study.md) · [Español](docs/caso-de-estudio.md)

![Habits +](docs/img/hero-en.png)

- **One-handed workout flow** – one exercise per screen, the next set pre-filled by a progression rule, one tap to log it, automatic rest timer, and a "machine busy" button that swaps to a linked alternative.
- **Nothing gets lost mid-workout** – close the app and Today offers to pick up at the same set; undo a set logged by mistake; the screen stays on and a beep marks the end of each rest.
- **Plan** – a month calendar with what you did and what comes next. Pick your weekdays or rest a single date, and the rotation moves along instead of dropping a session. Tap a past day to see every set.
- **Food diary** – log meals from 112 foods and dishes, save your own, copy yesterday's meal in one tap, and track water, creatine and protein shakes. Calories and macros are compared with a *range*, and the numbers can be switched off.
- **Goals with an honest forecast** – pick a body weight or a lift and see *when* you could get there as a range of dates, whether that beats your deadline, and what pace it takes.
- **10-second habit check-in** – sleep, caffeine, steps, mood and energy (1–5).
- **Honest statistics** – habit ↔ performance relationships only appear after 21 check-in days and 12 matching workouts, always with a 95% confidence interval.
- **Supplements over time** – creatine and shakes are ticked in the check-in, and the weeks with steady use are compared with the weeks without, including how small a difference the data could even show.
- **Demo mode** – one tap loads 12 weeks of synthetic data with known, planted effects, so you can see the full app and check that the statistics find what was planted.
- **Local-first** – everything lives in IndexedDB on the device. Export/import a JSON backup at any time. No accounts, no cookies; only anonymous feature counters ([details](#anonymous-usage-stats)).
- **Installable & offline** – a PWA with a service worker; works in the gym basement.
- **Bilingual** – Spanish and English, following the phone's language by default.

> ⚠️ Habits + is a tracking tool. It doesn't replace advice from a doctor, physiotherapist dietitian or qualified coach.

## Status

| Step | Scope | State |
| --- | --- | --- |
| A | PWA skeleton, i18n, data layer, Today → exercise → summary flow with a few exercises | ✅ |
| B | Profile setup (goal, days, equipment, level), routine generator, 61-exercise library | ✅ |
| C | Dashboard: weekly volume, estimated 1RM trend, streaks, records | ✅ |
| D | Habit ↔ performance analysis with confidence intervals + 12-week demo mode with planted effects | ✅ |

## How it works

### Routine generator
Four onboarding questions (goal: muscle, strength, fat loss, endurance or general fitness; days per week; equipment; level) produce a weekly routine. The function is deterministic, so the routine is derived from the profile rather than stored.

| Days | Split |
| --- | --- |
| 2 | Full body A/B |
| 3 | Full body A/B/C (beginners) · Push/Pull/Legs (others) |
| 4 | Upper/Lower × 2 |
| 5 | Upper/Lower + Push/Pull/Legs |
| 6 | Push/Pull/Legs × 2 |

Each day is a list of movement patterns (squat, hinge, horizontal push…) with a role (main, secondary, accessory). For each slot the generator picks an exercise you have equipment for and that matches your level. Main lifts favour free weights for experienced lifters and machines for beginners. Sets, reps and rest come from the goal × role table in [`src/lib/routine.ts`](src/lib/routine.ts). Days run in rotation: miss one and you pick up where you left off.

### Exercise library
61 exercises in [`src/data/exercises.json`](src/data/exercises.json), each with its pattern, muscles, equipment, level, weight step, start load, bilingual technique cue and linked alternatives. "Machine busy" only offers alternatives you have equipment for.

### Progression (double progression)
For each exercise the app looks at your last finished session:
1. **First time** → suggested start weight, bottom of the rep range.
2. **Every planned set reached the top of the range** → add one weight increment, back to the bottom of the range.
3. **Otherwise** → same weight, one more rep than your weakest set.

Bodyweight exercises progress in reps only. See [`src/lib/progression.ts`](src/lib/progression.ts).

### Records
A PR is an estimated 1RM (Epley) above every earlier session for that exercise. Sets above 12 reps are ignored because the estimate is unreliable there, and a first-ever lift is not counted as a record.

### Dashboard
- **Weekly volume** (kg × reps) for the last 8 weeks; the current week is drawn lighter because it's still in progress.
- **Estimated 1RM trend** per exercise (best set of each session), with records marked. Exercises appear once they have 2+ sessions.
- **Streaks**: weeks in a row hitting your weekly target (an unfinished current week never breaks it) and days in a row with a check-in.
- Every chart has a table view, and the charts are hand-built SVG (no chart library) following thin-mark, single-axis rules.

### Habits ↔ performance (the honest part)

**Outcome.** For each exercise the app fits a straight line to log(estimated 1RM) over time, which is your own progress trend. A session's score is the average distance of its exercises from their trends (+3% = 3% stronger than expected that day). Detrending matters: without it, "later weeks" would look like "better habits" simply because you keep getting stronger.

**Comparison.** Each habit becomes a yes/no split that reads in one line (slept more than 7 h; 2+ coffees; 8,000+ steps the day before; mood 4–5; energy 4–5). The app reports the difference in mean score with a **95% Welch t interval** (t distribution implemented in [`src/lib/tdist.ts`](src/lib/tdist.ts), no stats library).

**Guardrails.**
- Nothing is shown before **21 check-in days and 12 workouts with a same-day check-in**; until then the screen says exactly what's missing.
- Each group needs at least 4 workouts, or the habit reads "too little data".
- If the interval crosses 0 the app says "no clear difference". It never says "no effect".
- The screen spells out that this is correlation, not causation, and that comparing 5 habits means one may show up by chance.

### Goals: a range of dates, not a promise

- **Trend.** A straight line through the last 6 weeks of weigh-ins, or the last 12 weeks of best estimated 1RMs per session. It needs at least 8 weigh-ins over 14 days, or 5 sessions over 21 days; before that the card says exactly what's missing.
- **Range.** The earliest and latest dates are where the edges of the trend's 80% band cross the target. Weigh-ins on neighbouring days miss in the same direction, which makes a plain fit overconfident, so the error is widened with the lag-1 correlation of the residuals. A simulation in [`src/lib/goals.test.ts`](src/lib/goals.test.ts) checks that the range holds the true slope about 8 times in 10.
- **When it won't give a date.** If only one edge arrives within 6 months, it gives the earliest date and says the rest isn't clear yet. If the trend moves away, it says so. The app also states that trends usually slow down, which a straight line doesn't know.
- **Reached.** One lift is enough. One light morning isn't: weight goals go by the trend.
- **Guardrails.** No weight goals under 18 or below a BMI of 18.5, and a warning above 1% of body weight a week when losing ([Helms et al. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492/)) or 0.5% when gaining ([Iraki et al. 2019](https://pubmed.ncbi.nlm.nih.gov/31247944/)).

The code is in [`src/lib/goals.ts`](src/lib/goals.ts).

### Food diary: ranges, not a magic number

- **Foods.** [`src/data/foods.json`](src/data/foods.json) has 102 foods from the USDA National Nutrient Database (SR28, public domain) and 10 dishes added up from their ingredients. [`scripts/build_foods.py`](scripts/build_foods.py) rebuilds it. Fibre is taken out of carbohydrate, as on European labels. An entry stores its own nutrients, so later changes to the list never rewrite history.
- **Energy.** Resting energy (Mifflin-St Jeor) × activity level (1.4–1.6 sitting, 1.6–1.8 on your feet, 1.8–2.0 physical job), then ×0.8–0.9 for fat loss or ×1.05–1.10 for muscle. The nudges are rules of thumb. If sex or activity is missing, the range gets wider instead of guessing.
- **Protein.** 1.6–2.2 g/kg for strength, muscle and fat loss, in line with [Morton et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/) (1.62 g/kg, 95% CI 1.03–2.20); 1.2–1.6 g/kg otherwise. Weight counts up to a BMI of 30.
- **Carbs, fat and water.** EFSA reference intakes: 45–60% and 20–35% of energy; 2.0 L (men) and 1.6 L (women) from drinks.
- **Guardrails.** No targets under 18. No deficit when underweight, and never below resting energy. Weekly averages leave out days with fewer than two meals. The code is in [`src/lib/nutrition.ts`](src/lib/nutrition.ts).

### Supplements: weeks, not days

Creatine takes about 28 days to fill the muscle at 3 g a day and is back to baseline 30 days after stopping ([Hultman et al. 1996](https://pubmed.ncbi.nlm.nih.gov/8828669/)), so a same-day comparison would be meaningless. [`src/lib/periods.ts`](src/lib/periods.ts) does this instead:

- **Periods.** A workout counts as "with" when creatine was taken on at least 70% of the previous 28 days (40% for shakes), and "without" at 15% or less. Anything in between is left out, and so are days nobody answered for: unknown is not "no".
- **Model.** One progress line per exercise plus one shared step, estimated together. The habit analysis removes the trend first, which here would swallow most of a change that lasts weeks.
- **Interval.** Leave-two-weeks-out jackknife, because good and bad spells touch every exercise and carry over. In simulations with autocorrelated noise its 95% interval held the true value 89–96% of the time.
- **What it can't see.** With a single switch the margin is wide (around ±10–15%), so next to "no clear difference" the app states the smallest difference the data could have shown. In the demo creatine starts halfway with a planted effect of 0, and the app reports −14.1% to +15.4%: no claim.

### Demo mode: planted vs detected

`generateDemo()` ([`src/lib/demo.ts`](src/lib/demo.ts)) builds 12 weeks of a 4-day Upper/Lower routine with a fixed seed (42), using the app's own routine generator and progression rule. Reps come from a hidden "true strength" that grows ~0.5%/week, multiplied by that day's form:

| Habit | Planted | Detected by the app (95% CI) | Verdict |
| --- | --- | --- | --- |
| Sleep > 7 h | **+5%** | **+2.7%** (+1.3% to +4.1%) | ✅ effect found, size underestimated |
| 2+ coffees | +1.5% | +0.7% (−0.9% to +2.3%) | ✅ "no clear difference": too small to detect in 12 weeks |
| 8,000+ steps | 0 | −0.7% (−2.5% to +1.0%) | ✅ correctly not claimed |
| Mood 4–5 | 0 | +0.3% (−1.3% to +1.9%) | ✅ correctly not claimed |
| Energy 4–5 | 0 (but energy follows sleep) | −0.3% (−2.2% to +1.5%) | ✅ not claimed |

*Numbers from the seeded run in `src/lib/insights.test.ts`; dates shift with the day you open the demo but the values don't.*

**Why is the sleep effect underestimated?** The app can only see strength through whole reps at the prescribed weight, and the simulated lifter (like real ones) stops at most two reps past the target. On a great day part of the extra capacity stays in the tank and is never logged. Debugging the generator showed the session score captures about 70% of the true day-to-day form. The direction and significance are recovered and the size is conservative, which is the right way round for a tool that gives advice. A future "reps in reserve" input would close most of that gap.

### Data model
IndexedDB stores: `profile`, `sessions`, `sets`, `habits` (one per local date), and since version 2 `food`, `ownFoods` and `intake` (water, supplements and body weight, one per local date). Version 1 databases upgrade in place and version 1 backups still import. Every record has a UUID, `createdAt` and `updatedAt`. Importing a backup merges by id with "newest `updatedAt` wins", the same rule a future sync would use.

## Anonymous usage stats

To learn which features people actually use, the app counts events. It is designed so the numbers can never point back to a person:

- **What is sent:** event names from a fixed list (`set_logged`, `checkin`, `view:dashboard`…), the app language, the local hour, and two yes/no flags computed on the device: *first visit ever* and *first visit today*. Never weights, habits, names, ids or free text. The server drops anything not on the list.
- **What is stored:** only daily counters (`2026-12-07 → set_logged: 412`) in Upstash Redis, kept 400 days. No cookies, no IP addresses, no user-agent strings. Device type and country are read from the request and stored as a counter, once per browser per day.
- **Who is counted:** nobody whose browser sends *Do Not Track* or *Global Privacy Control*, nobody who turns it off in **Settings → Anonymous usage stats**, and not the owner's own devices.

**Owner panel:** `/#kpis` (not linked anywhere) asks for a key and reads `/api/stats`, which checks it against the `STATS_KEY` environment variable. It shows daily visits, new vs returning browsers, an activation funnel (open → profile → first finished workout) with 95% Wilson intervals, workout completion, most-used features, device / language / country and time of day. "See it with sample data" shows the design with clearly labelled made-up numbers.

![Usage panel with sample data](docs/img/usage-panel.png)

Setup (once): in Vercel → Storage, add **Upstash for Redis** (free plan) to the project, add a `STATS_KEY` environment variable, and redeploy. Code: `api/_usage.ts` (validation and counters), `api/e.ts` (collect), `api/stats.ts` (read), `src/lib/usage.ts` (client), `src/stats/` (panel).

> **En español:** la app cuenta qué funciones se usan con contadores diarios anónimos, sin cookies ni identificadores; se puede desactivar en Ajustes y respeta «No rastrear». El panel privado está en `/#kpis` y pide una clave.

### Unfinished workouts and the calendar
A workout's position is never stored: [`src/lib/resume.ts`](src/lib/resume.ts) works it out from the sets logged so far (including "machine busy" swaps), so resuming and undoing share one rule. Starting a new workout closes any open one at its last set, and one with no sets is dropped. The calendar ([`src/lib/plan.ts`](src/lib/plan.ts)) is a projection too: weekly pattern + one-off changes + rotation from the last finished day.

## Accessibility

Audited with axe-core (WCAG 2.2 AA + best practices) on every screen in an emulated iPhone, plus manual keyboard and screen-reader checks. Zero violations remain.

- **Contrast**: text and data marks pass AA on the dark surfaces (muted text ≈ 6.6:1).
- **Touch targets**: every control is at least 44 × 44 px; the main actions are 72 px tall and sit in the bottom thumb zone.
- **Screen readers**: steppers say "Increase weight" and announce the new value; each new screen (and each rest or set change) moves focus to its heading so it gets announced; charts have a text readout, a label and a table view; verdicts never rely on colour or symbols alone.
- **Keyboard**: sheets are named dialogs that trap focus, close with Esc and return focus to the button that opened them; charts move with ← → / Home / End.
- **Motion & colour modes**: `prefers-reduced-motion` turns off transitions and the sheet animation; a `forced-colors` stylesheet keeps charts and selected states visible in Windows High Contrast.

## Tech

React 19 · TypeScript · Vite · vite-plugin-pwa (Workbox) · idb · i18next · Vitest + fake-indexeddb. Deployed on Vercel.

```bash
npm install
npm run dev      # local dev server
npm test         # unit tests
npm run build    # type-check + production build (with service worker)
```

## Project structure

```
api/          Vercel functions: anonymous usage counters (e.ts) and the owner's stats (stats.ts)
src/
  stats/      private usage panel at /#kpis
  data/       exercises.json (catalog with linked alternatives), foods.json, muscle groups
  db/         IndexedDB layer, export/import
  i18n/       es.json, en.json
  lib/        routine generator, progression, stats & insights, t distribution, demo data
  components/ stepper, 1–5 scale, habit check-in
  screens/    Welcome, Onboarding, Today, Plan, FoodDiary, Workout, Rest, Summary, Dashboard, Insights, Library, Settings
```
