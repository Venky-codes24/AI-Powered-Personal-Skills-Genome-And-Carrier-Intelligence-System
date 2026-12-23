"""Canonical technical & soft skill taxonomy, aliases, and role reference profiles."""
import re
from typing import Dict, List, Set

ALL_CATEGORIES = [
    "Programming Languages",
    "Web Development",
    "Artificial Intelligence",
    "Machine Learning",
    "Data Science",
    "Databases",
    "Cloud Computing",
    "Software Development",
    "Problem Solving",
    "Development Tools",
]

SHORT_CATEGORY_LABELS = {
    "Programming Languages": "Languages",
    "Web Development": "Web Dev",
    "Artificial Intelligence": "AI",
    "Machine Learning": "ML",
    "Data Science": "Data Sci",
    "Databases": "Databases",
    "Cloud Computing": "Cloud",
    "Software Development": "Software",
    "Problem Solving": "DSA/Logic",
    "Development Tools": "Dev Tools",
}

SKILL_CATALOG: List[Dict] = [
    {
        "name": "Python",
        "slug": "python",
        "category": "Programming Languages",
        "relevance": 96.0,
        "aliases": ["python", "python3", "py"],
    },
    {
        "name": "JavaScript",
        "slug": "javascript",
        "category": "Programming Languages",
        "relevance": 94.0,
        "aliases": ["javascript", "ecmascript", "es6", "js"],
    },
    {
        "name": "TypeScript",
        "slug": "typescript",
        "category": "Programming Languages",
        "relevance": 89.0,
        "aliases": ["typescript", "ts"],
    },
    {
        "name": "Java",
        "slug": "java",
        "category": "Programming Languages",
        "relevance": 90.0,
        "aliases": ["java", "spring boot", "jvm"],
    },
    {
        "name": "C++",
        "slug": "cpp",
        "category": "Programming Languages",
        "relevance": 85.0,
        "aliases": ["c++", "cpp"],
    },
    {
        "name": "SQL",
        "slug": "sql",
        "category": "Databases",
        "relevance": 93.0,
        "aliases": ["sql", "mysql", "postgresql", "postgres", "sqlite", "tsql"],
    },
    {
        "name": "MongoDB",
        "slug": "mongodb",
        "category": "Databases",
        "relevance": 82.0,
        "aliases": ["mongodb", "nosql", "mongoose"],
    },
    {
        "name": "FastAPI",
        "slug": "fastapi",
        "category": "Web Development",
        "relevance": 86.0,
        "aliases": ["fastapi", "fast-api"],
    },
    {
        "name": "Django",
        "slug": "django",
        "category": "Web Development",
        "relevance": 84.0,
        "aliases": ["django", "django rest framework", "drf"],
    },
    {
        "name": "Flask",
        "slug": "flask",
        "category": "Web Development",
        "relevance": 79.0,
        "aliases": ["flask"],
    },
    {
        "name": "React",
        "slug": "react",
        "category": "Web Development",
        "relevance": 92.0,
        "aliases": ["react", "reactjs", "react.js", "next.js", "nextjs"],
    },
    {
        "name": "Node.js",
        "slug": "nodejs",
        "category": "Web Development",
        "relevance": 87.0,
        "aliases": ["node.js", "nodejs", "express", "expressjs"],
    },
    {
        "name": "HTML & CSS",
        "slug": "html-css",
        "category": "Web Development",
        "relevance": 85.0,
        "aliases": ["html", "html5", "css", "css3", "tailwind", "tailwindcss"],
    },
    {
        "name": "Machine Learning",
        "slug": "machine-learning",
        "category": "Machine Learning",
        "relevance": 91.0,
        "aliases": [
            "machine learning",
            "scikit-learn",
            "sklearn",
            "random forest",
            "xgboost",
            "lightgbm",
            "regression",
            "classification",
        ],
    },
    {
        "name": "Deep Learning",
        "slug": "deep-learning",
        "category": "Artificial Intelligence",
        "relevance": 87.0,
        "aliases": [
            "deep learning",
            "pytorch",
            "tensorflow",
            "keras",
            "neural network",
            "cnn",
            "lstm",
            "transformer",
        ],
    },
    {
        "name": "Natural Language Processing",
        "slug": "nlp",
        "category": "Artificial Intelligence",
        "relevance": 86.0,
        "aliases": [
            "nlp",
            "natural language processing",
            "spacy",
            "nltk",
            "huggingface",
            "bert",
            "llm",
            "rag",
        ],
    },
    {
        "name": "Computer Vision",
        "slug": "computer-vision",
        "category": "Artificial Intelligence",
        "relevance": 82.0,
        "aliases": ["computer vision", "opencv", "yolo", "image classification"],
    },
    {
        "name": "Pandas",
        "slug": "pandas",
        "category": "Data Science",
        "relevance": 88.0,
        "aliases": ["pandas"],
    },
    {
        "name": "NumPy",
        "slug": "numpy",
        "category": "Data Science",
        "relevance": 85.0,
        "aliases": ["numpy"],
    },
    {
        "name": "Data Analysis",
        "slug": "data-analysis",
        "category": "Data Science",
        "relevance": 89.0,
        "aliases": [
            "data analysis",
            "eda",
            "exploratory data analysis",
            "matplotlib",
            "seaborn",
            "plotly",
            "power bi",
            "tableau",
        ],
    },
    {
        "name": "Data Preprocessing",
        "slug": "data-preprocessing",
        "category": "Data Science",
        "relevance": 84.0,
        "aliases": ["data preprocessing", "feature engineering", "data cleaning", "normalization"],
    },
    {
        "name": "Model Evaluation",
        "slug": "model-evaluation",
        "category": "Machine Learning",
        "relevance": 83.0,
        "aliases": [
            "model evaluation",
            "cross-validation",
            "f1 score",
            "roc auc",
            "confusion matrix",
        ],
    },
    {
        "name": "Data Structures & Algorithms",
        "slug": "dsa",
        "category": "Problem Solving",
        "relevance": 95.0,
        "aliases": [
            "data structures",
            "algorithms",
            "dsa",
            "leetcode",
            "competitive programming",
        ],
    },
    {
        "name": "REST APIs",
        "slug": "rest-apis",
        "category": "Software Development",
        "relevance": 90.0,
        "aliases": ["rest api", "rest apis", "restful", "openapi", "swagger", "graphql"],
    },
    {
        "name": "Software Testing",
        "slug": "software-testing",
        "category": "Software Development",
        "relevance": 83.0,
        "aliases": ["pytest", "unittest", "jest", "unit testing", "integration testing", "tdd"],
    },
    {
        "name": "Git",
        "slug": "git",
        "category": "Development Tools",
        "relevance": 94.0,
        "aliases": ["git", "github", "gitlab", "version control"],
    },
    {
        "name": "Docker",
        "slug": "docker",
        "category": "Cloud Computing",
        "relevance": 84.0,
        "aliases": ["docker", "containerization", "kubernetes", "docker-compose"],
    },
    {
        "name": "Cloud Platforms",
        "slug": "cloud-platforms",
        "category": "Cloud Computing",
        "relevance": 86.0,
        "aliases": ["aws", "azure", "gcp", "google cloud", "ec2", "s3", "lambda"],
    },
]

