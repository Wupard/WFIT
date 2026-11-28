import { useEffect, useState } from 'react';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { db } from '../../services/firebase';

export type Meal = { id: string; name: string; kcal: number; protein: number; carbs: number; fat: number };
export type Goals = Omit<Meal, 'id' | 'name'>;
export type Measurement = { weight: number; fat: number; muscle: number; waist?: number };
export type Day = {
  meals?: Meal[];
  workout?: { active: boolean; completed: boolean; exercises: number[] };
  posture?: number[];
  water?: boolean;
  measurement?: Measurement;
};
export type FitnessData = { days?: Record<string, Day>; goals?: Goals };

export const workoutPlan = [
  ['Bench Press', '3 set • 5–8 tekrar', 0],
  ['Incline Dumbbell Press', '3 set • 8–10 tekrar', 1],
  ['Shoulder Press', '2 set • 8–10 tekrar', 2],
  ['Cable Crossover', '2 set • 12–15 tekrar', 3],
  ['Lateral Raise', '2 set • 12–15 tekrar'],
  ['Triceps Pushdown', '2 set • 10–12 tekrar'],
  ['Face Pull', '2 set • 12–15 tekrar'],
] as const;

export const posturePlan = [
  ['Chin Tuck', '3 × 12 tekrar'],
  ['Wall Angels', '3 × 10 tekrar'],
  ['Thoracic Extension', '2 × 12 tekrar'],
  ['Doorway Stretch', '2 × 30 saniye'],
  ['Hip Flexor Stretch', '2 × 30 saniye'],
  ['Glute Bridge', '3 × 15 tekrar'],
] as const;

export function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

export function offsetDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date;
}

export function dateLabel(date: Date) {
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }).format(date);
}

export function totals(meals: Meal[] = []): Goals {
  return meals.reduce((sum, meal) => ({
    kcal: sum.kcal + meal.kcal, protein: sum.protein + meal.protein,
    carbs: sum.carbs + meal.carbs, fat: sum.fat + meal.fat,
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

export function toggleItem(items: number[], item: number) {
  return items.includes(item) ? items.filter(value => item !== value) : [...items, item];
}

export function useFitness(userId: string) {
  const [data, setData] = useState<FitnessData>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => onSnapshot(doc(db, 'users', userId), snapshot => {
    setData(snapshot.data()?.fitness ?? {});
    setStatus('ready');
  }, () => setStatus('error')), [userId]);

  async function write(change: (previous: FitnessData) => FitnessData) {
    setSaving(true);
    setError('');
    try {
      const ref = doc(db, 'users', userId);
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        const fitness = change(snapshot.data()?.fitness ?? {});
        transaction.set(ref, { fitness }, { mergeFields: ['fitness'] });
      });
      return true;
    } catch {
      setError('Kayıt yapılamadı. Bağlantını kontrol edip tekrar dene.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  const updateDay = (day: string, change: (previous: Day) => Day) => write(previous => ({
    ...previous,
    days: { ...previous.days, [day]: change(previous.days?.[day] ?? {}) },
  }));

  return { data, status, saving, error, write, updateDay };
}

export type FitnessStore = ReturnType<typeof useFitness>;
