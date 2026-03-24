/**
 * Streak Helper Utilities
 * Manages daily streak calculation and logic
 */

/**
 * Get today's date in YYYY-MM-DD format
 * @returns {string} Date string in YYYY-MM-DD format
 */
export const getTodayDateString = () => {
  const today = new Date();
  return today.toISOString().split('T')[0];
};

/**
 * Get date string in YYYY-MM-DD format from a Date object
 * @param {Date} date - Date object
 * @returns {string} Date string in YYYY-MM-DD format
 */
export const getDateString = (date) => {
  if (!date) return null;
  const d = new Date(date);
  return d.toISOString().split('T')[0];
};

/**
 * Calculate days difference between two dates
 * @param {Date} date1 - First date
 * @param {Date} date2 - Second date
 * @returns {number} Number of days between dates
 */
export const getDaysDifference = (date1, date2) => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  
  // Reset time to midnight for accurate day difference
  d1.setHours(0, 0, 0, 0);
  d2.setHours(0, 0, 0, 0);
  
  const timeDifference = Math.abs(d2.getTime() - d1.getTime());
  const daysDifference = Math.ceil(timeDifference / (1000 * 60 * 60 * 24));
  
  return daysDifference;
};

/**
 * Calculate streak based on user's last entry date
 * - If lastEntryDate is within 24 hours → continue streak
 * - If lastEntryDate is between 24–36 hours → still continue streak (grace period)
 * - If more than 36 hours → reset streak to 1
 * - If it's the first entry → set streak to 1
 * 
 * @param {Object} user - User document
 * @param {Date} currentDate - Current date (optional, defaults to now)
 * @returns {Object} Updated streak data { streakCount, lastEntryDate, longestStreak, broken }
 */
export const calculateStreak = (user, currentDate = new Date()) => {
  const HOURS_24 = 24;
  const HOURS_36 = 36;
  const MS_PER_HOUR = 60 * 60 * 1000;
  
  const result = {
    streakCount: 1,
    lastEntryDate: currentDate,
    longestStreak: user.streakData?.longestStreak || 0,
    broken: false
  };
  
  // If no previous entry, it's the first entry
  if (!user.streakData?.lastEntryDate) {
    result.streakCount = 1;
    result.longestStreak = 1;
    result.broken = false;
    return result;
  }
  
  // Calculate time difference in hours
  const timeDifferenceMs = currentDate.getTime() - new Date(user.streakData.lastEntryDate).getTime();
  const hoursDifference = timeDifferenceMs / MS_PER_HOUR;
  
  const currentStreakCount = user.streakData?.streakCount || 0;
  
  // Within 24 hours - continue streak
  if (hoursDifference <= HOURS_24) {
    result.streakCount = currentStreakCount;
    result.broken = false;
  }
  // Between 24-36 hours - grace period, continue streak
  else if (hoursDifference <= HOURS_36) {
    result.streakCount = currentStreakCount;
    result.broken = false;
  }
  // More than 36 hours - reset streak
  else {
    result.streakCount = 1;
    result.broken = true;
  }
  
  // Update longest streak if current streak exceeds it
  if (result.streakCount > result.longestStreak) {
    result.longestStreak = result.streakCount;
  }
  
  return result;
};

/**
 * Update user streak after food entry
 * @param {Object} user - User document
 * @param {Date} currentDate - Current date (optional, defaults to now)
 * @returns {Object} Updated user document
 */
export const updateUserStreak = async (user, currentDate = new Date()) => {
  const streakResult = calculateStreak(user, currentDate);
  
  // Update user's streak data
  user.streakData.streakCount = streakResult.streakCount;
  user.streakData.lastEntryDate = streakResult.lastEntryDate;
  user.streakData.longestStreak = streakResult.longestStreak;
  
  // Add to streak history
  const todayDateString = getDateString(currentDate);
  const existingEntry = user.streakData.streakHistory?.find(
    entry => entry.date === todayDateString
  );
  
  if (!existingEntry) {
    if (!user.streakData.streakHistory) {
      user.streakData.streakHistory = [];
    }
    user.streakData.streakHistory.push({
      date: todayDateString,
      hasEntry: true,
      entryType: 'food',
      timestamp: currentDate
    });
  } else {
    existingEntry.hasEntry = true;
    existingEntry.timestamp = currentDate;
  }
  
  return user;
};

/**
 * Get streak status message
 * @param {number} streakCount - Current streak count
 * @param {boolean} isBroken - Whether streak is broken
 * @returns {string} Streak status message
 */
export const getStreakMessage = (streakCount, isBroken = false) => {
  if (isBroken) {
    return 'Streak broken, start again today! 💪';
  }
  
  if (streakCount === 0) {
    return 'Start your streak today! 🔥';
  }
  
  if (streakCount === 1) {
    return `You're on a ${streakCount} day streak! 🔥`;
  }
  
  if (streakCount < 7) {
    return `You're on a ${streakCount} day streak! 🔥`;
  }
  
  if (streakCount === 7) {
    return `Amazing! You've reached a ${streakCount} day streak! 🎉`;
  }
  
  if (streakCount < 30) {
    return `Incredible! ${streakCount} days strong! 🔥`;
  }
  
  return `Outstanding! ${streakCount} days of consistency! 🏆`;
};

/**
 * Check if user has an active reminder notification pending
 * (more than 24 hours without entry)
 * @param {Object} user - User document
 * @param {Date} currentDate - Current date (optional, defaults to now)
 * @returns {boolean} Whether a reminder should be sent
 */
export const shouldSendReminder = (user, currentDate = new Date()) => {
  if (!user.streakData?.lastEntryDate) {
    return true; // First time user
  }
  
  const HOURS_24 = 24;
  const MS_PER_HOUR = 60 * 60 * 1000;
  
  const timeDifferenceMs = currentDate.getTime() - new Date(user.streakData.lastEntryDate).getTime();
  const hoursDifference = timeDifferenceMs / MS_PER_HOUR;
  
  return hoursDifference >= HOURS_24;
};

export default {
  getTodayDateString,
  getDateString,
  getDaysDifference,
  calculateStreak,
  updateUserStreak,
  getStreakMessage,
  shouldSendReminder
};
