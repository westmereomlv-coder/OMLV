import React, { useState, useEffect, useMemo } from 'react';
import { dbHelper } from '../../services/dbHelper';
import { whatsappApiMasterService, normalizePhoneDigits } from '../../services/whatsappApiMasterService';
import { toast } from '../../utils/toast';
import { Search, RefreshCw, CheckCheck, AlertCircle, MessageSquare, Phone, Send, Plus, Loader2 } from 'lucide-react';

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

  const threads = useMemo(() => {
    const map = new Map();
    (logs || []).forEach((item) => {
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
  }, [logs, searchTerm]);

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

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 320px) 1fr', height: 'calc(100vh - 82px)', background: 'var(--bg-surface)', borderRadius: '8px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
      {/* Left: WhatsApp Contacts / Modules List */}
      <div style={{ background: '#075e54', color: '#fff', display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border-color)', minHeight: 0 }}>
        <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 800 }}>Software Message Chat</div>
            <div style={{ fontSize: '11px', opacity: 0.85 }}>{logs.length} outgoing WhatsApp log(s)</div>
          </div>
          <button
            type="button"
            onClick={loadLogs}
            style={{ background: 'rgba(255,255,255,0.16)', border: 'none', color: '#fff', borderRadius: '6px', padding: '6px', cursor: 'pointer' }}
            title="Refresh Logs"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={13} style={{ position: 'absolute', left: '10px', top: '9px', color: '#64748b' }} />
            <input
              type="text"
              placeholder="Search phone or module..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: '6px', border: 'none', fontSize: '12px', outline: 'none', background: '#fff', color: '#0f172a' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              placeholder="New no. (e.g. 919876543210)"
              value={newPhoneInput}
              onChange={(e) => setNewPhoneInput(e.target.value)}
              style={{ flex: 1, padding: '6px 9px', borderRadius: '6px', border: 'none', fontSize: '11.5px', outline: 'none', background: 'rgba(255,255,255,0.92)', color: '#0f172a' }}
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
              style={{ background: '#25d366', border: 'none', color: '#fff', borderRadius: '6px', padding: '6px 9px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              title="Start chat with this number"
            >
              <Plus size={13} />
              <span>Chat</span>
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {threads.length === 0 ? (
            <div style={{ padding: '20px 10px', textAlign: 'center', fontSize: '12px', opacity: 0.85 }}>
              No software WhatsApp messages logged yet.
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
                    padding: '9px 10px',
                    borderRadius: '6px',
                    border: isSel ? '2px solid #25d366' : '1px solid rgba(255,255,255,0.12)',
                    background: isSel ? '#ffffff' : 'rgba(255,255,255,0.92)',
                    color: '#0f172a',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: 800, fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Phone size={12} color="#075e54" />
                      {t.to}
                    </span>
                    <span style={{ fontSize: '10px', fontWeight: 700, background: '#dcfce7', color: '#166534', padding: '1px 6px', borderRadius: '999px' }}>
                      {t.count}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1' }}>{t.moduleLabel}</div>
                  <div style={{ fontSize: '11px', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.lastText}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: WhatsApp Chat Bubbles */}
      <div style={{ display: 'flex', flexDirection: 'column', background: '#efeae2', minHeight: 0 }}>
        <div style={{ background: '#075e54', color: '#fff', padding: '11px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#25d366', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MessageSquare size={16} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '14px' }}>{activeThread ? activeThread.to : 'Select a contact'}</div>
              <div style={{ fontSize: '11px', opacity: 0.85 }}>
                {activeThread ? `${activeThread.moduleLabel} • ${activeMessages.length} message(s)` : 'Software outgoing WhatsApp history'}
              </div>
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {activeMessages.length === 0 ? (
            <div style={{ margin: 'auto', background: '#fff', padding: '18px 24px', borderRadius: '8px', textAlign: 'center', color: '#475569', fontSize: '13px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
              When the software sends any automatic WhatsApp message (TT Loading, RO Master, OTP-HSD, Pump, Spare, Garage), it will appear here in WhatsApp format.
            </div>
          ) : (
            activeMessages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: 'flex-end',
                  maxWidth: '78%',
                  background: m.status === 'failed' ? '#fef2f2' : '#d9fdd3',
                  border: m.status === 'failed' ? '1px solid #fecaca' : '1px solid #bbf7d0',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
                  color: '#0f172a'
                }}
              >
                <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#075e54', marginBottom: '4px', display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span>{m.moduleLabel || m.moduleKey}</span>
                  <span style={{ color: '#475569', fontWeight: 600 }}>From: {m.senderPhone || 'API'}</span>
                </div>
                <div style={{ fontSize: '12.5px', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{m.text}</div>
                {m.status === 'failed' && m.error && (
                  <div style={{ marginTop: '5px', fontSize: '11px', color: '#dc2626', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertCircle size={12} />
                    <span>{m.error}</span>
                  </div>
                )}
                <div style={{ marginTop: '4px', fontSize: '10px', color: '#64748b', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '5px' }}>
                  {m.templateUsed && <span>Template: {m.templateUsed} &bull;</span>}
                  <span>{formatLogTime(m.createdAt)}</span>
                  {m.status !== 'failed' && <CheckCheck size={13} color="#0284c7" />}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Manual WhatsApp Composer */}
        <form
          onSubmit={handleSendManual}
          style={{
            background: '#f0f2f5',
            padding: '10px 14px',
            borderTop: '1px solid #d1d5db',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <select
            value={senderKey}
            onChange={(e) => setSenderKey(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: 700, background: '#fff', color: '#0f172a' }}
            title="Select Sender Number"
          >
            <option value="primary">+91 97775 12555</option>
            <option value="secondary">+91 81148 84777</option>
          </select>
          <input
            type="text"
            placeholder={activeThread ? `Type a WhatsApp message to ${activeThread.to}...` : 'Select or enter a number to send WhatsApp...'}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none', background: '#fff', color: '#0f172a' }}
          />
          <button
            type="submit"
            disabled={sending || !manualText.trim() || (!selectedContact && !newPhoneInput.trim())}
            style={{
              background: '#00a884',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '9px 16px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: sending ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              opacity: sending || !manualText.trim() ? 0.65 : 1
            }}
          >
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
