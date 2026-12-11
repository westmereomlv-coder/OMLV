import React, { useState, useEffect, useRef } from 'react';
import styles from './BankFlowDiagramView.module.css';
import { dbHelper } from '../../services/dbHelper';
import {
  Square,
  Circle,
  RectangleHorizontal,
  GitCommitHorizontal,
  Save,
  RotateCcw,
  Trash2,
  Link2
} from 'lucide-react';

const DEFAULT_NODES = [
  { id: 'n1', shape: 'card', x: 40, y: 180, title: 'Companies & Sub-Companies', desc: 'LogiVenture, Bal Gopal, BPCL/Reliance units', color: '#0284c7', bg: '#f0f9ff' },
  { id: 'n2', shape: 'square', x: 310, y: 80, title: 'Current / Payment Accounts', desc: 'A/C 2291 — Incoming & Daily Payouts', color: '#15803d', bg: '#f0fdf4' },
  { id: 'n3', shape: 'square', x: 310, y: 280, title: 'CC / Loan Accounts (EMI)', desc: 'Monthly 5th EMI Cut / Bounce Tracking', color: '#b45309', bg: '#fffbeb' },
  { id: 'n4', shape: 'round', x: 600, y: 80, title: 'Payment Received (+)', desc: 'BPCL, Reliance, IOCL credits', color: '#15803d', bg: '#dcfce7' },
  { id: 'n5', shape: 'round', x: 600, y: 200, title: 'Vendor / Maint / HSD (-)', desc: 'Disbursements & Daily Maintenance', color: '#dc2626', bg: '#fef2f2' },
  { id: 'n6', shape: 'card', x: 600, y: 330, title: '2-Excel Reconciliation', desc: 'Bank vs Software + Others Auto-Ledger', color: '#7c3aed', bg: '#f5f3ff' },
  { id: 'n7', shape: 'square', x: 900, y: 130, title: 'Company & Bank Ledgers', desc: 'Live running balances per account', color: '#0f172a', bg: '#f1f5f9' },
  { id: 'n8', shape: 'square', x: 900, y: 280, title: 'Vendor & TT Ledgers', desc: 'Individual Vendor, TT & Others Ledgers', color: '#0f766e', bg: '#f0fdfa' }
];

const DEFAULT_EDGES = [
  { id: 'e1', from: 'n1', to: 'n2' },
  { id: 'e2', from: 'n1', to: 'n3' },
  { id: 'e3', from: 'n2', to: 'n4' },
  { id: 'e4', from: 'n2', to: 'n5' },
  { id: 'e5', from: 'n3', to: 'n5' },
  { id: 'e6', from: 'n4', to: 'n7' },
  { id: 'e7', from: 'n5', to: 'n6' },
  { id: 'e8', from: 'n6', to: 'n7' },
  { id: 'e9', from: 'n6', to: 'n8' }
];

const COLOR_PRESETS = [
  { label: 'Blue', color: '#0284c7', bg: '#f0f9ff' },
  { label: 'Green', color: '#15803d', bg: '#f0fdf4' },
  { label: 'Amber', color: '#b45309', bg: '#fffbeb' },
  { label: 'Purple', color: '#7c3aed', bg: '#f5f3ff' },
  { label: 'Red', color: '#dc2626', bg: '#fef2f2' },
  { label: 'Slate', color: '#0f172a', bg: '#f1f5f9' }
];

const DOC_ID = 'omlv_bank_flow_v1';

