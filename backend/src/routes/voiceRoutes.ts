import express, { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { AuthRequest, authMiddleware } from '../middleware/authMiddleware';

const router = express.Router();

// Ensure directory exists
const uploadDir = 'uploads/voice_notes';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage for Voice Notes
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `vn-${uniqueSuffix}${path.extname(file.originalname) || '.webm'}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const filetypes = /webm|m4a|mp3|wav|ogg|audio/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());

        if (mimetype || extname) {
            return cb(null, true);
        }
        cb(new Error('Only audio files are allowed!'));
    }
});

/**
 * POST /api/chat/upload-voice
 * Upload a voice note blob and return the URL
 */
router.post('/upload-voice', authMiddleware, upload.single('voice_note'), (req: AuthRequest, res: Response) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No voice note uploaded' });
        }

        const host = req.get('host');
        const voiceUrl = `${req.protocol}://${host}/uploads/voice_notes/${req.file.filename}`;

        console.log(`🎤 [VoiceNote] Uploaded: ${req.file.filename} (URL: ${voiceUrl})`);

        return res.json({
            success: true,
            voiceUrl,
            filename: req.file.filename
        });
    } catch (err: any) {
        console.error('❌ [VoiceUpload] Error:', err);
        return res.status(500).json({ message: 'Upload failed', error: err.message });
    }
});

export default router;
