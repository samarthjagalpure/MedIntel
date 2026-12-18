from services.pipeline import process_medical_document

# PROOF OF WORK EXAMPLE
if __name__ == "__main__":
    # Simulate a lab report text for demonstration if no image provided
    dummy_text = "Patient Name: Jane Doe. BP: 135/85. Heart Rate: 78 bpm. Hemoglobin: 12.1 g/dL. SpO2: 97%"
    print("Running Example Pipeline...")
    # Since we don't have a real file here, we'd normally pass a path
    # But for demo of extraction logic:
    from services.extractor_service import MedicalDataExtractor
    res = MedicalDataExtractor.extract_medical_data(dummy_text)
    print(res)
