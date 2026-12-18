/**
 * VoiceProcessor.ts
 * Logic for extracting clinical data from speech transcripts using Regex.
 */

export interface ExtractedData {
    age?: string;
    gender?: string;
    bloodPressure?: string;
    heartRate?: string;
    temperature?: string;
    spO2?: string;
    symptoms?: string[];
    medicalHistory?: string[];
    patientName?: string;
}

const CLINICAL_KEYWORDS = {
    symptoms: [
        "fever", "cough", "chest pain", "shortness of breath", "headache", "dizziness",
        "nausea", "vomiting", "abdominal pain", "fatigue", "diarrhea", "rash",
        "difficulty breathing", "seizure", "unconscious", "bleeding"
    ],
    history: [
        "diabetes", "hypertension", "asthma", "heart disease", "allergy", "stroke",
        "cancer", "thyroid", "kidney disease", "copd"
    ]
};

export class VoiceProcessor {
    /**
     * Processes raw transcript and extracts clinical entities
     */
    static processTranscript(text: string): ExtractedData {
        const data: ExtractedData = {};
        const lowerText = text.toLowerCase();

        // 1. Extract Age (Look for "25 years", "age 30", or just digits)
        const ageMatch = lowerText.match(/\b(\d{1,3})\s?(year|yr|age)\b/i) || lowerText.match(/\bage\s?(\d{1,3})\b/i);
        if (ageMatch) data.age = ageMatch[1];

        // 2. Extract Gender
        if (/\bmale\b/i.test(lowerText)) data.gender = "Male";
        else if (/\bfemale\b/i.test(lowerText)) data.gender = "Female";
        else if (/\bother\b/i.test(lowerText)) data.gender = "Other";

        // 3. Extract Blood Pressure (XX over YY or XX/YY)
        const bpMatch = lowerText.match(/(\d{2,3})\s?(over|\/)\s?(\d{2,3})/i);
        if (bpMatch) data.bloodPressure = `${bpMatch[1]}/${bpMatch[3]}`;

        // 4. Extract Heart Rate (HR XX or heart rate XX)
        const hrMatch = lowerText.match(/(heart rate|hr|pulse)\s?(\d{2,3})/i) || lowerText.match(/\b(\d{2,3})\s?(bpm|beats)\b/i);
        if (hrMatch) data.heartRate = hrMatch[2] || hrMatch[1];

        // 5. Extract Temperature (XX.X degrees or temp XX)
        const tempMatch = lowerText.match(/(temp|temperature)\s?(\d{2,3}\.?\d?)/i) || lowerText.match(/(\d{2,3}\.?\d?)\s?(degrees|degree|fahrenheit|celcius)/i);
        if (tempMatch) data.temperature = tempMatch[2] || tempMatch[1];

        // 6. Extract SpO2 (oxygen XX or spo2 XX)
        const spo2Match = lowerText.match(/(spo2|oxygen|saturation)\s?(\d{2,3})/i) || lowerText.match(/(\d{2,3})\s?%/);
        if (spo2Match) data.spO2 = spo2Match[2] || spo2Match[1];

        // 7. Extract Symptoms (Keywords matching)
        const foundSymptoms = CLINICAL_KEYWORDS.symptoms.filter(s => lowerText.includes(s));
        if (foundSymptoms.length > 0) data.symptoms = foundSymptoms;

        // 8. Extract Medical History
        const foundHistory = CLINICAL_KEYWORDS.history.filter(h => lowerText.includes(h));
        if (foundHistory.length > 0) data.medicalHistory = foundHistory;

        // 9. Extract Patient Name (Optional/Experimental)
        // Looking for "Patient is [Name]" or "Name is [Name]"
        const nameMatch = lowerText.match(/(patient is|name is|patient name is)\s?([a-z\s]+)/i);
        if (nameMatch) {
            const potentialName = nameMatch[2].trim().split(" ").slice(0, 2).join(" ");
            if (potentialName.length > 2) data.patientName = potentialName;
        }

        return data;
    }

    /**
     * Cleans and sanitizes transcript for better regex matching
     */
    static sanitize(text: string): string {
        // Convert written numbers to digits (basic support)
        let sanitized = text.toLowerCase();
        const numberMap: { [key: string]: string } = {
            "one": "1", "two": "2", "three": "3", "four": "4", "five": "5",
            "six": "6", "seven": "7", "eight": "8", "nine": "9", "zero": "0"
        };

        Object.keys(numberMap).forEach(word => {
            sanitized = sanitized.replace(new RegExp(`\\b${word}\\b`, 'g'), numberMap[word]);
        });

        return sanitized;
    }
}
