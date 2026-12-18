import AuditLog from '../models/AuditLog';

/**
 * Audit Service – Immutable compliance logging
 * Every significant clinical action is recorded for regulatory compliance.
 */
export class AuditService {

    /** Log a clinical action */
    static async logAction(
        userId: string,
        action: string,
        resource: string,
        resourceId: string,
        details: string = '',
        ipAddress: string = '',
        caseId?: string
    ) {
        try {
            const log = new AuditLog({
                userId,
                action,
                resource,
                resourceId,
                caseId,
                details,
                ipAddress
            });
            await log.save();
            return log;
        } catch (error) {
            // Audit failures should never crash the app but must be logged
            console.error('[AuditService] Failed to create audit log:', error);
        }
    }

    /** Get audit logs for a specific resource */
    static async getResourceLogs(resource: string, resourceId: string) {
        return AuditLog.find({ resource, resourceId })
            .sort({ createdAt: -1 })
            .populate('userId', 'username role');
    }

    /** Get audit logs for a specific user */
    static async getUserLogs(userId: string, page: number = 1, limit: number = 50) {
        const skip = (page - 1) * limit;
        return AuditLog.find({ userId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
    }
}
