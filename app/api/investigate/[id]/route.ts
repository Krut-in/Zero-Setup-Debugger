import { NextResponse } from "next/server"
import { getInvestigation } from "@/app/lib/investigationStore"

/**
 * GET /api/investigate/[id]
 * Retrieve investigation details by ID
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const investigation = getInvestigation(id)

    if (!investigation) {
      return NextResponse.json(
        { error: "Investigation not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(investigation)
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

