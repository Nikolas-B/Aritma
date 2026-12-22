import React from "react";

export function AritmaLogo({
  size = "md",
  light = false,
}: {
  size?: "sm" | "md" | "lg";
  light?: boolean;
}) {
  // Bigger, sharper, unmistakably clear diagram & wordmark
  const iconDim = size === "lg" ? 58 : size === "sm" ? 36 : 48;
  const textSize =
    size === "lg" ? "text-4xl" : size === "sm" ? "text-xl" : "text-3xl";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 48 48"
        fill="none"
        className="shrink-0 drop-shadow-md"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="aritmaOrangeLime" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D5661B" />
            <stop offset="58%" stopColor="#FD9647" />
            <stop offset="100%" stopColor="#729508" />
          </linearGradient>
        </defs>
        <rect
          width="48"
          height="48"
          rx="14"
          fill={light ? "url(#aritmaOrangeLime)" : "url(#aritmaOrangeLime)"}
          stroke={light ? "rgba(237,255,184,0.45)" : "rgba(255,255,255,0.4)"}
          strokeWidth="1.5"
        />
        {/* Crisp coordinate axes */}
        <path
          d="M9 26H39M24 9V39"
          stroke="#FFF1E6"
          strokeOpacity="0.45"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Crisp axis tick marks */}
        <path
          d="M15 24V28M33 24V28M22 17H26M22 34H26"
          stroke="#FFF1E6"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {/* Signature mathematical bell/parabola curve */}
        <path
          d="M9.5 34.5C15 34.5 17.5 13.5 24 13.5C30.5 13.5 33 34.5 38.5 34.5"
          stroke="#FFFFFF"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        {/* Glowing Lime vertex point */}
        <circle cx="24" cy="13.5" r="3.8" fill="#EDFFB8" stroke="#729508" strokeWidth="1.4" />
      </svg>
      <span
        className={`${textSize} font-black tracking-tight font-sans leading-none ${
          light ? "text-white drop-shadow-sm" : "text-ink"
        }`}
      >
        aritma<span style={{ color: light ? "#B9DB51" : "#D5661B" }}>.</span>
      </span>
    </div>
  );
}
