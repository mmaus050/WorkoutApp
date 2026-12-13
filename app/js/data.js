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
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms',
  'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Neck', 'Full body',
];

const KIND_BY_EQUIPMENT = {
  Barbell: 'bb', Dumbbell: 'db', Kettlebell: 'kb', Bodyweight: 'bw', Machine: 'bb', Cable: 'bb', Plate: 'bb', Sled: 'bb',
  Band: 'none', Box: 'none', 'Med ball': 'none', Rope: 'none',
};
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

  // ---- Chest -------------------------------------------------------------------
  ex('decline_bench_press', 'Decline Bench Press', 'Chest', 'Barbell'),
  ex('paused_bench', 'Paused Bench Press', 'Chest', 'Barbell'),
  ex('db_fly', 'Dumbbell Fly', 'Chest', 'Dumbbell'),
  ex('incline_db_fly', 'Incline Dumbbell Fly', 'Chest', 'Dumbbell'),
  ex('low_cable_fly', 'Low-to-High Cable Fly', 'Chest', 'Cable'),
  ex('pec_deck', 'Pec Deck', 'Chest', 'Machine'),
  ex('machine_chest_press', 'Machine Chest Press', 'Chest', 'Machine'),
  ex('smith_incline_press', 'Smith Machine Incline Press', 'Chest', 'Machine'),
  ex('chest_dip', 'Chest Dip', 'Chest', 'Bodyweight', 'bodyweight'),
  ex('deficit_push_up', 'Deficit Push-Up', 'Chest', 'Bodyweight', 'bodyweight'),
  ex('weighted_push_up', 'Weighted Push-Up', 'Chest', 'Bodyweight', 'bodyweight'),
  ex('plate_press', 'Plate Squeeze Press', 'Chest', 'Plate'),

  // ---- Back --------------------------------------------------------------------
  ex('seated_cable_row', 'Seated Cable Row', 'Back', 'Cable'),
  ex('pendlay_row', 'Pendlay Row', 'Back', 'Barbell'),
  ex('t_bar_row', 'T-Bar Row', 'Back', 'Barbell'),
  ex('seal_row', 'Seal Row', 'Back', 'Barbell'),
  ex('meadows_row', 'Meadows Row', 'Back', 'Barbell', 'weight', { lr: true, per: 'per arm' }),
  ex('kroc_row', 'Kroc Row', 'Back', 'Dumbbell', 'weight', { lr: true, per: 'per arm' }),
  ex('machine_row', 'Machine Row', 'Back', 'Machine'),
  ex('inverted_row', 'Inverted Row', 'Back', 'Bodyweight', 'bodyweight'),
  ex('close_grip_pulldown', 'Close-Grip Lat Pulldown', 'Back', 'Cable'),
  ex('straight_arm_pulldown', 'Straight-Arm Pulldown', 'Back', 'Cable'),
  ex('db_pullover', 'Dumbbell Pullover', 'Back', 'Dumbbell'),
  ex('neutral_pull_up', 'Neutral-Grip Pull-Up', 'Back', 'Bodyweight', 'bodyweight'),
  ex('rack_pull', 'Rack Pull', 'Back', 'Barbell', 'weight', { inc: LOWER }),
  ex('bb_shrug', 'Barbell Shrug', 'Back', 'Barbell'),
  ex('renegade_row', 'Renegade Row', 'Back', 'Dumbbell'),

  // ---- Shoulders ---------------------------------------------------------------
  ex('arnold_press', 'Arnold Press', 'Shoulders', 'Dumbbell'),
  ex('machine_shoulder_press', 'Machine Shoulder Press', 'Shoulders', 'Machine'),
  ex('landmine_press', 'Landmine Press', 'Shoulders', 'Barbell', 'weight', { lr: true, per: 'per arm' }),
  ex('z_press', 'Z Press', 'Shoulders', 'Barbell'),
  ex('cable_lateral_raise', 'Cable Lateral Raise', 'Shoulders', 'Cable', 'weight', { lr: true, per: 'per arm' }),
  ex('front_raise', 'Front Raise', 'Shoulders', 'Dumbbell'),
  ex('upright_row', 'Upright Row', 'Shoulders', 'Barbell'),
  ex('reverse_pec_deck', 'Reverse Pec Deck', 'Shoulders', 'Machine'),
  ex('y_raise', 'Incline Y-Raise', 'Shoulders', 'Dumbbell'),
  ex('band_pull_apart', 'Band Pull-Apart', 'Shoulders', 'Band', 'bodyweight'),
  ex('pike_push_up', 'Pike Push-Up', 'Shoulders', 'Bodyweight', 'bodyweight'),
  ex('handstand_push_up', 'Handstand Push-Up', 'Shoulders', 'Bodyweight', 'bodyweight'),

  // ---- Arms --------------------------------------------------------------------
  ex('ez_curl', 'EZ-Bar Curl', 'Biceps', 'Barbell'),
  ex('incline_db_curl', 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell'),
  ex('preacher_curl', 'Preacher Curl', 'Biceps', 'Barbell'),
  ex('cable_curl', 'Cable Curl', 'Biceps', 'Cable'),
  ex('bayesian_curl', 'Bayesian Cable Curl', 'Biceps', 'Cable', 'weight', { lr: true, per: 'per arm' }),
  ex('concentration_curl', 'Concentration Curl', 'Biceps', 'Dumbbell', 'weight', { lr: true, per: 'per arm' }),
  ex('spider_curl', 'Spider Curl', 'Biceps', 'Dumbbell'),
  ex('cross_body_hammer', 'Cross-Body Hammer Curl', 'Biceps', 'Dumbbell'),
  ex('rope_pushdown', 'Rope Pushdown', 'Triceps', 'Cable'),
  ex('db_overhead_ext', 'Dumbbell Overhead Extension', 'Triceps', 'Dumbbell'),
  ex('db_skull_crusher', 'Dumbbell Skull Crusher', 'Triceps', 'Dumbbell'),
  ex('triceps_kickback', 'Triceps Kickback', 'Triceps', 'Dumbbell', 'weight', { lr: true, per: 'per arm' }),
  ex('tate_press', 'Tate Press', 'Triceps', 'Dumbbell'),
  ex('diamond_push_up', 'Diamond Push-Up', 'Triceps', 'Bodyweight', 'bodyweight'),
  ex('bench_dip', 'Bench Dip', 'Triceps', 'Bodyweight', 'bodyweight'),
  ex('wrist_curl', 'Wrist Curl', 'Forearms', 'Barbell'),
  ex('reverse_wrist_curl', 'Reverse Wrist Curl', 'Forearms', 'Barbell'),
  ex('reverse_curl', 'Reverse Curl', 'Forearms', 'Barbell'),
  ex('plate_pinch', 'Plate Pinch', 'Forearms', 'Plate', 'time'),
  ex('dead_hang', 'Dead Hang', 'Forearms', 'Bodyweight', 'time', { kind: 'none' }),

  // ---- Legs --------------------------------------------------------------------
  ex('hack_squat', 'Hack Squat', 'Quads', 'Machine', 'weight', { inc: LOWER }),
  ex('belt_squat', 'Belt Squat', 'Quads', 'Machine', 'weight', { inc: LOWER }),
  ex('leg_extension', 'Leg Extension', 'Quads', 'Machine'),
  ex('safety_bar_squat', 'Safety-Bar Squat', 'Quads', 'Barbell', 'weight', { inc: LOWER }),
  ex('pause_squat', 'Pause Squat', 'Quads', 'Barbell', 'weight', { inc: LOWER }),
  ex('box_squat', 'Box Squat', 'Quads', 'Barbell', 'weight', { inc: LOWER }),
  ex('split_squat', 'Split Squat', 'Quads', 'Dumbbell', 'weight', { lr: true, per: 'per leg' }),
  ex('reverse_lunge', 'Reverse Lunge', 'Quads', 'Dumbbell', 'weight', { lr: true, per: 'per leg' }),
  ex('lateral_lunge', 'Lateral Lunge', 'Quads', 'Dumbbell', 'weight', { lr: true, per: 'per leg' }),
  ex('pistol_squat', 'Pistol Squat', 'Quads', 'Bodyweight', 'bodyweight', { lr: true, per: 'per leg' }),
  ex('sissy_squat', 'Sissy Squat', 'Quads', 'Bodyweight', 'bodyweight'),
  ex('air_squat', 'Bodyweight Squat', 'Quads', 'Bodyweight', 'bodyweight'),
  ex('jump_squat', 'Jump Squat', 'Quads', 'Bodyweight', 'bodyweight', { kind: 'none' }),
  ex('wall_sit', 'Wall Sit', 'Quads', 'Bodyweight', 'time', { kind: 'none' }),
  ex('sled_drag', 'Backward Sled Drag', 'Quads', 'Sled', 'time'),
  ex('lying_leg_curl', 'Lying Leg Curl', 'Hamstrings', 'Machine'),
  ex('seated_leg_curl', 'Seated Leg Curl', 'Hamstrings', 'Machine'),
  ex('db_rdl', 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell'),
  ex('sl_db_rdl', 'Single-Leg Dumbbell RDL', 'Hamstrings', 'Dumbbell', 'weight', { lr: true, per: 'per leg' }),
  ex('stiff_leg_deadlift', 'Stiff-Leg Deadlift', 'Hamstrings', 'Barbell', 'weight', { inc: LOWER }),
  ex('sumo_deadlift', 'Sumo Deadlift', 'Hamstrings', 'Barbell', 'weight', { inc: LOWER }),
  ex('glute_ham_raise', 'Glute-Ham Raise', 'Hamstrings', 'Bodyweight', 'bodyweight'),
  ex('ball_leg_curl', 'Stability-Ball Leg Curl', 'Hamstrings', 'Bodyweight', 'bodyweight'),
  ex('glute_bridge', 'Glute Bridge', 'Glutes', 'Bodyweight', 'bodyweight'),
  ex('sl_hip_thrust', 'Single-Leg Hip Thrust', 'Glutes', 'Bodyweight', 'bodyweight', { lr: true, per: 'per leg' }),
  ex('cable_pull_through', 'Cable Pull-Through', 'Glutes', 'Cable'),
  ex('cable_kickback', 'Cable Glute Kickback', 'Glutes', 'Cable', 'weight', { lr: true, per: 'per leg' }),
  ex('hip_abduction', 'Hip Abduction Machine', 'Glutes', 'Machine'),
  ex('reverse_hyper', 'Reverse Hyper', 'Glutes', 'Machine'),
  ex('seated_calf_raise', 'Seated Calf Raise', 'Calves', 'Machine'),
  ex('sl_calf_raise', 'Single-Leg Calf Raise', 'Calves', 'Dumbbell', 'weight', { lr: true, per: 'per leg' }),
  ex('leg_press_calf_raise', 'Leg-Press Calf Raise', 'Calves', 'Machine'),
  ex('tibialis_raise', 'Tibialis Raise', 'Calves', 'Bodyweight', 'bodyweight'),

  // ---- Core --------------------------------------------------------------------
  ex('side_plank', 'Side Plank', 'Core', 'Bodyweight', 'time', { per: 'per side' }),
  ex('hollow_hold', 'Hollow Hold', 'Core', 'Bodyweight', 'time'),
  ex('copenhagen_plank', 'Copenhagen Plank', 'Core', 'Bodyweight', 'time', { per: 'per side' }),
  ex('l_sit', 'L-Sit', 'Core', 'Bodyweight', 'time', { kind: 'none' }),
  ex('dead_bug', 'Dead Bug', 'Core', 'Bodyweight', 'bodyweight'),
  ex('bird_dog', 'Bird Dog', 'Core', 'Bodyweight', 'bodyweight'),
  ex('crunch', 'Crunch', 'Core', 'Bodyweight', 'bodyweight'),
  ex('bicycle_crunch', 'Bicycle Crunch', 'Core', 'Bodyweight', 'bodyweight'),
  ex('decline_sit_up', 'Decline Sit-Up', 'Core', 'Bodyweight', 'bodyweight'),
  ex('russian_twist', 'Russian Twist', 'Core', 'Bodyweight', 'bodyweight'),
  ex('toes_to_bar', 'Toes-to-Bar', 'Core', 'Bodyweight', 'bodyweight'),
  ex('mountain_climber', 'Mountain Climber', 'Core', 'Bodyweight', 'bodyweight', { kind: 'none' }),
  ex('cable_crunch', 'Cable Crunch', 'Core', 'Cable'),
  ex('woodchop', 'Cable Woodchop', 'Core', 'Cable', 'weight', { lr: true, per: 'per side' }),
  ex('landmine_rotation', 'Landmine Rotation', 'Core', 'Barbell'),
  ex('suitcase_carry', 'Suitcase Carry', 'Core', 'Dumbbell', 'time', { per: 'per side' }),
  ex('rotational_throw', 'Rotational Med-Ball Throw', 'Core', 'Med ball', 'bodyweight', { lr: true, per: 'per side' }),
  ex('neck_harness', 'Neck Harness Extension', 'Neck', 'Harness'),

  // ---- Full body, power and conditioning --------------------------------------
  ex('hang_clean', 'Hang Power Clean', 'Full body', 'Barbell'),
  ex('push_jerk', 'Push Jerk', 'Full body', 'Barbell'),
  ex('db_snatch', 'Dumbbell Snatch', 'Full body', 'Dumbbell', 'weight', { lr: true, per: 'per arm' }),
  ex('kb_snatch', 'Kettlebell Snatch', 'Full body', 'Kettlebell', 'weight', { lr: true, per: 'per arm' }),
  ex('kb_clean_press', 'Kettlebell Clean and Press', 'Full body', 'Kettlebell', 'weight', { lr: true, per: 'per arm' }),
  ex('turkish_get_up', 'Turkish Get-Up', 'Full body', 'Kettlebell', 'weight', { lr: true, per: 'per side' }),
  ex('db_thruster', 'Dumbbell Thruster', 'Full body', 'Dumbbell'),
  ex('trap_bar_carry', 'Trap-Bar Carry', 'Full body', 'Barbell', 'time'),
  ex('sled_push', 'Sled Push', 'Full body', 'Sled', 'time'),
  ex('burpee', 'Burpee', 'Full body', 'Bodyweight', 'bodyweight', { kind: 'none' }),
  ex('med_ball_slam', 'Med-Ball Slam', 'Full body', 'Med ball', 'bodyweight'),
  ex('wall_ball', 'Wall Ball', 'Full body', 'Med ball', 'bodyweight'),
  ex('depth_jump', 'Depth Jump', 'Full body', 'Box', 'bodyweight'),
  ex('skater_jump', 'Skater Jump', 'Full body', 'Bodyweight', 'bodyweight', { kind: 'none' }),
  ex('battle_ropes', 'Battle Ropes', 'Full body', 'Rope', 'time'),
  ex('jump_rope', 'Jump Rope', 'Full body', 'Rope', 'time'),
  ex('bear_crawl', 'Bear Crawl', 'Full body', 'Bodyweight', 'time', { kind: 'none' }),
];

// ---- Cardio --------------------------------------------------------------------
// A session is a list of [seconds, intensity] blocks, intensity e easy, z steady (Zone 2),
// t tempo, h hard, s all-out. Types with `minutes` can be stretched: build(minutes) makes
// the blocks and `choices` are the lengths offered. 'custom' is built from the block's own
// warm / rounds / work / rest / effort / cool fields.
const rounds = (n, ...pair) => Array.from({ length: n }, () => pair).flat();

export const CARDIO = {
  z2: {
    name: 'Zone 2',
    minutes: 20,
    choices: [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90],
    how: (m) => `${m} minutes steady on a bike, rower, or incline treadmill walk.`,
    cues: ['Keep a pace where you can still talk in full sentences.', 'That’s about 60–70% of your max heart rate.'],
    build: (m) => [[m * 60, 'z']],
  },
  recovery: {
    name: 'Easy recovery',
    minutes: 20,
    choices: [10, 15, 20, 25, 30, 40, 45],
    how: (m) => `${m} minutes very easy: spin, walk, or row with almost no effort.`,
    cues: ['Easier than Zone 2. You could breathe through your nose the whole time.', 'This is for blood flow and recovery. Keep it easy even if you feel good.'],
    build: (m) => [[m * 60, 'e']],
  },
  tempo: {
    name: 'Tempo',
    minutes: 30,
    choices: [20, 25, 30, 35, 40, 45, 50, 60],
    how: (m) => `5 minutes easy, ${m - 10} minutes comfortably hard, then 5 minutes easy.`,
    cues: ['Comfortably hard: you can say a few words at a time. About 80–85% of your max heart rate.', 'Hold an even pace. If you fade near the end, start a little easier next time.'],
    build: (m) => [[300, 'e'], [(m - 10) * 60, 't'], [300, 'e']],
  },
  threshold: {
    name: 'Threshold intervals',
    how: '5 minutes easy, then 3 rounds of 8 minutes at tempo and 2 minutes easy, then 5 minutes easy.',
    cues: ['Tempo pace: comfortably hard, about 80–85% of your max heart rate.', 'The 2 easy minutes let you hold that pace for 24 minutes in total.'],
    blocks: [[300, 'e'], ...rounds(3, [480, 't'], [120, 'e']), [300, 'e']],
  },
  hills: {
    name: 'Hill repeats',
    how: '5 minutes easy, then 6 rounds of 1 minute hard uphill and 2 minutes easy, then 5 minutes easy.',
    cues: ['On a treadmill, raise the incline to 6–8% for the hard minutes.', 'Drive your knees and arms. Hard is about 85–90% of your max heart rate.'],
    blocks: [[300, 'e'], ...rounds(6, [60, 'h'], [120, 'e']), [300, 'e']],
  },
  pyramid: {
    name: 'Pyramid',
    how: '5 minutes easy, then hard for 1, 2, 3, 2 and 1 minutes with the same time easy after each, then 3 more minutes easy.',
    cues: ['Pace the 3-minute effort so you can still finish the last two.', 'Hard is about 85–90% of your max heart rate.'],
    blocks: [[300, 'e'], [60, 'h'], [60, 'e'], [120, 'h'], [120, 'e'], [180, 'h'], [180, 'e'], [120, 'h'], [120, 'e'], [60, 'h'], [240, 'e']],
  },
  hiit: {
    name: '30/30 intervals',
    how: '3 minutes easy, then 10 rounds of 30 seconds hard and 30 seconds easy, then 2 minutes easy.',
    cues: ['Hard, not all-out: you should be able to repeat it 10 times.', 'Good on an air bike, rower, or ski erg.'],
    blocks: [[180, 'e'], ...rounds(10, [30, 'h'], [30, 'e']), [120, 'e']],
  },
  tabata: {
    name: 'Tabata',
    how: '5 minutes easy, then 8 rounds of 20 seconds all-out and 10 seconds easy, then 5 minutes easy.',
    cues: ['Only 4 minutes of work, so make every 20 seconds count.', 'Best on a bike or air bike, where you can go flat out safely.'],
    blocks: [[300, 'e'], ...rounds(8, [20, 's'], [10, 'e']), [300, 'e']],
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
  custom: {
    name: 'Custom intervals',
    cues: ['Set your own warm-up, rounds, work, rest and cool-down in the Plan tab.'],
  },
};

export const CUSTOM_CARDIO = { warm: 5, rounds: 8, work: 30, rest: 90, effort: 'h', cool: 5 };
export const EFFORTS = { t: 'tempo', h: 'hard', s: 'all-out' };

/** Where the cardio happens. Optional: without one, a type's own wording is used. */
export const MACHINES = {
  bike: { name: 'Bike', go: 'Get on the bike' },
  rower: { name: 'Rower', go: 'Get on the rower' },
  treadmill: { name: 'Treadmill', go: 'Get on the treadmill' },
  walk: { name: 'Incline walk', go: 'Set the treadmill incline' },
  run: { name: 'Run outside', go: 'Head out for your run' },
  airbike: { name: 'Air bike', go: 'Get on the air bike' },
  elliptical: { name: 'Elliptical', go: 'Get on the elliptical' },
  stairs: { name: 'Stair climber', go: 'Get on the stair climber' },
  ski: { name: 'Ski erg', go: 'Get on the ski erg' },
  swim: { name: 'Swim', go: 'Get in the pool' },
  rope: { name: 'Jump rope', go: 'Grab your jump rope' },
};

const num = (v, lo, hi, dflt) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : dflt;
};

/** "30 seconds", "4 minutes", "1:30" */
export function spanText(sec) {
  if (sec < 60) return `${sec} seconds`;
  if (sec % 60) return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  return `${sec / 60} minute${sec === 60 ? '' : 's'}`;
}

/**
 * A cardio block, worked out: { type, name, how, cues, blocks, minutes, machine, go, total }.
 * Unknown types fall back to Zone 2, as before.
 */
export function cardioFor(blk = {}) {
  const type = CARDIO[blk.type] ? blk.type : 'z2';
  const c = CARDIO[type];
  const machine = MACHINES[blk.machine] ?? null;
  let blocks;
  let how;
  let minutes = null;
  if (type === 'custom') {
    const d = CUSTOM_CARDIO;
    const o = {
      warm: num(blk.warm, 0, 30, d.warm), rounds: Math.round(num(blk.rounds, 1, 40, d.rounds)),
      work: num(blk.work, 5, 900, d.work), rest: num(blk.rest, 0, 900, d.rest),
      effort: EFFORTS[blk.effort] ? blk.effort : d.effort, cool: num(blk.cool, 0, 30, d.cool),
    };
    blocks = [];
    for (const [sec, k] of [[o.warm * 60, 'e'], ...rounds(o.rounds, [o.work, o.effort], [o.rest, 'e']), [o.cool * 60, 'e']]) {
      if (!sec) continue;
      const prev = blocks[blocks.length - 1];
      if (prev && prev[1] === k && k === 'e') prev[0] += sec;
      else blocks.push([sec, k]);
    }
    how = `${o.warm ? `${o.warm} minutes easy, then ` : ''}${o.rounds} rounds of ${spanText(o.work)} ${EFFORTS[o.effort]}${o.rest ? ` and ${spanText(o.rest)} easy` : ''}${o.cool ? `, then ${o.cool} minutes easy` : ''}.`;
  } else if (c.build) {
    minutes = Math.round(num(blk.minutes, type === 'tempo' ? 15 : 5, 240, c.minutes));
    blocks = c.build(minutes);
    how = c.how(minutes);
  } else {
    blocks = c.blocks;
    how = c.how;
  }
  const total = blocks.reduce((n, x) => n + x[0], 0);
  return { type, name: c.name, how, cues: c.cues, blocks, minutes, machine, go: machine?.go ?? 'Get on the bike or rower', total };
}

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
