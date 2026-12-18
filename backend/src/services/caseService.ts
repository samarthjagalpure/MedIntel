import Case from '../models/Case';
import AIRecommendation from '../models/AIRecommendation';
import { AIService } from './aiService';

/**
 * Case Service – Business logic for case lifecycle management
 * Handles: creation, AI analysis trigger, priority scoring, status transitions
 */
export class CaseService {

    /**
     * Calculate case priority from AI risk assessment (1-5 scale)
     * 1=LOW, 3=MEDIUM, 5=CRITICAL
     */
    static calculatePriority(riskLevel: string, confidenceScore: number, redFlags: string[]): number {
        let priority = 1;
        if (riskLevel === 'HIGH') priority = 4;
        else if (riskLevel === 'MEDIUM') priority = 2;

        // Boost priority if confidence is high and there are red flags
        if (confidenceScore > 0.8 && redFlags.length > 0) priority = Math.min(priority + 1, 5);
        if (redFlags.length >= 2) priority = 5;

        return priority;
    }

    /**
     * Run AI analysis on a case and store the recommendation
     * Returns the saved AIRecommendation document
     */
    static async analyzeCase(caseId: string) {
        const caseDoc = await Case.findById(caseId);
        if (!caseDoc) throw new Error('Case not found');

        // Call AI service
        const ocrTextCombined = (caseDoc.attachments || [])
            .map(a => a.ocrText)
            .filter(Boolean)
            .join('\n\n');

        const result = await AIService.analyzeCase({
            age: caseDoc.age,
            gender: caseDoc.gender,
            symptoms: caseDoc.symptoms,
            vitals: caseDoc.vitals,
            medicalHistory: caseDoc.medicalHistory,
            attachmentsOcr: ocrTextCombined
        });

        const aiData = result.data;

        // Save or Update AI recommendation
        const recommendation = await AIRecommendation.findOneAndUpdate(
            { caseId: caseDoc._id },
            {
                diagnoses: aiData.diagnoses || [],
                confidenceScore: aiData.confidence_score || 0.5,
                riskLevel: aiData.risk_level || 'LOW',
                recommendations: aiData.recommendations || [],
                recommendedTests: aiData.recommended_tests || [],
                treatmentSuggestions: aiData.treatment_suggestions || [],
                explanation: aiData.explanation || 'Analysis complete.',
                redFlags: aiData.red_flags || []
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        // Update case with AI results
        const priority = CaseService.calculatePriority(
            recommendation.riskLevel,
            recommendation.confidenceScore,
            recommendation.redFlags
        );

        // Update vitals if AI extracted better values than defaults
        if (aiData.extracted_vitals && Object.keys(aiData.extracted_vitals).length > 0) {
            caseDoc.vitals = { ...caseDoc.vitals, ...aiData.extracted_vitals };
        }

        caseDoc.status = 'AI_REVIEWED';
        caseDoc.priority = priority;
        caseDoc.aiRecommendation = recommendation._id;
        await caseDoc.save();

        return recommendation;
    }

    /** Get filtered & paginated cases */
    static async getCases(filters: {
        status?: string;
        priority?: number;
        createdBy?: string;
        assignedSpecialist?: string;
        search?: string;
        page?: number;
        limit?: number;
    }) {
        const query: any = {};
        if (filters.status) query.status = filters.status;
        if (filters.priority) query.priority = filters.priority;
        if (filters.createdBy) query.createdBy = filters.createdBy;
        if (filters.assignedSpecialist) query.assignedSpecialist = filters.assignedSpecialist;
        if (filters.search) query.$text = { $search: filters.search };

        const page = filters.page || 1;
        const limit = filters.limit || 20;
        const skip = (page - 1) * limit;

        const [cases, total] = await Promise.all([
            Case.find(query)
                .sort({ priority: -1, createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('createdBy', 'username role clinicName contactInfo')
                .populate('assignedSpecialist', 'username specialty')
                .populate('aiRecommendation'),
            Case.countDocuments(query)
        ]);

        return { cases, total, page, totalPages: Math.ceil(total / limit) };
    }
}
