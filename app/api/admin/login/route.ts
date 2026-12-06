import { NextRequest, NextResponse } from "next/server";
import {
  attachAdminSessionCookies,
  checkLoginLockout,
  clearLoginFailures,
  createAdminSessionToken,
  getClientIp,
  hashIpAddress,
  recordLoginFailure,
  verifyAdminCredentials
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/db";
import { adminLoginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(request);
    const ipHash = hashIpAddress(ip);

    const lockout = checkLoginLockout(ip);
    if (lockout.locked) {
      return NextResponse.json(
        {
          error:
            "Terlalu banyak percobaan login gagal. Akses dikunci sementara selama " +
            Math.ceil(lockout.retryAfterSeconds / 60) +
            " menit."
        },
        {
          status: 429,
          headers: { "Retry-After": String(lockout.retryAfterSeconds) }
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const isValid = verifyAdminCredentials(
      parsed.data.username,
      parsed.data.password
    );
    if (!isValid) {
      const failure = recordLoginFailure(ip);
      await recordAuditLog({
        actionType: "ADMIN_LOGIN_FAILED",
        targetEntity: "admin_session",
        targetId: parsed.data.username.slice(0, 40),
        actionDetail: failure.locked
          ? "Gagal login ke-5; IP diblokir sementara 15 menit."
          : "Percobaan login gagal (sisa percobaan: " +
            failure.attemptsRemaining +
            ").",
        ipHash
      });

      return NextResponse.json(
        {
          error: failure.locked
            ? "Batas 5 kali gagal login tercapai. IP diblokir sementara selama 15 menit."
            : "Username atau password tidak sesuai. Sisa percobaan: " +
              failure.attemptsRemaining +
              "."
        },
        { status: failure.locked ? 429 : 401 }
      );
    }

    clearLoginFailures(ip);
    const { token, csrfToken } = await createAdminSessionToken(
      parsed.data.username.trim()
    );

    await recordAuditLog({
      actionType: "ADMIN_LOGIN_SUCCESS",
      targetEntity: "admin_session",
      targetId: parsed.data.username.trim(),
      actionDetail: "Verifikator berhasil masuk ke panel moderasi TilikFakta.",
      ipHash
    });

    const response = NextResponse.json({
      ok: true,
      username: parsed.data.username.trim(),
      csrf_token: csrfToken
    });
    attachAdminSessionCookies(response, token, csrfToken);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses login verifikator." },
      { status: 500 }
    );
  }
}

