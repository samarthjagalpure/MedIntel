import os
import io
import re
from PIL import Image

try:
    import easyocr
    EASYOCR_AVAILABLE = True
    # Initialize reader once
    reader = easyocr.Reader(['en'], gpu=False) # GPU False for demo compatibility
except Exception as e:
    EASYOCR_AVAILABLE = False
    # Log the init error to the debug log
    with open("ocr_debug.log", "a") as f:
        f.write(f"EasyOCR Init Error: {e}\n")

try:
    import pytesseract
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False

class OCRService:
    """
    Production-grade OCR Service with multi-engine support.
    Priority: EasyOCR (accurate) -> Tesseract (fallback) -> Metadata/Mock (fail-safe)
    """

    @staticmethod
    def extract_text(file_path_or_bytes):
        text = ""
        engine_used = "none"
        temp_path = None
        
        # Persistent logging for debugging
        log_file = "ocr_debug.log"
        def log(msg):
            print(msg)
            with open(log_file, "a") as f:
                f.write(f"{msg}\n")

        log(f"\n--- OCR Request Started ---")
        log(f"EASY_AVAILABLE: {EASYOCR_AVAILABLE}, TESS_AVAILABLE: {TESSERACT_AVAILABLE}")
        
        if isinstance(file_path_or_bytes, bytes):
            log(f"Received bytes. Size: {len(file_path_or_bytes)}")
        else:
            log(f"Received path: {file_path_or_bytes}")

        try:
            # 1. Prepare file path (Save bytes to temp if necessary)
            if isinstance(file_path_or_bytes, bytes):
                import tempfile
                with tempfile.NamedTemporaryFile(delete=False, suffix='.png') as tmp:
                    tmp.write(file_path_or_bytes)
                    temp_path = tmp.name
                target = temp_path
                log(f"Bytes saved to temp: {target}")
            else:
                target = file_path_or_bytes

            # 2. Try EasyOCR
            if EASYOCR_AVAILABLE:
                try:
                    print(f"[OCRService] Attempting EasyOCR on {target}...")
                    results = reader.readtext(target)
                    text = " ".join([res[1] for res in results])
                    if len(text.strip()) > 5:
                        engine_used = "easyocr"
                        print(f"[OCRService] EasyOCR Success! Length: {len(text)}")
                except Exception as e:
                    print(f"[OCRService] EasyOCR Error: {e}")

            # 3. Fallback to Tesseract
            if len(text.strip()) < 15 and TESSERACT_AVAILABLE:
                try:
                    print(f"[OCRService] Falling back to Tesseract...")
                    image = Image.open(target)
                    text = pytesseract.image_to_string(image)
                    if len(text.strip()) > 0:
                        engine_used = "tesseract"
                        print(f"[OCRService] Tesseract Success! Length: {len(text)}")
                except Exception as e:
                    err_msg = str(e)
                    if "not installed" in err_msg.lower():
                        print(f"[OCRService] Tesseract fallback failed: Not in PATH.")
                    else:
                        print(f"[OCRService] Tesseract Error: {e}")

        finally:
            # Cleanup temp file
            if temp_path and os.path.exists(temp_path):
                try:
                    os.unlink(temp_path)
                except:
                    pass

        log(f"ENGINE USED: {engine_used}")
        log(f"RAW TEXT: {text}")
        log(f"--- OCR Request Ended ---\n")

        if engine_used == "none":
            print(f"[OCRService] CRITICAL: OCR Failure.")

        return text.strip(), engine_used
