import { callOpenAI } from "./client"
import type { ParsedStackTrace } from "./stackTraceParser"

export type ErrorCategory =
  | "null_reference"
  | "type_error"
  | "async_error"
  | "network_error"
  | "auth_error"
  | "other"

export interface CategorizedError {
  category: ErrorCategory
  confidence: number
  commonCauses: string[]
  reproductionHints: string[]
}

const SYSTEM_PROMPT = `You are an Error Categorization specialist who classifies errors into patterns.

TASK:
Given parsed error information, categorize it and provide reproduction hints.

OUTPUT FORMAT:
Return ONLY valid JSON:
{
  "category": "null_reference" | "type_error" | "async_error" | "network_error" | "auth_error" | "other",
  "confidence": number (0-1),
  "commonCauses": ["cause1", "cause2", "cause3"],
  "reproductionHints": ["hint1", "hint2"]
}

CATEGORIES:
- null_reference: null, undefined, None errors
- type_error: Wrong type used (string vs number, etc.)
- async_error: Promise rejection, async/await issues, callbacks
- network_error: Fetch failed, CORS, timeouts
- auth_error: Unauthorized, forbidden, token issues
- other: Anything else

RULES:
- Use error message keywords to categorize
- Consider stack trace patterns
- Provide 2-4 common causes
- Give actionable reproduction hints
- Be confident but honest about uncertainty
- Confidence should be between 0 and 1`

/**
 * Categorize an error based on parsed stack trace data
 */
export async function categorizeError(
  parsedError: ParsedStackTrace
): Promise<CategorizedError> {
  try {
    const input = JSON.stringify({
      errorType: parsedError.errorType,
      errorMessage: parsedError.errorMessage,
      stackFrames: parsedError.stackFrames.slice(0, 5), // Limit to first 5 frames for context
    })

    const response = await callOpenAI({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Categorize this error:\n\n${input}`,
    })

    // Try to extract JSON from response if it's wrapped in markdown code blocks
    let jsonString = response.trim()
    const jsonMatch = jsonString.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/)
    if (jsonMatch) {
      jsonString = jsonMatch[1]
    }

    let categorized: CategorizedError
    try {
      categorized = JSON.parse(jsonString) as CategorizedError
    } catch (parseError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Response: ${response.substring(0, 200)}`
      )
    }

    // Validate and normalize
    const validCategories: ErrorCategory[] = [
      "null_reference",
      "type_error",
      "async_error",
      "network_error",
      "auth_error",
      "other",
    ]

    if (!validCategories.includes(categorized.category)) {
      categorized.category = "other"
    }

    // Ensure confidence is between 0 and 1
    categorized.confidence = Math.max(0, Math.min(1, categorized.confidence || 0.5))

    // Ensure arrays exist
    categorized.commonCauses = Array.isArray(categorized.commonCauses)
      ? categorized.commonCauses
      : []
    categorized.reproductionHints = Array.isArray(categorized.reproductionHints)
      ? categorized.reproductionHints
      : []

    return categorized
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${error.message}`
      )
    }
    throw error
  }
}

