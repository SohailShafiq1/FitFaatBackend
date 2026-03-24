import DailyLog from '../models/DailyLog.js';
import User from '../models/User.js';
import WeeklyTracking from '../models/WeeklyTracking.js';
import { updateUserStreak, getStreakMessage } from '../utils/streakHelper.js';

// Helper function to adjust calories by level
// Level 1: -20%, Level 2: -10%, Level 3: 0%, Level 4: +10%, Level 5: +20%
const adjustCaloriesByLevel = (baseCalories, level) => {
  const adjustments = {
    1: -0.2,
    2: -0.1,
    3: 0,
    4: 0.1,
    5: 0.2
  };
  return Math.round(baseCalories * (1 + (adjustments[level] || 0)));
};

// Create a 7-day tracking plan
export const createWeeklyPlan = async (req, res) => {
  try {
    const { userId, baseTargetCalories, baseTargetHydration, startDate } = req.body;
    console.log('[createWeeklyPlan] Request:', { userId, baseTargetCalories, baseTargetHydration, startDate });

    // Validate input
    if (!userId || !baseTargetCalories || !baseTargetHydration || !startDate) {
      console.log('[createWeeklyPlan] Missing required fields');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: userId, baseTargetCalories, baseTargetHydration, startDate'
      });
    }

    // Calculate week dates
    const weekStart = new Date(startDate);
    weekStart.setHours(0, 0, 0, 0);
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    console.log('[createWeeklyPlan] Creating 7 daily logs...');

    // Create 7 daily logs
    const dailyLogs = [];
    for (let day = 1; day <= 7; day++) {
      const logDate = new Date(weekStart);
      logDate.setDate(logDate.getDate() + (day - 1));

      const dailyLog = new DailyLog({
        userId,
        dayNumber: day,
        date: logDate.toISOString().split('T')[0],
        targetCalories: baseTargetCalories,
        achievedCalories: 0,
        calorieLevel: 3, // Default to level 3 (no adjustment)
        targetHydration: baseTargetHydration,
        achievedHydration: 0,
        meals: [],
        status: day === 1 ? 'active' : 'locked', // Only day 1 is active initially
        lock: false, // Lock field set to false by default
        isCompleted: false,
        completionPercentage: 0,
        calorieCompletionPercentage: 0,
        hydrationCompletionPercentage: 0,
        performanceRating: 'not-started',
        calorieSurplus: 0
      });

      const savedLog = await dailyLog.save();
      dailyLogs.push(savedLog._id);
    }

    console.log('[createWeeklyPlan] Daily logs created:', dailyLogs.length);

    // Create weekly tracking document
    const weeklyTracking = new WeeklyTracking({
      userId,
      weekStartDate: weekStart,
      weekEndDate: weekEnd,
      baseTargetCalories,
      baseTargetHydration,
      dailyLogs: dailyLogs,
      status: 'active'
    });

    const savedWeekly = await weeklyTracking.save();
    console.log('[createWeeklyPlan] Weekly tracking created:', savedWeekly._id);

    res.status(201).json({
      success: true,
      message: 'Weekly plan created successfully',
      data: {
        weeklyTrackingId: savedWeekly._id,
        dailyLogs: dailyLogs,
        weekStart: weekStart.toISOString().split('T')[0],
        weekEnd: weekEnd.toISOString().split('T')[0]
      }
    });
  } catch (error) {
    console.error('[createWeeklyPlan] ERROR:', error.message, error.stack);
    res.status(500).json({
      success: false,
      message: 'Error creating weekly plan',
      error: error.message
    });
  }
};

// Get daily log details
export const getDailyLog = async (req, res) => {
  try {
    const { dayId } = req.params;

    const dailyLog = await DailyLog.findById(dayId);
    if (!dailyLog) {
      return res.status(404).json({
        success: false,
        message: 'Daily log not found'
      });
    }

    res.status(200).json({
      success: true,
      data: dailyLog
    });
  } catch (error) {
    console.error('Error fetching daily log:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching daily log',
      error: error.message
    });
  }
};

