import axios from "axios";
import { aiClient } from "./aiClient.js";

export const GITHUB_LIMITATIONS_NOTE =
  "Analysis Limitations: Public GitHub metrics do not directly measure programming ability. " +
  "Commit counts can be skewed by commit squashing, boilerplate uploads, or private academic/internship " +
  "repositories. This report combines documentation, test presence, language diversity, and activity spread.";

function parseIsoDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function analyzeGitHubProfile({ username, accessToken = null, httpClient = axios }) {
  let cleanUsername = String(username || "").trim().replace(/^@/, "");
  if (cleanUsername.includes("github.com/")) {
    cleanUsername = cleanUsername.replace(/\/+$/, "").split("/").pop();
  }
  if (!cleanUsername || cleanUsername.includes("@")) {
    const err = new Error(
      "Please enter your GitHub username (e.g., 'Venky-codes24') or profile URL, not an email address."
    );
    err.statusCode = 400;
    throw err;
  }

  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SkillGenome-AI-Analyzer/1.0",
  };
  if (accessToken && accessToken.trim()) {
    headers.Authorization = `Bearer ${accessToken.trim()}`;
  }

  const gh = httpClient.create({
    baseURL: "https://api.github.com",
    headers,
    timeout: 15000,
    validateStatus: () => true,
  });

  const userResp = await gh.get(`/users/${encodeURIComponent(cleanUsername)}`);
  if (userResp.status === 401) {
    const err = new Error(
      "Invalid GitHub Personal Access Token. Leave the token blank for public profiles or provide a valid token."
    );
    err.statusCode = 400;
    throw err;
  }
  if (userResp.status === 404) {
    const err = new Error(`GitHub user '${cleanUsername}' was not found.`);
    err.statusCode = 400;
    throw err;
  }
  if (userResp.status === 403) {
    const err = new Error(
      "GitHub API rate limit reached. Provide a personal access token or retry later."
    );
    err.statusCode = 429;
    throw err;
  }
  if (userResp.status >= 400) {
    const err = new Error(`GitHub API returned status ${userResp.status}.`);
    err.statusCode = 502;
    throw err;
  }

  const userData = userResp.data;
  const reposResp = await gh.get(`/users/${encodeURIComponent(cleanUsername)}/repos`, {
    params: { sort: "pushed", direction: "desc", per_page: 25, type: "owner" },
  });
  const reposRaw = reposResp.status === 200 && Array.isArray(reposResp.data) ? reposResp.data : [];
  const originalRepos = reposRaw.filter((r) => !r.fork);

  const analyzedRepos = [];
  const languageBytes = {};
  const activeMonths = new Set();
  const corpusParts = [];
  let totalStars = 0;

  for (let idx = 0; idx < Math.min(originalRepos.length, 12); idx += 1) {
    const repo = originalRepos[idx];
    const fullName = repo.full_name || "";
    const repoName = repo.name || "";
    const stars = Number(repo.stargazers_count || 0);
    const forks = Number(repo.forks_count || 0);
    totalStars += stars;

    const pushedDt = parseIsoDate(repo.pushed_at);
    if (pushedDt) {
      activeMonths.add(`${pushedDt.getUTCFullYear()}-${pushedDt.getUTCMonth() + 1}`);
    }

    let langBreakdown = {};
    let hasReadme = false;
    let hasTests = false;
    let commitsSample = 0;

    if (idx < 6 && fullName) {
      const [langResp, contentsResp, commitsResp] = await Promise.all([
        gh.get(`/repos/${fullName}/languages`),
        gh.get(`/repos/${fullName}/contents`),
        gh.get(`/repos/${fullName}/commits`, { params: { per_page: 10 } }),
      ]);

      if (langResp.status === 200 && langResp.data && typeof langResp.data === "object") {
        langBreakdown = Object.fromEntries(
          Object.entries(langResp.data).map(([k, v]) => [k, Number(v)])
        );
      }
      if (contentsResp.status === 200 && Array.isArray(contentsResp.data)) {
        const names = contentsResp.data.map((i) => String(i.name || "").toLowerCase());
        hasReadme = names.some((n) => n.startsWith("readme"));
        hasTests = names.some(
          (n) => ["tests", "test", "__tests__", "spec"].includes(n) || n.startsWith("test_")
        );
      }
      if (commitsResp.status === 200 && Array.isArray(commitsResp.data)) {
        commitsSample = commitsResp.data.length;
      }
    }

    if (!Object.keys(langBreakdown).length && repo.language) {
      langBreakdown = { [repo.language]: Math.max(1000, Number(repo.size || 1) * 100) };
    }

    for (const [lang, bytes] of Object.entries(langBreakdown)) {
      languageBytes[lang] = (languageBytes[lang] || 0) + bytes;
    }

    const topics = Array.isArray(repo.topics) ? repo.topics : [];
    const desc = repo.description || "";
    corpusParts.push(repoName, desc, topics.join(" "), Object.keys(langBreakdown).join(" "));

    let pts = 0;
    if (Object.keys(langBreakdown).length >= 2) pts += 2;
    if (hasReadme) pts += 1;
    if (hasTests) pts += 2;
    if (topics.length >= 2 || desc.length >= 40) pts += 1;
    if (Number(repo.size || 0) >= 200) pts += 1;
    if (stars >= 2 || forks >= 1) pts += 1;

    const complexityIndicator = pts >= 5 ? "high" : pts >= 3 ? "moderate" : "low";
    analyzedRepos.push({
      repo_name: repoName,
      full_name: fullName,
      html_url: repo.html_url || "",
      description: desc,
      primary_language: repo.language || null,
      languages_breakdown: langBreakdown,
      topics,
      stars_count: stars,
      forks_count: forks,
      commits_count: commitsSample,
      has_tests: hasTests,
      has_readme: hasReadme,
      complexity_indicator: complexityIndicator,
      repo_pushed_at: pushedDt,
    });
  }

  const totalBytes = Object.values(languageBytes).reduce((a, b) => a + b, 0) || 1;
  const primaryLanguages = Object.fromEntries(
    Object.entries(languageBytes)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([lang, bytes]) => [lang, Math.round((bytes / totalBytes) * 1000) / 10])
  );

  const reposCount = analyzedRepos.length;
  const readmeRatio = reposCount
    ? analyzedRepos.filter((r) => r.has_readme).length / reposCount
    : 0;
  const testRatio = reposCount ? analyzedRepos.filter((r) => r.has_tests).length / reposCount : 0;
  const modOrHighRatio = reposCount
    ? analyzedRepos.filter((r) => r.complexity_indicator !== "low").length / reposCount
    : 0;

  const consistencyScore =
    Math.round(Math.min(100.0, activeMonths.size * 12.0 + Math.min(reposCount, 8) * 5.0) * 100) /
    100;
  const complexityScore =
    Math.round(
      Math.min(
        100.0,
        readmeRatio * 25.0 +
          testRatio * 30.0 +
          modOrHighRatio * 30.0 +
          Math.min(Object.keys(primaryLanguages).length * 5.0, 15.0)
      ) * 100
    ) / 100;

  let identifiedSkills = [];
  try {
    const { data } = await aiClient.post("/ai/github/extract-signals", {
      corpus_parts: corpusParts,
    });
    identifiedSkills = data.identified_skills || [];
  } catch {
    identifiedSkills = [];
  }

  return {
    github_username: userData.login || cleanUsername,
    profile_url: userData.html_url || `https://github.com/${cleanUsername}`,
    avatar_url: userData.avatar_url || null,
    public_repos_count: Number(userData.public_repos ?? reposRaw.length ?? 0),
    followers_count: Number(userData.followers || 0),
    total_stars: totalStars,
    primary_languages: primaryLanguages,
    consistency_score: consistencyScore,
    complexity_score: complexityScore,
    analysis_summary: {
      original_repos_analyzed: reposCount,
      forked_repos_excluded: reposRaw.length - originalRepos.length,
      active_months_observed: activeMonths.size,
      repos_with_readme: analyzedRepos.filter((r) => r.has_readme).length,
      repos_with_tests: analyzedRepos.filter((r) => r.has_tests).length,
      last_synced_utc: new Date().toISOString(),
    },
    repositories: analyzedRepos,
    identified_skills: identifiedSkills,
    limitations_note: GITHUB_LIMITATIONS_NOTE,
  };
}
