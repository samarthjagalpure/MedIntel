import User from '../models/User';

/**
 * Specialist Assignment Service
 * Auto-assigns cases to the best available specialist based on:
 * 1. Availability (isAvailable = true)
 * 2. Specialty match (if specified)
 * 3. Lowest current caseload
 */
export class SpecialistAssignmentService {

    /**
     * Find and assign the best available specialist.
     * Returns the assigned specialist user, or null if none available.
     */
    static async assignSpecialist(preferredSpecialty?: string) {
        try {
            // Build query: must be specialist + available
            // Build query: must be a clinical role + available
            const query: any = {
                role: { $in: ['doctor', 'specialist'] },
                isAvailable: true
            };

            // Prefer matching specialty if provided
            if (preferredSpecialty) {
                query.specialty = { $regex: new RegExp(preferredSpecialty, 'i') };
            }

            // Find clinician with lowest caseload
            let specialist = await User.findOne(query).sort({ caseloadCount: 1 });

            // Fallback: any available clinician if specialty match fails
            if (!specialist && preferredSpecialty) {
                specialist = await User.findOne({
                    role: { $in: ['doctor', 'specialist'] },
                    isAvailable: true
                }).sort({ caseloadCount: 1 });
            }

            if (!specialist) {
                console.warn('[SpecialistAssignment] No available specialists found');
                return null;
            }

            // Increment caseload
            specialist.caseloadCount += 1;
            await specialist.save();

            return specialist;
        } catch (error) {
            console.error('[SpecialistAssignment] Assignment failed:', error);
            return null;
        }
    }

    /**
     * Release a specialist from a case (decrement caseload).
     * Called when a case is CLOSED.
     */
    static async releaseSpecialist(specialistId: string) {
        try {
            await User.findByIdAndUpdate(specialistId, {
                $inc: { caseloadCount: -1 }
            });
        } catch (error) {
            console.error('[SpecialistAssignment] Release failed:', error);
        }
    }
}
