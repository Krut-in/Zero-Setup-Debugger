/**
 * API Route: POST /api/investigate
 * 
 * Creates a new bug investigation and starts the analysis pipeline.
 * Returns investigation ID immediately and processes investigation asynchronously.
 */
import { NextResponse } from "next/server"
import { parseStackTrace } from "@/app/lib/ai/stackTraceParser"
import { categorizeError } from "@/app/lib/ai/errorCategorizer"
import { fetchFilesFromGitHub } from "@/app/lib/github/fileFetcher"
import { analyzeCodeFlow } from "@/app/lib/ai/codeFlowAnalyzer"
import { generateHypotheses } from "@/app/lib/ai/hypothesisGenerator"
import { createSandbox } from "@/app/lib/daytona/sandboxManager"
import {
  storeInvestigation,
  updateInvestigationStatus,
  updateInvestigation,
} from "@/app/lib/investigationStore"
import type { Investigation } from "@/app/types/investigation"

interface InvestigationRequest {
  stackTrace: string
  repoUrl: string
  branch: string
  userJourney?: string
  environment?: string
}

/**
 * Validate GitHub repository URL format
 */
function isValidGitHubUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    return (
      (urlObj.hostname === "github.com" || urlObj.hostname === "www.github.com") &&
      urlObj.pathname.split("/").filter(Boolean).length >= 2
    )
  } catch {
    return false
  }
}

/**
 * Validate request body
 */
function validateRequest(body: unknown): { valid: boolean; error?: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body must be a valid JSON object" }
  }

  const req = body as Partial<InvestigationRequest>

  if (!req.stackTrace || typeof req.stackTrace !== "string" || req.stackTrace.trim().length === 0) {
    return { valid: false, error: "stackTrace is required and must be a non-empty string" }
  }

  if (!req.repoUrl || typeof req.repoUrl !== "string" || req.repoUrl.trim().length === 0) {
    return { valid: false, error: "repoUrl is required and must be a non-empty string" }
  }

  if (!isValidGitHubUrl(req.repoUrl)) {
    return { valid: false, error: "repoUrl must be a valid GitHub repository URL (e.g., https://github.com/owner/repo)" }
  }

  if (!req.branch || typeof req.branch !== "string" || req.branch.trim().length === 0) {
    return { valid: false, error: "branch is required and must be a non-empty string" }
  }

  // Validate optional fields if provided
  if (req.userJourney !== undefined && typeof req.userJourney !== "string") {
    return { valid: false, error: "userJourney must be a string if provided" }
  }

  if (req.environment !== undefined && typeof req.environment !== "string") {
    return { valid: false, error: "environment must be a string if provided" }
  }

  return { valid: true }
}

export async function POST(request: Request) {
  try {
    let body: InvestigationRequest
    try {
      body = await request.json()
    } catch (parseError) {
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      )
    }

    // Validate input
    const validation = validateRequest(body)
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error || "Invalid request" },
        { status: 400 }
      )
    }

    // Generate investigation ID
    const investigationId = crypto.randomUUID()

    // Create initial investigation record
    const investigation: Investigation = {
      id: investigationId,
      createdAt: new Date(),
      stackTrace: body.stackTrace,
      repoUrl: body.repoUrl,
      branch: body.branch,
      userJourney: body.userJourney,
      environment: body.environment,
      errorType: "",
      errorMessage: "",
      affectedFiles: [],
      executionPath: [],
      hypotheses: [],
      status: "pending",
    }

    storeInvestigation(investigation)

    // Start investigation asynchronously (don't await - return immediately)
    // In production, this would be a background job
    performInvestigation(investigationId, body).catch((error) => {
      console.error(`Investigation ${investigationId} failed:`, error)
      updateInvestigationStatus(investigationId, "error")
      updateInvestigation(investigationId, {
        errorMessage: error.message || "Investigation failed",
      })
    })

    return NextResponse.json({ investigationId })
  } catch (error) {
    console.error("Investigation creation failed:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create investigation",
      },
      { status: 500 }
    )
  }
}

