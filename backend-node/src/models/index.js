import { DataTypes, Sequelize } from "sequelize";
import { sequelize } from "../config/database.js";

export function parseJsonField(val, fallback = []) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

export function toNum(val, fallback = 0) {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

export const User = sequelize.define(
  "User",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    full_name: { type: DataTypes.STRING(150), allowNull: false },
    role: {
      type: DataTypes.ENUM("student", "admin", "placement_officer"),
      allowNull: false,
      defaultValue: "student",
    },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "users", timestamps: false }
);

export const PasswordResetToken = sequelize.define(
  "PasswordResetToken",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    used_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "password_reset_tokens", timestamps: false }
);

export const StudentProfile = sequelize.define(
  "StudentProfile",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    phone_number: { type: DataTypes.STRING(30), allowNull: true },
    college_name: { type: DataTypes.STRING(200), allowNull: true },
    department: { type: DataTypes.STRING(120), allowNull: true },
    graduation_year: { type: DataTypes.INTEGER, allowNull: true },
    cgpa: { type: DataTypes.DECIMAL(4, 2), allowNull: true },
    headline: { type: DataTypes.STRING(255), allowNull: true },
    bio: { type: DataTypes.TEXT, allowNull: true },
    career_interests: { type: DataTypes.JSON, allowNull: true },
    preferred_roles: { type: DataTypes.JSON, allowNull: true },
    github_url: { type: DataTypes.STRING(255), allowNull: true },
    linkedin_url: { type: DataTypes.STRING(255), allowNull: true },
    portfolio_url: { type: DataTypes.STRING(255), allowNull: true },
    overall_genome_score: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    placement_readiness_score: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "student_profiles", timestamps: false }
);

export const AcademicDetail = sequelize.define(
  "AcademicDetail",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    degree: { type: DataTypes.STRING(120), allowNull: false },
    institution: { type: DataTypes.STRING(200), allowNull: false },
    field_of_study: { type: DataTypes.STRING(150), allowNull: true },
    start_year: { type: DataTypes.INTEGER, allowNull: true },
    end_year: { type: DataTypes.INTEGER, allowNull: true },
    grade_or_cgpa: { type: DataTypes.STRING(30), allowNull: true },
    is_current: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "academic_details", timestamps: false }
);

export const Project = sequelize.define(
  "Project",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    tech_stack: { type: DataTypes.JSON, allowNull: true },
    role_played: { type: DataTypes.STRING(120), allowNull: true },
    project_url: { type: DataTypes.STRING(255), allowNull: true },
    repo_url: { type: DataTypes.STRING(255), allowNull: true },
    start_date: { type: DataTypes.DATEONLY, allowNull: true },
    end_date: { type: DataTypes.DATEONLY, allowNull: true },
    is_ongoing: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "projects", timestamps: false }
);

export const Internship = sequelize.define(
  "Internship",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    company_name: { type: DataTypes.STRING(200), allowNull: false },
    role_title: { type: DataTypes.STRING(150), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    technologies_used: { type: DataTypes.JSON, allowNull: true },
    location: { type: DataTypes.STRING(120), allowNull: true },
    start_date: { type: DataTypes.DATEONLY, allowNull: true },
    end_date: { type: DataTypes.DATEONLY, allowNull: true },
    is_current: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "internships", timestamps: false }
);

export const Certification = sequelize.define(
  "Certification",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    issuing_organization: { type: DataTypes.STRING(200), allowNull: false },
    credential_id: { type: DataTypes.STRING(120), allowNull: true },
    credential_url: { type: DataTypes.STRING(255), allowNull: true },
    issue_date: { type: DataTypes.DATEONLY, allowNull: true },
    expiry_date: { type: DataTypes.DATEONLY, allowNull: true },
    related_skills: { type: DataTypes.JSON, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "certifications", timestamps: false }
);

export const Skill = sequelize.define(
  "Skill",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    slug: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    category: { type: DataTypes.STRING(80), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    industry_relevance_score: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 50.0,
    },
    aliases: { type: DataTypes.JSON, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "skills", timestamps: false }
);

export const StudentSkill = sequelize.define(
  "StudentSkill",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    skill_id: { type: DataTypes.INTEGER, allowNull: false },
    self_reported_level: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "none" },
    validated_level: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "unverified" },
    genome_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    confidence_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    validation_status: {
      type: DataTypes.ENUM("self_reported", "inferred", "partially_verified", "verified"),
      allowNull: false,
      defaultValue: "self_reported",
    },
    is_hidden_skill: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    primary_source: { type: DataTypes.STRING(100), allowNull: true },
    last_evaluated_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  {
    tableName: "student_skills",
    timestamps: false,
    indexes: [{ unique: true, fields: ["student_id", "skill_id"] }],
  }
);

