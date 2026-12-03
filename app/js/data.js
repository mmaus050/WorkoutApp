// Built-in exercise library and the default training plan.
//
// Exercise types:
//   weight      – load × reps (barbell, dumbbell, machine, cable)
//   bodyweight  – reps, with optional added load (vest, belt, plate)
//   time        – seconds held/carried, with optional added load

export const MUSCLES = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps',
  'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Neck', 'Full body',
];

const ex = (id, name, muscle, equipment, type = 'weight') => ({ id, name, muscle, equipment, type });

export const EXERCISES = [
  // Chest
  ex('bench_press', 'Barbell Bench Press', 'Chest', 'Barbell'),
  ex('incline_bench_press', 'Incline Barbell Bench Press', 'Chest', 'Barbell'),
  ex('db_bench_press', 'Dumbbell Bench Press', 'Chest', 'Dumbbell'),
  ex('incline_db_press', 'Incline Dumbbell Press', 'Chest', 'Dumbbell'),
  ex('cable_fly', 'Cable Fly', 'Chest', 'Cable'),
  ex('pec_deck', 'Pec Deck', 'Chest', 'Machine'),
  ex('push_up', 'Push-Up', 'Chest', 'Bodyweight', 'bodyweight'),
  ex('dip', 'Dip', 'Chest', 'Bodyweight', 'bodyweight'),

  // Back
  ex('deadlift', 'Deadlift', 'Back', 'Barbell'),
  ex('barbell_row', 'Barbell Row', 'Back', 'Barbell'),
  ex('t_bar_row', 'T-Bar Row', 'Back', 'Barbell'),
  ex('db_row', 'Single-Arm Dumbbell Row', 'Back', 'Dumbbell'),
  ex('pull_up', 'Pull-Up', 'Back', 'Bodyweight', 'bodyweight'),
  ex('chin_up', 'Chin-Up', 'Back', 'Bodyweight', 'bodyweight'),
  ex('lat_pulldown', 'Lat Pulldown', 'Back', 'Cable'),
  ex('seated_cable_row', 'Seated Cable Row', 'Back', 'Cable'),
  ex('shrug', 'Dumbbell Shrug', 'Back', 'Dumbbell'),

  // Shoulders
  ex('overhead_press', 'Overhead Press', 'Shoulders', 'Barbell'),
  ex('db_shoulder_press', 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell'),
  ex('arnold_press', 'Arnold Press', 'Shoulders', 'Dumbbell'),
  ex('lateral_raise', 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell'),
  ex('reverse_fly', 'Reverse Dumbbell Fly', 'Shoulders', 'Dumbbell'),
  ex('face_pull', 'Face Pull', 'Shoulders', 'Cable'),

  // Arms
  ex('db_curl', 'Dumbbell Curl', 'Biceps', 'Dumbbell'),
  ex('barbell_curl', 'Barbell Curl', 'Biceps', 'Barbell'),
  ex('hammer_curl', 'Hammer Curl', 'Biceps', 'Dumbbell'),
  ex('preacher_curl', 'Preacher Curl', 'Biceps', 'Machine'),
  ex('triceps_pushdown', 'Triceps Pushdown', 'Triceps', 'Cable'),
  ex('overhead_triceps_ext', 'Overhead Triceps Extension', 'Triceps', 'Cable'),
  ex('skull_crusher', 'Skull Crusher', 'Triceps', 'Barbell'),
  ex('close_grip_bench', 'Close-Grip Bench Press', 'Triceps', 'Barbell'),

  // Legs
  ex('back_squat', 'Back Squat', 'Quads', 'Barbell'),
  ex('front_squat', 'Front Squat', 'Quads', 'Barbell'),
  ex('goblet_squat', 'Goblet Squat', 'Quads', 'Dumbbell'),
  ex('leg_press', 'Leg Press', 'Quads', 'Machine'),
  ex('hack_squat', 'Hack Squat', 'Quads', 'Machine'),
  ex('leg_extension', 'Leg Extension', 'Quads', 'Machine'),
  ex('walking_lunge', 'Walking Lunge', 'Quads', 'Dumbbell'),
  ex('bulgarian_split_squat', 'Bulgarian Split Squat', 'Quads', 'Dumbbell'),
  ex('step_up', 'Dumbbell Step-Up', 'Quads', 'Dumbbell'),
  ex('rdl', 'Romanian Deadlift', 'Hamstrings', 'Barbell'),
  ex('good_morning', 'Good Morning', 'Hamstrings', 'Barbell'),
  ex('leg_curl', 'Lying Leg Curl', 'Hamstrings', 'Machine'),
  ex('hip_thrust', 'Barbell Hip Thrust', 'Glutes', 'Barbell'),
  ex('glute_bridge', 'Glute Bridge', 'Glutes', 'Bodyweight', 'bodyweight'),
  ex('standing_calf_raise', 'Standing Calf Raise', 'Calves', 'Machine'),
  ex('seated_calf_raise', 'Seated Calf Raise', 'Calves', 'Machine'),

  // Core
  ex('plank', 'Plank', 'Core', 'Bodyweight', 'time'),
  ex('side_plank', 'Side Plank', 'Core', 'Bodyweight', 'time'),
  ex('hanging_leg_raise', 'Hanging Leg Raise', 'Core', 'Bodyweight', 'bodyweight'),
  ex('cable_crunch', 'Cable Crunch', 'Core', 'Cable'),
  ex('ab_wheel', 'Ab Wheel Rollout', 'Core', 'Bodyweight', 'bodyweight'),
  ex('russian_twist', 'Russian Twist', 'Core', 'Bodyweight', 'bodyweight'),
  ex('dead_bug', 'Dead Bug', 'Core', 'Bodyweight', 'bodyweight'),
  ex('pallof_press', 'Pallof Press', 'Core', 'Cable'),

  // Neck
  ex('neck_flexion', 'Neck Flexion (Plate)', 'Neck', 'Plate'),
  ex('neck_extension', 'Neck Extension (Harness)', 'Neck', 'Plate'),

  // Full body / conditioning
  ex('kb_swing', 'Kettlebell Swing', 'Full body', 'Kettlebell'),
  ex('farmers_carry', "Farmer's Carry", 'Full body', 'Dumbbell', 'time'),
  ex('box_jump', 'Box Jump', 'Full body', 'Bodyweight', 'bodyweight'),
];

// Target reps are strings: "5", "8-10", or seconds for timed work ("45").
const item = (exerciseId, sets, reps, rest) => ({ exerciseId, sets, reps, rest });

export const DEFAULT_PLAN = {
  name: '4-Day Upper / Lower',
  days: [
    {
      id: 'day1',
      name: 'Upper A',
      focus: 'Strength',
      exercises: [
        item('bench_press', 4, '5', 150),
        item('barbell_row', 4, '6', 120),
        item('overhead_press', 3, '8', 120),
        item('pull_up', 3, '6-10', 90),
        item('db_curl', 3, '10-12', 60),
        item('triceps_pushdown', 3, '10-12', 60),
      ],
    },
    {
      id: 'day2',
      name: 'Lower A',
      focus: 'Strength',
      exercises: [
        item('back_squat', 4, '5', 180),
        item('rdl', 3, '8', 120),
        item('walking_lunge', 3, '10', 90),
        item('leg_curl', 3, '12', 60),
        item('standing_calf_raise', 4, '12', 60),
        item('plank', 3, '45', 60),
      ],
    },
    {
      id: 'day3',
      name: 'Upper B',
      focus: 'Hypertrophy',
      exercises: [
        item('incline_db_press', 3, '8-10', 90),
        item('lat_pulldown', 3, '10-12', 90),
        item('seated_cable_row', 3, '10-12', 90),
        item('lateral_raise', 3, '12-15', 60),
        item('face_pull', 3, '15', 60),
        item('hammer_curl', 3, '12', 60),
        item('overhead_triceps_ext', 3, '12', 60),
      ],
    },
    {
      id: 'day4',
      name: 'Lower B',
      focus: 'Hypertrophy',
      exercises: [
        item('deadlift', 3, '5', 180),
        item('leg_press', 3, '10-12', 120),
        item('bulgarian_split_squat', 3, '10', 90),
        item('hip_thrust', 3, '10', 90),
        item('seated_calf_raise', 3, '15', 60),
        item('hanging_leg_raise', 3, '12', 60),
      ],
    },
  ],
};
