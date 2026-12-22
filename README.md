# AI-Powered Personal Skill Genome and Career Intelligence System

An intelligent, explainable full-stack platform designed to analyze students' technical skills, GitHub repositories, resumes, academic records, and assessments to map a dynamic **Personal Skill Genome**, identify skill gaps, generate personalized learning roadmaps, and run AI-graded mock interviews.

---

## Project Structure

```text
.
├── .github/
│   └── workflows/ci.yml      # GitHub Actions CI (Backend pytest + Frontend Vite build)
├── .editorconfig             # Shared editor indentation & line-ending rules
├── .env.example              # Unified environment variable template
├── .gitattributes            # Cross-platform LF / CRLF & binary rules
├── .gitignore                # Secrets, DBs, virtualenvs, node_modules & build exclusions
├── backend/                  # FastAPI + SQLAlchemy + Pydantic REST API
│   ├── app/
│   │   ├── ai/               # Skill Taxonomy, Resume NLP, Hidden Skills, Genome, Career, Roadmap & Interview Engines
│   │   ├── api/v1/           # Auth (+ password reset), Students, Resumes, GitHub, Skills, Assessments, Genome, Careers, Roadmap, Interview, Admin, Placement
│   │   ├── core/             # Config, JWT/bcrypt/token security, RBAC dependencies
│   │   ├── db/               # SQLAlchemy session & database seed script
│   │   ├── models/           # Relational ORM models (User, Student, Skill, Career, Intelligence)
│   │   ├── schemas/          # Pydantic schemas (auth, student, analysis, genome, accelerator)
│   │   └── services/         # GitHub REST analyzer & Industry Demand benchmarks
│   ├── tests/                # Pytest suites (auth, password reset, analyzers, genome/careers, roadmap/interview)
│   ├── .env.example          # Backend environment template
│   ├── pyproject.toml        # Pytest & Ruff configuration
│   └── requirements.txt
├── frontend/                 # React 19 + Vite + Tailwind CSS v4 + Recharts
│   ├── src/
│   │   ├── api/              # Axios client & domain API modules (auth, student, analysis, genome, accelerator)
│   │   ├── components/       # AuthLayout, BrandLogo, DashboardLayout, ProtectedRoute
│   │   ├── context/          # JWT AuthContext
│   │   └── pages/            # Public, Auth/Reset, Student, Placement Officer & Admin workspaces
│   ├── .env.example          # Frontend Vite environment template
│   ├── .prettierignore
│   ├── .prettierrc           # Prettier formatting rules
│   ├── package.json
│   └── vite.config.js
├── database/
│   ├── schema.sql            # Normalized MySQL 8.0+ DDL
│   └── seed.sql              # Initial skills & career role catalog
└── docs/
    └── ARCHITECTURE.md       # System architecture & phased plan
```

---

## Local Setup & Execution

### 1. Database Setup (MySQL 8.0+ or SQLite Dev Fallback)

To use MySQL 8.0+:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

*(For quick local development without MySQL installed, `DATABASE_URL=sqlite:///./skill_genome_dev.db` works out of the box.)*

### 2. Backend Setup (FastAPI)

1. Copy `backend/.env.example` to `backend/.env` and configure `DATABASE_URL`, `SECRET_KEY`, and optional SMTP settings:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
2. Create/activate the virtual environment and install dependencies:
   ```powershell
   cd backend
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
3. Seed demo accounts (`student@skillgenome.edu`, `placement@skillgenome.edu`, `admin@skillgenome.edu`):
   ```powershell
   python -m app.db.seed
   ```
4. Run the FastAPI server:
   ```powershell
   uvicorn app.main:app --reload --port 8000
   ```
   API documentation is available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Running Automated Tests & Production Build

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

```powershell
cd frontend
npm run build
```

---

## Implemented Modules

- **Phase 1 — Foundation & Auth**: Normalized relational schema, FastAPI + SQLAlchemy setup, JWT authentication, single-use forgot/reset password flow, RBAC (`student`, `admin`, `placement_officer`), Student Profile & Portfolio management, and role-specific dashboards.
- **Phase 2 — Multi-Source Signal Analyzers**: Resume PDF/DOCX upload & NLP extraction + estimated ATS-style scoring, GitHub REST API repository/complexity analyzer, Hidden Skill Discovery Engine, and Skill Validation Assessments.
- **Phase 3 — Skill Genome & Career Intelligence**: Interactive 10-domain Personal Skill Genome Explorer (`/student/genome`), Skill Gap & Industry Demand Analyzer (`/student/skill-gaps`), and Explainable Career Recommendations (`/student/careers`).
- **Phase 4 — Career Accelerator**: Personalized weekly Learning Roadmap with milestone tracking (`/student/roadmap`) and AI Technical Interview Preparation with TF-IDF + concept evaluation (`/student/interview`).
