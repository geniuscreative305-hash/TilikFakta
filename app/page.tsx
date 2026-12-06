import React from "react";
import { HomePortalClient } from "@/components/HomePortalClient";
import { PublicShell } from "@/components/PublicShell";
import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows
} from "@/lib/db";
import { getPublicTransparencyStats } from "@/lib/repository-service";
import { RepositoryRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadInitialArchive(): Promise<{
  items: RepositoryRecord[];
  total: number;
}> {
  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    const published = store.repositories
      .filter((r) => r.is_published)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return {
      items: published.slice(0, 10),
      total: published.length
    };
  }

  const [countRows, rows] = await Promise.all([
    queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM verified_repository WHERE is_published = TRUE",
      []
    ),
    queryRows<Record<string, unknown>>(
      "SELECT * FROM verified_repository WHERE is_published = TRUE ORDER BY updated_at DESC LIMIT 10 OFFSET 0",
      []
    )
  ]);

  return {
    items: rows.map(mapRepositoryRow),
    total: Number(countRows[0]?.total ?? 0)
  };
}

export default async function HomePage() {
  const [stats, archive] = await Promise.all([
    getPublicTransparencyStats(),
    loadInitialArchive()
  ]);

  return (
    <PublicShell>
      <HomePortalClient
        initialStats={stats}
        initialArchive={archive.items}
        initialTotal={archive.total}
      />
    </PublicShell>
  );
}

