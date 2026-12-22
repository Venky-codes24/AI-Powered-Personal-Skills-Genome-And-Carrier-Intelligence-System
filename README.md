# AI-Powered Personal Skill Genome and Career Intelligence System

An intelligent, explainable full-stack platform designed to analyze students' technical skills, GitHub repositories, resumes, academic records, and assessments to map a dynamic **Personal Skill Genome**, identify skill gaps, and generate personalized career roadmaps.

---

## Project Structure

```
.
├── backend/                  # FastAPI + SQLAlchemy + Pydantic REST API
│   ├── app/
│   │   ├── api/v1/           # Auth, Student, Placement Officer, Admin routes
│   │   ├── core/             # Config, JWT security, RBAC dependencies
│   │   ├── db/               # SQLAlchemy session & database seed script
│   │   ├── models/           # Relational ORM models
│   │   └── schemas/          # Pydantic request/response schemas
│   ├── tests/                # Pytest API & RBAC test suite
│   └── requirements.txt
├── frontend/                 # React 19 + Vite + Tailwind CSS + Recharts
│   └── src/
│       ├── api/              # Axios client & endpoint modules
│       ├── components/       # ProtectedRoute & DashboardLayout
│       ├── context/          # JWT AuthContext
│       └── pages/            # Landing, Login, Register, Dashboards, Profile
├── database/
│   ├── schema.sql            # Complete 28-table normalized MySQL 8.0+ DDL
│   └── seed.sql              # Initial skills & career role catalog
├── docs/
│   └── ARCHITECTURE.md       # System architecture & phased plan
└── .env.example              # Environment variable template
```

---

## Phase 1 Setup & Execution

### 1. Database Setup (MySQL 8.0+)

Create the database and all 28 normalized tables:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

### 2. Backend Setup (FastAPI)

1. Copy `.env.example` to `backend/.env` and configure your `DATABASE_URL` and `SECRET_KEY`:
   ```env
   DATABASE_URL=mysql+pymysql://root:your_password@localhost:3306/skill_genome_db
   SECRET_KEY=replace-with-a-strong-random-key
   ```
2. Activate the virtual environment and install dependencies (already created if using the local `.venv`):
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
   API documentation will be available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Running Automated Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

```powershell
cd frontend
npm run build
```

---

## Phased Development Status

- **Phase 1 (Completed):** System architecture, 28-table MySQL schema, FastAPI + SQLAlchemy setup, JWT authentication, RBAC (`student`, `admin`, `placement_officer`), Student Profile & Portfolio management, Landing, Login, Register, and Student/Admin/Placement dashboards.
- **Phase 2 (Completed):** Resume PDF/DOCX upload & NLP extraction + estimated ATS-style scoring, GitHub REST API analyzer, Hidden Skill Discovery Engine, and Skill Validation Assessments.
- **Phase 3 (Completed):** Interactive Personal Skill Genome Explorer (`/student/genome`), Skill Gap & Industry Demand Analyzer (`/student/skill-gaps`), and Explainable Career Recommendations (`/student/careers`).
- **Phase 4 (Next):** Personalized Learning Roadmap, Skill Growth Tracker, AI Interview Prep, and Resume Improvement Assistant.
- **Phase 5 & 6:** Full Admin & Placement Officer analytics, Company-Specific Prep, Job Alerts, and full QA/Security testing.
