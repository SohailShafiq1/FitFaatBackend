import User from '../models/User.js';

/**
 * POST /api/exercise/finish
 * Save exercise completion with exercise name and duration in seconds
 * Body: { userId, exerciseName, durationSeconds }
 */
export const finishExercise = async (req, res) => {
  try {
    console.log('=== Exercise Finish Request ===');
    console.log('Request Body:', req.body);
    console.log('Request Headers:', req.headers);
    
    const { userId, exerciseName, durationSeconds } = req.body;

    // Validation
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    if (!exerciseName || !exerciseName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'exerciseName is required'
      });
    }

    if (typeof durationSeconds !== 'number' || durationSeconds < 0) {
      return res.status(400).json({
        success: false,
        message: 'durationSeconds must be a valid non-negative number'
      });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get current date in YYYY-MM-DD format
    const today = new Date().toISOString().split('T')[0];

    // Create exercise completion record
    const exerciseCompletion = {
      exerciseName: exerciseName.trim(),
      duration: durationSeconds,
      date: today,
      timestamp: new Date()
    };

    // Add to user's exerciseCompletions array
    user.exerciseCompletions.push(exerciseCompletion);
    await user.save();

    // Send success response
    res.status(201).json({
      success: true,
      message: 'Exercise completion saved successfully',
      data: {
        exerciseCompletion,
        totalExerciseCompletions: user.exerciseCompletions.length
      }
    });

  } catch (error) {
    console.error('Error saving exercise completion:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving exercise completion',
      error: error.message
    });
  }
};

/**
 * GET /api/exercise/history/:userId
 * Get user's exercise completion history
 * Optional query params: limit, date (YYYY-MM-DD)
 */
export const getExerciseHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, date } = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    let history = user.exerciseCompletions || [];

    // Filter by date if provided
    if (date) {
      history = history.filter(exercise => exercise.date === date);
    }

    // Sort by date descending (most recent first)
    history = history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Limit results
    history = history.slice(0, parseInt(limit));

    // Calculate stats
    const stats = {
      totalExercises: user.exerciseCompletions.length,
      totalDurationSeconds: user.exerciseCompletions.reduce((sum, ex) => sum + ex.duration, 0),
      totalDurationMinutes: Math.round(user.exerciseCompletions.reduce((sum, ex) => sum + ex.duration, 0) / 60),
      todayExercises: user.exerciseCompletions.filter(ex => ex.date === new Date().toISOString().split('T')[0]).length,
      todayTotalSeconds: user.exerciseCompletions
        .filter(ex => ex.date === new Date().toISOString().split('T')[0])
        .reduce((sum, ex) => sum + ex.duration, 0)
    };

    res.status(200).json({
      success: true,
      data: {
        history,
        stats
      }
    });

  } catch (error) {
    console.error('Error fetching exercise history:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching exercise history',
      error: error.message
    });
  }
};

/**
 * GET /api/exercise/stats/:userId
 * Get exercise statistics for the user
 */
export const getExerciseStats = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const completions = user.exerciseCompletions || [];
    const today = new Date().toISOString().split('T')[0];

    // Calculate stats by exercise type
    const exerciseStats = {};
    completions.forEach(exercise => {
      if (!exerciseStats[exercise.exerciseName]) {
        exerciseStats[exercise.exerciseName] = {
          count: 0,
          totalDurationSeconds: 0,
          totalDurationMinutes: 0,
          averageDurationSeconds: 0
        };
      }
      exerciseStats[exercise.exerciseName].count += 1;
      exerciseStats[exercise.exerciseName].totalDurationSeconds += exercise.duration;
    });

    // Calculate averages
    Object.keys(exerciseStats).forEach(exerciseName => {
      const stats = exerciseStats[exerciseName];
      stats.totalDurationMinutes = Math.round(stats.totalDurationSeconds / 60);
      stats.averageDurationSeconds = Math.round(stats.totalDurationSeconds / stats.count);
    });

    // Get today's stats
    const todayCompletions = completions.filter(ex => ex.date === today);

    res.status(200).json({
      success: true,
      data: {
        totalExerciseCount: completions.length,
        totalDurationSeconds: completions.reduce((sum, ex) => sum + ex.duration, 0),
        totalDurationMinutes: Math.round(completions.reduce((sum, ex) => sum + ex.duration, 0) / 60),
        exerciseStats,
        todayExerciseCount: todayCompletions.length,
        todayTotalDurationSeconds: todayCompletions.reduce((sum, ex) => sum + ex.duration, 0),
        todayTotalDurationMinutes: Math.round(todayCompletions.reduce((sum, ex) => sum + ex.duration, 0) / 60)
      }
    });

  } catch (error) {
    console.error('Error fetching exercise stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching exercise stats',
      error: error.message
    });
  }
};