// Add meal to daily log
export const addMeal = async (req, res) => {
  try {
    const { dayId } = req.params;
    const { foodName, quantity, unit, calories, protein, carbs, fats, notes } = req.body;

    console.log('[addMeal] Request received - dayId:', dayId);
    console.log('[addMeal] Request body:', { foodName, quantity, unit, calories });

    // Validate input
    if (!foodName || quantity === undefined || !unit || calories === undefined) {
      console.log('[addMeal] Missing required fields');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: foodName, quantity, unit, calories'
      });
    }

    const dailyLog = await DailyLog.findById(dayId);
    console.log('[addMeal] Daily log found:', dailyLog ? 'Yes' : 'No');
    
    if (!dailyLog) {
      console.log('[addMeal] Daily log not found for dayId:', dayId);
      return res.status(404).json({
        success: false,
        message: 'Daily log not found'
      });
    }

    // Check if this daily log belongs to an active weekly tracking
    const weeklyTracking = await WeeklyTracking.findOne({
      dailyLogs: dayId,
      status: 'active'
    });

    if (!weeklyTracking) {
      console.log('[addMeal] Daily log does not belong to an active weekly cycle');
      return res.status(410).json({
        success: false,
        message: 'This day belongs to an old/completed cycle. Please refresh your app to get the current cycle.',
        code: 'CYCLE_EXPIRED'
      });
    }

    // Check if day is locked
    if (dailyLog.lock) {
      return res.status(403).json({
        success: false,
        message: 'This day is locked. Cannot add meals to completed days.'
      });
    }

    // Add meal
    const meal = {
      foodName,
      quantity,
      unit,
      calories,
      protein: protein || 0,
      carbs: carbs || 0,
      fats: fats || 0,
      timestamp: new Date(),
      notes: notes || ''
    };

    dailyLog.meals.push(meal);
    dailyLog.achievedCalories += calories;

    // Save (will trigger pre-save hook for calculations)
    await dailyLog.save();

    // Update user's nutrition history
    if (dailyLog.userId) {
      const user = await User.findById(dailyLog.userId);
      if (user) {
        // Update total nutrition stats
        user.nutritionHistory.totalMealsLogged += 1;
        user.nutritionHistory.totalCaloriesConsumed += calories;
        user.nutritionHistory.totalProteinsConsumed += (protein || 0);
        user.nutritionHistory.totalCarbsConsumed += (carbs || 0);
        user.nutritionHistory.totalFatsConsumed += (fats || 0);
        user.nutritionHistory.lastUpdated = new Date();

        // Update frequent foods list
        const existingFood = user.frequentFoods.find(f => f.foodName.toLowerCase() === foodName.toLowerCase());
        if (existingFood) {
          existingFood.timesConsumed += 1;
          existingFood.lastConsumedDate = new Date();
        } else {
          user.frequentFoods.push({
            foodName,
            category: 'Custom',
            calories,
            timesConsumed: 1,
            lastConsumedDate: new Date(),
            averageCaloriesPerServing: calories
          });
        }

        // Keep only top 20 frequent foods
        if (user.frequentFoods.length > 20) {
          user.frequentFoods = user.frequentFoods
            .sort((a, b) => b.timesConsumed - a.timesConsumed)
            .slice(0, 20);
        }

        // UPDATE STREAK LOGIC
        const currentDate = new Date();
        await updateUserStreak(user, currentDate);

        await user.save();
        console.log(`[addMeal] Updated nutrition history and streak for user ${dailyLog.userId}`);
      }
    }

    // Fetch updated user for streak info in response
    const updatedUser = await User.findById(dailyLog.userId);
    const streakMessage = getStreakMessage(updatedUser?.streakData?.streakCount || 0);

    res.status(200).json({
      success: true,
      message: 'Meal added successfully',
      data: dailyLog,
      streak: {
        count: updatedUser?.streakData?.streakCount || 0,
        longest: updatedUser?.streakData?.longestStreak || 0,
        lastEntryDate: updatedUser?.streakData?.lastEntryDate || null,
        message: streakMessage
      }
    });
  } catch (error) {
    console.error('Error adding meal:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding meal',
      error: error.message
    });
  }
};

