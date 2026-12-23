"""AI Technical & Behavioral Interview Question Selector and Answer Evaluator."""
import re
from typing import Dict, List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.preprocessing.text_cleaner import tokenize_words

INTERVIEW_TOPICS = [
    "Role-Targeted Mix",
    "Python",
    "SQL",
    "Machine Learning",
    "DSA",
    "Backend & REST APIs",
    "Web & React",
    "HR & Behavioral",
]

QUESTION_BANK: List[Dict] = [
    {
        "topic": "Python",
        "difficulty": "beginner",
        "question_text": "Explain the key differences between a Python list, tuple, and set, and when you would choose each.",
        "ideal_answer_summary": (
            "A list is mutable and ordered for dynamic sequences. A tuple is immutable and ordered for fixed records or hashable keys. "
            "A set stores unique elements in a hash table with O(1) average membership checks."
        ),
        "key_concepts": ["mutable", "immutable", "ordered", "unique", "hash", "o(1)"],
    },
    {
        "topic": "Python",
        "difficulty": "intermediate",
        "question_text": "What is the Global Interpreter Lock (GIL) in CPython, and how does it affect CPU-bound vs I/O-bound concurrency?",
        "ideal_answer_summary": (
            "The GIL is a mutex allowing one thread to execute Python bytecode at a time per process. "
            "I/O-bound tasks benefit from threading and asyncio because threads release the GIL while waiting; "
            "CPU-bound tasks need multiprocessing for true multi-core parallelism."
        ),
        "key_concepts": ["mutex", "bytecode", "i/o-bound", "cpu-bound", "multiprocessing", "asyncio", "threading"],
    },
    {
        "topic": "Python",
        "difficulty": "intermediate",
        "question_text": "How do generators and the `yield` keyword improve memory efficiency compared to returning a full list?",
        "ideal_answer_summary": (
            "Generators produce values lazily via `yield`, pausing state between iterations and using O(1) memory per item instead of allocating an entire list."
        ),
        "key_concepts": ["lazy", "yield", "memory", "iterator", "state", "o(1)"],
    },
    {
        "topic": "SQL",
        "difficulty": "beginner",
        "question_text": "Explain the difference between `INNER JOIN`, `LEFT JOIN`, and `WHERE` vs `ON` filtering.",
        "ideal_answer_summary": (
            "`INNER JOIN` returns matching rows from both tables; `LEFT JOIN` keeps all left rows with NULLs for unmatched right rows. "
            "Filtering right-table columns in `WHERE` removes NULL rows and turns a `LEFT JOIN` into an inner join."
        ),
        "key_concepts": ["inner join", "left join", "null", "on", "where", "matching"],
    },
    {
        "topic": "SQL",
        "difficulty": "intermediate",
        "question_text": "How do database B-Tree indexes speed up SELECT queries, and what trade-offs do they introduce?",
        "ideal_answer_summary": (
            "B-Tree indexes keep sorted key pointers for logarithmic lookups and range scans without full table scans, at the cost of extra storage and slower INSERT/UPDATE/DELETE writes."
        ),
        "key_concepts": ["b-tree", "full table scan", "logarithmic", "range", "write", "storage"],
    },
    {
        "topic": "Machine Learning",
        "difficulty": "intermediate",
        "question_text": "Why is accuracy misleading on imbalanced classification datasets, and which metrics should you use instead?",
        "ideal_answer_summary": (
            "Predicting the majority class achieves high accuracy while missing rare positives. Use Precision, Recall, F1-score, and Precision-Recall AUC or ROC-AUC."
        ),
        "key_concepts": ["imbalanced", "majority", "precision", "recall", "f1", "roc-auc", "pr-auc"],
    },
    {
        "topic": "Machine Learning",
        "difficulty": "intermediate",
        "question_text": "What is data leakage in an ML pipeline, and how do `scikit-learn` Pipelines prevent it?",
        "ideal_answer_summary": (
            "Data leakage occurs when validation/test data influences training (e.g., fitting a scaler before splitting). "
            "Using Pipeline inside cross-validation fits transformations strictly on training folds."
        ),
        "key_concepts": ["leakage", "test", "scaler", "split", "pipeline", "cross-validation"],
    },
    {
        "topic": "DSA",
        "difficulty": "intermediate",
        "question_text": "How would you design an LRU (Least Recently Used) Cache supporting O(1) `get` and `put` operations?",
        "ideal_answer_summary": (
            "Combine a hash map (key to node pointer) with a doubly linked list ordered by recency. Access moves the node to the head in O(1); eviction removes the tail in O(1)."
        ),
        "key_concepts": ["hash map", "doubly linked list", "o(1)", "evict", "head", "tail"],
    },
    {
        "topic": "Backend & REST APIs",
        "difficulty": "intermediate",
        "question_text": "How do you secure JWT authentication and prevent common vulnerabilities in a web backend?",
        "ideal_answer_summary": (
            "Use strong environment-based secrets, bcrypt/Argon2 password hashing, short token expiry, HTTPS, endpoint-level RBAC, and hashed single-use reset/refresh tokens."
        ),
        "key_concepts": ["bcrypt", "expiration", "https", "rbac", "secret", "hash"],
    },
    {
        "topic": "Web & React",
        "difficulty": "intermediate",
        "question_text": "Why should React list items use stable unique `key` props instead of array indices?",
        "ideal_answer_summary": (
            "React matches list elements during reconciliation using `key`. Array indices shift when items are reordered or deleted, corrupting component state."
        ),
        "key_concepts": ["reconciliation", "identity", "reorder", "state", "unique", "index"],
    },
    {
        "topic": "HR & Behavioral",
        "difficulty": "beginner",
        "question_text": "Tell me about a challenging technical bug or project obstacle you solved using the STAR method.",
        "ideal_answer_summary": (
            "Cover Situation, Task, Action (debugging/testing/collaboration steps), and measurable Result."
        ),
        "key_concepts": ["situation", "task", "action", "result", "debug", "outcome"],
    },
]

