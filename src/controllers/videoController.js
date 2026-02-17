import twilio from 'twilio';

const AccessToken = twilio.jwt.AccessToken;
const VideoGrant = AccessToken.VideoGrant;

// Twilio credentials from environment variables
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || 'AC904a516386c9b67c9e8db0f33cd03a4c';
const TWILIO_API_KEY_SID = process.env.TWILIO_API_KEY_SID || 'SK84439d07fe5c90778dcb3a940f2ab912';
const TWILIO_API_KEY_SECRET = process.env.TWILIO_API_KEY_SECRET || 'CNSNSsX2BT3axQJ9F2isiZHIGxkQorQq';

// Store active rooms (in production, use Redis or database)
const activeRooms = new Map();

/**
 * @route   POST /api/video/token
 * @desc    Generate Twilio Video access token
 * @access  Private
 */
export const generateVideoToken = async (req, res) => {
  try {
    const { roomName, userId, userName } = req.body;

    if (!roomName || !userId) {
      return res.status(400).json({
        success: false,
        message: 'roomName and userId are required'
      });
    }

    // Create an access token
    const token = new AccessToken(
      TWILIO_ACCOUNT_SID,
      TWILIO_API_KEY_SID,
      TWILIO_API_KEY_SECRET,
      {
        identity: userId,
        ttl: 3600 // Token valid for 1 hour
      }
    );

    // Create a video grant for this token
    const videoGrant = new VideoGrant({
      room: roomName
    });

    // Add the video grant to the token
    token.addGrant(videoGrant);

    // Store room information
    if (!activeRooms.has(roomName)) {
      activeRooms.set(roomName, {
        name: roomName,
        participants: [],
        createdAt: new Date(),
        status: 'active'
      });
    }

    // Add participant to room
    const room = activeRooms.get(roomName);
    if (!room.participants.find(p => p.userId === userId)) {
      room.participants.push({
        userId,
        userName: userName || userId,
        joinedAt: new Date()
      });
    }

    console.log('✅ Generated Twilio video token for user:', userId, 'in room:', roomName);

    res.json({
      success: true,
      token: token.toJwt(),
      roomName,
      identity: userId
    });
  } catch (error) {
    console.error('Error generating video token:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate video token',
      error: error.message
    });
  }
};

/**
 * @route   GET /api/video/rooms/:roomName
 * @desc    Get room information
 * @access  Private
 */
export const getRoomInfo = async (req, res) => {
  try {
    const { roomName } = req.params;

    const room = activeRooms.get(roomName);

    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    res.json({
      success: true,
      room: {
        name: room.name,
        participants: room.participants,
        participantCount: room.participants.length,
        status: room.status,
        createdAt: room.createdAt
      }
    });
  } catch (error) {
    console.error('Error getting room info:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get room info',
      error: error.message
    });
  }
};

/**
 * @route   POST /api/video/rooms/:roomName/end
 * @desc    End a video call room
 * @access  Private
 */
export const endRoom = async (req, res) => {
  try {
    const { roomName } = req.params;
    const { userId } = req.body;

    const room = activeRooms.get(roomName);

    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    // Remove participant
    room.participants = room.participants.filter(p => p.userId !== userId);

    // If no participants left, mark room as ended
    if (room.participants.length === 0) {
      room.status = 'ended';
      room.endedAt = new Date();
      
      // Clean up room after 5 minutes
      setTimeout(() => {
        activeRooms.delete(roomName);
        console.log('🗑️ Cleaned up room:', roomName);
      }, 5 * 60 * 1000);
    }

    console.log('👋 User left room:', userId, 'from', roomName);

    res.json({
      success: true,
      message: 'Left room successfully',
      remainingParticipants: room.participants.length
    });
  } catch (error) {
    console.error('Error ending room:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to end room',
      error: error.message
    });
  }
};

/**
 * @route   GET /api/video/active-rooms
 * @desc    Get all active rooms
 * @access  Private
 */
export const getActiveRooms = async (req, res) => {
  try {
    const rooms = Array.from(activeRooms.entries())
      .map(([name, room]) => ({
        name,
        participantCount: room.participants.length,
        status: room.status,
        createdAt: room.createdAt
      }))
      .filter(room => room.status === 'active');

    res.json({
      success: true,
      rooms,
      count: rooms.length
    });
  } catch (error) {
    console.error('Error getting active rooms:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get active rooms',
      error: error.message
    });
  }
};
