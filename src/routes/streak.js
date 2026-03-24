import express from 'express';
import {
  getUserStreak,
  getStreakHistory,
  resetReminderStatus,
  sendStreakReminderNotification
} from '../controllers/streakController.js';

const router = express.Router();

/**
 * GET /api/streak/:userId
 * Get user's current streak info
 */
router.get('/:userId', getUserStreak);

/**
 * GET /api/streak/:userId/history
 * Get user's streak history
 */
router.get('/:userId/history', getStreakHistory);

/**
 * POST /api/streak/:userId/reset-reminder
 * Reset/acknowledge reminder
 */
router.post('/:userId/reset-reminder', resetReminderStatus);

/**
 * POST /api/streak/:userId/send-reminder
 * Send streak reminder notification
 */
router.post('/:userId/send-reminder', sendStreakReminderNotification);

export default router;
