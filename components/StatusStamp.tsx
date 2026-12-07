import React from "react";
import { CATEGORY_META, CategoryStatus } from "@/lib/types";

interface StatusStampProps {
  status: CategoryStatus;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const DOT_COLORS: Record<CategoryStatus, string> = {
  TERVERIFIKASI: "bg-[#047857]",
  KONTEKS_KELIRU: "bg-[#B45309]",
  MENYESATKAN: "bg-[#B45309]",
  MANIPULASI: "bg-[#BE123C]",
  SATIRE: "bg-[#4338CA]",
  BELUM_TERVERIFIKASI: "bg-[#475569]"
};

export function StatusStamp({
  status,
  size = "md",
  className = ""
}: StatusStampProps) {
  const meta = CATEGORY_META[status] || CATEGORY_META.BELUM_TERVERIFIKASI;
  const dotColor = DOT_COLORS[status] || "bg-[#475569]";

  const sizeClass =
    size === "sm"
      ? "px-2.5 py-0.5 text-[11px] gap-1.5"
      : size === "lg"
      ? "px-3.5 py-1.5 text-xs gap-2"
      : "px-2.5 py-1 text-xs gap-1.5";

  return (
    <span
      className={
        "inline-flex items-center rounded-full font-mono font-medium uppercase tracking-wide border whitespace-nowrap " +
        meta.badgeClass +
        " " +
        sizeClass +
        " " +
        className
      }
    >
      <span
        className={"w-1.5 h-1.5 rounded-full shrink-0 " + dotColor}
        aria-hidden="true"
      />
      <span>{meta.shortLabel}</span>
    </span>
  );
}
