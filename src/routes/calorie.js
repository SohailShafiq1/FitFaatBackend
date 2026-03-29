import express from 'express';
import {
  getDailyCalorieStats,
  getWeeklyCalorieStats,
  getTopExercises,
  getCalorieHistory
} from '../controllers/calorieController.js';

const router = express.Router();

/**
 * GET /api/calories/daily/:userId/:date
 * Get daily calorie burn summary
 */
router.get('/daily/:userId/:date', getDailyCalorieStats);

/**
 * GET /api/calories/weekly/:userId
 * Get weekly calorie burn summary
 * Query params: startDate, endDate (YYYY-MM-DD)
 */
router.get('/weekly/:userId', getWeeklyCalorieStats);

/**
 * GET /api/calories/top-exercises/:userId
 * Get top exercises by calorie burn
 * Query params: limit (default 10)
 */
router.get('/top-exercises/:userId', getTopExercises);

/**
 * GET /api/calories/history/:userId
 * Get full calorie burn history
 * Query params: limit, startDate, endDate
 */
router.get('/history/:userId', getCalorieHistory);

export default router;
