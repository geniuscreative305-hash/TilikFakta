import React from "react";

interface BrandLogoProps {
  variant?: "full" | "compact" | "mark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 28, title: "text-base", sub: "text-[10px]" },
  md: { box: 36, title: "text-xl", sub: "text-[11px]" },
  lg: { box: 44, title: "text-2xl", sub: "text-xs" }
};

export function BrandLogo({
  variant = "full",
  size = "md",
  className = ""
}: BrandLogoProps) {
  const dims = SIZE_MAP[size];

  return (
    <span className={"inline-flex items-center gap-2.5 select-none " + className}>
      <svg
        width={dims.box}
        height={dims.box}
        viewBox="0 0 512 512"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="512" height="512" rx="112" fill="#1B4332" />
        <rect
          x="76"
          y="76"
          width="360"
          height="360"
          rx="28"
          stroke="#F8F7F4"
          strokeWidth="22"
        />
        <line
          x1="128"
          y1="148"
          x2="384"
          y2="148"
          stroke="#F8F7F4"
          strokeWidth="26"
          strokeLinecap="square"
        />
        <line
          x1="256"
          y1="148"
          x2="256"
          y2="372"
          stroke="#F8F7F4"
          strokeWidth="26"
          strokeLinecap="square"
        />
        <circle
          cx="256"
          cy="272"
          r="88"
          stroke="#F8F7F4"
          strokeWidth="22"
          fill="#1B4332"
        />
        <path
          d="M214 274 L244 304 L306 238"
          stroke="#F8F7F4"
          strokeWidth="24"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <circle cx="384" cy="384" r="22" fill="#D97706" />
      </svg>

      {variant !== "mark" && (
        <span className="flex flex-col leading-none">
          <span
            className={
              "font-serif font-bold tracking-tight text-ink " + dims.title
            }
          >
            Tilik<span className="text-editorial">Fakta</span>
          </span>
          {variant === "full" && (
            <span
              className={
                "font-mono uppercase tracking-[0.14em] text-graphite mt-0.5 " +
                dims.sub
              }
            >
              Arsip &amp; Validator Publik
            </span>
          )}
        </span>
      )}
    </span>
  );
}

