"""AI Technical & Behavioral Interview Preparation Engine."""
from datetime import datetime, timezone
from decimal import Decimal
import re
from typing import Dict, List, Optional, Tuple
from fastapi import HTTPException, status
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.models.career import JobRequirement, JobRole
from app.models.intelligence import CompanyRequirement, InterviewFeedback, InterviewSession
from app.models.skill import Skill
from app.models.student import StudentProfile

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
    # Python
    {
        "topic": "Python",
        "difficulty": "beginner",
        "question_text": "Explain the key differences between a Python list, tuple, and set, and when you would choose each.",
        "ideal_answer_summary": (
            "A list is mutable and ordered, ideal for dynamic sequences where elements are added or modified. "
            "A tuple is immutable and ordered, suitable for fixed records, hashable composite keys, and slightly lower memory overhead. "
            "A set is an unordered collection of unique elements backed by a hash table, offering O(1) average membership testing and deduplication."
        ),
        "key_concepts": ["mutable", "immutable", "ordered", "unique", "hash", "o(1)", "deduplication"],
    },
    {
        "topic": "Python",
        "difficulty": "intermediate",
        "question_text": "What is the Global Interpreter Lock (GIL) in CPython, and how does it affect CPU-bound vs I/O-bound concurrency?",
        "ideal_answer_summary": (
            "The GIL is a mutex in CPython that allows only one thread to execute Python bytecode at a time per process. "
            "For I/O-bound workloads like network or disk calls, threading and asyncio work well because threads release the GIL while waiting on I/O. "
            "For CPU-bound workloads, multiprocessing or native C extensions bypass the GIL to achieve true parallel execution across cores."
        ),
        "key_concepts": ["mutex", "bytecode", "i/o-bound", "cpu-bound", "multiprocessing", "asyncio", "threading"],
    },
    {
        "topic": "Python",
        "difficulty": "intermediate",
        "question_text": "How do generators and the `yield` keyword improve memory efficiency compared to returning a full list?",
        "ideal_answer_summary": (
            "Generators produce values lazily one item at a time using `yield` and pause execution state between iterations. "
            "Instead of allocating an entire list in memory at once, they use O(1) memory per yielded item, making them ideal for streaming large files or data pipelines."
        ),
        "key_concepts": ["lazy", "yield", "memory", "iterator", "state", "stream", "o(1)"],
    },
    {
        "topic": "Python",
        "difficulty": "advanced",
        "question_text": "How do Python decorators work under the hood, and why should you use `functools.wraps` when writing one?",
        "ideal_answer_summary": (
            "A decorator is a higher-order function that takes a callable and returns a wrapped callable, using closures to run logic before or after the target function. "
            "Using `@functools.wraps(func)` copies metadata such as `__name__`, `__doc__`, and `__wrapped__` onto the wrapper so debugging, introspection, and frameworks work properly."
        ),
        "key_concepts": ["higher-order", "closure", "wrapper", "functools.wraps", "metadata", "__name__", "__doc__"],
    },
    {
        "topic": "Python",
        "difficulty": "beginner",
        "question_text": "Why is using a mutable default argument like `def add_item(x, items=[]):` risky in Python, and how do you fix it?",
        "ideal_answer_summary": (
            "Default argument expressions are evaluated once at function definition time, not on each call, so every call shares the same list instance. "
            "The standard fix is setting `items=None` as the default and initializing `if items is None: items = []` inside the function body."
        ),
        "key_concepts": ["definition time", "shared", "none", "mutable", "initialize"],
    },
    # SQL
    {
        "topic": "SQL",
        "difficulty": "beginner",
        "question_text": "Explain the difference between `INNER JOIN`, `LEFT JOIN`, and `WHERE` vs `ON` filtering.",
        "ideal_answer_summary": (
            "`INNER JOIN` returns only rows matching in both tables, while `LEFT JOIN` preserves all rows from the left table and fills unmatched right columns with NULL. "
            "Conditions in `ON` control how rows are matched during the join, whereas conditions in `WHERE` filter the final joined result—filtering a right-table column in `WHERE` can inadvertently turn a `LEFT JOIN` into an inner join."
        ),
        "key_concepts": ["inner join", "left join", "null", "on", "where", "matching"],
    },
    {
        "topic": "SQL",
        "difficulty": "intermediate",
        "question_text": "How do database B-Tree indexes speed up SELECT queries, and what trade-offs do they introduce?",
        "ideal_answer_summary": (
            "B-Tree indexes maintain sorted key pointers so lookups, range scans, and ORDER BY operations avoid full table scans and run in logarithmic time. "
            "The trade-offs are extra disk/memory storage and slower INSERT, UPDATE, and DELETE writes because indexes must be updated on every mutation."
        ),
        "key_concepts": ["b-tree", "full table scan", "logarithmic", "range", "write", "insert", "storage"],
    },
    {
        "topic": "SQL",
        "difficulty": "intermediate",
        "question_text": "What is the difference between `RANK()`, `DENSE_RANK()`, and `ROW_NUMBER()` window functions?",
        "ideal_answer_summary": (
            "`ROW_NUMBER()` assigns a unique sequential integer to every row even on ties. "
            "`RANK()` gives tied rows the same rank and leaves gaps (e.g., 1, 1, 3), while `DENSE_RANK()` gives tied rows the same rank without gaps (e.g., 1, 1, 2)."
        ),
        "key_concepts": ["window", "ties", "gap", "unique", "rank", "dense_rank", "row_number"],
    },
    {
        "topic": "SQL",
        "difficulty": "advanced",
        "question_text": "How would you diagnose and optimize a slow SQL query in production?",
        "ideal_answer_summary": (
            "Start with `EXPLAIN` / `EXPLAIN ANALYZE` to inspect the query execution plan for sequential scans, expensive joins, or high row estimates. "
            "Optimize by adding selective composite indexes on filter/join columns, avoiding `SELECT *` or non-sargable functions on indexed columns, and paginating large result sets."
        ),
        "key_concepts": ["explain", "execution plan", "sequential scan", "composite index", "select", "sargable"],
    },
    # Machine Learning
    {
        "topic": "Machine Learning",
        "difficulty": "beginner",
        "question_text": "What is the bias-variance trade-off, and how do underfitting and overfitting relate to it?",
        "ideal_answer_summary": (
            "Bias is error from overly simplistic model assumptions, causing underfitting on both training and test data. "
            "Variance is sensitivity to noise in the training set, causing overfitting where training accuracy is high but generalization suffers. "
            "Balancing model complexity, regularization, and cross-validation minimizes total generalization error."
        ),
        "key_concepts": ["bias", "variance", "underfitting", "overfitting", "generalization", "regularization"],
    },
    {
        "topic": "Machine Learning",
        "difficulty": "intermediate",
        "question_text": "Why is accuracy misleading on imbalanced classification datasets, and which metrics should you use instead?",
        "ideal_answer_summary": (
            "When one class dominates (e.g., 99% negative), predicting the majority class yields 99% accuracy while missing all positive cases. "
            "Instead, evaluate Precision, Recall, F1-score, and Precision-Recall AUC (PR-AUC) or ROC-AUC depending on false-positive vs false-negative costs."
        ),
        "key_concepts": ["imbalanced", "majority", "precision", "recall", "f1", "roc-auc", "pr-auc"],
    },
    {
        "topic": "Machine Learning",
        "difficulty": "intermediate",
        "question_text": "What is data leakage in an ML pipeline, and how do `scikit-learn` Pipelines prevent it?",
        "ideal_answer_summary": (
            "Data leakage happens when information from the validation or test set influences training—such as fitting a scaler or imputer on the entire dataset before splitting. "
            "Using `Pipeline` inside cross-validation ensures transformations like scaling and encoding are fit strictly on training folds and only transformed on validation/test folds."
        ),
        "key_concepts": ["leakage", "test set", "scaler", "split", "pipeline", "cross-validation", "fit"],
    },
    {
        "topic": "Machine Learning",
        "difficulty": "advanced",
        "question_text": "Compare TF-IDF vectorization with dense neural embeddings for semantic matching and career recommendation.",
        "ideal_answer_summary": (
            "TF-IDF creates sparse keyword-weighted vectors that are fast, interpretable, and strong on exact terminology overlap, though they miss synonyms. "
            "Dense embeddings capture semantic meaning and synonyms across context at higher compute cost; hybrid systems often combine exact skill matching with TF-IDF or embeddings."
        ),
        "key_concepts": ["sparse", "dense", "synonyms", "interpretable", "cosine", "semantic", "hybrid"],
    },
    # DSA
    {
        "topic": "DSA",
        "difficulty": "beginner",
        "question_text": "Compare arrays (dynamic arrays) and linked lists in terms of random access, insertions, and cache locality.",
        "ideal_answer_summary": (
            "Arrays provide O(1) random index access and strong CPU cache locality because memory is contiguous, while middle insertions/deletions cost O(n) due to shifting. "
            "Linked lists allow O(1) insertion/deletion given a node pointer without resizing, but require O(n) traversal for access and have poorer cache locality."
        ),
        "key_concepts": ["contiguous", "o(1)", "o(n)", "cache", "random access", "pointer", "shift"],
    },
    {
        "topic": "DSA",
        "difficulty": "intermediate",
        "question_text": "How would you design an LRU (Least Recently Used) Cache supporting O(1) `get` and `put` operations?",
        "ideal_answer_summary": (
            "Combine a hash map (key to node pointer) with a doubly linked list ordered from most recently used to least recently used. "
            "On `get` or `put`, look up the node in O(1) via the hash map and move it to the head; when capacity is exceeded, evict the tail node in O(1)."
        ),
        "key_concepts": ["hash map", "doubly linked list", "o(1)", "evict", "head", "tail"],
    },
    {
        "topic": "DSA",
        "difficulty": "intermediate",
        "question_text": "When would you choose BFS over DFS on a graph, and how do their space complexities compare?",
        "ideal_answer_summary": (
            "Use BFS with a queue to find shortest paths in unweighted graphs or explore level by level; BFS space depends on the maximum width of a level (O(V)). "
            "Use DFS with recursion or a stack for cycle detection, topological sorting, or connected components; DFS space depends on maximum depth (O(h) or O(V))."
        ),
        "key_concepts": ["queue", "shortest path", "unweighted", "stack", "topological", "cycle", "space"],
    },
    {
        "topic": "DSA",
        "difficulty": "advanced",
        "question_text": "Explain the two-pointer / sliding window pattern and when it reduces an O(n^2) solution to O(n).",
        "ideal_answer_summary": (
            "Sliding window maintains a contiguous subarray or substring range `[left, right]` with a running invariant (such as sum or character counts). "
            "Because both pointers only move forward across the array when the condition is monotonic, each element is processed at most twice, yielding O(n) time."
        ),
        "key_concepts": ["contiguous", "left", "right", "monotonic", "o(n)", "invariant", "window"],
    },
    # Backend & REST APIs
    {
        "topic": "Backend & REST APIs",
        "difficulty": "beginner",
        "question_text": "What makes a REST API stateless, and what is the difference between PUT, PATCH, and POST?",
        "ideal_answer_summary": (
            "Statelessness means every request carries all authentication and context needed (such as a JWT Bearer token) without relying on server-side session memory. "
            "POST creates a new resource (non-idempotent), PUT replaces an entire resource (idempotent), and PATCH applies partial updates."
        ),
        "key_concepts": ["stateless", "jwt", "idempotent", "post", "put", "patch", "partial"],
    },
    {
        "topic": "Backend & REST APIs",
        "difficulty": "intermediate",
        "question_text": "How do you secure JWT authentication and prevent common vulnerabilities in a web backend?",
        "ideal_answer_summary": (
            "Use strong secret keys from environment variables, hash passwords with bcrypt/Argon2, set short token expirations, enforce HTTPS, and validate role-based access (RBAC) on every endpoint. "
            "Never expose sensitive claims or secrets in payloads, and store reset/refresh tokens hashed in the database with single-use expiration."
        ),
        "key_concepts": ["bcrypt", "expiration", "https", "rbac", "secret", "hash", "validation"],
    },
    {
        "topic": "Backend & REST APIs",
        "difficulty": "advanced",
        "question_text": "How would you design rate limiting and idempotency for a high-traffic API endpoint?",
        "ideal_answer_summary": (
            "Use Redis atomic counters or token-bucket / sliding-window algorithms keyed by user ID or IP to enforce rate limits and return HTTP 429 with Retry-After headers. "
            "For idempotency on mutations, require an `Idempotency-Key` header stored with the response payload so retries return the original result without duplicating side effects."
        ),
        "key_concepts": ["redis", "token bucket", "429", "idempotency-key", "retry", "duplicate"],
    },
    # Web & React
    {
        "topic": "Web & React",
        "difficulty": "beginner",
        "question_text": "Explain what `useEffect` does in React and why the dependency array is critical.",
        "ideal_answer_summary": (
            "`useEffect` synchronizes a component with external systems such as API requests, timers, or subscriptions after render. "
            "The dependency array controls when the effect re-runs: `[]` runs once on mount, listed values re-run when they change, and returning a cleanup function prevents memory leaks or stale updates."
        ),
        "key_concepts": ["mount", "dependency array", "cleanup", "re-render", "api", "stale"],
    },
    {
        "topic": "Web & React",
        "difficulty": "intermediate",
        "question_text": "Why should React list items use stable unique `key` props instead of array indices?",
        "ideal_answer_summary": (
            "React uses `key` during reconciliation to match elements across renders. "
            "Using array indices breaks state and DOM identity when items are inserted, deleted, or reordered, whereas stable unique IDs preserve component state and avoid unnecessary re-renders."
        ),
        "key_concepts": ["reconciliation", "identity", "reorder", "state", "unique", "index"],
    },
    {
        "topic": "Web & React",
        "difficulty": "intermediate",
        "question_text": "How do `useMemo` and `useCallback` differ, and when should you avoid overusing them?",
        "ideal_answer_summary": (
            "`useMemo` memoizes a computed value between renders while `useCallback` memoizes a function reference to keep child props or effect dependencies stable. "
            "Avoid wrapping trivial calculations because memoization itself adds memory and comparison overhead."
        ),
        "key_concepts": ["memoize", "value", "reference", "dependencies", "overhead", "re-render"],
    },
    # HR & Behavioral
    {
        "topic": "HR & Behavioral",
        "difficulty": "beginner",
        "question_text": "Tell me about a challenging technical bug or project obstacle you solved using the STAR method.",
        "ideal_answer_summary": (
            "Structure your answer clearly with Situation (project context), Task (what needed fixing), Action (systematic debugging, testing, or collaboration steps you personally took), and Result (measurable outcome or lesson learned)."
        ),
        "key_concepts": ["situation", "task", "action", "result", "debug", "outcome", "learned"],
    },
    {
        "topic": "HR & Behavioral",
        "difficulty": "intermediate",
        "question_text": "Describe a time you received critical feedback on your code or design and how you responded.",
        "ideal_answer_summary": (
            "Explain the context objectively without defensiveness, how you listened and clarified the reviewer's concern, the specific refactoring or tests you applied, and how it improved maintainability or team quality."
        ),
        "key_concepts": ["feedback", "listen", "refactor", "quality", "collaborate", "improve"],
    },
    {
        "topic": "HR & Behavioral",
        "difficulty": "intermediate",
        "question_text": "How do you prioritize tasks when multiple project deadlines or feature requests compete for your time?",
        "ideal_answer_summary": (
            "Assess impact, urgency, and dependencies first, communicate trade-offs early with stakeholders, break large deliverables into testable milestones, and focus on unblocking critical-path work."
        ),
        "key_concepts": ["impact", "urgency", "dependencies", "communicate", "milestones", "trade-off"],
    },
]

