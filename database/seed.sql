-- ============================================================================
-- Seed Data for Skill Genome & Career Intelligence System
-- Note: Sample industry roles & skills for demonstration and initial catalog
-- ============================================================================

USE skill_genome_db;

INSERT IGNORE INTO skills (name, slug, category, description, industry_relevance_score, aliases) VALUES
('Python', 'python', 'Programming Languages', 'General-purpose programming language widely used in backend, automation, and AI/ML.', 96.00, '["python3", "py"]'),
('JavaScript', 'javascript', 'Programming Languages', 'Core web programming language for frontend and Node.js ecosystems.', 94.00, '["js", "ecmascript"]'),
('SQL', 'sql', 'Databases', 'Structured Query Language for relational database querying and modeling.', 93.00, '["mysql", "postgresql", "tsql"]'),
('FastAPI', 'fastapi', 'Web Development', 'Modern high-performance Python web framework for building REST APIs.', 86.00, '["fast-api"]'),
('React', 'react', 'Web Development', 'Component-based JavaScript library for building modern user interfaces.', 92.00, '["reactjs", "react.js"]'),
('Machine Learning', 'machine-learning', 'Machine Learning', 'Supervised and unsupervised learning algorithms, feature engineering, and evaluation.', 91.00, '["ml", "scikit-learn", "sklearn"]'),
('Pandas', 'pandas', 'Data Science', 'Python library for tabular data manipulation and analysis.', 88.00, '["pd"]'),
('NumPy', 'numpy', 'Data Science', 'Fundamental Python library for numerical computing and arrays.', 85.00, '["np"]'),
('Deep Learning', 'deep-learning', 'Artificial Intelligence', 'Neural networks, PyTorch, TensorFlow, and representation learning.', 87.00, '["dl", "pytorch", "tensorflow"]'),
('Natural Language Processing', 'nlp', 'Artificial Intelligence', 'Text processing, information extraction, embeddings, and language models.', 86.00, '["nlp", "spacy", "nltk"]'),
('Data Structures & Algorithms', 'dsa', 'Problem Solving', 'Core algorithmic problem solving, complexity analysis, and data structures.', 95.00, '["dsa", "algorithms", "data structures"]'),
('Git', 'git', 'Development Tools', 'Distributed version control and collaborative branching workflows.', 94.00, '["github", "gitlab"]'),
('Docker', 'docker', 'Cloud Computing', 'Containerization platform for packaging and deploying applications.', 84.00, '["containers"]'),
('REST APIs', 'rest-apis', 'Software Development', 'Design and implementation of RESTful web services and HTTP contracts.', 90.00, '["restful", "api design"]');

INSERT IGNORE INTO job_roles (title, slug, category, description, experience_level, avg_demand_index, salary_range) VALUES
('AI/ML Engineer', 'ai-ml-engineer', 'Artificial Intelligence', 'Designs, trains, evaluates, and deploys machine learning and NLP models into production systems.', 'entry', 93.50, '6 - 14 LPA'),
('Python Developer', 'python-developer', 'Backend Engineering', 'Builds scalable backend services, REST APIs, and data pipelines using Python and SQL.', 'entry', 90.00, '5 - 11 LPA'),
('Data Analyst', 'data-analyst', 'Data Science', 'Extracts, cleans, analyzes, and visualizes datasets using SQL, Python, and Pandas to drive decisions.', 'entry', 88.50, '4.5 - 9 LPA'),
('Full Stack Developer', 'full-stack-developer', 'Web Development', 'Develops end-to-end web applications across React frontends, backend APIs, and relational databases.', 'entry', 92.00, '5.5 - 12 LPA'),
('Data Scientist', 'data-scientist', 'Data Science', 'Applies statistical modeling, machine learning, and NLP to solve complex predictive problems.', 'entry', 89.00, '6 - 13 LPA');
