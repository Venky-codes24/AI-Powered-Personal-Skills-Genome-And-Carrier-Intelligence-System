# AI-Powered Personal Skill Genome and Career Intelligence System

An intelligent, explainable full-stack platform designed to analyze students' technical skills, GitHub repositories, resumes, academic records, and assessments to map a dynamic **Personal Skill Genome**, identify skill gaps, track longitudinal growth, generate personalized learning roadmaps, and run AI-graded mock interviews.

---

## Architecture (3-Tier Microservice Design)

1. **`frontend/`** — **React 19 + Vite + Tailwind CSS v4 + Recharts** (port `5173`)
   - Preserves the complete dark obsidian-glass UI across Student, Placement Officer, and Admin workspaces.
   - Proxies `/api` and `/health` requests to the primary backend on port `8000`.
2. **`backend-node/`** — **Node.js + Express.js + Sequelize** (port `8000`, primary application backend)
   - JWT authentication (`HS256`), `bcryptjs` hashing, single-use password reset, RBAC guards, `express-rate-limit`, `multer` PDF/DOCX upload validation, GitHub REST integration, and MySQL 8.0+ / SQLite database persistence.
   - Calls the Python AI/ML microservice over HTTP (`X-AI-Engine-Key`).
3. **`ai-engine/`** — **Python + FastAPI + Scikit-learn + Pandas + NumPy** (port `8001`, dedicated AI/ML microservice)
   - NLP resume parsing (`pypdf`, `python-docx`), soft/technical skill taxonomy, persisted `joblib` TF-IDF role matcher (`models/role_matcher.joblib`), Hidden Skill Discovery engine, dynamic assessment generator/evaluator, Skill Genome scorer, Skill Gap & Industry Demand analyzer, Learning Roadmap builder, and AI Interview answer grader.

*(Note: The original monolithic FastAPI backend remains in `backend/` for backward-compatibility and reference.)*

---

## Project Structure

```text
.
├── .github/workflows/ci.yml   # GitHub Actions CI (ai-engine + backend-node + frontend)
├── .editorconfig              # Shared editor indentation & line-ending rules
├── .env.example               # Unified environment template
├── .gitattributes             # Cross-platform LF/CRLF & binary rules
├── .gitignore
├── ai-engine/                 # Python FastAPI AI/ML Microservice (:8001)
│   ├── app/
│   │   ├── core/config.py     # AI engine configuration
│   │   ├── preprocessing/     # NLP text cleaner & technical/soft skill taxonomy
│   │   ├── routers/           # Protected /ai/* FastAPI endpoints
│   │   ├── services/          # Resume NLP, Hidden Skills, Assessments, Genome, Careers, Roadmap, Interview
│   │   └── training/          # TF-IDF + LogisticRegression training & evaluation script
│   ├── models/                # Persisted role_matcher.joblib & evaluation metadata
│   ├── tests/                 # Pytest AI engine test suite
│   ├── .env.example
│   └── requirements.txt
├── backend-node/              # Node.js + Express Primary Backend (:8000)
│   ├── src/
│   │   ├── config/            # Environment & Sequelize MySQL/SQLite config
│   │   ├── controllers/       # Auth, Students, Resumes, GitHub, Skills, Assessments, Genome, Careers, Roadmap, Interview, Admin, Placement
│   │   ├── middleware/        # JWT auth, RBAC, rateLimit, Multer upload, error handler
│   │   ├── models/            # Sequelize ORM models for all 29 relational tables
│   │   ├── routes/            # Express API v1 routers
│   │   └── services/          # Security, Mailer, GitHub REST client, AI Engine client, Skill Sync
│   ├── tests/                 # Node.js unit & full-stack E2E tests
│   ├── .env.example
│   └── package.json
├── database/
│   ├── schema.sql             # Normalized MySQL 8.0+ DDL
│   ├── seed.sql               # Initial skills & career role catalog
│   └── migrations/            # Incremental SQL migration scripts
├── docs/
│   ├── ARCHITECTURE.md
│   └── MIGRATION_PLAN.md
└── frontend/                  # React 19 + Vite + Tailwind CSS v4 + Recharts (:5173)
```

---

## Local Setup & Running All Services

### 1. Database Setup (MySQL 8.0+ or Local SQLite Fallback)

For MySQL 8.0+:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

For quick local development without MySQL installed, `DB_DIALECT=sqlite` in `backend-node/.env.example` works out of the box against `backend/skill_genome_dev.db`.

### 2. Start Python AI/ML Microservice (`ai-engine/` on port `8001`)

```powershell
cd ai-engine
Copy-Item .env.example .env
# Uses the existing Python 3.11 venv (or create one and pip install -r requirements.txt)
..\backend\.venv\Scripts\python.exe -m app.training.train_role_matcher
..\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001
```

### 3. Start Node.js + Express Backend (`backend-node/` on port `8000`)

```powershell
cd backend-node
Copy-Item .env.example .env
npm install
npm run dev
```

### 4. Start Frontend (`frontend/` on port `5173`)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Environment Variables

- **`backend-node/.env`**: `PORT`, `DB_DIALECT` (`mysql` or `sqlite`), `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD` or `SQLITE_STORAGE`, `SECRET_KEY`, `AI_ENGINE_URL` (`http://127.0.0.1:8001`), `AI_ENGINE_SECRET`, `FRONTEND_URL`, `BACKEND_CORS_ORIGINS`, `UPLOAD_DIR`, `MAX_RESUME_SIZE_MB`, and optional `SMTP_*` settings.
- **`ai-engine/.env`**: `AI_PORT` (`8001`), `AI_ENGINE_SECRET` (must match `backend-node/.env`), `MODEL_ARTIFACT_DIR`.

---

## Automated Tests & Production Build

```powershell
# Python AI Engine tests
cd ai-engine
..\backend\.venv\Scripts\python.exe -m pytest -v

# Node.js API & Full-Stack E2E tests (automatically spawns ai-engine on test port)
cd backend-node
npm test

# Frontend production build
cd frontend
npm run build
```
