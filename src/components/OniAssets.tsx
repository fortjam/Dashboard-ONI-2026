import React from 'react';

export function OniLogo({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Logo Office National d'Identification"
    >
      <defs>
        <path id="oniTopArc" d="M 18,60 A 42,42 0 1,1 102,60" />
        <path id="oniBotArc" d="M 22,68 A 38,38 0 0,0 98,68" />
        <clipPath id="oniInnerClip">
          <circle cx="60" cy="60" r="34" />
        </clipPath>
      </defs>

      {/* Outer green border & ONI orange ring */}
      <circle cx="60" cy="60" r="57" fill="#15803D" />
      <circle cx="60" cy="60" r="54" fill="#F37321" />
      <circle cx="60" cy="60" r="35" fill="#0089C4" stroke="#15803D" strokeWidth="2" />

      {/* Binary background inside blue core */}
      <g clipPath="url(#oniInnerClip)" opacity="0.38" fill="#E0F2FE" fontFamily="monospace" fontSize="9" fontWeight="700">
        <text x="27" y="42">10010101</text>
        <text x="24" y="53">01011010</text>
        <text x="26" y="64">11001011</text>
        <text x="25" y="75">01011001</text>
        <text x="29" y="86">10100110</text>
      </g>

      {/* Interlocking Gender Symbols */}
      <g stroke="#FFFFFF" strokeWidth="4.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Female */}
        <circle cx="51" cy="64" r="11" />
        <line x1="51" y1="75" x2="51" y2="90" />
        <line x1="44" y1="83" x2="58" y2="83" />
        {/* Male */}
        <circle cx="68" cy="52" r="11" />
        <line x1="76" y1="44" x2="86" y2="34" />
        <polyline points="77,34 86,34 86,43" />
      </g>

      {/* Fingerprint whorl center */}
      <g stroke="#1E293B" strokeWidth="1.3" fill="none" opacity="0.72">
        <ellipse cx="60" cy="58" rx="4.5" ry="6.5" transform="rotate(-25 60 58)" />
        <ellipse cx="60" cy="58" rx="2.4" ry="4" transform="rotate(-25 60 58)" />
      </g>

      {/* Ring Typography */}
      <text fill="#000863" fontSize="9.5" fontWeight="800" letterSpacing="0.5">
        <textPath href="#oniTopArc" startOffset="50%" textAnchor="middle">
          Office National d&apos;Identification
        </textPath>
      </text>
      <text fill="#000863" fontSize="10" fontWeight="900" letterSpacing="2">
        <textPath href="#oniBotArc" startOffset="50%" textAnchor="middle">
          • ONI •
        </textPath>
      </text>
    </svg>
  );
}

export function HaitiCoatOfArms({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 130"
      className={className}
      role="img"
      aria-label="Armoiries de la République d'Haïti"
    >
      {/* Green mound */}
      <path d="M 18,98 Q 80,82 142,98 L 136,108 Q 80,96 24,108 Z" fill="#2E7D32" />

      {/* Crossed flags */}
      <g>
        <path d="M 76,34 L 28,46 L 34,74 L 76,66 Z" fill="#00209F" />
        <path d="M 76,50 L 31,60 L 34,74 L 76,66 Z" fill="#D21034" />
        <path d="M 84,34 L 132,46 L 126,74 L 84,66 Z" fill="#00209F" />
        <path d="M 84,50 L 129,60 L 126,74 L 84,66 Z" fill="#D21034" />
      </g>

      {/* Flag poles */}
      <line x1="78" y1="26" x2="26" y2="95" stroke="#8D6E63" strokeWidth="2.5" />
      <line x1="82" y1="26" x2="134" y2="95" stroke="#8D6E63" strokeWidth="2.5" />

      {/* Royal Palm Tree */}
      <rect x="76" y="34" width="8" height="60" rx="2" fill="#8D6E63" />
      <g fill="#2E7D32">
        <path d="M 80,32 Q 52,18 42,34 Q 60,30 80,36 Z" />
        <path d="M 80,32 Q 108,18 118,34 Q 100,30 80,36 Z" />
        <path d="M 80,30 Q 60,8 48,18 Q 66,22 80,32 Z" />
        <path d="M 80,30 Q 100,8 112,18 Q 94,22 80,32 Z" />
        <path d="M 80,30 Q 80,6 80,26 Z" />
      </g>

      {/* Phrygian Cap */}
      <path d="M 73,20 Q 80,8 87,20 L 85,25 L 75,25 Z" fill="#D21034" />
      <rect x="74" y="23" width="12" height="3" fill="#00209F" />

      {/* Cannons */}
      <rect x="34" y="84" width="32" height="7" rx="3" fill="#D97706" transform="rotate(-8 50 87)" />
      <rect x="94" y="84" width="32" height="7" rx="3" fill="#D97706" transform="rotate(8 110 87)" />
      <circle cx="56" cy="95" r="7" fill="#78350F" stroke="#F59E0B" strokeWidth="1.5" />
      <circle cx="104" cy="95" r="7" fill="#78350F" stroke="#F59E0B" strokeWidth="1.5" />

      {/* Drum center */}
      <rect x="72" y="82" width="16" height="14" rx="2" fill="#F59E0B" stroke="#78350F" strokeWidth="1.2" />

      {/* Ribbon */}
      <path
        d="M 24,106 Q 80,120 136,106 L 132,116 Q 80,128 28,116 Z"
        fill="#FFFFFF"
        stroke="#94A3B8"
        strokeWidth="1"
      />
      <text
        x="80"
        y="115"
        textAnchor="middle"
        fill="#000863"
        fontSize="6.5"
        fontWeight="800"
        letterSpacing="0.4"
      >
        L&apos;UNION FAIT LA FORCE
      </text>
    </svg>
  );
}

