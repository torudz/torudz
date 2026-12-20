import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(resolve(root, "profile/config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("GITHUB_TOKEN is not set; skipping fetch.");
  process.exit(0);
}

const query = `
  query ($login: String!) {
    user(login: $login) {
      login
      followers { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      pullRequests { totalCount }
      issues { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: STARGAZERS, direction: DESC }) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": `${config.username}-profile-cards`,
  },
  body: JSON.stringify({ query, variables: { login: config.username } }),
});

if (!res.ok) {
  throw new Error(`GitHub GraphQL request failed: ${res.status} ${await res.text()}`);
}

const json = await res.json();
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data?.user;
if (!user) {
  throw new Error(`GitHub user "${config.username}" not found.`);
}

const repos = user.repositories.nodes ?? [];
const stars = repos.reduce((sum, r) => sum + (r.stargazerCount ?? 0), 0);

const langMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges ?? []) {
    const name = edge.node.name;
    const prev = langMap.get(name) ?? { name, size: 0, color: edge.node.color || "#E1141A" };
    prev.size += edge.size;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
const cc = user.contributionsCollection;

const output = {
  fetchedAt: new Date().toISOString(),
  username: user.login,
  stats: {
    commits: cc.totalCommitContributions,
    prs: Math.max(user.pullRequests.totalCount, cc.totalPullRequestContributions),
    issues: Math.max(user.issues.totalCount, cc.totalIssueContributions),
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
  },
  languages,
  calendar: cc.contributionCalendar,
};

const outPath = resolve(root, "profile/data/github.json");
await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(`Saved GitHub data for ${user.login} to profile/data/github.json`);
