import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1B4332",
          borderRadius: 40
        }}
      >
        <svg
          width="140"
          height="140"
          viewBox="0 0 512 512"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="48"
            y="48"
            width="416"
            height="416"
            rx="32"
            stroke="#F8F7F4"
            strokeWidth="26"
          />
          <line
            x1="108"
            y1="136"
            x2="404"
            y2="136"
            stroke="#F8F7F4"
            strokeWidth="30"
          />
          <line
            x1="256"
            y1="136"
            x2="256"
            y2="392"
            stroke="#F8F7F4"
            strokeWidth="30"
          />
          <circle
            cx="256"
            cy="274"
            r="96"
            stroke="#F8F7F4"
            strokeWidth="26"
            fill="#1B4332"
          />
          <path
            d="M210 276 L244 310 L310 238"
            stroke="#F8F7F4"
            strokeWidth="28"
          />
          <circle cx="396" cy="396" r="26" fill="#D97706" />
        </svg>
      </div>
    ),
    { ...size }
  );
}

