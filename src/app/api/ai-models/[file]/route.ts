import { NextResponse } from "next/server";
import { assertUser } from "@/lib/auth/session";
import { assertSameOrigin, errorResponse } from "@/lib/http/route-handler";
import { getAiModelUrl } from "@/services/ai-models/ai-model.service";

// The first request for a file copies it (up to 151 MB) to our bucket.
export const maxDuration = 300;

/** Link to a model file of the editor's AI masks (called by vendor/lightcraft/ai). POST: the first call writes to storage. */
export async function POST(request: Request, { params }: { params: Promise<{ file: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await assertUser();
    return NextResponse.json({ url: await getAiModelUrl(user.id, (await params).file) });
  } catch (error) {
    return errorResponse(error);
  }
}
