/**
 * GitHub API Utilities
 * 
 * Provides functions for fetching file contents from GitHub repositories
 * using the GitHub REST API. Handles authentication, rate limits, and errors gracefully.
 */

export interface GitHubFileContent {
  [filePath: string]: string
}

/**
 * Parse GitHub URL to extract owner and repository name
 * 
 * Supports various GitHub URL formats:
 * - https://github.com/owner/repo
 * - https://github.com/owner/repo.git
 * - https://github.com/owner/repo/
 * - https://github.com/owner/repo/tree/branch
 * 
 * @param repoUrl - GitHub repository URL
 * @returns Object with owner and repo, or null if URL is invalid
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
 * 
 * Fetches multiple files in parallel from a GitHub repository.
 * Handles:
 * - Rate limiting with helpful error messages
 * - Private repositories (requires GITHUB_TOKEN)
 * - Missing files (skips and continues)
 * - Directories (skips with warning)
 * - Network timeouts (30 second timeout per file)
 * 
 * @param repoUrl - GitHub repository URL (e.g., https://github.com/owner/repo)
 * @param branch - Branch name to fetch from
 * @param filePaths - Array of file paths relative to repository root
 * @returns Object mapping file paths to their contents
 * @throws Error if repository URL is invalid or critical errors occur
 */
export async function fetchFilesFromGitHub(
  repoUrl: string,
  branch: string,
  filePaths: string[]
): Promise<GitHubFileContent> {
  // Validate inputs
  if (!repoUrl || typeof repoUrl !== "string") {
    throw new Error("Repository URL is required and must be a string")
  }

  if (!branch || typeof branch !== "string") {
    throw new Error("Branch name is required and must be a string")
  }

  if (!Array.isArray(filePaths)) {
    throw new Error("File paths must be an array")
  }

  if (filePaths.length === 0) {
    return {}
  }

  const parsed = parseGitHubUrl(repoUrl)
  if (!parsed) {
    throw new Error(`Invalid GitHub URL: ${repoUrl}. Expected format: https://github.com/owner/repo`)
  }

  const { owner, repo } = parsed
  const githubToken = process.env.GITHUB_TOKEN
  const files: GitHubFileContent = {}

  // Filter out empty or invalid file paths
  const validFilePaths = filePaths.filter(
    (path) => path && typeof path === "string" && path.trim().length > 0
  )

  if (validFilePaths.length === 0) {
    return {}
  }

  // Fetch files in parallel
  const fetchPromises = validFilePaths.map(async (filePath) => {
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

      // Create abort controller for timeout (AbortSignal.timeout may not be available in all Node versions)
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout

      let response: Response
      try {
        response = await fetch(apiUrl, { 
          headers,
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeoutId)
      }

      if (!response.ok) {
        if (response.status === 404) {
          console.warn(`File not found: ${filePath} (branch: ${branch})`)
          return null
        }
        if (response.status === 403) {
          // Rate limit or private repo
          const rateLimitRemaining = response.headers.get("x-ratelimit-remaining")
          const rateLimitReset = response.headers.get("x-ratelimit-reset")
          if (rateLimitRemaining === "0") {
            const resetTime = rateLimitReset 
              ? new Date(parseInt(rateLimitReset) * 1000).toLocaleString()
              : "soon"
            throw new Error(
              `GitHub API rate limit exceeded. Limit resets at ${resetTime}. Please add GITHUB_TOKEN to increase limits.`
            )
          }
          throw new Error(
            "Access denied. Repository may be private or you need to authenticate with GITHUB_TOKEN."
          )
        }
        if (response.status === 422) {
          // Unprocessable entity - often means invalid branch or path
          throw new Error(
            `Invalid request for ${filePath}. Branch "${branch}" may not exist or path is invalid.`
          )
        }
        throw new Error(
          `GitHub API error: ${response.status} ${response.statusText}`
        )
      }

      const data = await response.json()

      // Check if this is a directory instead of a file
      if (Array.isArray(data)) {
        console.warn(`Path ${filePath} is a directory, not a file. Skipping.`)
        return null
      }

      // GitHub API returns base64 encoded content
      if (data.content && data.encoding === "base64") {
        try {
          const content = Buffer.from(data.content, "base64").toString("utf-8")
          return { filePath, content }
        } catch (decodeError) {
          console.error(`Failed to decode base64 content for ${filePath}:`, decodeError)
          return null
        }
      } else if (data.content && typeof data.content === "string") {
        // Sometimes content is already decoded
        return { filePath, content: data.content }
      } else {
        console.warn(`Unexpected GitHub API response format for ${filePath}. Missing content field.`)
        return null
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


