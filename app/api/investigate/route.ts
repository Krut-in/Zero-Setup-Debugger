import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    
    // TODO: Implement investigation logic
    const investigationId = crypto.randomUUID()
    
    return NextResponse.json({ investigationId })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to create investigation" },
      { status: 500 }
    )
  }
}

