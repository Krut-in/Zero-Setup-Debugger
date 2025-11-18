/**
 * Daytona SDK Client Setup
 * 
 * Initializes and exports configured Daytona client for sandbox creation.
 * 
 * NOTE: If DAYTONA_API_KEY is not set, this returns null and the sandbox manager
 * will use mock sandboxes for demo purposes. This allows the app to work without
 * Daytona credentials for testing/demo scenarios.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let daytonaClient: any = null // Daytona SDK type not available, using any as fallback

/**
 * Get or initialize the Daytona client
 * 
 * Uses singleton pattern to ensure only one client instance exists.
 * Returns null if API key is not configured or SDK initialization fails.
 * 
 * @returns Daytona client instance or null if not available
 */
export function getDaytonaClient() {
  // Return cached client if already initialized
  if (daytonaClient) {
    return daytonaClient
  }

  const apiKey = process.env.DAYTONA_API_KEY
  if (!apiKey) {
    console.warn("DAYTONA_API_KEY not set. Sandbox creation will use mock fallback.")
    return null
  }

  try {
    // Dynamic import to handle cases where SDK might not be available
    // Using require instead of import to avoid build-time errors if SDK is missing
    const { Daytona } = require("@daytonaio/sdk")
    daytonaClient = new Daytona({ apiKey })
    return daytonaClient
  } catch (error) {
    console.error("Failed to initialize Daytona SDK:", error)
    return null
  }
}

export default getDaytonaClient

