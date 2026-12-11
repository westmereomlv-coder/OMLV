import React, { useState, useEffect } from 'react';
import { dbHelper } from '../../services/dbHelper';
import { GitBranch, Plus, Trash2, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';

const DEFAULT_FLOW_NODES = [
  {
    id: 'flow_1',
    step: '1',
    title: 'Companies & Bank / CC Accounts',
    desc: 'Create Company & Sub-Company, then add multiple Current & CC/Loan Bank Accounts with opening balances & EMI cut dates.',
    color: '#0284c7',
    bg: '#f0f9ff'
  },
  {
    id: 'flow_2',
    step: '2',
    title: 'Payment Received (+ Credit)',
    desc: 'Customer payments (BPCL, Reliance, IOCL) credit directly into the selected Bank Account & update Ledger.',
    color: '#15803d',
    bg: '#f0fdf4'
  },
  {
    id: 'flow_3',
    step: '3',
    title: 'Vendor / Maint / HSD / EMI (- Debit)',
    desc: 'Vendor disbursements, Daily Maintenance, Petrol Pump HSD/Card, & EMI Debits deduct from the chosen Bank Account.',
    color: '#b45309',
    bg: '#fffbeb'
  },
  {
    id: 'flow_4',
    step: '4',
    title: 'Two-Excel Bank Reconciliation',
    desc: 'Match Bank Statement vs Software by Date & Amount. Unmatched rows can be tagged (Maintenance/HSD/Vendor/Others) with justification.',
    color: '#7c3aed',
    bg: '#f5f3ff'
  },
  {
    id: 'flow_5',
    step: '5',
    title: 'Refined Ledgers (Company / Vendor / TT)',
    desc: 'Every transaction flows automatically into Company Bank Ledgers, Vendor Ledgers, Individual TT Ledgers & Auto-Created Others Ledgers.',
    color: '#0f172a',
    bg: '#f8fafc'
  }
];

export const SystemFlowChart = ({ isSuperAdmin = true }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [customNodes, setCustomNodes] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const loadCustomNodes = async () => {
    const list = await dbHelper.list('systemFlowchart').catch(() => []);
    setCustomNodes(list || []);
  };

  useEffect(() => {
    if (isOpen) {
      loadCustomNodes();
    }
  }, [isOpen]);

  const handleAddNode = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) return;
    await dbHelper.create('systemFlowchart', {
      title: newTitle.trim(),
      desc: newDesc.trim(),
      step: String(DEFAULT_FLOW_NODES.length + customNodes.length + 1),
      color: '#0f766e',
      bg: '#f0fdfa',
      createdAt: new Date().toISOString()
    });
    setNewTitle('');
    setNewDesc('');
    await loadCustomNodes();
  };

  const handleDeleteNode = async (id) => {
    await dbHelper.delete('systemFlowchart', id);
    await loadCustomNodes();
  };

  const allNodes = [...DEFAULT_FLOW_NODES, ...customNodes];

  return (
    <div style={{ marginTop: '24px', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: '12px', background: 'var(--bg-card, #ffffff)', overflow: 'hidden' }}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        style={{
          width: '100%',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--bg-app, #f8fafc)',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--text-primary, #0f172a)',
          fontWeight: '800',
          fontSize: '14px'
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <GitBranch size={17} color="#0284c7" />
          <span>Software Data Flow &amp; ER Diagram (Click to {isOpen ? 'Hide' : 'View'} Full Flow)</span>
        </span>
        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {isOpen && (
        <div style={{ padding: '18px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: '10px' }}>
            {allNodes.map((node, idx) => (
              <React.Fragment key={node.id}>
                <div
                  style={{
                    flex: '1 1 200px',
                    minWidth: '190px',
                    background: node.bg || '#f8fafc',
                    border: `1.5px solid ${node.color || '#0284c7'}`,
                    borderRadius: '10px',
                    padding: '12px',
                    position: 'relative'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: node.color || '#0284c7', textTransform: 'uppercase' }}>
                      Step {node.step || idx + 1}
                    </span>
                    {isSuperAdmin && !String(node.id).startsWith('flow_') && (
                      <button
                        type="button"
                        onClick={() => handleDeleteNode(node.id)}
                        title="Remove custom flow box"
                        style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0 }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <div style={{ fontWeight: '800', fontSize: '13px', color: '#0f172a', marginBottom: '4px' }}>{node.title}</div>
                  <div style={{ fontSize: '11.5px', color: '#475569', lineHeight: 1.4 }}>{node.desc}</div>
                </div>
                {idx < allNodes.length - 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', color: '#94a3b8' }}>
                    <ArrowRight size={18} />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {isSuperAdmin && (
            <form
              onSubmit={handleAddNode}
              style={{
                marginTop: '16px',
                paddingTop: '14px',
                borderTop: '1px dashed var(--border-color, #cbd5e1)',
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                alignItems: 'center'
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary, #64748b)' }}>
                Customize Flow (Super Admin):
              </span>
              <input
                type="text"
                placeholder="Box Title (e.g. Minaki Agro)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', minWidth: '180px' }}
                required
              />
              <input
                type="text"
                placeholder="Short explanation of data flow..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', flex: '1 1 240px' }}
                required
              />
              <button
                type="submit"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <Plus size={13} />
                <span>Add Flow Box</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
