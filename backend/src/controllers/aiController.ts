import { Request, Response } from 'express';
import axios from 'axios';
import { AuthRequest } from '../middleware/authMiddleware';
import fs from 'fs';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * AI Controller – Handles direct AI interactions (OCR, Magic Fill, NLP)
 */
export const magicFill = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No document uploaded for magic fill' });

        // 1. Run OCR
        const FormData = require('form-data');
        const formData = new FormData();
        formData.append('file', fs.createReadStream(req.file.path), {
            filename: req.file.originalname,
            contentType: req.file.mimetype
        });

        const ocrResult = await axios.post(`${AI_SERVICE_URL}/ocr`, formData, {
            headers: { ...formData.getHeaders() },
            timeout: 20000
        });

        const ocrText = ocrResult.data.text;
        const ocrStatus = ocrResult.data.status;

        if (!ocrText || ocrText.length < 5) {
            console.error('[AIController] Magic fill: OCR returned empty or insufficient text.');
            return res.status(422).json({
                message: 'OCR failed to read the document. Please ensure the image is clear and well-lit.',
                details: ocrResult.data.message
            });
        }

        if (ocrStatus === 'invalid_document') {
            console.warn('[AIController] Magic fill: AI Service marked document as invalid, but proceeding anyway.');
        }

        // 2. Extract Patient Info
        console.log('[AIController] OCR successful, requesting extraction...');
        const extractionResult = await axios.post(`${AI_SERVICE_URL}/extract-patient-info`, {
            ocr_text: ocrText
        });

        res.json({
            success: true,
            extractedData: extractionResult.data,
            ocrStatus: ocrStatus,
            ocrText: ocrText
        });

    } catch (err: any) {
        const errorData = err.response?.data;
        console.error('[AIController] Magic fill failed:', errorData || err.message);

        let userMessage = 'Magic fill failed. Please enter details manually.';
        if (err.code === 'ECONNREFUSED') userMessage = 'AI Service is currently offline. Please try again in a moment.';

        res.status(err.response?.status || 500).json({
            message: userMessage,
            error: err.message,
            details: errorData
        });
    } finally {
        // Cleanup temp file if exists
        try {
            if (req.file && fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
        } catch (e) {
            console.error('[AIController] Cleanup failed:', e);
        }
    }
};
