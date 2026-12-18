import mongoose, { Schema, Document } from 'mongoose';

/**
 * Case Model – Core of the CDSS workflow
 * Status lifecycle: NEW → AI_REVIEWED → SECOND_OPINION_REQUESTED → DOCTOR_REVIEWED → CLOSED
 * Priority: 1 (LOW) to 5 (CRITICAL) – auto-calculated from AI risk assessment
 */
export type CaseStatus = 'NEW' | 'AI_REVIEWED' | 'SECOND_OPINION_REQUESTED' | 'DOCTOR_REVIEWED' | 'CLOSED';

export interface ICase extends Document {
    patientName: string;
    age: number;
    gender: string;
    symptoms: string[];
    vitals: {
        bloodPressure: string;
        heartRate: number;
        temperature: number;
        spO2: number;
    };
    medicalHistory: string[];
    attachments: Array<{
        filename: string;
        originalName: string;
        ocrText?: string;
        uploadDate: Date;
    }>;
    status: CaseStatus;
    priority: number;
    createdBy: mongoose.Types.ObjectId;
    assignedSpecialist?: mongoose.Types.ObjectId;
    aiRecommendation?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    callActive: boolean;
    callStartedAt?: Date;
    callEndedAt?: Date;
}

const CaseSchema: Schema = new Schema({
    patientName: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 0, max: 150 },
    gender: { type: String, required: true, enum: ['Male', 'Female', 'Other'] },
    symptoms: [{ type: String, trim: true }],
    vitals: {
        bloodPressure: { type: String, default: '120/80' },
        heartRate: { type: Number, default: 72 },
        temperature: { type: Number, default: 98.6 },
        spO2: { type: Number, default: 98 }
    },
    medicalHistory: [{ type: String, trim: true }],
    attachments: [{
        filename: String,
        originalName: String,
        ocrText: String,
        uploadDate: { type: Date, default: Date.now }
    }],
    status: {
        type: String,
        enum: ['NEW', 'AI_REVIEWED', 'SECOND_OPINION_REQUESTED', 'DOCTOR_REVIEWED', 'CLOSED'],
        default: 'NEW'
    },
    priority: { type: Number, default: 1, min: 1, max: 5 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedSpecialist: { type: Schema.Types.ObjectId, ref: 'User' },
    aiRecommendation: { type: Schema.Types.ObjectId, ref: 'AIRecommendation' },
    callActive: { type: Boolean, default: false },
    callStartedAt: { type: Date },
    callEndedAt: { type: Date }
}, { timestamps: true });

// Indexes for filtering, search, and specialist queries
CaseSchema.index({ status: 1, priority: -1 });
CaseSchema.index({ createdBy: 1 });
CaseSchema.index({ assignedSpecialist: 1, status: 1 });
CaseSchema.index({ patientName: 'text', symptoms: 'text' });

export default mongoose.model<ICase>('Case', CaseSchema);
