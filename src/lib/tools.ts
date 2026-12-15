import { projects, githubRepos } from "@/data/projects";

// The tools the deterministic router runs in code (src/lib/router.ts). The model gets no tools: everything else
// it could look up (projects, resume) is already in its prompt, and each tool call would cost another full model
// round. Each returns JSON text, which the agent's trace shows as the tool's output.

/** Returned when GitHub is unreachable. Names only: never report stats we did not just read. */
const GITHUB_FALLBACK = {
  note: "Live GitHub stats are unavailable right now. Repository names are listed; star, follower and contribution counts are omitted rather than guessed. See github.com/taaqib-masood.",
  topRepos: githubRepos.map((r) => ({ name: r.name, title: r.title, language: r.language })),
};

let cachedGithubData: { payload: string; timestamp: number } | null = null;
const GITHUB_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

export const tools = {
  /** Live GitHub statistics, cached for 10 minutes. */
  get_github_stats: async (): Promise<string> => {
    if (cachedGithubData && Date.now() - cachedGithubData.timestamp < GITHUB_CACHE_TTL) return cachedGithubData.payload;
    try {
      const headers: Record<string, string> = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
      const token = process.env.GITHUB_TOKEN as string | undefined;
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const signal = AbortSignal.timeout(2500); // GitHub latency never holds up the answer for long
      const [userRes, reposRes] = await Promise.all([
        fetch("https://api.github.com/users/taaqib-masood", { headers, signal }),
        fetch("https://api.github.com/users/taaqib-masood/repos?per_page=10&sort=updated", { headers, signal }),
      ]);
      if (!userRes.ok || !reposRes.ok) return JSON.stringify(GITHUB_FALLBACK);
      const user = (await userRes.json()) as { public_repos: number; followers: number };
      const repos = (await reposRes.json()) as Array<{ name: string; stargazers_count: number; language: string | null }>;
      const payload = JSON.stringify({
        publicRepos: user.public_repos,
        followers: user.followers,
        totalStars: repos.reduce((acc, r) => acc + r.stargazers_count, 0),
        // Only the curated public repos the site shows (forks and side repos stay out of answers).
        topRepos: repos.filter((r) => githubRepos.some((g) => g.name.toLowerCase() === r.name.toLowerCase()))
          .map((r) => ({ name: r.name, stars: r.stargazers_count, language: r.language })),
      });
      cachedGithubData = { payload, timestamp: Date.now() };
      return payload;
    } catch {
      return JSON.stringify(GITHUB_FALLBACK);
    }
  },

  /** The live demo for a project the router matched (by slug). */
  get_live_demo: async ({ slug }: { slug: string }): Promise<string> => {
    const project = projects.find((p) => p.slug === slug);
    if (!project) return JSON.stringify({ error: `Project '${slug}' not found` });
    if (!project.demo) return JSON.stringify({ slug: project.slug, repo: project.repo });
    return JSON.stringify({ slug: project.slug, title: project.title, demoUrl: project.demo });
  },
};
