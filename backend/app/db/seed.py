"""Initializes default skills, job roles, requirements, learning resources, companies, assessments, and demo users."""
from datetime import date, timedelta
from decimal import Decimal
from sqlalchemy.orm import Session

from app.ai.skill_taxonomy import SKILL_CATALOG
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.assessment import Assessment, Question
from app.models.career import JobRequirement, JobRole, Notification, ProgressTracking
from app.models.intelligence import CompanyRequirement, LearningResource
from app.models.skill import Skill, SkillEvidence, StudentSkill, ValidationStatus
from app.models.student import Project, StudentProfile
from app.models.user import User, UserRole

DEFAULT_ROLES = [
    ("AI/ML Engineer", "ai-ml-engineer", "Artificial Intelligence", "Designs, trains, evaluates, and deploys machine learning and NLP models.", "93.50", "6 - 14 LPA"),
    ("Python Developer", "python-developer", "Backend Engineering", "Builds scalable backend services, REST APIs, and automation pipelines in Python.", "90.00", "5 - 11 LPA"),
    ("Data Analyst", "data-analyst", "Data Science", "Extracts, cleans, analyzes, and visualizes business datasets with SQL and Python.", "88.50", "4.5 - 9 LPA"),
    ("Data Scientist", "data-scientist", "Data Science", "Applies statistical modeling, machine learning, and experimentation to complex datasets.", "89.00", "6 - 13 LPA"),
    ("Full Stack Developer", "full-stack-developer", "Web Development", "Builds complete web applications across React frontends, backend APIs, and databases.", "92.00", "5.5 - 12 LPA"),
    ("Backend Developer", "backend-developer", "Backend Engineering", "Architects APIs, relational/NoSQL databases, caching, and containerized services.", "90.50", "5.5 - 12 LPA"),
    ("Frontend Developer", "frontend-developer", "Web Development", "Crafts responsive, accessible React/TypeScript web interfaces.", "87.00", "4.5 - 10 LPA"),
    ("Software Developer", "software-developer", "Software Engineering", "Develops reliable software systems grounded in DSA, testing, and version control.", "91.00", "5 - 12 LPA"),
    ("SQL Developer", "sql-developer", "Databases", "Designs normalized relational schemas, complex SQL queries, and ETL pipelines.", "84.00", "4 - 8.5 LPA"),
]

ROLE_REQUIREMENTS_MAP = {
    "ai-ml-engineer": [
        ("python", "mandatory", "advanced", 1.5),
        ("machine-learning", "mandatory", "intermediate", 1.5),
        ("pandas", "mandatory", "intermediate", 1.2),
        ("numpy", "mandatory", "intermediate", 1.1),
        ("deep-learning", "preferred", "intermediate", 1.2),
        ("nlp", "preferred", "intermediate", 1.1),
        ("model-evaluation", "mandatory", "intermediate", 1.2),
        ("git", "mandatory", "beginner", 1.0),
    ],
    "python-developer": [
        ("python", "mandatory", "advanced", 1.5),
        ("sql", "mandatory", "intermediate", 1.3),
        ("fastapi", "mandatory", "intermediate", 1.3),
        ("rest-apis", "mandatory", "intermediate", 1.2),
        ("git", "mandatory", "beginner", 1.0),
        ("dsa", "mandatory", "intermediate", 1.2),
        ("software-testing", "preferred", "beginner", 1.0),
    ],
    "data-analyst": [
        ("sql", "mandatory", "advanced", 1.5),
        ("python", "mandatory", "intermediate", 1.3),
        ("pandas", "mandatory", "intermediate", 1.3),
        ("data-analysis", "mandatory", "intermediate", 1.4),
        ("data-preprocessing", "preferred", "intermediate", 1.1),
    ],
    "data-scientist": [
        ("python", "mandatory", "advanced", 1.4),
        ("sql", "mandatory", "intermediate", 1.2),
        ("machine-learning", "mandatory", "advanced", 1.5),
        ("pandas", "mandatory", "intermediate", 1.2),
        ("numpy", "mandatory", "intermediate", 1.1),
        ("data-analysis", "mandatory", "intermediate", 1.2),
        ("model-evaluation", "mandatory", "intermediate", 1.2),
    ],
    "full-stack-developer": [
        ("javascript", "mandatory", "advanced", 1.4),
        ("react", "mandatory", "intermediate", 1.4),
        ("html-css", "mandatory", "intermediate", 1.1),
        ("sql", "mandatory", "intermediate", 1.2),
        ("rest-apis", "mandatory", "intermediate", 1.3),
        ("nodejs", "preferred", "intermediate", 1.1),
        ("git", "mandatory", "beginner", 1.0),
    ],
    "backend-developer": [
        ("python", "mandatory", "intermediate", 1.3),
        ("sql", "mandatory", "advanced", 1.4),
        ("fastapi", "preferred", "intermediate", 1.2),
        ("rest-apis", "mandatory", "advanced", 1.4),
        ("docker", "preferred", "beginner", 1.0),
        ("git", "mandatory", "beginner", 1.0),
        ("software-testing", "preferred", "intermediate", 1.1),
    ],
    "frontend-developer": [
        ("javascript", "mandatory", "advanced", 1.5),
        ("react", "mandatory", "advanced", 1.5),
        ("html-css", "mandatory", "intermediate", 1.3),
        ("typescript", "preferred", "intermediate", 1.2),
        ("rest-apis", "mandatory", "beginner", 1.0),
        ("git", "mandatory", "beginner", 1.0),
    ],
    "software-developer": [
        ("python", "mandatory", "intermediate", 1.3),
        ("dsa", "mandatory", "advanced", 1.6),
        ("sql", "mandatory", "intermediate", 1.2),
        ("git", "mandatory", "intermediate", 1.1),
        ("rest-apis", "preferred", "intermediate", 1.1),
        ("software-testing", "preferred", "intermediate", 1.1),
    ],
    "sql-developer": [
        ("sql", "mandatory", "advanced", 1.7),
        ("python", "preferred", "beginner", 1.0),
        ("data-analysis", "mandatory", "intermediate", 1.3),
        ("data-preprocessing", "preferred", "intermediate", 1.2),
        ("git", "preferred", "beginner", 0.9),
    ],
}

