import { jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "tilikfakta_admin_session";

function getSecretBytes(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    "tilikfakta-local-preview-secret-key-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

async function hasValidAdminToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getSecretBytes(), {
      algorithms: ["HS256"]
    });
    return payload.role === "admin" && typeof payload.sub === "string";
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/admin/login" ||
    pathname === "/api/admin/login" ||
    pathname === "/api/admin/logout"
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isValid = await hasValidAdminToken(token);

  if (!isValid) {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.json(
        { error: "Akses ditolak. Autentikasi verifikator diperlukan." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/admin/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"]
};

