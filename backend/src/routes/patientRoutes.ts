import express from 'express';
import { getPatients, addPatient, getPatientById, uploadDocument, queryPatients } from '../controllers/patientController';
import { authMiddleware } from '../middleware/authMiddleware';
import { upload } from '../middleware/uploadMiddleware';

const router = express.Router();

router.get('/', authMiddleware, getPatients);
router.post('/', authMiddleware, addPatient);
router.post('/query', authMiddleware, queryPatients);
router.get('/:id', authMiddleware, getPatientById);
router.post('/:id/upload', authMiddleware, upload.single('document'), uploadDocument);

export default router;
