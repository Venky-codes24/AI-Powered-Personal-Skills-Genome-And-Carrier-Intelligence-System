"""Dynamic Skill Assessment Generator & Evaluator."""
from typing import Dict, List

DYNAMIC_QUESTION_BANK: List[Dict] = [
    {
        "skill": "Python",
        "difficulty": "beginner",
        "question_type": "mcq",
        "prompt": "Which built-in Python collection guarantees unique elements and O(1) average membership checks?",
        "options": ["list", "tuple", "set", "deque"],
        "correct_answer": "set",
        "explanation": "A Python set uses a hash table internally, preventing duplicates with O(1) average lookup.",
        "marks": 10,
    },
    {
        "skill": "Python",
        "difficulty": "intermediate",
        "question_type": "coding",
        "prompt": "What is the output of `len({x % 3 for x in range(7)})`?",
        "options": ["3", "7", "2", "1"],
        "correct_answer": "3",
        "explanation": "Remainders modulo 3 are {0, 1, 2}, so the set has length 3.",
        "marks": 10,
    },
    {
        "skill": "Python",
        "difficulty": "advanced",
        "question_type": "technical",
        "prompt": "Why does `@functools.wraps(func)` matter when writing custom Python decorators?",
        "options": [
            "It preserves the wrapped function's __name__, __doc__, and introspection metadata",
            "It compiles the decorator into C bytecode",
            "It forces asynchronous execution inside the event loop",
            "It automatically caches every return value",
        ],
        "correct_answer": "It preserves the wrapped function's __name__, __doc__, and introspection metadata",
        "explanation": "functools.wraps copies metadata from the original callable onto the wrapper function.",
        "marks": 10,
    },
    {
        "skill": "SQL",
        "difficulty": "beginner",
        "question_type": "mcq",
        "prompt": "Which SQL clause filters groups after aggregation with GROUP BY?",
        "options": ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
        "correct_answer": "HAVING",
        "explanation": "WHERE filters individual rows before grouping; HAVING filters aggregated groups.",
        "marks": 10,
    },
    {
        "skill": "SQL",
        "difficulty": "intermediate",
        "question_type": "technical",
        "prompt": "What happens if you filter a right-table column in the WHERE clause of a LEFT JOIN?",
        "options": [
            "Unmatched NULL rows are discarded, turning it into an effective INNER JOIN",
            "SQL automatically converts it to a FULL OUTER JOIN",
            "Database indexes are disabled",
            "Duplicate rows are multiplied",
        ],
        "correct_answer": "Unmatched NULL rows are discarded, turning it into an effective INNER JOIN",
        "explanation": "Place right-table filters in the ON clause to preserve unmatched left-table rows.",
        "marks": 10,
    },
    {
        "skill": "Machine Learning",
        "difficulty": "intermediate",
        "question_type": "mcq",
        "prompt": "Why should feature scaling (`StandardScaler`) be placed inside a scikit-learn `Pipeline` during cross-validation?",
        "options": [
            "To prevent validation-fold statistics from leaking into training",
            "To convert labels into one-hot vectors",
            "To double the training dataset size",
            "To eliminate the need for a test split",
        ],
        "correct_answer": "To prevent validation-fold statistics from leaking into training",
        "explanation": "Fitting scalers only on each training fold prevents data leakage.",
        "marks": 10,
    },
    {
        "skill": "React",
        "difficulty": "intermediate",
        "question_type": "mcq",
        "prompt": "Why are array indices discouraged as React `key` props for dynamic lists?",
        "options": [
            "Reordering or deleting items shifts indices and breaks component state reconciliation",
            "React throws a syntax error on numeric keys",
            "Array indices prevent CSS Tailwind classes from applying",
            "Keys are sent to the backend database automatically",
        ],
        "correct_answer": "Reordering or deleting items shifts indices and breaks component state reconciliation",
        "explanation": "Stable unique IDs let React track exact list elements across insertions and sorting.",
        "marks": 10,
    },
]


def generate_skill_assessment(
    skill_name: str, difficulty: str = "intermediate", count: int = 3
) -> Dict:
    """Select/generate skill-specific questions at the requested difficulty."""
    skill_matches = [
        q for q in DYNAMIC_QUESTION_BANK if q["skill"].lower() == skill_name.strip().lower()
    ]
    if not skill_matches:
        skill_matches = list(DYNAMIC_QUESTION_BANK)

    exact = [q for q in skill_matches if q["difficulty"] == difficulty.lower()]
    fallback = [q for q in skill_matches if q["difficulty"] != difficulty.lower()]
    selected = (exact + fallback)[:count]

    return {
        "skill_name": skill_name,
        "difficulty": difficulty,
        "questions": [
            {
                "index": idx + 1,
                "question_type": q["question_type"],
                "difficulty": q["difficulty"],
                "prompt": q["prompt"],
                "options": q["options"],
                "correct_answer": q["correct_answer"],
                "explanation": q["explanation"],
                "marks": q["marks"],
            }
            for idx, q in enumerate(selected)
        ],
    }


def evaluate_assessment_submission(
    questions: List[Dict], answers: Dict[str, str], passing_score: float = 60.0
) -> Dict:
    """Grade submitted answers and compute validated level, confidence, and suggestions."""
    score_obtained = 0.0
    max_score = 0.0
    feedback_items: List[Dict] = []
    weak_topics: List[str] = []

    for q in questions:
        qid = str(q["id"])
        marks = float(q.get("marks", 10))
        max_score += marks
        submitted = answers.get(qid)
        correct = str(q["correct_answer"])
        is_correct = (
            submitted is not None
            and submitted.strip().lower() == correct.strip().lower()
        )
        awarded = marks if is_correct else 0.0
        score_obtained += awarded
        if not is_correct and q.get("explanation"):
            weak_topics.append(q["explanation"])

        feedback_items.append(
            {
                "question_id": q["id"],
                "prompt": q["prompt"],
                "submitted_answer": submitted,
                "correct_answer": correct,
                "is_correct": is_correct,
                "marks_awarded": awarded,
                "max_marks": int(marks),
                "explanation": q.get("explanation"),
            }
        )

    pct = round((score_obtained / max_score) * 100.0, 2) if max_score > 0 else 0.0
    if pct >= 85.0:
        validated_level = "expert"
    elif pct >= 70.0:
        validated_level = "advanced"
    elif pct >= 50.0:
        validated_level = "intermediate"
    else:
        validated_level = "beginner"

    passed = pct >= passing_score
    confidence = round(min(98.0, 60.0 + (pct * 0.35)), 2)

    suggestions: List[str] = []
    if not passed:
        suggestions.append(
            f"Score was {pct:.1f}% (passing threshold {passing_score:.0f}%). Review missed explanations and retake after practice."
        )
    else:
        suggestions.append(
            f"Validated at {validated_level} level! Consider tackling real-world projects or higher-difficulty challenges."
        )
    for note in weak_topics[:3]:
        suggestions.append(f"Review concept: {note}")

    return {
        "score_obtained": score_obtained,
        "max_score": max_score,
        "percentage": pct,
        "passed": passed,
        "validated_level": validated_level,
        "confidence_level": confidence,
        "improvement_suggestions": suggestions,
        "question_feedback": feedback_items,
    }
