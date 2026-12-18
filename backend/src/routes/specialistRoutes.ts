import express from 'express';
import { getSpecialistCases, getSpecialistStats, getAllSpecialists } from '../controllers/specialistController';
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware';

const router = express.Router();

// Public specialist list (for PHW selection)
router.get('/list', authMiddleware, getAllSpecialists);

// Specialist-only endpoints
router.get('/cases', authMiddleware, roleMiddleware('specialist', 'doctor'), getSpecialistCases);
router.get('/stats', authMiddleware, roleMiddleware('specialist', 'doctor'), getSpecialistStats);

export default router;
