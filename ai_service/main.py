from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool
import logging
from pydantic import BaseModel
from typing import Optional
from PIL import UnidentifiedImageError
import os
import uvicorn
import io
import re

try:
    import pytesseract
    from PIL import Image
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False

app = FastAPI(title="MedIntel CDSS AI Service", version="2.0.1")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========================== MODELS ==========================

class PatientData(BaseModel):
    age: int
    symptoms: list[str]
    history: list[str]
    vitals: dict

class CaseAnalysisRequest(BaseModel):
    age: int
    gender: str
    symptoms: list[str]
    vitals: dict
    medical_history: list[str] = []
    attachments_ocr: str = ""

class NLPQuery(BaseModel):
    query: str
    patients: list[dict] = []

class SummaryRequest(BaseModel):
    name: str
    age: int
    gender: str
    symptoms: list[str]
    history: list[str]
    vitals: dict
    riskLevel: str
    riskScore: float

class ExtractionRequest(BaseModel):
    ocr_text: str

# ========================== KNOWLEDGE BASE ==========================

SYMPTOM_DIAGNOSIS_MAP = {
    "chest pain": [
        {"name": "Acute Coronary Syndrome", "probability": 0.65},
        {"name": "Costochondritis", "probability": 0.2},
        {"name": "GERD", "probability": 0.15}
    ],
    "shortness of breath": [
        {"name": "Pneumonia", "probability": 0.4},
        {"name": "Asthma Exacerbation", "probability": 0.3},
        {"name": "Heart Failure", "probability": 0.2}
    ],
    "fever": [
        {"name": "Viral Infection", "probability": 0.5},
        {"name": "Bacterial Infection", "probability": 0.3},
        {"name": "UTI", "probability": 0.15}
    ],
    "headache": [
        {"name": "Tension Headache", "probability": 0.5},
        {"name": "Migraine", "probability": 0.3},
        {"name": "Hypertensive Crisis", "probability": 0.1}
    ],
    "abdominal pain": [
        {"name": "Appendicitis", "probability": 0.3},
        {"name": "Gastritis", "probability": 0.35},
        {"name": "Cholecystitis", "probability": 0.2}
    ],
    "cough": [
        {"name": "Upper Respiratory Infection", "probability": 0.5},
        {"name": "Bronchitis", "probability": 0.3},
        {"name": "Pneumonia", "probability": 0.15}
    ],
    "dizziness": [
        {"name": "Vertigo (BPPV)", "probability": 0.4},
        {"name": "Orthostatic Hypotension", "probability": 0.3},
        {"name": "Anemia", "probability": 0.2}
    ],
}

TEST_RECOMMENDATIONS = {
    "Acute Coronary Syndrome": ["ECG", "Troponin Levels", "Chest X-Ray", "CBC"],
    "Pneumonia": ["Chest X-Ray", "CBC", "Blood Culture", "Sputum Culture"],
    "Heart Failure": ["BNP/NT-proBNP", "Echocardiogram", "Chest X-Ray", "CBC"],
    "Appendicitis": ["CBC", "CRP", "Abdominal Ultrasound", "CT Abdomen"],
    "Hypertensive Crisis": ["BMP", "Urinalysis", "ECG", "Renal Function Tests"],
}

TREATMENT_MAP = {
    "HIGH": ["Immediate stabilization", "IV access and fluid resuscitation as needed", "Continuous vital sign monitoring", "Specialist consultation within 1 hour"],
    "MEDIUM": ["Symptomatic treatment", "Oral medications as appropriate", "Monitor vitals every 2 hours", "Follow-up within 24-48 hours"],
    "LOW": ["Supportive care", "OTC medications as needed", "Rest and hydration", "Follow-up in 1 week if symptoms persist"],
}

# ========================== ENDPOINTS ==========================

@app.get("/")
def read_root():
    return {"message": "MedIntel CDSS AI Service", "version": "2.0.1"}

from services.pipeline import process_medical_document
from services.extractor_service import MedicalDataExtractor

# Demographics or vitals extraction is now centralized in services.extractor_service

@app.get("/health")
def health():
    try:
        version = str(pytesseract.get_tesseract_version())
        if "eng" not in pytesseract.get_languages():
            raise RuntimeError("English language data missing")
        return {"status": "ok", "ocr": "tesseract", "version": version}
    except Exception:
        raise HTTPException(status_code=503, detail="OCR engine unavailable")