// Remove meal from daily log
export const removeMeal = async (req, res) => {
  try {
    const { dayId, mealId } = req.params;

    const dailyLog = await DailyLog.findById(dayId);
    if (!dailyLog) {
      return res.status(404).json({
        success: false,
        message: 'Daily log not found'
      });
    }

    // Check if day is locked
    if (dailyLog.lock) {
      return res.status(403).json({
        success: false,
        message: 'This day is locked. Cannot remove meals from completed days.'
      });
    }

    // Find and remove meal
    const mealIndex = dailyLog.meals.findIndex(m => m._id.toString() === mealId);
    if (mealIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Meal not found'
      });
    }

    const meal = dailyLog.meals[mealIndex];
    dailyLog.achievedCalories -= meal.calories;
    dailyLog.meals.splice(mealIndex, 1);

    // Save (will trigger pre-save hook for calculations)
    await dailyLog.save();

    // Update user's nutrition history (subtract the removed meal)
    if (dailyLog.userId) {
      const user = await User.findById(dailyLog.userId);
      if (user) {
        user.nutritionHistory.totalCaloriesConsumed -= meal.calories;
        user.nutritionHistory.totalProteinsConsumed -= (meal.protein || 0);
        user.nutritionHistory.totalCarbsConsumed -= (meal.carbs || 0);
        user.nutritionHistory.totalFatsConsumed -= (meal.fats || 0);
        user.nutritionHistory.lastUpdated = new Date();
        await user.save();
        console.log(`[removeMeal] Updated nutrition history for user ${dailyLog.userId}`);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Meal removed successfully',
      data: dailyLog
    });
  } catch (error) {
    console.error('Error removing meal:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing meal',
      error: error.message
    });
  }
};

// Add water intake to daily log
export const addWater = async (req, res) => {
  try {
    const { dayId } = req.params;
    const { amount } = req.body;

    // Validate input
    if (amount === undefined || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid water amount. Must be greater than 0'
      });
    }

    const dailyLog = await DailyLog.findById(dayId);
    if (!dailyLog) {
      return res.status(404).json({
        success: false,
        message: 'Daily log not found'
      });
    }

    // Check if this daily log belongs to an active weekly tracking
    const weeklyTracking = await WeeklyTracking.findOne({
      dailyLogs: dayId,
      status: 'active'
    });

    if (!weeklyTracking) {
      console.log('[addWater] Daily log does not belong to an active weekly cycle');
      return res.status(410).json({
        success: false,
        message: 'This day belongs to an old/completed cycle. Please refresh your app to get the current cycle.',
        code: 'CYCLE_EXPIRED'
      });
    }

    // Check if day is locked
    if (dailyLog.lock) {
      return res.status(403).json({
        success: false,
        message: 'This day is locked. Cannot add water to completed days.'
      });
    }

    // Add water intake
    const waterIntake = {
      amount, // in liters
      timestamp: new Date()
    };

    if (!dailyLog.waterIntake) {
      dailyLog.waterIntake = [];
    }
    
    dailyLog.waterIntake.push(waterIntake);
    dailyLog.achievedHydration += amount;

    // Save (will trigger pre-save hook for calculations)
    await dailyLog.save();

    // Update user's hydration history
    if (dailyLog.userId) {
      const user = await User.findById(dailyLog.userId);
      if (user) {
        user.nutritionHistory.totalHydrationConsumed = (user.nutritionHistory.totalHydrationConsumed || 0) + amount;
        user.nutritionHistory.lastUpdated = new Date();
        await user.save();
        console.log(`[addWater] Updated hydration history for user ${dailyLog.userId}`);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Water intake logged successfully',
      data: dailyLog
    });
  } catch (error) {
    console.error('Error adding water:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding water intake',
      error: error.message
    });
  }
};

