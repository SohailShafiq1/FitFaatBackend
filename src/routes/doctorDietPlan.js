import express from 'express';
import { body, validationResult } from 'express-validator';
import {
  createDietPlan,
  deleteDietPlan,
  getDietPlansByAppointment,
  getFoodItems,
  getMyDietPlan,
  getPatientDietPlans,
  updateDietPlan
} from '../controllers/doctorDietPlanController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/diet-plans/foods
 * @desc    Get available food items from dataset
 * @access  Private
 */
router.get('/foods', protect, getFoodItems);

/**
 * @route   POST /api/diet-plans/create
 * @desc    Create a new diet plan for patient
 * @access  Private (Doctor)
 */
router.post(
  '/create',
  protect,
  [
    body('appointmentId').isMongoId().withMessage('Valid appointment ID is required'),
    body('patientId').isMongoId().withMessage('Valid patient ID is required'),
    body('customDailyCalories')
      .isInt({ min: 1000, max: 5000 })
      .withMessage('Daily calories must be between 1000 and 5000'),
    body('weeklyMeals').isObject().withMessage('Weekly meals data is required'),
    body('planTitle').optional().trim().isLength({ max: 100 }).withMessage('Plan title too long'),
    body('notes').optional().trim().isLength({ max: 1000 }).withMessage('Notes too long')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }
    await createDietPlan(req, res);
  }
);

/**
 * @route   GET /api/diet-plans/appointment/:appointmentId
 * @desc    Get diet plans for a patient by appointment
 * @access  Private (Doctor)
 */
router.get('/appointment/:appointmentId', protect, getDietPlansByAppointment);

/**
 * @route   PUT /api/diet-plans/:dietPlanId
 * @desc    Update a diet plan
 * @access  Private (Doctor)
 */
router.put(
  '/:dietPlanId',
  protect,
  [
    body('customDailyCalories')
      .optional()
      .isInt({ min: 1000, max: 5000 })
      .withMessage('Daily calories must be between 1000 and 5000'),
    body('planTitle').optional().trim().isLength({ max: 100 }).withMessage('Plan title too long'),
    body('notes').optional().trim().isLength({ max: 1000 }).withMessage('Notes too long'),
    body('status').optional().isIn(['draft', 'active', 'completed']).withMessage('Invalid status')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }
    await updateDietPlan(req, res);
  }
);

/**
 * @route   DELETE /api/diet-plans/:dietPlanId
 * @desc    Delete a diet plan
 * @access  Private (Doctor)
 */
router.delete('/:planId', protect, deleteDietPlan);

/**
 * @route   GET /api/diet-plans/my-plan
 * @desc    Get user's active diet plan
 * @access  Private (User)
 */
router.get('/my-plan', protect, getMyDietPlan);

/**
 * @route   GET /api/diet-plans/patient/:patientId
 * @desc    Get all diet plans for a patient
 * @access  Private (Patient or Doctor with access)
 */
router.get('/patient/:patientId', protect, getPatientDietPlans);

/**
 * @route   PUT /api/diet-plans/:planId
 * @desc    Update an existing diet plan
 * @access  Private
 */
router.put('/:planId', [
  protect,
  body('planTitle').optional().isLength({ min: 1, max: 200 }).withMessage('Plan title must be 1-200 characters'),
  body('customDailyCalories').optional().isInt({ min: 1000, max: 5000 }).withMessage('Daily calories must be between 1000-5000'),
  body('weeklyMeals').optional().isObject().withMessage('Weekly meals must be an object'),
  body('notes').optional().isString().withMessage('Notes must be a string')
], updateDietPlan);

/**
 * @route   DELETE /api/diet-plans/:planId
 * @desc    Delete a diet plan
 * @access  Private
 */
router.delete('/:planId', protect, deleteDietPlan);

export default router;