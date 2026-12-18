import re

def _normalize_hindi_digits(text):
    hindi_digits = '०१२३४५६७८९'
    standard_digits = '0123456789'
    table = str.maketrans(hindi_digits, standard_digits)
    return text.translate(table)

text = "रोगी का नाम श्रेयस है। उम्र २० वर्ष है। सिरदर्द हो रहा है।"
text = _normalize_hindi_digits(text)
print(f"Normalized: {text}")

# Name test
name_match = re.search(r'(?i)(?:patient name|name|patient|नाम|मेरा नाम)[:\s]*(?:is|है)?[:\s]*([a-zA-Z\u0900-\u097F\s\.]{2,30})', text)
if name_match:
    raw_name = name_match.group(1).strip()
    print(f"Raw name group: '{raw_name}'")
    clean_name = re.split(r'[\s,।\.!?;हैअहे]', raw_name, 1)[0]
    print(f"Clean name: '{clean_name}'")

# Age test
age_match = re.search(r'(?i)(?:age|उम्र|आयु)[:\s]*(?:is|है)?[:\s]*(\d{1,3})|(\d{1,3})\s?(?:years|yrs|साल|वर्ष)', text)
if age_match:
    print(f"Age match groups: {age_match.groups()}")

# Vitals test
text2 = "नाम अनिता, उम्र ३५. बीपी १२०/८०. हृदय गति ७२. ऑक्सीजन ९८ परसेंट।"
text2 = _normalize_hindi_digits(text2)
print(f"Normalized Vitals: {text2}")
bp_match = re.search(r'(?i)(?:bp|blood\s?pressure|रक्तचाप|बीपी)[:\s]*(?:is|at|है)?[:\s]*(\d{2,3})[\s/]+(\d{2,3})|(\d{2,3})\s?/\s?(\d{2,3})', text2)
if bp_match:
    print(f"BP match groups: {bp_match.groups()}")
