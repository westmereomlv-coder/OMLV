import React, { useState, useEffect, useRef } from 'react';
import styles from './WhatsAppApiMasterView.module.css';
import {
  whatsappApiMasterService,
  DEFAULT_WA_MASTER_CONFIG,
  WA_MODULE_FIELDS,
  interpolateWaTemplate
} from '../../services/whatsappApiMasterService';
import { RightDetailsDrawer } from '../Common/RightDetailsDrawer';
import { MessageSquare, Plus, Trash2, Send, Save, CheckCircle2, Phone, Loader2, RefreshCw, Pencil, Check, X, FileCode2, RotateCcw } from 'lucide-react';

export const WhatsAppApiMasterView = () => {
  const [config, setConfig] = useState(DEFAULT_WA_MASTER_CONFIG);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testingModule, setTestingModule] = useState('');
  const [addingModule, setAddingModule] = useState('');
  const [editingRx, setEditingRx] = useState(null); // { moduleKey, id, name, phone }
  const [templateEditorKey, setTemplateEditorKey] = useState('');
  const [templateDraft, setTemplateDraft] = useState({ messageTemplate: '', templateName: '', templateLanguage: 'en' });
  const templateTextareaRef = useRef(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const load = async () => {
      const { config: syncedCfg } = await whatsappApiMasterService
        .syncFromMasters({ force: false })
        .catch(async () => ({ config: await whatsappApiMasterService.getConfig() }));
      setConfig(syncedCfg);
    };
    load();
  }, []);

  const handleSyncMasters = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const { config: syncedCfg, addedCount } = await whatsappApiMasterService.syncFromMasters({ force: true });
      setConfig(syncedCfg);
      setStatusMsg(
        addedCount > 0
          ? `Synced ${addedCount} new number(s) from TT, Vendor & Pump Masters!`
          : 'All Master numbers are already synced!'
      );
      setTimeout(() => setStatusMsg(''), 3500);
    } finally {
      setSyncing(false);
    }
  };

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
    const target = (mod.receivers || []).find((r) => r.id === rxId);
    const nextDismissed = target?.sourceKey
      ? Array.from(new Set([...(config.dismissedAutoKeys || []), target.sourceKey]))
      : config.dismissedAutoKeys || [];
    const nextConfig = {
      ...config,
      dismissedAutoKeys: nextDismissed,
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

  const handleSaveEditReceiver = async () => {
    if (!editingRx) return;
    const { moduleKey, id, name, phone } = editingRx;
    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone) return;
    const mod = config.modules[moduleKey];
    const nextConfig = {
      ...config,
      modules: {
        ...config.modules,
        [moduleKey]: {
          ...mod,
          receivers: (mod.receivers || []).map((r) =>
            r.id === id ? { ...r, name: String(name || '').trim() || r.name, phone: cleanPhone } : r
          )
        }
      }
    };
    setConfig(nextConfig);
    setEditingRx(null);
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

  const openTemplateEditor = (moduleKey) => {
    const mod = config.modules[moduleKey];
    const meta = WA_MODULE_FIELDS[moduleKey];
    setTemplateEditorKey(moduleKey);
    setTemplateDraft({
      messageTemplate: mod?.messageTemplate || meta?.defaultFormat || '',
      templateName: mod?.templateName || '',
      templateLanguage: mod?.templateLanguage || config.defaultTemplateLanguage || 'en'
    });
  };

  const insertFieldToken = (fieldKey) => {
    const token = `{${fieldKey}}`;
    const el = templateTextareaRef.current;
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const prev = templateDraft.messageTemplate || '';
      const next = prev.slice(0, start) + token + prev.slice(end);
      setTemplateDraft((p) => ({ ...p, messageTemplate: next }));
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      }, 0);
    } else {
      setTemplateDraft((p) => ({
        ...p,
        messageTemplate: (p.messageTemplate ? `${p.messageTemplate} ` : '') + token
      }));
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateEditorKey) return;
    const mod = config.modules[templateEditorKey];
    const nextConfig = {
      ...config,
      modules: {
        ...config.modules,
        [templateEditorKey]: {
          ...mod,
          messageTemplate: templateDraft.messageTemplate,
          templateName: templateDraft.templateName.trim(),
          templateLanguage: templateDraft.templateLanguage.trim() || 'en'
        }
      }
    };
    setConfig(nextConfig);
    await handleSaveAll(nextConfig);
    setTemplateEditorKey('');
  };

  const primaryModules = ['tt-loading', 'otp-hsd', 'hsd-pump', 'tt-document-expiry'];
  const secondaryModules = ['daily-maintenance', 'spare', 'garage', 'ro-master'];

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
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => openTemplateEditor(moduleKey)}
              title="Customize message template & dynamic fields"
            >
              <FileCode2 size={12} />
              <span>Template</span>
            </button>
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
          {(mod.receivers || []).map((rx) => {
            const isEditing = editingRx && editingRx.moduleKey === moduleKey && editingRx.id === rx.id;
            return (
              <div key={rx.id} className={styles.receiverChip}>
                {isEditing ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className={styles.input}
                      style={{ flex: '1 1 110px', padding: '4px 8px', fontSize: '12px' }}
                      value={editingRx.name}
                      onChange={(e) => setEditingRx((p) => ({ ...p, name: e.target.value }))}
                    />
                    <input
                      type="text"
                      className={styles.input}
                      style={{ flex: '1 1 120px', padding: '4px 8px', fontSize: '12px' }}
                      value={editingRx.phone}
                      onChange={(e) => setEditingRx((p) => ({ ...p, phone: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={handleSaveEditReceiver}
                      style={{ background: '#16a34a', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 7px', cursor: 'pointer' }}
                      title="Save"
                    >
                      <Check size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRx(null)}
                      style={{ background: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '4px', padding: '4px 7px', cursor: 'pointer' }}
                      title="Cancel"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1, minWidth: 0 }}>
                      <input
                        type="checkbox"
                        checked={rx.active !== false}
                        onChange={() => handleToggleReceiver(moduleKey, rx.id)}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <strong>{rx.name}</strong> &bull; <code>{rx.phone}</code>
                        {rx.source && (
                          <span style={{ marginLeft: '6px', fontSize: '10px', fontWeight: 700, padding: '1px 5px', borderRadius: '3px', background: '#e0f2fe', color: '#0369a1' }}>
                            {rx.source}
                          </span>
                        )}
                      </span>
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setEditingRx({ moduleKey, id: rx.id, name: rx.name, phone: rx.phone })}
                        style={{ background: 'transparent', border: 'none', color: '#475569', cursor: 'pointer', padding: 0 }}
                        title="Edit number"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveReceiver(moduleKey, rx.id)}
                        style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0 }}
                        title="Remove number"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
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
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className={styles.btnSecondary} onClick={handleSyncMasters} disabled={syncing}>
            <RefreshCw size={13} className={syncing ? styles.spin : ''} />
            <span>{syncing ? 'Syncing...' : 'Sync from Masters'}</span>
          </button>
          <button type="button" className={styles.btnPrimary} onClick={() => handleSaveAll()} disabled={saving}>
            {saving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />}
            <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
          </button>
        </div>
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

      {/* Right-Side Split Template Builder Drawer */}
      <RightDetailsDrawer
        open={Boolean(templateEditorKey)}
        onClose={() => setTemplateEditorKey('')}
        title={`Template Builder — ${config.modules?.[templateEditorKey]?.label || ''}`}
        subtitle="Type message on the left, click any {field} on the right to insert dynamic data"
        width="min(760px, 96vw)"
      >
        {templateEditorKey && (() => {
          const meta = WA_MODULE_FIELDS[templateEditorKey] || { fields: [], defaultFormat: '' };
          const sampleVars = Object.fromEntries((meta.fields || []).map((f) => [f.key, f.sample]));
          const previewText = interpolateWaTemplate(templateDraft.messageTemplate, sampleVars);

          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(210px, 1fr)', gap: '16px', alignItems: 'start' }}>
              {/* Left: Message Text & Preview */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: '8px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Meta Approved Template (Optional override)
                    </label>
                    <input
                      type="text"
                      className={styles.input}
                      placeholder={config.defaultTemplateName || 'omlv_alert'}
                      value={templateDraft.templateName}
                      onChange={(e) => setTemplateDraft((p) => ({ ...p, templateName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Language
                    </label>
                    <input
                      type="text"
                      className={styles.input}
                      placeholder="en"
                      value={templateDraft.templateLanguage}
                      onChange={(e) => setTemplateDraft((p) => ({ ...p, templateLanguage: e.target.value }))}
                    />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                      Dynamic Message Content (Text + {'{fields}'})
                    </label>
                    <button
                      type="button"
                      onClick={() => setTemplateDraft((p) => ({ ...p, messageTemplate: meta.defaultFormat || '' }))}
                      style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <RotateCcw size={11} />
                      <span>Reset Default</span>
                    </button>
                  </div>
                  <textarea
                    ref={templateTextareaRef}
                    rows={6}
                    className={styles.input}
                    style={{ width: '100%', resize: 'vertical', lineHeight: 1.5, fontFamily: 'inherit' }}
                    placeholder="Type message text and click fields on the right to insert..."
                    value={templateDraft.messageTemplate}
                    onChange={(e) => setTemplateDraft((p) => ({ ...p, messageTemplate: e.target.value }))}
                  />
                </div>

                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#166534', textTransform: 'uppercase', marginBottom: '4px' }}>
                    Live Preview (Sample Data)
                  </div>
                  <div style={{ fontSize: '12px', color: '#0f172a', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {previewText || 'Start typing to see preview...'}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
                  <button type="button" className={styles.btnSecondary} onClick={() => setTemplateEditorKey('')}>
                    Cancel
                  </button>
                  <button type="button" className={styles.btnPrimary} onClick={handleSaveTemplate} disabled={saving}>
                    {saving ? <Loader2 size={13} className={styles.spin} /> : <Save size={13} />}
                    <span>Save Template</span>
                  </button>
                </div>
              </div>

              {/* Right: Clickable Connected Dynamic Fields */}
              <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Connected Fields (Click to Insert)
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>
                  Click any field below to insert <code>{'{field}'}</code> into your message:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {(meta.fields || []).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => insertFieldToken(f.key)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '7px 10px',
                        borderRadius: '5px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-surface)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '12px',
                        color: 'var(--text-primary)'
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>{f.label}</span>
                      <code style={{ fontSize: '11px', color: 'var(--primary)', background: 'var(--primary-light)', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                        {`{${f.key}}`}
                      </code>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}
      </RightDetailsDrawer>
    </div>
  );
};
