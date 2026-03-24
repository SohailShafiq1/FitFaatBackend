import * as Expo from 'expo-server-sdk';
import PushToken from '../models/PushToken.js';

const expo = new Expo.Expo();

/**
 * Send push notification to all active users
 */
export const sendNewsNotification = async (newsTitle, newsDescription) => {
  try {
    console.log('\n🔄 Starting notification send process...');
    
    // Get all active push tokens
    const pushTokens = await PushToken.find({ isActive: true });

    console.log(`📊 Found ${pushTokens.length} active push tokens in database`);
    
    if (pushTokens.length === 0) {
      console.log('⚠️ No active push tokens found in database. Make sure:');
      console.log('  1. Users have opened the app');
      console.log('  2. Granted notification permissions');
      console.log('  3. Token registration endpoint is working');
      return { sent: 0, failed: 0, total: 0 };
    }

    // Log token details
    pushTokens.forEach((pt, idx) => {
      console.log(`  Token ${idx + 1}: userId=${pt.userId}, active=${pt.isActive}`);
    });

    console.log(`\n📢 Preparing to send notification to ${pushTokens.length} devices...`);
    console.log(`   Title: "${newsTitle}"`);
    console.log(`   Body: "${newsDescription}"`);

    // Prepare messages
    const messages = [];
    let invalidCount = 0;
    
    for (const tokenDoc of pushTokens) {
      const token = tokenDoc.expoPushToken;

      // Check if token is valid
      if (!Expo.isExpoPushToken(token)) {
        console.log(`❌ Invalid token detected: ${token}`);
        invalidCount++;
        continue;
      }

      messages.push({
        to: token,
        sound: 'default',
        title: '📰 ' + newsTitle,
        body: newsDescription || 'New news has been published',
        data: {
          type: 'news',
          title: newsTitle,
          description: newsDescription,
        },
        badge: 1,
        priority: 'high',
      });
    }

    if (invalidCount > 0) {
      console.log(`⚠️ Skipped ${invalidCount} invalid tokens`);
    }
    
    console.log(`✅ Prepared ${messages.length} valid messages to send`);

    // Send notifications in chunks (Expo API limit is 100 per request)
    const chunks = expo.chunkPushNotifications(messages);
    console.log(`📦 Split into ${chunks.length} chunk(s) for sending`);
    
    const tickets = [];
    let sentCount = 0;
    let failedCount = 0;

    for (const [idx, chunk] of chunks.entries()) {
      try {
        console.log(`\n📤 Sending chunk ${idx + 1}/${chunks.length} (${chunk.length} messages)...`);
        const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
        tickets.push(...ticketChunk);
        sentCount += chunk.length;
        console.log(`✅ Chunk ${idx + 1} sent successfully`);
        
        // Log ticket details
        ticketChunk.forEach((ticket, ticketIdx) => {
          if (ticket.status === 'error') {
            console.log(`   ❌ Ticket ${ticketIdx + 1}: Error - ${ticket.message}`);
          } else {
            console.log(`   ✅ Ticket ${ticketIdx + 1}: ID = ${ticket.id}`);
          }
        });
      } catch (error) {
        console.error(`❌ Error sending chunk ${idx + 1}:`, error.message);
        failedCount += chunk.length;
      }
    }

    // Check for errors in tickets
    let errorCount = 0;
    for (const ticket of tickets) {
      if (ticket.status === 'error') {
        console.error(`❌ Notification error: ${ticket.message}`);
        if (ticket.details?.error === 'InvalidCredentials') {
          console.log(`⚠️ Invalid token - might need to deactivate`);
        }
        errorCount++;
      }
    }

    console.log(`\n📊 ═════════════════════════════════════`);
    console.log(`📊 NOTIFICATION SEND SUMMARY`);
    console.log(`📊 ═════════════════════════════════════`);
    console.log(`   ✅ Total Sent: ${sentCount}`);
    console.log(`   ❌ Total Failed: ${failedCount + errorCount}`);
    console.log(`   📈 From Database: ${pushTokens.length}`);
    console.log(`   🔄 Status: ${sentCount > 0 ? 'SUCCESS' : 'FAILED'}`);
    console.log(`📊 ═════════════════════════════════════\n`);

    return { sent: sentCount, failed: failedCount + errorCount, total: pushTokens.length };
  } catch (error) {
    console.error('❌ Error sending news notification:', error);
    throw error;
  }
};

