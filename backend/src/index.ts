import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import http from 'http';
import { setIO } from './socket';
import { AuthRequest, authMiddleware } from './middleware/authMiddleware';
import User from './models/User';
import Case from './models/Case';

// ... existing routes import ...
import authRoutes from './routes/authRoutes';
import patientRoutes from './routes/patientRoutes';

// CDSS routes
import caseRoutes from './routes/caseRoutes';
import aiRoutes from './routes/aiRoutes';
import ocrRoutes from './routes/ocrRoutes';
import notificationRoutes from './routes/notificationRoutes';
import specialistRoutes from './routes/specialistRoutes';
import sosRoutes from './routes/sosRoutes';
import directChatRoutes from './routes/directChatRoutes';
import voiceRoutes from './routes/voiceRoutes';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});
setIO(io);

const PORT = Number(process.env.PORT) || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static('uploads'));

// ========== API Routes ==========
// Existing
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);

// CDSS
app.use('/api/cases', caseRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/specialist', specialistRoutes);
app.use('/api/sos', sosRoutes);
app.use('/api/direct-chat', directChatRoutes);
app.use('/api/chat', voiceRoutes);

// ===== INLINE SOS ROUTE (guaranteed to load) =====
app.post('/api/sos/global', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        console.log(`🚨 [SOS] Triggered by userId=${req.user?.userId} role=${req.user?.role}`);
        const phwUser = await User.findById(req.user!.userId);
        if (!phwUser) return res.status(404).json({ message: 'User not found' });

        const phwInfo = {
            name: phwUser.username,
            clinic: phwUser.clinicName || '',
            phone: phwUser.contactInfo?.phone || '',
            address: phwUser.contactInfo?.address || '',
            email: phwUser.email
        };

        const allDoctors = await User.find({ role: { $in: ['doctor', 'specialist'] } }).select('_id');
        const { getIO } = require('./socket');
        const ioInstance = getIO();

        if (ioInstance) {
            ioInstance.emit('emergency_broadcast', {
                caseId: null,
                message: `🚨 EMERGENCY SOS from ${phwUser.username}: Immediate clinical attention required!`,
                timestamp: new Date(),
                phwId: req.user!.userId,
                phw: phwInfo
            });
            console.log(`📡 [SOS] Broadcast sent to ${allDoctors.length} doctors (phwId: ${req.user!.userId})`);
        }

        return res.json({ success: true, alertedCount: allDoctors.length, phw: phwInfo });
    } catch (err: any) {
        console.error('❌ [SOS] Error:', err);
        return res.status(500).json({ message: 'SOS failed', error: err.message });
    }
});
// ===== END INLINE SOS ROUTE =====

// Health check
app.get('/', (req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
        service: 'MedIntel CDSS Backend',
        version: '2.0.0',
        status: dbConnected ? 'running' : 'degraded',
        database: dbConnected ? 'connected' : 'disconnected',
        endpoints: ['/api/auth', '/api/patients', '/api/cases', '/api/notifications', '/api/specialist']
    });
});

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('[Error]', err.stack);
    res.status(500).json({ message: 'Internal server error' });
});

// Database Connection
console.log('Connecting to MongoDB...');
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/medintel', {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000
})
    .then(() => console.log('MongoDB Connected Successfully'))
    .catch(err => console.error('MongoDB Connection Error:', err.name));