// Update calorie level for the day
export const updateCalorieLevel = async (req, res) => {
  try {
    const { dayId } = req.params;
    const { calorieLevel } = req.body;

    if (calorieLevel === undefined || calorieLevel < 1 || calorieLevel > 5) {
      return res.status(400).json({
        success: false,
        message: 'Calorie level must be between 1 and 5'
      });
    }

    const dailyLog = await DailyLog.findById(dayId);
    if (!dailyLog) {
      return res.status(404).json({
        success: false,
        message: 'Daily log not found'
      });
    }

    // Update calorie level and target
    dailyLog.calorieLevel = calorieLevel;
    const baseCalories = 2000; // or get from WeeklyTracking
    dailyLog.targetCalories = adjustCaloriesByLevel(baseCalories, calorieLevel);

    await dailyLog.save();

    res.status(200).json({
      success: true,
      message: `Calorie level updated to ${calorieLevel}`,
      data: dailyLog
    });
  } catch (error) {
    console.error('Error updating calorie level:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating calorie level',
      error: error.message
    });
  }
};

// Update hydration for the day
export const updateHydration = async (req, res) => {
  try {
    const { dayId } = req.params;
    const { hydrationAmount } = req.body; // Expected in liters (L)

    if (hydrationAmount === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Hydration amount is required'
      });
    }

    const dailyLog = await DailyLog.findById(dayId);
    if (!dailyLog) {
      return res.status(404).json({
        success: false,
        message: 'Daily log not found'
      });
    }

    dailyLog.achievedHydration = hydrationAmount; // Stored in liters (L)
    await dailyLog.save();

    res.status(200).json({
      success: true,
      message: 'Hydration updated successfully',
      data: dailyLog
    });
  } catch (error) {
    console.error('Error updating hydration:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating hydration',
      error: error.message
    });
  }
};

