import { dbHelper } from './dbHelper.js';
import { toast } from '../utils/toast.js';

const COLLECTION = 'whatsappApiMaster';
const CONFIG_DOC_ID = 'omlv_wa_master_v1';

export const normalizePhoneDigits = (raw) => {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits || digits.length < 10) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

const classifyVendorModules = (vendor) => {
  const cat = String(vendor?.vendorCategory || vendor?.vendorType || vendor?.category || '').toLowerCase();
  const name = String(vendor?.name || vendor?.vendorName || '').toLowerCase();
  const combined = `${cat} ${name}`;
  if (combined.includes('pump') || combined.includes('petrol') || combined.includes('fuel') || combined.includes('hsd')) {
    return ['hsd-pump'];
  }
  if (combined.includes('garage') || combined.includes('workshop') || combined.includes('mechanic') || combined.includes('body')) {
    return ['garage'];
  }
  if (combined.includes('spare') || combined.includes('part') || combined.includes('tyre') || combined.includes('battery')) {
    return ['spare'];
  }
  return ['spare', 'garage'];
};

export const WA_MODULE_FIELDS = {
  'tt-loading': {
    fields: [
      { key: 'tripSerialNo', label: 'Trip Serial No', sample: 'Trip #1' },
      { key: 'ttNumber', label: 'TT No', sample: 'OD05AK5477' },
      { key: 'driverName', label: 'Driver Name', sample: 'Ramesh Kumar' },
      { key: 'driverPhone', label: 'Driver Number', sample: '919876543210' },
      { key: 'company', label: 'Company', sample: 'OMM MAA LOGIVENTURE' },
      { key: 'subCompany', label: 'Sub-Company', sample: 'BPCL PARADEEP / RELIANCE' },
      { key: 'fromLocation', label: 'From Location', sample: 'Paradeep Plant' },
      { key: 'toLocation', label: 'To Location', sample: 'Cuttack RO' },
      { key: 'rtkm', label: 'RTKM', sample: '185' },
      { key: 'estimatedFreight', label: 'Estimated Freight', sample: '₹24,500' }
    ],
    defaultFormat:
      'TT Loading ({tripSerialNo}) | TT: {ttNumber} | Driver: {driverName} ({driverPhone}) | {company} / {subCompany} | Route: {fromLocation} -> {toLocation} | RTKM: {rtkm} km | Est. Freight: {estimatedFreight}'
  },
  'otp-hsd': {
    fields: [
      { key: 'ttNumber', label: 'TT No', sample: 'OD05AK5477' },
      { key: 'litres', label: 'Litres Fuelled', sample: '120 L' },
      { key: 'amount', label: 'Amount', sample: '₹10,740' },
      { key: 'cardName', label: 'Card Name', sample: 'BPCL Fleet Card 01' },
      { key: 'cardNumber', label: 'Card ID / No', sample: '7012-XXXX-4410' },
      { key: 'company', label: 'Company', sample: 'OMLV' },
      { key: 'pumpName', label: 'Pump Name', sample: 'Maa Tarini Fuels' }
    ],
    defaultFormat:
      'OTP - HSD Fueling | TT: {ttNumber} fuelled {litres} ({amount}) via Card {cardName} ({cardNumber})'
  },
  'hsd-pump': {
    fields: [
      { key: 'pumpName', label: 'Pump / Vendor Name', sample: 'Maa Tarini Fuels' },
      { key: 'ttNumber', label: 'TT No', sample: 'OD05AK5477' },
      { key: 'hsdLitres', label: 'HSD Litres', sample: '150 L' },
      { key: 'ureaBuckets', label: 'Urea Buckets', sample: '2' },
      { key: 'requestNo', label: 'Request No', sample: 'FL-REQ-1042' },
      { key: 'dashboardLink', label: 'Pump Dashboard Link', sample: 'https://omlv.in/?page=petrol-pump-management' },
      { key: 'paidAmount', label: 'Paid Amount', sample: '₹25,000' },
      { key: 'previousDue', label: 'Previous Due', sample: '₹40,000' },
      { key: 'remainingBalance', label: 'Remaining Balance', sample: '₹15,000' }
    ],
    defaultFormat:
      'HSD Pump Update | Pump: {pumpName} | TT: {ttNumber} | HSD: {hsdLitres} | Req: {requestNo} | Link: {dashboardLink}'
  },
  'tt-document-expiry': {
    fields: [
      { key: 'ttNumber', label: 'TT No', sample: 'OD05AK5477' },
      { key: 'documentType', label: 'Document Type', sample: 'National Permit' },
      { key: 'expiryDate', label: 'Expiry Date', sample: '25-12-2026' },
      { key: 'daysRemaining', label: 'Days Remaining', sample: '7 days' },
      { key: 'status', label: 'Status', sample: 'Expiring Soon' }
    ],
    defaultFormat:
      'TT Document Expiry Alert | TT: {ttNumber} | Document: {documentType} | Expiry: {expiryDate} ({daysRemaining}) | Status: {status}'
  },
  'daily-maintenance': {
    fields: [
      { key: 'companyName', label: 'Company Name', sample: 'OMM MAA LOGIVENTURE' },
      { key: 'ttNumber', label: 'TT No', sample: 'OD05AK5477' },
      { key: 'amount', label: 'Amount', sample: '₹1,500' },
      { key: 'note', label: 'Note / Purpose', sample: 'Tyre puncture & grease repair' },
      { key: 'senderName', label: 'Sender Name', sample: 'Daily Maint Admin' },
      { key: 'requestId', label: 'Request ID', sample: 'REQ-882101' }
    ],
    defaultFormat:
      'Daily Maintenance | {companyName} | TT: {ttNumber} | Amount: {amount} | Note: {note} | By: {senderName}'
  },
  spare: {
    fields: [
      { key: 'vendorName', label: 'Spare Vendor Name', sample: 'Kalinga Auto Spares' },
      { key: 'billNo', label: 'Bill / Serial No', sample: 'SPR-2026-19' },
      { key: 'previousDue', label: 'Previous Due', sample: '₹18,000' },
      { key: 'paidAmount', label: 'Paid Amount', sample: '₹10,000' },
      { key: 'remainingBalance', label: 'Remaining Balance', sample: '₹8,000' },
      { key: 'companyName', label: 'Company Name', sample: 'OMM MAA Logiventures' }
    ],
    defaultFormat:
      'Spare Payment Processed | Vendor: {vendorName} | Previous Due: {previousDue} | Paid: {paidAmount} | Remaining: {remainingBalance} | Confirm Received/Not Received - {companyName}'
  },
  garage: {
    fields: [
      { key: 'vendorName', label: 'Garage Name', sample: 'Shree Sai Diesel Garage' },
      { key: 'billNo', label: 'Bill / Serial No', sample: 'GRG-2026-08' },
      { key: 'previousDue', label: 'Previous Due', sample: '₹22,000' },
      { key: 'paidAmount', label: 'Paid Amount', sample: '₹12,000' },
      { key: 'remainingBalance', label: 'Remaining Balance', sample: '₹10,000' },
      { key: 'companyName', label: 'Company Name', sample: 'OMM MAA Logiventures' }
    ],
    defaultFormat:
      'Garage Payment Processed | Garage: {vendorName} | Previous Due: {previousDue} | Paid: {paidAmount} | Remaining: {remainingBalance} | Confirm Received/Not Received - {companyName}'
  },
  'ro-master': {
    fields: [
      { key: 'tripSerialNo', label: 'Trip Serial No', sample: 'Trip #1' },
      { key: 'roName', label: 'RO / Pump Name', sample: 'BPCL Highway Fuel Station' },
      { key: 'ttNumber', label: 'TT No', sample: 'OD05AK5477' },
      { key: 'driverName', label: 'Driver Name', sample: 'Ramesh Kumar' },
      { key: 'driverPhone', label: 'Driver Number', sample: '919876543210' },
      { key: 'managerPhone', label: 'Manager Number', sample: '919876500001' },
      { key: 'officePhone', label: 'Office Number', sample: '+91 97775 12555' }
    ],
    defaultFormat:
      'TT Dispatch ({tripSerialNo}) to {roName} | TT No: {ttNumber} | Driver: {driverName} ({driverPhone}) | Manager: {managerPhone} | Office: {officePhone} | This TT has been loaded and dispatched to your pump.'
  }
};

