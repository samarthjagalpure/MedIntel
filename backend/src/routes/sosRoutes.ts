import express from 'express';
import { Response } from 'express';
import { AuthRequest, authMiddleware } from '../middleware/authMiddleware';
import User from '../models/User';

const router = express.Router();

/**
 * POST /api/sos/global
 * PHW triggers a global emergency — broadcasts their profile info to all doctors
 */
router.post('/global', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        console.log(`🚨 [SOS] Hit by userId=${req.user?.userId} role=${req.user?.role}`);

        if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

        // Fetch PHW profile from DB
        const phwUser = await User.findById(req.user.userId);
        if (!phwUser) return res.status(404).json({ message: 'User not found' });

        console.log(`✅ [SOS] PHW = ${phwUser.username}, clinic = ${phwUser.clinicName}`);

        const phwInfo = {
            name: phwUser.username,
            clinic: phwUser.clinicName || '',
            phone: phwUser.contactInfo?.phone || '',
            address: phwUser.contactInfo?.address || '',
            email: phwUser.email
        };

        // Find all doctors to count
        const allDoctors = await User.find({ role: { $in: ['doctor', 'specialist'] } }).select('_id');
        console.log(`👥 [SOS] ${allDoctors.length} doctors found`);

        // Broadcast via Socket.io
        const { getIO } = require('../socket');
        const io = getIO();

        if (io) {
            io.emit('emergency_broadcast', {
                caseId: null,
                message: `🚨 EMERGENCY SOS from ${phwUser.username}: Immediate clinical attention required!`,
                timestamp: new Date(),
                phwId: req.user.userId,
                phw: phwInfo
            });
            console.log(`📡 [SOS] Broadcast emitted!`);
        } else {
            console.warn(`⚠️ [SOS] Socket not available`);
        }

        return res.json({ success: true, alertedCount: allDoctors.length, phw: phwInfo });

    } catch (err: any) {
        console.error('❌ [SOS] Error:', err);
        return res.status(500).json({ message: 'SOS failed', error: err.message });
    }
});

export default router;