export const SkillEvidence = sequelize.define(
  "SkillEvidence",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_skill_id: { type: DataTypes.INTEGER, allowNull: false },
    source_type: { type: DataTypes.STRING(40), allowNull: false },
    source_reference_id: { type: DataTypes.INTEGER, allowNull: true },
    evidence_detail: { type: DataTypes.TEXT, allowNull: false },
    weight_contribution: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    confidence: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    recorded_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "skill_evidence", timestamps: false }
);

export const Resume = sequelize.define(
  "Resume",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    file_name: { type: DataTypes.STRING(255), allowNull: false },
    file_path: { type: DataTypes.STRING(500), allowNull: false },
    file_type: { type: DataTypes.STRING(10), allowNull: false },
    file_size_bytes: { type: DataTypes.BIGINT, allowNull: false },
    raw_text: { type: DataTypes.TEXT, allowNull: true },
    parsed_sections: { type: DataTypes.JSON, allowNull: true },
    is_primary: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    uploaded_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "resumes", timestamps: false }
);

export const ResumeAnalysis = sequelize.define(
  "ResumeAnalysis",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    resume_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    estimated_ats_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    skill_relevance_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    structure_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    education_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    project_quality_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    keyword_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    extracted_skills: { type: DataTypes.JSON, allowNull: true },
    missing_keywords: { type: DataTypes.JSON, allowNull: true },
    missing_sections: { type: DataTypes.JSON, allowNull: true },
    weak_descriptions: { type: DataTypes.JSON, allowNull: true },
    improvement_suggestions: { type: DataTypes.JSON, allowNull: true },
    scoring_disclaimer: { type: DataTypes.TEXT, allowNull: true },
    analyzed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "resume_analysis", timestamps: false }
);

export const GitHubAccount = sequelize.define(
  "GitHubAccount",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    github_username: { type: DataTypes.STRING(100), allowNull: false },
    profile_url: { type: DataTypes.STRING(255), allowNull: true },
    avatar_url: { type: DataTypes.STRING(255), allowNull: true },
    encrypted_access_token: { type: DataTypes.TEXT, allowNull: true },
    public_repos_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    followers_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    total_stars: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    primary_languages: { type: DataTypes.JSON, allowNull: true },
    consistency_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    complexity_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    analysis_summary: { type: DataTypes.JSON, allowNull: true },
    last_synced_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "github_accounts", timestamps: false }
);

export const GitHubRepository = sequelize.define(
  "GitHubRepository",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    github_account_id: { type: DataTypes.INTEGER, allowNull: false },
    repo_name: { type: DataTypes.STRING(150), allowNull: false },
    full_name: { type: DataTypes.STRING(255), allowNull: false },
    html_url: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    primary_language: { type: DataTypes.STRING(80), allowNull: true },
    languages_breakdown: { type: DataTypes.JSON, allowNull: true },
    topics: { type: DataTypes.JSON, allowNull: true },
    stars_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    forks_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    commits_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    has_tests: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    has_readme: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    complexity_indicator: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "low" },
    repo_pushed_at: { type: DataTypes.DATE, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  {
    tableName: "github_repositories",
    timestamps: false,
    indexes: [{ unique: true, fields: ["github_account_id", "full_name"] }],
  }
);

export const Assessment = sequelize.define(
  "Assessment",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    skill_id: { type: DataTypes.INTEGER, allowNull: true },
    difficulty: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "intermediate" },
    duration_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 20 },
    passing_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 60.0 },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "assessments", timestamps: false }
);

export const Question = sequelize.define(
  "Question",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    assessment_id: { type: DataTypes.INTEGER, allowNull: false },
    question_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "mcq" },
    difficulty: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "intermediate" },
    prompt: { type: DataTypes.TEXT, allowNull: false },
    options: { type: DataTypes.JSON, allowNull: true },
    correct_answer: { type: DataTypes.TEXT, allowNull: false },
    explanation: { type: DataTypes.TEXT, allowNull: true },
    marks: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10 },
  },
  { tableName: "questions", timestamps: false }
);

export const AssessmentResult = sequelize.define(
  "AssessmentResult",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    assessment_id: { type: DataTypes.INTEGER, allowNull: false },
    score_obtained: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    max_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    percentage: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    validated_level: { type: DataTypes.STRING(30), allowNull: false },
    answers_submitted: { type: DataTypes.JSON, allowNull: true },
    feedback_summary: { type: DataTypes.JSON, allowNull: true },
    time_taken_seconds: { type: DataTypes.INTEGER, allowNull: true },
    completed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "assessment_results", timestamps: false }
);

export const JobRole = sequelize.define(
  "JobRole",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    slug: { type: DataTypes.STRING(160), allowNull: false, unique: true },
    category: { type: DataTypes.STRING(100), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    experience_level: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "entry" },
    avg_demand_index: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 75.0 },
    salary_range: { type: DataTypes.STRING(100), allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "job_roles", timestamps: false }
);

