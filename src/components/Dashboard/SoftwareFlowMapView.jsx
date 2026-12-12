import React, { useState, useMemo } from 'react';
import styles from './SoftwareFlowMapView.module.css';
import { ExternalLink } from 'lucide-react';

const FLOW_GROUPS = [
  { id: 'ALL', label: 'All Connected Flows' },
  { id: 'MASTERS', label: '1. Masters Setup' },
  { id: 'OPS', label: '2. Fleet & Loading' },
  { id: 'MAINT', label: '3. Maint, Chat & Assets' },
  { id: 'ACCOUNTS', label: '4. Accounts, Bank & Recon' }
];

const NODES = [
  // Column 1: Core Masters (x = 20)
  { id: 'company-master', group: 'MASTERS', x: 20, y: 25, title: 'Company Master', desc: 'Companies & Sub-Companies', color: '#0b2545' },
  { id: 'tt-master', group: 'MASTERS', x: 20, y: 145, title: 'TT Master', desc: 'Tanker Trucks, Capacity & Shift', color: '#0b2545' },
  { id: 'employee-master', group: 'MASTERS', x: 20, y: 265, title: 'Employee Master', desc: 'Drivers, Staff, UPI QR & Salary', color: '#0b2545' },
  { id: 'vendor-master', group: 'MASTERS', x: 20, y: 385, title: 'Vendor Master', desc: 'Pump, Garage, Spare, Tyre Vendors', color: '#0b2545' },
  { id: 'customer-master', group: 'MASTERS', x: 20, y: 505, title: 'Customer Master', desc: 'BPCL, Reliance, IOCL Contracts', color: '#0b2545' },
  { id: 'bank-master', group: 'MASTERS', x: 20, y: 625, title: 'Bank Master', desc: 'Current & CC/Loan Bank Accounts', color: '#0b2545' },

  // Column 2: Setup & Allocations (x = 290)
  { id: 'fleet-supervisor-hub', group: 'OPS', x: 290, y: 80, title: 'Fleet Supervisor Shift', desc: 'Assign TTs to Company/Sub-Co', color: '#ea580c' },
  { id: 'ro-master', group: 'MASTERS', x: 290, y: 200, title: 'RO / Depo / Freight', desc: 'Routes, Plants, Freight Slabs', color: '#ea580c' },
  { id: 'tt-document-index', group: 'OPS', x: 290, y: 320, title: 'TT Documents & Vault', desc: '8 Expiries, Renewals & Haddi Files', color: '#ea580c' },
  { id: 'daily-maintenance-chat', group: 'MAINT', x: 290, y: 455, title: 'Daily Maint & WhatsApp', desc: 'Live Chat, Bills, Voice & Payer', color: '#15803d' },
  { id: 'tyre-management', group: 'MAINT', x: 290, y: 585, title: 'Tyre / Battery / Oil', desc: 'Stock, Retread, Warranty, Drums', color: '#15803d' },

  // Column 3: Daily Operations (x = 570)
  { id: 'tt-loading-suite', group: 'OPS', x: 570, y: 80, title: 'TT Loading & Reliance', desc: 'Trips, HSD Balance, Extra Fuel', color: '#ea580c' },
  { id: 'toll-master', group: 'OPS', x: 570, y: 200, title: 'Toll & FASTag Hub', desc: 'Toll Import & Dispute Claims', color: '#ea580c' },
  { id: 'petrol-pump-management', group: 'ACCOUNTS', x: 570, y: 320, title: 'Petrol Pump & OTP', desc: 'HSD/Urea Date & Pump Folders', color: '#b45309' },
  { id: 'vendor-payments', group: 'ACCOUNTS', x: 570, y: 455, title: 'Vendor Payments', desc: 'Single & Multi-Vendor Batch Pay', color: '#b45309' },
  { id: 'payment-received', group: 'ACCOUNTS', x: 570, y: 585, title: 'Payment Received (+)', desc: 'Customer Revenue to Bank A/C', color: '#15803d' },

  // Column 4: Reconciliation & Ledgers (x = 850)
  { id: 'client-monthly-freight', group: 'OPS', x: 850, y: 80, title: 'Client Freight & P&L', desc: 'Monthly Trip Revenue vs Cost', color: '#7c3aed' },
  { id: 'emi-payment-index', group: 'ACCOUNTS', x: 850, y: 200, title: 'EMI Management', desc: '5th EMI Cut, Multi-Month, Bounce', color: '#b45309' },
  { id: 'bank-reconciliation', group: 'ACCOUNTS', x: 850, y: 340, title: '2-Excel Bank Recon', desc: 'Match Bank vs SW + Auto-Ledger', color: '#7c3aed' },
  { id: 'account-ledger', group: 'ACCOUNTS', x: 850, y: 480, title: 'Ledger Master & Folders', desc: 'Live Purchase, Payment & Bal', color: '#0f766e' },
  { id: 'monthly-report', group: 'ACCOUNTS', x: 850, y: 615, title: 'Monthly & Staff Report', desc: 'Filter by Staff / People Lump Sum', color: '#0f766e' },

  // Standalone Note Node (x = 1015, y = 625 -> placed cleanly at x = 290, y = 685 or column 5? Let's keep 4 columns clean + Minaki Agro at x = 570, y = 680? No, 1020 is too tight, let's put Minaki Agro at x=20..850? Wait canvas is 1240 wide, 5th column at x=1025 fits 205px -> 1230!)
  { id: 'minaki-agro', group: 'ACCOUNTS', x: 1025, y: 615, title: 'Minaki Agro (Separate)', desc: 'Feed Bags, Sales Wt & Staff Adv', color: '#15803d' }
];

