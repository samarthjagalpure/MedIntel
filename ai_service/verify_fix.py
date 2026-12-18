import sys
import os
import json

# Add the current directory to sys.path
sys.path.append(os.getcwd())

from services.extractor_service import MedicalDataExtractor

def run_test(name, text):
    print(f"\n--- TEST: {name} ---")
    print(f"INPUT: {text}")
    result = MedicalDataExtractor.extract_medical_data(text)
    # Filter out raw_text for cleaner output
    clean_res = {k: v for k, v in result.items() if k != 'raw_text'}
    print(f"OUTPUT: {json.dumps(clean_res, indent=2, ensure_ascii=False)}")
    return result

# 1. Hindi Command (Reported Issue)
run_test("Hindi Name/Age/Symptoms", "रोगी का नाम श्रेयस है। उम्र २० वर्ष है। सिरदर्द हो रहा है।")

# 2. English Natural Speech Vitals (Reported Issue)
run_test("English Natural Vitals", "Patient Shreyas, age 20. BP is 130/90 and Pulse 75. Oxygen level is 96 percent.")

# 3. Comprehensive Hindi Vitals
run_test("Hindi Vitals", "नाम अनिता, उम्र ३५. बीपी १२०/८०. हृदय गति ७२. ऑक्सीजन ९८ परसेंट।")

# 4. Mixed Language & Symptoms
run_test("Mixed Language", "नमस्ते डॉक्टर, मरीज का नाम राहुल है। He has severe chest pain and cough. Blood pressure is 140 over 90. धड़कन ८५ है।")
