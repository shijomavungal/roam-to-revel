/** Rich travel line-art for the admin login left panel. */
export function LoginTravelScene({ className = '' }) {
  return (
    <svg
      className={`login-travel-scene ${className}`}
      viewBox="0 0 640 420"
      fill="none"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="loginSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <linearGradient id="loginLand" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.05)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="640" height="180" fill="url(#loginSky)" />

      {/* Distant islands / hills */}
      <path d="M0 320 C80 280 140 300 210 270 C280 240 330 290 400 255 C470 220 530 275 640 240 V420 H0 Z" fill="url(#loginLand)" />
      <path d="M0 360 C110 330 180 350 250 320 C340 280 400 340 480 310 C550 285 590 320 640 300 V420 H0 Z" fill="rgba(255,255,255,0.08)" />

      {/* Soft water band */}
      <path d="M0 378 C120 368 220 386 320 372 C430 356 520 380 640 366 V420 H0 Z" fill="rgba(122,168,255,0.14)" />

      <g stroke="rgba(219,229,251,0.55)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {/* Palm tree */}
        <path d="M92 360 C96 300 98 268 104 230" />
        <path d="M104 236 C78 228 58 236 46 254" />
        <path d="M104 232 C86 214 74 206 58 206" />
        <path d="M104 234 C118 214 138 208 158 214" />
        <path d="M104 238 C128 232 148 240 162 256" />

        {/* Suitcase */}
        <rect x="168" y="292" width="78" height="54" rx="8" fill="rgba(255,255,255,0.06)" />
        <path d="M186 292 V280 C186 274 190 270 196 270 H218 C224 270 228 274 228 280 V292" />
        <path d="M168 318 H246" />
        <circle cx="232" cy="318" r="3.5" fill="rgba(245,165,36,0.85)" stroke="none" />

        {/* Passport / tickets */}
        <rect x="268" y="304" width="46" height="60" rx="5" transform="rotate(-8 268 304)" fill="rgba(255,255,255,0.07)" />
        <path d="M276 318 H300 M276 330 H296 M276 342 H292" opacity="0.7" />
        <rect x="300" y="318" width="52" height="34" rx="4" transform="rotate(10 300 318)" fill="rgba(255,255,255,0.05)" />
        <path d="M312 332 H340 M312 342 H332" opacity="0.65" />

        {/* Camera */}
        <rect x="372" y="312" width="58" height="40" rx="8" fill="rgba(255,255,255,0.06)" />
        <circle cx="401" cy="332" r="12" />
        <circle cx="401" cy="332" r="5" fill="rgba(245,165,36,0.5)" stroke="none" />
        <path d="M384 312 V304 H398 V312" />

        {/* Compass */}
        <circle cx="470" cy="250" r="28" fill="rgba(255,255,255,0.05)" />
        <circle cx="470" cy="250" r="18" />
        <path d="M470 236 L476 250 L470 264 L464 250 Z" fill="rgba(245,165,36,0.75)" stroke="rgba(245,165,36,0.9)" />
        <path d="M470 222 V228 M470 272 V278 M442 250 H448 M492 250 H498" opacity="0.7" />

        {/* Landmark arches */}
        <path d="M528 360 V286 H560 V360" />
        <path d="M534 286 C534 268 554 268 554 286" />
        <path d="M538 360 V312 H550 V360" />
        <path d="M568 360 V300 H612 V360" />
        <path d="M576 300 V276 H604 V300" />
        <path d="M584 360 V324 H596 V360" />
      </g>

      {/* Flight path + plane */}
      <path
        d="M70 120 C160 90 250 150 340 110 C410 80 470 70 560 96"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.6"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <g transform="translate(548 88) rotate(18)">
        <path
          d="M0 0 L28 8 L0 16 L6 8 Z"
          fill="rgba(255,255,255,0.92)"
        />
        <path d="M8 8 H-10" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Map pins */}
      <g fill="rgba(245,165,36,0.9)" stroke="none">
        <path d="M214 168 C214 156 224 148 236 148 C248 148 258 156 258 168 C258 184 236 204 236 204 C236 204 214 184 214 168 Z" />
        <circle cx="236" cy="168" r="5" fill="#0a2252" />
        <path d="M486 150 C486 140 494 134 504 134 C514 134 522 140 522 150 C522 163 504 180 504 180 C504 180 486 163 486 150 Z" />
        <circle cx="504" cy="150" r="4.5" fill="#0a2252" />
      </g>

      {/* Soft sun / glow */}
      <circle cx="560" cy="58" r="22" fill="rgba(245,165,36,0.16)" />
      <circle cx="560" cy="58" r="10" fill="rgba(245,165,36,0.28)" />
    </svg>
  );
}
