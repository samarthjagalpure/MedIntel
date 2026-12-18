import express from 'express';
import { createCase, getCases, getCaseById, updateCase, requestSecondOpinion, submitSpecialistOpinion, reAnalyzeCase, uploadAttachment, triggerEmergency, deleteCase, globalSOS } from '../controllers/caseController';
import { sendMessage, getMessages } from '../controllers/messageController';
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware';
import { upload } from '../middleware/uploadMiddleware';

const router = express.Router();

// ⚠️ STATIC routes MUST come before /:id routes or Express will treat them as IDs

// Global SOS (standalone - no case needed) – must be before /:id routes
router.post('/global-sos', authMiddleware, roleMiddleware('phw'), globalSOS);

// Case CRUD
router.post('/', authMiddleware, roleMiddleware('phw', 'admin'), createCase);
router.get('/', authMiddleware, getCases);
router.get('/:id', authMiddleware, getCaseById);
router.put('/:id', authMiddleware, updateCase);

// Attachments & OCR
router.post('/:id/attachments', authMiddleware, upload.single('document'), uploadAttachment);

// Second opinion workflow
router.put('/:id/request-second-opinion', authMiddleware, roleMiddleware('phw', 'admin'), requestSecondOpinion);
router.post('/:id/specialist-opinion', authMiddleware, roleMiddleware('specialist', 'doctor'), submitSpecialistOpinion);

// AI re-analysis
router.post('/:id/re-analyze', authMiddleware, reAnalyzeCase);

// Case-level emergency escalation
router.post('/:id/emergency', authMiddleware, roleMiddleware('phw', 'admin'), triggerEmergency);

// Case management - deletion
router.delete('/:id', authMiddleware, roleMiddleware('phw', 'admin'), deleteCase);

// Per-case messaging
router.post('/:id/messages', authMiddleware, sendMessage);
router.get('/:id/messages', authMiddleware, getMessages);

export default router;
