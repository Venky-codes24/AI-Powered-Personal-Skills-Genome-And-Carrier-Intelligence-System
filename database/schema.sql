-- ============================================================================
-- AI-Powered Personal Skill Genome and Career Intelligence System
-- Normalized MySQL 8.0+ Database Schema (28 Core Tables)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS skill_genome_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE skill_genome_db;

SET FOREIGN_KEY_CHECKS = 0;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role ENUM('student', 'admin', 'placement_officer') NOT NULL DEFAULT 'student',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_role (role),
    INDEX idx_users_active (is_active)
) ENGINE=InnoDB;

-- 1b. password_reset_tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_password_reset_user (user_id)
) ENGINE=InnoDB;

-- 2. student_profiles
CREATE TABLE IF NOT EXISTS student_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    phone_number VARCHAR(30),
    college_name VARCHAR(200),
    department VARCHAR(120),
    graduation_year INT,
    cgpa DECIMAL(4, 2),
    headline VARCHAR(255),
    bio TEXT,
    career_interests JSON,
    preferred_roles JSON,
    github_url VARCHAR(255),
    linkedin_url VARCHAR(255),
    portfolio_url VARCHAR(255),
    overall_genome_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    placement_readiness_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_student_dept_year (department, graduation_year),
    INDEX idx_student_readiness (placement_readiness_score)
) ENGINE=InnoDB;

-- 3. academic_details
CREATE TABLE IF NOT EXISTS academic_details (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    degree VARCHAR(120) NOT NULL,
    institution VARCHAR(200) NOT NULL,
    field_of_study VARCHAR(150),
    start_year INT,
    end_year INT,
    grade_or_cgpa VARCHAR(30),
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_academic_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_academic_student (student_id)
) ENGINE=InnoDB;

-- 4. skills
CREATE TABLE IF NOT EXISTS skills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(120) NOT NULL UNIQUE,
    category ENUM(
        'Programming Languages',
        'Web Development',
        'Artificial Intelligence',
        'Machine Learning',
        'Data Science',
        'Databases',
        'Cloud Computing',
        'Software Development',
        'Problem Solving',
        'Development Tools'
    ) NOT NULL,
    description TEXT,
    industry_relevance_score DECIMAL(5, 2) NOT NULL DEFAULT 50.00,
    aliases JSON,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_skills_category (category)
) ENGINE=InnoDB;

-- 5. student_skills
CREATE TABLE IF NOT EXISTS student_skills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    skill_id INT NOT NULL,
    self_reported_level ENUM('none', 'beginner', 'intermediate', 'advanced', 'expert') NOT NULL DEFAULT 'none',
    validated_level ENUM('unverified', 'beginner', 'intermediate', 'advanced', 'expert') NOT NULL DEFAULT 'unverified',
    genome_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    confidence_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    validation_status ENUM('self_reported', 'inferred', 'partially_verified', 'verified') NOT NULL DEFAULT 'self_reported',
    is_hidden_skill BOOLEAN NOT NULL DEFAULT FALSE,
    primary_source VARCHAR(100),
    last_evaluated_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_skill (student_id, skill_id),
    CONSTRAINT fk_student_skills_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_skills_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
    INDEX idx_student_skills_status (validation_status),
    INDEX idx_student_skills_hidden (is_hidden_skill)
) ENGINE=InnoDB;

-- 6. github_accounts
CREATE TABLE IF NOT EXISTS github_accounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    github_username VARCHAR(100) NOT NULL,
    profile_url VARCHAR(255),
    avatar_url VARCHAR(255),
    encrypted_access_token TEXT,
    public_repos_count INT NOT NULL DEFAULT 0,
    followers_count INT NOT NULL DEFAULT 0,
    total_stars INT NOT NULL DEFAULT 0,
    primary_languages JSON,
    consistency_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    complexity_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    analysis_summary JSON,
    last_synced_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_github_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_github_username (github_username)
) ENGINE=InnoDB;

-- 7. github_repositories
CREATE TABLE IF NOT EXISTS github_repositories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    github_account_id INT NOT NULL,
    repo_name VARCHAR(150) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    html_url VARCHAR(255) NOT NULL,
    description TEXT,
    primary_language VARCHAR(80),
    languages_breakdown JSON,
    topics JSON,
    stars_count INT NOT NULL DEFAULT 0,
    forks_count INT NOT NULL DEFAULT 0,
    commits_count INT NOT NULL DEFAULT 0,
    has_tests BOOLEAN NOT NULL DEFAULT FALSE,
    has_readme BOOLEAN NOT NULL DEFAULT FALSE,
    complexity_indicator ENUM('low', 'moderate', 'high') NOT NULL DEFAULT 'low',
    repo_pushed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_account_repo (github_account_id, full_name),
    CONSTRAINT fk_repo_github_account FOREIGN KEY (github_account_id) REFERENCES github_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. resumes
