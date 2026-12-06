import React from "react";
import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { SimulationClient } from "@/components/SimulationClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Simulasi Literasi Digital",
  description:
    "Uji ketelitian membaca klaim media sosial melalui 5 studi kasus nyata dari arsip cek fakta TilikFakta."
};

export default function SimulationPage() {
  return (
    <PublicShell>
      <SimulationClient />
    </PublicShell>
  );
}

