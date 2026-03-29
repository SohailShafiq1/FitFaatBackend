import mongoose from 'mongoose';

/**
 * CalorieBurn Schema
 * Tracks calorie burn data for exercises
 * Can be used independently or referenced from User model
 */
const calorieBurnSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true // Index for faster queries
  },
  date: {
    type: String, // YYYY-MM-DD format
    required: true,
    index: true
  },
  exerciseType: {
    type: String,
    required: true,
    trim: true
  },
  duration: {
    type: Number,
    required: true, // in minutes
    min: 0
  },
  caloriesBurned: {
    type: Number,
    required: true,
    min: 0
  },
  fatBurnGrams: {
    type: Number,
    default: 0,
    min: 0
  },
  intensity: {
    type: String,
    enum: ['Light', 'Moderate', 'Vigorous', 'Very Vigorous'],
    default: 'Moderate'
  },
  met: {
    type: Number,
    default: 5.0,
    min: 0.5,
    max: 20
  },
  // Optional: Reference to exercise completion if it exists
  exerciseCompletionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User.exerciseCompletions',
    default: null
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Index for common queries
calorieBurnSchema.index({ userId: 1, date: -1 });
calorieBurnSchema.index({ userId: 1, timestamp: -1 });

// Virtual for duration in hours
calorieBurnSchema.virtual('durationHours').get(function() {
  return (this.duration / 60).toFixed(2);
});

// Virtual for calories per minute
calorieBurnSchema.virtual('caloriesPerMinute').get(function() {
  return (this.caloriesBurned / this.duration).toFixed(2);
});

// Static method to get daily total
calorieBurnSchema.statics.getDailyTotal = async function(userId, date) {
  return this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        date: date // YYYY-MM-DD
      }
    },
    {
      $group: {
        _id: null,
        totalCalories: { $sum: '$caloriesBurned' },
        totalFatBurn: { $sum: '$fatBurnGrams' },
        totalDuration: { $sum: '$duration' },
        exerciseCount: { $sum: 1 },
        avgIntensity: { $avg: '$met' }
      }
    }
  ]);
};

// Static method to get weekly total
calorieBurnSchema.statics.getWeeklyTotal = async function(userId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        date: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: null,
        totalCalories: { $sum: '$caloriesBurned' },
        totalFatBurn: { $sum: '$fatBurnGrams' },
        totalDuration: { $sum: '$duration' },
        exerciseCount: { $sum: 1 },
        avgIntensity: { $avg: '$met' },
        exercises: { $push: '$exerciseType' }
      }
    }
  ]);
};

// Static method to get top exercises by calorie burn
calorieBurnSchema.statics.getTopExercises = async function(userId, limit = 10) {
  return this.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: '$exerciseType',
        totalCalories: { $sum: '$caloriesBurned' },
        count: { $sum: 1 },
        avgDuration: { $avg: '$duration' },
        avgMET: { $avg: '$met' }
      }
    },
    { $sort: { totalCalories: -1 } },
    { $limit: limit }
  ]);
};

export default mongoose.model('CalorieBurn', calorieBurnSchema);
