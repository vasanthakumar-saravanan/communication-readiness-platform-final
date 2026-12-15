# Communication Readiness Platform - Architecture

**Last Updated:** 2026-12-15  
**Branch:** feat/v2-stabilization  
**Version:** 2.0

---

## 📁 Repository Structure

```
communication-readiness-platform-final/
│
├── README.md                           # Project overview and setup
├── CLAUDE.md                           # Multi-agent engineering protocol
├── .gitignore                          # Git exclusions
│
├── .claude/                            # Claude Code agent configs
│   ├── agents/                         # Agent definitions
│   └── settings.json                   # Harness configuration
│
├── .sandbox/                           # Temporary testing (gitignored)
│   ├── assets/                         # Test data (resumes, etc.)
│   ├── sandbox_interview_automation.py # Playwright browser automation
│   ├── SANDBOX_*.md                    # Test documentation
│   └── create_test_user.sql            # Manual user creation script
│
├── docs/                               # Documentation
│   ├── ARCHITECTURE.md                 # This file
│   ├── architecture/                   # System design docs
│   ├── deployment/                     # Deployment guides
│   │   ├── DOCKER_SETUP.md             # Docker configuration
│   │   ├── DEPLOYMENT.md               # Production deployment
│   │   └── DEPLOYMENT_GUIDE.md         # Detailed deployment steps
│   ├── guides/                         # Setup and development guides
│   │   ├── SETUP.md                    # Initial setup instructions
│   │   ├── CHANGELOG.md                # Version history
│   │   └── PROJECT_BLUEPRINT.md        # Original blueprint
│   ├── reports/                        # Audit and progress reports
│   │   ├── AUDIT_REPORT_*.md           # Timestamped audit reports
│   │   ├── PHASE_3_PROGRESS.md         # Phase 3 implementation progress
│   │   ├── V2.0_BACKLOG.md             # v2.0 improvement backlog
│   │   └── INTEGRATION_*.md            # Integration reports
│   ├── module3/                        # Module 3 specific docs
│   └── ui/                             # UI/UX documentation
│
├── frontend/                           # React + TypeScript frontend (Vite)
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── public/                         # Static assets
│   └── src/
│       ├── main.tsx                    # Entry point
│       ├── App.tsx                     # Root component
│       ├── components/                 # React components
│       │   ├── common/                 # Shared components
│       │   ├── student/                # Student portal components
│       │   │   ├── MockInterviewRoom.tsx       # AI interview UI
│       │   │   ├── TestingSidebar.tsx          # Sandbox testing sidebar
│       │   │   └── ...
│       │   └── portals/                # Role-based portals
│       ├── pages/                      # Page components
│       ├── context/                    # React Context providers
│       │   └── AppContext.tsx          # Global app state
│       ├── hooks/                      # Custom React hooks
│       ├── services/                   # API and business logic
│       │   ├── api.ts                  # Backend API client
│       │   ├── liveInterviewSocket.ts  # WebSocket client
│       │   └── whisperService.ts       # OpenAI Whisper integration
│       ├── utils/                      # Utility functions
│       ├── types/                      # TypeScript type definitions
│       │   └── index.ts                # Shared types
│       └── data/                       # Mock data and constants
│           └── mockData.ts
│
├── backend/                            # Express + TypeScript backend (Node.js)
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts                    # Entry point
│   │   ├── app.ts                      # Express app setup
│   │   ├── config/                     # Configuration
│   │   │   ├── env.ts                  # Environment variables
│   │   │   ├── database.ts             # Database pool
│   │   │   └── pgConnection.ts         # PostgreSQL connection config
│   │   ├── middleware/                 # Express middleware
│   │   │   ├── authenticate.ts         # JWT authentication
│   │   │   ├── errorHandler.ts         # Global error handler
│   │   │   ├── rateLimiter.ts          # Rate limiting (v2.0)
│   │   │   └── requestId.ts            # Request ID for log correlation (v2.0)
│   │   ├── routes/                     # API routes
│   │   │   ├── index.ts                # Route aggregation
│   │   │   ├── auth.routes.ts          # Authentication endpoints
│   │   │   ├── student.routes.ts       # Student endpoints
│   │   │   ├── interview.routes.ts     # Interview endpoints
│   │   │   ├── health.ts               # Health check
│   │   │   └── ...
│   │   ├── services/                   # Business logic
│   │   │   ├── emailService.ts         # Email notifications
│   │   │   ├── llmEvaluationService.ts # LLM evaluation gateway
│   │   │   ├── wsManager.ts            # WebSocket manager
│   │   │   └── ...
│   │   ├── shared/                     # Shared utilities
│   │   │   ├── db/                     # Database utilities
│   │   │   ├── errors/                 # Error classes
│   │   │   ├── events/                 # Event system
│   │   │   ├── helpers/                # Helper functions
│   │   │   ├── logger/                 # Winston structured logging (v2.0)
│   │   │   │   └── logger.ts
│   │   │   ├── security/               # Security utilities
│   │   │   └── types/                  # Shared types
│   │   ├── database/                   # Database scripts
│   │   │   ├── migrate.ts              # Migration runner
│   │   │   ├── create-test-user.ts     # Test user creation
│   │   │   └── ...
│   │   └── modules/                    # Modular features
│   │       ├── assessments/            # Assessment module
│   │       ├── attempts/               # Attempt tracking
│   │       ├── sessions/               # Session management
│   │       ├── responses/              # Response handling
│   │       ├── reports/                # Report generation
│   │       ├── question-bank/          # Question management
│   │       ├── credits/                # Credit system
│   │       ├── checklist/              # Checklist module
│   │       ├── verifications/          # Verification workflow
│   │       └── placement/              # Placement eligibility
│   ├── logs/                           # Log files (gitignored)
│   └── tests/                          # Backend tests
│
├── ai-service/                         # FastAPI + Python AI service
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                     # FastAPI entry point
│   │   ├── api/                        # API endpoints
│   │   │   └── routes/
│   │   │       ├── interview.py        # Interview evaluation
│   │   │       └── learning.py         # Learning path generation
│   │   ├── core/                       # Core logic
│   │   │   ├── config.py               # Configuration
│   │   │   ├── llm_client.py           # LLM client (Groq/OpenAI/Mock)
│   │   │   └── evaluation.py           # Evaluation engine
│   │   ├── models/                     # Data models
│   │   │   ├── interview.py            # Interview models
│   │   │   └── learning.py             # Learning models
│   │   ├── services/                   # Business logic
│   │   │   ├── interview_service.py    # Interview orchestration
│   │   │   └── learning_service.py     # Learning path generation
│   │   └── prompts/                    # LLM prompts
│   │       ├── interview_prompts.py    # Interview question generation
│   │       └── evaluation_prompts.py   # Answer evaluation
│   └── tests/                          # AI service tests
│
├── deploy/                             # Deployment configuration
│   ├── ec2/                            # AWS EC2 scripts
│   ├── nginx/                          # Nginx configs
│   └── s3/                             # S3 deployment configs
│
└── logs/                               # Application logs (gitignored)
```

