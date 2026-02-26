import mongoose from 'mongoose';
import ChatMessage from '../models/ChatMessage.js';
import DailyLog from '../models/DailyLog.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';

/**
 * Helper: get all possible recipientId values for the current user.
 * For regular users this is [User._id].
 * For doctors this is [User._id, Doctor._id] because messages sent TO 
 * a doctor store Doctor._id as recipientId.
 */
const getRecipientIds = async (userId) => {
  const ids = [new mongoose.Types.ObjectId(userId)];
  try {
    const doctor = await Doctor.findOne({ userId });
    if (doctor) {
      ids.push(new mongoose.Types.ObjectId(doctor._id));
    }
  } catch (e) {
    // ignore – user is not a doctor
  }
  return ids;
};

/**
 * Helper function to check chat access and sending permissions
 * Returns: { allowed: boolean, canSend: boolean, reason: string, chatStartTime: Date }
 */
const isChatAllowed = (appointment, userRole) => {
  const now = new Date();
  const appointmentDate = new Date(appointment.date);
  
  // Parse time (HH:MM AM/PM format)
  const timeParts = appointment.time.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!timeParts) return { allowed: false, canSend: false, reason: 'Invalid time format' };
  
  let hours = parseInt(timeParts[1]);
  const minutes = parseInt(timeParts[2]);
  const period = timeParts[3].toUpperCase();
  
  // Convert to 24-hour format
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  
  appointmentDate.setHours(hours, minutes, 0, 0);
  
  // If appointment is not confirmed, allow read-only viewing of the chat
  // (this lets users and doctors review past or cancelled appointments' messages)
  if (appointment.status !== 'confirmed') {
    return { allowed: true, canSend: false, reason: `Appointment is ${appointment.status}. Chat is read-only` };
  }
  
  // Determine chat start time (either when doctor granted access or appointment time)
  let chatStartTime = appointment.chatAccessGrantedAt 
    ? new Date(appointment.chatAccessGrantedAt) 
    : appointmentDate;
  
  // Chat end time is 1 hour after chat starts
  const chatEndTime = new Date(chatStartTime);
  chatEndTime.setHours(chatEndTime.getHours() + 1);
  
  // If chat has ended, mark appointment as completed
  if (now > chatEndTime) {
    return { 
      allowed: true, 
      canSend: false, 
      reason: 'Chat session has ended (1 hour limit)',
      shouldMarkCompleted: true
    };
  }
  
  // Doctor can always send messages after confirmation
  if (userRole === 'doctor') {
    return { allowed: true, canSend: true, chatStartTime };
  }
  
  // User can view chat but can only send if:
  // 1. Doctor granted early access, OR
  // 2. Appointment time has arrived
  if (userRole === 'user') {
    const canUserSend = appointment.chatAccessGrantedAt || now >= appointmentDate;
    
    if (!canUserSend) {
      const timeUntil = Math.ceil((appointmentDate - now) / (1000 * 60));
      return { 
        allowed: true, 
        canSend: false, 
        reason: `Chat will be available in ${timeUntil} minutes or when doctor grants access`,
        chatStartTime
      };
    }
    
    return { allowed: true, canSend: true, chatStartTime };
  }
  
  return { allowed: false, canSend: false, reason: 'Invalid user role' };
};

/**
 * @desc    Get appointment details for chat access verification
 * @route   GET /api/chat/appointment/:appointmentId/access
 * @access  Private
 */