DEFAULT_RESOURCES = [
    ("python", "Official Python Tutorial & Standard Library Guide", "documentation", "Python.org", "https://docs.python.org/3/tutorial/", "beginner", 12, True),
    ("python", "Build a CLI & FastAPI Microservice in Python", "project", "SkillGenome Practice Lab", "https://fastapi.tiangolo.com/tutorial/", "intermediate", 10, True),
    ("sql", "SQLBolt Interactive Relational Queries", "practice", "SQLBolt", "https://sqlbolt.com/", "beginner", 8, True),
    ("sql", "PostgreSQL / MySQL Query Optimization & Indexing", "course", "Mode Analytics SQL", "https://mode.com/sql-tutorial/", "intermediate", 10, True),
    ("machine-learning", "Scikit-learn Supervised & Unsupervised Learning Guide", "documentation", "Scikit-learn", "https://scikit-learn.org/stable/user_guide.html", "intermediate", 16, True),
    ("machine-learning", "Machine Learning Specialization Concepts", "course", "DeepLearning.AI / Coursera", "https://www.coursera.org/", "intermediate", 24, False),
    ("pandas", "10 Minutes to Pandas & DataFrame Wrangling", "documentation", "Pandas", "https://pandas.pydata.org/docs/user_guide/10min.html", "beginner", 6, True),
    ("numpy", "NumPy Quickstart & Vectorized Operations", "documentation", "NumPy", "https://numpy.org/doc/stable/user/quickstart.html", "beginner", 6, True),
    ("deep-learning", "PyTorch 60-Minute Blitz & Neural Networks", "course", "PyTorch", "https://pytorch.org/tutorials/beginner/deep_learning_60min_blitz.html", "intermediate", 14, True),
    ("nlp", "NLTK & Hugging Face NLP Course", "course", "Hugging Face", "https://huggingface.co/learn/nlp-course", "intermediate", 18, True),
    ("fastapi", "FastAPI Official Tutorial & Dependency Injection", "documentation", "Tiangolo", "https://fastapi.tiangolo.com/", "intermediate", 8, True),
    ("react", "React Official Learn Documentation & Hooks", "documentation", "React.dev", "https://react.dev/learn", "beginner", 14, True),
    ("javascript", "JavaScript.info Modern JS Foundations", "course", "JavaScript.info", "https://javascript.info/", "beginner", 16, True),
    ("dsa", "NeetCode / Blind 75 Structured Problem Practice", "practice", "LeetCode / NeetCode", "https://neetcode.io/", "intermediate", 30, True),
    ("git", "Pro Git Book & Branching Workflows", "documentation", "Git SCM", "https://git-scm.com/book/en/v2", "beginner", 5, True),
    ("docker", "Docker Getting Started & Multi-Container Compose", "documentation", "Docker Docs", "https://docs.docker.com/get-started/", "beginner", 8, True),
    ("rest-apis", "RESTful API Design Best Practices & OpenAPI", "documentation", "Swagger / OpenAPI", "https://swagger.io/specification/", "intermediate", 6, True),
    ("data-analysis", "Exploratory Data Analysis Capstone Project", "project", "Kaggle Learn", "https://www.kaggle.com/learn", "beginner", 12, True),
    ("data-preprocessing", "Feature Engineering & Cleaning Pipelines", "course", "Kaggle Learn", "https://www.kaggle.com/learn/feature-engineering", "intermediate", 8, True),
    ("model-evaluation", "Cross-Validation, ROC-AUC, and Precision-Recall Guide", "documentation", "Scikit-learn", "https://scikit-learn.org/stable/modules/model_evaluation.html", "intermediate", 6, True),
    ("software-testing", "Pytest Fixtures, Parametrize & API Integration Tests", "documentation", "Pytest", "https://docs.pytest.org/en/stable/", "intermediate", 6, True),
    ("html-css", "MDN Responsive Web Design & Tailwind Utility Layout", "documentation", "MDN Web Docs", "https://developer.mozilla.org/", "beginner", 10, True),
]

