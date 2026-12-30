/** Built-in exercises and starter routines. */

export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'] as const;
export type Muscle = (typeof MUSCLES)[number];

/** [name, muscle, bodyweight] */
export const COMMON_EXERCISES: [string, Muscle, boolean?][] = [
  ['Bench press', 'Chest'],
  ['Incline bench press', 'Chest'],
  ['Dumbbell bench press', 'Chest'],
  ['Incline dumbbell press', 'Chest'],
  ['Chest fly', 'Chest'],
  ['Cable crossover', 'Chest'],
  ['Push-up', 'Chest', true],
  ['Dip', 'Chest', true],
  ['Deadlift', 'Back'],
  ['Barbell row', 'Back'],
  ['Dumbbell row', 'Back'],
  ['Seated cable row', 'Back'],
  ['Lat pulldown', 'Back'],
  ['Pull-up', 'Back', true],
  ['Chin-up', 'Back', true],
  ['Back extension', 'Back', true],
  ['Overhead press', 'Shoulders'],
  ['Dumbbell shoulder press', 'Shoulders'],
  ['Lateral raise', 'Shoulders'],
  ['Rear delt fly', 'Shoulders'],
  ['Face pull', 'Shoulders'],
  ['Shrug', 'Shoulders'],
  ['Barbell curl', 'Arms'],
  ['Dumbbell curl', 'Arms'],
  ['Hammer curl', 'Arms'],
  ['Preacher curl', 'Arms'],
  ['Triceps pushdown', 'Arms'],
  ['Skull crusher', 'Arms'],
  ['Overhead triceps extension', 'Arms'],
  ['Squat', 'Legs'],
  ['Front squat', 'Legs'],
  ['Leg press', 'Legs'],
  ['Romanian deadlift', 'Legs'],
  ['Lunge', 'Legs'],
  ['Bulgarian split squat', 'Legs'],
  ['Hip thrust', 'Legs'],
  ['Leg extension', 'Legs'],
  ['Leg curl', 'Legs'],
  ['Calf raise', 'Legs'],
  ['Crunch', 'Core', true],
  ['Hanging leg raise', 'Core', true],
  ['Cable crunch', 'Core'],
];

export const TEMPLATES: { name: string; exercises: string[] }[] = [
  { name: 'Push', exercises: ['Bench press', 'Overhead press', 'Incline dumbbell press', 'Lateral raise', 'Triceps pushdown'] },
  { name: 'Pull', exercises: ['Lat pulldown', 'Barbell row', 'Seated cable row', 'Face pull', 'Dumbbell curl'] },
  { name: 'Legs', exercises: ['Squat', 'Romanian deadlift', 'Leg press', 'Leg curl', 'Calf raise'] },
  { name: 'Upper', exercises: ['Bench press', 'Barbell row', 'Overhead press', 'Lat pulldown', 'Dumbbell curl'] },
  { name: 'Full body', exercises: ['Squat', 'Bench press', 'Barbell row', 'Overhead press', 'Romanian deadlift'] },
];
