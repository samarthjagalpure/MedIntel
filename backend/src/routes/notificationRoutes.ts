import express from 'express';
import { getNotifications, markRead, markAllRead } from '../controllers/notificationController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = express.Router();

router.get('/', authMiddleware, getNotifications);
router.put('/read-all', authMiddleware, markAllRead);
router.put('/:id/read', authMiddleware, markRead);

export default router;