SKILL_TO_TOPIC_MAP = {
    "Python": "Python",
    "FastAPI": "Backend & REST APIs",
    "REST APIs": "Backend & REST APIs",
    "SQL": "SQL",
    "Machine Learning": "Machine Learning",
    "Deep Learning": "Machine Learning",
    "Data Structures & Algorithms": "DSA",
    "React": "Web & React",
    "JavaScript": "Web & React",
}


def select_interview_questions(
    topic: str,
    difficulty: str = "intermediate",
    count: int = 5,
    role_skills: List[str] | None = None,
    company_questions: List[Dict] | None = None,
) -> List[Dict]:
    """Select curated interview questions tailored to topic, role requirements, and difficulty."""
    pool: List[Dict] = []

    if topic == "Role-Targeted Mix":
        target_topics: List[str] = []
        for sk in role_skills or []:
            mapped = SKILL_TO_TOPIC_MAP.get(sk)
            if mapped and mapped not in target_topics:
                target_topics.append(mapped)

        for cq in company_questions or []:
            comp_name = cq.get("company_name", "Target Company")
            role_title = cq.get("role_title", "Engineering Role")
            for q_text in cq.get("sample_questions") or []:
                pool.append(
                    {
                        "topic": comp_name,
                        "difficulty": difficulty,
                        "question_text": f"[{comp_name} Prep] {q_text}",
                        "ideal_answer_summary": (
                            f"For {comp_name} ({role_title}), structure your answer with core concepts, "
                            "edge cases, time/space complexity or trade-offs, and a concrete example."
                        ),
                    }
                )

        if not target_topics:
            target_topics = ["Python", "SQL", "Machine Learning", "DSA", "HR & Behavioral"]

        for t in target_topics:
            pool.extend([q for q in QUESTION_BANK if q["topic"] == t])
        pool.extend([q for q in QUESTION_BANK if q["topic"] == "HR & Behavioral"])
    else:
        pool = [q for q in QUESTION_BANK if q["topic"].lower() == topic.lower()]
        if not pool:
            pool = list(QUESTION_BANK)

    exact = [q for q in pool if q["difficulty"] == difficulty]
    other = [q for q in pool if q["difficulty"] != difficulty]
    ordered = exact + other + QUESTION_BANK

    seen = set()
    selected: List[Dict] = []
    for q in ordered:
        if q["question_text"] not in seen:
            seen.add(q["question_text"])
            selected.append(
                {
                    "question_text": q["question_text"],
                    "ideal_answer_summary": q["ideal_answer_summary"],
                }
            )
        if len(selected) >= count:
            break

    return selected


def evaluate_interview_answer(
    question_text: str,
    student_answer: str,
    ideal_answer_summary: str,
) -> Dict:
    """Evaluate an interview answer using TF-IDF similarity, concept coverage, and depth."""
    cleaned = (student_answer or "").strip()
    words = tokenize_words(cleaned)
    word_count = len(words)

    bank_match = next((q for q in QUESTION_BANK if q["question_text"] == question_text), None)
    key_concepts = (
        bank_match["key_concepts"]
        if bank_match
        else [w for w in re.findall(r"[a-zA-Z]{4,}", (ideal_answer_summary or ""))[:6]]
    )

    if word_count < 4 or cleaned.lower() in {"idk", "i don't know", "dont know", "na", "none", "skip"}:
        return {
            "score": 15.0,
            "ai_feedback": (
                "Your response is too brief to demonstrate technical depth. "
                f"Structure your explanation around key concepts such as: {', '.join(key_concepts[:4])}."
            ),
            "criteria": {"tfidf_similarity": 0.0, "concept_coverage": 0.0, "depth_words": word_count},
        }

    lower_ans = cleaned.lower()
    matched = [c for c in key_concepts if c.lower() in lower_ans]
    missed = [c for c in key_concepts if c.lower() not in lower_ans]
    concept_ratio = len(matched) / max(len(key_concepts), 1)

    try:
        vectorizer = TfidfVectorizer(stop_words="english")
        matrix = vectorizer.fit_transform([cleaned, ideal_answer_summary or ""])
        sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
    except ValueError:
        sim = 0.0

    depth_score = min(20.0, (word_count / 35.0) * 20.0)
    semantic_points = min(40.0, sim * 68.0)
    concept_points = min(40.0, concept_ratio * 55.0)
    total_score = round(min(100.0, max(20.0, depth_score + semantic_points + concept_points)), 1)

    tier = (
        "Strong answer."
        if total_score >= 78.0
        else ("Solid foundation." if total_score >= 55.0 else "Partial answer — needs stronger technical specificity.")
    )
    parts = [tier]
    if matched:
        parts.append(f"Covered key ideas: {', '.join(matched[:4])}.")
    if missed:
        parts.append(f"Consider adding: {', '.join(missed[:3])}.")
    if word_count < 20:
        parts.append("Elaborate with a concrete example or complexity/trade-off note.")

    return {
        "score": total_score,
        "ai_feedback": " ".join(parts),
        "criteria": {
            "tfidf_similarity": round(sim, 3),
            "concept_coverage": round(concept_ratio, 3),
            "depth_words": word_count,
        },
    }
