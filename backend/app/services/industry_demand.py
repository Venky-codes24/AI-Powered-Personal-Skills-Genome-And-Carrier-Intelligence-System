"""Configurable Industry Job Market Demand Analyzer (Sample Demonstration Dataset)."""
from collections import Counter
from typing import Dict, List, Optional

SAMPLE_JOB_MARKET_DATASET: List[Dict] = [
    {
        "id": 1,
        "role": "AI/ML Engineer",
        "company": "Microsoft",
        "industry": "Cloud & AI",
        "location": "Hyderabad",
        "experience_level": "entry",
        "languages": ["Python", "SQL"],
        "frameworks": ["PyTorch", "Scikit-learn", "FastAPI"],
        "ai_ml_tech": ["Natural Language Processing", "Deep Learning", "Model Evaluation"],
        "emerging_skills": ["LLM Integration", "RAG Pipelines", "Vector Databases"],
        "certifications": ["Microsoft Certified: Azure AI Engineer", "DeepLearning.AI ML Specialization"],
    },
    {
        "id": 2,
        "role": "Python Developer",
        "company": "TCS Digital",
        "industry": "IT Services",
        "location": "Bengaluru",
        "experience_level": "entry",
        "languages": ["Python", "SQL"],
        "frameworks": ["FastAPI", "Django", "Pytest"],
        "ai_ml_tech": ["Data Analysis"],
        "emerging_skills": ["Docker", "AsyncIO", "OpenAPI"],
        "certifications": ["PCAP Certified Associate in Python", "AWS Cloud Practitioner"],
    },
    {
        "id": 3,
        "role": "Data Scientist",
        "company": "Amazon",
        "industry": "E-Commerce & Cloud",
        "location": "Bengaluru",
        "experience_level": "junior",
        "languages": ["Python", "SQL"],
        "frameworks": ["Scikit-learn", "Pandas", "NumPy"],
        "ai_ml_tech": ["Machine Learning", "Model Evaluation", "Data Preprocessing"],
        "emerging_skills": ["MLOps", "Feature Stores", "A/B Experimentation"],
        "certifications": ["AWS Certified Machine Learning - Specialty"],
    },
    {
        "id": 4,
        "role": "Full Stack Developer",
        "company": "Razorpay",
        "industry": "FinTech",
        "location": "Bengaluru",
        "experience_level": "entry",
        "languages": ["JavaScript", "TypeScript", "SQL"],
        "frameworks": ["React", "Node.js", "Tailwind CSS"],
        "ai_ml_tech": [],
        "emerging_skills": ["Next.js", "Docker", "API Security"],
        "certifications": ["Meta Front-End Developer Certificate"],
    },
    {
        "id": 5,
        "role": "Data Analyst",
        "company": "Flipkart",
        "industry": "E-Commerce",
        "location": "Bengaluru",
        "experience_level": "entry",
        "languages": ["SQL", "Python"],
        "frameworks": ["Pandas", "NumPy", "Power BI"],
        "ai_ml_tech": ["Data Analysis", "Data Preprocessing"],
        "emerging_skills": ["dbt", "Automated BI Dashboards"],
        "certifications": ["Google Data Analytics Professional Certificate"],
    },
    {
        "id": 6,
        "role": "Backend Developer",
        "company": "Zoho",
        "industry": "SaaS",
        "location": "Chennai",
        "experience_level": "entry",
        "languages": ["Python", "Java", "SQL"],
        "frameworks": ["FastAPI", "Spring Boot", "REST APIs"],
        "ai_ml_tech": [],
        "emerging_skills": ["Microservices", "Redis Caching", "Docker"],
        "certifications": ["Oracle Java / SQL Foundations"],
    },
    {
        "id": 7,
        "role": "AI/ML Engineer",
        "company": "Google",
        "industry": "Big Tech",
        "location": "Bengaluru",
        "experience_level": "mid",
        "languages": ["Python", "C++", "SQL"],
        "frameworks": ["PyTorch", "TensorFlow", "Scikit-learn"],
        "ai_ml_tech": ["Deep Learning", "Natural Language Processing", "Computer Vision"],
        "emerging_skills": ["Multimodal Models", "Model Quantization", "Kubernetes"],
        "certifications": ["Google Professional Machine Learning Engineer"],
    },
    {
        "id": 8,
        "role": "Software Developer",
        "company": "Infosys Specialist",
        "industry": "IT Services",
        "location": "Pune",
        "experience_level": "entry",
        "languages": ["Python", "Java", "JavaScript", "SQL"],
        "frameworks": ["React", "FastAPI", "Git"],
        "ai_ml_tech": ["Machine Learning"],
        "emerging_skills": ["CI/CD Pipelines", "Cloud-Native APIs"],
        "certifications": ["AWS Developer Associate"],
    },
]


def analyze_industry_demand(
    role: Optional[str] = None,
    company: Optional[str] = None,
    industry: Optional[str] = None,
    location: Optional[str] = None,
    experience_level: Optional[str] = None,
) -> Dict:
    """Aggregate demanded languages, frameworks, AI/ML tech, emerging skills, and certs from dataset."""
    filtered = SAMPLE_JOB_MARKET_DATASET
    if role:
        filtered = [j for j in filtered if role.lower() in j["role"].lower()]
    if company:
        filtered = [j for j in filtered if company.lower() in j["company"].lower()]
    if industry:
        filtered = [j for j in filtered if industry.lower() in j["industry"].lower()]
    if location:
        filtered = [j for j in filtered if location.lower() in j["location"].lower()]
    if experience_level:
        filtered = [j for j in filtered if experience_level.lower() == j["experience_level"].lower()]

    lang_counts: Counter = Counter()
    fw_counts: Counter = Counter()
    ai_counts: Counter = Counter()
    em_counts: Counter = Counter()
    cert_counts: Counter = Counter()

    for job in filtered:
        lang_counts.update(job["languages"])
        fw_counts.update(job["frameworks"])
        ai_counts.update(job["ai_ml_tech"])
        em_counts.update(job["emerging_skills"])
        cert_counts.update(job["certifications"])

    def to_ranked_list(counter: Counter) -> List[Dict]:
        total = max(len(filtered), 1)
        return [
            {
                "name": name,
                "mentions": count,
                "demand_share_pct": round((count / total) * 100.0, 1),
            }
            for name, count in counter.most_common(10)
        ]

    return {
        "is_sample_dataset": True,
        "dataset_notice": (
            "Sample Demonstration Dataset: Live external job-board APIs are not connected; "
            "the analytics below reflect the configured sample industry job postings dataset."
        ),
        "total_postings_matched": len(filtered),
        "available_filters": {
            "roles": sorted({j["role"] for j in SAMPLE_JOB_MARKET_DATASET}),
            "companies": sorted({j["company"] for j in SAMPLE_JOB_MARKET_DATASET}),
            "industries": sorted({j["industry"] for j in SAMPLE_JOB_MARKET_DATASET}),
            "locations": sorted({j["location"] for j in SAMPLE_JOB_MARKET_DATASET}),
            "experience_levels": ["entry", "junior", "mid"],
        },
        "top_languages": to_ranked_list(lang_counts),
        "top_frameworks": to_ranked_list(fw_counts),
        "top_ai_ml_technologies": to_ranked_list(ai_counts),
        "emerging_skills": to_ranked_list(em_counts),
        "requested_certifications": to_ranked_list(cert_counts),
        "postings": filtered,
    }
