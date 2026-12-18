import re

class MedicalDataDetector:
    """
    Robust Medical Data Detection using precise RegEx patterns.
    Targets Vitals and Common Lab Results.
    """

    # Vitals Patterns
    PATTERNS = {
        "blood_pressure": r'\b(?:bp|blood pressure|pressure)[:\s]*(\d{2,3})[/\s](\d{2,3})\b|\b(\d{2,3})/(\d{2,3})\b',
        "heart_rate": r'\b(?:hr|heart rate|pulse|bpm)[:\s]*(\d{2,3})\b|(\d{2,3})\s*bpm\b',
        "spo2": r'\b(?:spo2|o2 sat|saturation|oxygen|sat)[:\s]*(\d{2,3})\b|(\d{2,3})\s*%',
        "temperature": r'\b(?:temp|temperature)[:\s]*(\d{2,3}(?:\.\d)?)\s*(?:f|c)?\b',
        
        # Lab Results Patterns
        "hemoglobin": r'(?i)(?:hemoglobin|hb)[:\s]*(\d+\.?\d*)\s*g/dl',
        "wbc": r'(?i)(?:wbc|white blood cell|leukocytes)[:\s]*(\d{1,2}\.?\d*|\d{4,6})',
        "platelets": r'(?i)(?:platelets|plt)[:\s]*(\d{3}|\d{1,3}[\.,]\d{3})',
        "troponin": r'(?i)(?:troponin|trop)[:\s]*(\d+\.?\d*)\s*(?:ng/ml|ng/l)?',
    }

    @staticmethod
    def detect_vitals(text):
        results = {}
        ocr_lower = text.lower()

        # BP
        bp_match = re.search(MedicalDataDetector.PATTERNS["blood_pressure"], ocr_lower)
        if bp_match:
            sys, dia = bp_match.group(1), bp_match.group(2)
            if not sys: sys, dia = bp_match.group(3), bp_match.group(4)
            results['bloodPressure'] = f"{sys}/{dia}"

        # HR
        hr_match = re.search(MedicalDataDetector.PATTERNS["heart_rate"], ocr_lower)
        if hr_match: results['heartRate'] = hr_match.group(1) or hr_match.group(2)

        # SpO2
        spo2_match = re.search(MedicalDataDetector.PATTERNS["spo2"], ocr_lower)
        if spo2_match: results['spO2'] = spo2_match.group(1) or spo2_match.group(2)

        # Temp
        temp_match = re.search(MedicalDataDetector.PATTERNS["temperature"], ocr_lower)
        if temp_match: results['temperature'] = temp_match.group(1)

        return results

    @staticmethod
    def detect_labs(text):
        results = {}
        ocr_lower = text.lower()

        for key in ["hemoglobin", "wbc", "platelets", "troponin"]:
            match = re.search(MedicalDataDetector.PATTERNS[key], ocr_lower)
            if match:
                results[key] = match.group(1)

        return results
