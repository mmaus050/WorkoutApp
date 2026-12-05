// Exercise library, cardio/neck finishers, and the default 4-day Strength & Power plan.
//
// type  – how history/progress treat it: weight (load × reps), bodyweight (reps + optional
//         added load), time (seconds)
// kind  – what the weight box means: bb barbell working weight, db each dumbbell,
//         kb kettlebell, bw added weight, none = not loaded (primers, holds)
// inc   – progression step [lb, kg] once every set hits the top of the rep range
// fig   – animated lifter figure (see figures.js)
// lr    – one arm or leg at a time: each set gets a left row and a right row
// per   – shown after the dose ("3 × 3–5 per leg")

export const MUSCLES = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps',
  'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Neck', 'Full body',
];

const KIND_BY_EQUIPMENT = { Barbell: 'bb', Dumbbell: 'db', Kettlebell: 'kb', Bodyweight: 'bw', Machine: 'bb', Cable: 'bb', Plate: 'bb' };
const INC = { bb: [5, 2.5], db: [5, 2.5], kb: [9, 4], bw: [5, 2.5], none: [0, 0] };

const ex = (id, name, muscle, equipment, type = 'weight', extra = {}) => {
  const kind = extra.kind ?? KIND_BY_EQUIPMENT[equipment] ?? 'bb';
  return { id, name, muscle, equipment, type, kind, inc: INC[kind], cues: [], ...extra };
};
const LOWER = [10, 5];

