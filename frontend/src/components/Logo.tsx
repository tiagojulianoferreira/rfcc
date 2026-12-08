/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface LogoProps {
  className?: string;
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = 'h-14', showText = true }) => {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <svg
        viewBox="0 0 240 240"
        className="w-14 h-14 flex-shrink-0"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <g
          fill="var(--color-brand-primary)"
          fontWeight="bold"
          fontFamily="sans-serif"
          fontSize="24"
          className="select-none"
        >
          <text x="35" y="55" transform="rotate(-20, 35, 55)" textAnchor="middle">R</text>
          <text x="75" y="32" transform="rotate(-8, 75, 32)" textAnchor="middle">F</text>
          <text x="120" y="26" textAnchor="middle">C</text>
          <text x="165" y="32" transform="rotate(8, 165, 32)" textAnchor="middle">C</text>
        </g>

        <path
          d="M 38 68 C 75 48, 125 48, 162 68"
          stroke="var(--color-brand-primary)"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />

        <path
          d="M 40 88 C 45 88, 55 95, 60 115 L 94 195 L 150 88 C 158 82, 165 81, 172 81 L 155 81 C 145 81, 130 98, 110 135 L 94 165 L 75 120 C 65 100, 55 88, 40 88 Z"
          fill="var(--color-brand-primary)"
        />

        <path
          d="M 15 195 C 45 170, 75 152, 115 145 C 130 142, 145 141, 155 143"
          stroke="#2E8B57"
          strokeWidth="6.5"
          strokeLinecap="round"
          fill="none"
        />

        <path
          d="M 80 148 C 75 130, 85 110, 100 95 C 110 105, 105 125, 96 145 C 92 142, 88 141, 80 148 Z"
          fill="#2E8B57"
        />
        <path
          d="M 100 95 L 96 104 L 104 106 L 98 116 L 106 118 L 94 135 Z"
          fill="#2E8B57"
        />

        <g transform="translate(145, 110)">
          <path d="M 10 32 C -5 20, -15 12, -22 18 C -25 25, -15 35, 2 38 Z" fill="#2E8B57" />
          <path d="M 10 14 C -8 5, -20 15, -24 3 C -10 -8, 2 -2, 12 5 Z" fill="#2E8B57" />
          <path d="M 0 25 C -15 35, -20 5, -5 -5 C 15 -10, 30 -2, 28 15 C 26 30, 10 35, 0 25 Z" fill="#ECA3BA" />
          <path d="M 3 15 C -5 22, -10 10, -2 3 C 8 -3, 18 2, 16 11 C 14 18, 8 20, 3 15 Z" fill="#F48FB1" />
          <path d="M -8 16 C -12 25, -2 34, 4 28 C 10 22, 12 14, 0 10" fill="#ECA3BA" stroke="#D81B60" strokeWidth="1.5" />
          <path d="M 15 5 C 22 12, 18 22, 10 22" stroke="#FFF" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M -5 5 C -2 -2, 8 -2, 12 4" stroke="#FFF" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>

        <text
          x="120"
          y="232"
          fill="var(--color-brand-primary)"
          fontWeight="900"
          fontSize="22"
          textAnchor="middle"
          fontFamily="sans-serif"
          letterSpacing="0.5"
        >
          Tubarão, SC
        </text>
      </svg>

      {showText && (
        <div className="flex items-center gap-2.5 font-sans select-none border-l border-brand-border pl-3">
          <div className="flex flex-col">
            <span className="font-extrabold text-brand-primary text-sm md:text-base tracking-tight leading-tight uppercase">
              Rede Feminina
            </span>
            <span className="font-bold text-brand-primary text-xs md:text-sm tracking-tight leading-tight uppercase">
              de Combate ao Câncer
            </span>
            <span className="font-semibold text-brand-text-secondary text-[10px] md:text-xs tracking-wider leading-none mt-1">
              de Tubarão — Uso Interno
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default Logo;