SKILL_TO_TOPIC_MAP = {
    "Python": "Python",
    "FastAPI": "Backend & REST APIs",
    "REST APIs": "Backend & REST APIs",
    "Docker": "Backend & REST APIs",
    "SQL": "SQL",
    "Machine Learning": "Machine Learning",
    "Deep Learning": "Machine Learning",
    "Natural Language Processing": "Machine Learning",
    "Model Evaluation": "Machine Learning",
    "Pandas": "Machine Learning",
    "Data Structures & Algorithms": "DSA",
    "React": "Web & React",
    "JavaScript": "Web & React",
    "TypeScript": "Web & React",
    "HTML & CSS": "Web & React",
}


def _select_questions(
    topic: str,
    difficulty: str,
    count: int,
    profile: StudentProfile,
    db: Session,
    job_role_id: Optional[int],
) -> List[Dict]:
    """Select curated technical/behavioral questions tailored to topic, role, and difficulty."""
    pool: List[Dict] = []

    if topic == "Role-Targeted Mix":
        target_topics = []
        if job_role_id is not None:
            reqs = db.query(JobRequirement).filter(JobRequirement.job_role_id == job_role_id).all()
            for req in reqs:
                sk = db.query(Skill).filter(Skill.id == req.skill_id).first()
                if sk and sk.name in SKILL_TO_TOPIC_MAP:
                    mapped = SKILL_TO_TOPIC_MAP[sk.name]
                    if mapped not in target_topics:
                        target_topics.append(mapped)

            # Pull company sample questions linked to this role if available
            comps = (
                db.query(CompanyRequirement)
                .filter(CompanyRequirement.job_role_id == job_role_id)
                .all()
            )
            for comp in comps:
                for q_text in comp.sample_questions or []:
                    pool.append(
                        {
                            "topic": comp.company_name,
                            "difficulty": difficulty,
                            "question_text": f"[{comp.company_name} Prep] {q_text}",
                            "ideal_answer_summary": (
                                f"For {comp.company_name} ({comp.role_title}), provide a structured answer "
                                "covering core algorithms/architecture, edge cases, complexity or trade-offs, and a concrete example."
                            ),
                            "key_concepts": ["complexity", "trade-off", "edge case", "example", "architecture", "design"],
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

    # Prioritize matching difficulty first, then adjacent difficulties
    exact_diff = [q for q in pool if q["difficulty"] == difficulty]
    other_diff = [q for q in pool if q["difficulty"] != difficulty]
    ordered = exact_diff + other_diff

    # Deduplicate by question_text while preserving order
    seen = set()
    selected = []
    for q in ordered:
        if q["question_text"] not in seen:
            seen.add(q["question_text"])
            selected.append(q)
        if len(selected) >= count:
            break

    # Backfill from general bank if needed
    if len(selected) < count:
        for q in QUESTION_BANK:
            if q["question_text"] not in seen:
                seen.add(q["question_text"])
                selected.append(q)
            if len(selected) >= count:
                break

    return selected


def _evaluate_answer(
    student_answer: str,
    ideal_answer_summary: str,
    key_concepts: List[str],
) -> Tuple[float, str]:
    """Evaluate a student's answer using TF-IDF similarity, concept coverage, and depth."""
    cleaned = student_answer.strip()
    words = re.findall(r"[a-zA-Z0-9_+#.-]+", cleaned.lower())
    word_count = len(words)

    if word_count < 4 or cleaned.lower() in {"idk", "i don't know", "dont know", "na", "none", "skip"}:
        return (
            15.0,
            "Your response is too brief to demonstrate technical depth. "
            f"Try structuring your explanation around key concepts such as: {', '.join(key_concepts[:4])}.",
        )

    lower_ans = cleaned.lower()
    matched_concepts = [c for c in key_concepts if c.lower() in lower_ans]
    missed_concepts = [c for c in key_concepts if c.lower() not in lower_ans]
    concept_ratio = len(matched_concepts) / max(len(key_concepts), 1)

    try:
        vectorizer = TfidfVectorizer(stop_words="english")
        matrix = vectorizer.fit_transform([cleaned, ideal_answer_summary])
        sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
    except ValueError:
        sim = 0.0

    # Length / explanation depth bonus (up to 20 points around 35+ words)
    depth_score = min(20.0, (word_count / 35.0) * 20.0)
    semantic_points = min(40.0, sim * 68.0)
    concept_points = min(40.0, concept_ratio * 55.0)

    total_score = round(min(100.0, max(20.0, depth_score + semantic_points + concept_points)), 1)

    if total_score >= 78.0:
        tier = "Strong answer."
    elif total_score >= 55.0:
        tier = "Solid foundation."
    else:
        tier = "Partial answer — needs stronger technical specificity."

    parts = [tier]
    if matched_concepts:
        parts.append(f"Covered key ideas: {', '.join(matched_concepts[:4])}.")
    if missed_concepts:
        parts.append(f"Consider adding: {', '.join(missed_concepts[:3])}.")
    if word_count < 20:
        parts.append("Elaborate with a concrete example or complexity/trade-off note for a stronger response.")

    return total_score, " ".join(parts)


def _serialize_question(fb: InterviewFeedback, idx: int) -> Dict:
    is_answered = fb.student_answer is not None
    return {
        "id": fb.id,
        "question_number": idx,
        "question_text": fb.question_text,
        "student_answer": fb.student_answer,
        "ai_feedback": fb.ai_feedback if is_answered else None,
        "ideal_answer_summary": fb.ideal_answer_summary if is_answered else None,
        "score": float(fb.score) if is_answered else None,
        "is_answered": is_answered,
    }


def _serialize_session_summary(session: InterviewSession) -> Dict:
    items = session.feedback_items or []
    answered_count = sum(1 for item in items if item.student_answer is not None)
    return {
        "id": session.id,
        "job_role_id": session.job_role_id,
        "topic": session.topic,
        "difficulty": session.difficulty,
        "questions_count": session.questions_count,
        "answered_count": answered_count,
        "overall_score": float(session.overall_score),
        "status": session.status,
        "started_at": session.started_at,
        "completed_at": session.completed_at,
    }


def _serialize_session_detail(session: InterviewSession) -> Dict:
    items = sorted(session.feedback_items or [], key=lambda x: x.id)
    summary = _serialize_session_summary(session)
    summary["questions"] = [
        _serialize_question(fb, idx + 1) for idx, fb in enumerate(items)
    ]
    return summary


def get_interview_topics_and_history(profile: StudentProfile, db: Session) -> Dict:
    """Return available interview tracks, difficulties, and the student's past sessions."""
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.student_id == profile.id)
        .order_by(InterviewSession.started_at.desc(), InterviewSession.id.desc())
        .limit(15)
        .all()
    )
    return {
        "topics": INTERVIEW_TOPICS,
        "difficulties": ["beginner", "intermediate", "advanced"],
        "sessions": [_serialize_session_summary(s) for s in sessions],
    }


