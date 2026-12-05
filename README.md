# CLARIO – Multilingual AI-Powered Student Support Assistant

CLARIO is an AI-powered, multilingual student support platform designed to simplify communication between students and college administration. It provides AI-assisted troubleshooting, image-based issue analysis, support ticket management and an administrator dashboard in one platform.

**Live Demo:** https://clario-ebon-kappa.vercel.app/

---

## Overview

Students frequently face difficulties with academic and administrative processes such as examination hall tickets, fee payments, attendance and certificates.

CLARIO provides a centralized platform where students can describe their issues, receive AI-powered guidance and escalate unresolved problems to the administration through support tickets.

## Features

### 1. AI-Powered Student Assistance
- Natural-language interaction with an AI assistant.
- AI-generated troubleshooting guidance for student queries.
- Supports English, Kannada and Hindi.

### 2. Image-Based Issue Analysis
- Upload screenshots of errors and other relevant issues.
- AI analyses the uploaded image and provides guidance.
- Supports JPG, JPEG and PNG images.
- Maximum image size: 5 MB.

### 3. Student Authentication
- Student registration and login.
- Secure password hashing.
- JWT-based authentication.
- Protected student-specific features.

### 4. Support Ticket Management
- Create tickets for unresolved issues.
- Categorize issues such as examinations, fees, attendance and certificates.
- Generate unique ticket numbers.
- Include issue descriptions and AI-generated summaries.

### 5. Student Updates
- View submitted support tickets.
- Track ticket status.
- Read administrator responses.
- Access previous support requests.

### 6. Administrator Dashboard
- Separate administrator authentication.
- View all student support tickets.
- View student details associated with tickets.
- Search and filter tickets.
- Monitor ticket statistics.
- Update ticket status.
- Provide responses to students.

### 7. Access Control
- Separate student and administrator roles.
- Protected administrator endpoints.
- Students can access only their own support tickets.
- Administrator-only ticket management operations.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Python, FastAPI |
| Database | PostgreSQL, SQLAlchemy |
| Authentication | JWT, Argon2 password hashing |
| AI Integration | Google Gemini API |
| HTTP Communication | Axios |
| Deployment | Vercel, Render |

---

## System Architecture

```text
                 STUDENT
                    |
                    v
           React + TypeScript
               Frontend
                    |
              HTTP / Axios
                    |
                    v
              FastAPI Backend
                    |
          +---------+---------+
          |         |         |
          v         v         v
       Gemini   PostgreSQL  Authentication
          |         |         |
          +---------+---------+
                    |
                    v
            Administrator
               Dashboard
```

---

## Project Structure

```text
CLARIO/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── main.py
│   │
│   ├── create_admin.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.tsx
│   │
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Installation and Setup

### Prerequisites

- Python 3
- Node.js and npm
- Git
- Google Gemini API key
- PostgreSQL database

### 1. Clone the repository

```bash
git clone https://github.com/Shravya22877/CLARIO.git
cd CLARIO
```

### 2. Backend setup

```powershell
cd backend

python -m venv venv

.\venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

Create a `.env` file in the backend directory:

```env
DATABASE_URL=your_database_url
GEMINI_API_KEY=your_gemini_api_key
SECRET_KEY=your_secure_secret_key
ACCESS_TOKEN_EXPIRE_MINUTES=30
FRONTEND_URL=http://localhost:5173
```

Start the backend:

```powershell
python -m uvicorn app.main:app --reload
```

Backend API:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend setup

Open another terminal:

```powershell
cd frontend

npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Start the frontend:

```powershell
npm run dev
```

Frontend:

`http://localhost:5173`

---

## Deployment

CLARIO uses:

- **Vercel:** Frontend hosting and production deployment.
- **Render:** FastAPI backend hosting.
- **PostgreSQL:** Persistent database storage.

Environment variables are configured in the respective deployment dashboards. Sensitive credentials should never be committed to GitHub.

---

## Security

- Passwords are hashed before storage.
- JWT tokens protect authenticated endpoints.
- Student and administrator access are separated.
- Ticket ownership is validated on the backend.
- API credentials are stored in environment variables.
- Uploaded images are validated by file type and size.

---

## Future Improvements

- College document and knowledge-base integration.
- Expanded document processing capabilities.
- Additional regional language support.
- Enhanced analytics and reporting.
- Improved administrative workflows.

---

## Project

**CLARIO – Multilingual AI-Powered Student Support Assistant**

Developed to make student support more accessible, organized and efficient through AI-assisted troubleshooting and structured ticket management.

**Repository:** https://github.com/Shravya22877/CLARIO

**Live Application:** https://clario-ebon-kappa.vercel.app/
