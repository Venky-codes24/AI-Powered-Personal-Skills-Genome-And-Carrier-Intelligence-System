"""
Train, evaluate, and persist the Role Track TF-IDF + Cosine Similarity & Linear Classifier artifact.

Note on scope & honesty (Section 6):
Because labeled historical hiring outcomes are not part of this repository, this model is
trained on curated canonical role-skill corpora (`ROLE_PROFILES`) plus synthetic validation
snippets derived from those role definitions. It provides deterministic, explainable semantic
similarity and role-track classification rather than claiming live employer hiring accuracy.
"""
from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Dict, Tuple

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.metrics.pairwise import cosine_similarity

from app.core.config import ai_settings
from app.preprocessing.skill_taxonomy import ROLE_PROFILES

TRAINING_SAMPLES = [
    ("Built ML models in Python with scikit-learn, pandas, numpy, PyTorch, and NLP transformers", "AI/ML Engineer"),
    ("Trained deep learning neural networks and RAG pipelines using HuggingFace and FastAPI", "AI/ML Engineer"),
    ("Developed REST APIs with Python, FastAPI, Django, SQL databases, pytest, and Docker", "Python Developer"),
    ("Engineered backend Python microservices, PostgreSQL queries, and data structures algorithms", "Python Developer"),
    ("Analyzed business datasets using SQL, Pandas, exploratory data analysis, Power BI, and Excel", "Data Analyst"),
    ("Created Tableau dashboards, data cleaning pipelines, and SQL reporting queries", "Data Analyst"),
    ("Applied statistical modeling, hypothesis testing, feature engineering, and scikit-learn predictions", "Data Scientist"),
    ("Built predictive regression and classification models with Python, SQL, NumPy, and ROC-AUC evaluation", "Data Scientist"),
    ("Built full stack web apps with React, JavaScript, TypeScript, Tailwind CSS, Node.js, and SQL", "Full Stack Developer"),
    ("Developed responsive frontend UI in React and RESTful backend APIs with MongoDB and Git", "Full Stack Developer"),
]

VALIDATION_SAMPLES = [
    ("Implemented NLP text classification with Python, scikit-learn, PyTorch, and model evaluation", "AI/ML Engineer"),
    ("Built FastAPI backend endpoints in Python with PostgreSQL, unit testing, and Git", "Python Developer"),
    ("Performed EDA with Pandas and SQL queries to summarize customer metrics in Power BI", "Data Analyst"),
    ("Evaluated random forest churn models using cross-validation, Python, SQL, and feature engineering", "Data Scientist"),
    ("Engineered React frontend components, Node.js Express routes, and REST APIs with SQL", "Full Stack Developer"),
]


def get_artifact_paths() -> Tuple[Path, Path]:
    base = Path(__file__).resolve().parents[2] / ai_settings.MODEL_ARTIFACT_DIR
    base.mkdir(parents=True, exist_ok=True)
    return base / "role_matcher.joblib", base / "role_model_meta.json"


def train_and_save_role_matcher() -> Dict:
    """Fit TF-IDF vectorizer + LogisticRegression classifier on role corpora and persist artifacts."""
    role_names = list(ROLE_PROFILES.keys())
    role_corpora = [ROLE_PROFILES[name]["corpus"] for name in role_names]

    train_texts = role_corpora + [text for text, _ in TRAINING_SAMPLES]
    train_labels = role_names + [label for _, label in TRAINING_SAMPLES]

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=2000)
    X_train = vectorizer.fit_transform(train_texts)
    role_matrix = vectorizer.transform(role_corpora)

    classifier = LogisticRegression(max_iter=1000, random_state=42)
    classifier.fit(X_train, train_labels)

    val_texts = [t for t, _ in VALIDATION_SAMPLES]
    val_labels = [y for _, y in VALIDATION_SAMPLES]
    X_val = vectorizer.transform(val_texts)
    val_preds = classifier.predict(X_val)
    val_acc = round(float(accuracy_score(val_labels, val_preds)), 4)

    bundle = {
        "vectorizer": vectorizer,
        "classifier": classifier,
        "role_names": role_names,
        "role_matrix": role_matrix,
    }

    model_path, meta_path = get_artifact_paths()
    joblib.dump(bundle, model_path)

    metadata = {
        "model_type": "TfidfVectorizer(ngram=1..2) + LogisticRegression + CosineSimilarity",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "roles_covered": role_names,
        "vocabulary_size": len(vectorizer.vocabulary_),
        "curated_validation_accuracy": val_acc,
        "validation_sample_count": len(VALIDATION_SAMPLES),
        "honesty_note": (
            "Validation accuracy is measured solely on curated synthetic role descriptions aligned "
            "with ROLE_PROFILES, not external employer hiring outcomes."
        ),
    }
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def load_role_matcher_bundle() -> Dict:
    """Load persisted TF-IDF role matcher bundle, training cleanly if not yet generated."""
    model_path, _ = get_artifact_paths()
    if not model_path.exists():
        train_and_save_role_matcher()
    return joblib.load(model_path)


def score_text_against_roles(text: str) -> Dict[str, float]:
    """Return cosine similarity percentages (0-100) for a freeform student/resume corpus."""
    bundle = load_role_matcher_bundle()
    vec = bundle["vectorizer"].transform([text or "student"])
    sims = cosine_similarity(vec, bundle["role_matrix"]).flatten()
    return {
        role: round(float(np.clip(sim * 100.0, 0.0, 100.0)), 1)
        for role, sim in zip(bundle["role_names"], sims)
    }


if __name__ == "__main__":
    meta = train_and_save_role_matcher()
    print(json.dumps(meta, indent=2))
