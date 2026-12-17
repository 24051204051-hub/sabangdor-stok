import { useId } from 'react';

interface SabangdorLogoProps {
  className?: string;
  label?: string;
}

export function SabangdorLogo({
  className = 'w-10 h-10',
  label = 'Logo Dimsum Mentai Sabangdor',
}: SabangdorLogoProps) {
  const clipId = useId();

  return (
    <svg
      className={className}
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M 35 150 C 42 103, 155 100, 164 151 C 168 171, 134 175, 112 158 C 93 145, 70 176, 41 165 C 32 161, 33 155, 35 150 Z" />
        </clipPath>
      </defs>

      <circle cx="100" cy="100" r="96" fill="#DE3522" />

      {/* Alis */}
      <path d="M 34 44 L 86 58" stroke="#0B0B0B" strokeWidth="9" strokeLinecap="square" />
      <path d="M 164 43 L 116 57" stroke="#0B0B0B" strokeWidth="9" strokeLinecap="square" />

      {/* Mata Kiri */}
      <circle cx="63" cy="83" r="25" fill="#0B0B0B" />
      <circle cx="63" cy="83" r="19" fill="#FFFFFF" />
      <circle cx="65" cy="83" r="13.5" fill="#0B0B0B" />
      <path d="M 65 83 L 78 76 A 13.5 13.5 0 0 1 78 90 Z" fill="#FFFFFF" />

      {/* Mata Kanan */}
      <circle cx="134" cy="83" r="21" fill="#0B0B0B" />
      <circle cx="134" cy="83" r="15.5" fill="#FFFFFF" />
      <circle cx="136" cy="83" r="11" fill="#0B0B0B" />
      <path d="M 136 83 L 147 77 A 11 11 0 0 1 147 89 Z" fill="#FFFFFF" />

      {/* Hidung */}
      <path
        d="M 96 96 Q 111 101 95 109"
        fill="none"
        stroke="#0B0B0B"
        strokeWidth="5.5"
        strokeLinecap="round"
      />

      {/* Mulut & Gigi */}
      <path
        d="M 35 150 C 42 103, 155 100, 164 151 C 168 171, 134 175, 112 158 C 93 145, 70 176, 41 165 C 32 161, 33 155, 35 150 Z"
        fill="#0B0B0B"
      />
      <g clipPath={`url(#${clipId})`} fill="#FFFFFF">
        <circle cx="52" cy="127" r="6" />
        <circle cx="67" cy="120" r="6" />
        <circle cx="83" cy="116" r="6" />
        <circle cx="99" cy="115" r="6" />
        <circle cx="115" cy="116" r="6" />
        <circle cx="131" cy="120" r="6" />
        <circle cx="146" cy="127" r="6" />
        <circle cx="56" cy="166" r="6" />
        <circle cx="72" cy="162" r="5.5" />
        <circle cx="126" cy="167" r="5.5" />
        <circle cx="143" cy="169" r="6" />
      </g>

      <text
        x="98"
        y="137"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="'Plus Jakarta Sans', sans-serif"
        fontWeight="700"
        fontSize="19"
        letterSpacing="0.5"
        transform="rotate(-4 98 137)"
      >
        Sabang
      </text>
      <text
        x="115"
        y="160"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="'Plus Jakarta Sans', sans-serif"
        fontWeight="800"
        fontSize="24"
        letterSpacing="0.8"
        transform="rotate(6 115 160)"
      >
        DOR!
      </text>
    </svg>
  );
}
