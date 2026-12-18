from .ocr_service import OCRService
from .extractor_service import MedicalDataExtractor
from .validator_service import DocumentValidator

def process_medical_document(file_content_or_path):
    """
    Main pipeline: OCR -> Debug Print -> Extraction -> Validation
    """
    # 1. OCR Extraction
    ocr_text, engine = OCRService.extract_text(file_content_or_path)

    # 2. Debug Print
    print("\n" + "="*50)
    print("DEBUG: OCR EXTRACTED TEXT")
    print("="*50)
    print(ocr_text)
    print("="*50 + "\n")

    # 3. Structured Data Extraction
    structured_data = MedicalDataExtractor.extract_medical_data(ocr_text)

    # 4. Debug Detected Values
    print("DEBUG: DETECTED MEDICAL VALUES")
    print(structured_data)
    print("="*50 + "\n")

    # 5. Validation
    is_valid, message = DocumentValidator.validate_medical_data(structured_data)

    return {
        "success": is_valid,
        "message": message,
        "raw_text": ocr_text,
        "data": structured_data,
        "engine": engine
    }
