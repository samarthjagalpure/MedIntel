import sys
import os

# Add services directory to path
sys.path.append(os.path.join(os.getcwd(), 'services'))

from services.ocr_service import OCRService
from services.extractor_service import MedicalDataExtractor

def test_image(img_path):
    print(f"--- Testing Image: {img_path} ---")
    if not os.path.exists(img_path):
        print("ERROR: File not found.")
        return

    # 1. OCR
    text, engine = OCRService.extract_text(img_path)
    print(f"ENGINE: {engine}")
    
    # 2. Extract
    data = MedicalDataExtractor.extract_medical_data(text)
    
    print("\nFINAL DATA:")
    import json
    print(json.dumps(data, indent=2))

if __name__ == "__main__":
    if len(sys.argv) > 1:
        test_image(sys.argv[1])
    else:
        # Test most recent file in uploads
        import glob
        uploads = glob.glob(r'c:\Users\disha\Downloads\hackthon\MedIntel\backend\uploads\*')
        if not uploads:
            print("No uploads found.")
        else:
            latest_file = max(uploads, key=os.path.getctime)
            test_image(latest_file)