---

## 🏗️ System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                           USER BROWSER                               │
│                     http://localhost:5173                            │
│                   (React SPA + Vite Dev Server)                      │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               │ HTTP REST API
                               │ WebSocket (live interview)
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      EXPRESS BACKEND (:5000)                         │
│                    Node.js + TypeScript + Express                    │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Routes: /api/auth, /api/students, /api/interview, etc.       │ │
│  │  Middleware: JWT auth, rate limiting, request ID, error handler│ │
│  │  Services: Email, LLM gateway, WebSocket manager               │ │
│  └────────────────────────────────────────────────────────────────┘ │
└──────────────┬───────────────────────────────────┬──────────────────┘
               │                                   │
               │ SQL Queries                       │ HTTP POST
               │ (pg connection pool)              │ (axios)
               ▼                                   ▼
┌──────────────────────────────┐  ┌────────────────────────────────────┐
│  SUPABASE POSTGRESQL         │  │  FASTAPI AI SERVICE (:8000)        │
│  nkpdhoeluselsrfuqhai        │  │  Python + FastAPI + Groq LLM       │
│  ┌────────────────────────┐  │  │  ┌──────────────────────────────┐ │
│  │ Schemas:               │  │  │  │ Endpoints:                   │ │
│  │  - identity (users)    │  │  │  │  - POST /interview/question  │ │
│  │  - org (students)      │  │  │  │  - POST /interview/evaluate  │ │
│  │  - session (attempts)  │  │  │  │  - POST /learning/path       │ │
│  │  - performance         │  │  │  │                              │ │
│  │    (reports, turns)    │  │  │  │ LLM Providers:               │ │
│  │                        │  │  │  │  - Groq (llama-3-70b)        │ │
│  └────────────────────────┘  │  │  │  - OpenAI (fallback)         │ │
│                              │  │  │  - Mock (testing)             │ │
│  Port: 5432 (session pool)  │  │  └──────────────────────────────┘ │
└──────────────────────────────┘  └────────────────────────────────────┘
                                                   │
                                                   │ HTTP API
                                                   ▼
                                  ┌────────────────────────────────────┐
                                  │  GROQ CLOUD API                    │
                                  │  llama-3.3-70b-versatile           │
                                  │  (Question generation + Evaluation)│
                                  └────────────────────────────────────┘
