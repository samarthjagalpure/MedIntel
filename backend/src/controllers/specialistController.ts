import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import Case from '../models/Case';
import User from '../models/User';

/**
 * Specialist Controller – Specialist-specific endpoints
 */

// GET /specialist/cases – Get specialist's assigned case queue
export const getSpecialistCases = async (req: AuthRequest, res: Response) => {
    try {
        const { status, page = '1', limit = '20' } = req.query;
        const specialistId = req.user!.userId;
        const user = await User.findById(specialistId);

        // Base query: cases specifically assigned to this specialist
        const query: any = { assignedSpecialist: specialistId };

        // ALL Doctors and Generalist Specialists should see Priority 5 SOS cases
        const specialtyStr = (user?.specialty || '').toLowerCase();
        const isGeneral = specialtyStr === '' || specialtyStr.includes('general') || specialtyStr.includes('gp') || specialtyStr.includes('physician') || specialtyStr.includes('family') || specialtyStr.includes('internal');
        const isClinician = user?.role === 'doctor' || user?.role === 'specialist';
        const shouldSeeSOS = user?.role === 'doctor' || isGeneral;

        if (shouldSeeSOS && isClinician) {
            delete query.assignedSpecialist;
            query.$or = [
                { assignedSpecialist: specialistId },
                { status: 'SECOND_OPINION_REQUESTED', priority: 5 } // Global SOS visibility
            ];
        }

        if (status) query.status = status;

        const skip = (Number(page) - 1) * Number(limit);

        const [cases, total] = await Promise.all([
            Case.find(query)
                .sort({ priority: -1, createdAt: -1 })
                .skip(skip)
                .limit(Number(limit))
                .populate('createdBy', 'username role')
                .populate('aiRecommendation'),
            Case.countDocuments(query)
        ]);

        res.json({ cases, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// GET /specialist/stats – Get specialist workload statistics
export const getSpecialistStats = async (req: AuthRequest, res: Response) => {
    try {
        const specialistId = req.user!.userId;
        const user = await User.findById(specialistId, 'caseloadCount specialty role');

        // ALL Doctors and Generalist Specialists should see Priority 5 SOS cases
        const specialtyStr = (user?.specialty || '').toLowerCase();
        const isGeneral = specialtyStr === '' || specialtyStr.includes('general') || specialtyStr.includes('gp') || specialtyStr.includes('physician') || specialtyStr.includes('family') || specialtyStr.includes('internal');

        const isClinician = user?.role === 'doctor' || user?.role === 'specialist';
        const shouldSeeSOS = user?.role === 'doctor' || isGeneral;

        // Stats queries
        const basePendingQuery: any = { status: 'SECOND_OPINION_REQUESTED' };
        const baseReviewedQuery: any = { status: 'DOCTOR_REVIEWED' };
        const baseTotalQuery: any = {};

        if (!shouldSeeSOS) {
            basePendingQuery.assignedSpecialist = specialistId;
            baseReviewedQuery.assignedSpecialist = specialistId;
            baseTotalQuery.assignedSpecialist = specialistId;
        } else {
            // Doctors & Generalists see their own + all high-priority SOS (shared visibility)
            basePendingQuery.$or = [
                { assignedSpecialist: specialistId },
                { priority: 5 }
            ];
            baseReviewedQuery.assignedSpecialist = specialistId;
            baseTotalQuery.$or = [
                { assignedSpecialist: specialistId },
                { priority: 5 }
            ];
        }

        const [pending, reviewed, total] = await Promise.all([
            Case.countDocuments({ ...basePendingQuery, status: 'SECOND_OPINION_REQUESTED' }),
            Case.countDocuments(baseReviewedQuery),
            Case.countDocuments(baseTotalQuery)
        ]);

        res.json({
            pendingReview: pending,
            reviewed,
            totalAssigned: total,
            caseloadCount: user?.caseloadCount || 0,
            specialty: user?.specialty || ''
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// GET /specialist/list – Get list of all available specialists
export const getAllSpecialists = async (req: AuthRequest, res: Response) => {
    try {
        const { search, specialty } = req.query;
        const query: any = { role: { $in: ['specialist', 'doctor'] } };

        if (search) {
            query.username = { $regex: new RegExp(search as string, 'i') };
        }

        if (specialty) {
            query.specialty = { $regex: new RegExp(specialty as string, 'i') };
        }

        const specialists = await User.find(
            query,
            'username specialty caseloadCount isAvailable'
        ).sort({ username: 1 });
        res.json(specialists);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};
