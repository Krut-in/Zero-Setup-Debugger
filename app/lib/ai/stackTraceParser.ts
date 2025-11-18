import { callOpenAI } from "./client"

export interface StackFrame {
  file: string
  line: number
  column: number
  function: string
}

export interface ParsedStackTrace {
  errorType: string
  errorMessage: string
  stackFrames: StackFrame[]
}

const SYSTEM_PROMPT = `You are a Stack Trace Parser specialized in extracting structured information from error stack traces.

TASK:
Given a raw stack trace, extract:
1. Error type (e.g., TypeError, ReferenceError, NetworkError)
2. Error message
3. All file paths mentioned
4. Line numbers for each file
5. Function names in the call stack

OUTPUT FORMAT:
Return ONLY valid JSON with this structure:
{
  "errorType": "string",
  "errorMessage": "string",
  "stackFrames": [
    {
      "file": "string",
      "line": number,
      "column": number,
      "function": "string"
    }
  ]
}

RULES:
- If you cannot parse something, use null but don't fail
- Identify the programming language/runtime from the format
- The first frame is usually the error location
- Be lenient with different stack trace formats
- Never include explanations, only JSON
- File paths should be relative to the repository root when possible
- If column is not available, use 0`

/**
 * Parse a raw stack trace into structured data using OpenAI
 */
export async function parseStackTrace(
  rawStackTrace: string
): Promise<ParsedStackTrace> {
  if (!rawStackTrace || rawStackTrace.trim().length === 0) {
    throw new Error("Stack trace cannot be empty")
  }

  try {
    const response = await callOpenAI({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Parse this stack trace:\n\n${rawStackTrace}`,
    })

    // Try to extract JSON from response if it's wrapped in markdown code blocks
    let jsonString = response.trim()
    const jsonMatch = jsonString.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/)
    if (jsonMatch) {
      jsonString = jsonMatch[1]
    }

    let parsed: ParsedStackTrace
    try {
      parsed = JSON.parse(jsonString) as ParsedStackTrace
    } catch (parseError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Response: ${response.substring(0, 200)}`
      )
    }

    // Validate the response structure
    if (!parsed.errorType || !parsed.errorMessage || !Array.isArray(parsed.stackFrames)) {
      throw new Error(
        `Invalid response structure from OpenAI. Missing required fields: errorType=${!!parsed.errorType}, errorMessage=${!!parsed.errorMessage}, stackFrames=${Array.isArray(parsed.stackFrames)}`
      )
    }

    // Normalize file paths (remove leading slashes, handle Windows paths)
    parsed.stackFrames = parsed.stackFrames.map((frame) => ({
      ...frame,
      file: frame.file.replace(/^[\/\\]+/, "").replace(/\\/g, "/"),
      line: frame.line || 0,
      column: frame.column || 0,
      function: frame.function || "unknown",
    }))

    return parsed
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${error.message}`
      )
    }
    throw error
  }
}

