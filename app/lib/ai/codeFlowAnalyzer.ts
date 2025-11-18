import { callOpenAI } from "./client"
import type { StackFrame } from "./stackTraceParser"
import type { ExecutionStep } from "@/app/types/investigation"

export interface CodeFlowAnalysis {
  executionPath: ExecutionStep[]
  entryPoint: string
  errorPoint: string
}

const SYSTEM_PROMPT = `You are a Code Flow Analyzer who traces execution paths from stack traces.

TASK:
Given stack frames and actual code files, build an execution flow.

OUTPUT FORMAT:
Return ONLY valid JSON:
{
  "executionPath": [
    {
      "step": number,
      "file": "string",
      "line": number,
      "function": "string",
      "codeSnippet": "5 lines before and after",
      "description": "what happens at this step",
      "dataFlow": "what data is passed/transformed",
      "type": "entry" | "normal" | "error"
    }
  ],
  "entryPoint": "where execution started",
  "errorPoint": "where it failed"
}

RULES:
- Start from the bottom of stack (entry point)
- Work backwards to error location
- Extract ±5 lines of code around each frame
- Describe what each step does in plain English
- Identify data transformations
- Keep descriptions concise (1-2 sentences)
- Mark the first step as "entry", last step as "error", others as "normal"
- Step numbers should start at 1 and increment`

/**
 * Analyze code flow from stack frames and code files
 */
export async function analyzeCodeFlow(
  stackFrames: StackFrame[],
  codeFiles: Record<string, string>,
  userJourney?: string
): Promise<CodeFlowAnalysis> {
  try {
    // Prepare code context for each frame
    const framesWithContext = stackFrames.map((frame) => {
      const fileContent = codeFiles[frame.file] || ""
      const lines = fileContent.split("\n")
      const startLine = Math.max(0, frame.line - 6) // 5 lines before
      const endLine = Math.min(lines.length, frame.line + 5) // 5 lines after
      const codeSnippet = lines.slice(startLine, endLine).join("\n")

      return {
        ...frame,
        codeSnippet: codeSnippet || "Code not available",
      }
    })

    const input = {
      stackFrames: framesWithContext,
      codeFiles: Object.keys(codeFiles).reduce((acc, key) => {
        // Only include relevant files to save tokens
        if (stackFrames.some((f) => f.file === key)) {
          acc[key] = codeFiles[key]
        }
        return acc
      }, {} as Record<string, string>),
      userJourney: userJourney || null,
    }

    const response = await callOpenAI({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Analyze this code flow:\n\n${JSON.stringify(input, null, 2)}`,
    })

    const analysis = JSON.parse(response) as CodeFlowAnalysis

    // Validate and normalize
    if (!Array.isArray(analysis.executionPath)) {
      throw new Error("Invalid execution path format")
    }

    // Ensure all steps have required fields
    analysis.executionPath = analysis.executionPath.map((step, index) => ({
      step: step.step || index + 1,
      file: step.file || "",
      line: step.line || 0,
      function: step.function || "unknown",
      codeSnippet: step.codeSnippet || "",
      description: step.description || "No description available",
      dataFlow: step.dataFlow || "",
      type: step.type || (index === 0 ? "entry" : index === analysis.executionPath.length - 1 ? "error" : "normal"),
    }))

    // Ensure entryPoint and errorPoint exist
    analysis.entryPoint = analysis.entryPoint || analysis.executionPath[0]?.file || "unknown"
    analysis.errorPoint =
      analysis.errorPoint ||
      `${analysis.executionPath[analysis.executionPath.length - 1]?.file}:${analysis.executionPath[analysis.executionPath.length - 1]?.line}` ||
      "unknown"

    return analysis
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${error.message}`
      )
    }
    throw error
  }
}

