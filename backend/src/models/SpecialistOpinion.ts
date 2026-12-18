import mongoose, { Schema, Document } from 'mongoose';

/**
 * SpecialistOpinion Model – Stores second opinions from specialists
 * Links specialist doctor → case with their clinical assessment
 */
export interface ISpecialistOpinion extends Document {
    caseId: mongoose.Types.ObjectId;
    specialistId: mongoose.Types.ObjectId;
    diagnosis: string;
    recommendation: string;
    notes: string;
    agreesWithAI: boolean;
    createdAt: Date;
}

const SpecialistOpinionSchema: Schema = new Schema({
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
    specialistId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    diagnosis: { type: String, required: true },
    recommendation: { type: String, required: true },
    notes: { type: String, default: '' },
    agreesWithAI: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

SpecialistOpinionSchema.index({ caseId: 1 });
SpecialistOpinionSchema.index({ specialistId: 1 });

export default mongoose.model<ISpecialistOpinion>('SpecialistOpinion', SpecialistOpinionSchema);
