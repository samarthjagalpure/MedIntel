import os
import io
import logging
from threading import Lock

from PIL import Image, ImageOps, ImageFilter
import pytesseract

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

os.environ.setdefault("OMP_THREAD_LIMIT", "1")

ocr_lock = Lock()

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_PIXELS = 20_000_000

# Optional local Windows Tesseract configuration
tesseract_path = os.getenv("TESSERACT_CMD")

if tesseract_path:
    pytesseract.pytesseract.tesseract_cmd = tesseract_path
elif os.name == "nt":
    default_path = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

    if os.path.exists(default_path):
        pytesseract.pytesseract.tesseract_cmd = default_path


class OCRService:

    @staticmethod
    def extract_text(file_path_or_bytes):

        logger.info("OCR request started")

        try:
            # Step 1: Verify Tesseract installation
            version = pytesseract.get_tesseract_version()
            logger.info("Tesseract version: %s", version)

            # Step 2: Load uploaded image
            if isinstance(file_path_or_bytes, bytes):

                if len(file_path_or_bytes) > MAX_FILE_SIZE:
                    raise ValueError("File exceeds 10 MB limit")

                source = io.BytesIO(file_path_or_bytes)

            else:
                source = file_path_or_bytes

            with Image.open(source) as original:

                if original.width * original.height > MAX_PIXELS:
                    raise ValueError("Image resolution is too large")

                image = ImageOps.exif_transpose(original)

                # Handle transparent PNG images
                if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                    rgba = image.convert("RGBA")
                    background = Image.new(
                        "RGBA", rgba.size, "white"
                    )
                    background.alpha_composite(rgba)
                    image = background.convert("RGB")
                else:
                    image = image.convert("RGB")

                image.thumbnail((2600, 2600))

                # Step 3: Improve image quality
                gray = ImageOps.grayscale(image)
                gray = ImageOps.autocontrast(gray)

                enhanced = gray.filter(
                    ImageFilter.SHARPEN
                )

                # Step 4: Perform OCR
                with ocr_lock:

                    text = pytesseract.image_to_string(
                        enhanced,
                        lang="eng",
                        config="--oem 3 --psm 6",
                        timeout=30
                    ).strip()

                    # Retry with automatic page segmentation
                    if len(text) < 30:

                        alternative = pytesseract.image_to_string(
                            gray,
                            lang="eng",
                            config="--oem 3 --psm 3",
                            timeout=30
                        ).strip()

                        if len(alternative) > len(text):
                            text = alternative

            # Step 5: Validate output
            if not text:
                logger.warning("No readable text detected")
                return "", "none"

            logger.info(
                "OCR successful. Characters extracted: %d",
                len(text)
            )

            return text, "tesseract"

        except Exception as exc:
            logger.error(
                "OCR failed. Error type: %s",
                type(exc).__name__
            )
            raise