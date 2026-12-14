import { dbHelper } from './dbHelper.js';

const COLLECTION = 'whatsappApiMaster';
const CONFIG_DOC_ID = 'omlv_wa_master_v1';

export const DEFAULT_WA_MASTER_CONFIG = {
  id: CONFIG_DOC_ID,
  senders: {
    primary: {
      key: 'primary',
      phone: '+91 97775 12555',
      label: 'Sender 1 — Operations & Alerts',
      phoneNumberId: '' // Uses WHATSAPP_PHONE_NUMBER_ID from .env
    },
    secondary: {
      key: 'secondary',
      phone: '+91 81148 84777',
      label: 'Sender 2 — Maintenance, Spare & Garage',
      phoneNumberId: '1537246492803716'
    }
  },
  modules: {
    'tt-loading': {
      senderKey: 'primary',
      label: 'TT Loading (2 Fixed Numbers)',
      desc: 'Sends TT No, Driver Name & Number, Company, Sub-Company, From→To, RTKM & Est. Freight',
      receivers: []
    },
    'otp-hsd': {
      senderKey: 'primary',
      label: 'OTP - HSD Fueling',
      desc: 'Sends TT No, Litres fuelled, Amount & Card ID/No through OTP',
      receivers: []
    },
    'hsd-pump': {
      senderKey: 'primary',
      label: 'HSD Pump Request & Payment',
      desc: 'Sends fuel request + pump dashboard link, and Payment Processed confirmation',
      receivers: []
    },
    'tt-document-expiry': {
      senderKey: 'primary',
      label: 'TT Document Expiry (30/15/7/5/1d)',
      desc: 'Sends 30, 15, 7, 5, 1 day reminders & final expired renewal alert (up to 5+ numbers)',
      receivers: []
    },
    'daily-maintenance': {
      senderKey: 'secondary',
      label: 'Daily Maintenance (QR & Payment)',
      desc: 'QR code send & receive payment purpose via +91 81148 84777',
      receivers: []
    },
    'spare': {
      senderKey: 'secondary',
      label: 'Spare Parts Bill & Payment',
      desc: 'Approved bill summary (prev + current bill) & Payment Processed confirmation',
      receivers: []
    },
    'garage': {
      senderKey: 'secondary',
      label: 'Garage Bill & Payment',
      desc: 'Approved bill summary (prev + current bill) & Payment Processed confirmation',
      receivers: []
    }
  }
};

export const whatsappApiMasterService = {
  getConfig: async () => {
    try {
      const list = await dbHelper.list(COLLECTION, {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
      const doc = (list || []).find((d) => d.id === CONFIG_DOC_ID) || list?.[0];
      if (!doc) return structuredClone(DEFAULT_WA_MASTER_CONFIG);
      return {
        ...DEFAULT_WA_MASTER_CONFIG,
        ...doc,
        senders: {
          primary: { ...DEFAULT_WA_MASTER_CONFIG.senders.primary, ...(doc.senders?.primary || {}) },
          secondary: { ...DEFAULT_WA_MASTER_CONFIG.senders.secondary, ...(doc.senders?.secondary || {}) }
        },
        modules: {
          ...DEFAULT_WA_MASTER_CONFIG.modules,
          ...(doc.modules || {})
        }
      };
    } catch {
      return structuredClone(DEFAULT_WA_MASTER_CONFIG);
    }
  },

  saveConfig: async (config) => {
    const payload = {
      ...config,
      id: CONFIG_DOC_ID,
      updatedAt: new Date().toISOString()
    };
    return dbHelper.create(COLLECTION, payload, CONFIG_DOC_ID);
  },

  sendModuleNotification: async (moduleKey, text, extraReceivers = [], options = {}) => {
    try {
      const cfg = await whatsappApiMasterService.getConfig();
      const mod = cfg.modules?.[moduleKey];
      if (!mod) return { sent: 0 };

      const sender = cfg.senders?.[mod.senderKey || 'primary'] || cfg.senders.primary;
      const configuredNums = (mod.receivers || [])
        .filter((r) => r.active !== false && r.phone)
        .map((r) => String(r.phone).trim());
      const allTargets = Array.from(new Set([...configuredNums, ...extraReceivers.filter(Boolean)]));

      if (allTargets.length === 0) return { sent: 0, skipped: 'No receivers configured' };

      const effectiveTemplate = String(
        options.templateName ?? mod.templateName ?? cfg.defaultTemplateName ?? ''
      ).trim();
      const effectiveLang = String(
        options.templateLanguage ?? mod.templateLanguage ?? cfg.defaultTemplateLanguage ?? 'en_US'
      ).trim();

      let sent = 0;
      let lastError = '';
      for (const to of allTargets) {
        const res = await fetch('/api/whatsapp-send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to,
            text,
            senderKey: sender.key,
            phoneNumberId: sender.phoneNumberId || undefined,
            templateName: effectiveTemplate,
            templateLanguage: effectiveLang,
            templateParams: effectiveTemplate
              ? (effectiveTemplate === 'hello_world' ? [] : [text])
              : []
          })
        }).catch((err) => {
          lastError = err?.message || 'Network error';
          return null;
        });
        if (res) {
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.ok) {
            sent++;
          } else {
            lastError = data?.error || data?.message || `HTTP ${res.status}`;
          }
        }
      }
      return { sent, total: allTargets.length, templateUsed: effectiveTemplate || null, error: lastError || undefined };
    } catch (err) {
      console.warn('[whatsappApiMaster] Notification skipped:', err?.message);
      return { sent: 0, error: err?.message };
    }
  }
};
