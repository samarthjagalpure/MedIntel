import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { NotificationService } from '../services/notificationService';

/**
 * Notification Controller – User notification management
 */

// GET /notifications – Get user's notifications
export const getNotifications = async (req: AuthRequest, res: Response) => {
    try {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 20;
        const result = await NotificationService.getUserNotifications(req.user!.userId, page, limit);
        const unreadCount = await NotificationService.getUnreadCount(req.user!.userId);
        res.json({ ...result, unreadCount });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// PUT /notifications/:id/read – Mark notification as read
export const markRead = async (req: AuthRequest, res: Response) => {
    try {
        const notification = await NotificationService.markAsRead(req.params.id, req.user!.userId);
        if (!notification) return res.status(404).json({ message: 'Notification not found' });
        res.json(notification);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// PUT /notifications/read-all – Mark all as read
export const markAllRead = async (req: AuthRequest, res: Response) => {
    try {
        await NotificationService.markAllAsRead(req.user!.userId);
        res.json({ message: 'All notifications marked as read' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};
