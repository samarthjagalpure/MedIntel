import { Response } from 'express';
import axios from 'axios';
import { AuthRequest } from '../middleware/authMiddleware';
import Case from '../models/Case';
import User from '../models/User';
import SpecialistOpinion from '../models/SpecialistOpinion';
import AIRecommendation from '../models/AIRecommendation';
import { CaseService } from '../services/caseService';
import { SpecialistAssignmentService } from '../services/specialistAssignment';
import { NotificationService } from '../services/notificationService';
import { AuditService } from '../services/auditService';
import { BlockchainService } from '../services/blockchainService';

/**
 * Internal helper to broadcast SOS to all General doctors/specialists
 */
const _performEmergencyBroadcast = async (caseDoc: any) => {
    const { getIO } = require('../socket');
    const io = getIO();

    console.log(`📡 [SOS] Starting broadcast for case: ${caseDoc._id}`);

    // Fetch PHW profile who created the case
    const phwUser = await User.findById(caseDoc.createdBy).select('username clinicName contactInfo email');

    // Find ALL Clinical Users (Doctors/Specialists)
    const generalDoctors = await User.find({
        role: { $in: ['doctor', 'specialist'] }
    });

    console.log(`📡 [SOS] Found ${generalDoctors.length} eligible doctors in DB.`);

    if (generalDoctors.length > 0) {
        const genericMessage = `🚨 GLOBAL EMERGENCY SOS: Immediate clinical attention required!`;

        const notificationPromises = generalDoctors.map(doc =>
            NotificationService.notifyUser(
                doc._id.toString(),
                genericMessage,
                'emergency_alert',
                caseDoc._id.toString()
            )
        );
        await Promise.all(notificationPromises);
        console.log(`📡 [SOS] DB Notifications created for ${generalDoctors.length} doctors.`);

        if (io) {
            io.emit('emergency_broadcast', {
                caseId: caseDoc._id,
                message: genericMessage,
                timestamp: new Date(),
                phw: {
                    name: phwUser?.username || 'Unknown PHW',
                    clinic: phwUser?.clinicName || 'Not specified',
                    phone: phwUser?.contactInfo?.phone || '',
                    address: phwUser?.contactInfo?.address || '',
                    email: phwUser?.email || ''
                }
            });
            console.log(`📡 [SOS] Socket.io emission sent with PHW info:`, phwUser?.username);
        } else {
            console.warn(`📡 [SOS] Socket.io (io) is NOT initialized! Broadcast skipped.`);
        }
    } else {
        console.warn(`📡 [SOS] No doctors matched the criteria. Broadcast aborted.`);
    }
    return generalDoctors.length;
};

/**
 * Case Controller – Handles all case CRUD and workflow endpoints
 */

