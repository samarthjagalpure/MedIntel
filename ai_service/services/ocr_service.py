
import os
import io
import logging
import tempfile
from threading import Lock
from PIL import Image

# Configure logging
logger = logging.getLogger(__name__)

# Reduce unnecessary CPU thread usage
os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

# Lazy loading variables
reader = None
reader_lock = Lock()
ocr_lock = Lock()

# Check whether Tesseract is available
try:
    import pytesseract
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False


def get_easyocr_reader():
    """
    Initialize EasyOCR only when OCR is requested.
    Reuse the same reader for subsequent requests.
    """
    global reader

    with reader_lock:
        if reader is None:
            logger.info("Initializing EasyOCR model...")

            import easyocr
            import torch

            torch.set_num_threads(1)

            reader = easyocr.Reader(
                ['en'],
                gpu=False,
                verbose=False
            )

            logger.info("EasyOCR initialized successfully.")

    return reader


class OCRService:
    """
    OCR service with lazy loading and multi-engine support.

    Priority:
    1. EasyOCR
    2. Tesseract fallback
    """

    @staticmethod
    def extract_text(file_path_or_bytes):

        text = ""
        engine_used = "none"
        temp_path = None

        logger.info("OCR request started.")

        try:
            # Step 1: Prepare the input image
            if isinstance(file_path_or_bytes, bytes):

                # Limit uploaded image size to 10 MB
                if len(file_path_or_bytes) > 10 * 1024 * 1024:
                    raise ValueError("Image exceeds 10 MB limit.")

                source = io.BytesIO(file_path_or_bytes)

            else:
                source = file_path_or_bytes

            # Step 2: Validate and resize the image
            with Image.open(source) as image:

                if image.width * image.height > 20_000_000:
                    raise ValueError("Image resolution is too large.")

                image = image.convert("RGB")

                # Reduce memory usage for large images
                image.thumbnail((1600, 1600))

                with tempfile.NamedTemporaryFile(
                    delete=False,
                    suffix=".png"
                ) as tmp:
                    temp_path = tmp.name

                image.save(temp_path, format="PNG")

            target = temp_path

            # Process one OCR request at a time
            with ocr_lock:

                # Step 3: Try EasyOCR
                try:
                    logger.info("Attempting EasyOCR...")

                    ocr_reader = get_easyocr_reader()

                    results = ocr_reader.readtext(
                        target,
                        batch_size=1,
                        workers=0,
                        detail=0,
                        paragraph=False
                    )

                    text = " ".join(results).strip()

                    if text:
                        engine_used = "easyocr"

                        logger.info(
                            "EasyOCR completed. Characters: %d",
                            len(text)
                        )

                except Exception as e:
                    logger.warning(
                        "EasyOCR failed: %s",
                        type(e).__name__
                    )

                # Step 4: Fallback to Tesseract
                if len(text.strip()) < 15 and TESSERACT_AVAILABLE:

                    try:
                        logger.info("Attempting Tesseract fallback...")

                        with Image.open(target) as image:

                            fallback_text = pytesseract.image_to_string(
                                image,
                                lang="eng",
                                config="--psm 6",
                                timeout=20
                            ).strip()

                        # Preserve EasyOCR output if it is better
                        if len(fallback_text) > len(text):
                            text = fallback_text
                            engine_used = "tesseract"

                        logger.info("Tesseract processing completed.")

                    except Exception as e:
                        logger.warning(
                            "Tesseract failed: %s",
                            type(e).__name__
                        )

        except Exception as e:
            logger.error(
                "OCR processing failed: %s",
                type(e).__name__
            )

        finally:
            # Step 5: Clean up temporary files
            if temp_path and os.path.exists(temp_path):

                try:
                    os.unlink(temp_path)

                except OSError:
                    logger.warning("Temporary file cleanup failed.")

        logger.info("OCR engine used: %s", engine_used)

        if engine_used == "none":
            logger.warning("No readable text extracted.")

        logger.info("OCR request completed.")

        return text.strip(), engine_used