export const BankFlowDiagramView = () => {
  const [nodes, setNodes] = useState(DEFAULT_NODES);
  const [edges, setEdges] = useState(DEFAULT_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState('n1');
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const dragRef = useRef({ id: null, offsetX: 0, offsetY: 0 });
  const canvasRef = useRef(null);

  useEffect(() => {
    const loadDiagram = async () => {
      try {
        const list = await dbHelper.list('bankFlowDiagram').catch(() => []);
        const saved = (list || []).find((d) => d.id === DOC_ID) || list?.[0];
        if (saved && Array.isArray(saved.nodes) && saved.nodes.length > 0) {
          setNodes(saved.nodes);
          setEdges(Array.isArray(saved.edges) ? saved.edges : DEFAULT_EDGES);
        }
      } catch (err) {
        console.warn('BankFlow load:', err);
      }
    };
    loadDiagram();
  }, []);

  const handleSaveDiagram = async () => {
    await dbHelper.create('bankFlowDiagram', {
      id: DOC_ID,
      nodes,
      edges,
      updatedAt: new Date().toISOString()
    }, DOC_ID);
    setStatusMsg('Bank Flow ER Diagram saved!');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleResetDefault = () => {
    setNodes(DEFAULT_NODES);
    setEdges(DEFAULT_EDGES);
    setSelectedNodeId('n1');
    setConnectFromId(null);
    setStatusMsg('Reset to default OMLV Bank Flow.');
  };

  const handleAddShape = (shape) => {
    const newId = `n_${Date.now().toString().slice(-5)}`;
    const nextNode = {
      id: newId,
      shape,
      x: 120 + (nodes.length % 4) * 50,
      y: 100 + (nodes.length % 4) * 50,
      title: shape === 'round' ? 'Action / Trigger' : 'New Flow Box',
      desc: 'Drag anywhere & connect arrows',
      color: '#0284c7',
      bg: '#f0f9ff'
    };
    setNodes((prev) => [...prev, nextNode]);
    setSelectedNodeId(newId);
  };

  const handleMouseDownNode = (e, node) => {
    e.stopPropagation();
    if (connectMode) {
      if (!connectFromId) {
        setConnectFromId(node.id);
      } else if (connectFromId !== node.id) {
        const exists = edges.some((ed) => ed.from === connectFromId && ed.to === node.id);
        if (!exists) {
          setEdges((prev) => [...prev, { id: `e_${Date.now()}`, from: connectFromId, to: node.id }]);
        }
        setConnectFromId(null);
      } else {
        setConnectFromId(null);
      }
      return;
    }

    setSelectedNodeId(node.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      id: node.id,
      offsetX: e.clientX - rect.left - node.x,
      offsetY: e.clientY - rect.top - node.y
    };
  };

  const handleMouseMoveCanvas = (e) => {
    if (!dragRef.current.id || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = Math.max(10, Math.min(950, e.clientX - rect.left - dragRef.current.offsetX));
    const ny = Math.max(10, Math.min(540, e.clientY - rect.top - dragRef.current.offsetY));
    setNodes((prev) =>
      prev.map((n) => (n.id === dragRef.current.id ? { ...n, x: Math.round(nx), y: Math.round(ny) } : n))
    );
  };

  const handleMouseUpCanvas = () => {
    dragRef.current.id = null;
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const updateSelectedNode = (patch) => {
    if (!selectedNode) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNode.id ? { ...n, ...patch } : n)));
  };

  const deleteSelectedNode = () => {
    if (!selectedNode) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedNode.id));
    setEdges((prev) => prev.filter((ed) => ed.from !== selectedNode.id && ed.to !== selectedNode.id));
    setSelectedNodeId(null);
  };

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <div className={styles.titleWrap}>
          <h2 className={styles.title}>Bank Flow &amp; ER Diagram Builder</h2>
          <p className={styles.subtitle}>
            Drag &amp; drop boxes anywhere. Click <strong>Connect Arrows</strong> to link multiple arrows from any box.
          </p>
        </div>

        <div className={styles.btnGroup}>
          <button
            type="button"
            className={`${styles.btn} ${connectMode ? styles.btnActive : ''}`}
            onClick={() => {
              setConnectMode((v) => !v);
              setConnectFromId(null);
            }}
          >
            <Link2 size={14} />
            <span>{connectMode ? (connectFromId ? 'Now Click Target Box...' : 'Click Source Box...') : 'Connect Arrows'}</span>
          </button>
          <button type="button" className={styles.btn} onClick={handleResetDefault}>
            <RotateCcw size={14} />
            <span>Reset Default</span>
          </button>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSaveDiagram}>
            <Save size={14} />
            <span>Save Diagram</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: '8px 14px', borderRadius: '8px', fontSize: '12.5px', fontWeight: 700 }}>
          {statusMsg}
        </div>
      )}

      <div className={styles.workspace}>
        <div
          className={styles.canvasWrap}
          onMouseMove={handleMouseMoveCanvas}
          onMouseUp={handleMouseUpCanvas}
          onMouseLeave={handleMouseUpCanvas}
        >
          <div ref={canvasRef} className={styles.canvasInner}>
            <svg className={styles.svgLayer}>
              <defs>
                <marker id="arrowHead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                  <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
                </marker>
              </defs>
              {edges.map((ed) => {
                const fromNode = nodes.find((n) => n.id === ed.from);
                const toNode = nodes.find((n) => n.id === ed.to);
                if (!fromNode || !toNode) return null;
                const x1 = fromNode.x + 105;
                const y1 = fromNode.y + 42;
                const x2 = toNode.x + 105;
                const y2 = toNode.y + 42;
                const midX = (x1 + x2) / 2;
                return (
                  <path
                    key={ed.id}
                    d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                    stroke="#64748b"
                    strokeWidth="2"
                    fill="none"
                    markerEnd="url(#arrowHead)"
                  />
                );
              })}
            </svg>

            {nodes.map((node) => {
              const shapeClass =
                node.shape === 'round'
                  ? styles.shapeRound
                  : node.shape === 'card'
                  ? styles.shapeCard
                  : styles.shapeSquare;
              return (
                <div
                  key={node.id}
                  onMouseDown={(e) => handleMouseDownNode(e, node)}
                  className={`${styles.nodeBox} ${shapeClass} ${selectedNodeId === node.id ? styles.nodeSelected : ''} ${connectFromId === node.id ? styles.nodeConnectSource : ''}`}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    background: node.bg || '#f0f9ff',
                    border: `2px solid ${node.color || '#0284c7'}`
                  }}
                >
                  <div className={styles.nodeTitle}>{node.title}</div>
                  {node.desc && <div className={styles.nodeDesc}>{node.desc}</div>}
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.sidePanel}>
          <div>
            <div className={styles.panelSectionTitle}>Add Shapes (Click to Place)</div>
            <div className={styles.paletteGrid}>
              <button type="button" className={styles.paletteBtn} onClick={() => handleAddShape('square')}>
                <Square size={15} color="#0284c7" />
                <span>+ Square Box</span>
              </button>
              <button type="button" className={styles.paletteBtn} onClick={() => handleAddShape('card')}>
                <RectangleHorizontal size={15} color="#7c3aed" />
                <span>+ Rounded Card</span>
              </button>
              <button type="button" className={styles.paletteBtn} onClick={() => handleAddShape('round')}>
                <Circle size={15} color="#15803d" />
                <span>+ Pill / Oval Node</span>
              </button>
            </div>
          </div>

          {selectedNode && (
            <div>
              <div className={styles.panelSectionTitle}>Edit Selected Box</div>
              <div className={styles.field}>
                <label style={{ fontSize: '11px', fontWeight: 700 }}>Title</label>
                <input
                  type="text"
                  className={styles.input}
                  value={selectedNode.title}
                  onChange={(e) => updateSelectedNode({ title: e.target.value })}
                />
              </div>
              <div className={styles.field}>
                <label style={{ fontSize: '11px', fontWeight: 700 }}>Description</label>
                <input
                  type="text"
                  className={styles.input}
                  value={selectedNode.desc || ''}
                  onChange={(e) => updateSelectedNode({ desc: e.target.value })}
                />
              </div>
              <div className={styles.field}>
                <label style={{ fontSize: '11px', fontWeight: 700 }}>Color Theme</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {COLOR_PRESETS.map((cp) => (
                    <button
                      key={cp.label}
                      type="button"
                      onClick={() => updateSelectedNode({ color: cp.color, bg: cp.bg })}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        background: cp.bg,
                        border: `2px solid ${cp.color}`,
                        cursor: 'pointer'
                      }}
                      title={cp.label}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                className={styles.btn}
                style={{ color: '#dc2626', width: '100%', justifyContent: 'center' }}
                onClick={deleteSelectedNode}
              >
                <Trash2 size={13} />
                <span>Delete Box</span>
              </button>
            </div>
          )}

          {selectedNode && (
            <div>
              <div className={styles.panelSectionTitle}>Connected Arrows</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {edges
                  .filter((ed) => ed.from === selectedNode.id || ed.to === selectedNode.id)
                  .map((ed) => {
                    const otherId = ed.from === selectedNode.id ? ed.to : ed.from;
                    const other = nodes.find((n) => n.id === otherId);
                    return (
                      <div key={ed.id} className={styles.edgeItem}>
                        <span>
                          <GitCommitHorizontal size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                          {ed.from === selectedNode.id ? `→ ${other?.title || otherId}` : `← ${other?.title || otherId}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEdges((prev) => prev.filter((x) => x.id !== ed.id))}
                          style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
