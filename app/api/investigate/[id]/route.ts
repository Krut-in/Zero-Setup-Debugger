/**
 * API Route: GET /api/investigate/[id]
 * 
 * Retrieve investigation details by ID.
 * Handles Date serialization for JSON responses.
 */
import { NextResponse } from "next/server"
import { getInvestigation } from "@/app/lib/investigationStore"
import type { Investigation } from "@/app/types/investigation"

/**
 * Serialize investigation for JSON response (converts Date to ISO string)
 */
function serializeInvestigation(investigation: Investigation) {
  return {
    ...investigation,
    createdAt: investigation.createdAt.toISOString(),
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    // Validate ID format (basic UUID check)
    if (!id || typeof id !== "string" || id.trim().length === 0) {
      return NextResponse.json(
        { error: "Invalid investigation ID format" },
        { status: 400 }
      )
    }

    const investigation = getInvestigation(id)

    if (!investigation) {
      return NextResponse.json(
        { error: "Investigation not found" },
        { status: 404 }
      )
    }

    // Serialize Date objects for JSON response
    return NextResponse.json(serializeInvestigation(investigation))
  } catch (error) {
    console.error("Failed to retrieve investigation:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to retrieve investigation",
      },
      { status: 500 }
    )
  }
}

