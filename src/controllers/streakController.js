import User from '../models/User.js';
import { getStreakMessage, shouldSendReminder } from '../utils/streakHelper.js';
import { sendStreakReminder } from '../services/notificationService.js';

/**
 * GET /api/streak/:userId
 * Get user's current streak, longest streak, and last entry date
 */
export const getUserStreak = async (req, res) => {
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

    const streakCount = user.streakData?.streakCount || 0;
    const longestStreak = user.streakData?.longestStreak || 0;
    const lastEntryDate = user.streakData?.lastEntryDate || null;
    const streakMessage = getStreakMessage(streakCount);
    const shouldRemind = shouldSendReminder(user);

    res.status(200).json({
      success: true,
      data: {
        userId,
        streakCount,
        longestStreak,
        lastEntryDate,
        message: streakMessage,
        shouldSendReminder: shouldRemind,
        streakPercentage: Math.min((streakCount / 7) * 100, 100) // Weekly goal is 7 days
      }
    });
  } catch (error) {
    console.error('Error fetching user streak:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user streak',
      error: error.message
    });
  }
};

/**
 * GET /api/streak/:userId/history
 * Get user's streak history with dates
 */
export const getStreakHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { days = 30 } = req.query; // Default to last 30 days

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

    // Get streak history for the specified number of days
    const history = (user.streakData?.streakHistory || []).slice(-parseInt(days));

    res.status(200).json({
      success: true,
      data: {
        userId,
        history,
        totalDays: history.length,
        currentStreak: user.streakData?.streakCount || 0,
        longestStreak: user.streakData?.longestStreak || 0
      }
    });
  } catch (error) {
    console.error('Error fetching streak history:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching streak history',
      error: error.message
    });
  }
};

/**
 * POST /api/streak/:userId/reset-reminder
 * Mark reminder as sent for the user
 */
export const resetReminderStatus = async (req, res) => {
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

    // In a real app, you might want to store reminder status separately
    // For now, we just return success after checking shouldSendReminder
    const shouldRemind = shouldSendReminder(user);

    res.status(200).json({
      success: true,
      message: 'Reminder status updated',
      data: {
        userId,
        reminderSent: true,
        nextReminderIn: shouldRemind ? '24 hours' : 'N/A'
      }
    });
  } catch (error) {
    console.error('Error resetting reminder:', error);
    res.status(500).json({
      success: false,
      message: 'Error resetting reminder',
      error: error.message
    });
  }
};

/**
 * POST /api/streak/:userId/send-reminder
 * Send streak reminder notification to user
 */
export const sendStreakReminderNotification = async (req, res) => {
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

    // Check if reminder should be sent
    const shouldSend = shouldSendReminder(user);
    if (!shouldSend) {
      return res.status(200).json({
        success: true,
        message: 'Reminder not needed - user has logged food recently',
        data: {
          sent: false,
          reason: 'User logged food within 24 hours'
        }
      });
    }

    // Send reminder notification
    const currentStreak = user.streakData?.streakCount || 0;
    const result = await sendStreakReminder(userId, currentStreak);

    res.status(200).json({
      success: result.sent,
      message: result.sent ? 'Reminder sent successfully' : 'Failed to send reminder',
      data: {
        sent: result.sent,
        ticketId: result.ticketId || null,
        reason: result.reason || null
      }
    });
  } catch (error) {
    console.error('Error sending streak reminder:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending streak reminder',
      error: error.message
    });
  }
};

export default {
  getUserStreak,
  getStreakHistory,
  resetReminderStatus,
  sendStreakReminderNotification
};