CREATE TABLE IF NOT EXISTS resumes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type ENUM('pdf', 'docx') NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    raw_text LONGTEXT,
    parsed_sections JSON,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resumes_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_resumes_student (student_id)
) ENGINE=InnoDB;

-- 9. resume_analysis
CREATE TABLE IF NOT EXISTS resume_analysis (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resume_id INT NOT NULL UNIQUE,
    estimated_ats_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    skill_relevance_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    structure_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    education_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    project_quality_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    keyword_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    extracted_skills JSON,
    missing_keywords JSON,
    missing_sections JSON,
    weak_descriptions JSON,
    improvement_suggestions JSON,
    scoring_disclaimer TEXT,
    analyzed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resume_analysis_resume FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. projects
CREATE TABLE IF NOT EXISTS projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    tech_stack JSON,
    role_played VARCHAR(120),
    project_url VARCHAR(255),
    repo_url VARCHAR(255),
    start_date DATE NULL,
    end_date DATE NULL,
    is_ongoing BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_projects_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_projects_student (student_id)
) ENGINE=InnoDB;

-- 11. internships
CREATE TABLE IF NOT EXISTS internships (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    role_title VARCHAR(150) NOT NULL,
    description TEXT,
    technologies_used JSON,
    location VARCHAR(120),
    start_date DATE NULL,
    end_date DATE NULL,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_internships_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_internships_student (student_id)
) ENGINE=InnoDB;

-- 12. certifications
CREATE TABLE IF NOT EXISTS certifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    issuing_organization VARCHAR(200) NOT NULL,
    credential_id VARCHAR(120),
    credential_url VARCHAR(255),
    issue_date DATE NULL,
    expiry_date DATE NULL,
    related_skills JSON,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_certifications_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_certifications_student (student_id)
) ENGINE=InnoDB;

-- 13. assessments
CREATE TABLE IF NOT EXISTS assessments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    skill_id INT NULL,
    difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'intermediate',
    duration_minutes INT NOT NULL DEFAULT 20,
    passing_score DECIMAL(5, 2) NOT NULL DEFAULT 60.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_assessments_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE SET NULL,
    CONSTRAINT fk_assessments_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_assessments_active (is_active)
) ENGINE=InnoDB;

-- 14. questions
CREATE TABLE IF NOT EXISTS questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assessment_id INT NOT NULL,
    question_type ENUM('mcq', 'coding', 'technical') NOT NULL DEFAULT 'mcq',
    difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'intermediate',
    prompt TEXT NOT NULL,
    options JSON,
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    marks INT NOT NULL DEFAULT 10,
    CONSTRAINT fk_questions_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
    INDEX idx_questions_assessment (assessment_id)
) ENGINE=InnoDB;

-- 15. assessment_results
CREATE TABLE IF NOT EXISTS assessment_results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    assessment_id INT NOT NULL,
    score_obtained DECIMAL(5, 2) NOT NULL,
    max_score DECIMAL(5, 2) NOT NULL,
    percentage DECIMAL(5, 2) NOT NULL,
    validated_level ENUM('beginner', 'intermediate', 'advanced', 'expert') NOT NULL,
    answers_submitted JSON,
    feedback_summary JSON,
    time_taken_seconds INT,
    completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_results_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_results_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
    INDEX idx_results_student_assessment (student_id, assessment_id)
) ENGINE=InnoDB;

-- 16. skill_evidence
CREATE TABLE IF NOT EXISTS skill_evidence (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_skill_id INT NOT NULL,
    source_type ENUM('resume', 'github', 'project', 'internship', 'certification', 'assessment', 'self_declared') NOT NULL,
    source_reference_id INT NULL,
    evidence_detail TEXT NOT NULL,
    weight_contribution DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    confidence DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_evidence_student_skill FOREIGN KEY (student_skill_id) REFERENCES student_skills(id) ON DELETE CASCADE,
    INDEX idx_evidence_source (source_type)
) ENGINE=InnoDB;

-- 17. job_roles
CREATE TABLE IF NOT EXISTS job_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL UNIQUE,
    slug VARCHAR(160) NOT NULL UNIQUE,
    category VARCHAR(100),
    description TEXT,
    experience_level ENUM('entry', 'junior', 'mid', 'senior') NOT NULL DEFAULT 'entry',
    avg_demand_index DECIMAL(5, 2) NOT NULL DEFAULT 75.00,
    salary_range VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 18. job_requirements
CREATE TABLE IF NOT EXISTS job_requirements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_role_id INT NOT NULL,
    skill_id INT NOT NULL,
    importance ENUM('mandatory', 'preferred', 'bonus') NOT NULL DEFAULT 'mandatory',
    minimum_proficiency ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'intermediate',
    weight DECIMAL(4, 2) NOT NULL DEFAULT 1.00,
    UNIQUE KEY uq_role_skill (job_role_id, skill_id),
    CONSTRAINT fk_job_req_role FOREIGN KEY (job_role_id) REFERENCES job_roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_job_req_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 19. skill_gaps
