import Notification from '../models/Notification';

/**
 * Notification Service – Centralized notification dispatcher
 * Triggers on: case assignment, specialist response, status changes, messages
 */
export class NotificationService {

    /** Send a notification to a specific user */
    static async notifyUser(
        userId: string,
        message: string,
        type: 'case_assigned' | 'opinion_submitted' | 'status_changed' | 'message_received' | 'emergency_alert',
        caseId?: string
    ) {
        try {
            const notification = new Notification({
                userId,
                message,
                type,
                caseId: caseId || undefined,
                isRead: false
            });
            await notification.save();
            return notification;
        } catch (error) {
            console.error('[NotificationService] Failed to create notification:', error);
            return null;
        }
    }

    /** Get all unread notifications for a user */
    static async getUnreadCount(userId: string): Promise<number> {
        return Notification.countDocuments({ userId, isRead: false });
    }

    /** Get paginated notifications for a user */
    static async getUserNotifications(userId: string, page: number = 1, limit: number = 20) {
        const skip = (page - 1) * limit;
        const [notifications, total] = await Promise.all([
            Notification.find({ userId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('caseId', 'patientName status'),
            Notification.countDocuments({ userId })
        ]);
        return { notifications, total, page, totalPages: Math.ceil(total / limit) };
    }

    /** Mark a notification as read */
    static async markAsRead(notificationId: string, userId: string) {
        return Notification.findOneAndUpdate(
            { _id: notificationId, userId },
            { isRead: true },
            { new: true }
        );
    }

    /** Mark all notifications as read for a user */
    static async markAllAsRead(userId: string) {
        return Notification.updateMany({ userId, isRead: false }, { isRead: true });
    }
}
