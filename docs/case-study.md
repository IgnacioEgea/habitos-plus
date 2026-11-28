# Habits + · Case study

*[Leer en español](caso-de-estudio.md)*

![Today, one exercise per screen, and the habits-and-performance analysis](img/hero-en.png)

**Role:** product design, data science and front-end (solo project) · **When:** November 2026 · **Stack:** React, TypeScript, Vite, IndexedDB, PWA · **Live:** [habitos-plus.vercel.app](https://habitos-plus.vercel.app) · **Status:** v1 complete, 108 automated tests, zero axe accessibility violations

---

## 1. The problem

Gym apps log sets. Habit apps log sleep and coffee. People who use both still can't answer the question they actually care about: **does sleeping better, or drinking that second coffee, change how I train?**

When apps do try to answer it, they usually go wrong in one of two ways. Either they show "insights" after a week of data, which are mostly noise, or they compare raw numbers over time, so the fact that you simply keep getting stronger looks like the effect of whatever habit you started recently.

**Goal:** a training log that is fast enough to use mid-workout and that crosses it with habits **without claiming more than the data supports**.

## 2. Context of use

The design is driven by the moment of use, not by the dashboard:

- **Between sets**: one hand, sweaty, often with the phone on a bench, under 90 seconds of attention.
- **Poor signal** in basement gyms.
- **Interruptions**: the rack you need is taken.
- **The check-in** happens in the morning, half awake. If it takes more than about 10 seconds, it won't get done.

That gave three principles:

1. **One decision per screen, reachable with the thumb.**
2. **Never lose a set**: offline-first and local-first.
3. **Never claim an effect the data can't support.**

## 3. Key decisions

### PWA instead of a native app
Installable, works offline, one codebase, no app-store review, and a public link for recruiters.
*Trade-off:* no HealthKit or Google Fit, so steps are typed in. I accepted that for v1 because the check-in already takes about 10 seconds.

### Local-first, no accounts
All data lives in IndexedDB on the phone, with JSON export and import. There are no accounts, no servers and no tracking. Every record carries a UUID and `updatedAt`, and import merges by "newest wins", so a future sync can use the same rule.

### A set is one tap
![Today, exercise, rest and summary](img/flow-en.png)

- **One exercise per screen**, showing the weight and reps of the next set. These are **pre-filled by a progression rule** (double progression: add reps until every set reaches the top of the range, then add weight). In the common case, logging a set is a single tap on a 72 px button in the thumb zone.
- **+/− steppers** for when reality differs from the plan, and the adjustment carries over to the next set.
- **Automatic rest timer** with +15 s and Skip. It's based on an end timestamp, so it stays correct if the phone locks.
- **"Machine busy"** swaps to an alternative for the same movement pattern, filtered by the equipment you have.

![Check-in, machine busy and rest](img/gym-en.png)

### A 10-second check-in, designed against bias
Sleep, caffeine and steps change slowly, so they're **pre-filled with yesterday's values**. Mood and energy are **always blank**: if they had a default, people would accept it without thinking and the data would quietly flatten towards "3".

### A routine from four questions
![Onboarding, generated week and exercise library](img/setup-en.png)

The questions are goal (muscle, strength, fat loss, endurance or general fitness), days per week, equipment and level. A **deterministic generator** turns them into a weekly split built from movement patterns (squat, hinge, horizontal push…). Each slot takes the best exercise you have equipment for at your level. Beginners get machines for the main lifts because they're easier to learn safely, and fewer exercises per session. Because the routine is a pure function of the profile it isn't stored, and changing an answer simply rebuilds it.

The library has 61 exercises, each with a Spanish and English technique cue and linked alternatives.

### Bilingual from day one
The app is in Spanish and English and follows the phone's language. Weights use the local number format, so Spanish shows 52,5 kg.

## 4. Honest statistics

![Progress dashboard and habits-and-performance screen](img/data-en.png)

**What is measured.** Each exercise gets its own trend line: a least-squares fit of log(estimated 1RM) over time. A session's score is the average distance of its exercises from their trends, so +3% means you were 3% stronger than *your own progress line* predicted that day. Without this detrending step, "later weeks" would look like "better habits".

**How it's compared.** Each habit becomes a yes/no split that reads in one line, for example "more than 7 h of sleep vs 7 h or less". The app shows the difference in mean score with a **95% Welch t confidence interval**. The t distribution is implemented by hand, with no stats library.

**Guardrails, in the product and not just in the code:**

| Rule | Why |
| --- | --- |
| Nothing is shown before **21 check-in days and 12 workouts** with a same-day check-in | One week of data mostly measures noise |
| At least 4 workouts in each group | Otherwise the interval is meaningless |
| An interval that crosses 0 says **"no clear difference"**, never "no effect" | Absence of evidence ≠ evidence of absence |
| "It's a relationship, not proof of cause" | Good sleep can coincide with calmer days |
| "5 habits compared at once, one may show up by chance" | Multiple comparisons |

While data is building up, the screen says exactly what's missing ("9 more check-in days") rather than showing something premature.

## 5. Planted vs detected

To check that the analysis works, I built a **demo mode**: 12 weeks of synthetic data generated **with the app's own routine generator and progression rule** and a fixed seed. Effects of known size are planted in it, and the demo lives in a separate database so it can never mix with real data.

| Habit | Planted | Detected (95% CI) | Reading |
| --- | --- | --- | --- |
| Sleep > 7 h | **+5%** | **+2.7%** (+1.3 to +4.1) | ✅ Found. The size is underestimated |
| 2+ coffees | +1.5% | +0.7% (−0.9 to +2.3) | ✅ "No clear difference": too small for 12 weeks |
| 8,000+ steps | 0 | −0.7% (−2.5 to +1.0) | ✅ Correctly not claimed |
| Mood 4–5 | 0 | +0.3% (−1.3 to +1.9) | ✅ Correctly not claimed |
| Energy 4–5 | 0 *(but follows sleep)* | −0.3% (−2.2 to +1.5) | ✅ Not claimed |

**Why is sleep underestimated?** The app only sees strength through **whole reps at the prescribed weight**, and lifters (simulated and real) stop near the target reps. On a great day part of the extra capacity stays in the tank and never gets logged. When I debugged the generator, the session score captured about 70% of the true day-to-day form.

That is a measurement limit, not a bug. I chose to show it rather than tune the demo until it looked perfect. Underestimating is the safe direction for a tool that gives advice, and the fix is a product decision: an optional "reps in reserve" input.

## 6. Accessibility

I audited every screen with **axe-core (WCAG 2.2 AA)** and checked them by hand with the keyboard and a screen reader. No violations remain.

- Every control is at least 44 × 44 px, and the primary actions are 72 px and sit in the thumb zone.
- Each new screen, rest or set moves focus to its heading so screen readers announce it. The steppers say "Increase weight" and read out the new value.
- Bottom sheets are named dialogs that trap focus, close with Esc and give focus back to the button that opened them.
- Charts have a text readout, a table view and arrow-key navigation, and verdicts never rely on colour alone.
- Reduced motion is respected, and a forced-colors stylesheet covers Windows High Contrast.

## 7. Validation

- **108 unit tests**: progression, routine generation for every combination of days, level and goal, streaks, the t distribution against reference tables, and the demo's planted effects.
- **End-to-end runs** on an emulated iPhone: onboarding, a full workout with a swap, the dashboard, insights, switching language, and reloading offline.
- The charts are hand-built SVG that follows a data-viz checklist: thin marks, a single axis, a table for every chart, and colour never used as the only signal.

## 8. What I'd do next

1. **"Reps in reserve"** after the last set, to measure good days fully.
2. **Native wrapper** to read steps and sleep from HealthKit or Google Fit.
3. With months of data, a **mixed model** (habits as fixed effects, exercises as random effects) instead of separate yes/no splits.
4. Optional **sync**: the data model is already ready for it.

## 9. What I learned

- **The hardest design problem was the language, not the chart.** "No clear difference" and "no effect" look like synonyms, but only the first one is true.
- **Synthetic data with planted effects** is the most convincing way I've found to show a statistical feature works, and to find where it doesn't.
- Designing for **one hand between sets** removed half of the UI I had imagined, and the app got better for it.
