import express from 'express';
import { finishExercise, getExerciseHistory, getExerciseStats } from '../controllers/exerciseController.js';

const router = express.Router();

// Test route to verify exercise routes are registered
router.get('/test', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Exercise routes are working!'
  });
});

/**
 * POST /api/exercise/finish
 * Save exercise completion with exercise name and duration in seconds
 * Body: { userId, exerciseName, durationSeconds }
 */
router.post('/finish', finishExercise);

/**
 * GET /api/exercise/history/:userId
 * Get user's exercise completion history
 * Optional query params: limit, date (YYYY-MM-DD)
 */
router.get('/history/:userId', getExerciseHistory);

/**
 * GET /api/exercise/stats/:userId
 * Get exercise statistics for the user
 */
router.get('/stats/:userId', getExerciseStats);

export default router;
