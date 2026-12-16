import { NextResponse } from "next/server";
import {
  publishDueScheduledArticles,
  validateSchedulerSecret,
} from "@/lib/publisher";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = validateSchedulerSecret(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || "Unauthorized" },
      {
        status: auth.status,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  try {
    const result = await publishDueScheduledArticles();
    return NextResponse.json(
      {
        success: true,
        ...result,
        executedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error(
      "[INTERNAL_PUBLISH_SCHEDULED_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to execute scheduled publishing batch." },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