export const JobRequirement = sequelize.define(
  "JobRequirement",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    job_role_id: { type: DataTypes.INTEGER, allowNull: false },
    skill_id: { type: DataTypes.INTEGER, allowNull: false },
    importance: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "mandatory" },
    minimum_proficiency: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "intermediate",
    },
    weight: { type: DataTypes.DECIMAL(4, 2), allowNull: false, defaultValue: 1.0 },
  },
  {
    tableName: "job_requirements",
    timestamps: false,
    indexes: [{ unique: true, fields: ["job_role_id", "skill_id"] }],
  }
);

export const SkillGap = sequelize.define(
  "SkillGap",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    job_role_id: { type: DataTypes.INTEGER, allowNull: false },
    skill_id: { type: DataTypes.INTEGER, allowNull: false },
    gap_status: { type: DataTypes.STRING(20), allowNull: false },
    current_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    required_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 60.0 },
    priority: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "medium" },
    actionable_suggestion: { type: DataTypes.TEXT, allowNull: true },
    analyzed_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  {
    tableName: "skill_gaps",
    timestamps: false,
    indexes: [{ unique: true, fields: ["student_id", "job_role_id", "skill_id"] }],
  }
);

export const CareerRecommendation = sequelize.define(
  "CareerRecommendation",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    job_role_id: { type: DataTypes.INTEGER, allowNull: false },
    match_percentage: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    eligibility_status: { type: DataTypes.STRING(30), allowNull: false },
    matching_skills: { type: DataTypes.JSON, allowNull: true },
    missing_skills: { type: DataTypes.JSON, allowNull: true },
    explanation: { type: DataTypes.TEXT, allowNull: false },
    evidence_sources: { type: DataTypes.JSON, allowNull: true },
    improvement_actions: { type: DataTypes.JSON, allowNull: true },
    generated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  {
    tableName: "career_recommendations",
    timestamps: false,
    indexes: [{ unique: true, fields: ["student_id", "job_role_id"] }],
  }
);

export const LearningRoadmap = sequelize.define(
  "LearningRoadmap",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    job_role_id: { type: DataTypes.INTEGER, allowNull: true },
    title: { type: DataTypes.STRING(200), allowNull: false },
    target_role_name: { type: DataTypes.STRING(150), allowNull: false },
    roadmap_steps: { type: DataTypes.JSON, allowNull: false },
    completion_percentage: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "learning_roadmaps", timestamps: false }
);

export const LearningResource = sequelize.define(
  "LearningResource",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    skill_id: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: false },
    resource_type: { type: DataTypes.STRING(40), allowNull: false },
    provider: { type: DataTypes.STRING(120), allowNull: true },
    url: { type: DataTypes.STRING(500), allowNull: true },
    difficulty: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "beginner" },
    estimated_hours: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10 },
    is_free: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "learning_resources", timestamps: false }
);

export const ProgressTracking = sequelize.define(
  "ProgressTracking",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    snapshot_date: { type: DataTypes.DATEONLY, allowNull: false },
    overall_genome_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    validated_skills_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    hidden_skills_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    assessments_completed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    roadmap_progress_pct: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    event_note: { type: DataTypes.STRING(255), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "progress_tracking", timestamps: false }
);

export const InterviewSession = sequelize.define(
  "InterviewSession",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    student_id: { type: DataTypes.INTEGER, allowNull: false },
    job_role_id: { type: DataTypes.INTEGER, allowNull: true },
    topic: { type: DataTypes.STRING(120), allowNull: false },
    difficulty: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "intermediate" },
    questions_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5 },
    overall_score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "in_progress" },
    started_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    completed_at: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: "interview_sessions", timestamps: false }
);

export const InterviewFeedback = sequelize.define(
  "InterviewFeedback",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    session_id: { type: DataTypes.INTEGER, allowNull: false },
    question_text: { type: DataTypes.TEXT, allowNull: false },
    student_answer: { type: DataTypes.TEXT, allowNull: true },
    ideal_answer_summary: { type: DataTypes.TEXT, allowNull: true },
    ai_feedback: { type: DataTypes.TEXT, allowNull: true },
    score: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0.0 },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "interview_feedback", timestamps: false }
);

export const CompanyRequirement = sequelize.define(
  "CompanyRequirement",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_name: { type: DataTypes.STRING(150), allowNull: false },
    job_role_id: { type: DataTypes.INTEGER, allowNull: true },
    role_title: { type: DataTypes.STRING(150), allowNull: false },
    industry: { type: DataTypes.STRING(120), allowNull: true },
    location: { type: DataTypes.STRING(120), allowNull: true },
    min_cgpa: { type: DataTypes.DECIMAL(4, 2), allowNull: false, defaultValue: 0.0 },
    required_skills: { type: DataTypes.JSON, allowNull: false },
    preferred_skills: { type: DataTypes.JSON, allowNull: true },
    eligibility_notes: { type: DataTypes.TEXT, allowNull: true },
    sample_questions: { type: DataTypes.JSON, allowNull: true },
    is_sample_dataset: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "company_requirements", timestamps: false }
);

