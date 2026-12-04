import io
import warnings
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError


MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000

IMAGE_TYPES = {
    ".jpg": ("JPEG", "image/jpeg", ".jpg"),
    ".jpeg": ("JPEG", "image/jpeg", ".jpg"),
    ".png": ("PNG", "image/png", ".png"),
}


async def read_validated_image(file: UploadFile) -> tuple[bytes, str, str]:
    extension = Path(file.filename or "").suffix.lower()
    expected_image = IMAGE_TYPES.get(extension)

    if expected_image is None:
        raise HTTPException(
            status_code=415,
            detail="Upload a JPG, JPEG, or PNG image.",
        )

    expected_format, expected_mime_type, normalized_extension = expected_image

    if file.content_type != expected_mime_type:
        raise HTTPException(
            status_code=415,
            detail="Image file extension and MIME type must match.",
        )

    image_data = await file.read(MAX_FILE_SIZE + 1)

    if not image_data:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty.",
        )

    if len(image_data) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image size must not exceed 5 MB.",
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)

            image = Image.open(io.BytesIO(image_data))
            detected_format = image.format
            width, height = image.size
            image.verify()

            if detected_format != expected_format:
                raise HTTPException(
                    status_code=415,
                    detail="Image contents do not match the file type.",
                )

            if width * height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=400,
                    detail="Image dimensions are too large.",
                )

    except HTTPException:
        raise
    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ) as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid or unsafe image file.",
        ) from exc

    return image_data, expected_mime_type, normalized_extension
