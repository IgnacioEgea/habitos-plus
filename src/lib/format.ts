/** 50 → "50", 52.5 → "52.5", 1.25 → "1.25" */
export function fmt(n: number): string {
  return String(Math.round(n * 100) / 100)
}
