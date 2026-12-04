
import json
import logging
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field, ValidationError

from app.core.dependencies import get_current_user
from app.models.user import User
from app.services.gemini_service import generate_ai_response
from app.services.image_validation import read_validated_image


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["AI Chat"])


class ChatMessage(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_history: list[dict] = Field(
        default_factory=list,
        max_length=10,
    )
    language: Literal["en", "kn", "hi"] = "en"


class ChatResponse(BaseModel):
    reply: str
    student_name: str


LANGUAGE_NAMES = {
    "en": "English",
    "kn": "Kannada",
    "hi": "Hindi",
}


@router.post("/message", response_model=ChatResponse)
def send_message(
    request: ChatMessage,
    current_user: User = Depends(get_current_user),
):
    message = request.message.strip()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message cannot be empty.",
        )

    try:
        reply = generate_ai_response(
            message=message,
            conversation_history=request.conversation_history,
            language=request.language,
        )

        return ChatResponse(
            reply=reply,
            student_name=current_user.full_name,
        )

    except RuntimeError as exc:
        logger.exception("CLARIO AI service configuration or runtime error")

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception("CLARIO Gemini API request failed")

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service is temporarily unavailable. Please try again.",
        ) from exc


@router.post("/analyze-image", response_model=ChatResponse)
async def analyze_image(
    file: UploadFile = File(...),
    message: str = Form(default=""),
    conversation_history: str = Form(default="[]"),
    language: Literal["en", "kn", "hi"] = Form(default="en"),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student access is required.",
        )

    image_data, image_mime_type, _ = await read_validated_image(file)

    try:
        history = json.loads(conversation_history)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Conversation history must be valid JSON.",
        ) from exc

    user_message = message.strip() or "Please analyze the attached image."

    try:
        request = ChatMessage(
            message=user_message,
            conversation_history=history,
            language=language,
        )
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid image analysis message or conversation history.",
        ) from exc

    analysis_prompt = (
        f"Respond in {LANGUAGE_NAMES[language]}. "
        f"Student's message: {request.message}\n\n"
        "Analyze the attached screenshot for a student support issue. "
        "Explain what is visibly shown, clearly separate observations "
        "from possible explanations, and give concise safe troubleshooting steps."
    )

    try:
        reply = generate_ai_response(
            message=analysis_prompt,
            conversation_history=request.conversation_history,
            image_data=image_data,
            image_mime_type=image_mime_type,
            language=request.language,
        )

        return ChatResponse(
            reply=reply,
            student_name=current_user.full_name,
        )

    except RuntimeError as exc:
        logger.exception("CLARIO AI image analysis service failed")

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception("CLARIO Gemini image analysis request failed")

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Image analysis is temporarily unavailable. Please try again.",
        ) from exc
