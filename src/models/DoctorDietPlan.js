import mongoose from 'mongoose';

const doctorDietPlanSchema = new mongoose.Schema({
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', 
    required: true
  },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  planTitle: {
    type: String,
    default: 'Custom Diet Plan'
  },
  customDailyCalories: {
    type: Number,
    required: true
  },
  weeklyMeals: {
    monday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String, // e.g., 'grams', 'pieces', 'cups'
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    },
    tuesday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    },
    wednesday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    },
    thursday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    },
    friday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    },
    saturday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    },
    sunday: {
      breakfast: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      lunch: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      dinner: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ],
      snacks: [
        {
          foodName: String,
          quantity: Number,
          unit: String,
          calories: Number,
          protein: Number,
          carbs: Number,
          fats: Number
        }
      ]
    }
  },
  notes: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['draft', 'active', 'completed'],
    default: 'draft'
  }
}, {
  timestamps: true
});

// Index for efficient queries
doctorDietPlanSchema.index({ patientId: 1, status: 1 });
doctorDietPlanSchema.index({ doctorId: 1 });
doctorDietPlanSchema.index({ appointmentId: 1 });

const DoctorDietPlan = mongoose.model('DoctorDietPlan', doctorDietPlanSchema);
export default DoctorDietPlan;