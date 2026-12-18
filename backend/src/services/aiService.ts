import axios from 'axios';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * AI Service Abstraction Layer
 * Wraps calls to the AI microservice. Designed for easy swap to OpenAI/custom models.
 * All methods return structured CDSS responses.
 */
export class AIService {

    /**
     * Analyze a clinical case and return CDSS-format recommendations.
     * Calls the Python FastAPI AI microservice.
     */
    static async analyzeCase(caseData: {
        age: number;
        gender: string;
        symptoms: string[];
        vitals: any;
        medicalHistory: string[];
        attachmentsOcr?: string;
    }) {
        try {
            const response = await axios.post(`${AI_SERVICE_URL}/analyze-case`, {
                age: caseData.age,
                gender: caseData.gender,
                symptoms: caseData.symptoms,
                vitals: caseData.vitals,
                medical_history: caseData.medicalHistory,
                attachments_ocr: caseData.attachmentsOcr || ""
            }, { timeout: 10000 });

            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            console.error('[AIService] AI microservice unreachable, using fallback:', error);
            return {
                success: true,
                data: AIService.fallbackAnalysis(caseData)
            };
        }
    }

    /**
     * Fallback analysis when AI microservice is unavailable.
     * Rule-based risk assessment to ensure system keeps working.
     */
    private static fallbackAnalysis(caseData: any) {
        const { age, symptoms, vitals, medicalHistory } = caseData;
        let riskScore = 0.1;
        const diagnoses: Array<{ name: string; probability: number }> = [];
        const recommendations: string[] = [];
        const recommendedTests: string[] = ['Complete Blood Count (CBC)', 'Basic Metabolic Panel'];
        const treatmentSuggestions: string[] = [];
        const redFlags: string[] = [];

        // Age-based risk
        if (age > 65) riskScore += 0.25;
        else if (age > 50) riskScore += 0.1;

        // Symptom analysis
        const criticalSymptoms = ['chest pain', 'difficulty breathing', 'seizure', 'unconscious', 'stroke'];
        const moderateSymptoms = ['shortness of breath', 'high fever', 'severe headache', 'abdominal pain'];

        for (const symptom of symptoms) {
            const s = symptom.toLowerCase();
            if (criticalSymptoms.some(cs => s.includes(cs))) {
                riskScore += 0.4;
                redFlags.push(`CRITICAL: ${symptom}`);
                diagnoses.push({ name: `Possible acute condition related to ${symptom}`, probability: 0.7 });
            } else if (moderateSymptoms.some(ms => s.includes(ms))) {
                riskScore += 0.2;
                diagnoses.push({ name: `Condition related to ${symptom}`, probability: 0.5 });
            } else {
                riskScore += 0.05;
                diagnoses.push({ name: `Related to: ${symptom}`, probability: 0.3 });
            }
        }

        // Vitals-based risk
        if (vitals?.spO2 && vitals.spO2 < 92) { riskScore += 0.3; redFlags.push('LOW OXYGEN'); recommendedTests.push('Arterial Blood Gas'); }
        if (vitals?.heartRate && (vitals.heartRate > 120 || vitals.heartRate < 50)) { riskScore += 0.2; redFlags.push('ABNORMAL HEART RATE'); recommendedTests.push('ECG'); }
        if (vitals?.temperature && vitals.temperature > 102) { riskScore += 0.15; recommendedTests.push('Blood Culture'); }

        // History-based risk
        const highRiskHistory = ['heart disease', 'diabetes', 'hypertension', 'cancer', 'stroke'];
        for (const h of medicalHistory) {
            if (highRiskHistory.some(hr => h.toLowerCase().includes(hr))) {
                riskScore += 0.1;
            }
        }

        riskScore = Math.min(riskScore, 1.0);
        const confidenceScore = Math.min(0.65 + diagnoses.length * 0.05, 0.95);

        let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
        if (riskScore > 0.7) riskLevel = 'HIGH';
        else if (riskScore > 0.4) riskLevel = 'MEDIUM';

        // Generate recommendations
        if (riskLevel === 'HIGH') {
            recommendations.push('Immediate specialist consultation recommended');
            recommendations.push('Monitor vitals every 15 minutes');
            treatmentSuggestions.push('Consider emergency stabilization protocols');
        } else if (riskLevel === 'MEDIUM') {
            recommendations.push('Schedule specialist follow-up within 24 hours');
            recommendations.push('Monitor vitals every 2 hours');
            treatmentSuggestions.push('Symptomatic treatment while awaiting further evaluation');
        } else {
            recommendations.push('Routine follow-up advised');
            treatmentSuggestions.push('Supportive care and symptom management');
        }

        return {
            diagnoses: diagnoses.slice(0, 5),
            confidence_score: Math.round(confidenceScore * 1000) / 1000,
            risk_level: riskLevel,
            recommendations,
            recommended_tests: recommendedTests,
            treatment_suggestions: treatmentSuggestions,
            explanation: `Fallback analysis: Patient ${age}y with ${symptoms.length} symptom(s). Risk: ${riskLevel} (score: ${(riskScore * 100).toFixed(1)}%).`,
            red_flags: redFlags
        };
    }
}
