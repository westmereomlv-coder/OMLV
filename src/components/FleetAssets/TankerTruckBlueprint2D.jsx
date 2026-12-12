import React, { useState } from 'react';
import { Info, Play, Pause, X } from 'lucide-react';
import styles from './TyreManagementView.module.css';

export const TRUCK_BLUEPRINT_CONFIGS = {
  '6W': {
    code: '6W',
    label: '6 Tyre',
    truckType: 'Light / Medium Tanker (4 × 2)',
    axleFormula: '4 × 2 (1 Steer + 1 Dual Drive)',
    tyreSizeHint: '8.25 R16 / 10.00 R20',
    axles: [
      {
        id: 'A1',
        label: 'A1 Steer',
        shortTitle: 'Axle 1 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer (Left)', wCode: 'W1' }],
        right: [{ pos: 'Front Steer (Right)', wCode: 'W2' }]
      },
      {
        id: 'A2',
        label: 'A2 Drive',
        shortTitle: 'Axle 2 – Drive',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive Axle (Outer Left)', wCode: 'W3' },
          { pos: 'Drive Axle (Inner Left)', wCode: 'W4' }
        ],
        right: [
          { pos: 'Drive Axle (Outer Right)', wCode: 'W5' },
          { pos: 'Drive Axle (Inner Right)', wCode: 'W6' }
        ]
      }
    ]
  },
  '10W': {
    code: '10W',
    label: '10 Tyre',
    truckType: 'Medium Oil Tanker (6 × 2)',
    axleFormula: '6 × 2 (1 Steer + 2 Dual Rear)',
    tyreSizeHint: '10.00 R20 / 295/80 R22.5',
    axles: [
      {
        id: 'A1',
        label: 'A1 Steer',
        shortTitle: 'Axle 1 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer (Left)', wCode: 'W1' }],
        right: [{ pos: 'Front Steer (Right)', wCode: 'W2' }]
      },
      {
        id: 'A2',
        label: 'A2 Drive',
        shortTitle: 'Axle 2 – Drive',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive Axle (Outer Left)', wCode: 'W3' },
          { pos: 'Drive Axle (Inner Left)', wCode: 'W4' }
        ],
        right: [
          { pos: 'Drive Axle (Outer Right)', wCode: 'W5' },
          { pos: 'Drive Axle (Inner Right)', wCode: 'W6' }
        ]
      },
      {
        id: 'A3',
        label: 'A3 Lift',
        shortTitle: 'Axle 3 – Rear Lift',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Rear Axle (Outer Left)', wCode: 'W7' },
          { pos: 'Rear Axle (Inner Left)', wCode: 'W8' }
        ],
        right: [
          { pos: 'Rear Axle (Outer Right)', wCode: 'W9' },
          { pos: 'Rear Axle (Inner Right)', wCode: 'W10' }
        ]
      }
    ]
  },
  '12W': {
    code: '12W',
    label: '12 Tyre',
    truckType: 'Heavy Oil Tanker (8 × 2)',
    axleFormula: '8 × 2 (2 Front Steer + 2 Dual Rear)',
    tyreSizeHint: '11.00 R20 / 295/80 R22.5',
    axles: [
      {
        id: 'A1',
        label: 'A1 Steer',
        shortTitle: 'Axle 1 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer 1 (Left)', wCode: 'W1' }],
        right: [{ pos: 'Front Steer 1 (Right)', wCode: 'W2' }]
      },
      {
        id: 'A2',
        label: 'A2 Steer',
        shortTitle: 'Axle 2 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer 2 (Left)', wCode: 'W3' }],
        right: [{ pos: 'Front Steer 2 (Right)', wCode: 'W4' }]
      },
      {
        id: 'A3',
        label: 'A3 Drive',
        shortTitle: 'Axle 3 – Drive',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive Axle (Outer Left)', wCode: 'W5' },
          { pos: 'Drive Axle (Inner Left)', wCode: 'W6' }
        ],
        right: [
          { pos: 'Drive Axle (Outer Right)', wCode: 'W7' },
          { pos: 'Drive Axle (Inner Right)', wCode: 'W8' }
        ]
      },
      {
        id: 'A4',
        label: 'A4 Rear',
        shortTitle: 'Axle 4 – Rear',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Rear Axle (Outer Left)', wCode: 'W9' },
          { pos: 'Rear Axle (Inner Left)', wCode: 'W10' }
        ],
        right: [
          { pos: 'Rear Axle (Outer Right)', wCode: 'W11' },
          { pos: 'Rear Axle (Inner Right)', wCode: 'W12' }
        ]
      }
    ]
  },
  '14W': {
    code: '14W',
    label: '14 Tyre',
    truckType: 'Heavy Multi-Axle Tanker (10 × 2)',
    axleFormula: '10 × 2 (2 Steer + 1 Pusher Lift + 2 Dual Rear)',
    tyreSizeHint: '295/80 R22.5 / 11R22.5',
    axles: [
      {
        id: 'A1',
        label: 'A1 Steer',
        shortTitle: 'Axle 1 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer 1 (Left)', wCode: 'W1' }],
        right: [{ pos: 'Front Steer 1 (Right)', wCode: 'W2' }]
      },
      {
        id: 'A2',
        label: 'A2 Steer',
        shortTitle: 'Axle 2 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer 2 (Left)', wCode: 'W3' }],
        right: [{ pos: 'Front Steer 2 (Right)', wCode: 'W4' }]
      },
      {
        id: 'A3',
        label: 'A3 Lift',
        shortTitle: 'Axle 3 – Pusher Lift',
        isSteer: false,
        isDual: false,
        left: [{ pos: 'Pusher Lift (Left)', wCode: 'W5' }],
        right: [{ pos: 'Pusher Lift (Right)', wCode: 'W6' }]
      },
      {
        id: 'A4',
        label: 'A4 Drive',
        shortTitle: 'Axle 4 – Drive',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive Axle (Outer Left)', wCode: 'W7' },
          { pos: 'Drive Axle (Inner Left)', wCode: 'W8' }
        ],
        right: [
          { pos: 'Drive Axle (Outer Right)', wCode: 'W9' },
          { pos: 'Drive Axle (Inner Right)', wCode: 'W10' }
        ]
      },
      {
        id: 'A5',
        label: 'A5 Rear',
        shortTitle: 'Axle 5 – Rear',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Rear Axle (Outer Left)', wCode: 'W11' },
          { pos: 'Rear Axle (Inner Left)', wCode: 'W12' }
        ],
        right: [
          { pos: 'Rear Axle (Outer Right)', wCode: 'W13' },
          { pos: 'Rear Axle (Inner Right)', wCode: 'W14' }
        ]
      }
    ]
  },
  '16W': {
    code: '16W',
    label: '16 Tyre',
    truckType: 'Heavy-Duty Twin-Steer (10 × 4)',
    axleFormula: '10 × 4 (2 Steer + 3 Dual Drive/Tag)',
    tyreSizeHint: '295/80 R22.5 / 12.00 R20',
    axles: [
      {
        id: 'A1',
        label: 'A1 Steer',
        shortTitle: 'Axle 1 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer 1 (Left)', wCode: 'W1' }],
        right: [{ pos: 'Front Steer 1 (Right)', wCode: 'W2' }]
      },
      {
        id: 'A2',
        label: 'A2 Steer',
        shortTitle: 'Axle 2 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer 2 (Left)', wCode: 'W3' }],
        right: [{ pos: 'Front Steer 2 (Right)', wCode: 'W4' }]
      },
      {
        id: 'A3',
        label: 'A3 Drive 1',
        shortTitle: 'Axle 3 – Drive 1',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive 1 (Outer Left)', wCode: 'W5' },
          { pos: 'Drive 1 (Inner Left)', wCode: 'W6' }
        ],
        right: [
          { pos: 'Drive 1 (Outer Right)', wCode: 'W7' },
          { pos: 'Drive 1 (Inner Right)', wCode: 'W8' }
        ]
      },
      {
        id: 'A4',
        label: 'A4 Drive 2',
        shortTitle: 'Axle 4 – Drive 2',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive 2 (Outer Left)', wCode: 'W9' },
          { pos: 'Drive 2 (Inner Left)', wCode: 'W10' }
        ],
        right: [
          { pos: 'Drive 2 (Outer Right)', wCode: 'W11' },
          { pos: 'Drive 2 (Inner Right)', wCode: 'W12' }
        ]
      },
      {
        id: 'A5',
        label: 'A5 Tag',
        shortTitle: 'Axle 5 – Rear Tag',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Rear Tag (Outer Left)', wCode: 'W13' },
          { pos: 'Rear Tag (Inner Left)', wCode: 'W14' }
        ],
        right: [
          { pos: 'Rear Tag (Outer Right)', wCode: 'W15' },
          { pos: 'Rear Tag (Inner Right)', wCode: 'W16' }
        ]
      }
    ]
  },
  '18W': {
    code: '18W',
    label: '18 Tyre',
    truckType: 'Semi-Trailer / Extreme Tanker (10 × 4)',
    axleFormula: '10 × 4 (1 Steer + 4 Dual Axles)',
    tyreSizeHint: '295/80 R22.5 / 12.00 R24',
    axles: [
      {
        id: 'A1',
        label: 'A1 Steer',
        shortTitle: 'Axle 1 – Steer',
        isSteer: true,
        isDual: false,
        left: [{ pos: 'Front Steer (Left)', wCode: 'W1' }],
        right: [{ pos: 'Front Steer (Right)', wCode: 'W2' }]
      },
      {
        id: 'A2',
        label: 'A2 Drive',
        shortTitle: 'Axle 2 – Prime Drive',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Drive 1 (Outer Left)', wCode: 'W3' },
          { pos: 'Drive 1 (Inner Left)', wCode: 'W4' }
        ],
        right: [
          { pos: 'Drive 1 (Outer Right)', wCode: 'W5' },
          { pos: 'Drive 1 (Inner Right)', wCode: 'W6' }
        ]
      },
      {
        id: 'A3',
        label: 'A3 Trl 1',
        shortTitle: 'Axle 3 – Trailer 1',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Trailer 1 (Outer Left)', wCode: 'W7' },
          { pos: 'Trailer 1 (Inner Left)', wCode: 'W8' }
        ],
        right: [
          { pos: 'Trailer 1 (Outer Right)', wCode: 'W9' },
          { pos: 'Trailer 1 (Inner Right)', wCode: 'W10' }
        ]
      },
      {
        id: 'A4',
        label: 'A4 Trl 2',
        shortTitle: 'Axle 4 – Trailer 2',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Trailer 2 (Outer Left)', wCode: 'W11' },
          { pos: 'Trailer 2 (Inner Left)', wCode: 'W12' }
        ],
        right: [
          { pos: 'Trailer 2 (Outer Right)', wCode: 'W13' },
          { pos: 'Trailer 2 (Inner Right)', wCode: 'W14' }
        ]
      },
      {
        id: 'A5',
        label: 'A5 Trl 3',
        shortTitle: 'Axle 5 – Trailer 3',
        isSteer: false,
        isDual: true,
        left: [
          { pos: 'Trailer 3 (Outer Left)', wCode: 'W15' },
          { pos: 'Trailer 3 (Inner Left)', wCode: 'W16' }
        ],
        right: [
          { pos: 'Trailer 3 (Outer Right)', wCode: 'W17' },
          { pos: 'Trailer 3 (Inner Right)', wCode: 'W18' }
        ]
      }
    ]
  }
};

