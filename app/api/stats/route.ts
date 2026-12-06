import { NextResponse } from "next/server";
import { getPublicTransparencyStats } from "@/lib/repository-service";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const stats = await getPublicTransparencyStats();
    return NextResponse.json(stats, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
      }
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat indikator transparansi redaksi." },
      { status: 500 }
    );
  }
}

