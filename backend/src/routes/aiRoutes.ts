import express from 'express';
import { reAnalyzeCase } from '../controllers/caseController';
import { magicFill } from '../controllers/aiController';
import { authMiddleware } from '../middleware/authMiddleware';
import { upload } from '../middleware/uploadMiddleware';

const router = express.Router();

/**
 * AI Decision Support Routes
 * POST /api/ai/analyze-case/:id - Manually trigger/re-run AI analysis for a case
 * POST /api/ai/magic-fill - Auto-fill case details from clinical upload
 */
router.post('/analyze-case/:id', authMiddleware, reAnalyzeCase);
router.post('/magic-fill', authMiddleware, upload.single('document'), magicFill);

export default router;
