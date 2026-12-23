import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..", "..");

const AI_PORT = 8011;
process.env.NODE_ENV = "test";
process.env.DB_DIALECT = "sqlite";
process.env.SQLITE_STORAGE = ":memory:";
process.env.AI_ENGINE_URL = `http://127.0.0.1:${AI_PORT}`;
process.env.AI_ENGINE_SECRET = "dev-ai-engine-shared-secret-2026";

const { sequelize } = await import("../src/config/database.js");
const { JobRequirement, JobRole, LearningResource, Skill } = await import(
  "../src/models/index.js"
);
const { createApp } = await import("../src/app.js");

let aiProc;
let server;
let baseUrl;
const pythonExe = path.join(ROOT_DIR, "backend", ".venv", "Scripts", "python.exe");
const aiDir = path.join(ROOT_DIR, "ai-engine");

async function waitForHealth(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until timeout
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

before(async () => {
  await sequelize.sync({ force: true });

  const pySkill = await Skill.create({
    name: "Python",
    slug: "python",
    category: "Programming Languages",
    industry_relevance_score: 96.0,
    aliases: ["python"],
  });
  const mlSkill = await Skill.create({
    name: "Machine Learning",
    slug: "machine-learning",
    category: "Machine Learning",
    industry_relevance_score: 91.0,
    aliases: ["ml", "scikit-learn"],
  });
  const role = await JobRole.create({
    title: "AI/ML Engineer",
    slug: "ai-ml-engineer",
    category: "Artificial Intelligence",
    description: "Builds ML & NLP models.",
    experience_level: "entry",
    avg_demand_index: 93.5,
    salary_range: "6 - 14 LPA",
    is_active: true,
  });
  await JobRequirement.bulkCreate([
    {
      job_role_id: role.id,
      skill_id: pySkill.id,
      importance: "mandatory",
      minimum_proficiency: "advanced",
      weight: 1.5,
    },
    {
      job_role_id: role.id,
      skill_id: mlSkill.id,
      importance: "mandatory",
      minimum_proficiency: "intermediate",
      weight: 1.5,
    },
  ]);
  await LearningResource.create({
    skill_id: mlSkill.id,
    title: "Scikit-learn User Guide",
    resource_type: "documentation",
    provider: "Scikit-learn",
    url: "https://scikit-learn.org/stable/user_guide.html",
    difficulty: "intermediate",
    estimated_hours: 12,
    is_free: true,
  });

  aiProc = spawn(
    pythonExe,
    ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(AI_PORT)],
    { cwd: aiDir, stdio: "ignore" }
  );
  await waitForHealth(`http://127.0.0.1:${AI_PORT}/health`);

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await sequelize.close();
  if (aiProc && !aiProc.killed) {
    aiProc.kill();
  }
});

async function api(route, { method = "GET", token = null, body = null } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, text, data: text ? JSON.parse(text) : null };
}

