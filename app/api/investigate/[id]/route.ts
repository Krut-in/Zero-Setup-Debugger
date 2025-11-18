import { NextResponse } from "next/server"
import { getInvestigation } from "@/app/lib/investigationStore"

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const investigation = getInvestigation(params.id)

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

