import mongoose, { Schema, Document } from 'mongoose';

/**
 * Notification Model – In-app notifications for case events
 * Types: case_assigned, opinion_submitted, status_changed, message_received
 */
export interface INotification extends Document {
    userId: mongoose.Types.ObjectId;
    message: string;
    type: 'case_assigned' | 'opinion_submitted' | 'status_changed' | 'message_received' | 'emergency_alert';
    caseId?: mongoose.Types.ObjectId;
    isRead: boolean;
    createdAt: Date;
}

const NotificationSchema: Schema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    type: {
        type: String,
        enum: ['case_assigned', 'opinion_submitted', 'status_changed', 'message_received', 'emergency_alert'],
        required: true
    },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case' },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export default mongoose.model<INotification>('Notification', NotificationSchema);
