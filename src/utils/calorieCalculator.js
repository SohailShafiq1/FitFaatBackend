import { getMETValue, getIntensity } from '../constants/metValues.js';

/**
 * Calculate calories burned during an exercise
 * Formula: (MET × 3.5 × Weight(kg) / 200) × Duration(minutes)
 * Based on standard exercise physiology calculations
 * 
 * @param {number} weightKg - User's weight in kg
 * @param {number} durationSeconds - Exercise duration in seconds
 * @param {string} exerciseName - Name of the exercise
 * @returns {Object} { calories, fatBurn, intensity, met, durationMinutes }
 */
export const calculateCaloriesBurned = (weightKg, durationSeconds, exerciseName) => {
  try {
    if (!weightKg || weightKg <= 0) {
      throw new Error('Valid weight is required to calculate calories');
    }
    
    if (!durationSeconds || durationSeconds <= 0) {
      throw new Error('Valid duration is required to calculate calories');
    }

    // Convert seconds to minutes with floating point precision
    const durationMinutes = durationSeconds / 60;
    
    // Get MET value for the exercise
    const met = getMETValue(exerciseName);
    
    // Calculate calories burned using standard MET formula
    // Formula: (MET × 3.5 × Weight(kg) / 200) × Duration(minutes)
    const caloriesExact = (met * 3.5 * weightKg / 200) * durationMinutes;
    const calories = Math.round(caloriesExact);
    
    // Get intensity level
    const intensity = getIntensity(met);
    
    // Calculate fat burn (approximately 50-60% of calories from fat during moderate exercise)
    // For cardio: 60%, for strength: 30%
    const isCardo = met > 6;
    const fatBurnPercentage = isCardo ? 0.6 : 0.3;
    const fatBurnGrams = Math.round((calories * fatBurnPercentage) / 9); // 9 kcal per gram of fat
    
    return {
      calories,
      fatBurnGrams,
      fatBurnPercentage: Math.round(fatBurnPercentage * 100),
      intensity,
      met,
      durationMinutes: Math.round(durationMinutes * 10) / 10
    };
  } catch (error) {
    console.error('Error calculating calories:', error);
    throw error;
  }
};

/**
 * Format calorie data for response
 * @param {Object} calorieData - Calorie calculation result
 * @returns {string} Formatted string for display
 */
export const formatCalorieInfo = (calorieData) => {
  return `${calorieData.calories} kcal • ${calorieData.intensity} Intensity • ~${calorieData.fatBurnGrams}g fat`;
};

/**
 * Get calorie burn recommendation based on exercise
 * @param {number} calories - Calories burned
 * @returns {string} Motivational message
 */
export const getCalorieMessage = (calories) => {
  if (calories < 50) return '🔥 Light burn';
  if (calories < 150) return '🔥 Good burn';
  if (calories < 300) return '🔥🔥 Great burn';
  if (calories < 500) return '🔥🔥🔥 Excellent burn';
  return '🔥🔥🔥🔥 Amazing burn!';
};

/**
 * Calculate Relative Perceived Exertion (RPE) based on exercise characteristics
 * RPE scale: 1-10 (1=very light, 10=maximum effort)
 * Considers intensity, duration, and comparison to historical averages
 * 
 * @param {Object} options - Configuration object
 * @param {number} options.met - MET value of the exercise
 * @param {number} options.durationSeconds - Exercise duration in seconds
 * @param {number} [options.userAge] - User's age in years (optional, for age-based adjustment)
 * @param {number} [options.historicalAverageDurationSeconds] - User's average duration for this exercise (optional)
 * @returns {Object} { rpe, rpeScale, factors }
 */
export const calculateRPE = (options) => {
  const {
    met,
    durationSeconds,
    userAge = null,
    historicalAverageDurationSeconds = null
  } = options;

  if (!met || met <= 0 || !durationSeconds || durationSeconds <= 0) {
    throw new Error('MET and durationSeconds are required to calculate RPE');
  }

  // Base RPE from MET intensity (MET scale: 1-15+)
  // Linear mapping: MET 1-3 = RPE 1-2, MET 3-6 = RPE 2-4, MET 6-9 = RPE 5-7, MET 9+ = RPE 8-10
  const baseRPE = Math.min(10, Math.max(1, (met / 1.5)));

  // Duration factor: longer exercises feel harder
  // Every 15 minutes adds ~0.5 RPE (up to max 10)
  const durationMinutes = durationSeconds / 60;
  const durationFactor = Math.min(2, durationMinutes / 30);

  // Fatigue factor: if duration exceeds historical average, RPE increases
  let fatigeFactor = 0;
  if (historicalAverageDurationSeconds && historicalAverageDurationSeconds > 0) {
    const durationRatio = durationSeconds / historicalAverageDurationSeconds;
    // If exercise is 20% longer than average, RPE increases by ~0.5-1
    fatigeFactor = Math.max(0, (durationRatio - 1) * 2);
  }

  // Age adjustment: older individuals may perceive higher RPE at same intensity
  let ageAdjustment = 0;
  if (userAge && userAge > 30) {
    // Each 10 years after 30 adds ~0.1 to RPE
    ageAdjustment = (userAge - 30) / 100;
  }

  // Calculate final RPE (capped at 10)
  const rpe = Math.min(
    10,
    Math.max(1, baseRPE + durationFactor + fatigeFactor + ageAdjustment)
  );
  const rpeRounded = Math.round(rpe * 2) / 2; // Round to nearest 0.5

  return {
    rpe: rpeRounded,
    rpeScale: describeRPE(rpeRounded),
    factors: {
      intensity: baseRPE.toFixed(1),
      duration: durationFactor.toFixed(1),
      fatigue: fatigeFactor.toFixed(1),
      ageAdjustment: ageAdjustment.toFixed(2)
    },
    durationMinutes: Math.round(durationMinutes * 10) / 10
  };
};

/**
 * Describe RPE value in human-readable terms
 * @param {number} rpe - RPE value (1-10)
 * @returns {string} Description of RPE level
 * @private
 */
const describeRPE = (rpe) => {
  if (rpe <= 1.5) return 'Very Light';
  if (rpe <= 3) return 'Light';
  if (rpe <= 5) return 'Moderate';
  if (rpe <= 7) return 'Vigorous';
  if (rpe <= 9) return 'Very Vigorous';
  return 'Maximum';
};

export default calculateCaloriesBurned;