const TRUCK_VIEW_WIDTH = 640;

/**
 * Exact 1:1 axle X coordinates (in 0..640 space) shared identically by
 * BOTH the 2D Animated Side View above and the Top-View Chassis below,
 * matching the Indian Commercial Truck wheel-placement blueprint (6W..18W).
 */
const TRUCK_BODY_DIMS = {
  '6W':  { tankerWidth: 256, chassisWidth: 356, railsWidth: 378, rearX: 404, spareX: 446, axles: [84, 344] },
  '10W': { tankerWidth: 334, chassisWidth: 434, railsWidth: 456, rearX: 482, spareX: 524, axles: [84, 360, 434] },
  '12W': { tankerWidth: 380, chassisWidth: 482, railsWidth: 506, rearX: 528, spareX: 570, axles: [84, 174, 405, 480] },
  '14W': { tankerWidth: 406, chassisWidth: 514, railsWidth: 542, rearX: 554, spareX: 596, axles: [84, 178, 345, 425, 502] },
  '16W': { tankerWidth: 406, chassisWidth: 514, railsWidth: 542, rearX: 554, spareX: 596, axles: [84, 178, 355, 428, 501] },
  '18W': { tankerWidth: 410, chassisWidth: 518, railsWidth: 546, rearX: 558, spareX: 598, axles: [84, 195, 348, 424, 500] }
};

