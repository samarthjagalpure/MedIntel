import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import Message from '../models/Message';
import Case from '../models/Case';
import { NotificationService } from '../services/notificationService';
import { AuditService } from '../services/auditService';

/**
 * Message Controller – Secure per-case messaging between PHW and specialist
 */

// POST /cases/:id/messages – Send a message
export const sendMessage = async (req: AuthRequest, res: Response) => {
    try {
        const caseDoc = await Case.findById(req.params.id);
        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        const msg = new Message({
            caseId: req.params.id,
            senderId: req.user!.userId,
            senderRole: req.user!.role,
            messageType: req.body.messageType || 'text',
            message: req.body.message,
            voiceUrl: req.body.voiceUrl
        });
        await msg.save();

        // Notify the other party
        const isSpecialist = ['specialist', 'doctor'].includes(req.user!.role);
        const recipientId = isSpecialist
            ? caseDoc.createdBy?.toString()
            : caseDoc.assignedSpecialist?.toString();

        if (recipientId) {
            await NotificationService.notifyUser(recipientId, `New message on case: ${caseDoc.patientName}`, 'message_received', caseDoc._id.toString());
        } else {
            console.warn(`[MessageController] No recipient found for case ${caseDoc._id}. Role: ${req.user!.role}`);
        }

        await AuditService.logAction(req.user!.userId, 'SEND_MESSAGE', 'Message', msg._id.toString(), `Case: ${req.params.id}`, req.ip || '', req.params.id);

        const populated = await Message.findById(msg._id).populate('senderId', 'username role');
        res.status(201).json(populated);
    } catch (err: any) {
        console.error('[MessageController] Error:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

// GET /cases/:id/messages – Get all messages for a case
export const getMessages = async (req: AuthRequest, res: Response) => {
    try {
        const messages = await Message.find({ caseId: req.params.id })
            .sort({ createdAt: 1 })
            .populate('senderId', 'username role');

        res.json(messages);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};
