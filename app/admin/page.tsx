import React from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import {
  SESSION_COOKIE_NAME,
  verifyAdminSessionToken
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel Verifikator & Moderasi",
  robots: {
    index: false,
    follow: false
  }
};

export default async function AdminDashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifyAdminSessionToken(token);

  if (!session) {
    redirect("/admin/login");
  }

  return <AdminDashboardClient username={session.sub} />;
}