/**
 * Send push notification to a specific user (for chat messages)
 */
export const sendChatNotification = async (recipientUserId, senderName, messagePreview, appointmentId) => {
  try {
    console.log(`\n💬 Sending chat notification to user: ${recipientUserId}`);
    
    // Get the push token for this user
    const pushToken = await PushToken.findOne({ userId: recipientUserId, isActive: true });
    
    if (!pushToken) {
      console.log(`⚠️ No active push token found for user: ${recipientUserId}`);
      return { sent: false, reason: 'No push token' };
    }

    const token = pushToken.expoPushToken;
    
    if (!Expo.isExpoPushToken(token)) {
      console.log(`❌ Invalid push token for user: ${recipientUserId}`);
      return { sent: false, reason: 'Invalid token' };
    }

    // Truncate message preview
    const truncatedMessage = messagePreview.length > 50 
      ? messagePreview.substring(0, 47) + '...' 
      : messagePreview;

    const message = {
      to: token,
      sound: 'default',
      title: `💬 ${senderName}`,
      body: truncatedMessage,
      data: {
        type: 'chat',
        appointmentId: appointmentId,
        senderName: senderName,
      },
      badge: 1,
      priority: 'high',
      channelId: 'chat',
    };

    try {
      const [ticket] = await expo.sendPushNotificationsAsync([message]);
      
      if (ticket.status === 'ok') {
        console.log(`✅ Chat notification sent to user: ${recipientUserId}`);
        return { sent: true, ticketId: ticket.id };
      } else {
        console.error(`❌ Chat notification failed: ${ticket.message}`);
        return { sent: false, reason: ticket.message };
      }
    } catch (error) {
      console.error(`❌ Error sending chat notification:`, error.message);
      return { sent: false, reason: error.message };
    }
  } catch (error) {
    console.error('❌ Error in sendChatNotification:', error);
    return { sent: false, reason: error.message };
  }
};

/**
 * Send appointment reminder notification
 */
export const sendAppointmentReminder = async (userId, doctorName, appointmentTime, appointmentId) => {
  try {
    console.log(`\n📅 Sending appointment reminder to user: ${userId}`);
    
    // Get the push token for this user
    const pushToken = await PushToken.findOne({ userId: userId, isActive: true });
    
    if (!pushToken) {
      console.log(`⚠️ No active push token found for user: ${userId}`);
      return { sent: false, reason: 'No push token' };
    }

    const token = pushToken.expoPushToken;
    
    if (!Expo.isExpoPushToken(token)) {
      console.log(`❌ Invalid push token for user: ${userId}`);
      return { sent: false, reason: 'Invalid token' };
    }

    const message = {
      to: token,
      sound: 'default',
      title: '📅 Appointment Reminder',
      body: `Your appointment with ${doctorName} is in 15 minutes`,
      data: {
        type: 'appointment',
        appointmentId: appointmentId,
        doctorName: doctorName,
        appointmentTime: appointmentTime,
      },
      badge: 1,
      priority: 'high',
      channelId: 'appointments',
    };

    try {
      const [ticket] = await expo.sendPushNotificationsAsync([message]);
      
      if (ticket.status === 'ok') {
        console.log(`✅ Appointment reminder sent to user: ${userId}`);
        return { sent: true, ticketId: ticket.id };
      } else {
        console.error(`❌ Appointment reminder failed: ${ticket.message}`);
        return { sent: false, reason: ticket.message };
      }
    } catch (error) {
      console.error(`❌ Error sending appointment reminder:`, error.message);
      return { sent: false, reason: error.message };
    }
  } catch (error) {
    console.error('❌ Error in sendAppointmentReminder:', error);
    return { sent: false, reason: error.message };
  }
};

/**
 * Send notification to doctor when patient books appointment
 */
