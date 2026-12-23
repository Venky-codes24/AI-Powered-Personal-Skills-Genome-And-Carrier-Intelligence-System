import { GitHubAccount, GitHubRepository, parseJsonField, toNum } from "../models/index.js";
import { GITHUB_LIMITATIONS_NOTE, analyzeGitHubProfile } from "../services/githubService.js";
import { decryptSecret, encryptSecret } from "../services/security.js";
import { runHiddenSkillDiscoverySync } from "../services/skillSync.js";

function serializeGitHub(account, repos, identifiedSkills = null) {
  const summary = parseJsonField(account.analysis_summary, {});
  return {
    github_username: account.github_username,
    profile_url: account.profile_url || `https://github.com/${account.github_username}`,
    avatar_url: account.avatar_url,
    has_token_saved: Boolean(account.encrypted_access_token),
    public_repos_count: account.public_repos_count,
    followers_count: account.followers_count,
    total_stars: account.total_stars,
    primary_languages: parseJsonField(account.primary_languages, {}),
    consistency_score: toNum(account.consistency_score),
    complexity_score: toNum(account.complexity_score),
    analysis_summary: summary,
    repositories: (repos || []).map((r) => ({
      id: r.id,
      repo_name: r.repo_name,
      full_name: r.full_name,
      html_url: r.html_url,
      description: r.description,
      primary_language: r.primary_language,
      languages_breakdown: parseJsonField(r.languages_breakdown, {}),
      topics: parseJsonField(r.topics, []),
      stars_count: r.stars_count,
      forks_count: r.forks_count,
      commits_count: r.commits_count,
      has_tests: Boolean(r.has_tests),
      has_readme: Boolean(r.has_readme),
      complexity_indicator: r.complexity_indicator,
      repo_pushed_at: r.repo_pushed_at,
    })),
    identified_skills:
      identifiedSkills !== null ? identifiedSkills : summary.identified_skills || [],
    limitations_note: GITHUB_LIMITATIONS_NOTE,
    last_synced_at: account.last_synced_at,
  };
}

export async function connectGitHub(req, res, next) {
  try {
    const { github_username, access_token } = req.body || {};
    if (!github_username || !String(github_username).trim()) {
      return res.status(422).json({ detail: "github_username is required." });
    }

    let account = await GitHubAccount.findOne({
      where: { student_id: req.studentProfile.id },
    });

    let tokenToUse =
      typeof access_token === "string" && access_token.trim() ? access_token.trim() : null;
    if (!tokenToUse && account?.encrypted_access_token) {
      tokenToUse = decryptSecret(account.encrypted_access_token);
    }

    const report = await analyzeGitHubProfile({
      username: github_username,
      accessToken: tokenToUse,
    });

    const now = new Date();
    const summary = {
      ...report.analysis_summary,
      identified_skills: report.identified_skills,
    };

    if (!account) {
      account = await GitHubAccount.create({
        student_id: req.studentProfile.id,
        github_username: report.github_username,
        profile_url: report.profile_url,
        avatar_url: report.avatar_url,
        encrypted_access_token: tokenToUse ? encryptSecret(tokenToUse) : null,
        public_repos_count: report.public_repos_count,
        followers_count: report.followers_count,
        total_stars: report.total_stars,
        primary_languages: report.primary_languages,
        consistency_score: report.consistency_score,
        complexity_score: report.complexity_score,
        analysis_summary: summary,
        last_synced_at: now,
        created_at: now,
        updated_at: now,
      });
    } else {
      account.github_username = report.github_username;
      account.profile_url = report.profile_url;
      account.avatar_url = report.avatar_url;
      if (typeof access_token === "string" && access_token.trim()) {
        account.encrypted_access_token = encryptSecret(access_token.trim());
      }
      account.public_repos_count = report.public_repos_count;
      account.followers_count = report.followers_count;
      account.total_stars = report.total_stars;
      account.primary_languages = report.primary_languages;
      account.consistency_score = report.consistency_score;
      account.complexity_score = report.complexity_score;
      account.analysis_summary = summary;
      account.last_synced_at = now;
      account.updated_at = now;
      await account.save();
    }

    req.studentProfile.github_url = report.profile_url;
    req.studentProfile.updated_at = now;
    await req.studentProfile.save();

    await GitHubRepository.destroy({ where: { github_account_id: account.id } });
    const createdRepos = [];
    for (const repo of report.repositories) {
      createdRepos.push(
        await GitHubRepository.create({
          github_account_id: account.id,
          ...repo,
          created_at: now,
        })
      );
    }

    await runHiddenSkillDiscoverySync(req.studentProfile.id);

    return res.json(serializeGitHub(account, createdRepos, report.identified_skills));
  } catch (err) {
    return next(err);
  }
}

export async function getMyGitHub(req, res, next) {
  try {
    const account = await GitHubAccount.findOne({
      where: { student_id: req.studentProfile.id },
      include: [{ model: GitHubRepository, as: "repositories" }],
    });
    if (!account) {
      return res.json(null);
    }
    return res.json(serializeGitHub(account, account.repositories));
  } catch (err) {
    return next(err);
  }
}
