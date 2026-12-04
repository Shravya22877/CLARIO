
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile

from app.core.dependencies import get_current_user
from app.models.user import User
from app.services.image_validation import read_validated_image

router = APIRouter(prefix="/uploads", tags=["Image Uploads"])

UPLOAD_DIR = Path("private_uploads")


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    image_data, content_type, extension = await read_validated_image(file)

    student_directory = UPLOAD_DIR / str(current_user.id)
    student_directory.mkdir(parents=True, exist_ok=True)

    stored_filename = f"{uuid.uuid4().hex}{extension}"
    file_path = student_directory / stored_filename

    file_path.write_bytes(image_data)

    return {
        "message": "Image uploaded successfully.",
        "image_id": stored_filename,
        "content_type": content_type,
        "size_bytes": len(image_data),
    }
