# Hábitos + · Habits +

> **Resumen en español:** Hábitos + es una PWA que une un entrenador de gimnasio con un diario de hábitos (sueño, cafeína, pasos, ánimo y energía) y los cruza con estadística honesta: solo muestra relaciones cuando hay datos suficientes y siempre con su incertidumbre. Funciona sin conexión, guarda todo en el móvil y está en español e inglés. Es el proyecto 5 de 7 de mi portfolio de diseño de producto y ciencia de datos.

A mobile-first **gym coach + daily habit tracker** that tells you, honestly, whether your habits actually move your training.

- **One-handed workout flow** – one exercise per screen, the next set pre-filled by a progression rule, one tap to log it, automatic rest timer, and a "machine busy" button that swaps to a linked alternative.
- **10-second habit check-in** – sleep, caffeine, steps, mood and energy (1–5).
- **Honest statistics** – habit ↔ performance relationships only appear after enough days of data, with confidence intervals (coming in a later step).
- **Local-first** – everything lives in IndexedDB on the device. Export/import a JSON backup at any time. No accounts, no tracking.
- **Installable & offline** – a PWA with a service worker; works in the gym basement.
- **Bilingual** – Spanish and English, following the phone's language by default.

> ⚠️ Habits + is a tracking tool. It doesn't replace advice from a doctor, physiotherapist or qualified coach.

## Status

| Step | Scope | State |
| --- | --- | --- |
| A | PWA skeleton, i18n, data layer, Today → exercise → summary flow with a few exercises | ✅ |
| B | Profile setup (goal, days, equipment, level), routine builder, ~50-exercise library | ⏳ |
| C | Dashboard: volume, estimated 1RM, streaks, PRs | ⏳ |
| D | Correlations with confidence intervals + 12-week demo mode with planted effects | ⏳ |

## How it works

### Progression (double progression)
For each exercise the app looks at your last finished session:
1. **First time** → suggested start weight, bottom of the rep range.
2. **Every planned set reached the top of the range** → add one weight increment, back to the bottom of the range.
3. **Otherwise** → same weight, one more rep than your weakest set.

Bodyweight exercises progress in reps only. See [`src/lib/progression.ts`](src/lib/progression.ts).

### Records
A PR is an estimated 1RM (Epley) above every earlier session for that exercise. Sets above 12 reps are ignored because the estimate is unreliable there, and a first-ever lift is not counted as a record.

### Data model
IndexedDB stores: `profile`, `sessions`, `sets`, `habits` (one per local date). Every record has a UUID, `createdAt` and `updatedAt`. Importing a backup merges by id with "newest `updatedAt` wins", the same rule a future sync would use.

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
src/
  data/       exercises.json (catalog with linked alternatives), routine
  db/         IndexedDB layer, export/import
  i18n/       es.json, en.json
  lib/        progression rule, metrics, dates
  components/ stepper, 1–5 scale, habit check-in
  screens/    Today, Workout, Rest, Summary, Settings
```
