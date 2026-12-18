import mongoose, { Schema, Document } from 'mongoose';

export interface IPatient extends Document {
    name: string;
    age: number;
    gender: string;
    contact: string;
    symptoms: string[];
    history: string[];
    vitals: {
        bloodPressure: string;
        heartRate: number;
        temperature: number;
        spO2: number;
    };
    riskLevel: 'Normal' | 'Moderate' | 'Critical';
    riskScore: number;
    aiSummary: string;
    createdBy?: mongoose.Types.ObjectId;
    documents: Array<{
        filename: string;
        ocrText: string;
        ipfsHash: string;
        uploadDate: Date;
    }>;
    createdAt: Date;
    updatedAt: Date;
}

const PatientSchema: Schema = new Schema({
    name: { type: String, required: true },
    age: { type: Number, required: true },
    gender: { type: String, required: true },
    contact: { type: String, required: true },
    symptoms: [{ type: String }],
    history: [{ type: String }],
    vitals: {
        bloodPressure: { type: String },
        heartRate: { type: Number },
        temperature: { type: Number },
        spO2: { type: Number }
    },
    riskLevel: { type: String, enum: ['Normal', 'Moderate', 'Critical'], default: 'Normal' },
    riskScore: { type: Number, default: 0 },
    aiSummary: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    documents: [{
        filename: String,
        ocrText: String,
        ipfsHash: String,
        uploadDate: { type: Date, default: Date.now }
    }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

export default mongoose.model<IPatient>('Patient', PatientSchema);
