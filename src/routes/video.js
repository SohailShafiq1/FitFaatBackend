import express from 'express';
import {
  endRoom,
  generateVideoToken,
  getActiveRooms,
  getRoomInfo
} from '../controllers/videoController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   POST /api/video/token
 * @desc    Generate Twilio Video access token
 * @access  Private
 */
router.post('/token', protect, generateVideoToken);

/**
 * @route   GET /api/video/rooms/:roomName
 * @desc    Get room information
 * @access  Private
 */
router.get('/rooms/:roomName', protect, getRoomInfo);

/**
 * @route   POST /api/video/rooms/:roomName/end
 * @desc    End a video call room
 * @access  Private
 */
router.post('/rooms/:roomName/end', protect, endRoom);

/**
 * @route   GET /api/video/active-rooms
 * @desc    Get all active rooms
 * @access  Private
 */
router.get('/active-rooms', protect, getActiveRooms);

export default router;