export const checkChatAccess = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;
    
    // Find appointment in user's appointments
    const user = await User.findById(userId);
    let appointment = null;
    let userRole = 'user';
    let doctorId = null;
    let patientId = userId;
    
    if (user) {
      appointment = user.appointmentsBooked.id(appointmentId);
      if (appointment) {
        doctorId = appointment.doctorId;
      }
    }
    
    // If not found, check if user is a doctor
    if (!appointment) {
      const doctor = await Doctor.findOne({ userId });
      if (doctor) {
        appointment = doctor.bookedAppointments.id(appointmentId);
        if (appointment) {
          userRole = 'doctor';
          doctorId = doctor._id;
          patientId = appointment.userId;
        }
      }
    }
    
    if (!appointment) {
      // Fallback: if appointment record is missing but there are existing messages from this user
      // allow read-only access so users can view their previous chat history (doctor already sees it).
      const fallbackMsg = await ChatMessage.findOne({ appointmentId, senderId: userId }).lean();
      if (fallbackMsg) {
        return res.json({
          success: true,
          allowed: true,
          canSend: false,
          userRole: 'user',
          message: 'Appointment record missing; returning read-only chat based on message history',
          appointment: {
            id: appointmentId,
            date: null,
            time: null,
            status: 'orphaned',
            doctorId: fallbackMsg.senderRole === 'doctor' ? fallbackMsg.senderId : null,
            patientId: fallbackMsg.senderRole === 'user' ? fallbackMsg.senderId : null,
            chatAccessGrantedAt: null
          }
        });
      }

      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }
    
    // Check if chat is allowed
    const accessCheck = isChatAllowed(appointment, userRole);
    
    // If chat should be marked completed, update appointment status
    if (accessCheck.shouldMarkCompleted && appointment.status !== 'completed') {
      appointment.status = 'completed';
      if (userRole === 'user') {
        await user.save();
      } else {
        const doctor = await Doctor.findOne({ userId: req.user.id });
        await doctor.save();
      }
    }
    
    if (!accessCheck.allowed) {
      return res.status(403).json({
        success: false,
        allowed: false,
        message: accessCheck.reason,
        appointment: {
          id: appointmentId,
          date: appointment.date,
          time: appointment.time,
          status: appointment.status
        }
      });
    }
    
    res.json({
      success: true,
      allowed: true,
      canSend: accessCheck.canSend,
      userRole,
      message: accessCheck.reason || 'Chat access granted',
      appointment: {
        id: appointmentId,
        date: appointment.date,
        time: appointment.time,
        status: appointment.status,
        doctorId,
        patientId,
        chatAccessGrantedAt: appointment.chatAccessGrantedAt
      }
    });
    
  } catch (error) {
    console.error('Error checking chat access:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

/**
 * @desc    Get chat messages for an appointment
 * @route   GET /api/chat/appointment/:appointmentId/messages
 * @access  Private
 */
export const getChatMessages = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;
    
    // Verify user has access to this appointment
    const user = await User.findById(userId);
    const doctor = await Doctor.findOne({ userId });
    
    let hasAccess = false;
    
    if (user) {
      hasAccess = user.appointmentsBooked.some(apt => apt._id.toString() === appointmentId);
    }
    
    if (!hasAccess && doctor) {
      hasAccess = doctor.bookedAppointments.some(apt => apt._id.toString() === appointmentId);
    }
    
    if (!hasAccess) {
      // Fallback: allow users who previously sent messages in this appointment to fetch history (read-only)
      const fallbackMsg = await ChatMessage.findOne({ appointmentId, senderId: userId }).lean();
      if (!fallbackMsg) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
      // Otherwise allow read-only fetch
      console.log('Fallback access granted based on existing message from user:', userId);
    }
    
    // Get messages
    const messages = await ChatMessage.find({ appointmentId })
      .sort({ createdAt: 1 })
      .limit(500);
    
    res.json({
      success: true,
      messages
    });
    
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

/**
 * @desc    Save a chat message (called by Socket.io)
 * @param   {Object} messageData - Message data
 * @returns {Promise<Object>} Saved message
 */
export const saveChatMessage = async (messageData) => {
  const message = new ChatMessage(messageData);
  await message.save();
  return message;
};

/**
 * @desc    Grant early chat access to user (doctor only)
 * @route   POST /api/chat/appointment/:appointmentId/grant-access
 * @access  Private (Doctor only)
 */
export const grantChatAccess = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;
    
    // Verify user is a doctor
    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can grant chat access'
      });
    }
    
    // Find appointment
    const appointment = doctor.bookedAppointments.id(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }
    
    // Check if appointment is confirmed
    if (appointment.status !== 'confirmed') {
      return res.status(400).json({
        success: false,
        message: 'Appointment must be confirmed first'
      });
    }
    
    // Grant access
    appointment.chatAccessGrantedAt = new Date();
    await doctor.save();
    
    // Also update in user's appointments
    const patient = await User.findById(appointment.userId);
    if (patient) {
      const userAppointment = patient.appointmentsBooked.id(appointmentId);
      if (userAppointment) {
        userAppointment.chatAccessGrantedAt = new Date();
        await patient.save();
      }
    }
    
    res.json({
      success: true,
      message: 'Chat access granted to user',
      chatAccessGrantedAt: appointment.chatAccessGrantedAt
    });
    
  } catch (error) {
    console.error('Error granting chat access:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

/**
 * @desc    Mark messages as read
 * @route   PUT /api/chat/appointment/:appointmentId/read
 * @access  Private
 */
export const markMessagesAsRead = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;
    
    await ChatMessage.updateMany(
      { 
        appointmentId,
        senderId: { $ne: userId },
        isRead: false
      },
      { isRead: true }
    );
    
    res.json({
      success: true,
      message: 'Messages marked as read'
    });
    
  } catch (error) {
    console.error('Error marking messages as read:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

/**
 * Get total unread message count for user
 */
export const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;
    const recipientIds = await getRecipientIds(userId);
    console.log(`GET /api/chats/unread-count called for user: ${userId}, recipientIds: ${recipientIds}`);
    
    // Count unread messages for this user (match any of their IDs)
    const unreadCount = await ChatMessage.countDocuments({
      recipientId: { $in: recipientIds },
      isRead: false
    });

    console.log(`GET /api/chats/unread-count -> user: ${userId}, unreadCount: ${unreadCount}`);
    
    res.json({
      success: true,
      unreadCount
    });
  } catch (error) {
    console.error('Error getting unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

/**
 * Get unread message count grouped by appointment
 */
export const getUnreadByAppointment = async (req, res) => {
  try {
    const userId = req.user.id;
    const recipientIds = await getRecipientIds(userId);
    
    console.log(`\n🔍 [DEBUG getUnreadByAppointment] userId: ${userId}`);
    console.log(`🔍 [DEBUG] recipientIds: ${recipientIds.map(id => id.toString()).join(', ')}`);
    
    // First, let's see ALL unread messages in database (for debugging)
    const allUnreadForUser = await ChatMessage.find({
      recipientId: { $in: recipientIds },
      isRead: false
    }).select('appointmentId recipientId senderId isRead createdAt message').lean();
    
    console.log(`🔍 [DEBUG] Total unread messages found: ${allUnreadForUser.length}`);
    allUnreadForUser.forEach((msg, i) => {
      console.log(`  [${i}] appointmentId: ${msg.appointmentId}, recipientId: ${msg.recipientId}, isRead: ${msg.isRead}, msg: ${msg.message?.substring(0, 20)}`);
    });
    
    // Also check ALL messages for this user regardless of isRead
    const allMessagesForUser = await ChatMessage.find({
      recipientId: { $in: recipientIds }
    }).select('appointmentId recipientId isRead message').limit(10).lean();
    console.log(`🔍 [DEBUG] Recent messages (any isRead): ${allMessagesForUser.length}`);
    allMessagesForUser.forEach((msg, i) => {
      console.log(`  [${i}] apptId: ${msg.appointmentId}, isRead: ${msg.isRead}, msg: ${msg.message?.substring(0, 15)}`);
    });
    
    // Get unread messages grouped by appointmentId
    const unreadByAppointment = {};
    
    const appointments = await ChatMessage.aggregate([
      {
        $match: {
          recipientId: { $in: recipientIds },
          isRead: false
        }
      },
      {
        $group: {
          _id: '$appointmentId',
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Convert to object format
    appointments.forEach(apt => {
      if (apt._id) {
        unreadByAppointment[apt._id] = apt.count;
      }
    });
    
    console.log(`✅ [getUnreadByAppointment] Final result: ${JSON.stringify(unreadByAppointment)}\n`);
    
    res.json({
      success: true,
      unreadByAppointment
    });
  } catch (error) {
    console.error('Error getting unread by appointment:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

/**
 * Delete all messages in a chat (appointment)
 */
export const deleteChat = async (req, res) => {
  try {
    const userId = req.user.id;
    const { appointmentId } = req.params;
    const recipientIds = await getRecipientIds(userId);
    
    // Delete all messages for this appointment where user is involved
    const result = await ChatMessage.deleteMany({
      appointmentId,
      $or: [
        { senderId: userId },
        { recipientId: { $in: recipientIds } }
      ]
    });
    
    res.json({
      success: true,
      message: 'Chat deleted successfully',
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('Error deleting chat:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

/**
 * @desc    Get patient health stats for a doctor
 * @route   GET /api/chat/appointment/:appointmentId/patient-stats
 * @access  Private (Doctor)
 */
export const getPatientStats = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;

    // First check if current user is a doctor
    const doctor = await Doctor.findOne({ userId });
    if (!doctor) {
      return res.status(403).json({ success: false, message: 'Only doctors can access patient stats' });
    }

    // Find appointment for this doctor
    const appointment = doctor.bookedAppointments.id(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const patientId = appointment.userId;
    const patient = await User.findById(patientId).select('userInfo');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    // Get daily logs for the last 7 days
    const dailyLogs = await DailyLog.find({ userId: patientId })
      .sort({ date: -1 })
      .limit(7);

    res.json({
      success: true,
      stats: {
        weight: patient.userInfo?.weight,
        height: patient.userInfo?.height,
        bmi: patient.userInfo?.bmi,
        goalCalories: patient.userInfo?.goalCalories,
        recentLogs: dailyLogs.map(log => ({
          date: log.date,
          achievedCalories: log.achievedCalories,
          targetCalories: log.targetCalories
        }))
      }
    });

  } catch (error) {
    console.error('Error fetching patient stats:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