```

---

## 🔄 Service Communication Flow

### 1. User Authentication Flow
```
User Browser
  ↓ POST /api/auth/login {email, password}
Express Backend
  ↓ Query identity.users, verify bcrypt hash
Supabase PostgreSQL
  ↓ Return user record
Express Backend
  ↓ Sign JWT with user payload
User Browser
  ↓ Store JWT in localStorage
```

### 2. Live AI Interview Flow (WebSocket)
```
User Browser (MockInterviewRoom)
  ↓ WebSocket connect to /api/interview/live/:sessionId
Express Backend (wsManager)
  ↓ Authenticate JWT, upgrade to WebSocket
  ↓ POST /interview/question (resume, difficulty)
FastAPI AI Service
  ↓ Groq API: Generate contextual question
  ↓ Return {question, difficulty}
Express Backend
  ↓ WS emit: 'next_question'
User Browser
  ↓ User speaks answer (voice or text)
  ↓ WS send: 'submit_answer' {transcript, audioMetrics}
Express Backend
  ↓ POST /interview/evaluate {question, transcript, audioMetrics}
FastAPI AI Service
  ↓ Groq API: Evaluate technical + communication
  ↓ Return {technicalScore, communicationScore, feedback, ...}
Express Backend
  ↓ INSERT INTO session.assessment_turns
Supabase PostgreSQL
  ↓ Persist turn data
Express Backend
  ↓ WS emit: 'turn_result' {scores, feedback, nextQuestion}
User Browser (TestingSidebar)
  ↓ Display Q&A entry with scores in sidebar
  [Repeat for 5-10 turns or until timer expires]
Express Backend
  ↓ Generate final report
  ↓ INSERT INTO performance.performance_assessment_reports
Supabase PostgreSQL
  ↓ Persist final report
Express Backend
  ↓ WS emit: 'interview_complete' {report}
User Browser
  ↓ Display final readiness report
```

### 3. Report Retrieval Flow
```
User Browser
  ↓ GET /api/students/:id/reports
Express Backend
  ↓ SELECT * FROM performance.performance_assessment_reports
  ↓   WHERE student_id = :id ORDER BY created_at DESC
Supabase PostgreSQL
  ↓ Return report records
Express Backend
  ↓ Format and return JSON
User Browser
  ↓ Render report list
