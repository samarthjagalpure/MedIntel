import mongoose, { Schema, Document } from 'mongoose';

/**
 * AIRecommendation Model – Stores AI clinical analysis results
 * Linked 1:1 to a Case. Contains diagnoses, risk level, recommended tests, and treatment suggestions.
 */
export interface IAIRecommendation extends Document {
    caseId: mongoose.Types.ObjectId;
    diagnoses: Array<{ name: string; probability: number }>;
    confidenceScore: number;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    recommendations: string[];
    recommendedTests: string[];
    treatmentSuggestions: string[];
    explanation: string;
    redFlags: string[];
    createdAt: Date;
}

const AIRecommendationSchema: Schema = new Schema({
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true, unique: true },
    diagnoses: [{
        name: { type: String, required: true },
        probability: { type: Number, required: true, min: 0, max: 1 }
    }],
    confidenceScore: { type: Number, required: true, min: 0, max: 1 },
    riskLevel: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], required: true },
    recommendations: [{ type: String }],
    recommendedTests: [{ type: String }],
    treatmentSuggestions: [{ type: String }],
    explanation: { type: String, required: true },
    redFlags: [{ type: String }],
    createdAt: { type: Date, default: Date.now }
});

// 1:1 relationship with Case ensures no duplicate analysis

export default mongoose.model<IAIRecommendation>('AIRecommendation', AIRecommendationSchema);
