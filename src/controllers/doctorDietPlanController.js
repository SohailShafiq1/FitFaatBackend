import DoctorDietPlan from '../models/DoctorDietPlan.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import { pakistaniDishes } from '../data/pakistaniDishes.js';

// Add meal type categorization for Pakistani dishes
const categorizeMealType = (category) => {
  if (category.includes('Rice') || category.includes('Bread') || category === 'Stew/Porridge') {
    return 'lunch';
  }
  if (category === 'Snack' || category === 'Beverage') {
    return 'snacks';
  }
  if (category === 'Dessert') {
    return 'snacks';
  }
  if (category.includes('Curry') || category.includes('Grilled') || category.includes('BBQ')) {
    return 'dinner';
  }
  return 'lunch'; // default
};

/**
 * @desc    Get available food items from Pakistani dishes dataset
 * @route   GET /api/diet-plans/foods
 * @access  Private (Doctor)
 */
export const getFoodItems = async (req, res) => {
  try {
    // Transform Pakistani dishes to match frontend expectations
    // Handle both naming conventions in the dataset
    const foods = pakistaniDishes.map(dish => ({
      name: dish.name || dish.food_name,
      baseCalories: dish.calories_kcal || 0,
      protein: dish.protein_g || 0,
      carbs: dish.carbohydrates_g || dish.carbs_g || 0,
      fats: dish.fat_g || 0,
      category: dish.category || 'General',
      cuisine: 'Pakistani',
      mealType: categorizeMealType(dish.category || 'General'),
      unit: 'grams'
    })).filter(food => food.name); // Filter out any invalid entries

    console.log(`Loaded ${foods.length} Pakistani dishes for diet planning`);

    res.json({
      success: true,
      foods,
      total: foods.length
    });
  } catch (error) {
    console.error('Error fetching food items:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch food items'
    });
  }
};

/**
 * @desc    Create a new diet plan for patient
 * @route   POST /api/diet-plans/create
 * @access  Private (Doctor)
 */
export const createDietPlan = async (req, res) => {
  try {
    console.log('=== Diet Plan Creation Request ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    console.log('User ID:', req.user?.id);
    
    const doctorId = req.user.id;
    const { appointmentId, patientId, planTitle, customDailyCalories, weeklyMeals, notes } = req.body;

    // Validate required fields
    if (!appointmentId || !patientId || !customDailyCalories || !weeklyMeals) {
      console.log('Validation failed - missing fields');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: appointmentId, patientId, customDailyCalories, weeklyMeals'
      });
    }

    console.log('Doctor ID:', doctorId);

    // Verify doctor exists
    const doctor = await Doctor.findOne({ userId: doctorId });
    console.log('Doctor found:', !!doctor);
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can create diet plans'
      });
    }

    // Verify appointment belongs to this doctor
    const appointment = doctor.bookedAppointments.id(appointmentId);
    console.log('Appointment found:', !!appointment);
    console.log('Appointment userId vs patientId:', appointment?.userId?.toString(), 'vs', patientId);
    if (!appointment || appointment.userId.toString() !== patientId) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or invalid access'
      });
    }

    // Check if patient exists
    const patient = await User.findById(patientId);
    console.log('Patient found:', !!patient);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    console.log('Creating diet plan...');
    // Create diet plan
    const dietPlan = new DoctorDietPlan({
      doctorId: doctor._id,
      patientId,
      appointmentId,
      planTitle: planTitle || 'Custom Diet Plan',
      customDailyCalories,
      weeklyMeals,
      notes: notes || '',
      status: 'active'
    });

    await dietPlan.save();

    // Update user's goal calories if provided
    if (customDailyCalories && patient.userInfo) {
      patient.userInfo.goalCalories = customDailyCalories;
      await patient.save();
    }

    res.status(201).json({
      success: true,
      message: 'Diet plan created successfully',
      dietPlan: {
        id: dietPlan._id,
        planTitle: dietPlan.planTitle,
        customDailyCalories: dietPlan.customDailyCalories,
        status: dietPlan.status,
        createdAt: dietPlan.createdAt
      }
    });
  } catch (error) {
    console.error('Error creating diet plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create diet plan'
    });
  }
};

/**
 * @desc    Get diet plans for a patient (by appointment)
 * @route   GET /api/diet-plans/appointment/:appointmentId
 * @access  Private (Doctor)
 */
export const getDietPlansByAppointment = async (req, res) => {
  try {
    console.log('=== Get Diet Plans Request ===');
    const { appointmentId } = req.params;
    console.log('Appointment ID:', appointmentId);
    console.log('User ID:', req.user?.id);
    
    const doctorId = req.user.id;

    // Verify doctor exists
    const doctor = await Doctor.findOne({ userId: doctorId });
    console.log('Doctor found:', !!doctor);
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can access diet plans'
      });
    }

    // Verify appointment belongs to this doctor
    const appointment = doctor.bookedAppointments.id(appointmentId);
    console.log('Appointment found:', !!appointment);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    console.log('Searching for diet plans...');
    const dietPlans = await DoctorDietPlan.find({ 
      appointmentId,
      doctorId: doctor._id 
    })
    .populate('patientId', 'userInfo.name email')
    .sort({ createdAt: -1 });

    console.log('Found diet plans:', dietPlans.length);
    console.log('Diet plan IDs:', dietPlans.map(p => p._id));

    res.json({
      success: true,
      dietPlans
    });
  } catch (error) {
    console.error('Error fetching diet plans:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch diet plans'
    });
  }
};