export const EXERCISES = [
  // ---- The plan's lifts --------------------------------------------------------
  ex('bench_press', 'Bench Press', 'Chest', 'Barbell', 'weight', { fig: 'bench', cues: [
    'Pin your shoulder blades and drive with your feet.',
    'Touch the same spot on your chest every rep.',
    'Your main lift for 225×5.'] }),
  ex('pull_up', 'Weighted Pull-Up', 'Back', 'Bodyweight', 'bodyweight', { fig: 'pullup', cues: [
    'Full hang at the bottom, chin over the bar at the top.',
    'Hold a dumbbell between your feet so there’s no belt to fuss with.'] }),
  ex('dip', 'Weighted Dip', 'Triceps', 'Bodyweight', 'bodyweight', { fig: 'dip', cues: [
    'Triceps exercise 1 of 3.',
    'Slight forward lean, shoulders down, elbows to about 90°.',
    'Dumbbell between your feet.'] }),
  ex('sl_kb_deadlift', 'Single-Leg KB Deadlift', 'Hamstrings', 'Kettlebell', 'weight', { fig: 'sldl', lr: true, per: 'per leg', cues: [
    'Kettlebell in the hand opposite the working leg.',
    'Hips square, back flat, free leg in line with your body.'] }),
  ex('back_squat', 'Back Squat', 'Quads', 'Barbell', 'weight', { fig: 'squat', inc: LOWER, cues: [
    'Brace hard before you go down.',
    'Hip crease below the knee at the bottom.'] }),
  ex('chin_up', 'Chin-Up', 'Back', 'Bodyweight', 'bodyweight', { fig: 'chinup', cues: [
    'Palms facing you, which works the biceps more.',
    'Start at bodyweight; add weight once 4 × 5 is easy.'] }),
  ex('rdl', 'Romanian Deadlift', 'Hamstrings', 'Barbell', 'weight', { fig: 'rdl', inc: LOWER, cues: [
    'Strip the squat bar down for these.',
    'Push your hips back and slide the bar to mid-shin with soft knees.'] }),
  ex('incline_db_press', 'Incline DB Press', 'Chest', 'Dumbbell', 'weight', { fig: 'incline', cues: [
    'Bench at about 30°.',
    'Control the lowering, elbows about 45° from your body.'] }),
  ex('close_grip_bench', 'Close-Grip Bench Press', 'Triceps', 'Barbell', 'weight', { fig: 'cgbp', cues: [
    'Triceps exercise 2 of 3, and your best bench builder after bench itself.',
    'Hands about shoulder-width, 1-second pause on the chest.'] }),
  ex('cs_db_row', 'Chest-Supported DB Row', 'Back', 'Dumbbell', 'weight', { fig: 'row', cues: [
    'Chest on an incline bench.',
    'Pull your elbows toward your hips and pause at the top.',
    'A strong upper back makes a more stable bench.'] }),
  ex('jm_press', 'JM Press', 'Triceps', 'Barbell', 'weight', { fig: 'jm', cues: [
    'Triceps exercise 3 of 3. Strip the close-grip bar down and start light.',
    'Elbows point forward; lower the bar toward your chin, then press back up.'] }),
  ex('bulgarian_split_squat', 'Bulgarian Split Squat', 'Quads', 'Dumbbell', 'weight', { fig: 'bss', lr: true, per: 'per leg', cues: [
    'Rear foot on a bench, dumbbells in your hands.',
    'Drop the back knee toward the floor.'] }),
  ex('trap_bar_deadlift', 'Trap-Bar Deadlift', 'Hamstrings', 'Barbell', 'weight', { fig: 'trapbar', inc: LOWER, cues: [
    'Drive up as fast as you can on every rep.',
    'End the set if the bar slows down a lot.',
    'No trap bar? Conventional deadlift, 4 × 3.'] }),
  ex('shrug', 'Heavy DB Shrug', 'Back', 'Dumbbell', 'weight', { fig: 'shrug', cues: [
    'Hold 2 seconds at the top. Trap strength supports the neck.',
    'Use straps if your grip is shot from the deadlifts.'] }),
  ex('lateral_raise', 'DB Lateral Raise', 'Shoulders', 'Dumbbell', 'weight', { fig: 'lateral', cues: [
    'Your “shoulder raise.” Heavier than usual but strict.',
    'Take 3 seconds to lower it and don’t swing.'] }),

  // ---- Primers (warm-up power work) ----------------------------------------------
  ex('med_ball_pass', 'Med-Ball Chest Pass', 'Chest', 'Med ball', 'bodyweight', { kind: 'none', fig: 'medball', cues: [
    'Throw hard into a wall, catch, reset.',
    'No med ball? Plyo push-ups.'] }),
  ex('box_jump', 'Box Jump', 'Full body', 'Box', 'bodyweight', { kind: 'none', fig: 'boxjump', cues: [
    'Land softly in a quarter squat.',
    'Step down, don’t jump down.'] }),
  ex('plyo_push_up', 'Plyo Push-Up', 'Chest', 'Bodyweight', 'bodyweight', { kind: 'none', fig: 'plyo', cues: [
    'Push hard enough for your hands to leave the floor.',
    'Reset between reps.'] }),

  // ---- Neck (limited equipment) --------------------------------------------------
  ex('neck_hold', 'Hand-resistance neck holds', 'Neck', 'Bodyweight', 'time', { kind: 'none', fig: 'neckhold', cues: [
    'Press your head into your own hand: forehead, back of head, left side, right side.',
    'Hold each 10 seconds at 50–70% effort. Your head doesn’t move.',
    'Do 2 rounds.'] }),
  ex('neck_plate', 'Plate neck curls and extensions', 'Neck', 'Plate', 'weight', { kind: 'none', fig: 'neckplate', cues: [
    'Face-up, head off the end of the bench, folded towel and a light plate on your forehead: slowly nod chin to chest 12–15 times.',
    'Flip face-down, plate on the back of your head: slowly raise your head 12–15 times.',
    'Start at 2.5–5 lb. Add 2.5 lb only once 15 reps feels easy.'] }),

  // ---- More exercises to swap in -------------------------------------------------
  ex('incline_bench_press', 'Incline Barbell Bench Press', 'Chest', 'Barbell'),
  ex('db_bench_press', 'Dumbbell Bench Press', 'Chest', 'Dumbbell'),
  ex('floor_press', 'Floor Press', 'Triceps', 'Barbell'),
  ex('cable_fly', 'Cable Fly', 'Chest', 'Cable'),
  ex('push_up', 'Push-Up', 'Chest', 'Bodyweight', 'bodyweight'),
  ex('deadlift', 'Deadlift', 'Back', 'Barbell', 'weight', { inc: LOWER }),
  ex('barbell_row', 'Barbell Row', 'Back', 'Barbell'),
  ex('db_row', 'Single-Arm Dumbbell Row', 'Back', 'Dumbbell', 'weight', { lr: true, per: 'per arm' }),
  ex('lat_pulldown', 'Lat Pulldown', 'Back', 'Cable'),
  ex('face_pull', 'Face Pull', 'Shoulders', 'Cable'),
  ex('overhead_press', 'Overhead Press', 'Shoulders', 'Barbell'),
  ex('push_press', 'Push Press', 'Shoulders', 'Barbell'),
  ex('db_shoulder_press', 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell'),
  ex('reverse_fly', 'Reverse Dumbbell Fly', 'Shoulders', 'Dumbbell'),
  ex('db_curl', 'Dumbbell Curl', 'Biceps', 'Dumbbell'),
  ex('barbell_curl', 'Barbell Curl', 'Biceps', 'Barbell'),
  ex('hammer_curl', 'Hammer Curl', 'Biceps', 'Dumbbell'),
  ex('triceps_pushdown', 'Triceps Pushdown', 'Triceps', 'Cable'),
  ex('skull_crusher', 'Skull Crusher', 'Triceps', 'Barbell'),
  ex('overhead_triceps_ext', 'Overhead Triceps Extension', 'Triceps', 'Cable'),
  ex('front_squat', 'Front Squat', 'Quads', 'Barbell', 'weight', { inc: LOWER }),
  ex('goblet_squat', 'Goblet Squat', 'Quads', 'Dumbbell'),
  ex('leg_press', 'Leg Press', 'Quads', 'Machine', 'weight', { inc: LOWER }),
  ex('walking_lunge', 'Walking Lunge', 'Quads', 'Dumbbell'),
  ex('step_up', 'Dumbbell Step-Up', 'Quads', 'Dumbbell', 'weight', { lr: true, per: 'per leg' }),
  ex('good_morning', 'Good Morning', 'Hamstrings', 'Barbell'),
  ex('nordic_curl', 'Nordic Hamstring Curl', 'Hamstrings', 'Bodyweight', 'bodyweight'),
  ex('hip_thrust', 'Barbell Hip Thrust', 'Glutes', 'Barbell', 'weight', { inc: LOWER }),
  ex('back_extension', 'Back Extension', 'Glutes', 'Bodyweight', 'bodyweight'),
  ex('standing_calf_raise', 'Standing Calf Raise', 'Calves', 'Machine'),
  ex('hanging_leg_raise', 'Hanging Leg Raise', 'Core', 'Bodyweight', 'bodyweight'),
  ex('ab_wheel', 'Ab Wheel Rollout', 'Core', 'Bodyweight', 'bodyweight'),
  ex('pallof_press', 'Pallof Press', 'Core', 'Cable', 'weight', { lr: true, per: 'per side' }),
  ex('plank', 'Plank', 'Core', 'Bodyweight', 'time'),
  ex('neck_band', 'Banded Neck Extension', 'Neck', 'Band', 'bodyweight', { kind: 'none' }),
  ex('kb_swing', 'Kettlebell Swing', 'Full body', 'Kettlebell'),
  ex('power_clean', 'Power Clean', 'Full body', 'Barbell'),
  ex('farmers_carry', "Farmer's Carry", 'Full body', 'Dumbbell', 'time', { kind: 'db' }),
  ex('broad_jump', 'Broad Jump', 'Full body', 'Bodyweight', 'bodyweight', { kind: 'none' }),
];

// ---- Cardio finishers (last 20 minutes) ----------------------------------------
// blocks: [seconds, intensity] with intensity e easy, z steady, h hard, s all-out
export const CARDIO = {
  z2: {
    name: 'Zone 2',
    how: '20 minutes steady on a bike, rower, or incline treadmill walk.',
    cues: ['Keep a pace where you can still talk in full sentences.', 'That’s about 60–70% of your max heart rate.'],
    blocks: [[1200, 'z']],
  },
  sprint: {
    name: 'Sprints',
    how: 'Bike or rower. 3 minutes easy, then 8 rounds of 15 seconds all-out and 1:45 easy, then 1 minute easy.',
    cues: ['All-out means as hard as you can for the full 15 seconds.', 'Short efforts train power without eating into recovery the way longer hard intervals do.'],
    blocks: [[180, 'e'], ...Array.from({ length: 8 }, () => [[15, 's'], [105, 'e']]).flat(), [60, 'e']],
  },
  vo2: {
    name: 'VO₂ intervals',
    how: 'Bike or rower. 2 minutes easy, then 3 rounds of 4 minutes hard and 2 minutes easy.',
    cues: ['Hard is about 85–90% of your max heart rate, where you can only get a few words out.', 'The last easy block is your cool-down.'],
    blocks: [[120, 'e'], [240, 'h'], [120, 'e'], [240, 'h'], [120, 'e'], [240, 'h'], [120, 'e']],
  },
};

export const PLATES = ['red', 'blue', 'yellow', 'green', 'black'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const warmup = (primer) => ({ kind: 'warmup', minutes: 5, primer });
const lift = (items, sets, reps = '3-5', every = 240) => ({ kind: 'lift', items, sets, reps, every });
const neck = (item) => ({ kind: 'neck', item, seconds: 90 });
const cardio = (type) => ({ kind: 'cardio', type });

export const DEFAULT_PLAN = {
  name: 'Strength & Power Plan',
  version: 2,
  days: [
    {
      id: 'day1', name: 'Bench', plate: 'red', weekday: 1, lean: 'chest and triceps',
      blocks: [warmup('med_ball_pass'), lift(['bench_press', 'pull_up'], 4), lift(['dip'], 3), lift(['sl_kb_deadlift'], 3), neck('neck_hold'), cardio('z2')],
    },
    {
      id: 'day2', name: 'Squat', plate: 'blue', weekday: 2, lean: 'legs and posterior chain',
      blocks: [warmup('box_jump'), lift(['back_squat', 'chin_up'], 4), lift(['rdl'], 3), lift(['incline_db_press'], 3), neck('neck_plate'), cardio('sprint')],
    },
    {
      id: 'day3', name: 'Close-Grip', plate: 'yellow', weekday: 4, lean: 'arms and upper back',
      blocks: [warmup('plyo_push_up'), lift(['close_grip_bench', 'cs_db_row'], 4), lift(['jm_press'], 3), lift(['bulgarian_split_squat'], 3), neck('neck_hold'), cardio('z2')],
    },
    {
      id: 'day4', name: 'Power', plate: 'green', weekday: 5, lean: 'athletic power and the posterior chain',
      blocks: [warmup('box_jump'), lift(['trap_bar_deadlift', 'incline_db_press'], 4), lift(['shrug'], 3), lift(['lateral_raise'], 3, '5'), neck('neck_plate'), cardio('vo2')],
    },
  ],
};