// Socket IO Logic
io.on('connection', (socket) => {
    console.log('🔌 New client connected:', socket.id);

    socket.on('join', (userId) => {
        try {
            if (!userId) {
                console.warn(`⚠️ [Socket] Received join event with no userId from ${socket.id}`);
                return;
            }
            socket.join(userId);
            console.log(`👤 User ${userId} joined their notification channel`);
        } catch (err) {
            console.error(`❌ [Socket] Error in join handler:`, err);
        }
    });

    // Handle Doctor accepting an emergency
    socket.on('emergency_accept', async (data: { caseId: string | null, doctorName: string, doctorId: string, phwId?: string }) => {
        try {
            console.log(`🚑 Emergency accepted by ${data.doctorName} | caseId: ${data.caseId} | phwId: ${data.phwId}`);

            // === GLOBAL SOS (no caseId, but has phwId) ===
            if (!data.caseId && data.phwId) {
                io.to(data.phwId).emit('sos_accepted', {
                    doctorId: data.doctorId,
                    doctorName: data.doctorName,
                    message: `🩺 Dr. ${data.doctorName} has accepted your SOS and wants to chat!`,
                    timestamp: new Date()
                });
                console.log(`📡 [SOS] sos_accepted sent directly to PHW room: ${data.phwId}`);
                return;
            }

            // === CASE-BASED SOS ===
            if (data.caseId) {
                const caseDoc = await Case.findById(data.caseId);
                if (caseDoc) {
                    io.to(caseDoc.createdBy.toString()).emit('sos_accepted', {
                        doctorId: data.doctorId,
                        doctorName: data.doctorName,
                        message: `🩺 Dr. ${data.doctorName} is responding to your emergency!`,
                        timestamp: new Date()
                    });
                    console.log(`📡 [SOS] Sent notification to Case Creator room: ${caseDoc.createdBy}`);
                } else {
                    console.warn(`⚠️ [SOS] Case ${data.caseId} not found during acceptance`);
                }
            }
        } catch (err) {
            console.error('❌ [Socket] Error handling emergency_accept:', err);
        }
    });

    // --- Telemedicine Signaling ---

    // 1. Join a specific call room (Case or Direct)
    socket.on('join_call', async (data: { caseId?: string, targetUserId?: string, userId: string }) => {
        try {
            if (data.caseId) {
                const caseDoc = await Case.findById(data.caseId);
                if (!caseDoc) return console.warn(`⚠️ [Call] Case not found: ${data.caseId}`);

                // Security: Only creator or assigned specialist
                const isOwner = caseDoc.createdBy.toString() === data.userId;
                const isAssigned = caseDoc.assignedSpecialist?.toString() === data.userId;

                if (isOwner || isAssigned) {
                    socket.join(`call_${data.caseId}`);
                    console.log(`📡 [Call] User ${data.userId} joined case call room: call_${data.caseId}`);
                } else {
                    console.warn(`⚠️ [Call] Unauthorized join attempt by ${data.userId} to case ${data.caseId}`);
                }
            } else if (data.targetUserId) {
                // Direct call room name: call_direct_sortedUIDs
                const room = [data.userId, data.targetUserId].sort().join('_');
                socket.join(`call_direct_${room}`);
                console.log(`📡 [Call] User ${data.userId} joined direct call room: call_direct_${room}`);
            }
        } catch (err) {
            console.error('❌ [Call] Error in join_call:', err);
        }
    });

    // 2. Initiate Call (Offer)
    socket.on('call_user', async (data: { caseId?: string, targetUserId?: string, offer: any, callerId: string, callType: 'audio' | 'video' }) => {
        try {
            const roomPrefix = data.caseId ? `call_${data.caseId}` : `call_direct_${[data.callerId, data.targetUserId].sort().join('_')}`;
            console.log(`📡 [Call] Initiating ${data.callType} call in ${roomPrefix} from ${data.callerId}`);

            if (data.caseId) {
                // Update case state only if it's a case-based call
                await Case.findByIdAndUpdate(data.caseId, {
                    callActive: true,
                    callStartedAt: new Date()
                });
            }

            // Broadcast to others in the room
            socket.to(roomPrefix).emit('incoming_call', {
                offer: data.offer,
                callerId: data.callerId,
                callType: data.callType
            });
        } catch (err) {
            console.error('❌ [Call] Error in call_user:', err);
        }
    });

    // 3. Answer Call
    socket.on('answer_call', (data: { caseId?: string, targetUserId?: string, userId: string, answer: any }) => {
        const roomPrefix = data.caseId ? `call_${data.caseId}` : `call_direct_${[data.userId, data.targetUserId].sort().join('_')}`;
        console.log(`📡 [Call] Answering call in ${roomPrefix}`);
        socket.to(roomPrefix).emit('call_answered', { answer: data.answer });
    });

    // 4. ICE Candidate exchange
    socket.on('ice_candidate', (data: { caseId?: string, targetUserId?: string, userId: string, candidate: any }) => {
        const roomPrefix = data.caseId ? `call_${data.caseId}` : `call_direct_${[data.userId, data.targetUserId].sort().join('_')}`;
        socket.to(roomPrefix).emit('ice_candidate', { candidate: data.candidate });
    });

    // 5. End Call
    socket.on('end_call', async (data: { caseId?: string, targetUserId?: string, userId: string }) => {
        try {
            const roomPrefix = data.caseId ? `call_${data.caseId}` : `call_direct_${[data.userId, data.targetUserId].sort().join('_')}`;
            console.log(`📡 [Call] Ending call in ${roomPrefix}`);

            if (data.caseId) {
                await Case.findByIdAndUpdate(data.caseId, {
                    callActive: false,
                    callEndedAt: new Date()
                });
            }

            io.to(roomPrefix).emit('call_ended');
        } catch (err) {
            console.error('❌ [Call] Error in end_call:', err);
        }
    });

    socket.on('disconnect', (reason) => {
        console.log(`🔌 Client disconnected (${socket.id}): ${reason}`);
    });

    socket.on('error', (err) => {
        console.error(`❌ [Socket] Error on socket ${socket.id}:`, err);
    });
});

export { io };

server.on('error', (err) => {
    console.error('Server startup error:', err);
    process.exit(1);
});

console.log(`Starting MedIntel Backend on port ${PORT}...`);
server.listen(PORT, '0.0.0.0', () => {
    console.log('MedIntel Backend started successfully');
    console.log(`Listening on 0.0.0.0:${PORT}`);
    console.log('Health check available at /');
});
