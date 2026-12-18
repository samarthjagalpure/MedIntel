import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import Patient from '../models/Patient';
import Case from '../models/Case';
import User from '../models/User';
import axios from 'axios';
import { BlockchainService } from '../services/blockchainService';

const AI_SERVICE_URL = 'http://localhost:8000';

// Get all patients (owned by user)
export const getPatients = async (req: AuthRequest, res: Response) => {
    try {
        const query: any = {};
        if (req.user!.role !== 'admin') {
            query.createdBy = req.user!.userId;
        }
        const patients = await Patient.find(query).sort({ createdAt: -1 });
        res.json(patients);
    } catch (err) {
        res.status(500).send('Server Error');
    }
};

// Add new patient
export const addPatient = async (req: AuthRequest, res: Response) => {
    try {
        const newPatient = new Patient({
            ...req.body,
            createdBy: req.user!.userId
        });

        // Call AI Service to calculate risk
        try {
            const aiResponse = await axios.post(`${AI_SERVICE_URL}/predict_risk`, {
                age: newPatient.age,
                symptoms: newPatient.symptoms || [],
                history: newPatient.history || [],
                vitals: newPatient.vitals || {}
            });
            newPatient.riskScore = aiResponse.data.risk_score;
            newPatient.riskLevel = aiResponse.data.risk_level;

            // Generate AI summary
            try {
                const summaryRes = await axios.post(`${AI_SERVICE_URL}/generate_summary`, {
                    name: newPatient.name,
                    age: newPatient.age,
                    gender: newPatient.gender,
                    symptoms: newPatient.symptoms || [],
                    history: newPatient.history || [],
                    vitals: newPatient.vitals || {},
                    riskLevel: aiResponse.data.risk_level,
                    riskScore: aiResponse.data.risk_score
                });
                newPatient.aiSummary = summaryRes.data.summary;
            } catch {
                newPatient.aiSummary = `Patient ${newPatient.name}, ${newPatient.age}y. Risk: ${aiResponse.data.risk_level}.`;
            }
        } catch {
            // Fallback: simple rule-based risk if AI service not available
            if (newPatient.age > 60 || (newPatient.symptoms && (newPatient.symptoms.includes('chest pain') || newPatient.symptoms.includes('pain')))) {
                newPatient.riskLevel = 'Critical';
                newPatient.riskScore = 0.8;
            } else if (newPatient.symptoms && newPatient.symptoms.length > 2) {
                newPatient.riskLevel = 'Moderate';
                newPatient.riskScore = 0.5;
            } else {
                newPatient.riskLevel = 'Normal';
                newPatient.riskScore = 0.1;
            }
            newPatient.aiSummary = `Patient ${newPatient.name}, ${newPatient.age}y. AI service offline - using fallback assessment.`;
        }

        await newPatient.save();

        // Sync to blockchain for audit trail (non-blocking)
        BlockchainService.syncRecord(newPatient.name, `PATIENT_REGISTRATION_${newPatient._id}`);

        res.json(newPatient);
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: 'Error adding patient', error: err.message });
    }
};

// Get single patient
export const getPatientById = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ message: 'Invalid patient ID format' });
        }
        const patient = await Patient.findById(id);
        if (!patient) return res.status(404).json({ message: 'Patient not found' });

        // Privacy check: Only creator or admin
        if (req.user!.role !== 'admin' && patient.createdBy?.toString() !== req.user!.userId) {
            return res.status(403).json({ message: 'Access denied. You do not own this patient record.' });
        }

        res.json(patient);
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: 'Error retrieving patient data', error: err.message });
    }
};

// Upload document & OCR
export const uploadDocument = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.file) return res.status(400).send('No file uploaded');

        const patientId = req.params.id;
        const patient = await Patient.findById(patientId);
        if (!patient) return res.status(404).send('Patient not found');

        let ocrText = 'OCR pending...';
        // Try sending file to AI service for OCR
        try {
            const FormData = require('form-data');
            const fs = require('fs');
            const formData = new FormData();
            formData.append('file', fs.createReadStream(req.file.path));
            const ocrResult = await axios.post(`${AI_SERVICE_URL}/ocr`, formData, {
                headers: formData.getHeaders()
            });
            ocrText = ocrResult.data.text || 'No text extracted';
        } catch {
            ocrText = 'OCR service unavailable. Text will be extracted when service is online.';
        }

        patient.documents.push({
            filename: req.file.filename,
            ocrText: ocrText,
            ipfsHash: 'QmHash_' + Date.now(),
            uploadDate: new Date()
        });

        await patient.save();
        res.json(patient);
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: 'Error adding patient', error: err.message });
    }
};

// NLP Query
export const queryPatients = async (req: AuthRequest, res: Response) => {
    try {
        const { query } = req.body;
        const userId = req.user!.userId;
        const role = req.user!.role;

        const patientQuery: any = {};
        const caseQuery: any = {};

        if (role === 'phw') {
            patientQuery.createdBy = userId;
            caseQuery.createdBy = userId;
        } else if (role === 'specialist' || role === 'doctor') {
            const user = await User.findById(userId);
            const isGeneral = !user?.specialty || user.specialty.toLowerCase().includes('general');

            patientQuery.createdBy = userId;

            if (isGeneral) {
                // Generalists see their own + all unassigned high-priority SOS
                caseQuery.$or = [
                    { assignedSpecialist: userId },
                    { assignedSpecialist: { $exists: false }, priority: 5 }
                ];
            } else {
                caseQuery.assignedSpecialist = userId;
            }
        }
        // Admin sees all (no filters)

        // Fetch both legacy patients and new CDSS cases
        const [patients, cases] = await Promise.all([
            Patient.find(patientQuery).sort({ createdAt: -1 }),
            Case.find(caseQuery).sort({ createdAt: -1 }).populate('aiRecommendation')
        ]);

        // Unify format for AI processing
        const riskLevelMap: any = { 'HIGH': 'Critical', 'MEDIUM': 'Moderate', 'LOW': 'Normal' };

        const unifiedPatients = [
            ...patients.map(p => ({
                ...p.toObject(),
                id: p._id,
                source: 'legacy'
            })),
            ...cases.map(c => ({
                _id: c._id,
                id: c._id,
                name: c.patientName,
                age: c.age,
                gender: c.gender,
                symptoms: c.symptoms,
                history: c.medicalHistory,
                riskLevel: riskLevelMap[(c.aiRecommendation as any)?.riskLevel] || 'Normal',
                source: 'cdss',
                status: c.status,
                priority: c.priority
            }))
        ];

        // Send to AI service for NLP processing
        try {
            const nlpResponse = await axios.post(`${AI_SERVICE_URL}/nlp_query`, {
                query,
                patients: unifiedPatients
            });
            res.json(nlpResponse.data);
        } catch (err) {
            console.error('NLP AI Service Error:', err);
            // Fallback local search
            const lowerQuery = query.toLowerCase();
            const filtered = unifiedPatients.filter((p: any) =>
                p.name?.toLowerCase().includes(lowerQuery) ||
                p.symptoms?.some((s: string) => s.toLowerCase().includes(lowerQuery)) ||
                (p.history || p.medicalHistory)?.some((h: string) => h.toLowerCase().includes(lowerQuery)) ||
                p.riskLevel?.toLowerCase().includes(lowerQuery)
            );
            res.json({
                patients: filtered,
                interpretation: `Local search for "${query}": found ${filtered.length} result(s). AI service offline.`,
                query_understood: true
            });
        }
    } catch (err: any) {
        console.error(err);
        res.status(500).json({ message: 'Error querying patients', error: err.message });
    }
};