SOFT_SKILL_ALIASES: Dict[str, List[str]] = {
    "Team Collaboration": ["collaborated", "teamwork", "cross-functional", "pair programming"],
    "Leadership & Ownership": ["led", "mentored", "spearheaded", "coordinated", "team lead"],
    "Technical Communication": ["documented", "presented", "documentation", "stakeholder"],
    "Problem Solving": ["debugged", "troubleshot", "diagnosed", "root cause", "resolved"],
    "Agile & Time Management": ["agile", "scrum", "sprint", "delivered on time", "deadline"],
}

ROLE_PROFILES: Dict[str, Dict] = {
    "AI/ML Engineer": {
        "required": [
            "Python",
            "Machine Learning",
            "Pandas",
            "NumPy",
            "Deep Learning",
            "Natural Language Processing",
            "Model Evaluation",
            "Git",
        ],
        "corpus": "python machine learning scikit-learn deep learning pytorch tensorflow nlp spacy transformers model training evaluation feature engineering fastapi docker git",
    },
    "Python Developer": {
        "required": [
            "Python",
            "SQL",
            "FastAPI",
            "REST APIs",
            "Git",
            "Data Structures & Algorithms",
            "Software Testing",
        ],
        "corpus": "python fastapi django flask sql mysql postgresql rest api backend microservices pytest docker git data structures algorithms",
    },
    "Data Analyst": {
        "required": ["SQL", "Python", "Pandas", "Data Analysis", "Data Preprocessing"],
        "corpus": "sql mysql excel pandas numpy data analysis exploratory data analysis visualization matplotlib seaborn power bi tableau reporting statistics",
    },
    "Data Scientist": {
        "required": [
            "Python",
            "SQL",
            "Machine Learning",
            "Pandas",
            "NumPy",
            "Data Analysis",
            "Model Evaluation",
        ],
        "corpus": "python sql statistics machine learning predictive modeling pandas numpy scikit-learn hypothesis testing feature engineering model evaluation",
    },
    "Full Stack Developer": {
        "required": [
            "JavaScript",
            "React",
            "HTML & CSS",
            "SQL",
            "REST APIs",
            "Git",
            "Node.js",
        ],
        "corpus": "javascript typescript react nextjs html css tailwind nodejs express fastapi sql mongodb rest api full stack git docker",
    },
}

SKILL_BY_NAME: Dict[str, Dict] = {item["name"]: item for item in SKILL_CATALOG}


def extract_skills_from_text(text: str) -> List[str]:
    """Identify canonical technical skills present in freeform text."""
    if not text:
        return []
    lowered = text.lower()
    found: Set[str] = set()

    for skill in SKILL_CATALOG:
        for alias in skill["aliases"]:
            escaped = re.escape(alias.lower())
            pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
            if re.search(pattern, lowered):
                found.add(skill["name"])
                break

    return sorted(found)


def extract_soft_skills_from_text(text: str) -> List[str]:
    """Identify demonstrated soft skills from action verbs and collaboration cues."""
    if not text:
        return []
    lowered = text.lower()
    found: List[str] = []
    for label, cues in SOFT_SKILL_ALIASES.items():
        if any(re.search(rf"(?<![a-z0-9]){re.escape(c)}(?![a-z0-9])", lowered) for c in cues):
            found.append(label)
    return found
