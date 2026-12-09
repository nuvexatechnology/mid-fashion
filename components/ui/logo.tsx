import React from "react";
import Link from "next/link";

interface LogoProps {
  variant?: "full" | "mark";
  size?: "sm" | "md" | "lg" | "xl" | number;
  className?: string;
  href?: string;
  priority?: boolean;
}

export function Logo({
  variant = "full",
  size = "md",
  className = "",
  href,
}: LogoProps) {
  let height = 36;
  if (typeof size === "number") {
    height = size;
  } else {
    switch (size) {
      case "sm":
        height = 28;
        break;
      case "md":
        height = 36;
        break;
      case "lg":
        height = 44;
        break;
      case "xl":
        height = 54;
        break;
    }
  }

  const isFull = variant === "full";
  const fontSize = Math.max(16, Math.round(height * 0.5));

  const content = (
    <div
      className={`inline-flex items-center gap-2.5 shrink-0 transition-opacity duration-200 group-hover:opacity-90 select-none ${className}`}
      style={{ height }}
      aria-label="midfashion"
    >
      {/* Bespoke Interlocking MF Couture Crest (No Box) */}
      <svg
        width={height}
        height={height}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        {/* Subtle circular hairline seal */}
        <circle
          cx="24"
          cy="24"
          r="21.5"
          stroke="#374957"
          strokeWidth="1.25"
        />
        <path
          d="M24 2.5A21.5 21.5 0 0 1 45.5 24"
          stroke="#CFC27E"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Sculpted M */}
        <path
          d="M11 33V16L20.5 27L30 16V33"
          stroke="#F4F6F8"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Interlocking F */}
        <path
          d="M28 16H37M28 24H35"
          stroke="#CFC27E"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="20.5" cy="14" r="1.6" fill="#CFC27E" />
      </svg>

      {isFull && (
        <div className="flex flex-col justify-center leading-none">
          <div className="flex items-baseline" style={{ fontSize }}>
            <span className="font-light tracking-[0.26em] uppercase text-[#F4F6F8]">
              MID
            </span>
            <span className="font-serif italic font-bold tracking-[0.06em] text-[#CFC27E] ml-0.5">
              fashion
            </span>
          </div>
          {height >= 34 && (
            <div className="flex items-center gap-2 mt-1">
              <span className="h-px w-4 bg-[#CFC27E]/70" />
              <span className="text-[7.5px] font-semibold tracking-[0.34em] uppercase text-[#9AAAB8]">
                ATELIER
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center group">
        {content}
      </Link>
    );
  }

  return content;
}

export default Logo;