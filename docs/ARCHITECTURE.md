# AI-Powered Personal Skill Genome and Career Intelligence System
## System Architecture & Phased Development Plan

### 1. High-Level Architecture

The platform follows a modular, decoupled three-tier architecture designed for academic rigor, explainable AI transparency, and production-grade maintainability:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    FRONTEND (React + Vite + Tailwind)                   │
│  - Role-based routes (Student, Placement Officer, Admin)                │
│  - Dark Navy SaaS UI (Recharts visualizations, Lucide icons)            │
│  - Axios/Fetch API client with JWT bearer auth & refresh handling       │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS / REST (JSON + Multipart)
┌───────────────────────────────────▼─────────────────────────────────────┐
│                    BACKEND API (FastAPI + Pydantic)                     │
│  ┌─────────────────┐  ┌──────────────────┐  ┌────────────────────────┐  │
│  │ Auth & RBAC     │  │ Core Domain APIs │  │ External Integrations  │  │
│  │ - JWT (HS256)   │  │ - Profiles       │  │ - GitHub REST API      │  │
│  │ - bcrypt hashes │  │ - Assessments    │  │ - Job Dataset / API    │  │
│  │ - Role guards   │  │ - Roadmaps/Jobs  │  │ - Optional LLM Client  │  │
│  └────────┬────────┘  └────────┬─────────┘  └───────────┬────────────┘  │
│           │                    │                        │               │
│  ┌────────▼────────────────────▼────────────────────────▼────────────┐  │
│  │                   AI / ML & NLP ENGINE LAYER                      │  │
│  │  - Resume Extractor (PyMuPDF / python-docx + spaCy/NLTK)          │  │
│  │  - Hidden Skill Discovery Engine (Evidence + Rule + ML Scoring)   │  │
│  │  - TF-IDF & Sentence Embedding Matcher (Scikit-learn / SBERT)     │  │
│  │  - Skill Genome Aggregator & Weighted Placement Readiness Model   │  │
│  │  - Explainable AI Attribution Generator                           │  │
│  └─────────────────────────────────┬─────────────────────────────────┘  │
└────────────────────────────────────┼────────────────────────────────────┘
                                     │ SQLAlchemy ORM (PyMySQL)
┌────────────────────────────────────▼────────────────────────────────────┐
│                         DATABASE (MySQL 8.0+)                           │
│  28 normalized InnoDB tables (users, student_profiles, skills,          │
│  student_skills, skill_evidence, resumes, github_*, assessments,        │
│  job_roles, career_recommendations, learning_roadmaps, etc.)            │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2. Project Directory Structure

```
.
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI application entrypoint
│   │   ├── core/
│   │   │   ├── config.py            # Environment settings (Pydantic Settings)
│   │   │   ├── security.py          # Password hashing (bcrypt) & JWT tokens
│   │   │   └── deps.py              # FastAPI dependencies (current_user, RBAC)
│   │   ├── db/
│   │   │   ├── session.py           # SQLAlchemy engine & SessionLocal
│   │   │   └── base.py              # Base class & model imports
│   │   ├── models/                  # SQLAlchemy ORM models (MySQL tables)
│   │   ├── schemas/                 # Pydantic request/response schemas
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── router.py        # API v1 router aggregator
│   │   │       ├── auth.py          # Register, login, token verify, /me
│   │   │       ├── students.py      # Student profile & dashboard summary
│   │   │       ├── admin.py         # Admin RBAC endpoints (foundation)
│   │   │       └── placement.py     # Placement officer RBAC endpoints
│   │   ├── ai/                      # Modular AI/ML engines (Phases 2-4)
│   │   ├── services/                # Business logic & external integrations
│   │   └── utils/                   # Validators & helpers
│   ├── tests/                       # Pytest API & unit tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/                     # API client & endpoint wrappers
│   │   ├── components/              # Reusable UI components & layouts
│   │   ├── context/                 # AuthContext (JWT session + role state)
│   │   ├── pages/                   # Landing, Login, Register, Dashboards
│   │   ├── App.jsx                  # Router & protected role routes
│   │   └── index.css                # Tailwind v4 / custom dark-navy theme
│   ├── package.json
│   └── vite.config.js
├── database/
│   ├── schema.sql                   # Full 28-table normalized MySQL 8 DDL
│   └── seed.sql                     # Initial skills, roles, & demo data
├── docs/
│   └── ARCHITECTURE.md
├── .env.example
└── README.md
```

### 3. Security & Privacy Architecture

- **Authentication**: Stateless JWT (`HS256`) signed with `SECRET_KEY`, short-lived access tokens, and `bcrypt` password hashing.
- **Authorization (RBAC)**: Endpoint-level dependency guards (`require_roles("student")`, `require_roles("admin")`, `require_roles("placement_officer")`). Students can strictly access/mutate only their own `student_profile` and child records.
- **Secret Management**: All credentials (MySQL URI, JWT secret, GitHub OAuth/API tokens, LLM API keys) are loaded from `.env` and never committed to source control.
- **Data Integrity & Explainability**: Every AI-derived metric (ATS-style score, hidden skill confidence, career match %, placement readiness) stores its evidence source, timestamp, and calculation breakdown. Unverified inferred skills are explicitly flagged as `inferred` until validated via assessment or verified project evidence.

### 4. Phased Implementation Plan

- **Phase 1 (Current Foundation)**: Architecture, 28-table MySQL schema, FastAPI + SQLAlchemy setup, JWT Auth & RBAC (`student`, `admin`, `placement_officer`), Student Profile foundation, React + Vite + Tailwind dark-navy UI, Landing page, Login, Register, Student Dashboard shell, and role-aware placeholders.
- **Phase 2**: Resume upload (PDF/DOCX) & NLP extraction + ATS-style scoring, GitHub REST API repository/activity analyzer, Hidden Skill Discovery Engine, and Skill Validation Assessment module.
- **Phase 3**: Interactive Personal Skill Genome visualizations, Skill Gap Analyzer, Industry Demand Analyzer, and Explainable Career & Job Recommendation engine.
- **Phase 4**: Personalized Learning Roadmap generator, Skill Growth & Performance Tracker, AI Interview Preparation module, and Resume Improvement Assistant.
- **Phase 5**: Full Admin Dashboard, Placement Officer Dashboard & batch clustering/comparison, Company-Specific Preparation, Job Alerts, and downloadable Placement Reports.
- **Phase 6**: End-to-end AI/ML validation, security hardening, full test suite, and deployment documentation.