def start_interview_session(
    profile: StudentProfile,
    db: Session,
    topic: str,
    difficulty: str = "intermediate",
    job_role_id: Optional[int] = None,
    questions_count: int = 5,
) -> Dict:
    """Create a new AI mock interview session with tailored questions."""
    if job_role_id is not None:
        role = (
            db.query(JobRole)
            .filter(JobRole.id == job_role_id, JobRole.is_active.is_(True))
            .first()
        )
        if role is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Target job role not found.",
            )

    selected = _select_questions(
        topic=topic,
        difficulty=difficulty,
        count=questions_count,
        profile=profile,
        db=db,
        job_role_id=job_role_id,
    )

    session = InterviewSession(
        student_id=profile.id,
        job_role_id=job_role_id,
        topic=topic,
        difficulty=difficulty,
        questions_count=len(selected),
        overall_score=Decimal("0.00"),
        status="in_progress",
    )
    db.add(session)
    db.flush()

    for q in selected:
        db.add(
            InterviewFeedback(
                session_id=session.id,
                question_text=q["question_text"],
                ideal_answer_summary=q["ideal_answer_summary"],
                score=Decimal("0.00"),
            )
        )

    db.commit()
    db.refresh(session)
    return _serialize_session_detail(session)


def get_interview_session_detail(
    profile: StudentProfile,
    db: Session,
    session_id: int,
) -> Dict:
    """Fetch a single interview session owned by the student."""
    session = (
        db.query(InterviewSession)
        .filter(
            InterviewSession.id == session_id,
            InterviewSession.student_id == profile.id,
        )
        .first()
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview session not found.",
        )
    return _serialize_session_detail(session)


