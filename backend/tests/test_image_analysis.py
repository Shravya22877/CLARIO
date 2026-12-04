import io
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

from app.api.routes import chat as chat_route
from app.core.dependencies import get_current_user
from app.services import gemini_service


def create_png() -> bytes:
    image_buffer = io.BytesIO()
    Image.new("RGB", (4, 4), color="white").save(image_buffer, format="PNG")
    return image_buffer.getvalue()


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(chat_route.router)
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        full_name="Test Student",
        role="student",
    )

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def test_image_analysis_passes_image_bytes_to_gemini(client, monkeypatch):
    captured_request = {}

    def fake_generate_ai_response(**kwargs):
        captured_request.update(kwargs)
        return "Visible evidence: a payment error message."

    monkeypatch.setattr(
        chat_route,
        "generate_ai_response",
        fake_generate_ai_response,
    )

    image_data = create_png()
    response = client.post(
        "/chat/analyze-image",
        files={"file": ("portal.png", image_data, "image/png")},
        data={
            "message": "What does this error mean?",
            "conversation_history": "[]",
            "language": "en",
        },
    )

    assert response.status_code == 200
    assert response.json()["reply"] == "Visible evidence: a payment error message."
    assert captured_request["image_data"] == image_data
    assert captured_request["image_mime_type"] == "image/png"
    assert "Respond in English" in captured_request["message"]


@pytest.mark.parametrize(
    ("filename", "content_type", "content", "expected_status"),
    [
        ("portal.gif", "image/gif", b"not an image", 415),
        ("portal.jpg", "image/png", b"not an image", 415),
        ("portal.png", "image/png", b"", 400),
        ("portal.png", "image/png", b"x" * (5 * 1024 * 1024 + 1), 413),
        ("portal.png", "image/png", b"not an image", 400),
    ],
)
def test_image_analysis_rejects_invalid_images(
    client,
    monkeypatch,
    filename,
    content_type,
    content,
    expected_status,
):
    def unexpected_gemini_call(**kwargs):
        pytest.fail("Gemini must not be called for invalid images.")

    monkeypatch.setattr(
        chat_route,
        "generate_ai_response",
        unexpected_gemini_call,
    )

    response = client.post(
        "/chat/analyze-image",
        files={"file": (filename, content, content_type)},
        data={"message": "", "conversation_history": "[]", "language": "en"},
    )

    assert response.status_code == expected_status


def test_image_analysis_requires_student_role(client, monkeypatch):
    client.app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        full_name="Test Admin",
        role="admin",
    )

    def unexpected_gemini_call(**kwargs):
        pytest.fail("Gemini must not be called for a non-student user.")

    monkeypatch.setattr(
        chat_route,
        "generate_ai_response",
        unexpected_gemini_call,
    )

    response = client.post(
        "/chat/analyze-image",
        files={"file": ("portal.png", create_png(), "image/png")},
        data={"message": "", "conversation_history": "[]", "language": "en"},
    )

    assert response.status_code == 403


def test_gemini_service_includes_inline_image(monkeypatch):
    class FakeModels:
        request = None

        def generate_content(self, **kwargs):
            self.request = kwargs
            return SimpleNamespace(text="Image analyzed.")

    models = FakeModels()
    fake_client = SimpleNamespace(models=models)
    monkeypatch.setattr(gemini_service.settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(
        gemini_service.genai,
        "Client",
        lambda **kwargs: fake_client,
    )

    image_data = create_png()
    reply = gemini_service.generate_ai_response(
        "Analyze this screenshot.",
        image_data=image_data,
        image_mime_type="image/png",
    )

    image_part = models.request["contents"][-1].parts[1]
    assert reply == "Image analyzed."
    assert image_part.inline_data.data == image_data
    assert image_part.inline_data.mime_type == "image/png"
    assert "IMAGE ANALYSIS" in models.request["config"].system_instruction