@app.post("/analyze-case")
def analyze_case(data: CaseAnalysisRequest):
    """CDSS Case Analysis – Returns structured clinical decision support data"""
    risk_score = 0.1
    risk_factors = []
    red_flags = []
    diagnoses = []
    recommended_tests = set(["CBC", "Basic Metabolic Panel"])

    # ---- Age risk ----
    if data.age > 65:
        risk_score += 0.25
        risk_factors.append("Age > 65")
    elif data.age > 50:
        risk_score += 0.1

    # ---- Vital Signs Extraction from OCR (Upgraded to Service) ----
    extracted_vitals = {}
    if data.attachments_ocr:
        # Use our new Extractor service logic for high-accuracy RegEx
        smart_data = MedicalDataExtractor.extract_medical_data(data.attachments_ocr)
        found_vitals = smart_data.get("vitals", {})
        
        # Mapping to case structure
        if found_vitals.get("bp"): extracted_vitals['bloodPressure'] = found_vitals["bp"]
        if found_vitals.get("hr"): extracted_vitals['heartRate'] = int(found_vitals["hr"])
        if found_vitals.get("spo2"): extracted_vitals['spO2'] = int(found_vitals["spo2"])
        if found_vitals.get("temp"): extracted_vitals['temperature'] = float(found_vitals["temp"])

    # Overwrite defaults if doc data exists
    vitals = data.vitals.copy()
    for key, val in extracted_vitals.items():
        is_default = False
        if key == 'bloodPressure' and vitals.get(key) == '120/80': is_default = True
        elif key == 'heartRate' and vitals.get(key) == 72: is_default = True
        elif key == 'spO2' and (vitals.get(key) == 98 or vitals.get(key) == 0): is_default = True
        elif key == 'temperature' and vitals.get(key) == 98.6: is_default = True
        
        if is_default:
            vitals[key] = val
            risk_factors.append(f"Auto-extracted {key}: {val}")

    # ---- Symptom-based diagnosis ----
    critical_symptoms = ["chest pain", "difficulty breathing", "seizure", "unconscious", "severe bleeding", "stroke"]
    moderate_symptoms = ["shortness of breath", "high fever", "persistent vomiting", "severe headache", "abdominal pain"]

    for symptom in data.symptoms:
        s = symptom.lower().strip()
        for key, dx_list in SYMPTOM_DIAGNOSIS_MAP.items():
            if key in s:
                for dx in dx_list:
                    if not any(d["name"] == dx["name"] for d in diagnoses):
                        diagnoses.append(dx)
                    if dx["name"] in TEST_RECOMMENDATIONS:
                        recommended_tests.update(TEST_RECOMMENDATIONS[dx["name"]])

        if any(cs in s for cs in critical_symptoms):
            risk_score += 0.4
            risk_factors.append(f"Critical: {symptom}")
            red_flags.append(f"CRITICAL: {symptom.upper()} requires immediate attention")
        elif any(ms in s for ms in moderate_symptoms):
            risk_score += 0.2
            risk_factors.append(f"Moderate: {symptom}")
        else:
            risk_score += 0.05
            if not any(d["name"].lower() in symptom.lower() for d in diagnoses):
                diagnoses.append({"name": f"Related to: {symptom}", "probability": 0.25})
    
    # ---- OCR Text Analysis (Upgraded) ----
    detected_findings = []
    if data.attachments_ocr:
        ocr_text = data.attachments_ocr.lower()
        
        # Check for Lab Results in analysis context
        smart_labs = MedicalDataExtractor.extract_medical_data(data.attachments_ocr).get("lab_results", {})
        if smart_labs.get("troponin"):
            risk_score += 0.4
            red_flags.append(f"CRITICAL: Troponin detected ({smart_labs['troponin']}) - Potential MI")
            detected_findings.append("Positive Cardiac Biomarkers")

        # 1. Broad Lab Markers
        if any(k in ocr_text for k in ["elevated crp", "high wbc", "leukocytosis", "abnormal leukocytes", "neutrophilia"]):
            risk_score += 0.25; risk_factors.append("Infection/Inflammation (OCR)")
            detected_findings.append("Elevated inflammatory markers (CRP/WBC)")
            
        if any(k in ocr_text for k in ["hyperglycemia", "high glucose", "elevated blood sugar", "hba1c"]):
            risk_score += 0.15; risk_factors.append("Poor glycemic control (OCR)")
            detected_findings.append("Hyperglycemia detected")

        if any(k in ocr_text for k in ["creatinine", "kidney", "renal", "low gfr"]):
            if any(k in ocr_text for k in ["elevated", "high", "failure", "acute"]):
                risk_score += 0.2; risk_factors.append("Renal Impairment (OCR)")
                detected_findings.append("Impaired kidney function")

        # 2. Medication/Treatment Logic
        if any(k in ocr_text for k in ["amoxicillin", "ceftriaxone", "azithromycin", "antibiotic"]):
            risk_factors.append("Active Antibiotic Course (OCR)")
            detected_findings.append("Ongoing antibiotic treatment")
        
        # 3. Critical Emergency Flags
        if any(k in ocr_text for k in ["critical", "emergency", "urgent", "acute", "massive", "internal bleeding", "hemorrhage"]):
            risk_score += 0.35
            red_flags.append("CRITICAL: Urgent findings detected in clinical documentation (OCR)")
            detected_findings.append("Critical urgent findings")

    # ---- Calculate final results ----
    risk_score = min(risk_score, 1.0)
    confidence = min(0.65 + len(diagnoses) * 0.05 + len(risk_factors) * 0.03 + (0.1 if detected_findings else 0), 0.98)
    risk_level = "LOW"
    if risk_score > 0.7 or any("CRITICAL" in rf for rf in red_flags): risk_level = "HIGH"
    elif risk_score > 0.4: risk_level = "MEDIUM"
    diagnoses.sort(key=lambda x: x["probability"], reverse=True)
    findings_summary = f" (Findings: {', '.join(detected_findings)})" if detected_findings else ""
    ocr_note = f"\n\nNote: Analysis incorporates data from clinical attachments{findings_summary}." if data.attachments_ocr else ""
    return {
        "diagnoses": diagnoses[:5],
        "confidence_score": round(confidence, 3),
        "risk_level": risk_level,
        "recommendations": TREATMENT_MAP.get(risk_level, TREATMENT_MAP["LOW"]),
        "recommended_tests": list(recommended_tests),
        "treatment_suggestions": TREATMENT_MAP.get(risk_level, []),
        "explanation": f"Analysis of {data.gender} patient, age {data.age}, with {len(data.symptoms)} symptom(s). Risk: {risk_level} ({round(risk_score*100, 1)}%). Confidence: {round(confidence*100, 1)}%. {'RED FLAGS DETECTED: ' + '; '.join(red_flags) if red_flags else 'No critical red flags.'}{ocr_note}",
        "red_flags": red_flags,
        "risk_factors": risk_factors,
        "extracted_vitals": extracted_vitals
    }