const EDGES = [
  ['company-master', 'fleet-supervisor-hub'],
  ['tt-master', 'fleet-supervisor-hub'],
  ['tt-master', 'tt-document-index'],
  ['tt-master', 'tt-loading-suite'],
  ['tt-master', 'emi-payment-index'],
  ['employee-master', 'tt-loading-suite'],
  ['employee-master', 'daily-maintenance-chat'],
  ['employee-master', 'monthly-report'],
  ['ro-master', 'tt-loading-suite'],
  ['fleet-supervisor-hub', 'tt-loading-suite'],
  ['tt-loading-suite', 'client-monthly-freight'],
  ['tt-loading-suite', 'petrol-pump-management'],
  ['toll-master', 'client-monthly-freight'],
  ['vendor-master', 'petrol-pump-management'],
  ['vendor-master', 'vendor-payments'],
  ['vendor-master', 'account-ledger'],
  ['customer-master', 'payment-received'],
  ['customer-master', 'client-monthly-freight'],
  ['bank-master', 'payment-received'],
  ['bank-master', 'vendor-payments'],
  ['bank-master', 'emi-payment-index'],
  ['daily-maintenance-chat', 'bank-reconciliation'],
  ['daily-maintenance-chat', 'monthly-report'],
  ['tyre-management', 'vendor-payments'],
  ['petrol-pump-management', 'vendor-payments'],
  ['petrol-pump-management', 'account-ledger'],
  ['vendor-payments', 'bank-reconciliation'],
  ['vendor-payments', 'account-ledger'],
  ['payment-received', 'bank-reconciliation'],
  ['payment-received', 'account-ledger'],
  ['emi-payment-index', 'bank-reconciliation'],
  ['bank-reconciliation', 'account-ledger']
];

export const SoftwareFlowMapView = ({ onNavigate }) => {
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [hoveredId, setHoveredId] = useState(null);

  const relatedSet = useMemo(() => {
    if (!hoveredId) return null;
    const set = new Set([hoveredId]);
    EDGES.forEach(([from, to]) => {
      if (from === hoveredId) set.add(to);
      if (to === hoveredId) set.add(from);
    });
    return set;
  }, [hoveredId]);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Complete Software Flow &amp; Connection Map (ER Tree)</h2>
          <p className={styles.subtitle}>
            Hover any box to highlight its live connections. Click any box to open that screen directly.
          </p>
        </div>

        <div className={styles.filterRow}>
          {FLOW_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`${styles.filterBtn} ${groupFilter === g.id ? styles.filterBtnActive : ''}`}
              onClick={() => setGroupFilter(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.canvasCard}>
        <div className={styles.canvasInner}>
          <svg className={styles.svgLayer}>
            <defs>
              <marker id="flowArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#ea580c" />
              </marker>
              <marker id="flowArrowMuted" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#94a3b8" />
              </marker>
            </defs>
            {EDGES.map(([fromId, toId], idx) => {
              const f = NODES.find((n) => n.id === fromId);
              const t = NODES.find((n) => n.id === toId);
              if (!f || !t) return null;
              const isHighlighted = hoveredId && (fromId === hoveredId || toId === hoveredId);
              const isGroupVisible = groupFilter === 'ALL' || f.group === groupFilter || t.group === groupFilter;
              if (!isGroupVisible && !hoveredId) return null;

              const x1 = f.x + 205;
              const y1 = f.y + 34;
              const x2 = t.x;
              const y2 = t.y + 34;
              const midX = (x1 + x2) / 2;

              return (
                <path
                  key={`${fromId}-${toId}-${idx}`}
                  d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                  stroke={isHighlighted ? '#ea580c' : '#94a3b8'}
                  strokeWidth={isHighlighted ? '2.4' : '1.4'}
                  strokeOpacity={hoveredId && !isHighlighted ? 0.15 : 0.75}
                  fill="none"
                  markerEnd={isHighlighted ? 'url(#flowArrow)' : 'url(#flowArrowMuted)'}
                />
              );
            })}
          </svg>

          {NODES.map((node) => {
            const matchesGroup = groupFilter === 'ALL' || node.group === groupFilter;
            const isDimmed = (relatedSet && !relatedSet.has(node.id)) || (!relatedSet && !matchesGroup);
            return (
              <button
                key={node.id}
                type="button"
                className={`${styles.nodeBtn} ${isDimmed ? styles.nodeDimmed : ''}`}
                style={{
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  borderLeft: `4px solid ${node.color}`
                }}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onNavigate && onNavigate(node.id)}
                title={`Click to open ${node.title}`}
              >
                <div className={styles.nodeTop}>
                  <span className={styles.nodeGroup} style={{ color: node.color }}>{node.group}</span>
                  <span className={styles.openTag}><ExternalLink size={11} /></span>
                </div>
                <div className={styles.nodeTitle}>{node.title}</div>
                <div className={styles.nodeDesc}>{node.desc}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
