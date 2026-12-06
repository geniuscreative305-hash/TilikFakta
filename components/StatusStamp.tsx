import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  OctagonAlert,
  Smile,
  Split
} from "lucide-react";
import { CATEGORY_META, CategoryStatus } from "@/lib/types";

interface StatusStampProps {
  status: CategoryStatus;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const ICONS: Record<CategoryStatus, React.ComponentType<{ className?: string }>> = {
  TERVERIFIKASI: CheckCircle2,
  KONTEKS_KELIRU: Split,
  MENYESATKAN: AlertTriangle,
  MANIPULASI: OctagonAlert,
  SATIRE: Smile,
  BELUM_TERVERIFIKASI: HelpCircle
};

export function StatusStamp({
  status,
  size = "md",
  className = ""
}: StatusStampProps) {
  const meta = CATEGORY_META[status] || CATEGORY_META.BELUM_TERVERIFIKASI;
  const Icon = ICONS[status] || HelpCircle;

  const sizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-[11px] gap-1"
      : size === "lg"
      ? "px-3.5 py-1.5 text-xs gap-2 border-2"
      : "px-2.5 py-1 text-xs gap-1.5";

  return (
    <span
      className={
        "inline-flex items-center font-mono font-semibold uppercase tracking-wider border whitespace-nowrap " +
        meta.badgeClass +
        " " +
        sizeClass +
        " " +
        className
      }
    >
      <Icon className={size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden="true" />
      <span>{meta.shortLabel}</span>
    </span>
  );
}