export const Notification = sequelize.define(
  "Notification",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "system" },
    title: { type: DataTypes.STRING(200), allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    is_read: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    action_url: { type: DataTypes.STRING(255), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "notifications", timestamps: false }
);

export const PlacementReport = sequelize.define(
  "PlacementReport",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    generated_by: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    department_filter: { type: DataTypes.STRING(120), allowNull: true },
    graduation_year_filter: { type: DataTypes.INTEGER, allowNull: true },
    target_role_id: { type: DataTypes.INTEGER, allowNull: true },
    summary_metrics: { type: DataTypes.JSON, allowNull: false },
    student_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    ready_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  },
  { tableName: "placement_reports", timestamps: false }
);

// Associations
User.hasOne(StudentProfile, { foreignKey: "user_id", as: "student_profile", onDelete: "CASCADE" });
StudentProfile.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(PasswordResetToken, {
  foreignKey: "user_id",
  as: "password_reset_tokens",
  onDelete: "CASCADE",
});
PasswordResetToken.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Notification, { foreignKey: "user_id", as: "notifications", onDelete: "CASCADE" });
Notification.belongsTo(User, { foreignKey: "user_id", as: "user" });

StudentProfile.hasMany(AcademicDetail, {
  foreignKey: "student_id",
  as: "academic_details",
  onDelete: "CASCADE",
});
AcademicDetail.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });

StudentProfile.hasMany(Project, { foreignKey: "student_id", as: "projects", onDelete: "CASCADE" });
Project.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });

StudentProfile.hasMany(Internship, {
  foreignKey: "student_id",
  as: "internships",
  onDelete: "CASCADE",
});
Internship.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });

StudentProfile.hasMany(Certification, {
  foreignKey: "student_id",
  as: "certifications",
  onDelete: "CASCADE",
});
Certification.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });

StudentProfile.hasMany(StudentSkill, {
  foreignKey: "student_id",
  as: "student_skills",
  onDelete: "CASCADE",
});
StudentSkill.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });
StudentSkill.belongsTo(Skill, { foreignKey: "skill_id", as: "skill" });

StudentSkill.hasMany(SkillEvidence, {
  foreignKey: "student_skill_id",
  as: "evidence_items",
  onDelete: "CASCADE",
});
SkillEvidence.belongsTo(StudentSkill, { foreignKey: "student_skill_id", as: "student_skill" });

StudentProfile.hasMany(Resume, { foreignKey: "student_id", as: "resumes", onDelete: "CASCADE" });
Resume.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });
Resume.hasOne(ResumeAnalysis, { foreignKey: "resume_id", as: "analysis", onDelete: "CASCADE" });
ResumeAnalysis.belongsTo(Resume, { foreignKey: "resume_id", as: "resume" });

StudentProfile.hasOne(GitHubAccount, {
  foreignKey: "student_id",
  as: "github_account",
  onDelete: "CASCADE",
});
GitHubAccount.belongsTo(StudentProfile, { foreignKey: "student_id", as: "student" });
GitHubAccount.hasMany(GitHubRepository, {
  foreignKey: "github_account_id",
  as: "repositories",
  onDelete: "CASCADE",
});
GitHubRepository.belongsTo(GitHubAccount, {
  foreignKey: "github_account_id",
  as: "github_account",
});

Assessment.belongsTo(Skill, { foreignKey: "skill_id", as: "skill" });
Assessment.hasMany(Question, {
  foreignKey: "assessment_id",
  as: "questions",
  onDelete: "CASCADE",
});
Question.belongsTo(Assessment, { foreignKey: "assessment_id", as: "assessment" });
AssessmentResult.belongsTo(Assessment, { foreignKey: "assessment_id", as: "assessment" });

JobRole.hasMany(JobRequirement, {
  foreignKey: "job_role_id",
  as: "requirements",
  onDelete: "CASCADE",
});
JobRequirement.belongsTo(JobRole, { foreignKey: "job_role_id", as: "job_role" });
JobRequirement.belongsTo(Skill, { foreignKey: "skill_id", as: "skill" });

LearningResource.belongsTo(Skill, { foreignKey: "skill_id", as: "skill" });

InterviewSession.hasMany(InterviewFeedback, {
  foreignKey: "session_id",
  as: "feedback_items",
  onDelete: "CASCADE",
});
InterviewFeedback.belongsTo(InterviewSession, { foreignKey: "session_id", as: "session" });