DEFAULT_COMPANIES = [
    {
        "company_name": "Google",
        "role_slug": "software-developer",
        "role_title": "Software Engineer (University Grad)",
        "industry": "Big Tech / Cloud & AI",
        "location": "Bengaluru / Hyderabad",
        "min_cgpa": Decimal("7.50"),
        "required_skills": ["Python", "Data Structures & Algorithms", "Git", "Software Testing"],
        "preferred_skills": ["Docker", "Cloud Platforms", "REST APIs"],
        "eligibility_notes": "Strong algorithmic problem-solving, clean code, and system fundamentals (sample dataset criteria).",
        "sample_questions": [
            "Design an LRU Cache with O(1) get and put operations.",
            "How would you detect cycles in a directed dependency graph?",
            "Explain time vs space trade-offs when indexing large text corpora.",
        ],
    },
    {
        "company_name": "Microsoft",
        "role_slug": "ai-ml-engineer",
        "role_title": "Applied AI / ML Engineer",
        "industry": "Enterprise Software & Cloud",
        "location": "Hyderabad / Noida",
        "min_cgpa": Decimal("7.50"),
        "required_skills": ["Python", "Machine Learning", "Data Structures & Algorithms", "SQL"],
        "preferred_skills": ["Deep Learning", "Natural Language Processing", "Cloud Platforms"],
        "eligibility_notes": "Demonstrated ML project ownership and strong CS fundamentals (sample dataset criteria).",
        "sample_questions": [
            "How do you prevent data leakage during cross-validation with feature scaling?",
            "Compare TF-IDF representations with dense sentence embeddings for semantic search.",
            "How would you handle severe class imbalance in fraud classification?",
        ],
    },
    {
        "company_name": "Amazon",
        "role_slug": "backend-developer",
        "role_title": "SDE-1 (Backend & Distributed Services)",
        "industry": "E-Commerce & Cloud",
        "location": "Bengaluru / Chennai",
        "min_cgpa": Decimal("7.00"),
        "required_skills": ["Python", "Data Structures & Algorithms", "SQL", "REST APIs", "Git"],
        "preferred_skills": ["Docker", "Cloud Platforms", "Software Testing"],
        "eligibility_notes": "Emphasis on Leadership Principles, scalable API design, and DSA (sample dataset criteria).",
        "sample_questions": [
            "Design a rate limiter for a public REST API gateway.",
            "Describe a project where you diagnosed and fixed a production or testing bottleneck.",
            "How do database indexes affect write throughput vs read latency?",
        ],
    },
    {
        "company_name": "Razorpay",
        "role_slug": "full-stack-developer",
        "role_title": "Full Stack Engineer (FinTech)",
        "industry": "FinTech",
        "location": "Bengaluru",
        "min_cgpa": Decimal("6.50"),
        "required_skills": ["JavaScript", "React", "SQL", "REST APIs", "Git"],
        "preferred_skills": ["Node.js", "TypeScript", "Docker"],
        "eligibility_notes": "Focus on reliable web UIs, transactional API safety, and clean state management (sample dataset criteria).",
        "sample_questions": [
            "How do you prevent duplicate payment submissions on an unstable network?",
            "Explain React reconciliation and when memoization helps performance.",
            "How would you structure role-based authentication in a REST API?",
        ],
    },
    {
        "company_name": "TCS Digital",
        "role_slug": "python-developer",
        "role_title": "Digital Systems & Python Engineer",
        "industry": "IT Services & Consulting",
        "location": "Pan-India",
        "min_cgpa": Decimal("6.50"),
        "required_skills": ["Python", "SQL", "REST APIs", "Git"],
        "preferred_skills": ["FastAPI", "Pandas", "Data Analysis"],
        "eligibility_notes": "60%+ / 6.5 CGPA across academics with no active backlogs (sample dataset criteria).",
        "sample_questions": [
            "Explain the difference between lists, tuples, and sets in Python.",
            "Write an SQL query to find the second-highest salary in an employee table.",
            "What makes a REST API stateless and idempotent?",
        ],
    },
]