// Complete day and unlock next day
export const completeDay = async (req, res) => {
  try {
    const { weeklyTrackingId, dayNumber } = req.body;

    if (!weeklyTrackingId || dayNumber === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: weeklyTrackingId, dayNumber'
      });
    }

    // Get weekly tracking
    const weeklyTracking = await WeeklyTracking.findById(weeklyTrackingId);
    if (!weeklyTracking) {
      return res.status(404).json({
        success: false,
        message: 'Weekly tracking not found'
      });
    }

    // Get current day's log
    const currentDayLog = await DailyLog.findById(weeklyTracking.dailyLogs[dayNumber - 1]);
    if (!currentDayLog) {
      return res.status(404).json({
        success: false,
        message: 'Daily log for current day not found'
      });
    }

    // Mark as completed and lock it
    currentDayLog.status = 'finished';
    currentDayLog.lock = true; // Lock the day
    currentDayLog.isCompleted = true;
    
    // Explicitly ensure completion percentages don't exceed 100% (backup safeguard)
    if (currentDayLog.targetCalories > 0) {
      currentDayLog.calorieCompletionPercentage = Math.min(100, Math.round(
        (currentDayLog.achievedCalories / currentDayLog.targetCalories) * 100
      ));
    }
    
    if (currentDayLog.targetHydration > 0) {
      currentDayLog.hydrationCompletionPercentage = Math.min(100, Math.round(
        (currentDayLog.achievedHydration / currentDayLog.targetHydration) * 100
      ));
    }
    
    currentDayLog.completionPercentage = Math.min(100, Math.round(
      (currentDayLog.calorieCompletionPercentage + currentDayLog.hydrationCompletionPercentage) / 2
    ));
    
    await currentDayLog.save();

    // Calculate surplus/deficit
    const calorieSurplus = currentDayLog.achievedCalories - currentDayLog.targetCalories;
    currentDayLog.calorieSurplus = calorieSurplus;

    // Unlock next day if exists
    if (dayNumber < 7) {
      const nextDayLog = await DailyLog.findById(weeklyTracking.dailyLogs[dayNumber]);
      if (nextDayLog) {
        nextDayLog.status = 'active';
        nextDayLog.lock = false; // Ensure next day is unlocked
        const newTargetCalories = Math.max(
          1200, // Minimum safe calorie level
          nextDayLog.targetCalories + calorieSurplus
        );
        nextDayLog.targetCalories = newTargetCalories;
        nextDayLog.calorieSurplus = calorieSurplus;
        await nextDayLog.save();
      }
    } else if (dayNumber === 7) {
      // Day 7 completed - create new weekly cycle
      console.log('[completeDay] Day 7 completed, creating new weekly cycle...');
      
      // First, save current week to user profile
      await saveCompletedWeekToUser(weeklyTrackingId, weeklyTracking.userId);
      
      // Create new weekly plan starting from tomorrow
      const newStartDate = new Date();
      newStartDate.setDate(newStartDate.getDate() + 1); // Start tomorrow
      
      const newWeeklyPlan = await createNewWeeklyPlanInternal(
        weeklyTracking.userId,
        weeklyTracking.baseTargetCalories,
        weeklyTracking.baseTargetHydration,
        newStartDate
      );
      
      if (newWeeklyPlan) {
        // Store new weekly tracking ID for the user
        // This will be used by the frontend to fetch the new cycle
        console.log('[completeDay] New weekly cycle created:', newWeeklyPlan.weeklyTrackingId);
        
        // Return the new weekly tracking ID so frontend can switch to it
        return res.status(200).json({
          success: true,
          message: 'Week completed! New cycle started.',
          data: {
            completedDay: currentDayLog,
            weekCompleted: true,
            newWeeklyTrackingId: newWeeklyPlan.weeklyTrackingId,
            calorieSurplus,
            weeklyStats: weeklyTracking.weeklyStats
          }
        });
      } else {
        // Failed to create new weekly plan
        console.error('[completeDay] Failed to create new weekly plan');
        return res.status(500).json({
          success: false,
          message: 'Week completed but failed to create new cycle. Please contact support.',
          data: {
            completedDay: currentDayLog,
            weekCompleted: false,
            calorieSurplus,
            weeklyStats: weeklyTracking.weeklyStats
          }
        });
      }
    }

    // Update weekly tracking stats
    const allDayLogs = await DailyLog.find({
      _id: { $in: weeklyTracking.dailyLogs }
    });

    let totalCaloriesAchieved = 0;
    let totalCaloriesTarget = 0;
    let totalHydrationAchieved = 0;
    let totalHydrationTarget = 0;
    let daysCompleted = 0;

    allDayLogs.forEach(log => {
      totalCaloriesAchieved += log.achievedCalories;
      totalCaloriesTarget += log.targetCalories;
      totalHydrationAchieved += log.achievedHydration;
      totalHydrationTarget += log.targetHydration;
      if (log.isCompleted) daysCompleted++;
    });

    weeklyTracking.weeklyStats = {
      totalCaloriesAchieved,
      totalCaloriesTarget,
      totalHydrationAchieved,
      totalHydrationTarget,
      daysCompleted,
      weeklyCompletionPercentage: Math.round((totalCaloriesAchieved / totalCaloriesTarget) * 100),
      averageDailyCompletion: daysCompleted > 0 
        ? Math.round(
            allDayLogs.reduce((sum, log) => sum + log.completionPercentage, 0) / 7
          )
        : 0
    };

    weeklyTracking.cumulativeSurplus += calorieSurplus;
    await weeklyTracking.save();

    res.status(200).json({
      success: true,
      message: 'Day completed successfully',
      data: {
        completedDay: currentDayLog,
        nextDayUnlocked: dayNumber < 7,
        calorieSurplus,
        weeklyStats: weeklyTracking.weeklyStats
      }
    });
  } catch (error) {
    console.error('Error completing day:', error);
    res.status(500).json({
      success: false,
      message: 'Error completing day',
      error: error.message
    });
  }
};

