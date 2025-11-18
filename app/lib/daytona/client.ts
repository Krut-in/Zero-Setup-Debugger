/**
 * Daytona SDK Client Setup
 * Initializes and exports configured Daytona client
 */

let daytonaClient: any = null

/**
 * Initialize Daytona client with API key
 */
export function getDaytonaClient() {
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
    const { Daytona } = require("@daytonaio/sdk")
    daytonaClient = new Daytona({ apiKey })
    return daytonaClient
  } catch (error) {
    console.error("Failed to initialize Daytona SDK:", error)
    return null
  }
}

export default getDaytonaClient

