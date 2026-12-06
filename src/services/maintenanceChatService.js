import { collection, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';
import { dbHelper } from './dbHelper.js';
import { userService } from './userService.js';

export const CHAT_COLLECTION = 'maintenanceChatMessages';
export const EXCLUDED_CHAT_ROLES = new Set(['Garage', 'Spare', 'Petrol Pump']);

export const CHAT_MESSAGE_TAGS = [
  'General',
  'Urgent Breakdown',
  'Approval Request',
  'Payment Passed',
  'Spare Needed',
  'Vehicle Update'
];

export const maintenanceChatService = {
  listMessages: async () => {
    const raw = (await dbHelper.list(CHAT_COLLECTION, {}, 'createdAt', 'asc', { silent: true })) || [];
    return raw
      .filter(m => m.isActive !== false)
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  },

  subscribeMessages: (onUpdate) => {
    let unsubFirestore = null;
    if (isFirebaseConfigured && db) {
      try {
        unsubFirestore = onSnapshot(collection(db, CHAT_COLLECTION), (snapshot) => {
          const items = [];
          snapshot.forEach((docSnap) => {
            items.push({ id: docSnap.id, ...docSnap.data() });
          });
          const active = items
            .filter(m => m.isActive !== false)
            .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
          onUpdate(active);
        });
      } catch (e) {
        console.warn('[maintenanceChatService] Firestore live listener note:', e);
      }
    }

    const handleStorage = (e) => {
      if (e.key === `omlv_db_${CHAT_COLLECTION}`) {
        maintenanceChatService.listMessages().then(onUpdate).catch(() => {});
      }
    };
    window.addEventListener('storage', handleStorage);

    const pollId = setInterval(() => {
      if (!isFirebaseConfigured) {
        maintenanceChatService.listMessages().then(onUpdate).catch(() => {});
      }
    }, 4000);

    return () => {
      if (unsubFirestore) unsubFirestore();
      window.removeEventListener('storage', handleStorage);
      clearInterval(pollId);
    };
  },

  listEligibleMembers: async () => {
    const allUsers = (await userService.listUsers(false)) || [];
    return allUsers
      .filter(u => !EXCLUDED_CHAT_ROLES.has(u.role))
      .sort((a, b) => {
        const rank = (role) => {
          if (role === 'Super Administrator') return 0;
          if (role === 'Daily Maintenance Admin') return 1;
          return 2;
        };
        return rank(a.role) - rank(b.role);
      });
  },

  sendMessage: async ({
    sender,
    text = '',
    categoryTag = 'General',
    ttNumber = '',
    attachmentImage = '',
    attachmentName = '',
    hasAudioMemo = false,
    audioDataUrl = '',
    audioDuration = '0:00',
    replyTo = null
  }) => {
    const cleanText = String(text || '').trim();
    if (!cleanText && !attachmentImage && !hasAudioMemo) {
      throw new Error('Please enter a message, attach a photo, or record a voice note.');
    }

    const now = new Date();
    const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload = {
      id,
      senderId: sender?.id || sender?.uid || sender?.userId || 'unknown',
      senderUserId: sender?.userId || '',
      senderName: sender?.name || sender?.displayName || 'Staff User',
      senderRole: sender?.role || 'Staff / Operator',
      text: cleanText,
      categoryTag: categoryTag || 'General',
      ttNumber: ttNumber ? String(ttNumber).trim().toUpperCase() : '',
      attachmentImage: attachmentImage || '',
      attachmentName: attachmentName || '',
      hasAudioMemo: Boolean(hasAudioMemo),
      audioDataUrl: audioDataUrl || '',
      audioDuration: audioDuration || '0:00',
      replyTo: replyTo
        ? {
            id: replyTo.id,
            senderName: replyTo.senderName,
            senderRole: replyTo.senderRole,
            text: replyTo.text || (replyTo.attachmentImage ? 'Photo Attachment' : 'Voice Note'),
            ttNumber: replyTo.ttNumber || ''
          }
        : null,
      reactions: {},
      isPinned: false,
      dateKey: now.toISOString().slice(0, 10),
      timeLabel: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAt: now.toISOString(),
      isActive: true
    };

    return dbHelper.create(CHAT_COLLECTION, payload, id, { silent: true });
  },

  toggleReaction: async (msg, emoji, userId) => {
    if (!msg?.id || !userId) return null;
    const currentReactions = { ...(msg.reactions || {}) };
    const existingList = Array.isArray(currentReactions[emoji]) ? [...currentReactions[emoji]] : [];
    const idx = existingList.indexOf(userId);
    if (idx >= 0) {
      existingList.splice(idx, 1);
    } else {
      existingList.push(userId);
    }
    if (existingList.length === 0) {
      delete currentReactions[emoji];
    } else {
      currentReactions[emoji] = existingList;
    }
    return dbHelper.update(CHAT_COLLECTION, msg.id, { reactions: currentReactions }, { silent: true });
  },

  togglePin: async (msg) => {
    if (!msg?.id) return null;
    return dbHelper.update(CHAT_COLLECTION, msg.id, { isPinned: !msg.isPinned }, { silent: true });
  },

  deleteMessage: async (msgId) => {
    if (!msgId) return null;
    return dbHelper.delete(CHAT_COLLECTION, msgId, true, { silent: true });
  }
};
