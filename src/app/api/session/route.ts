import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error && error.status !== 400 && error.status !== 401 && error.status !== 403) {
      return NextResponse.json({ code: "SESSION_UNAVAILABLE" }, { status: 503, headers });
    }
    return NextResponse.json({ accountId: user?.id ?? null }, { headers });
  } catch {
    return NextResponse.json({ code: "SESSION_UNAVAILABLE" }, { status: 503, headers });
  }
}