// POST /cases – Create a new case
export const createCase = async (req: AuthRequest, res: Response) => {
    try {
        const caseData = new Case({
            ...req.body,
            createdBy: req.user!.userId,
            status: 'NEW'
        });
        await caseData.save();

        // Sync to blockchain (non-blocking)
        BlockchainService.syncRecord(caseData.patientName, `CASE_TRIAGE_${caseData._id}`);

        // Audit log
        await AuditService.logAction(req.user!.userId, 'CREATE_CASE', 'Case', caseData._id.toString(), `Patient: ${caseData.patientName}`, req.ip || '');

        // Auto-trigger AI analysis
        try {
            const aiRec = await CaseService.analyzeCase(caseData._id.toString());
            await AuditService.logAction(req.user!.userId, 'AI_ANALYSIS', 'Case', caseData._id.toString(), `Risk: ${aiRec.riskLevel}`, req.ip || '');

            // AUTOMATED GLOBAL SOS: If AI detects Priority 5, broadcast immediately
            const priority = CaseService.calculatePriority(aiRec.riskLevel, aiRec.confidenceScore, aiRec.redFlags);
            if (priority >= 5) {
                caseData.status = 'SECOND_OPINION_REQUESTED';
                caseData.priority = 5;
                await caseData.save();
                await _performEmergencyBroadcast(caseData);
                await AuditService.logAction(req.user!.userId, 'GLOBAL_EMERGENCY_BROADCAST_AUTO', 'Case', caseData._id.toString(), 'Automatic SOS on critical detection', req.ip || '');
            }
        } catch (err) {
            console.error('[CaseController] AI analysis failed:', err);
        }

        // Reload with populated fields
        const populated = await Case.findById(caseData._id)
            .populate('createdBy', 'username role clinicName contactInfo')
            .populate('aiRecommendation');

        res.status(201).json(populated);
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

// GET /cases – List cases with filtering & pagination
export const getCases = async (req: AuthRequest, res: Response) => {
    try {
        const { status, priority, search, page, limit } = req.query;
        const filters: any = {};

        if (status) filters.status = status;
        if (priority) filters.priority = Number(priority);
        if (search) filters.search = search;
        filters.page = Number(page) || 1;
        filters.limit = Number(limit) || 20;

        // PHW sees only their own cases, specialist sees their assigned, admin sees all
        if (req.user!.role === 'phw') {
            filters.createdBy = req.user!.userId;
        } else if (['specialist', 'doctor'].includes(req.user!.role)) {
            filters.assignedSpecialist = req.user!.userId;
        }

        const result = await CaseService.getCases(filters);
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// GET /cases/:id – Get case details
export const getCaseById = async (req: AuthRequest, res: Response) => {
    try {
        const caseDoc = await Case.findById(req.params.id)
            .populate('createdBy', 'username role clinicName contactInfo')
            .populate('assignedSpecialist', 'username specialty')
            .populate('aiRecommendation');

        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        // Authorization check: creator, assigned specialist, or admin
        const userId = req.user!.userId;
        const isOwner = caseDoc.createdBy?._id?.toString() === userId || caseDoc.createdBy?.toString() === userId;
        const isAssigned = caseDoc.assignedSpecialist?._id?.toString() === userId || caseDoc.assignedSpecialist?.toString() === userId;
        const isAdmin = req.user!.role === 'admin';

        if (!isOwner && !isAssigned && !isAdmin) {
            return res.status(403).json({ message: 'Access denied. You are not authorized to view this clinical case.' });
        }

        // Get specialist opinions for this case
        const opinions = await SpecialistOpinion.find({ caseId: caseDoc._id })
            .populate('specialistId', 'username specialty')
            .sort({ createdAt: -1 });

        res.json({ case: caseDoc, opinions });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// PUT /cases/:id – Update case
export const updateCase = async (req: AuthRequest, res: Response) => {
    try {
        const caseDoc = await Case.findByIdAndUpdate(req.params.id, req.body, { new: true })
            .populate('createdBy', 'username role clinicName contactInfo')
            .populate('assignedSpecialist', 'username specialty')
            .populate('aiRecommendation');

        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        await AuditService.logAction(req.user!.userId, 'UPDATE_CASE', 'Case', caseDoc._id.toString(), `Updated fields: ${Object.keys(req.body).join(', ')}`, req.ip || '');

        // Notify relevant users on status change
        if (req.body.status) {
            if (caseDoc.createdBy) {
                await NotificationService.notifyUser(caseDoc.createdBy.toString(), `Case for ${caseDoc.patientName} status changed to ${caseDoc.status}`, 'status_changed', caseDoc._id.toString());
            }
        }

        res.json(caseDoc);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// PUT /cases/:id/request-second-opinion – Trigger second opinion workflow
export const requestSecondOpinion = async (req: AuthRequest, res: Response) => {
    try {
        const caseDoc = await Case.findById(req.params.id);
        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        if (caseDoc.status === 'CLOSED') {
            return res.status(400).json({ message: 'Cannot request second opinion on a closed case' });
        }

        let specialist;
        if (req.body.assignedSpecialist) {
            // Manual Assignment
            specialist = await User.findById(req.body.assignedSpecialist);
            if (!specialist || (specialist.role !== 'specialist' && specialist.role !== 'doctor')) {
                return res.status(400).json({ message: 'Invalid specialist selected' });
            }
            if (!specialist.isAvailable) {
                return res.status(400).json({ message: 'Selected specialist is currently unavailable' });
            }
            // Increment caseload for manual assignment
            specialist.caseloadCount += 1;
            await specialist.save();
        } else {
            // Auto-assign specialist
            specialist = await SpecialistAssignmentService.assignSpecialist(req.body.specialty);
        }

        if (!specialist) {
            return res.status(503).json({ message: 'No specialist available. Please try again later.' });
        }

        caseDoc.status = 'SECOND_OPINION_REQUESTED';
        caseDoc.assignedSpecialist = specialist._id;
        await caseDoc.save();

        // Notify specialist
        await NotificationService.notifyUser(specialist._id.toString(), `New case assigned: ${caseDoc.patientName} (${caseDoc.priority >= 4 ? 'HIGH PRIORITY' : 'standard'})`, 'case_assigned', caseDoc._id.toString());

        // Notify PHW
        await NotificationService.notifyUser(req.user!.userId, `Second opinion requested. Assigned to Dr. ${specialist.username}`, 'status_changed', caseDoc._id.toString());

        // Audit
        await AuditService.logAction(req.user!.userId, 'REQUEST_SECOND_OPINION', 'Case', caseDoc._id.toString(), `Assigned to specialist: ${specialist.username}`, req.ip || '');

        const populated = await Case.findById(caseDoc._id)
            .populate('createdBy', 'username role clinicName contactInfo')
            .populate('assignedSpecialist', 'username specialty')
            .populate('aiRecommendation');

        res.json(populated);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// POST /cases/:id/specialist-opinion – Specialist submits opinion
export const submitSpecialistOpinion = async (req: AuthRequest, res: Response) => {
    try {
        const caseDoc = await Case.findById(req.params.id);
        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        const opinion = new SpecialistOpinion({
            caseId: caseDoc._id,
            specialistId: req.user!.userId,
            diagnosis: req.body.diagnosis,
            recommendation: req.body.recommendation,
            notes: req.body.notes || '',
            agreesWithAI: req.body.agreesWithAI || false
        });
        await opinion.save();

        // Update case status
        caseDoc.status = 'DOCTOR_REVIEWED';
        await caseDoc.save();

        // Notify PHW
        if (caseDoc.createdBy) {
            await NotificationService.notifyUser(caseDoc.createdBy.toString(), `Specialist has reviewed case for ${caseDoc.patientName}`, 'opinion_submitted', caseDoc._id.toString());
        }

        // Audit
        await AuditService.logAction(req.user!.userId, 'SUBMIT_OPINION', 'SpecialistOpinion', opinion._id.toString(), `Case: ${caseDoc.patientName}`, req.ip || '');

        res.status(201).json(opinion);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// POST /ai/analyze-case/:id – Re-run AI analysis
export const reAnalyzeCase = async (req: AuthRequest, res: Response) => {
    try {
        const recommendation = await CaseService.analyzeCase(req.params.id);
        await AuditService.logAction(req.user!.userId, 'REANALYZE_CASE', 'Case', req.params.id, `Risk: ${recommendation.riskLevel}`, req.ip || '', req.params.id);
        res.json(recommendation);
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: err.message || 'AI analysis failed' });
    }
};

// POST /cases/:id/attachments – Upload clinical document with OCR
export const uploadAttachment = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

        const { id } = req.params;
        const caseDoc = await Case.findById(id);
        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        let ocrText = '';
        const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

        // Try OCR via AI service
        try {
            const FormData = require('form-data');
            const fs = require('fs');
            const formData = new FormData();

            // Append file with explicit filename to help AI service identify content
            formData.append('file', fs.createReadStream(req.file.path), {
                filename: req.file.originalname,
                contentType: req.file.mimetype
            });

            const ocrResult = await axios.post(`${AI_SERVICE_URL}/ocr`, formData, {
                headers: {
                    ...formData.getHeaders(),
                    'X-Original-Filename': req.file.originalname
                },
                timeout: 15000 // 15s timeout for OCR
            });
            ocrText = ocrResult.data.text || '';
        } catch (err: any) {
            console.error('[CaseController] OCR error:', err.response?.data || err.message);
            ocrText = 'OCR temporarily unavailable.';
        }

        caseDoc.attachments.push({
            filename: req.file.filename,
            originalName: req.file.originalname,
            ocrText: ocrText,
            uploadDate: new Date()
        });

        await caseDoc.save();

        // Audit Log
        await AuditService.logAction(req.user!.userId, 'UPLOAD_ATTACHMENT', 'Case', id, `File: ${req.file.originalname}`, req.ip || '', id);

        // Fetch populated case to return
        const updated = await Case.findById(id).populate('aiRecommendation');
        res.json({ success: true, case: updated });
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

/**
 * POST /cases/:id/emergency – Broadcasts an emergency request to ALL General Doctors
 */
export const triggerEmergency = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const caseDoc = await Case.findById(id);
        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        // Update priority to EMERGENCY (5)
        caseDoc.priority = 5;

        // Ensure status reflects that a second opinion is pending
        if (caseDoc.status === 'NEW' || caseDoc.status === 'AI_REVIEWED') {
            caseDoc.status = 'SECOND_OPINION_REQUESTED';
        }

        // Use helper for broadcast
        const alertedCount = await _performEmergencyBroadcast(caseDoc);

        // If no specialist assigned yet, try to auto-assign at least one as a primary contact
        if (!caseDoc.assignedSpecialist) {
            const primaryDoctor = await SpecialistAssignmentService.assignSpecialist('General Practice');
            if (primaryDoctor) {
                caseDoc.assignedSpecialist = primaryDoctor._id;
            }
        }

        await caseDoc.save();

        // Audit Log
        await AuditService.logAction(req.user!.userId, 'GLOBAL_EMERGENCY_BROADCAST', 'Case', id, `Alerted ${alertedCount} General Doctors | Patient: ${caseDoc.patientName}`, req.ip || '', id);

        const updated = await Case.findById(id)
            .populate('assignedSpecialist', 'username specialty')
            .populate('aiRecommendation');

        res.json({ success: true, case: updated, alertedCount });
    } catch (err: any) {
        console.error('[CaseController] Global Emergency trigger failed:', err);
        res.status(500).json({ message: 'Failed to trigger global emergency', error: err.message });
    }
};

/**
 * POST /cases/global-sos – PHW triggers a global emergency without a case
 * Broadcasts PHW profile info to ALL doctors in real-time
 */
export const globalSOS = async (req: AuthRequest, res: Response) => {
    try {
        console.log(`🚨 [GLOBAL SOS] Triggered by user: ${req.user?.userId}, role: ${req.user?.role}`);

        // Step 1: Get the PHW's profile
        const phwUser = await User.findById(req.user!.userId).select('username clinicName contactInfo email');
        console.log(`✅ [GLOBAL SOS] PHW found:`, phwUser?.username);

        if (!phwUser) {
            console.error(`❌ [GLOBAL SOS] PHW user not found in DB for ID: ${req.user!.userId}`);
            return res.status(404).json({ message: 'User not found' });
        }

        // Step 2: Build PHW info payload
        const phwInfo = {
            name: phwUser.username,
            clinic: phwUser.clinicName || 'Not specified',
            phone: (phwUser.contactInfo as any)?.phone || '',
            address: (phwUser.contactInfo as any)?.address || '',
            email: phwUser.email
        };
        console.log(`📦 [GLOBAL SOS] PHW info payload:`, phwInfo);

        // Step 3: Find all doctors
        const allDoctors = await User.find({ role: { $in: ['doctor', 'specialist'] } }).select('_id username');
        console.log(`👥 [GLOBAL SOS] Doctors found: ${allDoctors.length}`);

        // Step 4: Create message
        const genericMessage = `🚨 EMERGENCY SOS from ${phwUser.username}: Immediate clinical attention required!`;

        // Step 5: Send DB notifications (non-blocking - don't fail SOS if this fails)
        if (allDoctors.length > 0) {
            Promise.all(allDoctors.map(doc =>
                NotificationService.notifyUser(doc._id.toString(), genericMessage, 'emergency_alert', req.user!.userId)
            )).catch(e => console.error(`⚠️ [GLOBAL SOS] Notification error (non-fatal):`, e));
        }

        // Step 6: Socket broadcast
        const { getIO } = require('../socket');
        const io = getIO();
        if (io) {
            io.emit('emergency_broadcast', {
                caseId: null,
                message: genericMessage,
                timestamp: new Date(),
                phw: phwInfo
            });
            console.log(`📡 [GLOBAL SOS] Socket broadcast emitted successfully`);
        } else {
            console.warn(`⚠️ [GLOBAL SOS] Socket.io not initialized — skipping realtime broadcast`);
        }

        // Step 7: Respond success
        console.log(`✅ [GLOBAL SOS] Complete — alerted ${allDoctors.length} doctors`);
        res.json({ success: true, alertedCount: allDoctors.length, phw: phwInfo });

    } catch (err: any) {
        console.error('❌ [GLOBAL SOS] CRASH:', err);
        res.status(500).json({ message: 'Failed to send Global SOS', error: err.message });
    }
};

/**
 * DELETE /cases/:id – Deletes a case and its related AI data
 */
export const deleteCase = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const caseDoc = await Case.findById(id);
        if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

        // Auth check: Only creator or admin
        const isAdmin = req.user!.role === 'admin';
        const isOwner = caseDoc.createdBy.toString() === req.user!.userId;

        if (!isAdmin && !isOwner) {
            return res.status(403).json({ message: 'Unauthorized. Only the creator or an admin can delete a case.' });
        }

        // Delete associated AI Recommendation if it exists
        if (caseDoc.aiRecommendation) {
            await AIRecommendation.findByIdAndDelete(caseDoc.aiRecommendation);
        }

        // Delete associated opinions
        await SpecialistOpinion.deleteMany({ caseId: id });

        // Delete the case itself
        await Case.findByIdAndDelete(id);

        // Audit Log
        await AuditService.logAction(req.user!.userId, 'DELETE_CASE', 'Case', id, `Patient: ${caseDoc.patientName}`, req.ip || '');

        res.json({ success: true, message: 'Case deleted successfully' });
    } catch (err: any) {
        console.error('[CaseController] Deletion failed:', err);
        res.status(500).json({ message: 'Failed to delete case', error: err.message });
    }
};
