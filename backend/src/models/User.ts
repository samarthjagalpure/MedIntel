import mongoose, { Schema, Document } from 'mongoose';

/**
 * User Model – Extended for CDSS RBAC
 * Roles: phw (Primary Healthcare Worker), specialist, admin
 * Specialists have specialty + availability tracking for auto-assignment
 */
export interface IUser extends Document {
    username: string;
    email: string;
    passwordHash: string;
    role: 'phw' | 'specialist' | 'doctor' | 'admin';
    specialty?: string;
    degree?: string;
    experience?: string;
    clinicName?: string;
    contactInfo?: {
        phone?: string;
        address?: string;
    };
    isAvailable: boolean;
    caseloadCount: number;
    resetPasswordToken?: string;
    resetPasswordExpires?: Date;
    createdAt: Date;
}

const UserSchema: Schema = new Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['phw', 'specialist', 'doctor', 'admin'], default: 'phw' },
    specialty: { type: String, default: '' },
    degree: { type: String, default: '' },
    experience: { type: String, default: '' },
    clinicName: { type: String, default: '' },
    contactInfo: {
        phone: { type: String, default: '' },
        address: { type: String, default: '' }
    },
    isAvailable: { type: Boolean, default: true },
    caseloadCount: { type: Number, default: 0 },
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

// Index for specialist assignment queries
UserSchema.index({ role: 1, isAvailable: 1, caseloadCount: 1 });

export default mongoose.model<IUser>('User', UserSchema);