describe("End-to-End Node.js Backend + Python AI Engine Integration", () => {
  it("runs complete student intelligence flow across Node.js and ai-engine", async () => {
    // 1. Register student
    const reg = await api("/api/v1/auth/register", {
      method: "POST",
      body: {
        full_name: "Diya Krishnan",
        email: "diya.e2e@college.edu",
        password: "StrongPassword123",
        department: "CSE AIML",
        graduation_year: 2027,
      },
    });
    assert.equal(reg.status, 201);
    const token = reg.data.access_token;

    // 2. Add project
    const proj = await api("/api/v1/students/me/projects", {
      method: "POST",
      token,
      body: {
        title: "Customer Churn API",
        description: "Trained a Random Forest model using Python, Pandas, and Scikit-learn with FastAPI.",
        tech_stack: ["Python", "Pandas", "Scikit-learn", "FastAPI"],
      },
    });
    assert.equal(proj.status, 201);

    // 3. Upload sample DOCX resume through Node multer -> ai-engine
    const sampleResumePath = path.join(
      ROOT_DIR,
      "backend",
      "uploads",
      "resumes",
      "student_1_6dcae235e0.docx"
    );
    if (fs.existsSync(sampleResumePath)) {
      const form = new FormData();
      const buf = fs.readFileSync(sampleResumePath);
      form.append(
        "file",
        new Blob([buf], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }),
        "sample_resume.docx"
      );
      form.append("target_role", "AI/ML Engineer");

      const upRes = await fetch(`${baseUrl}/api/v1/resumes/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      assert.equal(upRes.status, 201);
      const upData = await upRes.json();
      assert.ok(upData.estimated_ats_score > 0);
      assert.ok(upData.extracted_skills.includes("Python"));

      const latest = await api("/api/v1/resumes/latest", { token });
      assert.equal(latest.status, 200);
      assert.equal(latest.data.resume_id, upData.resume_id);
    }

    // 4. Hidden Skill Discovery
    const disc = await api("/api/v1/skills/discover", { method: "POST", token });
    assert.equal(disc.status, 200);
    assert.ok(disc.data.hidden_skills_count >= 2);

    // 5. Dynamic Assessment Generation + Evaluation
    const genQuiz = await api("/api/v1/assessments/generate", {
      method: "POST",
      token,
      body: { skill_name: "Python", difficulty: "intermediate", count: 2 },
    });
    assert.equal(genQuiz.status, 201);
    assert.equal(genQuiz.data.questions.length, 2);

    const quizDetail = await api(`/api/v1/assessments/${genQuiz.data.id}`, { token });
    assert.equal(quizDetail.status, 200);

    // 6. Skill Genome Recalculation + Growth Snapshot
    const genome = await api("/api/v1/genome/recalculate", { method: "POST", token });
    assert.equal(genome.status, 200);
    assert.equal(genome.data.categories.length, 10);
    assert.ok(genome.data.progress_history.length >= 1);

    // 7. Skill Gaps, Industry Demand & Explainable Career Recommendations
    const gaps = await api("/api/v1/careers/skill-gaps", { token });
    assert.equal(gaps.status, 200);
    assert.ok(gaps.data.total_required_skills >= 2);

    const demand = await api("/api/v1/careers/industry-demand", { token });
    assert.equal(demand.status, 200);
    assert.equal(demand.data.category_comparison.length, 10);

    const recs = await api("/api/v1/careers/recommendations/generate", {
      method: "POST",
      token,
    });
    assert.equal(recs.status, 200);
    assert.equal(recs.data.total_roles_evaluated, 1);

    // 8. Learning Roadmap + Milestone Toggle
    const rm = await api("/api/v1/roadmap/me", { token });
    assert.equal(rm.status, 200);
    const activeRm = rm.data.active_roadmap;
    assert.ok(activeRm.total_steps >= 2);

    const toggle = await api(
      `/api/v1/roadmap/${activeRm.id}/steps/${activeRm.roadmap_steps[0].step_id}`,
      {
        method: "PATCH",
        token,
        body: { completed: true },
      }
    );
    assert.equal(toggle.status, 200);
    assert.ok(toggle.data.completion_percentage > 0);

    // 9. AI Interview Prep Session + Evaluation
    const startInt = await api("/api/v1/interview/sessions/start", {
      method: "POST",
      token,
      body: { topic: "Python", difficulty: "intermediate", questions_count: 2 },
    });
    assert.equal(startInt.status, 200);
    const q1 = startInt.data.questions[0];

    const ansInt = await api(`/api/v1/interview/sessions/${startInt.data.id}/answer`, {
      method: "POST",
      token,
      body: {
        question_id: q1.id,
        student_answer:
          "The GIL is a mutex allowing one thread to execute Python bytecode; use threading or asyncio for I/O-bound tasks and multiprocessing for CPU-bound parallelism.",
      },
    });
    assert.equal(ansInt.status, 200);
    assert.ok(ansInt.data.question.score >= 50);
  });
});