@app.post("/extract-patient-info")
async def extract_patient_info_endpoint(data: ExtractionRequest):
    """Integrated Pipeline Endpoint for Magic Fill & Voice Entry"""
    # Use the improved Extractor service (Multilingual & Natural Language support)
    smart_data = MedicalDataExtractor.extract_medical_data(data.ocr_text)
    
    # Map to the structure expected by the frontend ExtractedData interface
    return {
        "patientName": smart_data.get("name", ""),
        "age": smart_data.get("age", ""),
        "gender": smart_data.get("gender", ""),
        "symptoms": smart_data.get("symptoms", []),
        "medicalHistory": smart_data.get("medical_history", []),
        "bloodPressure": smart_data.get("vitals", {}).get("bp", ""),
        "heartRate": smart_data.get("vitals", {}).get("hr", ""),
        "temperature": smart_data.get("vitals", {}).get("temp", ""),
        "spO2": smart_data.get("vitals", {}).get("spo2", "")
    }

@app.post("/ocr")
@app.post("/api/ocr/extract")
async def extract_api_endpoint(file: UploadFile = File(...)):
    """Extract medical information from a supported image."""
    try:
        if file.content_type not in {"image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff"}:
            raise HTTPException(status_code=415, detail="Upload a supported image file.")
        contents = await file.read(10 * 1024 * 1024 + 1)
        if not contents:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image exceeds 10 MB.")
        pipeline_res = await run_in_threadpool(process_medical_document, contents)
        raw_text = (pipeline_res.get("raw_text") or "").strip()
        if not raw_text:
            raise HTTPException(status_code=422, detail="No readable text extracted. Check image quality and OCR engine logs.")
        data = pipeline_res.get("data") or {}
        return {
            "success": True,
            "name": data.get("name", ""),
            "age": data.get("age", ""),
            "gender": data.get("gender", ""),
            "vitals": data.get("vitals", {}),
            "symptoms": data.get("symptoms", []),
            "medical_history": data.get("medical_history", []),
            "raw_text": raw_text,
            "engine": pipeline_res.get("engine", "tesseract")
        }
    except HTTPException:
        raise
    except (UnidentifiedImageError, ValueError, Image.DecompressionBombError):
        raise HTTPException(status_code=422, detail="Invalid or oversized image.")
    except pytesseract.TesseractNotFoundError:
        raise HTTPException(status_code=503, detail="OCR engine unavailable.")
    except Exception as exc:
        logging.getLogger(__name__).error("OCR pipeline failed: %s", type(exc).__name__)
        raise HTTPException(status_code=500, detail="OCR processing failed on the server.") from exc
    finally:
        await file.close()