/**
 * Perform the full investigation pipeline
 * 
 * This function executes all phases of the investigation:
 * 1. Parse stack trace
 * 2. Categorize error
 * 3. Fetch code files from GitHub
 * 4. Analyze code flow
 * 5. Generate reproduction hypotheses
 * 6. Create Daytona sandbox
 * 
 * @param investigationId - Unique ID for this investigation
 * @param request - Investigation request data
 * @throws Error if any phase fails critically
 */
async function performInvestigation(
  investigationId: string,
  request: InvestigationRequest
): Promise<void> {
  try {
    // Phase 1: Parse stack trace
    updateInvestigationStatus(investigationId, "parsing")
    const parsedStackTrace = await parseStackTrace(request.stackTrace)

    updateInvestigation(investigationId, {
      errorType: parsedStackTrace.errorType,
      errorMessage: parsedStackTrace.errorMessage,
      affectedFiles: parsedStackTrace.stackFrames.map((f) => f.file),
    })

    // Phase 2: Categorize error
    updateInvestigationStatus(investigationId, "categorizing")
    const categorizedError = await categorizeError(parsedStackTrace)

    // Store error category (we'll add this to the investigation type if needed)
    updateInvestigation(investigationId, {
      errorCategory: categorizedError.category,
    })

    // Phase 3: Fetch files from GitHub
    updateInvestigationStatus(investigationId, "analyzing")
    const filePaths = parsedStackTrace.stackFrames
      .map((f) => f.file)
      .filter((f) => f && !f.startsWith("node_modules"))

    let codeFiles: Record<string, string> = {}
    if (filePaths.length > 0) {
      try {
        codeFiles = await fetchFilesFromGitHub(
          request.repoUrl,
          request.branch,
          filePaths
        )
      } catch (error) {
        console.warn(`Failed to fetch some files:`, error)
        // Continue with available files
      }
    }

    // Phase 4: Analyze code flow
    const codeFlowAnalysis = await analyzeCodeFlow(
      parsedStackTrace.stackFrames,
      codeFiles,
      request.userJourney
    )

    updateInvestigation(investigationId, {
      executionPath: codeFlowAnalysis.executionPath,
    })

    // Phase 5: Generate hypotheses
    updateInvestigationStatus(investigationId, "generating-hypotheses")
    const hypotheses = await generateHypotheses({
      errorCategory: categorizedError.category,
      errorMessage: parsedStackTrace.errorMessage,
      executionPath: codeFlowAnalysis.executionPath,
      userJourney: request.userJourney,
      codeContext: Object.values(codeFiles).join("\n\n---\n\n"),
    })

    updateInvestigation(investigationId, {
      hypotheses,
    })

    // Phase 6: Create sandbox using Daytona
    updateInvestigationStatus(investigationId, "creating-sandbox")
    
    try {
      const sandboxResult = await createSandbox(request.repoUrl, request.branch)
      
      updateInvestigation(investigationId, {
        sandboxId: sandboxResult.sandboxId,
        sandboxUrl: sandboxResult.sandboxUrl,
      })

      if (sandboxResult.status === "failed" && sandboxResult.error) {
        console.warn(`Sandbox creation had issues: ${sandboxResult.error}. Using mock sandbox for demo purposes.`)
      }
    } catch (sandboxError) {
      console.error("Failed to create sandbox:", sandboxError)
      // The sandbox manager already returns a mock sandbox on failure,
      // so we don't need to retry. Just log the error and continue.
      // If createSandbox threw an error, we'll use a fallback mock sandbox
      const fallbackSandboxId = `mock-fallback-${investigationId}-${Date.now()}`
      const fallbackSandboxUrl = `https://daytona-demo.example.com/sandbox/${fallbackSandboxId}?repo=${encodeURIComponent(request.repoUrl)}&branch=${encodeURIComponent(request.branch)}`
      
      updateInvestigation(investigationId, {
        sandboxId: fallbackSandboxId,
        sandboxUrl: fallbackSandboxUrl,
      })
      
      console.warn("Using fallback mock sandbox due to sandbox creation error")
    }

    // Mark as completed
    updateInvestigationStatus(investigationId, "completed")
  } catch (error) {
    console.error(`Investigation ${investigationId} error:`, error)
    updateInvestigationStatus(investigationId, "error")
    updateInvestigation(investigationId, {
      errorMessage:
        error instanceof Error ? error.message : "Unknown error occurred",
    })
    throw error
  }
}