export const sendNewAppointmentNotification = async (doctorId, patientName, appointmentDate, appointmentTime) => {
  try {
    console.log(`\n🗓️ Sending new appointment notification to doctor: ${doctorId}`);
    
    // Get the push token for this doctor
    const pushToken = await PushToken.findOne({ userId: doctorId, isActive: true });
    
    if (!pushToken) {
      console.log(`⚠️ No active push token found for doctor: ${doctorId}`);
      return { sent: false, reason: 'No push token' };
    }

    const token = pushToken.expoPushToken;
    
    if (!Expo.isExpoPushToken(token)) {
      console.log(`❌ Invalid push token for doctor: ${doctorId}`);
      return { sent: false, reason: 'Invalid token' };
    }

    const message = {
      to: token,
      sound: 'default',
      title: '📋 New Appointment Booking',
      body: `${patientName} booked an appointment for ${appointmentDate} at ${appointmentTime}`,
      data: {
        type: 'appointment',
        patientName: patientName,
      },
      badge: 1,
      priority: 'high',
      channelId: 'appointments',
    };

    try {
      const [ticket] = await expo.sendPushNotificationsAsync([message]);
      
      if (ticket.status === 'ok') {
        console.log(`✅ New appointment notification sent to doctor: ${doctorId}`);
        return { sent: true, ticketId: ticket.id };
      } else {
        console.error(`❌ New appointment notification failed: ${ticket.message}`);
        return { sent: false, reason: ticket.message };
      }
    } catch (error) {
      console.error(`❌ Error sending new appointment notification:`, error.message);
      return { sent: false, reason: error.message };
    }
  } catch (error) {
    console.error('❌ Error in sendNewAppointmentNotification:', error);
    return { sent: false, reason: error.message };
  }
};

/**
 * Send daily streak reminder notification
 * Reminds user to log their food intake to maintain their streak
 */
export const sendStreakReminder = async (userId, currentStreak) => {
  try {
    console.log(`\n🔥 Sending streak reminder to user: ${userId}`);
    
    // Get the push token for this user
    const pushToken = await PushToken.findOne({ userId: userId, isActive: true });
    
    if (!pushToken) {
      console.log(`⚠️ No active push token found for user: ${userId}`);
      return { sent: false, reason: 'No push token' };
    }

    const token = pushToken.expoPushToken;
    
    if (!Expo.isExpoPushToken(token)) {
      console.log(`❌ Invalid push token for user: ${userId}`);
      return { sent: false, reason: 'Invalid token' };
    }

    // Customize message based on streak count
    let title, body;
    if (currentStreak === 0) {
      title = '🔥 Start Your Streak!';
      body = 'Log your first food entry today and start building your streak!';
    } else if (currentStreak < 7) {
      title = `🔥 Keep Your ${currentStreak}-Day Streak Alive!`;
      body = `Don't break it now! Log your food intake within the next 12 hours.`;
    } else if (currentStreak < 30) {
      title = `🔥 Amazing ${currentStreak}-Day Streak!`;
      body = `You're on fire! Keep going and log your food today.`;
    } else {
      title = `🔥 Outstanding ${currentStreak}-Day Streak!`;
      body = `You're a streak champion! Keep maintaining this incredible habit.`;
    }

    const message = {
      to: token,
      sound: 'default',
      title: title,
      body: body,
      data: {
        type: 'streak',
        currentStreak: currentStreak.toString(),
      },
      badge: 1,
      priority: 'high',
      channelId: 'streak',
    };

    try {
      const [ticket] = await expo.sendPushNotificationsAsync([message]);
      
      if (ticket.status === 'ok') {
        console.log(`✅ Streak reminder sent to user: ${userId}`);
        return { sent: true, ticketId: ticket.id };
      } else {
        console.error(`❌ Streak reminder failed: ${ticket.message}`);
        return { sent: false, reason: ticket.message };
      }
    } catch (error) {
      console.error(`❌ Error sending streak reminder:`, error.message);
      return { sent: false, reason: error.message };
    }
  } catch (error) {
    console.error('❌ Error in sendStreakReminder:', error);
    return { sent: false, reason: error.message };
  }
};
