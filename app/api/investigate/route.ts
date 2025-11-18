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

export async function POST(request: Request) {
  try {
    const body: InvestigationRequest = await request.json()

    // Validate input
    if (!body.stackTrace || !body.repoUrl || !body.branch) {
      return NextResponse.json(
        { error: "Missing required fields: stackTrace, repoUrl, branch" },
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
        console.warn(`Sandbox creation had issues: ${sandboxResult.error}. Continuing with mock sandbox.`)
      }
    } catch (sandboxError) {
      console.error("Failed to create sandbox:", sandboxError)
      // Continue with investigation even if sandbox creation fails
      // The sandbox manager will have already returned a mock sandbox
      const fallbackSandbox = await createSandbox(request.repoUrl, request.branch)
      updateInvestigation(investigationId, {
        sandboxId: fallbackSandbox.sandboxId,
        sandboxUrl: fallbackSandbox.sandboxUrl,
      })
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
