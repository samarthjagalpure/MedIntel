import sys
import os

# Add the current directory to sys.path so we can import modules from ai_service
sys.path.append(os.getcwd())

from services.extractor_service import MedicalDataExtractor

test_cases = [
    {
        "name": "Hindi Demo",
        "text": "रोगी का नाम श्रेयस है। उम्र २० वर्ष है। सिरदर्द हो रहा है।"
    },
    {
        "name": "English Natural Vitals",
        "text": "Patient Shreyas, age 20. BP is 130/90 and Pulse 75. Oxygen level is 96 percent."
    },
    {
        "name": "Hindi Vitals",
        "text": "नाम अनिता, उम्र ३५. बीपी १२०/८०. हृदय गति ७२. ऑक्सीजन ९८ परसेंट।"
    },
    {
        "name": "Mixed Case",
        "text": "Chest pain starting from yesterday. BP 140/100. Sugar level is high."
    }
]

for case in test_cases:
    print(f"\n>>> TESTING: {case['name']}")
    print(f"INPUT: {case['text']}")
    result = MedicalDataExtractor.extract_medical_data(case['text'])
    print(f"RESULT: {result}")
    print("-" * 30)
