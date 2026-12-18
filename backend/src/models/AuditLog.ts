import mongoose, { Schema, Document } from 'mongoose';

/**
 * AuditLog Model – Immutable audit trail for compliance
 * Tracks every significant action in the system
 */
export interface IAuditLog extends Document {
    userId: mongoose.Types.ObjectId;
    action: string;
    resource: string;
    resourceId: string;
    caseId?: mongoose.Types.ObjectId;
    details: string;
    ipAddress: string;
    createdAt: Date;
}

const AuditLogSchema: Schema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true }, // e.g. 'CREATE_CASE', 'REQUEST_SECOND_OPINION'
    resource: { type: String, required: true }, // e.g. 'Case', 'SpecialistOpinion'
    resourceId: { type: String, required: true },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case' },
    details: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now }
});

// Immutable – no updates allowed by design
AuditLogSchema.index({ userId: 1, createdAt: -1 });
AuditLogSchema.index({ resource: 1, resourceId: 1 });

export default mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