export function FemaleSilhouetteIcon({
  className = 'w-10 h-12',
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg viewBox="0 0 40 60" className={className} style={style} fill="currentColor" aria-hidden="true">
      <circle cx="20" cy="9" r="5.5" />
      <path d="M14 17h12c2.2 0 3.8 1.5 4.4 3.7l3.2 12.2a2.2 2.2 0 0 1-4.2 1.2L26.8 24v4l4.5 14H25v14a2.2 2.2 0 0 1-4.4 0V42h-1.2v14a2.2 2.2 0 0 1-4.4 0V42H8.7l4.5-14v-4l-2.6 10.1a2.2 2.2 0 0 1-4.2-1.2l3.2-12.2C10.2 18.5 11.8 17 14 17z" />
    </svg>
  );
}

export function MaleSilhouetteIcon({
  className = 'w-10 h-12',
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg viewBox="0 0 40 60" className={className} style={style} fill="currentColor" aria-hidden="true">
      <circle cx="20" cy="9" r="5.5" />
      <path d="M12.5 17h15c2.2 0 4 1.8 4 4v14a2.2 2.2 0 0 1-4.4 0V24h-1.4v32a2.4 2.4 0 0 1-4.8 0V39h-1.8v17a2.4 2.4 0 0 1-4.8 0V24h-1.4v11a2.2 2.2 0 0 1-4.4 0V21c0-2.2 1.8-4 4-4z" />
    </svg>
  );
}

export function CoupleSilhouetteIcon({
  className = 'w-14 h-12',
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg viewBox="0 0 76 60" className={className} style={style} fill="currentColor" aria-hidden="true">
      {/* Male */}
      <circle cx="20" cy="9" r="5.2" />
      <path d="M13 17h14c2 0 3.6 1.6 3.6 3.6v13.5a2 2 0 0 1-4 0V24h-1.2v31.5a2.2 2.2 0 0 1-4.4 0V39h-2v16.5a2.2 2.2 0 0 1-4.4 0V24h-1.2v10.1a2 2 0 0 1-4 0V20.6c0-2 1.6-3.6 3.6-3.6z" />
      {/* Female */}
      <circle cx="53" cy="9" r="5.2" />
      <path d="M47 17h12c2 0 3.5 1.4 4.1 3.4l3 11.8a2 2 0 0 1-3.8 1.1L59.8 24v4l4.2 13.5h-5.8v14a2.1 2.1 0 0 1-4.2 0v-14h-2v14a2.1 2.1 0 0 1-4.2 0v-14H42l4.2-13.5v-4l-2.5 9.3a2 2 0 0 1-3.8-1.1l3-11.8c.6-2 2.1-3.4 4.1-3.4z" />
    </svg>
  );
}