// Get weekly progress and all daily logs
export const getWeeklyProgress = async (req, res) => {
  try {
    const { weeklyTrackingId } = req.params;

    const weeklyTracking = await WeeklyTracking.findById(weeklyTrackingId).populate('dailyLogs');
    if (!weeklyTracking) {
      return res.status(404).json({
        success: false,
        message: 'Weekly tracking not found'
      });
    }

    res.status(200).json({
      success: true,
      data: weeklyTracking
    });
  } catch (error) {
    console.error('Error fetching weekly progress:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching weekly progress',
      error: error.message
    });
  }
};

// Internal function to create weekly plan (used by cycling)
const createNewWeeklyPlanInternal = async (userId, baseTargetCalories, baseTargetHydration, startDate) => {
  try {
    // Calculate week dates
    const weekStart = new Date(startDate);
    weekStart.setHours(0, 0, 0, 0);
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    // Create 7 daily logs
    const dailyLogs = [];
    for (let day = 1; day <= 7; day++) {
      const logDate = new Date(weekStart);
      logDate.setDate(logDate.getDate() + (day - 1));

      const dailyLog = new DailyLog({
        userId,
        dayNumber: day,
        date: logDate.toISOString().split('T')[0],
        targetCalories: baseTargetCalories,
        achievedCalories: 0,
        calorieLevel: 3,
        targetHydration: baseTargetHydration,
        achievedHydration: 0,
        meals: [],
        status: day === 1 ? 'active' : 'locked',
        lock: false,
        isCompleted: false,
        completionPercentage: 0,
        calorieCompletionPercentage: 0,
        hydrationCompletionPercentage: 0,
        performanceRating: 'not-started',
        calorieSurplus: 0
      });

      const savedLog = await dailyLog.save();
      dailyLogs.push(savedLog._id);
    }

    // Create weekly tracking document
    const weeklyTracking = new WeeklyTracking({
      userId,
      weekStartDate: weekStart,
      weekEndDate: weekEnd,
      baseTargetCalories,
      baseTargetHydration,
      dailyLogs: dailyLogs,
      status: 'active'
    });

    const savedWeekly = await weeklyTracking.save();
    
    // IMPORTANT: Update the User's currentWeeklyTrackingId so future logins get the correct cycle
    await User.findByIdAndUpdate(userId, {
      currentWeeklyTrackingId: savedWeekly._id
    });
    console.log('[createNewWeeklyPlanInternal] Updated User currentWeeklyTrackingId to:', savedWeekly._id);
    
    return {
      weeklyTrackingId: savedWeekly._id,
      dailyLogs: dailyLogs,
      weekStart: weekStart.toISOString().split('T')[0],
      weekEnd: weekEnd.toISOString().split('T')[0]
    };
  } catch (error) {
    console.error('[createNewWeeklyPlanInternal] ERROR:', error);
    return null;
  }
};