def submit_interview_answer(
    profile: StudentProfile,
    db: Session,
    session_id: int,
    question_id: int,
    student_answer: str,
) -> Dict:
    """Evaluate a student's interview response, persist feedback, and update session score."""
    session = (
        db.query(InterviewSession)
        .filter(
            InterviewSession.id == session_id,
            InterviewSession.student_id == profile.id,
        )
        .first()
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview session not found.",
        )

    items = sorted(session.feedback_items or [], key=lambda x: x.id)
    target_idx = next((i for i, fb in enumerate(items) if fb.id == question_id), None)
    if target_idx is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview question not found in this session.",
        )

    fb = items[target_idx]
    bank_match = next(
        (q for q in QUESTION_BANK if q["question_text"] == fb.question_text),
        None,
    )
    key_concepts = (
        bank_match["key_concepts"]
        if bank_match
        else [w for w in re.findall(r"[a-zA-Z]{4,}", fb.ideal_answer_summary or "")[:6]]
    )

    score, feedback_text = _evaluate_answer(
        student_answer=student_answer,
        ideal_answer_summary=fb.ideal_answer_summary or "",
        key_concepts=key_concepts,
    )

    fb.student_answer = student_answer.strip()
    fb.ai_feedback = feedback_text
    fb.score = Decimal(f"{score:.2f}")

    answered_items = [item for item in items if item.student_answer is not None]
    avg_score = (
        round(sum(float(item.score) for item in answered_items) / len(answered_items), 1)
        if answered_items
        else 0.0
    )
    session.overall_score = Decimal(f"{avg_score:.2f}")
    if len(answered_items) >= len(items):
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(fb)
    db.refresh(session)

    return {
        "question": _serialize_question(fb, target_idx + 1),
        "session_overall_score": float(session.overall_score),
        "session_status": session.status,
        "answered_count": len(answered_items),
        "questions_count": session.questions_count,
    }
