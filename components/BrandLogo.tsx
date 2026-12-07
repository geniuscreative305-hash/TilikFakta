import React from "react";

interface BrandLogoProps {
  variant?: "full" | "compact" | "mark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "w-7 h-7 rounded-lg", inner: "w-3 h-3 rounded-[3px]", title: "text-[15px]", sub: "text-[10px]" },
  md: { box: "w-8 h-8 rounded-lg", inner: "w-3.5 h-3.5 rounded-sm", title: "text-[17px]", sub: "text-[11px]" },
  lg: { box: "w-10 h-10 rounded-xl", inner: "w-4 h-4 rounded-sm", title: "text-xl", sub: "text-xs" }
};

export function BrandLogo({
  variant = "full",
  size = "md",
  className = ""
}: BrandLogoProps) {
  const dims = SIZE_MAP[size];

  return (
    <span className={"inline-flex items-center gap-2.5 select-none " + className}>
      <span
        className={
          "bg-obsidian flex items-center justify-center shrink-0 " + dims.box
        }
        aria-hidden="true"
      >
        <span className={"bg-cobalt block " + dims.inner} />
      </span>

      {variant !== "mark" && (
        <span className="flex flex-col leading-none">
          <span
            className={
              "font-sans font-bold tracking-tight text-obsidian " + dims.title
            }
          >
            TilikFakta
          </span>
          {variant === "full" && (
            <span
              className={
                "font-mono text-slateink mt-0.5 tracking-wide " + dims.sub
              }
            >
              Verifikasi &amp; Forensik Digital
            </span>
          )}
        </span>
      )}
    </span>
  );
}
