import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

process.env.NODE_ENV = "test";
process.env.DB_DIALECT = "sqlite";
process.env.SQLITE_STORAGE = ":memory:";

const { sequelize } = await import("../src/config/database.js");
const { JobRole, User } = await import("../src/models/index.js");
const { hashPassword } = await import("../src/services/security.js");
const { createApp } = await import("../src/app.js");

let server;
let baseUrl;

before(async () => {
  await sequelize.sync({ force: true });

  await User.bulkCreate([
    {
      email: "admin@test.edu",
      password_hash: await hashPassword("Admin@123"),
      full_name: "Test Admin",
      role: "admin",
      is_active: true,
    },
    {
      email: "officer@test.edu",
      password_hash: await hashPassword("Officer@123"),
      full_name: "Test Officer",
      role: "placement_officer",
      is_active: true,
    },
  ]);

  await JobRole.create({
    title: "AI/ML Engineer",
    slug: "ai-ml-engineer",
    category: "Artificial Intelligence",
    description: "Builds and deploys ML models.",
    experience_level: "entry",
    avg_demand_index: 93.5,
    salary_range: "6 - 14 LPA",
    is_active: true,
  });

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
  await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
});

async function api(path, { method = "GET", token = null, body = null } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

describe("Node.js + Express Phase 3 API", () => {
  it("returns health status", async () => {
    const res = await api("/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.status, "ok");
    assert.equal(res.data.backend, "nodejs-express");
    assert.equal(res.data.database, "connected");
  });

  it("handles student registration, duplicate conflict, profile, skills, projects, and dashboard", async () => {
    const reg = await api("/api/v1/auth/register", {
      method: "POST",
      body: {
        full_name: "Ananya Verma",
        email: "ananya@college.edu",
        password: "StrongPassword123",
        college_name: "NIT Trichy",
        department: "CSE AIML",
        graduation_year: 2027,
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, "student");
    const token = reg.data.access_token;

    const dup = await api("/api/v1/auth/register", {
      method: "POST",
      body: {
        full_name: "Ananya Duplicate",
        email: "ananya@college.edu",
        password: "StrongPassword123",
      },
    });
    assert.equal(dup.status, 409);

    const me = await api("/api/v1/auth/me", { token });
    assert.equal(me.status, 200);
    assert.equal(me.data.email, "ananya@college.edu");

    const upd = await api("/api/v1/students/me/profile", {
      method: "PUT",
      token,
      body: {
        phone_number: "+91 9876501234",
        cgpa: 8.95,
        headline: "AIML Engineer in Training",
        career_interests: ["AI/ML Engineer", "Python Developer"],
        github_url: "https://github.com/ananya-dev",
      },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.cgpa, 8.95);

    const sk = await api("/api/v1/students/me/skills", {
      method: "POST",
      token,
      body: {
        skill_name: "Python",
        category: "Programming Languages",
        self_reported_level: "advanced",
      },
    });
    assert.equal(sk.status, 201);
    assert.equal(sk.data.validation_status, "self_reported");

    const proj = await api("/api/v1/students/me/projects", {
      method: "POST",
      token,
      body: {
        title: "Resume NLP Parser",
        description: "Built an API service to extract skills from resumes.",
        tech_stack: ["Python", "FastAPI"],
      },
    });
    assert.equal(proj.status, 201);

    const dash = await api("/api/v1/students/me/dashboard", { token });
    assert.equal(dash.status, 200);
    assert.equal(dash.data.total_identified_skills, 1);
    assert.equal(dash.data.projects_count, 1);
    assert.ok(dash.data.overall_genome_score > 0);
  });

  it("supports forgot password, verify token, reset password, and single-use enforcement", async () => {
    const forgot = await api("/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "ananya@college.edu" },
    });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.data.dev_reset_token === null);

    // Explicitly switch to development to verify dev token preview & full reset flow
    const { env } = await import("../src/config/env.js");
    const prevEnv = env.NODE_ENV;
    env.NODE_ENV = "development";
    const devForgot = await api("/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "ananya@college.edu" },
    });
    env.NODE_ENV = prevEnv;

    assert.equal(devForgot.status, 200);
    const resetToken = devForgot.data.dev_reset_token;
    assert.ok(resetToken);

    const verify = await api(`/api/v1/auth/reset-password/verify?token=${resetToken}`);
    assert.equal(verify.status, 200);
    assert.equal(verify.data.valid, true);

    const reset = await api("/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, new_password: "NewPassword456" },
    });
    assert.equal(reset.status, 200);

    const oldLogin = await api("/api/v1/auth/login", {
      method: "POST",
      body: { email: "ananya@college.edu", password: "StrongPassword123" },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api("/api/v1/auth/login", {
      method: "POST",
      body: { email: "ananya@college.edu", password: "NewPassword456" },
    });
    assert.equal(newLogin.status, 200);

    const replay = await api("/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, new_password: "AnotherPassword789" },
    });
    assert.equal(replay.status, 400);
  });

  it("enforces role-based access control across student, officer, and admin", async () => {
    const stuLogin = await api("/api/v1/auth/login", {
      method: "POST",
      body: { email: "ananya@college.edu", password: "NewPassword456" },
    });
    const studentToken = stuLogin.data.access_token;

    assert.equal((await api("/api/v1/admin/overview", { token: studentToken })).status, 403);
    assert.equal((await api("/api/v1/placement/students", { token: studentToken })).status, 403);

    const offLogin = await api("/api/v1/auth/login", {
      method: "POST",
      body: { email: "officer@test.edu", password: "Officer@123" },
    });
    const officerToken = offLogin.data.access_token;
    assert.equal((await api("/api/v1/placement/students", { token: officerToken })).status, 200);
    assert.equal((await api("/api/v1/admin/overview", { token: officerToken })).status, 403);

    const admLogin = await api("/api/v1/auth/login", {
      method: "POST",
      body: { email: "admin@test.edu", password: "Admin@123" },
    });
    const adminToken = admLogin.data.access_token;
    assert.equal((await api("/api/v1/admin/overview", { token: adminToken })).status, 200);
    assert.equal((await api("/api/v1/placement/students", { token: adminToken })).status, 200);

    const roles = await api("/api/v1/careers/roles");
    assert.equal(roles.status, 200);
    assert.equal(roles.data.length, 1);
  });
});
