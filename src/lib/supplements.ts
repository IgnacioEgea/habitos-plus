import { findFood } from '../data/foods'
import { addFood, deleteFood, foodForDate } from '../db/db'
import { nutrientsFor } from './nutrition'
import { SHAKE_ID } from './periods'

/** A shake is a normal entry in the food diary, so it is never counted twice. */
export async function setShake(date: string, on: boolean): Promise<void> {
  const mine = (await foodForDate(date)).filter((e) => e.foodId === SHAKE_ID)
  if (!on) await Promise.all(mine.map((e) => deleteFood(e.id)))
  else if (mine.length === 0) {
    const f = findFood(SHAKE_ID)!
    await addFood({ date, meal: 'snack', foodId: f.id, name: f.name, grams: f.serving.g, servingG: f.serving.g, ...nutrientsFor(f, f.serving.g) })
  }
}