/**
 * @desc    Update a diet plan
 * @route   PUT /api/diet-plans/:dietPlanId
 * @access  Private (Doctor)
 */
export const updateDietPlan = async (req, res) => {
  try {
    const { dietPlanId } = req.params;
    const doctorId = req.user.id;
    const { planTitle, customDailyCalories, weeklyMeals, notes, status } = req.body;

    // Verify doctor exists
    const doctor = await Doctor.findOne({ userId: doctorId });
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can update diet plans'
      });
    }

    // Find and update diet plan
    const dietPlan = await DoctorDietPlan.findOne({
      _id: dietPlanId,
      doctorId: doctor._id
    });

    if (!dietPlan) {
      return res.status(404).json({
        success: false,
        message: 'Diet plan not found'
      });
    }

    // Update fields if provided
    if (planTitle !== undefined) dietPlan.planTitle = planTitle;
    if (customDailyCalories !== undefined) {
      dietPlan.customDailyCalories = customDailyCalories;
      
      // Update user's goal calories
      const patient = await User.findById(dietPlan.patientId);
      if (patient && patient.userInfo) {
        patient.userInfo.goalCalories = customDailyCalories;
        await patient.save();
      }
    }
    if (weeklyMeals !== undefined) dietPlan.weeklyMeals = weeklyMeals;
    if (notes !== undefined) dietPlan.notes = notes;
    if (status !== undefined) dietPlan.status = status;

    await dietPlan.save();

    res.json({
      success: true,
      message: 'Diet plan updated successfully',
      dietPlan
    });
  } catch (error) {
    console.error('Error updating diet plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update diet plan'
    });
  }
};

/**
 * @desc    Delete a diet plan
 * @route   DELETE /api/diet-plans/:dietPlanId
 * @access  Private (Doctor)
 */
export const deleteDietPlan = async (req, res) => {
  try {
    const { dietPlanId } = req.params;
    const doctorId = req.user.id;

    // Verify doctor exists
    const doctor = await Doctor.findOne({ userId: doctorId });
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can delete diet plans'
      });
    }

    // Find and delete diet plan
    const dietPlan = await DoctorDietPlan.findOneAndDelete({
      _id: dietPlanId,
      doctorId: doctor._id
    });

    if (!dietPlan) {
      return res.status(404).json({
        success: false,
        message: 'Diet plan not found'
      });
    }

    res.json({
      success: true,
      message: 'Diet plan deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting diet plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete diet plan'
    });
  }
};

/**
 * @desc    Get patient's active diet plan (for user view)
 * @route   GET /api/diet-plans/my-plan
 * @access  Private (User)
 */
export const getMyDietPlan = async (req, res) => {
  try {
    const userId = req.user.id;

    const activePlan = await DoctorDietPlan.findOne({
      patientId: userId,
      status: 'active'
    })
    .populate('doctorId', 'personalInfo professionalInfo')
    .sort({ createdAt: -1 });

    if (!activePlan) {
      return res.json({
        success: true,
        dietPlan: null,
        message: 'No active diet plan found'
      });
    }

    res.json({
      success: true,
      dietPlan: activePlan
    });
  } catch (error) {
    console.error('Error fetching user diet plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch diet plan'
    });
  }
};

/**
 * @desc    Get all diet plans for a patient
 * @route   GET /api/diet-plans/patient/:patientId
 * @access  Private (Patient)
 */
export const getPatientDietPlans = async (req, res) => {
  try {
    const requesterId = req.user.id;
    const { patientId } = req.params;
    
    // Allow users to fetch their own diet plans or doctors to fetch their patients' plans
    const isOwnPlans = requesterId === patientId;
    let hasAccess = isOwnPlans;
    
    if (!isOwnPlans) {
      // Check if requester is a doctor with access to this patient
      const doctor = await Doctor.findOne({ userId: requesterId });
      if (doctor) {
        // Check if doctor has appointments with this patient
        const hasAppointment = doctor.bookedAppointments.some(
          appointment => appointment.userId?.toString() === patientId
        );
        hasAccess = hasAppointment;
      }
    }
    
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own diet plans.'
      });
    }

    const dietPlans = await DoctorDietPlan.find({
      patientId: patientId
    })
    .populate('doctorId', 'personalInfo professionalInfo')
    .sort({ createdAt: -1 });

    res.json({
      success: true,
      dietPlans: dietPlans,
      message: dietPlans.length === 0 ? 'No diet plans found' : `Found ${dietPlans.length} diet plan(s)`
    });
  } catch (error) {
    console.error('Error fetching patient diet plans:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch diet plans'
    });
  }
};