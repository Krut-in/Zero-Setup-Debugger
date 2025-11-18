/**
 * OpenAI Client
 * 
 * Provides a configured OpenAI client and helper functions for making API calls
 * with retry logic, error handling, and proper JSON response formatting.
 */
import OpenAI from "openai"

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is not set")
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

interface CallOpenAIOptions {
  systemPrompt: string
  userPrompt: string
  model?: string
  temperature?: number
  maxRetries?: number
}

/**
 * Call OpenAI API with retry logic and error handling
 * 
 * This function handles:
 * - Automatic retries on transient failures
 * - Rate limit handling with exponential backoff
 * - Authentication error detection
 * - JSON response format validation
 * 
 * @param options - Configuration options for the API call
 * @param options.systemPrompt - System prompt for the AI
 * @param options.userPrompt - User prompt/input
 * @param options.model - Model to use (default: "gpt-4o-mini")
 * @param options.temperature - Temperature setting (default: 0.3)
 * @param options.maxRetries - Maximum retry attempts (default: 3)
 * @returns The raw response content from OpenAI (expected to be JSON)
 * @throws Error if API call fails after all retries or on authentication errors
 */
export async function callOpenAI({
  systemPrompt,
  userPrompt,
  model = "gpt-4o-mini",
  temperature = 0.3,
  maxRetries = 3,
}: CallOpenAIOptions): Promise<string> {
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await openai.chat.completions.create({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature,
        response_format: { type: "json_object" },
      })

      const content = response.choices[0]?.message?.content
      if (!content) {
        throw new Error("Empty response from OpenAI. The model may have failed to generate content.")
      }

      // Validate that content looks like JSON (since we requested json_object format)
      const trimmedContent = content.trim()
      if (!trimmedContent.startsWith("{") && !trimmedContent.startsWith("[")) {
        console.warn("OpenAI response may not be valid JSON. Content:", trimmedContent.substring(0, 100))
        // Still return it, let the caller handle parsing
      }

      return content
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))
      
      // Don't retry on certain errors
      if (error instanceof OpenAI.APIError) {
        if (error.status === 401 || error.status === 403) {
          throw new Error("OpenAI API authentication failed. Check your API key.")
        }
        if (error.status === 429) {
          // Rate limit - wait before retrying
          const waitTime = Math.min(1000 * Math.pow(2, attempt), 10000)
          if (attempt < maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, waitTime))
            continue
          }
        }
      }

      // If this is the last attempt, throw the error
      if (attempt === maxRetries) {
        throw new Error(
          `OpenAI API call failed after ${maxRetries} attempts: ${lastError.message}`
        )
      }

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
    }
  }

  throw lastError || new Error("OpenAI API call failed")
}

export default openai