// Save completed week to user profile
export const saveCompletedWeekToUser = async (weeklyTrackingId, userId) => {
  try {
    const weeklyTracking = await WeeklyTracking.findById(weeklyTrackingId).populate('dailyLogs');
    
    if (!weeklyTracking || !userId) {
      console.error('Missing weeklyTracking or userId');
      return false;
    }

    // Prepare the week data to save
    const weekData = {
      weeklyTrackingId: weeklyTracking._id,
      weekStartDate: weeklyTracking.weekStartDate,
      weekEndDate: weeklyTracking.weekEndDate,
      days: weeklyTracking.dailyLogs.map(day => ({
        dayNumber: day.dayNumber,
        date: day.date,
        lock: day.lock || false,
        achievedCalories: day.achievedCalories,
        targetCalories: day.targetCalories,
        achievedHydration: day.achievedHydration,
        targetHydration: day.targetHydration,
        completionPercentage: day.completionPercentage,
        calorieCompletionPercentage: day.calorieCompletionPercentage,
        hydrationCompletionPercentage: day.hydrationCompletionPercentage,
        performanceRating: day.performanceRating,
        remarks: day.remarks
      })),
      totalCaloriesAchieved: weeklyTracking.weeklyStats?.totalCaloriesAchieved || 0,
      totalCaloriesTarget: weeklyTracking.weeklyStats?.totalCaloriesTarget || 0,
      totalHydrationAchieved: weeklyTracking.weeklyStats?.totalHydrationAchieved || 0,
      totalHydrationTarget: weeklyTracking.weeklyStats?.totalHydrationTarget || 0,
      weeklyCompletionPercentage: weeklyTracking.weeklyStats?.weeklyCompletionPercentage || 0
    };

    // Add to user's completedWeeks array
    const user = await User.findByIdAndUpdate(
      userId,
      { $push: { completedWeeks: weekData } },
      { new: true }
    );

    console.log('[saveCompletedWeekToUser] Week saved for user:', userId);
    return true;
  } catch (error) {
    console.error('[saveCompletedWeekToUser] Error:', error);
    return false;
  }
};

