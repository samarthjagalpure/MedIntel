import mongoose, { Schema, Document } from 'mongoose';

/**
 * Message Model – Secure messaging between PHW and specialist per case
 */
export interface IMessage extends Document {
    caseId: mongoose.Types.ObjectId;
    senderId: mongoose.Types.ObjectId;
    senderRole: 'phw' | 'specialist' | 'admin';
    messageType: 'text' | 'voice';
    message?: string;
    voiceUrl?: string;
    createdAt: Date;
}

const MessageSchema: Schema = new Schema({
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['phw', 'specialist', 'doctor', 'admin'], required: true },
    messageType: { type: String, enum: ['text', 'voice'], default: 'text' },
    message: { type: String, required: false, maxlength: 2000 },
    voiceUrl: { type: String, required: false },
    createdAt: { type: Date, default: Date.now }
});

MessageSchema.index({ caseId: 1, createdAt: 1 });

export default mongoose.model<IMessage>('Message', MessageSchema);
