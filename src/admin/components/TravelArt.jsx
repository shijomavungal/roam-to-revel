// Soft line-art (mountains, palm, plane) used on the sidebar and the login panel.
export function TravelArt({ className = '' }) {
  return (
    <svg className={`travel-art ${className}`} viewBox="0 0 240 170" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMax slice">
      <path d="M-4 170V118l46-48 34 30 28-34 52 62 28-24 40 40V170z" fill="rgba(255,255,255,0.07)" />
      <path d="M-4 170v-30l52-34 34 24 46-40 60 52 52-28V170z" fill="rgba(255,255,255,0.08)" />
      <g stroke="rgba(255,255,255,0.4)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 170c2-26 4-40 12-60" />
        <path d="M52 110c-10-4-20-1-26 8M52 110c-4-10-14-14-24-12M52 110c6-9 16-10 24-4M52 110c10-4 20 0 24 8" />
      </g>
      <g stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="1 5">
        <path d="M60 96C100 90 130 70 168 34" />
      </g>
      <path
        d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"
        fill="rgba(255,255,255,0.85)"
        transform="translate(168 32) rotate(52) scale(1.5) translate(-11.5 -12)"
      />
    </svg>
  );
}
