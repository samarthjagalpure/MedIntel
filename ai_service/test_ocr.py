import easyocr
import sys

try:
    print("Initializing Reader...")
    reader = easyocr.Reader(['en'], gpu=False)
    print("Reader initialized.")
    
    img_path = r'c:\Users\disha\Downloads\hackthon\MedIntel\backend\uploads\1771576594469-test1.png'
    print(f"Reading image: {img_path}")
    results = reader.readtext(img_path)
    
    text = " ".join([res[1] for res in results])
    print(f"EXTRACTED TEXT: {text}")

except Exception as e:
    print(f"ERROR: {e}")
    sys.exit(1)