```

---

## 🗄️ Database Schema

### Key Schemas

**1. identity** - User authentication and authorization
- `users` - User accounts (email, password_hash, role, token_version)

**2. org** - Organizational structure
- `institutions` - Colleges/universities
- `colleges`, `departments`, `programs` - Hierarchy
- `students` - Student profiles (coins, track, enrollment_status)
- `batches` - Student cohorts

**3. session** - Assessment sessions
- `assessment_sessions` - Active interview sessions
- `assessment_attempts` - Student attempt records
- `proctoring_events` - Tab switches, violations

**4. performance** - Results and analytics
- `performance_assessment_reports` - Final interview reports
- `assessment_turns` - Turn-by-turn Q&A with scores
- `skill_assessments` - Historical skill data

---

## 🔐 Security Architecture

### Authentication
- **JWT Tokens** - Stateless authentication with 24h expiry
- **bcrypt** - Password hashing (cost factor 10)
- **Token Versioning** - `tokenVersion` field for instant logout-all

### Authorization
- **Role-Based Access Control (RBAC)**
  - Roles: STUDENT, FACULTY_MENTOR, PROGRAM_ADMIN, TRAINER, PLACEMENT_COORDINATOR, DEPARTMENT_ADMIN, COUNSELLOR, PLATFORM_OWNER, SUPER_ADMIN
  - Middleware: `authenticate()` + `authorize([roles])`

### Rate Limiting (v2.0)
- **Authentication endpoints**: 5 req/15min (login, password reset)
- **Registration endpoints**: 10 req/hour
- **General API**: 100 req/15min
- **Health check**: 60 req/min

### Input Validation
- **Zod schemas** - Runtime type checking for all POST endpoints
- **UUID validation** - Prevent SQL injection via malformed IDs

### Logging & Observability (v2.0)
- **Winston structured logging** - JSON format for log aggregation
- **Request ID middleware** - Unique ID per request for correlation
- **Error handler** - Sanitized errors, full stack traces in logs only

---

## 🌐 Environment Variables

### Frontend (`.env`)
```bash
VITE_API_BASE_URL=http://localhost:5000       # Backend API
VITE_AI_SERVICE_URL=http://localhost:8000     # AI service
VITE_WS_URL=ws://localhost:5000               # WebSocket
```

### Backend (`.env`)
```bash
# Server
NODE_ENV=development
PORT=5000
TRUST_PROXY=1

# CORS
CORS_ORIGIN=http://localhost:5173

# JWT
JWT_SECRET=your-jwt-secret-min-32-chars
JWT_EXPIRES_IN=24h

# Database (Supabase)
DATABASE_URL=postgresql://postgres.[PROJECT]:[PASSWORD]@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres
DB_POOL_MAX=20

# AI Service
AI_SERVICE_URL=http://localhost:8000
AI_SERVICE_TIMEOUT=30000

# Email (Resend)
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=noreply@example.com
```

### AI Service (`.env`)
```bash
# LLM Provider
LLM_PROVIDER=groq              # groq | openai | mock

# Groq
GROQ_API_KEY=gsk_...
GROQ_MODEL=llama-3.3-70b-versatile

# OpenAI (fallback)
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini

