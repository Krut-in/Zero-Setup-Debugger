import { callOpenAI } from "./client"
import type { ExecutionStep } from "@/app/types/investigation"
import type { ErrorCategory } from "./errorCategorizer"
import type { Hypothesis } from "@/app/types/investigation"

export interface HypothesisGenerationInput {
  errorCategory: ErrorCategory
  errorMessage: string
  executionPath: ExecutionStep[]
  userJourney?: string
  codeContext?: string
}

const SYSTEM_PROMPT = `You are a Hypothesis Generator who creates testable reproduction scenarios.

TASK:
Given error analysis and code flow, generate specific hypotheses about how to reproduce the bug.

OUTPUT FORMAT:
Return ONLY valid JSON with 3-4 hypotheses:
{
  "hypotheses": [
    {
      "id": number,
      "description": "Clear statement of when bug occurs",
      "testScenario": "Exact steps to reproduce",
      "expectedBehavior": "What should happen",
      "actualBehavior": "What error occurs",
      "confidence": number (0-1),
      "testScript": "Pseudocode or actual code to test this"
    }
  ]
}

RULES:
- Generate 3-4 hypotheses, ordered by likelihood (highest confidence first)
- Each must be specific and testable
- Include concrete test scenarios
- Consider user journey if provided
- Test scripts should be executable (API calls, function invocations)
- Confidence based on error pattern match
- IDs should be sequential starting from 1`

export async function generateHypotheses(
  input: HypothesisGenerationInput
): Promise<Hypothesis[]> {
  try {
    const prompt = JSON.stringify(
      {
        errorCategory: input.errorCategory,
        errorMessage: input.errorMessage,
        executionPath: input.executionPath,
        userJourney: input.userJourney || null,
        codeContext: input.codeContext || null,
      },
      null,
      2
    )

    const response = await callOpenAI({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Generate hypotheses for this error:\n\n${prompt}`,
    })

    // Try to extract JSON from response if it's wrapped in markdown code blocks
    let jsonString = response.trim()
    const jsonMatch = jsonString.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/)
    if (jsonMatch) {
      jsonString = jsonMatch[1]
    }

    let result: { hypotheses: Hypothesis[] }
    try {
      result = JSON.parse(jsonString) as { hypotheses: Hypothesis[] }
    } catch (parseError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${parseError instanceof Error ? parseError.message : "Unknown error"}. Response: ${response.substring(0, 200)}`
      )
    }

    if (!Array.isArray(result.hypotheses)) {
      throw new Error("Invalid hypotheses format")
    }

    const hypotheses = result.hypotheses.slice(0, 4)

    return hypotheses.map((hyp, index) => ({
      id: hyp.id?.toString() || (index + 1).toString(),
      description: hyp.description || "No description",
      testScenario: hyp.testScenario || "No test scenario",
      expectedBehavior: hyp.expectedBehavior || "Expected behavior not specified",
      actualBehavior: hyp.actualBehavior || input.errorMessage,
      confidence: Math.max(0, Math.min(1, hyp.confidence || 0.5)),
      testScript: hyp.testScript || "No test script provided",
      result: hyp.result || "pending",
    }))
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${error.message}`
      )
    }
    throw error
  }
}

