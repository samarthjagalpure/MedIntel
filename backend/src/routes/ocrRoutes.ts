import express from 'express';
import { extractOCR } from '../controllers/ocrController';
import { authMiddleware } from '../middleware/authMiddleware';
import { upload } from '../middleware/uploadMiddleware';

const router = express.Router();

/**
 * Standardized OCR Extraction Route
 * POST /api/ocr/extract - Upload document and get structured JSON
 */
router.post('/extract', authMiddleware, upload.single('document'), extractOCR);

export default router;