DEFAULT_ASSESSMENTS = [
    {
        "title": "Python & Backend Engineering Validation",
        "description": "Validates Python data structures, decorators, async patterns, and complexity reasoning.",
        "skill_slug": "python",
        "difficulty": "intermediate",
        "duration_minutes": 15,
        "passing_score": "60.00",
        "questions": [
            {
                "question_type": "mcq",
                "difficulty": "beginner",
                "prompt": "What is the average-case time complexity of looking up a key in a Python dict?",
                "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
                "correct_answer": "O(1)",
                "explanation": "Python dictionaries use hash tables, giving O(1) average lookup complexity.",
                "marks": 10,
            },
            {
                "question_type": "coding",
                "difficulty": "intermediate",
                "prompt": "What is the output of: `[x * 2 for x in range(4) if x % 2 == 1]`?",
                "options": ["[2, 6]", "[0, 2, 4, 6]", "[1, 3]", "[2, 4]"],
                "correct_answer": "[2, 6]",
                "explanation": "Odd numbers in range(4) are 1 and 3; multiplying each by 2 yields [2, 6].",
                "marks": 10,
            },
            {
                "question_type": "technical",
                "difficulty": "intermediate",
                "prompt": "Why does Python's `def f(items=[]):` cause subtle bugs across repeated calls?",
                "options": [
                    "Default mutable arguments are evaluated once at function definition time",
                    "Lists cannot be passed as default arguments in Python",
                    "Python copies the list on every call automatically",
                    "Default arguments are stored as tuples",
                ],
                "correct_answer": "Default mutable arguments are evaluated once at function definition time",
                "explanation": "Mutable defaults persist mutations across calls; use `items=None` instead.",
                "marks": 10,
            },
            {
                "question_type": "coding",
                "difficulty": "advanced",
                "prompt": "In Python generators, which keyword suspends execution while preserving local state?",
                "options": ["yield", "await", "return", "defer"],
                "correct_answer": "yield",
                "explanation": "`yield` produces a value and suspends generator frame state until the next iteration.",
                "marks": 10,
            },
        ],
    },
    {
        "title": "Machine Learning & Scikit-learn Validation",
        "description": "Evaluates supervised learning, data leakage prevention, evaluation metrics, and overfitting control.",
        "skill_slug": "machine-learning",
        "difficulty": "intermediate",
        "duration_minutes": 15,
        "passing_score": "60.00",
        "questions": [
            {
                "question_type": "technical",
                "difficulty": "beginner",
                "prompt": "Why should feature scaling (e.g. StandardScaler) be fitted ONLY on training data before transforming test data?",
                "options": [
                    "To prevent data leakage from the test distribution into training",
                    "Because scikit-learn raises an error on test sets",
                    "To reduce training time by 50%",
                    "To convert categorical labels to integers",
                ],
                "correct_answer": "To prevent data leakage from the test distribution into training",
                "explanation": "Fitting scalers on the full dataset leaks test statistics into the model.",
                "marks": 10,
            },
            {
                "question_type": "mcq",
                "difficulty": "intermediate",
                "prompt": "For a highly imbalanced binary classification problem (e.g., 2% positive class), which metric is most informative over raw accuracy?",
                "options": ["F1-Score / PR-AUC", "Mean Squared Error", "R-squared", "Accuracy"],
                "correct_answer": "F1-Score / PR-AUC",
                "explanation": "Accuracy can look high by predicting the majority class; F1 and PR-AUC reflect minority class quality.",
                "marks": 10,
            },
            {
                "question_type": "technical",
                "difficulty": "intermediate",
                "prompt": "How does a Random Forest reduce variance compared to a single deep Decision Tree?",
                "options": [
                    "By averaging predictions across bootstrap-sampled trees with random feature subsets",
                    "By increasing learning rate on misclassified rows",
                    "By removing all categorical features",
                    "By applying L1 regularization to leaf nodes only",
                ],
                "correct_answer": "By averaging predictions across bootstrap-sampled trees with random feature subsets",
                "explanation": "Bagging + feature subsampling decorrelates trees and lowers variance.",
                "marks": 10,
            },
            {
                "question_type": "mcq",
                "difficulty": "advanced",
                "prompt": "When validation loss rises while training loss continues to decrease, what is occurring?",
                "options": ["Overfitting", "Underfitting", "Data normalization error", "Gradient vanishing"],
                "correct_answer": "Overfitting",
                "explanation": "The model is memorizing training noise rather than generalizing to unseen data.",
                "marks": 10,
            },
        ],
    },
    {
        "title": "SQL & Relational Database Validation",
        "description": "Tests relational joins, aggregation, indexing, and query semantics.",
        "skill_slug": "sql",
        "difficulty": "beginner",
        "duration_minutes": 15,
        "passing_score": "60.00",
        "questions": [
            {
                "question_type": "mcq",
                "difficulty": "beginner",
                "prompt": "Which SQL clause filters groups created by GROUP BY?",
                "options": ["HAVING", "WHERE", "ORDER BY", "DISTINCT"],
                "correct_answer": "HAVING",
                "explanation": "WHERE filters rows before grouping; HAVING filters aggregated groups.",
                "marks": 10,
            },
            {
                "question_type": "coding",
                "difficulty": "intermediate",
                "prompt": "Which join returns all rows from the left table and matched rows (or NULLs) from the right table?",
                "options": ["LEFT JOIN", "INNER JOIN", "CROSS JOIN", "SELF JOIN"],
                "correct_answer": "LEFT JOIN",
                "explanation": "LEFT OUTER JOIN preserves every row of the left relation.",
                "marks": 10,
            },
            {
                "question_type": "technical",
                "difficulty": "intermediate",
                "prompt": "What is the primary purpose of a database B-Tree index on a foreign key or filter column?",
                "options": [
                    "Speed up read lookups and range scans at a small write/storage cost",
                    "Automatically encrypt sensitive column values",
                    "Compress text blobs by 90%",
                    "Eliminate the need for primary keys",
                ],
                "correct_answer": "Speed up read lookups and range scans at a small write/storage cost",
                "explanation": "Indexes maintain sorted search structures for fast retrieval.",
                "marks": 10,
            },
        ],
    },
    {
        "title": "React & Frontend Architecture Validation",
        "description": "Assesses React hooks, state immutability, rendering lifecycle, and REST integration.",
        "skill_slug": "react",
        "difficulty": "intermediate",
        "duration_minutes": 15,
        "passing_score": "60.00",
        "questions": [
            {
                "question_type": "mcq",
                "difficulty": "beginner",
                "prompt": "Why must list items in React JSX carry a stable `key` prop?",
                "options": [
                    "So React's reconciliation can track item identity across updates",
                    "To automatically sort array elements alphabetically",
                    "Because HTML requires a key attribute on every div",
                    "To persist state into localStorage",
                ],
                "correct_answer": "So React's reconciliation can track item identity across updates",
                "explanation": "Stable keys prevent unnecessary DOM re-creation and state mix-ups.",
                "marks": 10,
            },
            {
                "question_type": "technical",
                "difficulty": "intermediate",
                "prompt": "When does a `useEffect(fn, [])` hook with an empty dependency array run?",
                "options": [
                    "After the initial mount (and cleanup on unmount)",
                    "On every state update",
                    "Only before the component renders",
                    "Only when props change",
                ],
                "correct_answer": "After the initial mount (and cleanup on unmount)",
                "explanation": "An empty dependency array runs the effect once after mount.",
                "marks": 10,
            },
            {
                "question_type": "coding",
                "difficulty": "intermediate",
                "prompt": "Which pattern correctly updates an array stored in React `useState`?",
                "options": [
                    "setItems(prev => [...prev, newItem])",
                    "items.push(newItem); setItems(items)",
                    "setItems(items.push(newItem))",
                    "items[items.length] = newItem",
                ],
                "correct_answer": "setItems(prev => [...prev, newItem])",
                "explanation": "React requires a new reference to detect state updates cleanly.",
                "marks": 10,
            },
        ],
    },
]


