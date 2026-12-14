import React, { useState, useEffect } from 'react';
import styles from './WhatsAppApiMasterView.module.css';
import { whatsappApiMasterService, DEFAULT_WA_MASTER_CONFIG } from '../../services/whatsappApiMasterService';
import { MessageSquare, Plus, Trash2, Send, Save, CheckCircle2, Phone, Loader2 } from 'lucide-react';

export const WhatsAppApiMasterView = () => {
  const [config, setConfig] = useState(DEFAULT_WA_MASTER_CONFIG);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [testingModule, setTestingModule] = useState('');
  const [addingModule, setAddingModule] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const load = async () => {
      const cfg = await whatsappApiMasterService.getConfig();
      setConfig(cfg);
    };
    load();
  }, []);

  const handleSaveAll = async (nextConfig = config) => {
    setSaving(true);
    try {
      await whatsappApiMasterService.saveConfig(nextConfig);
      setStatusMsg('WhatsApp API Master configuration saved!');
      setTimeout(() => setStatusMsg(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleAddReceiver = async (moduleKey) => {
    const draft = drafts[moduleKey] || {};
    const phone = String(draft.phone || '').trim();
    const name = String(draft.name || '').trim() || 'Receiver';
    if (!phone) return;

    setAddingModule(moduleKey);
    try {
      const mod = config.modules[moduleKey];
      const nextMod = {
        ...mod,
        receivers: [
          ...(mod.receivers || []),
          { id: `rx_${Date.now().toString().slice(-6)}`, name, phone, active: true }
        ]
      };
      const nextConfig = {
        ...config,
        modules: { ...config.modules, [moduleKey]: nextMod }
      };
      setConfig(nextConfig);
      setDrafts((prev) => ({ ...prev, [moduleKey]: { name: '', phone: '' } }));
      await handleSaveAll(nextConfig);
    } finally {
      setAddingModule('');
    }
  };

  const handleToggleReceiver = async (moduleKey, rxId) => {
    const mod = config.modules[moduleKey];
    const nextConfig = {
      ...config,
      modules: {
        ...config.modules,
        [moduleKey]: {
          ...mod,
          receivers: (mod.receivers || []).map((r) => (r.id === rxId ? { ...r, active: r.active === false } : r))
        }
      }
    };
    setConfig(nextConfig);
    await handleSaveAll(nextConfig);
  };

  const handleRemoveReceiver = async (moduleKey, rxId) => {
    const mod = config.modules[moduleKey];
    const nextConfig = {
      ...config,
      modules: {
        ...config.modules,
        [moduleKey]: {
          ...mod,
          receivers: (mod.receivers || []).filter((r) => r.id !== rxId)
        }
      }
    };
    setConfig(nextConfig);
    await handleSaveAll(nextConfig);
  };

  const handleTestModule = async (moduleKey) => {
    if (testingModule) return;
    const mod = config.modules[moduleKey];
    const draftPhone = String(drafts[moduleKey]?.phone || '').trim();
    setTestingModule(moduleKey);
    try {
      const res = await whatsappApiMasterService.sendModuleNotification(
        moduleKey,
        `✅ Test Notification from OMLV WhatsApp API Master (${mod.label})`,
        draftPhone ? [draftPhone] : [],
        {
          templateName: config.defaultTemplateName || '',
          templateLanguage: config.defaultTemplateLanguage || 'en_US'
        }
      );
      if (res.sent > 0) {
        alert(
          res.templateUsed
            ? `Test template "${res.templateUsed}" sent to ${res.sent} receiver(s)!`
            : `Test text sent to ${res.sent} receiver(s)!`
        );
      } else {
        alert(res.error || res.skipped || 'No message sent. Click + Add first & verify Vercel WhatsApp env vars.');
      }
    } finally {
      setTestingModule('');
    }
  };

  const primaryModules = ['tt-loading', 'otp-hsd', 'hsd-pump', 'tt-document-expiry'];
  const secondaryModules = ['daily-maintenance', 'spare', 'garage'];

  const renderModuleCard = (moduleKey) => {
    const mod = config.modules[moduleKey];
    const draft = drafts[moduleKey] || {};
    if (!mod) return null;

    return (
      <div key={moduleKey} className={styles.moduleBox}>
        <div className={styles.moduleTop}>
          <div>
            <div className={styles.moduleTitle}>{mod.label}</div>
            <div className={styles.moduleDesc}>{mod.desc}</div>
          </div>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => handleTestModule(moduleKey)}
            disabled={testingModule === moduleKey}
          >
            {testingModule === moduleKey ? (
              <>
                <Loader2 size={12} className={styles.spin} />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <Send size={12} />
                <span>Test</span>
              </>
            )}
          </button>
        </div>

        <div className={styles.addRow}>
          <input
            type="text"
            className={styles.input}
            placeholder="Receiver Name (e.g. Fleet Mgr)"
            value={draft.name || ''}
            onChange={(e) => setDrafts((p) => ({ ...p, [moduleKey]: { ...p[moduleKey], name: e.target.value } }))}
          />
          <input
            type="text"
            className={styles.input}
            placeholder="WhatsApp No. (e.g. 919876543210)"
            value={draft.phone || ''}
            onChange={(e) => setDrafts((p) => ({ ...p, [moduleKey]: { ...p[moduleKey], phone: e.target.value } }))}
          />
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => handleAddReceiver(moduleKey)}
            disabled={addingModule === moduleKey}
          >
            {addingModule === moduleKey ? (
              <>
                <Loader2 size={13} className={styles.spin} />
                <span>Adding...</span>
              </>
            ) : (
              <>
                <Plus size={13} />
                <span>Add</span>
              </>
            )}
          </button>
        </div>

        <div className={styles.receiverList}>
          {(mod.receivers || []).map((rx) => (
            <div key={rx.id} className={styles.receiverChip}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1 }}>
                <input
                  type="checkbox"
                  checked={rx.active !== false}
                  onChange={() => handleToggleReceiver(moduleKey, rx.id)}
                />
                <span>
                  <strong>{rx.name}</strong> &bull; <code>{rx.phone}</code>
                </span>
              </label>
              <button
                type="button"
                onClick={() => handleRemoveReceiver(moduleKey, rx.id)}
                style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0 }}
                title="Remove number"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {(!mod.receivers || mod.receivers.length === 0) && (
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>No receiver numbers added yet.</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <div className={styles.headerCard}>
        <div>
          <h2 className={styles.title}>
            <MessageSquare size={20} color="#00a884" />
            <span>WhatsApp API Master — Dual Sender &amp; Receiver Routing</span>
          </h2>
          <p className={styles.subtitle}>
            Sender numbers stay fixed. Admin can add multiple receiver numbers per module for automatic alerts, bills &amp; payments.
          </p>
        </div>
        <button type="button" className={styles.btnPrimary} onClick={() => handleSaveAll()} disabled={saving}>
          {saving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />}
          <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
        </button>
      </div>

      {statusMsg && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: '10px 14px', borderRadius: '6px', fontSize: '12.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={15} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* First-Time Delivery Template Config */}
      <div className={styles.moduleBox} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '4px' }}>
        <div style={{ flex: '1 1 280px' }}>
          <div className={styles.moduleTitle}>Meta Approved Template (First-Time Delivery without &quot;Hi&quot;)</div>
          <div className={styles.moduleDesc}>
            Enter an approved Meta template name (e.g. <code>hello_world</code> to test, or your Utility template with <code>{'{{1}}'}</code> body variable). Leave blank for 24h free-form text.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="text"
            className={styles.input}
            style={{ width: '210px' }}
            placeholder="Template (e.g. hello_world)"
            value={config.defaultTemplateName || ''}
            onChange={(e) => setConfig((prev) => ({ ...prev, defaultTemplateName: e.target.value }))}
          />
          <input
            type="text"
            className={styles.input}
            style={{ width: '95px' }}
            placeholder="en_US"
            value={config.defaultTemplateLanguage || 'en_US'}
            onChange={(e) => setConfig((prev) => ({ ...prev, defaultTemplateLanguage: e.target.value }))}
          />
        </div>
      </div>

      <div className={styles.channelGrid}>
        {/* SENDER 1 */}
        <div className={styles.channelCard}>
          <div className={styles.channelHeader}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Phone size={15} />
                <span>{config.senders.primary.phone}</span>
              </div>
              <div style={{ fontSize: '11.5px', opacity: 0.9 }}>{config.senders.primary.label}</div>
            </div>
            <span style={{ fontSize: '11px', background: 'rgba(255,255,255,0.18)', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>
              Fixed Sender 1
            </span>
          </div>
          <div className={styles.channelBody}>
            {primaryModules.map(renderModuleCard)}
          </div>
        </div>

        {/* SENDER 2 */}
        <div className={styles.channelCard}>
          <div className={`${styles.channelHeader} ${styles.channelHeaderSecondary}`}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Phone size={15} />
                <span>{config.senders.secondary.phone}</span>
              </div>
              <div style={{ fontSize: '11.5px', opacity: 0.9 }}>
                {config.senders.secondary.label} &bull; ID: {config.senders.secondary.phoneNumberId}
              </div>
            </div>
            <span style={{ fontSize: '11px', background: 'rgba(255,255,255,0.18)', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>
              Fixed Sender 2
            </span>
          </div>
          <div className={styles.channelBody}>
            <div className={styles.moduleBox} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 700 }}>Meta Phone Number ID (Sender 2):</span>
              <input
                type="text"
                className={styles.input}
                style={{ maxWidth: '210px' }}
                value={config.senders.secondary.phoneNumberId || ''}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    senders: {
                      ...prev.senders,
                      secondary: { ...prev.senders.secondary, phoneNumberId: e.target.value }
                    }
                  }))
                }
              />
            </div>
            {secondaryModules.map(renderModuleCard)}
          </div>
        </div>
      </div>
    </div>
  );
};
