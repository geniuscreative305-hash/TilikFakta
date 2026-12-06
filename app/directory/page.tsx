import React from "react";
import type { Metadata } from "next";
import { DirectoryClient } from "@/components/DirectoryClient";
import { PublicShell } from "@/components/PublicShell";
import { getFallbackStore, isDatabaseConfigured, queryRows } from "@/lib/db";
import { OfficialAccountRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Direktori Akun dan Kanal Resmi",
  description:
    "Daftar akun media sosial dan situs resmi instansi pemerintah, lembaga kesehatan, keuangan, layanan publik, dan media pers terverifikasi."
};

async function loadInitialDirectory(): Promise<{
  items: OfficialAccountRecord[];
  total: number;
}> {
  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    const verified = store.officialAccounts
      .filter((a) => a.is_verified)
      .sort((a, b) => a.entity_name.localeCompare(b.entity_name));
    return {
      items: verified.slice(0, 12),
      total: verified.length
    };
  }

  const [countRows, rows] = await Promise.all([
    queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM official_accounts WHERE is_verified = TRUE",
      []
    ),
    queryRows<Record<string, unknown>>(
      "SELECT * FROM official_accounts WHERE is_verified = TRUE ORDER BY entity_name ASC LIMIT 12 OFFSET 0",
      []
    )
  ]);

  const items: OfficialAccountRecord[] = rows.map((r) => ({
    id: Number(r.id),
    entity_name: String(r.entity_name),
    entity_category: String(r.entity_category),
    platform: String(r.platform),
    official_handle: String(r.official_handle),
    official_url: String(r.official_url),
    description: r.description ? String(r.description) : null,
    is_verified: Boolean(r.is_verified),
    created_at:
      r.created_at instanceof Date
        ? r.created_at.toISOString()
        : String(r.created_at)
  }));

  return {
    items,
    total: Number(countRows[0]?.total ?? 0)
  };
}

export default async function DirectoryPage() {
  const data = await loadInitialDirectory();

  return (
    <PublicShell>
      <DirectoryClient initialItems={data.items} initialTotal={data.total} />
    </PublicShell>
  );
}

