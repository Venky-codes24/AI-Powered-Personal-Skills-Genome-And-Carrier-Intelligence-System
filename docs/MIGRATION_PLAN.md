# Migration Plan: Node.js + Express Backend & Python FastAPI AI Microservice

## Objective
Transition **SkillGenome AI** from a single FastAPI monolith (`backend/`) to the three-tier architecture:
1. **`frontend/`** (React 19 + Vite + Tailwind CSS + Recharts) — **100% UI preserved**; continues calling `/api/v1/*`.
2. **`backend-node/`** (Node.js + Express.js on port `8000`) — Primary REST API, JWT Auth, RBAC, Rate Limiting, Multer upload validation, MySQL (with SQLite local dev fallback via Sequelize), and orchestrator calling `ai-engine/`.
3. **`ai-engine/`** (Python + FastAPI on port `8001`) — Dedicated AI/ML & NLP microservice (`scikit-learn`, `pandas`, `numpy`, `nltk`, `pypdf`, `python-docx`).

## Non-Breaking Transition Strategy
- Existing `backend/` remains intact during migration until `backend-node/` + `ai-engine/` pass parity tests across all `/api/v1/*` routes.
- Both `backend-node/` and `backend/` share the exact same MySQL 8.0+ schema (`database/schema.sql` + `database/migrations/`) and SQLite dev fallback (`skill_genome_dev.db`).
- Password hashes (`$2b$` bcrypt) and JWT (`HS256`) secrets remain 100% interoperable.

## Service Ports & Routing
- Frontend Dev Server: `http://localhost:5173` (proxies `/api` and `/health` → `http://127.0.0.1:8000`)
- Primary Backend (Node.js / Express): `http://127.0.0.1:8000`
- AI/ML Microservice (Python / FastAPI): `http://127.0.0.1:8001` (authenticated with `X-AI-Engine-Key`)

## API Contract Mapping
| Domain | Express Route Prefix | AI Engine Endpoint (`:8001`) |
| --- | --- | --- |
| Auth & Password Reset | `/api/v1/auth/*` | — |
| Student Profile & Dashboard | `/api/v1/students/*` | — |
| Resume Analyzer | `/api/v1/resumes/*` | `POST /ai/resume/analyze` |
| GitHub Analyzer | `/api/v1/github/*` | `POST /ai/github/extract-signals` |
| Hidden Skill Discovery | `/api/v1/skills/*` | `POST /ai/skills/discover` |
| Skill Assessments | `/api/v1/assessments/*` | `POST /ai/assessments/generate`, `POST /ai/assessments/evaluate` |
| Personal Skill Genome | `/api/v1/genome/*` | `POST /ai/genome/build` |
| Skill Gaps & Careers | `/api/v1/careers/*`, `/api/v1/industry/*` | `POST /ai/careers/skill-gaps`, `POST /ai/careers/recommend`, `POST /ai/careers/industry-demand` |
| Learning Roadmap | `/api/v1/roadmap/*` | `POST /ai/roadmap/generate` |
| AI Interview Prep | `/api/v1/interview/*` | `POST /ai/interview/questions`, `POST /ai/interview/evaluate` |
| Placement & Admin | `/api/v1/placement/*`, `/api/v1/admin/*` | — |
