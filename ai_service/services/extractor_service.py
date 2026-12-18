import re
from .detector_service import MedicalDataDetector

class MedicalDataExtractor:
    """
    Orchestrates the extraction of structured JSON from OCR or Voice text.
    Supports both English and Hindi clinical terms.
    """

    @staticmethod
    def _normalize_hindi_digits(text):
        """Converts Hindi digits (०१२३४५६७८९) to standard digits (0123456789)"""
        hindi_digits = '०१२३४५६७८९'
        standard_digits = '0123456789'
        table = str.maketrans(hindi_digits, standard_digits)
        return text.translate(table)

    @staticmethod
    def extract_medical_data(text):
        if not text:
            return {"name": "", "age": "", "gender": "", "vitals": {}, "symptoms": [], "medical_history": [], "raw_text": ""}
            
        # Normalize Hindi digits first
        text = MedicalDataExtractor._normalize_hindi_digits(text)
        ocr_lower = text.lower()
        print("\n--- [DEBUG] EXTRACTION START ---")
        
        # 1. Vitals Extraction (Multi-modal & Multilingual)
        vitals = {"bp": "", "hr": "", "temp": "", "spo2": ""}
        
        # BP Case: "BP is 120/80", "120/80 mmHg", "रक्तचाप 120/80"
        bp_match = re.search(r'(?i)(?:bp|blood\s?pressure|रक्तचाप|बीपी)[:\s]*(?:is|at|है)?[:\s]*(\d{2,3})[\s/]+(\d{2,3})|(\d{2,3})\s?/\s?(\d{2,3})', text)
        if bp_match:
            groups = bp_match.groups()
            if groups[0] and groups[1]: vitals["bp"] = f"{groups[0]}/{groups[1]}"
            elif groups[2] and groups[3]: vitals["bp"] = f"{groups[2]}/{groups[3]}"
        
        # Heart Rate: "HR 72", "Heart rate is 72", "Pulse 72", "72 bpm", "हृदय गति 72"
        hr_match = re.search(r'(?i)(?:heart\s?rate|pulse|hr|beats|हृदय\s?गति|धड़कन|पल्स)[:\s]*(?:is|at|है)?[:\s]*(\d{2,3})|(\d{2,3})\s?(?:bpm|heartrate|pulse|hr|beats)', ocr_lower)
        if hr_match: vitals["hr"] = hr_match.group(1) or hr_match.group(2)
        
        # Temp: "Temp 98.6", "Temperature is 99", "98.6 F", "तापमान 98.6"
        temp_match = re.search(r'(?i)(?:temp|temperature|तापमान|बुखार)[:\s]*(?:is|at|है)?[:\s]*(\d{2,3}\.?\d?)|(\d{2,3}\.?\d?)\s?(?:f|°f|c|फेरेनहाइट|सेल्सियस)', ocr_lower)
        if temp_match: vitals["temp"] = temp_match.group(1) or temp_match.group(2)
        
        # SpO2: "SpO2 98", "Oxygen is 96%", "98%", "ऑक्सीजन 98"
        spo2_match = re.search(r'(?i)(?:spo2|saturation|oxygen|ऑक्सीजन|सतृप्ति)[:\s]*(?:is|at|है)?[:\s]*(\d{2,3})|(\d{2,3})\s?%', ocr_lower)
        if spo2_match: vitals["spo2"] = spo2_match.group(1) or spo2_match.group(2)

        # 2. Demographics (Multi-modal & Multilingual)
        name = ""
        # Handle: "Name is Shreyas", "Patient: Shreyas", "नाम श्रेयस है", "मेरा नाम श्रेयस है"
        # Improved regex to be more greedily matching Hindi names and stop at common verbs/punctuation
        name_match = re.search(r'(?i)(?:patient name|name|patient|नाम|मेरा नाम)[:\s]*(?:is|है)?[:\s]*([a-zA-Z\u0900-\u097F\s\.]{2,30})', text)
        if name_match: 
            raw_name = name_match.group(1).strip()
            # Clean up trailing verbs like "है" or "अहे" and punctuation
            clean_name = re.split(r'[\s,।\.!?;हैअहे]', raw_name, 1)[0]
            if len(clean_name) > 1:
                name = clean_name.strip()

        age = ""
        # Handle: "Age is 20", "20 years old", "उम्र २०", "२० साल"
        age_match = re.search(r'(?i)(?:age|उम्र|आयु)[:\s]*(?:is|है)?[:\s]*(\d{1,3})|(\d{1,3})\s?(?:years|yrs|साल|वर्ष)', text)
        if age_match: age = age_match.group(1) or age_match.group(2)

        gender = ""
        if re.search(r'(?i)\b(male|पुरुष|आदमी)\b', ocr_lower): gender = "Male"
        elif re.search(r'(?i)\b(female|महिला|स्त्री|स्त्रीलिंग)\b', ocr_lower): gender = "Female"
        elif re.search(r'(?i)\b(other|अन्य)\b', ocr_lower): gender = "Other"

        # 3. Clinical Keywords (Multilingual Mapping)
        SYMPTOM_MAP = {
            "fever": ["fever", "बुखार", "ताप"],
            "cough": ["cough", "खांसी", "खोकला"],
            "chest pain": ["chest pain", "सीने में दर्द"],
            "shortness of breath": ["shortness of breath", "breathless", "सांस लेने में तकलीफ"],
            "headache": ["headache", "सिरदर्द", "सर दर्द"],
            "dizziness": ["dizziness", "चक्कर"],
            "nausea": ["nausea", "जी मिचलाना"],
            "vomiting": ["vomiting", "उल्टी"],
            "abdominal pain": ["abdominal pain", "stomach pain", "पेट दर्द"],
            "fatigue": ["fatigue", "tired", "थकान"],
            "pain": ["pain", "दर्द"]
        }
        
        HISTORY_MAP = {
            "diabetes": ["diabetes", "sugar", "मधुमेह", "शुगर"],
            "hypertension": ["hypertension", "bp", "उच्च रक्तचाप", "बीपी"],
            "asthma": ["asthma", "अस्थमा", "दमा"],
            "heart disease": ["heart disease", "दिल की बीमारी"],
            "smoking": ["smoking", "धूम्रपान", "सिगरेट"],
            "alcohol": ["alcohol", "शराब", "दारू"]
        }

        found_symptoms = []
        for canonical, variants in SYMPTOM_MAP.items():
            if any(v in ocr_lower for v in variants):
                found_symptoms.append(canonical.title())

        found_history = []
        for canonical, variants in HISTORY_MAP.items():
            if any(v in ocr_lower for v in variants):
                found_history.append(canonical.title())

        res = {
            "name": name,
            "age": age,
            "gender": gender,
            "vitals": vitals,
            "symptoms": list(set(found_symptoms)),
            "medical_history": list(set(found_history)),
            "raw_text": text
        }
        print(f"--- [DEBUG] EXTRACTION RESULT: {res} ---\n")
        return res
