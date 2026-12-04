
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db.database import Base, engine

# Database models
from app.models.user import User
from app.models.ticket import Ticket
from app.models.audit_log import AuditLog

# API routers
from app.api.routes.auth import router as auth_router
from app.api.routes.uploads import router as uploads_router
from app.api.routes.chat import router as chat_router
from app.api.routes.tickets import router as tickets_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    print("CLARIO database tables initialized.")
    yield


app = FastAPI(
    title="CLARIO API",
    description="Multilingual Agentic Student Support Platform",
    version="1.0.0",
    lifespan=lifespan,
)


# CORS configuration
frontend_origins = ["http://localhost:5173"]

production_frontend_url = os.getenv("FRONTEND_URL", "").strip()

if production_frontend_url:
    frontend_origins.append(production_frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


# Register API routes
app.include_router(auth_router)
app.include_router(uploads_router)
app.include_router(chat_router)
app.include_router(tickets_router)


@app.get("/")
async def root():
    return {
        "message": "Welcome to CLARIO API",
        "status": "running",
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "CLARIO API",
    }
