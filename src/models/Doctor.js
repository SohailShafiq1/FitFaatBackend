import mongoose from 'mongoose';

const doctorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  personalInfo: {
    firstName: {
      type: String,
      required: [true, 'First name is required']
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required']
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      required: [true, 'Gender is required']
    },
    profilePicture: {
      type: String,
      default: null
    },
    bio: {
      type: String,
      maxlength: 500
    }
  },

  professionalInfo: {
    yearsOfExperience: {
      type: Number,
      required: [true, 'Years of experience is required'],
      min: 0,
      max: 70
    },
    specialization: {
      type: String,
      enum: [
        'Nutrition',
        'Weight Loss',
        'Weight Gain',
        'Muscle Gain',
        'Fitness Coaching'
      ],
      required: [true, 'Specialization is required']
    },
    qualifications: {
      type: String,
      required: [true, 'Qualifications are required']
    },
    university: {
      type: String,
      required: [true, 'University is required']
    },
    domain: {
      type: String,
      enum: ['Nutrition', 'Fitness'],
      required: [true, 'Domain is required']
    }
  },

  jobInfo: {
    consultationFee: {
      type: Number,
      min: 0,
      default: 0
    },
    availableDays: {
      type: [String],
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      default: []
    },
    availableHours: {
      startTime: String,
      endTime: String
    },
    consultationMode: {
      type: [String],
      enum: ['In-person', 'Online', 'Phone'],
      default: []
    }
  },

  languages: {
    type: [String],
    default: ['English']
  },

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'suspended'],
    default: 'pending'
  },

  adminNotes: {
    type: String,
    default: null
  },

  rating: {
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    totalReviews: {
      type: Number,
      default: 0
    }
  },

  isVerified: {
    type: Boolean,
    default: false
  },

  isActive: {
    type: Boolean,
    default: true
  },

  createdAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  },

  submittedAt: {
    type: Date,
    default: null
  },

  approvedAt: {
    type: Date,
    default: null
  },

  // Appointments booked with this doctor
  bookedAppointments: [
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      },
      date: {
        type: Date,
        required: true
      },
      time: {
        type: String,
        required: true
      },
      status: {
        type: String,
        enum: ['pending', 'confirmed', 'completed', 'cancelled'],
        default: 'pending'
      },
      price: {
        type: Number,
        required: true
      },
      description: {
        type: String
      },
      bookedAt: {
        type: Date,
        default: Date.now
      },
      chatAccessGrantedAt: {
        type: Date,
        default: null
      },
      userName: {
        type: String
      }
    }
  ]
});

// Create indexes for faster appointment conflict checking
doctorSchema.index({ 'bookedAppointments.date': 1, 'bookedAppointments.time': 1 });
doctorSchema.index({ 'bookedAppointments.userId': 1 });

// Update the updatedAt timestamp before saving
doctorSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const Doctor = mongoose.model('Doctor', doctorSchema);
export default Doctor;