def seed_database(db: Session, include_demo_users: bool = True) -> None:
    # 1. Seed skills
    skill_by_slug = {}
    for item in SKILL_CATALOG:
        skill = db.query(Skill).filter(Skill.slug == item["slug"]).first()
        if not skill:
            skill = Skill(
                name=item["name"],
                slug=item["slug"],
                category=item["category"],
                industry_relevance_score=Decimal(str(item["relevance"])),
                aliases=item["aliases"],
            )
            db.add(skill)
            db.flush()
        skill_by_slug[skill.slug] = skill

    # 2. Seed job roles
    role_by_slug = {}
    for title, slug, category, desc, demand, salary in DEFAULT_ROLES:
        role = db.query(JobRole).filter(JobRole.slug == slug).first()
        if not role:
            role = JobRole(
                title=title,
                slug=slug,
                category=category,
                description=desc,
                avg_demand_index=Decimal(demand),
                salary_range=salary,
            )
            db.add(role)
            db.flush()
        role_by_slug[role.slug] = role

    # 3. Seed job requirements
    for role_slug, reqs in ROLE_REQUIREMENTS_MAP.items():
        role = role_by_slug.get(role_slug)
        if not role:
            continue
        for sk_slug, importance, min_prof, weight in reqs:
            skill = skill_by_slug.get(sk_slug)
            if not skill:
                continue
            exists = (
                db.query(JobRequirement)
                .filter(JobRequirement.job_role_id == role.id, JobRequirement.skill_id == skill.id)
                .first()
            )
            if not exists:
                db.add(
                    JobRequirement(
                        job_role_id=role.id,
                        skill_id=skill.id,
                        importance=importance,
                        minimum_proficiency=min_prof,
                        weight=Decimal(str(weight)),
                    )
                )

    # 4. Seed learning resources
    for sk_slug, title, r_type, provider, url, diff, hours, is_free in DEFAULT_RESOURCES:
        skill = skill_by_slug.get(sk_slug)
        if not skill:
            continue
        exists = (
            db.query(LearningResource)
            .filter(LearningResource.skill_id == skill.id, LearningResource.title == title)
            .first()
        )
        if not exists:
            db.add(
                LearningResource(
                    skill_id=skill.id,
                    title=title,
                    resource_type=r_type,
                    provider=provider,
                    url=url,
                    difficulty=diff,
                    estimated_hours=hours,
                    is_free=is_free,
                )
            )

    # 5. Seed sample company requirements
    for comp in DEFAULT_COMPANIES:
        exists = (
            db.query(CompanyRequirement)
            .filter(
                CompanyRequirement.company_name == comp["company_name"],
                CompanyRequirement.role_title == comp["role_title"],
            )
            .first()
        )
        if not exists:
            role = role_by_slug.get(comp["role_slug"])
            db.add(
                CompanyRequirement(
                    company_name=comp["company_name"],
                    job_role_id=role.id if role else None,
                    role_title=comp["role_title"],
                    industry=comp["industry"],
                    location=comp["location"],
                    min_cgpa=comp["min_cgpa"],
                    required_skills=comp["required_skills"],
                    preferred_skills=comp["preferred_skills"],
                    eligibility_notes=comp["eligibility_notes"],
                    sample_questions=comp["sample_questions"],
                    is_sample_dataset=True,
                )
            )

    # 6. Seed assessments
    for assess_cfg in DEFAULT_ASSESSMENTS:
        existing_assess = (
            db.query(Assessment).filter(Assessment.title == assess_cfg["title"]).first()
        )
        if existing_assess is None:
            skill = skill_by_slug.get(assess_cfg["skill_slug"])
            assessment = Assessment(
                title=assess_cfg["title"],
                description=assess_cfg["description"],
                skill_id=skill.id if skill else None,
                difficulty=assess_cfg["difficulty"],
                duration_minutes=assess_cfg["duration_minutes"],
                passing_score=Decimal(assess_cfg["passing_score"]),
                is_active=True,
            )
            db.add(assessment)
            db.flush()
            for q in assess_cfg["questions"]:
                db.add(Question(assessment_id=assessment.id, **q))

    if not include_demo_users:
        db.commit()
        return

    demo_accounts = [
        ("student@skillgenome.edu", "Student@123", "Aarav Sharma", UserRole.student),
        ("placement@skillgenome.edu", "Officer@123", "Dr. Meera Nair", UserRole.placement_officer),
        ("admin@skillgenome.edu", "Admin@123", "System Administrator", UserRole.admin),
    ]

    for email, password, full_name, role in demo_accounts:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            user = User(
                email=email,
                password_hash=hash_password(password),
                full_name=full_name,
                role=role,
                is_active=True,
            )
            db.add(user)
            db.flush()

            if role == UserRole.student:
                profile = StudentProfile(
                    user_id=user.id,
                    phone_number="+91 9876543210",
                    college_name="National Institute of Technology",
                    department="Computer Science & Engineering (AI/ML)",
                    graduation_year=2027,
                    cgpa=Decimal("8.75"),
                    headline="Final-Year B.Tech AIML Student | Python & Full-Stack Builder",
                    bio="Focused on applied machine learning, NLP pipelines, and scalable FastAPI systems.",
                    career_interests=["AI/ML Engineer", "Python Developer", "Data Scientist"],
                    preferred_roles=["AI/ML Engineer", "Backend Developer"],
                    github_url="https://github.com/demo-student",
                    linkedin_url="https://linkedin.com/in/demo-student",
                    overall_genome_score=Decimal("64.50"),
                    placement_readiness_score=Decimal("58.00"),
                )
                db.add(profile)
                db.flush()

                db.add(
                    Project(
                        student_id=profile.id,
                        title="Customer Churn Prediction Pipeline",
                        description="End-to-end scikit-learn Random Forest classification pipeline with Pandas preprocessing and FastAPI inference endpoint.",
                        tech_stack=["Python", "Pandas", "Scikit-learn", "FastAPI"],
                        role_played="ML & Backend Developer",
                    )
                )

                for slug, level, score in [
                    ("python", "advanced", "75.00"),
                    ("machine-learning", "intermediate", "55.00"),
                    ("sql", "intermediate", "55.00"),
                    ("react", "beginner", "30.00"),
                ]:
                    skill = skill_by_slug.get(slug)
                    if skill:
                        ss = StudentSkill(
                            student_id=profile.id,
                            skill_id=skill.id,
                            self_reported_level=level,
                            validated_level="unverified",
                            genome_score=Decimal(score),
                            confidence_score=Decimal("35.00"),
                            validation_status=ValidationStatus.self_reported,
                            is_hidden_skill=False,
                            primary_source="self_declared",
                        )
                        db.add(ss)
                        db.flush()
                        db.add(
                            SkillEvidence(
                                student_skill_id=ss.id,
                                source_type="self_declared",
                                evidence_detail=f"Initial profile declaration ({level})",
                                weight_contribution=Decimal(score),
                                confidence=Decimal("35.00"),
                            )
                        )

                db.add_all(
                    [
                        ProgressTracking(
                            student_id=profile.id,
                            snapshot_date=date.today() - timedelta(days=14),
                            overall_genome_score=Decimal("42.00"),
                            validated_skills_count=0,
                            hidden_skills_count=1,
                            assessments_completed=0,
                            roadmap_progress_pct=Decimal("0.00"),
                            event_note="Initial Skill Genome baseline",
                        ),
                        ProgressTracking(
                            student_id=profile.id,
                            snapshot_date=date.today(),
                            overall_genome_score=Decimal("64.50"),
                            validated_skills_count=0,
                            hidden_skills_count=3,
                            assessments_completed=0,
                            roadmap_progress_pct=Decimal("15.00"),
                            event_note="Project & profile evidence synced",
                        ),
                    ]
                )
                db.add(
                    Notification(
                        user_id=user.id,
                        category="job_alert",
                        title="New Role Alignment Available",
                        message="Your Python and ML profile aligns with sample AI/ML Engineer and Python Developer openings.",
                        action_url="/student/careers",
                    )
                )
    db.commit()


if __name__ == "__main__":
    session = SessionLocal()
    try:
        seed_database(session, include_demo_users=True)
        print("Database seed completed successfully.")
    finally:
        session.close()
