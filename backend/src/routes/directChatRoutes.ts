import express from 'express';
import { Response } from 'express';
import { AuthRequest, authMiddleware } from '../middleware/authMiddleware';
import User from '../models/User';

const router = express.Router();

// In-memory store for direct messages during a session
// In production, this would be a DirectMessage MongoDB collection
const directMessages: Record<string, any[]> = {};

const roomKey = (a: string, b: string) => [a, b].sort().join('_');

/**
 * POST /api/direct-chat/send
 * Send a real-time direct message from doctor to PHW (or vice versa)
 */
router.post('/send', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { recipientId, text, messageType, voiceUrl } = req.body;
        if (!recipientId || (!text?.trim() && !voiceUrl)) {
            return res.status(400).json({ message: 'recipientId and either text or voiceUrl are required' });
        }

        const senderId = req.user!.userId;
        const sender = await User.findById(senderId).select('username role');
        if (!sender) return res.status(404).json({ message: 'Sender not found' });

        const msg = {
            id: Math.random().toString(36).slice(2),
            senderId,
            senderName: sender.username,
            senderRole: sender.role,
            recipientId,
            messageType: messageType || 'text',
            text: text?.trim(),
            voiceUrl,
            timestamp: new Date()
        };

        // Store in memory
        const key = roomKey(senderId, recipientId);
        if (!directMessages[key]) directMessages[key] = [];
        directMessages[key].push(msg);

        // Emit via Socket.io to recipient's room
        const { getIO } = require('../socket');
        const io = getIO();
        if (io) {
            io.to(recipientId).emit('direct_message', msg);
            io.to(senderId).emit('direct_message', msg); // echo to sender
            console.log(`💬 [DM] ${sender.username} → ${recipientId}: ${messageType === 'voice' ? '[Voice Note]' : (text?.trim() || '')}`);
        }

        return res.json({ success: true, message: msg });
    } catch (err: any) {
        console.error('❌ [DirectChat] send error:', err);
        return res.status(500).json({ message: 'Failed to send message', error: err.message });
    }
});

/**
 * GET /api/direct-chat/history/:userId
 * Get message history between logged-in user and another user
 */
router.get('/history/:userId', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const myId = req.user!.userId;
        const key = roomKey(myId, req.params.userId);
        const history = directMessages[key] || [];
        return res.json(history);
    } catch (err: any) {
        return res.status(500).json({ message: 'Failed to get history', error: err.message });
    }
});

/**
 * GET /api/direct-chat/user/:userId
 * Get user profile by ID (so the doctor can see who they're chatting with)
 */
router.get('/user/:userId', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const user = await User.findById(req.params.userId).select('username role clinicName contactInfo email');
        if (!user) return res.status(404).json({ message: 'User not found' });
        return res.json(user);
    } catch (err: any) {
        return res.status(500).json({ message: 'Failed to fetch user', error: err.message });
    }
});


/**
 * POST /api/direct-chat/lookup
 * Find a user's ID by email (used when phwId is not in the SOS alert)
 */
router.post('/lookup', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'email required' });
        const user = await User.findOne({ email }).select('_id username role');
        if (!user) return res.status(404).json({ message: 'User not found' });
        return res.json({ id: user._id.toString(), username: user.username, role: user.role });
    } catch (err: any) {
        return res.status(500).json({ message: 'Lookup failed', error: err.message });
    }
});

export default router;
