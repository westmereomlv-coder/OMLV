import React, { useState, useEffect, useMemo } from 'react';
import { dbHelper } from '../../services/dbHelper';
import { whatsappApiMasterService, normalizePhoneDigits } from '../../services/whatsappApiMasterService';
import { toast } from '../../utils/toast';
import { Search, RefreshCw, CheckCheck, AlertCircle, MessageSquare, Phone, Send, Plus, Loader2, ArrowLeft } from 'lucide-react';

const formatLogTime = (val) => {
  if (!val) return '';
  try {
    const d = typeof val?.toDate === 'function' ? val.toDate() : new Date(val);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

export const SoftwareWhatsAppChatView = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeAccount, setActiveAccount] = useState(null); // null | 'primary' | 'secondary'
  const [selectedContact, setSelectedContact] = useState('');
  const [manualText, setManualText] = useState('');
  const [senderKey, setSenderKey] = useState('primary');
  const [sending, setSending] = useState(false);
  const [newPhoneInput, setNewPhoneInput] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const list = await dbHelper.list('whatsappSoftwareLogs', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
      setLogs(list || []);
      if (!selectedContact && list?.length > 0) {
        setSelectedContact(list[0].to || list[0].moduleKey);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const accountLogs = useMemo(() => {
    if (!activeAccount) return logs || [];
    const targetDigits = activeAccount === 'secondary' ? '8114884777' : '9777512555';
    return (logs || []).filter((item) => {
      const sp = String(item.senderPhone || '').replace(/[^\d]/g, '');
      if (!sp) return activeAccount === 'primary';
      return sp.includes(targetDigits);
    });
  }, [logs, activeAccount]);

  const threads = useMemo(() => {
    const map = new Map();
    (accountLogs || []).forEach((item) => {
      const key = item.to || item.moduleKey || 'unknown';
      const prev = map.get(key) || {
        key,
        to: item.to || '-',
        moduleLabel: item.moduleLabel || item.moduleKey || 'Software Alert',
        lastText: item.text || '',
        lastAt: item.createdAt || '',
        count: 0,
        messages: []
      };
      prev.count += 1;
      prev.messages.push(item);
      if (!prev.lastAt || String(item.createdAt) > prev.lastAt) {
        prev.lastAt = item.createdAt;
        prev.lastText = item.text || '';
        prev.moduleLabel = item.moduleLabel || prev.moduleLabel;
      }
      map.set(key, prev);
    });
    const q = searchTerm.trim().toLowerCase();
    return Array.from(map.values())
      .filter((t) => !q || t.to.toLowerCase().includes(q) || t.moduleLabel.toLowerCase().includes(q) || t.lastText.toLowerCase().includes(q))
      .sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)));
  }, [accountLogs, searchTerm]);

  const handleSendManual = async (e) => {
    e?.preventDefault();
    const targetRaw = selectedContact || newPhoneInput;
    const to = normalizePhoneDigits(targetRaw) || String(targetRaw || '').replace(/[^\d]/g, '');
    const text = manualText.trim();
    if (!to || !text || sending) return;

    setSending(true);
    try {
      const cfg = await whatsappApiMasterService.getConfig().catch(() => null);
      const sender = cfg?.senders?.[senderKey] || { key: senderKey, phone: senderKey === 'secondary' ? '+91 81148 84777' : '+91 97775 12555' };
      const res = await fetch('/api/whatsapp-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          text,
          senderKey: sender.key,
          phoneNumberId: sender.phoneNumberId || undefined,
          templateName: cfg?.defaultTemplateName || '',
          templateLanguage: cfg?.defaultTemplateLanguage || 'en',
          templateParams: cfg?.defaultTemplateName
            ? (cfg.defaultTemplateName === 'hello_world' ? [] : [text])
            : []
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        await dbHelper.create('whatsappSoftwareLogs', {
          id: `swal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          moduleKey: 'manual-chat',
          moduleLabel: 'Manual WhatsApp Chat',
          senderPhone: sender.phone,
          to,
          text,
          status: 'sent',
          templateUsed: cfg?.defaultTemplateName || null,
          createdAt: new Date().toISOString()
        }, undefined, { silent: true });
        setManualText('');
        setSelectedContact(to);
        toast.success(`WhatsApp sent to ${to}`);
        await loadLogs();
      } else {
        toast.error(data?.error || data?.message || `Failed to send (HTTP ${res.status})`);
      }
    } finally {
      setSending(false);
    }
  };

  const activeThread = threads.find((t) => t.key === selectedContact) || threads[0] || null;
  const activeMessages = useMemo(() => {
    if (!activeThread) return [];
    return [...activeThread.messages].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }, [activeThread]);

  const primaryCount = (logs || []).filter((l) => !String(l.senderPhone || '').includes('81148')).length;
  const secondaryCount = (logs || []).filter((l) => String(l.senderPhone || '').includes('81148')).length;

  if (!activeAccount) {
    return (
      <div style={{ padding: '4px 0 20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          background: 'var(--bg-surface)',
          padding: '16px 20px',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-card)'
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.015em' }}>
              WhatsApp Messaging Studio
            </h2>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Choose a connected Meta Business number to view logs and send messages
            </div>
          </div>
          <button type="button" onClick={loadLogs} className="omlv-btn">
            <RefreshCw size={14} className={loading ? 'omlv-spin' : ''} />
            <span>Refresh Logs</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
          {[
            {
              key: 'primary',
              phone: '+91 97775 12555',
              title: 'Operations & Fleet Alerts',
              desc: 'TT Loading, OTP HSD Fueling, Pump Requests, Document Expiry alerts',
              count: primaryCount,
              accent: 'var(--success)',
              accentBg: 'var(--success-light)',
              accentBorder: 'var(--success-border)'
            },
            {
              key: 'secondary',
              phone: '+91 81148 84777',
              title: 'Maintenance, Vendors & RO Dispatch',
              desc: 'Daily Maintenance, Spare Parts Bills, Garage Bills & RO Master (TO)',
              count: secondaryCount,
              accent: 'var(--primary)',
              accentBg: 'var(--primary-light)',
              accentBorder: 'var(--primary-border)'
            }
          ].map((acc) => (
            <button
              key={acc.key}
              type="button"
              onClick={() => {
                setActiveAccount(acc.key);
                setSenderKey(acc.key);
                setSelectedContact('');
              }}
              style={{
                textAlign: 'left',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-xl)',
                padding: '22px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                boxShadow: 'var(--shadow-card)',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: acc.accent }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '12px',
                    background: acc.accentBg,
                    border: `1px solid ${acc.accentBorder}`,
                    color: acc.accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <Phone size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--text-primary)' }}>{acc.phone}</div>
                    <div style={{ fontSize: '11.5px', fontWeight: 600, color: acc.accent }}>{acc.title}</div>
                  </div>
                </div>
                <span style={{
                  background: acc.accentBg,
                  color: acc.accent,
                  border: `1px solid ${acc.accentBorder}`,
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  whiteSpace: 'nowrap'
                }}>
                  {acc.count} msgs
                </span>
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.5 }}>{acc.desc}</div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: acc.accent }}>Open Inbox &rarr;</div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'minmax(260px, 320px) 1fr',
      height: 'calc(100vh - 96px)',
      minHeight: '520px',
      background: 'var(--bg-surface)',
      borderRadius: 'var(--radius-xl)',
      border: '1px solid var(--border-color)',
      boxShadow: 'var(--shadow-card)',
      overflow: 'hidden'
    }}>
      {/* Left: Clean Thread List (Theme-Aware, Zero Harsh Green Wall) */}
      <div style={{
        background: 'var(--bg-surface-muted)',
        display: 'flex',
        flexDirection: 'column',
        borderRight: '1px solid var(--border-color)',
        minHeight: 0
      }}>
        <div style={{
          padding: '12px 14px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          background: 'var(--bg-surface)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <button
              type="button"
              onClick={() => setActiveAccount(null)}
              style={{
                background: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-sm)',
                width: '30px',
                height: '30px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Back to WhatsApp Accounts"
            >
              <ArrowLeft size={15} />
            </button>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {activeAccount === 'secondary' ? '+91 81148 84777' : '+91 97775 12555'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{accountLogs.length} outgoing log(s)</div>
            </div>
          </div>
          <button
            type="button"
            onClick={loadLogs}
            className="omlv-btn"
            style={{ height: '30px', width: '30px', padding: 0 }}
            title="Refresh Logs"
          >
            <RefreshCw size={13} className={loading ? 'omlv-spin' : ''} />
          </button>
        </div>

        <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px', borderBottom: '1px solid var(--border-color)' }}>
          <div style={{ position: 'relative' }}>
            <Search size={13} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search phone or module..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px 8px 31px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                fontSize: '12px',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)'
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              placeholder="New no. (9198...)"
              value={newPhoneInput}
              onChange={(e) => setNewPhoneInput(e.target.value)}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                fontSize: '11.5px',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)'
              }}
            />
            <button
              type="button"
              onClick={() => {
                const norm = normalizePhoneDigits(newPhoneInput) || newPhoneInput.trim();
                if (norm) {
                  setSelectedContact(norm);
                  setNewPhoneInput('');
                }
              }}
              className="omlv-btn omlv-btn-primary"
              style={{ height: '31px', padding: '0 10px', fontSize: '11.5px' }}
              title="Start chat with this number"
            >
              <Plus size={13} />
              <span>Chat</span>
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {threads.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)' }}>
              No WhatsApp messages logged yet.
            </div>
          ) : (
            threads.map((t) => {
              const isSel = activeThread?.key === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSelectedContact(t.key)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 11px',
                    borderRadius: 'var(--radius-md)',
                    border: isSel ? '1px solid var(--primary-border)' : '1px solid transparent',
                    background: isSel ? 'var(--primary-light)' : 'transparent',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '12.5px', color: isSel ? 'var(--primary)' : 'var(--text-primary)' }}>
                      {t.to}
                    </span>
                    <span style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      background: isSel ? 'var(--primary)' : 'var(--bg-surface-elevated)',
                      color: isSel ? '#fff' : 'var(--text-muted)',
                      padding: '1px 6px',
                      borderRadius: '999px'
                    }}>
                      {t.count}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--success)' }}>{t.moduleLabel}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.lastText}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Clean Modern Message Canvas */}
      <div style={{ display: 'flex', flexDirection: 'column', background: 'var(--bg-app)', minHeight: 0 }}>
        <div style={{
          background: 'var(--bg-surface)',
          padding: '12px 18px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '11px',
              background: 'var(--success-light)',
              border: '1px solid var(--success-border)',
              color: 'var(--success)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <MessageSquare size={17} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                {activeThread ? activeThread.to : 'Select a conversation'}
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                {activeThread ? `${activeThread.moduleLabel} • ${activeMessages.length} message(s)` : 'Software outgoing WhatsApp logs'}
              </div>
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {activeMessages.length === 0 ? (
            <div style={{
              margin: 'auto',
              maxWidth: '380px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              padding: '22px 24px',
              borderRadius: 'var(--radius-lg)',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '13px',
              lineHeight: 1.5,
              boxShadow: 'var(--shadow-sm)'
            }}>
              Outgoing WhatsApp messages from TT Loading, RO Master, Fuel Requests, Garage &amp; Spare modules will appear cleanly here.
            </div>
          ) : (
            activeMessages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: 'flex-end',
                  maxWidth: '76%',
                  background: m.status === 'failed' ? 'var(--danger-light)' : 'var(--bg-surface)',
                  border: `1px solid ${m.status === 'failed' ? 'var(--danger-border)' : 'var(--border-color)'}`,
                  borderRight: `3px solid ${m.status === 'failed' ? 'var(--danger)' : 'var(--success)'}`,
                  borderRadius: '14px 14px 4px 14px',
                  padding: '10px 14px',
                  boxShadow: 'var(--shadow-sm)',
                  color: 'var(--text-primary)'
                }}
              >
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: m.status === 'failed' ? 'var(--danger)' : 'var(--success)', marginBottom: '5px', display: 'flex', justifyContent: 'space-between', gap: '14px' }}>
                  <span>{m.moduleLabel || m.moduleKey}</span>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>From: {m.senderPhone || 'API'}</span>
                </div>
                <div style={{ fontSize: '13px', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{m.text}</div>
                {m.status === 'failed' && m.error && (
                  <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--danger)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertCircle size={12} />
                    <span>{m.error}</span>
                  </div>
                )}
                <div style={{ marginTop: '6px', fontSize: '10.5px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '5px' }}>
                  {m.templateUsed && <span>Template: {m.templateUsed} &bull;</span>}
                  <span>{formatLogTime(m.createdAt) || 'Just now'}</span>
                  {m.status !== 'failed' && <CheckCheck size={13} color="var(--info)" />}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Sleek Sticky Composer */}
        <form
          onSubmit={handleSendManual}
          style={{
            background: 'var(--bg-surface)',
            padding: '12px 16px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap'
          }}
        >
          <select
            value={senderKey}
            onChange={(e) => setSenderKey(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              fontSize: '12px',
              fontWeight: 600,
              background: 'var(--bg-surface-muted)',
              color: 'var(--text-primary)'
            }}
            title="Select Sender Number"
          >
            <option value="primary">+91 97775 12555</option>
            <option value="secondary">+91 81148 84777</option>
          </select>
          <input
            type="text"
            placeholder={activeThread ? `Message ${activeThread.to}...` : 'Select or enter a number to send...'}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            style={{
              flex: 1,
              minWidth: '180px',
              padding: '9px 13px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              fontSize: '13px',
              background: 'var(--bg-surface-muted)',
              color: 'var(--text-primary)'
            }}
          />
          <button
            type="submit"
            disabled={sending || !manualText.trim() || (!selectedContact && !newPhoneInput.trim())}
            className="omlv-btn omlv-btn-primary"
            style={{ height: '38px', padding: '0 16px', opacity: sending || !manualText.trim() ? 0.6 : 1 }}
          >
            {sending ? <Loader2 size={14} className="omlv-spin" /> : <Send size={14} />}
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