// Check and create new cycle if needed (handles expired/completed cycles)
export const checkAndCreateCycle = async (req, res) => {
  try {
    const { userId, weeklyTrackingId, baseTargetCalories, baseTargetHydration } = req.body;

    console.log('[checkAndCreateCycle] Request:', { userId, weeklyTrackingId, baseTargetCalories, baseTargetHydration });

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required field: userId'
      });
    }

    // Get the current weekly tracking
    let weeklyTracking = null;
    if (weeklyTrackingId) {
      weeklyTracking = await WeeklyTracking.findById(weeklyTrackingId).populate('dailyLogs');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];

    // Check if we need a new cycle
    let needsNewCycle = false;
    let reason = '';

    if (!weeklyTracking) {
      needsNewCycle = true;
      reason = 'No existing weekly tracking found';
    } else {
      // Check if all days are finished
      const allDaysFinished = weeklyTracking.dailyLogs.every(day => day.status === 'finished');
      
      // Check if the week has expired (weekEndDate is in the past)
      const weekEndDate = new Date(weeklyTracking.weekEndDate);
      weekEndDate.setHours(23, 59, 59, 999);
      const weekExpired = today > weekEndDate;
      
      // Check if 3+ days have passed since the last active day
      const activeDays = weeklyTracking.dailyLogs.filter(day => 
        day.status === 'active' || day.status === 'finished'
      );
      
      if (allDaysFinished) {
        needsNewCycle = true;
        reason = 'All 7 days completed';
        // Save current week to user profile before creating new cycle
        await saveCompletedWeekToUser(weeklyTrackingId, userId);
      } else if (weekExpired) {
        needsNewCycle = true;
        reason = 'Week has expired';
        // Save current week to user profile
        await saveCompletedWeekToUser(weeklyTrackingId, userId);
      } else {
        // Check if current date doesn't match any day in the cycle
        // This handles the "3 days gap" scenario
        const dayDates = weeklyTracking.dailyLogs.map(d => d.date);
        const todayInCycle = dayDates.includes(todayStr);
        
        if (!todayInCycle && today > new Date(weeklyTracking.weekEndDate)) {
          needsNewCycle = true;
          reason = 'Today is past the current cycle dates';
          await saveCompletedWeekToUser(weeklyTrackingId, userId);
        }
      }
    }

    if (needsNewCycle) {
      console.log(`[checkAndCreateCycle] Creating new cycle. Reason: ${reason}`);

      // Mark the old weekly tracking as completed if it exists
      if (weeklyTracking) {
        await WeeklyTracking.findByIdAndUpdate(weeklyTrackingId, {
          status: 'completed'
        });
        console.log('[checkAndCreateCycle] Marked old cycle as completed:', weeklyTrackingId);
      }

      // Get calorie and hydration targets from user profile if not provided
      let targetCalories = baseTargetCalories;
      let targetHydration = baseTargetHydration;

      if (!targetCalories || !targetHydration) {
        const user = await User.findById(userId);
        if (user && user.userInfo) {
          targetCalories = targetCalories || user.userInfo.goalCalories || 2000;
          targetHydration = targetHydration || user.userInfo.hydrationGoal || 2.5;
        } else {
          targetCalories = targetCalories || 2000;
          targetHydration = targetHydration || 2.5;
        }
      }

      // Create new weekly plan starting from today
      const newWeeklyPlan = await createNewWeeklyPlanInternal(
        userId,
        targetCalories,
        targetHydration,
        today
      );

      if (newWeeklyPlan) {
        // Fetch the newly created weekly tracking with populated daily logs
        const newWeeklyTracking = await WeeklyTracking.findById(newWeeklyPlan.weeklyTrackingId).populate('dailyLogs');

        console.log('[checkAndCreateCycle] New weekly tracking created with', newWeeklyTracking.dailyLogs.length, 'days');
        console.log('[checkAndCreateCycle] First day _id:', newWeeklyTracking.dailyLogs[0]?._id);
        console.log('[checkAndCreateCycle] First day date:', newWeeklyTracking.dailyLogs[0]?.date);

        return res.status(200).json({
          success: true,
          message: `New cycle created: ${reason}`,
          data: newWeeklyTracking,
          newCycleCreated: true,
          newWeeklyTrackingId: newWeeklyPlan.weeklyTrackingId
        });
      } else {
        return res.status(500).json({
          success: false,
          message: 'Failed to create new weekly cycle'
        });
      }
    }

    // No new cycle needed, return current weekly tracking
    // But first, let's make sure the correct day is active based on today's date
    const updatedTracking = await syncDayStatuses(weeklyTracking, todayStr);

    return res.status(200).json({
      success: true,
      message: 'Current cycle is valid',
      data: updatedTracking,
      newCycleCreated: false
    });

  } catch (error) {
    console.error('[checkAndCreateCycle] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking/creating cycle',
      error: error.message
    });
  }
};

// Helper function to sync day statuses based on real-time date
const syncDayStatuses = async (weeklyTracking, todayStr) => {
  try {
    let updated = false;
    
    for (const dailyLog of weeklyTracking.dailyLogs) {
      const dayDate = dailyLog.date;
      
      // If this day's date is today and it's locked, unlock it
      if (dayDate === todayStr && dailyLog.status === 'locked') {
        dailyLog.status = 'active';
        dailyLog.lock = false;
        await dailyLog.save();
        updated = true;
        console.log(`[syncDayStatuses] Unlocked day ${dailyLog.dayNumber} for today (${todayStr})`);
      }
      
      // If this day's date is in the past and not finished, mark as finished
      if (dayDate < todayStr && dailyLog.status !== 'finished') {
        dailyLog.status = 'finished';
        dailyLog.isCompleted = true;
        await dailyLog.save();
        updated = true;
        console.log(`[syncDayStatuses] Marked past day ${dailyLog.dayNumber} (${dayDate}) as finished`);
      }
    }

    if (updated) {
      // Re-fetch with populated data
      return await WeeklyTracking.findById(weeklyTracking._id).populate('dailyLogs');
    }
    
    return weeklyTracking;
  } catch (error) {
    console.error('[syncDayStatuses] Error:', error);
    return weeklyTracking;
  }
};
