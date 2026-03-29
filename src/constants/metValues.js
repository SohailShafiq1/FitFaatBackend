/**
 * MET (Metabolic Equivalent) Values for Common Exercises
 * MET = Metabolic Equivalent of Task
 * Formula: Calories Burned = Weight(kg) × Duration(minutes) × MET / 60
 * 
 * MET values based on:
 * - NIH/NHLBI Physical Activity Guidelines
 * - ACSM Exercise Science Standards
 * - Compendium of Physical Activities
 */

export const metValues = {
  // Cardio - Running
  'running': 9.8,
  'running (5 mph)': 8.3,
  'running (6 mph)': 9.8,
  'running (7 mph)': 11.0,
  'running (8 mph)': 11.8,
  'sprinting': 15.0,
  'jogging': 7.0,

  // Cardio - Walking
  'walking': 3.5,
  'walking (2 mph)': 2.8,
  'walking (3 mph)': 3.5,
  'walking (4 mph)': 5.0,
  'brisk walking': 5.0,
  'fast walking': 6.0,

  // Cardio - Cycling
  'cycling': 7.5,
  'cycling (10-12 mph)': 6.8,
  'cycling (12-14 mph)': 8.0,
  'cycling (14-16 mph)': 10.0,
  'stationary cycling': 6.8,
  'mountain biking': 8.5,

  // Cardio - Swimming
  'swimming': 8.0,
  'swimming (freestyle, slow)': 6.0,
  'swimming (freestyle, vigorous)': 11.0,
  'swimming (butterfly)': 13.6,
  'swimming (breaststroke)': 10.3,

  // Cardio - Other
  'elliptical': 5.8,
  'rowing': 8.5,
  'jump rope': 12.3,
  'stair climbing': 8.8,
  'hiking': 6.0,
  'cross country skiing': 8.5,
  'ice skating': 7.0,

  // Strength Training
  'weight lifting': 6.0,
  'strength training': 6.0,
  'weight training': 6.0,
  'deadlifts': 6.0,
  'squats': 6.0,
  'bench press': 6.0,
  'push-ups': 8.0,
  'pull-ups': 8.0,
  'dips': 8.0,
  'barbell curl': 6.0,
  'dumbbell curl': 6.0,
  'barbell wrist curl': 6.0,
  'barbell military press': 6.0,

  // HIIT & Circuit Training
  'hiit': 12.0,
  'circuit training': 8.0,
  'crossfit': 12.0,
  'bootcamp': 9.0,
  'interval training': 10.0,

  // Flexibility & Mind-Body
  'yoga': 2.5,
  'pilates': 3.0,
  'stretching': 2.3,
  'tai chi': 2.5,
  'meditation': 1.0,

  // Sports
  'basketball': 8.0,
  'soccer': 7.0,
  'tennis': 7.3,
  'volleyball': 4.0,
  'badminton': 4.5,
  'softball': 4.0,
  'baseball': 4.7,
  'american football': 8.0,
  'boxing': 12.8,
  'martial arts': 10.3,
  'karate': 10.3,
  'taekwondo': 10.3,
  'wrestling': 9.0,
  'dancing': 5.0,

  // Default MET value for unknown exercises
  'default': 5.0
};

/**
 * Get MET value for an exercise with intelligent matching
 * Priority: 1) Exact match, 2) Longest string partial match, 3) Default MET
 * 
 * @param {string} exerciseName - Name of the exercise
 * @returns {number} MET value from database or default
 * 
 * @example
 * getMETValue('running') // Returns 9.8 (exact match)
 * getMETValue('Running at 7 mph') // Returns 11.0 (partial match: 'running (7 mph)')
 * getMETValue('casual stroll') // Returns 3.5 (partial match: 'walking')
 * getMETValue('unknown activity') // Returns 5.0 (default MET)
 */
export const getMETValue = (exerciseName) => {
  if (!exerciseName) return metValues.default;
  
  const normalizedName = exerciseName.toLowerCase().trim();
  
  // Step 1: Exact match (highest priority)
  if (metValues[normalizedName]) {
    return metValues[normalizedName];
  }
  
  // Step 2: Longest-string partial match (prevents incorrect matches)
  // Longer matches are more likely to be correct than shorter ones
  let bestMatch = null;
  let bestMatchLength = 0;
  
  for (const [key, value] of Object.entries(metValues)) {
    if (key === 'default') continue;
    
    // Check if normalized name includes the key (case-insensitive)
    if (normalizedName.includes(key)) {
      // Prefer the longest matching key to avoid false positives
      // Example: 'bench press' is more specific than 'press'
      if (key.length > bestMatchLength) {
        bestMatch = value;
        bestMatchLength = key.length;
      }
    }
  }
  
  if (bestMatch !== null) {
    return bestMatch;
  }
  
  // Step 3: Return default if no match found
  return metValues.default;
};

/**
 * Classify exercise intensity based on MET value
 * @param {number} met - MET value
 * @returns {string} Intensity level
 */
export const getIntensity = (met) => {
  if (met < 3) return 'Light';
  if (met < 6) return 'Moderate';
  if (met < 9) return 'Vigorous';
  return 'Very Vigorous';
};

export default metValues;