@app.post("/nlp_query")
def nlp_query(data: NLPQuery):
    query_str = data.query.lower().strip()
    patients = data.patients
    current_results = list(patients)
    found_intents = []

    # 1. Age Filtering
    # "over 50", "age > 50", "above 50"
    over_match = re.search(r'(?:over|above|older than|age >)\s*(\d+)', query_str)
    if over_match:
        val = int(over_match.group(1))
        current_results = [p for p in current_results if p.get("age", 0) > val]
        found_intents.append(f"age > {val}")
    
    # "under 30", "below 30", "younger than 30"
    under_match = re.search(r'(?:under|below|younger than|age <)\s*(\d+)', query_str)
    if under_match:
        val = int(under_match.group(1))
        current_results = [p for p in current_results if p.get("age", 0) < val]
        found_intents.append(f"age < {val}")

    # 2. Risk Level Filtering
    if any(k in query_str for k in ["critical", "high risk", "emergency"]):
        current_results = [p for p in current_results if str(p.get("riskLevel", "")).upper() in ("CRITICAL", "HIGH")]
        found_intents.append("high risk")
    elif any(k in query_str for k in ["moderate", "medium risk"]):
        current_results = [p for p in current_results if str(p.get("riskLevel", "")).upper() in ("MODERATE", "MEDIUM")]
        found_intents.append("medium risk")
    elif any(k in query_str for k in ["low risk", "normal", "stable"]):
        current_results = [p for p in current_results if str(p.get("riskLevel", "")).upper() in ("NORMAL", "LOW")]
        found_intents.append("low risk")

    # 3. Gender Filtering
    if any(k in query_str for k in ["female", "woman", "women", "lady"]):
        current_results = [p for p in current_results if str(p.get("gender", "")).lower().startswith('f')]
        found_intents.append("female")
    elif any(k in query_str for k in ["male", "man", "men", "gentleman"]):
        # Use exclusion to avoid matching 'female' if 'male' is also present but 'female' was intended
        if "female" not in query_str:
            current_results = [p for p in current_results if str(p.get("gender", "")).lower().startswith('m')]
            found_intents.append("male")

    # 4. Symptom & History Filtering
    # Common medical terms to pick up as intents
    medical_terms = ["chest pain", "fever", "cough", "diabetes", "hypertension", "asthma", "cancer", "shortness of breath", "vomiting", "headache"]
    for term in medical_terms:
        if term in query_str:
            current_results = [p for p in current_results if 
                term in str(p.get("symptoms", [])).lower() or 
                term in str(p.get("history", [])).lower() or 
                term in str(p.get("medicalHistory", [])).lower()]
            found_intents.append(term)

    # 5. General Keyword Search (If no specific clinical intents found, or as a final filter)
    # This helps with names or words not caught by medical_terms
    
    # Structural words that shouldn't be searched literally against patient data
    structural_words = ["show", "all", "patients", "with", "who", "are", "and", "the", "list", "over", "under", "above", "below", "than", "older", "younger", "patients", "cases", "men", "man", "women", "woman", "young", "old", "male", "female"]
    
    if not found_intents:
        # Simple phrase/name search if it's not a complex interpreted query
        current_results = [p for p in current_results if query_str in str(p).lower()]
    else:
        # Check for words in query that aren't parts of our recognized intents
        # and aren't common stop words. If any remain, they might be names.
        words = query_str.split()
        for word in words:
            # Skip if it's a structural word
            if word in structural_words:
                continue
            
            # Skip if it's already part of an identified intent (e.g., 'risk' in 'high risk')
            if any(word in intent for intent in found_intents):
                continue

            if len(word) > 2:
                current_results = [p for p in current_results if word in str(p).lower()]
                found_intents.append(f"keyword: '{word}'")

    interpretation = "Understanding: " + (", ".join(found_intents) if found_intents else f"search for '{data.query}'")
    interpretation += f". Found {len(current_results)} result(s)."

    return {
        "patients": current_results, 
        "interpretation": interpretation, 
        "query_understood": True,
        "filters_applied": found_intents
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)