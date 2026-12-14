import { dbHelper } from './dbHelper';
import { db } from '../config/firebase';
import { collection, onSnapshot, query, doc, getDoc, setDoc } from 'firebase/firestore';
import { whatsappApiMasterService } from './whatsappApiMasterService';

export const WA_CHAT_COLLECTION = 'whatsappPaymentMessages';
const PAYER_PHONE_LS_KEY = 'omlv_wa_payer_phone';

export const whatsappService = {
  getPayerPhone: async () => {
    try {
      if (db) {
        const snap = await getDoc(doc(db, 'appSettings', 'whatsappConfig'));
        if (snap.exists() && snap.data()?.payerPhone) {
          return String(snap.data().payerPhone);
        }
      }
    } catch {
      // Fallback to localStorage
    }
    return localStorage.getItem(PAYER_PHONE_LS_KEY) || '';
  },

  setPayerPhone: async (phone) => {
    const clean = String(phone || '').replace(/[^\d]/g, '');
    localStorage.setItem(PAYER_PHONE_LS_KEY, clean);
    try {
      if (db) {
        await setDoc(
          doc(db, 'appSettings', 'whatsappConfig'),
          { payerPhone: clean, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('[whatsappService] Could not save payer phone to Firestore:', err);
    }
    return clean;
  },

  listMessages: async () => {
    const list = (await dbHelper.list(WA_CHAT_COLLECTION)) || [];
    return list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  },

  subscribeMessages: (onUpdate) => {
    if (db) {
      try {
        const q = query(collection(db, WA_CHAT_COLLECTION));
        return onSnapshot(
          q,
          (snapshot) => {
            const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
            list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
            onUpdate(list);
          },
          () => {
            whatsappService.listMessages().then(onUpdate).catch(() => {});
          }
        );
      } catch {
        // Fallback to polling
      }
    }

    let active = true;
    whatsappService.listMessages().then((list) => {
      if (active) onUpdate(list);
    });
    const timer = setInterval(() => {
      whatsappService.listMessages().then((list) => {
        if (active) onUpdate(list);
      });
    }, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  },

  saveOutgoingMessage: async (msgData) => {
    const nowIso = new Date().toISOString();
    const docId = `wa_out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id: docId,
      direction: 'outgoing',
      senderId: msgData.senderId || 'staff',
      senderUserId: msgData.senderUserId || '',
      senderName: msgData.senderName || 'Staff',
      senderRole: msgData.senderRole || 'Staff',
      text: msgData.text || '',
      amount: msgData.amount || '',
      requestId: msgData.requestId || '',
      ttNumber: msgData.ttNumber || '',
      categoryTag: msgData.amount ? 'Payment Request' : 'WhatsApp',
      attachmentImage: msgData.attachmentImage || '',
      attachmentDocument: msgData.attachmentDocument || '',
      attachmentName: msgData.attachmentName || '',
      hasAudioMemo: Boolean(msgData.audioDataUrl),
      audioDataUrl: msgData.audioDataUrl || '',
      audioDuration: msgData.audioDuration || '',
      createdAt: nowIso,
      dateKey: nowIso.slice(0, 10),
      source: 'whatsapp_outgoing'
    };
    await dbHelper.create(WA_CHAT_COLLECTION, record);
    return record;
  },

  deleteMessage: async (id) => {
    return dbHelper.delete(WA_CHAT_COLLECTION, id);
  },

  sendPaymentRequest: async ({
    to = '',
    requestId,
    amount = '',
    ttNumber = '',
    companyName = '',
    note = '',
    senderName = 'OMLV Staff',
    mediaBase64 = '',
    mediaName = '',
    mediaKind = '',
    qrImageBase64 = ''
  }) => {
    try {
      const waCfg = await whatsappApiMasterService.getConfig().catch(() => null);
      const dailyMod = waCfg?.modules?.['daily-maintenance'];
      const sender = waCfg?.senders?.[dailyMod?.senderKey || 'secondary'] || waCfg?.senders?.secondary;
      const configuredReceivers = (dailyMod?.receivers || [])
        .filter((r) => r.active !== false && r.phone)
        .map((r) => String(r.phone).trim());

      const targets = to
        ? [String(to).trim()]
        : configuredReceivers.length > 0
          ? Array.from(new Set(configuredReceivers))
          : [];

      if (targets.length === 0) {
        return {
          ok: false,
          configured: true,
          error: 'No Daily Maintenance receivers configured in WhatsApp API Master.'
        };
      }

      let lastData = null;
      let lastError = '';
      let sentCount = 0;

      for (const targetPhone of targets) {
        const response = await fetch('/api/whatsapp-send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: targetPhone,
            senderKey: sender?.key || 'secondary',
            phoneNumberId: sender?.phoneNumberId || undefined,
            requestId,
            amount,
            ttNumber,
            companyName,
            note,
            senderName,
            mediaBase64: mediaBase64 || qrImageBase64,
            mediaName,
            mediaKind
          })
        });

        const data = await response.json().catch(() => ({}));
        lastData = data;
        if (response.ok && data?.ok !== false) {
          sentCount++;
        } else {
          lastError = data?.error || data?.message || 'Failed to send WhatsApp message.';
        }
      }

      if (sentCount === 0) {
        return {
          ok: false,
          configured: lastData?.configured ?? true,
          error: lastError || 'Failed to send WhatsApp message.'
        };
      }

      return { ...(lastData || {}), ok: true, sentCount, totalTargets: targets.length };
    } catch (err) {
      return {
        ok: false,
        configured: false,
        error: err.message || 'Network error calling /api/whatsapp-send'
      };
    }
  }
};
