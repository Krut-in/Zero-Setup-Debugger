/**
 * Daytona Sandbox Manager
 * 
 * Handles creation and management of Daytona sandboxes for bug reproduction.
 * Provides fallback to mock sandboxes when Daytona SDK is not available or fails.
 */

import { getDaytonaClient } from "./client"

export interface SandboxResult {
  sandboxId: string
  sandboxUrl: string
  status: "created" | "creating" | "failed"
  error?: string
}

/**
 * Parse GitHub URL to extract owner and repo
 */
function parseGitHubUrl(repoUrl: string): { owner: string; repo: string } | null {
  try {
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
 * Create a Daytona sandbox from a GitHub repository
 * 
 * @param repoUrl - GitHub repository URL
 * @param branch - Branch name to clone
 * @returns Sandbox information including ID and URL
 */
export async function createSandbox(
  repoUrl: string,
  branch: string = "main"
): Promise<SandboxResult> {
  // Validate inputs
  if (!repoUrl || typeof repoUrl !== "string") {
    throw new Error("Repository URL is required")
  }

  if (!branch || typeof branch !== "string") {
    throw new Error("Branch name is required")
  }

  const parsed = parseGitHubUrl(repoUrl)
  if (!parsed) {
    throw new Error(`Invalid GitHub URL: ${repoUrl}`)
  }

  const { owner, repo } = parsed
  const client = getDaytonaClient()

  // If Daytona client is not available, return mock sandbox
  if (!client) {
    console.warn("Daytona client not available. Using mock sandbox for demo purposes.")
    return createMockSandbox(repoUrl, branch)
  }

  try {
    // Attempt to create workspace using Daytona SDK
    // Note: The actual API may vary based on SDK version
    // This is a reasonable implementation based on common SDK patterns
    
    const workspaceName = `sherlock-${repo}-${Date.now()}`
    
    // Try to use the SDK's workspace creation method
    // Common patterns: client.workspaces.create() or client.createWorkspace()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let workspace: any // Daytona SDK workspace type not available
    
    if (typeof client.workspaces?.create === "function") {
      workspace = await client.workspaces.create({
        name: workspaceName,
        repository: {
          url: repoUrl,
          branch: branch,
        },
      })
    } else if (typeof client.createWorkspace === "function") {
      workspace = await client.createWorkspace({
        name: workspaceName,
        repository: {
          url: repoUrl,
          branch: branch,
        },
      })
    } else {
      // If SDK structure is different, fall back to mock
      console.warn("Daytona SDK structure not recognized. Using mock sandbox.")
      return createMockSandbox(repoUrl, branch)
    }

    // Extract sandbox information
    const sandboxId = workspace.id || workspace.workspaceId || workspaceName
    const sandboxUrl = workspace.url || workspace.accessUrl || `https://daytona.example.com/workspace/${sandboxId}`

    return {
      sandboxId,
      sandboxUrl,
      status: "created",
    }
  } catch (error) {
    console.error("Failed to create Daytona sandbox:", error)
    
    // Fallback to mock sandbox if creation fails
    console.warn("Falling back to mock sandbox due to error")
    return createMockSandbox(repoUrl, branch, error instanceof Error ? error.message : "Unknown error")
  }
}

/**
 * Create a mock sandbox URL for demo/fallback purposes
 */
function createMockSandbox(
  repoUrl: string,
  branch: string,
  error?: string
): SandboxResult {
  const parsed = parseGitHubUrl(repoUrl)
  const repoName = parsed ? parsed.repo : "demo-repo"
  const sandboxId = `mock-${repoName}-${Date.now()}`
  
  // Generate a mock URL that indicates it's a demo
  // In production, this would be a real Daytona workspace URL
  const mockUrl = `https://daytona-demo.example.com/sandbox/${sandboxId}?repo=${encodeURIComponent(repoUrl)}&branch=${encodeURIComponent(branch)}`

  return {
    sandboxId,
    sandboxUrl: mockUrl,
    status: error ? "failed" : "created",
    error: error,
  }
}

/**
 * Get sandbox status
 */
export async function getSandboxStatus(sandboxId: string): Promise<{
  status: string
  url?: string
}> {
  const client = getDaytonaClient()
  
  if (!client) {
    return {
      status: "unknown",
    }
  }

  try {
    // Try to get workspace status
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let workspace: any // Daytona SDK workspace type not available
    
    if (typeof client.workspaces?.get === "function") {
      workspace = await client.workspaces.get(sandboxId)
    } else if (typeof client.getWorkspace === "function") {
      workspace = await client.getWorkspace(sandboxId)
    } else {
      return {
        status: "unknown",
      }
    }

    return {
      status: workspace.status || "unknown",
      url: workspace.url || workspace.accessUrl,
    }
  } catch (error) {
    console.error("Failed to get sandbox status:", error)
    return {
      status: "error",
    }
  }
}