# Redis (optional caching)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_ENABLED=false
```

---

## 🚀 Deployment Architecture

### Development (Local)
```
localhost:5173  → Vite dev server (HMR, proxy to backend)
localhost:5000  → Express dev server (tsx watch)
localhost:8000  → Uvicorn dev server (--reload)
Supabase Cloud  → PostgreSQL database (session pooler)
```

### Production (Docker Compose)
```
nginx:443       → Reverse proxy + SSL termination
frontend:3000   → Nginx serving static React build
backend:5000    → Node.js Express server
ai-service:8000 → Uvicorn ASGI server
Supabase Cloud  → PostgreSQL database (transaction pooler)
```

### Sandbox Testing Mode
```
?sandbox=true query param:
- Enables TestingSidebar component
- 3-minute interview duration (vs 25-minute normal)
- Real-time Q&A transcript with scores
- Auto-concludes at timer expiration
```

---

## 📊 Performance Considerations

### Frontend
- **Code Splitting**: 11 lazy-loaded routes (Suspense boundaries)
- **Bundle Size**: 1.26 MB (308 KB gzipped)
- **Optimization**: Vite tree-shaking, dynamic imports

### Backend
- **Connection Pooling**: Max 20 connections to PostgreSQL
- **Request Timeout**: 30s for LLM evaluation requests
- **Rate Limiting**: Prevents brute-force and DDoS

### AI Service
- **Async Processing**: FastAPI async/await for concurrent requests
- **Model Selection**: Groq llama-3.3-70b (fast, cost-effective)
- **Caching**: Redis optional (not enabled by default)

---

## 🧪 Testing Infrastructure

### Sandbox Mode (`.sandbox/`)
- **Browser Automation**: Playwright script (headed mode)
- **Test User**: test.student@example.com
- **Resume**: Test resume in `.sandbox/assets/`
- **Persona**: Intermediate graduate (65-78% target scores)
- **Duration**: 3-minute limited interview
- **Verification**: TestingSidebar + Supabase queries

### Backend Tests
- **Framework**: Jest + ts-jest
- **Coverage**: 13 test files (integration tests)
- **Location**: `backend/tests/`

### Frontend Tests
- **Framework**: Not yet implemented
- **Target**: >50% coverage (v2.0 backlog)

---

## 📚 Key Documents

### Essential
- `/README.md` - Quick start guide
- `/CLAUDE.md` - Multi-agent engineering protocol
- `/docs/ARCHITECTURE.md` - This document

### Setup
- `/docs/guides/SETUP.md` - Detailed setup instructions
- `/docs/deployment/DOCKER_SETUP.md` - Docker configuration
- `/docs/deployment/DEPLOYMENT_GUIDE.md` - Production deployment

### Development
- `/docs/guides/PROJECT_BLUEPRINT.md` - Original design
- `/docs/reports/V2.0_BACKLOG.md` - Improvement backlog (53 items)
- `/docs/reports/PHASE_3_PROGRESS.md` - Current sprint status

### Sandbox Testing
- `/.sandbox/SANDBOX_INTERVIEW_TEST.md` - Test plan
- `/.sandbox/SANDBOX_EXECUTION_SUMMARY.md` - Execution guide
- `/.sandbox/sandbox_interview_automation.py` - Automation script

---

## 🔄 Development Workflow

### Local Development
```bash
# Terminal 1: Backend
cd backend
npm install
cp .env.example .env  # Configure DATABASE_URL, JWT_SECRET, etc.
npm run dev

# Terminal 2: Frontend
cd frontend
npm install
cp .env.example .env  # Configure VITE_API_BASE_URL
npm run dev

# Terminal 3: AI Service
cd ai-service
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env  # Configure LLM_PROVIDER=groq, GROQ_API_KEY
python app/main.py
```

### Running Tests
```bash
# Backend tests
cd backend
npm test

# AI service tests
cd ai-service
pytest

# Frontend (not yet implemented)
cd frontend
npm test
```

### Database Migrations
```bash
cd backend
npm run migrate
```

### Creating Test Users
```bash
cd backend
npm run create-test-user -- test.student@example.com "Test Student" STUDENT TestStudent123!
```

---

## 🐛 Known Issues

### Database Connection Reset (2026-12-15)
- **Issue**: `create-test-user.ts` fails with `ECONNRESET`
- **Cause**: Missing SSL config for Supabase session pooler
- **Workaround**: Manual user creation via Supabase Dashboard
- **Fix**: Add `ssl: { rejectUnauthorized: false }` to pg Client config

### Lint Warnings
- **Count**: 258 ESLint warnings in frontend
- **Priority**: Low (v2.0 backlog item FE-012)

### Test Framework Mismatch
- **Issue**: 5 backend test files import vitest instead of jest
- **Impact**: Tests fail with "Cannot find module 'vitest'"
- **Fix**: Replace vitest imports with jest (v2.0 backlog TEST-001)

---

## 📈 Future Enhancements (v2.0 Backlog)

### Critical Priority (6 remaining)
- Transaction rollback in CSV import
- Resume parsing timeout handling
- Silent catch blocks logging
- Production console.log removal
- Portal routes backend implementation
- WebSocket reconnection with exponential backoff

### High Priority (18 remaining)
- Database indexes for performance (10 indexes)
- Structured logging completion (120+ console statements)
- Frontend UX improvements (skeletons, empty states, ARIA)
- Input validation schemas for all POST routes

See `/docs/reports/V2.0_BACKLOG.md` for complete list (53 items, ~145 hours estimated).

---

**Last Updated:** 2026-12-15  
**Maintainer:** Development Team  
**Status:** Active Development (v2.0 Stabilization Sprint)
