import CalorieBurn from '../models/CalorieBurn.js';

/**
 * GET /api/calories/daily/:userId/:date
 * Get daily calorie burn summary
 * Params: userId, date (YYYY-MM-DD)
 */
export const getDailyCalorieStats = async (req, res) => {
  try {
    const { userId, date } = req.params;

    if (!userId || !date) {
      return res.status(400).json({
        success: false,
        message: 'userId and date (YYYY-MM-DD) are required'
      });
    }

    const stats = await CalorieBurn.getDailyTotal(userId, date);

    if (stats.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No calorie data for this date',
        data: {
          date,
          totalCalories: 0,
          totalFatBurn: 0,
          totalDuration: 0,
          exerciseCount: 0,
          avgIntensity: 0
        }
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Daily calorie stats retrieved',
      data: {
        date,
        ...stats[0]
      }
    });
  } catch (error) {
    console.error('Error fetching daily calorie stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching daily calorie stats',
      error: error.message
    });
  }
};

/**
 * GET /api/calories/weekly/:userId
 * Get weekly calorie burn summary
 * Query params: startDate (YYYY-MM-DD), endDate (YYYY-MM-DD)
 */
export const getWeeklyCalorieStats = async (req, res) => {
  try {
    const { userId } = req.params;
    const { startDate, endDate } = req.query;

    if (!userId || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'userId, startDate, and endDate (YYYY-MM-DD) are required'
      });
    }

    const stats = await CalorieBurn.getWeeklyTotal(userId, startDate, endDate);

    if (stats.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No calorie data for this week',
        data: {
          startDate,
          endDate,
          totalCalories: 0,
          totalFatBurn: 0,
          totalDuration: 0,
          exerciseCount: 0,
          avgIntensity: 0
        }
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Weekly calorie stats retrieved',
      data: {
        startDate,
        endDate,
        ...stats[0]
      }
    });
  } catch (error) {
    console.error('Error fetching weekly calorie stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching weekly calorie stats',
      error: error.message
    });
  }
};

/**
 * GET /api/calories/top-exercises/:userId
 * Get top exercises by calorie burn
 * Query params: limit (default 10)
 */
export const getTopExercises = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 10 } = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    const exercises = await CalorieBurn.getTopExercises(userId, parseInt(limit));

    return res.status(200).json({
      success: true,
      message: 'Top exercises retrieved',
      data: {
        userId,
        exerciseCount: exercises.length,
        exercises
      }
    });
  } catch (error) {
    console.error('Error fetching top exercises:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching top exercises',
      error: error.message
    });
  }
};

/**
 * GET /api/calories/history/:userId
 * Get full calorie burn history with optional filtering
 * Query params: limit, startDate, endDate
 */
export const getCalorieHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, startDate, endDate } = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    const query = { userId };
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = startDate;
      if (endDate) query.date.$lte = endDate;
    }

    const history = await CalorieBurn.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    return res.status(200).json({
      success: true,
      message: 'Calorie history retrieved',
      data: {
        userId,
        count: history.length,
        history
      }
    });
  } catch (error) {
    console.error('Error fetching calorie history:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching calorie history',
      error: error.message
    });
  }
};

export default {
  getDailyCalorieStats,
  getWeeklyCalorieStats,
  getTopExercises,
  getCalorieHistory
};
