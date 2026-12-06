import { NextRequest, NextResponse } from "next/server";
import {
  clearAdminSessionCookies,
  getAuthenticatedAdmin,
  getClientIp,
  hashIpAddress
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const session = await getAuthenticatedAdmin(request);
    if (session) {
      await recordAuditLog({
        actionType: "ADMIN_LOGOUT",
        targetEntity: "admin_session",
        targetId: session.sub,
        actionDetail: "Verifikator keluar dari sesi panel moderasi.",
        ipHash: hashIpAddress(getClientIp(request))
      });
    }
    const response = NextResponse.json({ ok: true });
    clearAdminSessionCookies(response);
    return response;
  } catch {
    const response = NextResponse.json({ ok: true });
    clearAdminSessionCookies(response);
    return response;
  }
}

