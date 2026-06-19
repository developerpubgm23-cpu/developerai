import React from 'react';

interface ZetAILogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  textColor?: string;
  variant?: 'light' | 'dark' | 'color';
}

export default function ZetAILogo({
  size = 32,
  className = '',
  showText = false,
  textColor = 'text-gray-900',
  variant = 'color'
}: ZetAILogoProps) {
  // SVG gradients
  const gradientId = "zetai-logo-gradient";
  const cyanGradId = "zetai-logo-cyan-grad";

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 hover:scale-110"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" /> {/* bright cyan */}
            <stop offset="50%" stopColor="#0ea5e9" /> {/* sky blue */}
            <stop offset="100%" stopColor="#2563eb" /> {/* royal blue */}
          </linearGradient>
          <linearGradient id={cyanGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="-2" dy="2" stdDeviation="3" floodOpacity="0.3" />
          </filter>
        </defs>

        {/* Left/Back Pill: Longer, lower */}
        <rect
          x="20"
          y="38"
          width="21"
          height="52"
          rx="10.5"
          transform="rotate(-22 30.5 64)"
          fill={variant === 'color' ? `url(#${gradientId})` : 'currentColor'}
        />

        {/* Right/Front Pill: Shorter, higher, overlaps with light shadow effect */}
        <rect
          x="39"
          y="22"
          width="21"
          height="42"
          rx="10.5"
          transform="rotate(-22 49.5 43)"
          fill={variant === 'color' ? `url(#${cyanGradId})` : 'currentColor'}
          filter="url(#shadow)"
        />
      </svg>

      {showText && (
        <span className={`font-display font-bold text-lg sm:text-xl tracking-tight ${textColor}`}>
          Zet<span className="text-blue-600">AI</span>
        </span>
      )}
    </div>
  );
}