const getSynchronizedAxles = (wheelConfig, axles) => {
  const dims = TRUCK_BODY_DIMS[wheelConfig] || TRUCK_BODY_DIMS['10W'];
  return axles.map((a, idx) => ({
    ...a,
    x: dims.axles[idx] ?? 84 + idx * 100
  }));
};

export const TankerTruckBlueprint2D = ({
  ttNumber,
  wheelConfig = '10W',
  selectedSlots = [],
  findMounted,
  onToggleSlot,
  animateMotion = true,
  onToggleMotion,
  showInfoModal = false,
  onCloseInfoModal,
  onOpenInfoModal
}) => {
  const [internalMotion, setInternalMotion] = useState(true);
  const [internalInfoOpen, setInternalInfoOpen] = useState(false);

  const isMoving = onToggleMotion ? animateMotion : internalMotion;
  const toggleMotion = onToggleMotion || (() => setInternalMotion((m) => !m));
  const isInfoOpen = onCloseInfoModal ? showInfoModal : internalInfoOpen;
  const closeInfo = onCloseInfoModal || (() => setInternalInfoOpen(false));
  const openInfo = onOpenInfoModal || (() => setInternalInfoOpen(true));

  const cfg = TRUCK_BLUEPRINT_CONFIGS[wheelConfig] || TRUCK_BLUEPRINT_CONFIGS['10W'];
  const dims = TRUCK_BODY_DIMS[wheelConfig] || TRUCK_BODY_DIMS['10W'];
  const axles = cfg.axles;
  const syncedAxles = getSynchronizedAxles(wheelConfig, axles);
  const sideWheels = syncedAxles;

  const spareMounted = findMounted('Stepney / Spare');
  const spareSelected = selectedSlots.includes('Stepney / Spare');
  const mountedCount = axles.reduce(
    (sum, a) =>
      sum +
      a.left.filter((x) => Boolean(findMounted(x.pos))).length +
      a.right.filter((x) => Boolean(findMounted(x.pos))).length,
    0
  ) + (spareMounted ? 1 : 0);
  const totalSlots = axles.reduce((sum, a) => sum + a.left.length + a.right.length, 0) + 1;

  const renderTyrePod = (slotObj) => {
    const { pos, wCode } = slotObj;
    const mounted = findMounted(pos);
    const isSelected = selectedSlots.includes(pos);

    return (
      <button
        key={pos}
        type="button"
        onClick={() => onToggleSlot(pos)}
        className={`${styles.bpTyrePod} ${mounted ? styles.bpTyreMounted : styles.bpTyreEmpty} ${isSelected ? styles.bpTyreSelected : ''}`}
        title={`${wCode} • ${pos}${mounted ? ` — ${mounted.srNo} (${mounted.tyreBrand})` : ' — Empty Slot'}`}
      >
        <span className={styles.bpTyreTreadStrip} />
        <span className={styles.bpWCode}>{wCode}</span>
        <span className={styles.bpSerialMini}>
          {mounted ? mounted.srNo : isSelected ? 'SEL' : 'EMPTY'}
        </span>
      </button>
    );
  };

  return (
    <div className={styles.bpContainer}>
      {/* Compact Slim Telemetry Strip — No Clutter */}
      <div className={styles.bpCompactTopBar}>
        <div className={styles.bpStatusPills}>
          <span className={styles.bpConfigPill}>{cfg.code} &bull; {cfg.label}</span>
          <span className={styles.bpMountedStat}>
            {mountedCount}/{totalSlots} Mounted
          </span>
        </div>

        <div className={styles.bpActionCluster}>
          <button
            type="button"
            className={`${styles.bpAnimToggle} ${isMoving ? styles.bpAnimToggleActive : ''}`}
            onClick={toggleMotion}
            title={isMoving ? 'Pause 2D Truck Motion' : 'Play 2D Truck Motion'}
          >
            {isMoving ? <Pause size={11} /> : <Play size={11} />}
            <span>{isMoving ? 'Cruising' : 'Paused'}</span>
          </button>

          <button
            type="button"
            className={styles.bpInfoIconBtn}
            onClick={openInfo}
            title="Axle Mapping, Side Orientation & Tyre Guide"
            aria-label="Open Truck Tyre Specifications and Mapping"
          >
            <Info size={15} />
          </button>
        </div>
      </div>

      {/* 1. REALISTIC 2D ANIMATED CRUISING OIL TANKER (SIDE ELEVATION) */}
      <div className={`${styles.bpSideStage} ${isMoving ? styles.bpRollingActive : ''}`}>
        <svg viewBox="0 0 640 156" className={styles.bpSideSvg} aria-label="Realistic 2D Animated Oil Tanker Truck">
          <defs>
            {/* Sky & Ground gradients */}
            <linearGradient id="trkSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--trk-sky-top, #e0f2fe)" />
              <stop offset="100%" stopColor="var(--trk-sky-bottom, #f8fafc)" />
            </linearGradient>
            <linearGradient id="trkRoadGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            {/* Authentic Indian Saffron-Orange Commercial Cab (Tata Signa / AL style) */}
            <linearGradient id="trkCabBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="48%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#9a3412" />
            </linearGradient>
            <linearGradient id="trkGlassGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="60%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
            {/* Realistic Brushed Stainless Oil Tanker Cylindrical Shading */}
            <linearGradient id="trkTankCyl" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="18%" stopColor="#ffffff" />
              <stop offset="46%" stopColor="#e2e8f0" />
              <stop offset="78%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="trkHeadlightBeam" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </linearGradient>
            <clipPath id="trkRoadClip">
              <rect x="0" y="116" width="640" height="40" />
            </clipPath>
          </defs>

          {/* Scenic Backdrop Sky */}
          <rect x="0" y="0" width="640" height="118" fill="url(#trkSkyGrad)" />

          {/* Passing Highway Light Poles / Distance Markers moving LEFT -> RIGHT */}
          <g className={isMoving ? styles.bpSceneryScrollAnim : ''}>
            {[-155, 0, 155, 310, 465, 620, 775].map((px) => (
              <g key={px} opacity="0.35">
                <rect x={px} y="78" width="3" height="38" fill="#64748b" />
                <ellipse cx={px + 1.5} cy="75" rx="7" ry="3.5" fill="#94a3b8" />
              </g>
            ))}
          </g>

          {/* Ground / Road Shoulder */}
          <rect x="0" y="114" width="640" height="4" fill="#94a3b8" />
          <rect x="0" y="118" width="640" height="38" fill="url(#trkRoadGrad)" />

          {/* Moving Highway Lane Dashes */}
          <g clipPath="url(#trkRoadClip)">
            <g className={isMoving ? styles.bpRoadDashTrackAnim : ''}>
              {[-64, 0, 64, 128, 192, 256, 320, 384, 448, 512, 576, 640, 704].map((dx) => (
                <rect
                  key={dx}
                  x={dx}
                  y="134"
                  width="34"
                  height="4.5"
                  rx="2"
                  fill="#f8fafc"
                  opacity="0.88"
                />
              ))}
            </g>
          </g>

          {/* Ground Drop Shadow beneath Truck Chassis */}
          <ellipse cx={44 + Math.round(dims.chassisWidth / 2)} cy="121" rx={Math.round(dims.chassisWidth / 2) + 6} ry="6" fill="#020617" opacity="0.42" />

          {/* TRUCK BODY GROUP (Gentle Suspension Float) */}
          <g className={isMoving ? styles.bpTruckBodyBounce : ''}>
            {/* Forward Left Headlight Cone when Cruising */}
            {isMoving && (
              <polygon points="31,92 0,77 0,115 31,100" fill="url(#trkHeadlightBeam)" />
            )}

            {/* Exhaust Stack Pipe tightly between Cab (134) & Tanker (144) */}
            <path d="M 137 84 L 137 25 Q 137 18 144 18 L 150 18" fill="none" stroke="#94a3b8" strokeWidth="4.2" strokeLinecap="round" />
            <rect x="134.5" y="42" width="5" height="24" rx="1.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.7" />
            {isMoving && (
              <g className={styles.bpExhaustPuffAnim}>
                <circle cx="160" cy="17" r="4" fill="#94a3b8" opacity="0.45" />
                <circle cx="174" cy="13" r="6" fill="#cbd5e1" opacity="0.28" />
              </g>
            )}

            {/* Heavy Steel Chassis I-Beam Frame */}
            <rect x="44" y="96" width={dims.chassisWidth} height="9" rx="2" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />
            {/* Compact Diesel Tank tucked cleanly between front & mid axles */}
            <rect x="220" y="97" width="38" height="12" rx="3" fill="#334155" stroke="#475569" strokeWidth="1" />

            {/* Realistic Blue Indian Commercial Truck Cab (x = 34..134, A1 wheel centered at x = 84) */}
            <g>
              <path
                d="M 34 98 L 34 56 Q 34 30 60 26 L 131 26 Q 134 26 134 30 L 134 98 Z"
                fill="url(#trkCabBlue)"
                stroke="#1e3a8a"
                strokeWidth="1.4"
              />
              <path d="M 64 26 L 128 26 L 131 32 L 58 32 Z" fill="#60a5fa" opacity="0.45" />
              <rect x="78" y="21" width="12" height="5" rx="2" fill="#f59e0b" />

              {/* Windshield & Side Door Glass */}
              <path d="M 38 57 L 45 34 L 78 34 L 78 57 Z" fill="url(#trkGlassGrad)" stroke="#0f172a" strokeWidth="1.2" />
              <rect x="86" y="35" width="38" height="23" rx="3" fill="url(#trkGlassGrad)" stroke="#0f172a" strokeWidth="1.2" />
              <path d="M 80 62 L 128 62 L 128 95 L 80 95 Z" fill="none" stroke="#1e3a8a" strokeWidth="1" opacity="0.65" />
              <rect x="114" y="67" width="9" height="3" rx="1.5" fill="#cbd5e1" />

              {/* Side Wing Mirror */}
              <line x1="56" y1="42" x2="46" y2="42" stroke="#1e293b" strokeWidth="2" />
              <rect x="43" y="38" width="6" height="16" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />

              {/* Front Grille Slats */}
              <rect x="36" y="66" width="32" height="20" rx="3" fill="#0f172a" />
              <line x1="39" y1="71" x2="65" y2="71" stroke="#94a3b8" strokeWidth="1.2" />
              <line x1="39" y1="76" x2="65" y2="76" stroke="#94a3b8" strokeWidth="1.2" />
              <line x1="39" y1="81" x2="65" y2="81" stroke="#94a3b8" strokeWidth="1.2" />

              {/* Front Bumper & Headlight */}
              <rect x="30" y="88" width="42" height="12" rx="3" fill="#0f172a" stroke="#475569" strokeWidth="1" />
              <rect x="31" y="90" width="9" height="7" rx="1.5" fill="#fef08a" stroke="#f59e0b" strokeWidth="0.8" />
              <rect x="42" y="91" width="5" height="5" rx="1" fill="#f97316" />

              {/* Front Mudguard Arch centered cleanly over A1 (x=84) */}
              <path d="M 55 100 Q 84 76 113 100" fill="none" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
            </g>

            {/* Realistic Brushed-Steel Cylindrical Oil Tanker Barrel (x = 144..550) */}
            <g>
              <rect x="180" y="86" width="16" height="12" fill="#334155" />
              <rect x={144 + Math.round(dims.tankerWidth / 2) - 8} y="86" width="16" height="12" fill="#334155" />
              <rect x={144 + dims.tankerWidth - 54} y="86" width="16" height="12" fill="#334155" />

              <rect
                x="144"
                y="24"
                width={dims.tankerWidth}
                height="66"
                rx="28"
                fill="url(#trkTankCyl)"
                stroke="#475569"
                strokeWidth="1.5"
              />

              {/* Top Walk-Rail & 3 Manhole Hatch Domes */}
              <line x1="184" y1="19" x2={144 + dims.tankerWidth - 36} y2="19" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
              <rect x="195" y="17" width="26" height="7" rx="2" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
              <rect x={144 + Math.round(dims.tankerWidth / 2) - 13} y="17" width="26" height="7" rx="2" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
              <rect x={144 + dims.tankerWidth - 78} y="17" width="26" height="7" rx="2" fill="#475569" stroke="#94a3b8" strokeWidth="1" />

              {/* Compartment Seam Rings */}
              <line x1={144 + Math.round(dims.tankerWidth * 0.33)} y1="25" x2={144 + Math.round(dims.tankerWidth * 0.33)} y2="89" stroke="#64748b" strokeWidth="1.2" opacity="0.55" />
              <line x1={144 + Math.round(dims.tankerWidth * 0.67)} y1="25" x2={144 + Math.round(dims.tankerWidth * 0.67)} y2="89" stroke="#64748b" strokeWidth="1.2" opacity="0.55" />

              {/* Orange & Navy OMM MAA Safety Stripes */}
              <rect x="145" y="53" width={dims.tankerWidth - 2} height="5" fill="#ea580c" opacity="0.95" />
              <rect x="145" y="59" width={dims.tankerWidth - 2} height="3.5" fill="#0b2545" opacity="0.9" />

              {/* Tanker Badge & TT Number Plate */}
              <rect x={144 + Math.round(dims.tankerWidth / 2) - 64} y="34" width="128" height="17" rx="3" fill="#0b2545" opacity="0.92" />
              <text x={144 + Math.round(dims.tankerWidth / 2)} y="46" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="800" letterSpacing="1.1">
                {ttNumber || 'OMM MAA TANKER'}
              </text>

              {/* Hazard Diamond Placard */}
              <g transform={`translate(${144 + dims.tankerWidth - 46}, 58) rotate(45)`}>
                <rect x="-8" y="-8" width="16" height="16" rx="1.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.2" />
              </g>

              {/* Rear Underrun Bumper & Red Tail Light */}
              <rect x={144 + dims.tankerWidth - 2} y="92" width="16" height="14" rx="2" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />
              <rect x={144 + dims.tankerWidth + 8} y="94" width="5" height="6" rx="1" fill="#ef4444" />
            </g>

            {/* Real Counter-Clockwise Spinning Heavy Truck Wheels (synced to axle config) */}
            {sideWheels.map((w) => (
              <g key={w.id} transform={`translate(${w.x}, 105)`}>
                {/* Subtle Wheel Fender Arc */}
                {!w.isSteer && (
                  <path d="M -22 -4 Q 0 -24 22 -4" fill="none" stroke="#1e293b" strokeWidth="2.5" opacity="0.85" />
                )}
                {/* Rotating Tire & 10-Bolt Alloy Rim */}
                <g className={isMoving ? styles.bpWheelSpinForward : ''}>
                  {/* Outer Rubber Tire */}
                  <circle cx="0" cy="0" r="18" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                  <circle cx="0" cy="0" r="14.5" fill="none" stroke="#475569" strokeWidth="1.3" strokeDasharray="3 3" />
                  {/* Inner Steel/Alloy Rim */}
                  <circle cx="0" cy="0" r="9.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
                  <circle cx="0" cy="0" r="4" fill="#334155" />
                  {/* Rotating Spoke & Lug Nut Indicators so Counter-Clockwise rotation is crystal clear */}
                  <line x1="-8" y1="0" x2="8" y2="0" stroke="#475569" strokeWidth="1.6" />
                  <line x1="0" y1="-8" x2="0" y2="8" stroke="#475569" strokeWidth="1.6" />
                  <circle cx="0" cy="-6.5" r="1.4" fill="#0f172a" />
                  <circle cx="6.5" cy="0" r="1.4" fill="#0f172a" />
                  <circle cx="0" cy="6.5" r="1.4" fill="#0f172a" />
                  <circle cx="-6.5" cy="0" r="1.4" fill="#0f172a" />
                </g>
              </g>
            ))}
          </g>
        </svg>
      </div>

      {/* 2. REALISTIC HORIZONTAL TOP-VIEW INTERACTIVE TANKER */}
      <div className={styles.bpTopStage}>
        {/* Minimal L / R Side Labels only */}
        <span className={styles.bpMarginTagTop} title="Left Side (Driver Side - India)">L • Driver Side</span>
        <span className={styles.bpMarginTagBottom} title="Right Side (Co-Driver Side)">R • Co-Driver Side</span>

        <div className={styles.bpHorizontalBlueprint}>
          <div className={styles.bpSyncedCanvas}>
            {/* Steel Twin Chassis Rails spanning from Cab to Rear Tail */}
            <div
              className={styles.bpSyncedRails}
              style={{
                left: `${(46 / TRUCK_VIEW_WIDTH) * 100}%`,
                width: `${(dims.railsWidth / TRUCK_VIEW_WIDTH) * 100}%`
              }}
            />

            {/* Royal-Blue Cab locked 1:1 to Side-View Cab X (34..134) */}
            <div
              className={styles.bpTopCabOverlay}
              style={{
                left: `${(34 / TRUCK_VIEW_WIDTH) * 100}%`,
                width: `${(100 / TRUCK_VIEW_WIDTH) * 100}%`
              }}
            >
              <div className={styles.bpTopCabMirrorTop} />
              <div className={styles.bpTopCabShell}>
                <div className={styles.bpTopCabBumper} />
                <div className={styles.bpTopCabWindshield} />
                <div className={styles.bpTopCabRoof}>
                  <span className={styles.bpTopCabText}>CAB</span>
                </div>
              </div>
              <div className={styles.bpTopCabMirrorBottom} />
            </div>

            {/* Cylindrical Silver Tanker locked 1:1 to Side-View Tanker X */}
            <div
              className={styles.bpTankerHoloOutline}
              style={{
                left: `${(144 / TRUCK_VIEW_WIDTH) * 100}%`,
                width: `${(dims.tankerWidth / TRUCK_VIEW_WIDTH) * 100}%`
              }}
            >
              <span className={styles.bpHoloCap} />
              <span className={styles.bpHoloManhole} />
              <span className={styles.bpHoloPlate}>{ttNumber || 'TANKER'}</span>
              <span className={styles.bpHoloManhole} />
              <span className={styles.bpHoloCap} />
            </div>

            {/* Rear Underrun Guard Bumper */}
            <div
              className={styles.bpRearTailBar}
              style={{ left: `${(dims.rearX / TRUCK_VIEW_WIDTH) * 100}%` }}
            />

            {/* Synchronized Axles (Exact 1:1 horizontal centers with Side View wheels) */}
            {syncedAxles.map((axle) => (
              <div
                key={axle.id}
                className={`${styles.bpAxleColumn} ${styles.bpSyncedAxleColumn}`}
                style={{ left: `${(axle.x / TRUCK_VIEW_WIDTH) * 100}%` }}
              >
                <div className={styles.bpAxleSidePair}>
                  {axle.left.map((slotObj) => renderTyrePod(slotObj))}
                </div>
                <div className={styles.bpAxleShaftV}>
                  {!axle.isSteer && <span className={styles.bpDiffNode} />}
                </div>
                <div className={styles.bpAxleSidePair}>
                  {axle.right.map((slotObj) => renderTyrePod(slotObj))}
                </div>
                <span className={styles.bpAxleFooterLabel}>{axle.id}</span>
              </div>
            ))}

            {/* Rear Stepney / Spare Slot cleanly behind Tanker Rear */}
            <div
              className={`${styles.bpAxleColumn} ${styles.bpSyncedAxleColumn}`}
              style={{ left: `${(dims.spareX / TRUCK_VIEW_WIDTH) * 100}%` }}
            >
              <div className={styles.bpAxleSidePair} style={{ visibility: 'hidden' }}>
                <span className={styles.bpTyrePod} />
              </div>
              <div className={styles.bpSpareSlotWrap}>
                <button
                  type="button"
                  onClick={() => onToggleSlot('Stepney / Spare')}
                  className={`${styles.bpSpareBtn} ${spareMounted ? styles.bpTyreMounted : styles.bpTyreEmpty} ${spareSelected ? styles.bpTyreSelected : ''}`}
                  title={`Stepney / Spare${spareMounted ? ` — ${spareMounted.srNo}` : ' — Empty Slot'}`}
                >
                  <span className={styles.bpWCode}>SP</span>
                  <span className={styles.bpSerialMini}>{spareMounted ? spareMounted.srNo : 'SPARE'}</span>
                </button>
              </div>
              <div className={styles.bpAxleSidePair} style={{ visibility: 'hidden' }}>
                <span className={styles.bpTyrePod} />
              </div>
              <span className={styles.bpAxleFooterLabel}>SP</span>
            </div>
          </div>
        </div>
      </div>

      {/* (i) INFO MODAL: Cleanly houses Full Axle Mapping, Side Orientation, Sizes & Legend */}
      {isInfoOpen && (
        <div className={styles.modalOverlay} onClick={closeInfo}>
          <div className={styles.bpInfoModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15.5px' }}>
                  {cfg.label} Tanker Specs &amp; Axle Mapping ({cfg.code})
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary, #64748b)' }}>
                  {cfg.truckType} &bull; Recommended Tyre: {cfg.tyreSizeHint}
                </span>
              </div>
              <button
                type="button"
                className={styles.secondaryBtn}
                style={{ padding: '6px 8px' }}
                onClick={closeInfo}
                aria-label="Close specifications"
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {/* Legend Badges */}
              <div className={styles.bpInfoLegendRow}>
                <span><i className={styles.bpSwatchSingle} /> Empty Slot</span>
                <span><i className={styles.bpSwatchMounted} /> Mounted Tyre</span>
                <span><i className={styles.bpSwatchSelected} /> Selected for Action</span>
              </div>

              {/* Indian Orientation Note */}
              <div className={styles.bpInfoOrientationBox}>
                <div><strong>L (Top Row):</strong> Left Side — Driver Side (Indian Standard)</div>
                <div><strong>R (Bottom Row):</strong> Right Side — Co-Driver Side</div>
                <div><strong>Formula:</strong> {cfg.axleFormula}</div>
              </div>

              {/* Axle & Wheel Code Numbering Table */}
              <div className={styles.bpInfoMappingList}>
                <h4>Axle &amp; Wheel Code Numbering (W1–W{totalSlots - 1} + Stepney)</h4>
                {axles.map((axle) => (
                  <div key={`info_${axle.id}`} className={styles.bpInfoMapRow}>
                    <strong>{axle.shortTitle}</strong>
                    <span>
                      <b>(L):</b> {axle.left.map((x) => `${x.wCode} (${x.pos})`).join(', ')}
                    </span>
                    <span>
                      <b>(R):</b> {axle.right.map((x) => `${x.wCode} (${x.pos})`).join(', ')}
                    </span>
                  </div>
                ))}
                <div className={styles.bpInfoMapRow}>
                  <strong>Spare Carrier (SP)</strong>
                  <span>Stepney / Spare Wheel</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
