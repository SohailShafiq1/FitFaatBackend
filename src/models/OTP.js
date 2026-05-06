import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true
  },
  otp: {
    type: String,
    required: true
  },
  purpose: {
    type: String,
    enum: ['email-verification', 'password-reset'],
    default: 'email-verification',
    index: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 600 // Document will be automatically deleted after 10 minutes (600 seconds)
  },
  verified: {
    type: Boolean,
    default: false
  }
});

// Index to improve query performance
otpSchema.index({ email: 1, purpose: 1, createdAt: -1 });

const OTP = mongoose.model('OTP', otpSchema);

export default OTP;
