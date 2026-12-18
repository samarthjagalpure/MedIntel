import { Request, Response } from 'express';
import axios from 'axios';
import { AuthRequest } from '../middleware/authMiddleware';
import fs from 'fs';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * OCR Controller – Standardized Extraction Proxy
 */
export const extractOCR = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No document uploaded for extraction' });

        // Forward file to AI service
        const FormData = require('form-data');
        const formData = new FormData();
        formData.append('file', fs.createReadStream(req.file.path), {
            filename: req.file.originalname,
            contentType: req.file.mimetype
        });

        const result = await axios.post(`${AI_SERVICE_URL}/api/ocr/extract`, formData, {
            headers: { ...formData.getHeaders() },
            timeout: 30000
        });

        res.json(result.data);

    } catch (err: any) {
        const errorData = err.response?.data;
        console.error('❌ [OCRController] Extraction failed:', {
            message: err.message,
            code: err.code,
            status: err.response?.status,
            data: errorData
        });

        let userMessage = 'Extraction failed. Please ensure the document is clear.';
        if (err.code === 'ECONNREFUSED') userMessage = 'AI Service is currently offline.';

        res.status(err.response?.status || 500).json({
            message: userMessage,
            error: err.message,
            details: errorData
        });
    } finally {
        // Cleanup temp file
        if (req.file && fs.existsSync(req.file.path)) {
            try { fs.unlinkSync(req.file.path); } catch (e) { }
        }
    }
};