export const interpolateWaTemplate = (templateStr, variables = {}) => {
  if (!templateStr) return '';
  return String(templateStr).replace(/\{(\w+)\}/g, (_, key) => {
    const val = variables?.[key];
    return val !== undefined && val !== null && val !== '' ? String(val) : '-';
  });
};

export const DEFAULT_WA_MASTER_CONFIG = {
  id: CONFIG_DOC_ID,
  defaultTemplateName: 'omlv_alert',
  defaultTemplateLanguage: 'en',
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
      label: 'TT Loading & Reliance TT (Trip #1, #2...)',
      desc: 'Sends Trip Serial No, TT No, Driver Name & Number, Company, Sub-Company, From→To, RTKM & Est. Freight',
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
    },
    'ro-master': {
      senderKey: 'secondary',
      label: 'RO Master (TO) — Pump Dispatch Alert',
      desc: 'Sends TT No, Driver Name & Number, Manager & Office Number when TT is loaded to destination RO/Pump',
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
      const allTargets = Array.isArray(options.onlyTargets) && options.onlyTargets.length > 0
        ? Array.from(new Set(options.onlyTargets.map((p) => String(p || '').trim()).filter(Boolean)))
        : Array.from(new Set([...configuredNums, ...extraReceivers.filter(Boolean)]));

      if (allTargets.length === 0) {
        if (!options.silentToast) {
          toast.info(`WhatsApp (${mod.label}): No active receivers configured`);
        }
        return { sent: 0, skipped: 'No receivers configured' };
      }

      const effectiveTemplate = String(
        options.templateName ?? mod.templateName ?? cfg.defaultTemplateName ?? ''
      ).trim();
      const effectiveLang = String(
        options.templateLanguage ?? mod.templateLanguage ?? cfg.defaultTemplateLanguage ?? 'en'
      ).trim();

      const resolvedText =
        mod.messageTemplate && options.variables
          ? interpolateWaTemplate(mod.messageTemplate, options.variables)
          : text;

      let sent = 0;
      const sentTargets = [];
      let lastError = '';
      await Promise.all(
        allTargets.map(async (rawTo) => {
          const to = normalizePhoneDigits(rawTo) || String(rawTo).replace(/[^\d]/g, '');
          if (!to) return;
          const res = await fetch('/api/whatsapp-send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to,
              text: resolvedText,
              senderKey: sender.key,
              phoneNumberId: sender.phoneNumberId || undefined,
              templateName: effectiveTemplate,
              templateLanguage: effectiveLang,
              templateParams: effectiveTemplate
                ? (effectiveTemplate === 'hello_world' ? [] : [resolvedText])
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
              sentTargets.push(to);
              dbHelper.create('whatsappSoftwareLogs', {
                id: `swal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                moduleKey,
                moduleLabel: mod.label,
                senderPhone: sender.phone,
                to,
                text: resolvedText,
                status: 'sent',
                templateUsed: effectiveTemplate || null,
                createdAt: new Date().toISOString()
              }, undefined, { silent: true }).catch(() => {});
            } else {
              lastError = data?.error || data?.message || `HTTP ${res.status}`;
              dbHelper.create('whatsappSoftwareLogs', {
                id: `swal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                moduleKey,
                moduleLabel: mod.label,
                senderPhone: sender.phone,
                to,
                text: resolvedText,
                status: 'failed',
                error: lastError,
                templateUsed: effectiveTemplate || null,
                createdAt: new Date().toISOString()
              }, undefined, { silent: true }).catch(() => {});
            }
          }
        })
      );
      if (!options.silentToast) {
        if (sent > 0) {
          const previewNums = sentTargets.slice(0, 3).join(', ') + (sentTargets.length > 3 ? ` +${sentTargets.length - 3}` : '');
          toast.success(`WhatsApp (${mod.label}): Sent to ${sent} no. (${previewNums})`);
        } else if (lastError) {
          toast.error(`WhatsApp (${mod.label}) failed: ${lastError}`);
        }
      }
      return { sent, total: allTargets.length, sentTargets, templateUsed: effectiveTemplate || null, error: lastError || undefined };
    } catch (err) {
      console.warn('[whatsappApiMaster] Notification skipped:', err?.message);
      return { sent: 0, error: err?.message };
    }
  },

  /**
   * Auto-sync phone numbers from TT Master (drivers), Vendor Master (spare/garage/pump),
   * and Petrol Pumps into WhatsApp API Master modules.
   * Daily Maintenance remains strictly manual.
   */
  syncFromMasters: async ({ force = false } = {}) => {
    const cfg = await whatsappApiMasterService.getConfig();
    const dismissed = new Set(Array.isArray(cfg.dismissedAutoKeys) ? cfg.dismissedAutoKeys : []);
    if (force) dismissed.clear();

    const [vendors, tts, employees, pumps, ros] = await Promise.all([
      dbHelper.list('vendors', {}, 'createdAt', 'desc', { silent: true }).catch(() => []),
      dbHelper.list('tts', {}, 'createdAt', 'desc', { silent: true }).catch(() => []),
      dbHelper.list('employees', {}, 'createdAt', 'desc', { silent: true }).catch(() => []),
      dbHelper.list('petrolPumps', {}, 'createdAt', 'desc', { silent: true }).catch(() => []),
      dbHelper.list('ros', {}, 'createdAt', 'desc', { silent: true }).catch(() => [])
    ]);

    const empMap = new Map();
    (employees || []).forEach((e) => {
      if (e?.id) empMap.set(e.id, e);
    });

    const candidatesByMod = {
      'tt-loading': [],
      'otp-hsd': [],
      'tt-document-expiry': [],
      'hsd-pump': [],
      spare: [],
      garage: [],
      'ro-master': []
    };

    // 1. TT Master -> Driver numbers
    (tts || []).forEach((tt) => {
      if (tt?.isActive === false || tt?.status === 'Sold' || tt?.status === 'Scrap') return;
      const emp = tt.driverId ? empMap.get(tt.driverId) : null;
      const rawPhone =
        tt.driverMobile ||
        tt.driverPhone ||
        emp?.mobile ||
        emp?.phone ||
        emp?.contactNumber ||
        emp?.whatsapp ||
        '';
      const phone = normalizePhoneDigits(rawPhone);
      if (!phone) return;
      const driverLabel = tt.driverName || emp?.name || 'Driver';
      const label = tt.ttNumber ? `${driverLabel} (${tt.ttNumber})` : driverLabel;
      const sourceKey = `tt:${tt.id || tt.ttNumber}`;
      ['tt-loading', 'otp-hsd', 'tt-document-expiry'].forEach((modKey) => {
        candidatesByMod[modKey].push({ name: label, phone, source: 'TT Master', sourceKey: `${modKey}:${sourceKey}` });
      });
    });

    // 2. Petrol Pumps -> hsd-pump
    (pumps || []).forEach((pump) => {
      if (pump?.isActive === false || pump?.status === 'Inactive') return;
      const phone = normalizePhoneDigits(pump.mobile || pump.phone || pump.contactNumber || pump.whatsapp || '');
      if (!phone) return;
      const label = pump.name || pump.pumpName || 'Petrol Pump';
      candidatesByMod['hsd-pump'].push({
        name: label,
        phone,
        source: 'Petrol Pump',
        sourceKey: `hsd-pump:pump:${pump.id || label}`
      });
    });

    // 3. Vendor Master -> hsd-pump / spare / garage
    (vendors || []).forEach((v) => {
      if (v?.isActive === false || v?.status === 'Inactive') return;
      const phone = normalizePhoneDigits(v.mobile || v.phone || v.contactNumber || v.whatsapp || '');
      if (!phone) return;
      const label = v.name || v.vendorName || 'Vendor';
      const targetMods = classifyVendorModules(v);
      targetMods.forEach((modKey) => {
        candidatesByMod[modKey].push({
          name: label,
          phone,
          source: 'Vendor Master',
          sourceKey: `${modKey}:vendor:${v.id || label}`
        });
      });
    });

    // 4. RO Master -> ro-master
    (ros || []).forEach((ro) => {
      if (ro?.isActive === false || ro?.status === 'Inactive') return;
      const phone = normalizePhoneDigits(ro.mobile || ro.phone || ro.contactNumber || ro.whatsapp || '');
      if (!phone) return;
      const label = ro.roName ? (ro.roCode ? `${ro.roName} (${ro.roCode})` : ro.roName) : (ro.roCode || 'RO Pump');
      candidatesByMod['ro-master'].push({
        name: label,
        phone,
        source: 'RO Master',
        sourceKey: `ro-master:ro:${ro.id || ro.roCode || label}`
      });
    });

    let addedCount = 0;
    const nextModules = { ...cfg.modules };

    Object.entries(candidatesByMod).forEach(([modKey, items]) => {
      const mod = nextModules[modKey];
      if (!mod) return;
      const existing = [...(mod.receivers || [])];
      const existingPhones = new Set(existing.map((r) => normalizePhoneDigits(r.phone)));
      const existingSourceKeys = new Set(existing.map((r) => r.sourceKey).filter(Boolean));

      items.forEach((item) => {
        if (dismissed.has(item.sourceKey)) return;
        if (existingSourceKeys.has(item.sourceKey) || existingPhones.has(item.phone)) return;
        existing.push({
          id: `auto_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: item.name,
          phone: item.phone,
          active: true,
          source: item.source,
          sourceKey: item.sourceKey
        });
        existingPhones.add(item.phone);
        existingSourceKeys.add(item.sourceKey);
        addedCount++;
      });

      nextModules[modKey] = { ...mod, receivers: existing };
    });

    const nextCfg = {
      ...cfg,
      dismissedAutoKeys: force ? [] : Array.from(dismissed),
      modules: nextModules
    };

    if (addedCount > 0 || force) {
      await whatsappApiMasterService.saveConfig(nextCfg);
    }
    return { config: nextCfg, addedCount };
  },

  upsertAutoReceiver: async (moduleKeys, { name, phone, source, sourceKey }) => {
    const normalizedPhone = normalizePhoneDigits(phone);
    if (!normalizedPhone) return;
    const cfg = await whatsappApiMasterService.getConfig();
    const nextModules = { ...cfg.modules };
    let changed = false;

    (Array.isArray(moduleKeys) ? moduleKeys : [moduleKeys]).forEach((modKey) => {
      const mod = nextModules[modKey];
      if (!mod) return;
      const fullSourceKey = `${modKey}:${sourceKey}`;
      const list = [...(mod.receivers || [])];
      const idx = list.findIndex((r) => r.sourceKey === fullSourceKey);
      if (idx >= 0) {
        if (list[idx].phone !== normalizedPhone || list[idx].name !== name) {
          list[idx] = { ...list[idx], name, phone: normalizedPhone };
          changed = true;
        }
      } else if (!list.some((r) => normalizePhoneDigits(r.phone) === normalizedPhone)) {
        list.push({
          id: `auto_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name,
          phone: normalizedPhone,
          active: true,
          source,
          sourceKey: fullSourceKey
        });
        changed = true;
      }
      nextModules[modKey] = { ...mod, receivers: list };
    });

    if (changed) {
      await whatsappApiMasterService.saveConfig({ ...cfg, modules: nextModules });
    }
  },

  syncVendorToWaMaster: async (vendor) => {
    const phone = vendor?.mobile || vendor?.phone || vendor?.contactNumber || vendor?.whatsapp || '';
    if (!phone) return;
    const targetMods = classifyVendorModules(vendor);
    await whatsappApiMasterService.upsertAutoReceiver(targetMods, {
      name: vendor.name || vendor.vendorName || 'Vendor',
      phone,
      source: 'Vendor Master',
      sourceKey: `vendor:${vendor.id || vendor.name}`
    });
  },

  syncTTToWaMaster: async (tt) => {
    let rawPhone = tt?.driverMobile || tt?.driverPhone || '';
    let driverName = tt?.driverName || 'Driver';
    if (!rawPhone && tt?.driverId) {
      const emp = await dbHelper.get('employees', tt.driverId).catch(() => null);
      if (emp) {
        rawPhone = emp.mobile || emp.phone || emp.contactNumber || emp.whatsapp || '';
        if (!tt?.driverName && emp.name) driverName = emp.name;
      }
    }
    if (!rawPhone) return;
    const label = tt?.ttNumber ? `${driverName} (${tt.ttNumber})` : driverName;
    await whatsappApiMasterService.upsertAutoReceiver(['tt-loading', 'otp-hsd', 'tt-document-expiry'], {
      name: label,
      phone: rawPhone,
      source: 'TT Master',
      sourceKey: `tt:${tt.id || tt.ttNumber}`
    });
  },

  syncPumpToWaMaster: async (pump) => {
    const phone = pump?.mobile || pump?.phone || pump?.contactNumber || pump?.whatsapp || '';
    if (!phone) return;
    await whatsappApiMasterService.upsertAutoReceiver(['hsd-pump'], {
      name: pump.name || pump.pumpName || 'Petrol Pump',
      phone,
      source: 'Petrol Pump',
      sourceKey: `pump:${pump.id || pump.name}`
    });
  },

  syncROToWaMaster: async (ro) => {
    const phone = ro?.mobile || ro?.phone || ro?.contactNumber || ro?.whatsapp || '';
    if (!phone) return;
    const label = ro.roName ? (ro.roCode ? `${ro.roName} (${ro.roCode})` : ro.roName) : (ro.roCode || 'RO Pump');
    await whatsappApiMasterService.upsertAutoReceiver(['ro-master'], {
      name: label,
      phone,
      source: 'RO Master',
      sourceKey: `ro:${ro.id || ro.roCode || label}`
    });
  }
};