CREATE TABLE IF NOT EXISTS skill_gaps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    job_role_id INT NOT NULL,
    skill_id INT NOT NULL,
    gap_status ENUM('missing', 'weak', 'met') NOT NULL,
    current_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    required_score DECIMAL(5, 2) NOT NULL DEFAULT 60.00,
    priority ENUM('high', 'medium', 'low') NOT NULL DEFAULT 'medium',
    actionable_suggestion TEXT,
    analyzed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_role_skill_gap (student_id, job_role_id, skill_id),
    CONSTRAINT fk_gaps_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_gaps_role FOREIGN KEY (job_role_id) REFERENCES job_roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_gaps_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 20. career_recommendations
CREATE TABLE IF NOT EXISTS career_recommendations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    job_role_id INT NOT NULL,
    match_percentage DECIMAL(5, 2) NOT NULL,
    eligibility_status ENUM('ready', 'near_ready', 'developing') NOT NULL,
    matching_skills JSON,
    missing_skills JSON,
    explanation TEXT NOT NULL,
    evidence_sources JSON,
    improvement_actions JSON,
    generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_career_rec (student_id, job_role_id),
    CONSTRAINT fk_career_rec_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_career_rec_role FOREIGN KEY (job_role_id) REFERENCES job_roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 21. learning_roadmaps
CREATE TABLE IF NOT EXISTS learning_roadmaps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    job_role_id INT NULL,
    title VARCHAR(200) NOT NULL,
    target_role_name VARCHAR(150) NOT NULL,
    roadmap_steps JSON NOT NULL,
    completion_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_roadmaps_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_roadmaps_role FOREIGN KEY (job_role_id) REFERENCES job_roles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 22. learning_resources
CREATE TABLE IF NOT EXISTS learning_resources (
    id INT AUTO_INCREMENT PRIMARY KEY,
    skill_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    resource_type ENUM('course', 'documentation', 'project', 'certification', 'practice') NOT NULL,
    provider VARCHAR(120),
    url VARCHAR(500),
    difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
    estimated_hours INT DEFAULT 10,
    is_free BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resources_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
    INDEX idx_resources_skill (skill_id)
) ENGINE=InnoDB;

-- 23. progress_tracking
CREATE TABLE IF NOT EXISTS progress_tracking (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    snapshot_date DATE NOT NULL,
    overall_genome_score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    validated_skills_count INT NOT NULL DEFAULT 0,
    hidden_skills_count INT NOT NULL DEFAULT 0,
    assessments_completed INT NOT NULL DEFAULT 0,
    roadmap_progress_pct DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    event_note VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_progress_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_progress_student_date (student_id, snapshot_date)
) ENGINE=InnoDB;

-- 24. interview_sessions
CREATE TABLE IF NOT EXISTS interview_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    job_role_id INT NULL,
    topic VARCHAR(120) NOT NULL,
    difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'intermediate',
    questions_count INT NOT NULL DEFAULT 5,
    overall_score DECIMAL(5, 2) DEFAULT 0.00,
    status ENUM('in_progress', 'completed') NOT NULL DEFAULT 'in_progress',
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    CONSTRAINT fk_interview_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_interview_role FOREIGN KEY (job_role_id) REFERENCES job_roles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 25. interview_feedback
CREATE TABLE IF NOT EXISTS interview_feedback (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    question_text TEXT NOT NULL,
    student_answer TEXT,
    ideal_answer_summary TEXT,
    ai_feedback TEXT,
    score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_feedback_session FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 26. company_requirements
CREATE TABLE IF NOT EXISTS company_requirements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_name VARCHAR(150) NOT NULL,
    job_role_id INT NULL,
    role_title VARCHAR(150) NOT NULL,
    industry VARCHAR(120),
    location VARCHAR(120),
    min_cgpa DECIMAL(4, 2) DEFAULT 0.00,
    required_skills JSON NOT NULL,
    preferred_skills JSON,
    eligibility_notes TEXT,
    sample_questions JSON,
    is_sample_dataset BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_company_req_role FOREIGN KEY (job_role_id) REFERENCES job_roles(id) ON DELETE SET NULL,
    INDEX idx_company_name (company_name)
) ENGINE=InnoDB;

-- 27. notifications
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category ENUM('job_alert', 'skill_discovered', 'assessment', 'roadmap', 'system') NOT NULL DEFAULT 'system',
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    action_url VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user_read (user_id, is_read)
) ENGINE=InnoDB;

-- 28. placement_reports
CREATE TABLE IF NOT EXISTS placement_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    generated_by INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    department_filter VARCHAR(120),
    graduation_year_filter INT,
    target_role_id INT NULL,
    summary_metrics JSON NOT NULL,
    student_count INT NOT NULL DEFAULT 0,
    ready_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reports_user FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_reports_role FOREIGN KEY (target_role_id) REFERENCES job_roles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;
