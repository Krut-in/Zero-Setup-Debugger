/**
 * GitHub API utilities for fetching file contents
 */

export interface GitHubFileContent {
  [filePath: string]: string
}

/**
 * Parse GitHub URL to extract owner and repo
 */
export function parseGitHubUrl(repoUrl: string): { owner: string; repo: string } | null {
  try {
    // Handle various GitHub URL formats
    const patterns = [
      /github\.com\/([^\/]+)\/([^\/]+)(?:\.git)?(?:\/)?$/,
      /github\.com\/([^\/]+)\/([^\/]+)\//,
    ]

    for (const pattern of patterns) {
      const match = repoUrl.match(pattern)
      if (match) {
        return {
          owner: match[1],
          repo: match[2].replace(/\.git$/, ""),
        }
      }
    }

    return null
  } catch {
    return null
  }
}

/**
 * Fetch file contents from GitHub repository
 */
export async function fetchFilesFromGitHub(
  repoUrl: string,
  branch: string,
  filePaths: string[]
): Promise<GitHubFileContent> {
  const parsed = parseGitHubUrl(repoUrl)
  if (!parsed) {
    throw new Error(`Invalid GitHub URL: ${repoUrl}`)
  }

  const { owner, repo } = parsed
  const githubToken = process.env.GITHUB_TOKEN
  const files: GitHubFileContent = {}

  // Fetch files in parallel
  const fetchPromises = filePaths.map(async (filePath) => {
    try {
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(
        filePath
      )}?ref=${encodeURIComponent(branch)}`

      const headers: HeadersInit = {
        Accept: "application/vnd.github.v3+json",
      }

      // Add authentication if available (increases rate limit)
      if (githubToken) {
        headers.Authorization = `token ${githubToken}`
      }

      const response = await fetch(apiUrl, { headers })

      if (!response.ok) {
        if (response.status === 404) {
          console.warn(`File not found: ${filePath}`)
          return null
        }
        if (response.status === 403) {
          // Rate limit or private repo
          const rateLimitRemaining = response.headers.get("x-ratelimit-remaining")
          if (rateLimitRemaining === "0") {
            throw new Error(
              "GitHub API rate limit exceeded. Please add GITHUB_TOKEN to increase limits."
            )
          }
          throw new Error(
            "Access denied. Repository may be private or you need to authenticate."
          )
        }
        throw new Error(
          `GitHub API error: ${response.status} ${response.statusText}`
        )
      }

      const data = await response.json()

      // GitHub API returns base64 encoded content
      if (data.content && data.encoding === "base64") {
        const content = Buffer.from(data.content, "base64").toString("utf-8")
        return { filePath, content }
      } else if (data.content) {
        // Sometimes content is already decoded
        return { filePath, content: data.content }
      } else {
        throw new Error(`Unexpected GitHub API response format for ${filePath}`)
      }
    } catch (error) {
      console.error(`Error fetching file ${filePath}:`, error)
      // Don't fail entire operation if one file fails
      return null
    }
  })

  const results = await Promise.all(fetchPromises)

  // Build result object
  for (const result of results) {
    if (result) {
      files[result.filePath] = result.content
    }
  }

  return files
}

/**
 * Check GitHub API rate limit status
 */
export async function checkGitHubRateLimit(): Promise<{
  remaining: number
  reset: number
}> {
  const githubToken = process.env.GITHUB_TOKEN
  const headers: HeadersInit = {
    Accept: "application/vnd.github.v3+json",
  }

  if (githubToken) {
    headers.Authorization = `token ${githubToken}`
  }

  const response = await fetch("https://api.github.com/rate_limit", { headers })
  const data = await response.json()

  return {
    remaining: data.rate?.remaining || 0,
    reset: data.rate?.reset || 0,
  }
}

