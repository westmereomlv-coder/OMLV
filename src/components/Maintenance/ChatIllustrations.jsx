import React from 'react';

export const TankerHeaderArt = ({ className }) => (
  <svg
    viewBox="0 0 180 90"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <ellipse cx="95" cy="80" rx="72" ry="5" fill="#0F172A" fillOpacity="0.28" />
    {/* Tanker barrel */}
    <rect x="64" y="25" width="96" height="36" rx="14" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="2" />
    <rect x="68" y="34" width="88" height="7" rx="3.5" fill="#38BDF8" fillOpacity="0.45" />
    <rect x="74" y="45" width="44" height="4" rx="2" fill="#F59E0B" fillOpacity="0.85" />
    {/* Chassis */}
    <rect x="24" y="59" width="132" height="7" rx="3" fill="#1E293B" />
    {/* Cab */}
    <path
      d="M22 59V37C22 32 26 28 31 28H54C58 28 61 31 61 35V59H22Z"
      fill="#FFFFFF"
      stroke="#93C5FD"
      strokeWidth="2"
    />
    <path d="M27 34H47V46H25L27 34Z" fill="#BAE6FD" stroke="#38BDF8" strokeWidth="1.2" />
    <rect x="22" y="50" width="18" height="6" rx="2" fill="#60A5FA" />
    <circle cx="24" cy="54" r="2.2" fill="#FBBF24" />
    {[40, 82, 102, 136].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy="68" r="9" fill="#0F172A" />
        <circle cx={cx} cy="68" r="4.2" fill="#CBD5E1" />
      </g>
    ))}
  </svg>
);

export const DailyMaintAnimatedArt = ({ className }) => (
  <svg
    viewBox="0 0 320 148"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <style>{`
      .dm-gear-cw {
        transform-box: fill-box;
        transform-origin: center;
        animation: dmSpinCW 9s linear infinite;
      }
      .dm-gear-ccw {
        transform-box: fill-box;
        transform-origin: center;
        animation: dmSpinCCW 7s linear infinite;
      }
      .dm-wrench-bob {
        transform-box: fill-box;
        transform-origin: center;
        animation: dmWrenchBob 3.2s ease-in-out infinite;
      }
      .dm-pulse-led {
        animation: dmLedPulse 2s ease-in-out infinite;
      }
      @keyframes dmSpinCW {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes dmSpinCCW {
        from { transform: rotate(360deg); }
        to { transform: rotate(0deg); }
      }
      @keyframes dmWrenchBob {
        0%, 100% { transform: translateY(0px) rotate(-6deg); }
        50% { transform: translateY(-4px) rotate(4deg); }
      }
      @keyframes dmLedPulse {
        0%, 100% { opacity: 0.45; transform: scale(0.95); }
        50% { opacity: 1; transform: scale(1.1); }
      }
    `}</style>

    {/* Floor platform */}
    <ellipse cx="160" cy="134" rx="140" ry="9" fill="#CBD5E1" fillOpacity="0.45" />
    <rect x="26" y="124" width="268" height="6" rx="3" fill="#E2E8F0" />

    {/* Animated Rotating Gears (Top Left Background) */}
    <g className="dm-gear-cw" opacity="0.88">
      <circle cx="52" cy="44" r="18" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="2.5" strokeDasharray="6 4" />
      <circle cx="52" cy="44" r="7" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
    </g>
    <g className="dm-gear-ccw" opacity="0.88">
      <circle cx="82" cy="64" r="12" fill="#E0E7FF" stroke="#6366F1" strokeWidth="2.2" strokeDasharray="5 3.5" />
      <circle cx="82" cy="64" r="4.5" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="1.8" />
    </g>

    {/* Diagnostic Monitor Stand (Right) */}
    <rect x="238" y="64" width="52" height="36" rx="7" fill="#1E293B" stroke="#3B82F6" strokeWidth="2" />
    <rect x="244" y="70" width="40" height="22" rx="4" fill="#0F172A" />
    <path d="M248 83L255 77L261 84L269 74L278 80" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="279" cy="72" r="3" fill="#10B981" className="dm-pulse-led" />
    <rect x="260" y="100" width="8" height="24" rx="2" fill="#64748B" />
    <rect x="248" y="121" width="32" height="5" rx="2.5" fill="#475569" />

    {/* Hydraulic Service Lift + Modern Tanker Truck (Center) */}
    <rect x="92" y="114" width="118" height="10" rx="3" fill="#3B82F6" fillOpacity="0.22" stroke="#2563EB" strokeWidth="1.5" />
    {/* Truck Cab */}
    <path
      d="M78 106V80C78 74 82 70 88 70H112C116 70 119 73 119 77V106H78Z"
      fill="#FFFFFF"
      stroke="#2563EB"
      strokeWidth="2"
    />
    <path d="M84 76H104V89H82L84 76Z" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.3" />
    <rect x="78" y="96" width="18" height="6" rx="2" fill="#3B82F6" />
    <circle cx="81" cy="100" r="2.2" fill="#FBBF24" />
    {/* Tanker Body */}
    <rect x="122" y="66" width="94" height="38" rx="14" fill="#F8FAFC" stroke="#0284C7" strokeWidth="2" />
    <rect x="128" y="76" width="82" height="7" rx="3.5" fill="#38BDF8" fillOpacity="0.4" />
    <rect x="134" y="87" width="44" height="4" rx="2" fill="#10B981" fillOpacity="0.7" />
    {/* Chassis */}
    <rect x="78" y="103" width="136" height="6" rx="2.5" fill="#1E293B" />
    {[96, 146, 168, 198].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy="112" r="8.5" fill="#0F172A" />
        <circle cx={cx} cy="112" r="3.8" fill="#CBD5E1" />
      </g>
    ))}

    {/* Animated Floating Wrench Badge (Top Center-Right) */}
    <g className="dm-wrench-bob">
      <circle cx="170" cy="34" r="17" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
      <path
        d="M175.5 26.5a5 5 0 0 0-6.8 6.8l-5.2 5.2a1.8 1.8 0 0 0 2.5 2.5l5.2-5.2a5 5 0 0 0 6.8-6.8l-2.6 2.6-2.5-2.5 2.6-2.6z"
        fill="#D97706"
      />
    </g>

    {/* Checkmark Shield (Top Right) */}
    <circle cx="222" cy="40" r="12" fill="#D1FAE5" stroke="#10B981" strokeWidth="1.8" />
    <path d="M217 40L220.5 43.5L227.5 36.5" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
