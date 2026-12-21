import React, { useState, useEffect, useRef, useMemo } from 'react';
import styles from './DailyMaintenanceChatView.module.css';
import {
  maintenanceChatService,
  CHAT_MESSAGE_TAGS
} from '../../services/maintenanceChatService';
import { ttService } from '../../services/ttService';
import { employeeService } from '../../services/employeeService';
import { whatsappService } from '../../services/whatsappService';
import { whatsappApiMasterService } from '../../services/whatsappApiMasterService';
import { db } from '../../config/firebase';
import { doc, getDoc } from 'firebase/firestore';
import * as lamejs from '@breezystack/lamejs';
import {
  MessageSquare,
  Users,
  Search,
  Send,
  Paperclip,
  Mic,
  Square,
  Reply,
  Pin,
  Trash2,
  X,
  Truck,
  Calendar,
  PanelLeft,
  RefreshCw,
  CheckCheck,
  Volume2,
  Download,
  ArrowLeft,
  Play,
  Pause,
  Info,
  Maximize2,
  Minimize2,
  SmilePlus,
  IndianRupee,
  FileText,
  Image as ImageIcon,
  UploadCloud,
  QrCode
} from 'lucide-react';
import {
  TankerHeaderArt,
  DailyMaintAnimatedArt
} from './ChatIllustrations';

const encodeBlobToMp3DataUrl = async (blob) => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const samples = new Int16Array(channelData.length);
    for (let i = 0; i < channelData.length; i += 1) {
      const s = Math.max(-1, Math.min(1, channelData[i]));
      samples[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const Mp3EncoderCtor = lamejs.Mp3Encoder || lamejs.default?.Mp3Encoder;
    const encoder = new Mp3EncoderCtor(1, audioBuffer.sampleRate, 64);
    const mp3Chunks = [];
    const blockSize = 1152;
    for (let i = 0; i < samples.length; i += blockSize) {
      const chunk = samples.subarray(i, i + blockSize);
      const mp3buf = encoder.encodeBuffer(chunk);
      if (mp3buf.length > 0) mp3Chunks.push(mp3buf);
    }
    const endBuf = encoder.flush();
    if (endBuf.length > 0) mp3Chunks.push(endBuf);
    const mp3Blob = new Blob(mp3Chunks, { type: 'audio/mpeg' });
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(mp3Blob);
    });
  } finally {
    ctx.close().catch(() => {});
  }
};

const WAVEFORM_BARS = [35, 65, 45, 85, 60, 95, 50, 75, 40, 88, 70, 45, 92, 55, 78, 42, 68, 84, 48, 62, 38, 74, 52, 40];

const VoiceNotePlayer = ({ audioDataUrl, duration }) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  if (!audioDataUrl) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: '700', color: '#047857' }}>
        <Volume2 size={13} />
        Voice Note ({duration})
      </span>
    );
  }

  return (
    <div className={styles.voicePlayer}>
      <audio
        ref={audioRef}
        src={audioDataUrl}
        onEnded={() => setIsPlaying(false)}
        preload="metadata"
      />
      <button type="button" className={styles.voicePlayBtn} onClick={togglePlay} aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}>
        {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
      </button>
      <div className={styles.voiceBars}>
        {WAVEFORM_BARS.map((h, i) => (
          <span
            key={i}
            className={`${styles.voiceBar} ${isPlaying ? styles.voiceBarActive : ''}`}
            style={{ height: `${Math.round((h / 100) * 20)}px` }}
          />
        ))}
      </div>
      <span className={styles.voiceDuration}>{duration || '0:00'}</span>
    </div>
  );
};

const REACTION_EMOJIS = ['👍', '❤️', '✅', '😂', '😮', '🙏', '🚨', '🔧'];

const getRoleStyle = (role = '') => {
  const r = role.toLowerCase();
  if (r.includes('super')) return { bg: '#dbeafe', color: '#1d4ed8', avatar: '#1d4ed8', label: 'Super Admin' };
  if (r.includes('daily maintenance')) return { bg: '#ccfbf1', color: '#0f766e', avatar: '#0f766e', label: 'Daily Maint Admin' };
  if (r.includes('fleet manager')) return { bg: '#fef3c7', color: '#b45309', avatar: '#d97706', label: 'Fleet Manager' };
  if (r.includes('supervisor')) return { bg: '#ede9fe', color: '#6d28d9', avatar: '#7c3aed', label: 'Fleet Supervisor' };
  if (r.includes('accounts')) return { bg: '#dcfce7', color: '#15803d', avatar: '#16a34a', label: 'Accounts' };
  if (r.includes('data')) return { bg: '#e0e7ff', color: '#4338ca', avatar: '#4f46e5', label: 'Data Manager' };
  return { bg: '#f1f5f9', color: '#475569', avatar: '#475569', label: role || 'Staff' };
};

const getTagColors = (tag = 'General') => {
  if (tag === 'Urgent Breakdown') return { bg: '#fee2e2', color: '#b91c1c' };
  if (tag === 'Approval Request') return { bg: '#fef3c7', color: '#b45309' };
  if (tag === 'Payment Passed') return { bg: '#dcfce7', color: '#15803d' };
  if (tag === 'Spare Needed') return { bg: '#ede9fe', color: '#6d28d9' };
  if (tag === 'Vehicle Update') return { bg: '#e0f2fe', color: '#0369a1' };
  return { bg: '#f1f5f9', color: '#475569' };
};

const formatDateDivider = (dateKey) => {
  if (!dateKey) return 'Unknown Date';
  const today = new Date().toISOString().slice(0, 10);
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterday = yestDate.toISOString().slice(0, 10);
  if (dateKey === today) return 'Today';
  if (dateKey === yesterday) return 'Yesterday';
  try {
    return new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateKey;
  }
};

const compressImageToDataUrl = (file, maxWidth = 960, quality = 0.72) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } else {
          resolve(String(reader.result || ''));
        }
      };
      img.onerror = () => resolve(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

export const DailyMaintenanceChatView = ({
  currentUser,
  embedded = false,
  isFullScreen = false,
  onToggleFullScreen
}) => {
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tts, setTts] = useState([]);
  const [isEmpQrModalOpen, setIsEmpQrModalOpen] = useState(false);
  const [qrCategory, setQrCategory] = useState('Driver'); // 'Driver' | 'Helper' | 'Manager' | 'Employee'
  const [qrSelectedTT, setQrSelectedTT] = useState('');
  const [qrSelectedEmpId, setQrSelectedEmpId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  // Filters & Navigation
  const [showSidebar, setShowSidebar] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showChannelInfo, setShowChannelInfo] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState(null);
  const [activeChannel, setActiveChannel] = useState('whatsapp'); // 'whatsapp' (Daily Maintenance) | 'maint' (Team Chat)
  const [waMessages, setWaMessages] = useState([]);
  const [waReceivers, setWaReceivers] = useState([]);
  const [waAmount, setWaAmount] = useState('');
  const [waStatusBanner, setWaStatusBanner] = useState('');
  const [attachmentDocument, setAttachmentDocument] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState(''); // '' = All dates, or 'YYYY-MM-DD'
  const [senderFilter, setSenderFilter] = useState(''); // '' = All senders, or senderId
  const [tagFilter, setTagFilter] = useState('ALL'); // 'ALL' | 'PINNED' | tag name
  const [ttFilter, setTtFilter] = useState('ALL');

  // Composer State
  const [text, setText] = useState('');
  const [categoryTag, setCategoryTag] = useState('General');
  const [selectedTT, setSelectedTT] = useState('');
  const [attachmentImage, setAttachmentImage] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [lightboxMsg, setLightboxMsg] = useState(null);

  // Audio Voice Note State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [audioDraft, setAudioDraft] = useState(null); // { dataUrl, duration }
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingStartRef = useRef(0);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const docInputRef = useRef(null);
  const msgRefs = useRef({});
  const myId = currentUser?.id || currentUser?.uid || currentUser?.userId || '';

  const loadInitial = async () => {
    setIsLoading(true);
    try {
      const [msgs, waList, waMasterCfg, eligibleUsers, ttList, empList] = await Promise.all([
        maintenanceChatService.listMessages(),
        whatsappService.listMessages().catch(() => []),
        whatsappApiMasterService.getConfig().catch(() => null),
        maintenanceChatService.listEligibleMembers(),
        ttService.listTTs({}, false).catch(() => []),
        employeeService.listEmployees({}, false).catch(() => [])
      ]);
      setMessages(msgs);
      setWaMessages(waList);
      const activeDailyRx = (waMasterCfg?.modules?.['daily-maintenance']?.receivers || []).filter(
        (r) => r.active !== false && r.phone
      );
      setWaReceivers(activeDailyRx);
      setMembers(eligibleUsers);
      setEmployees(empList || []);
      setTts((ttList || []).filter(t => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap'));
    } catch (err) {
      console.error('Failed loading maintenance chat:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitial();
    const unsubMaint = maintenanceChatService.subscribeMessages((liveMsgs) => {
      setMessages(liveMsgs);
    });
    const unsubWa = whatsappService.subscribeMessages((liveWaMsgs) => {
      setWaMessages(liveWaMsgs);
    });
    return () => {
      if (unsubMaint) unsubMaint();
      if (unsubWa) unsubWa();
    };
  }, []);

  useEffect(() => {
    let interval = null;
    if (isRecording) {
      interval = setInterval(() => setRecordingSec(s => s + 1), 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording]);

  const scrollToBottom = (behavior = 'smooth') => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior });
    }, 60);
  };

  useEffect(() => {
    if (!isLoading) scrollToBottom('auto');
  }, [isLoading, activeChannel]);

  useEffect(() => {
    if (waMessages.length > 0 && activeChannel === 'whatsapp') {
      scrollToBottom('smooth');
    }
  }, [waMessages.length, activeChannel]);

  const jumpToMessage = (msgId) => {
    const el = msgRefs.current[msgId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(msgId);
      setTimeout(() => setHighlightedMsgId(null), 1800);
    }
  };

  const todayKey = new Date().toISOString().slice(0, 10);
  const yesterdayKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  }, []);

  const activeSourceMessages = activeChannel === 'whatsapp' ? waMessages : messages;

  const getMsgTimeMs = (m) => {
    const c = m?.createdAt;
    if (!c) return 0;
    if (typeof c === 'object' && typeof c.seconds === 'number') return c.seconds * 1000;
    const t = new Date(c).getTime();
    return Number.isNaN(t) ? 0 : t;
  };

  const filteredMessages = useMemo(() => {
    return activeSourceMessages
      .filter(m => {
        if (dateFilter && m.dateKey !== dateFilter) return false;
        if (activeChannel === 'maint') {
          if (senderFilter && m.senderId !== senderFilter && m.senderUserId !== senderFilter) return false;
          if (tagFilter === 'PINNED' && !m.isPinned) return false;
          if (tagFilter !== 'ALL' && tagFilter !== 'PINNED' && m.categoryTag !== tagFilter) return false;
        }
        if (ttFilter !== 'ALL' && m.ttNumber !== ttFilter) return false;
        if (searchTerm) {
          const q = searchTerm.toLowerCase();
          const hay = `${m.text || ''} ${m.senderName || ''} ${m.senderRole || ''} ${m.ttNumber || ''} ${m.categoryTag || ''} ${m.attachmentName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getMsgTimeMs(a) - getMsgTimeMs(b));
  }, [activeSourceMessages, activeChannel, dateFilter, senderFilter, tagFilter, ttFilter, searchTerm]);

  const pinnedMessages = useMemo(() => (activeChannel === 'maint' ? messages.filter(m => m.isPinned) : []), [activeChannel, messages]);
  const latestPinned = pinnedMessages[pinnedMessages.length - 1] || null;

  const groupedByDate = useMemo(() => {
    const groups = [];
    let currentKey = null;
    filteredMessages.forEach(msg => {
      const k = msg.dateKey || (msg.createdAt || '').slice(0, 10) || 'Other';
      if (k !== currentKey) {
        currentKey = k;
        groups.push({ type: 'date', key: k, label: formatDateDivider(k) });
      }
      groups.push({ type: 'msg', key: msg.id, msg });
    });
    return groups;
  }, [filteredMessages]);

  const processAttachedFile = async (file) => {
    if (!file) return;
    if (file.type.startsWith('image/')) {
      const dataUrl = await compressImageToDataUrl(file);
      setAttachmentImage(dataUrl);
      setAttachmentDocument('');
      setAttachmentName(file.name);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentDocument(String(reader.result || ''));
      setAttachmentImage('');
      setAttachmentName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    await processAttachedFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDocPick = async (e) => {
    const file = e.target.files?.[0];
    await processAttachedFile(file);
    if (docInputRef.current) docInputRef.current.value = '';
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        const dur = `0:${recordingSec < 10 ? '0' : ''}${Math.max(recordingSec, 1)}`;
        setAudioDraft({ dataUrl: '', duration: dur });
      }
      setIsRecording(false);
      return;
    }

    setRecordingSec(0);
    setIsRecording(true);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const preferredMime =
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
            ? 'audio/ogg;codecs=opus'
            : 'audio/webm';
        const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
        audioChunksRef.current = [];
        recordingStartRef.current = Date.now();
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          const elapsedSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));
          const mins = Math.floor(elapsedSec / 60);
          const secs = elapsedSec % 60;
          const dur = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
          const blob = new Blob(audioChunksRef.current, { type: preferredMime });
          stream.getTracks().forEach(t => t.stop());

          if (preferredMime.includes('webm')) {
            try {
              const mp3DataUrl = await encodeBlobToMp3DataUrl(blob);
              setAudioDraft({ dataUrl: mp3DataUrl, duration: dur });
              return;
            } catch (err) {
              console.warn('[VoiceNote] MP3 encode fallback to raw blob:', err);
            }
          }

          const reader = new FileReader();
          reader.onloadend = () => {
            setAudioDraft({ dataUrl: String(reader.result || ''), duration: dur });
          };
          reader.readAsDataURL(blob);
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      }
    } catch {
      mediaRecorderRef.current = null;
    }
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    if (isSending) return;
    if (!text.trim() && !attachmentImage && !attachmentDocument && !audioDraft && !waAmount) return;

    setIsSending(true);
    setWaStatusBanner('');
    try {
      if (activeChannel === 'whatsapp') {
        const requestId = `REQ-${Date.now().toString().slice(-6)}`;
        const selectedTTObj = tts.find((t) => t.ttNumber === selectedTT);
        const companyName = selectedTTObj?.companyName || selectedTTObj?.company || '';
        const mediaBase64 = attachmentImage || attachmentDocument || audioDraft?.dataUrl || '';
        const mediaKind = attachmentImage
          ? 'image'
          : attachmentDocument
          ? 'document'
          : audioDraft
          ? 'audio'
          : '';

        const displayText = [
          waAmount ? `💳 ${companyName ? `${companyName} ` : ''}Payment Request — ₹${waAmount}` : null,
          text.trim() || null
        ]
          .filter(Boolean)
          .join(' • ');

        await whatsappService.saveOutgoingMessage({
          senderId: myId,
          senderUserId: currentUser?.userId || '',
          senderName: currentUser?.name || currentUser?.userId || 'Staff',
          senderRole: currentUser?.role || 'Staff',
          text: displayText || (attachmentName ? `Sent ${attachmentName}` : 'Voice Note'),
          amount: waAmount,
          requestId: waAmount ? requestId : '',
          ttNumber: selectedTT,
          companyName,
          attachmentImage,
          attachmentDocument,
          attachmentName,
          audioDataUrl: audioDraft?.dataUrl || '',
          audioDuration: audioDraft?.duration || '0:00'
        });

        const waRes = await whatsappService.sendPaymentRequest({
          requestId,
          amount: waAmount,
          ttNumber: selectedTT,
          companyName,
          note: text.trim(),
          senderName: currentUser?.name || currentUser?.userId || 'OMLV Staff',
          mediaBase64,
          mediaName: attachmentName,
          mediaKind
        });

        if (!waRes.ok) {
          setWaStatusBanner(waRes.error || waRes.message || 'Saved locally, but WhatsApp delivery failed.');
        } else if (mediaKind === 'audio' && db) {
          setTimeout(async () => {
            try {
              const snap = await getDoc(doc(db, 'appSettings', 'whatsappConfig'));
              const data = snap.exists() ? snap.data() : null;
              if (data?.lastError) {
                console.error('[WhatsApp Delivery Error]', data.lastError);
                setWaStatusBanner(`WhatsApp Delivery Error: ${data.lastError}`);
              }
            } catch {
              // ignore
            }
          }, 4000);
        }

        setText('');
        setWaAmount('');
        setAttachmentImage('');
        setAttachmentDocument('');
        setAttachmentName('');
        setAudioDraft(null);
        const latestWa = await whatsappService.listMessages();
        setWaMessages(latestWa);
        scrollToBottom('smooth');
        return;
      }

      await maintenanceChatService.sendMessage({
        sender: currentUser,
        text,
        categoryTag,
        ttNumber: selectedTT,
        attachmentImage,
        attachmentName,
        hasAudioMemo: Boolean(audioDraft),
        audioDataUrl: audioDraft?.dataUrl || '',
        audioDuration: audioDraft?.duration || '0:00',
        replyTo: replyingTo
      });
      setText('');
      setAttachmentImage('');
      setAttachmentDocument('');
      setAttachmentName('');
      setAudioDraft(null);
      setReplyingTo(null);
      const latest = await maintenanceChatService.listMessages();
      setMessages(latest);
      scrollToBottom('smooth');
    } catch (err) {
      alert(err.message || 'Failed to send message');
    } finally {
      setIsSending(false);
    }
  };

  const handleReaction = async (msg, emoji) => {
    await maintenanceChatService.toggleReaction(msg, emoji, myId);
    const latest = await maintenanceChatService.listMessages();
    setMessages(latest);
  };

  const handleTogglePin = async (msg) => {
    await maintenanceChatService.togglePin(msg);
    const latest = await maintenanceChatService.listMessages();
    setMessages(latest);
  };

  const handleDeleteMsg = async (msg) => {
    if (!window.confirm('Delete this message from chat?')) return;
    if (activeChannel === 'whatsapp') {
      await whatsappService.deleteMessage(msg.id);
      const latestWa = await whatsappService.listMessages();
      setWaMessages(latestWa);
      return;
    }
    await maintenanceChatService.deleteMessage(msg.id);
    const latest = await maintenanceChatService.listMessages();
    setMessages(latest);
  };

  const hasActiveFilters = Boolean(dateFilter || senderFilter || tagFilter !== 'ALL' || ttFilter !== 'ALL' || searchTerm);
  const clearAllFilters = () => {
    setDateFilter('');
    setSenderFilter('');
    setTagFilter('ALL');
    setTtFilter('ALL');
    setSearchTerm('');
  };

  const canModerate =
    currentUser?.role === 'Super Administrator' ||
    currentUser?.isSuperAdmin ||
    currentUser?.role === 'Daily Maintenance Admin';

  return (
    <div className={`${styles.chatShell} ${embedded ? styles.chatShellEmbedded : ''} ${!showSidebar ? styles.chatShellNoSidebar : ''}`}>
      {/* Mobile Backdrop when Members/Filters drawer is open */}
      {showSidebar && (
        <div
          className={styles.mobilePanelBackdrop}
          onClick={() => setShowSidebar(false)}
          aria-hidden="true"
        />
      )}

      {/* LEFT PANEL: MEMBERS & FILTERS */}
      {showSidebar && (
        <aside className={styles.leftPanel}>
          <div className={styles.groupHeaderCard}>
            <TankerHeaderArt className={styles.headerTankerArt} />
            <div className={styles.groupBadgeRow} style={{ position: 'relative', zIndex: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <button
                  type="button"
                  className={styles.mobilePanelBackBtn}
                  onClick={() => setShowSidebar(false)}
                  title="Back to Chat"
                  aria-label="Back to Chat"
                >
                  <ArrowLeft size={16} />
                </button>
                <span style={{ fontSize: '14px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MessageSquare size={16} />
                  <span>Maint Team</span>
                </span>
                <button
                  type="button"
                  className={styles.infoIconBtn}
                  onClick={() => setShowChannelInfo((prev) => !prev)}
                  title="Channel Access Info"
                  aria-label="Channel Access Info"
                >
                  <Info size={13} />
                </button>
              </div>
              <span className={styles.memberCountPill}>
                <Users size={11} />
                <span>{members.length}</span>
              </span>
            </div>
            <div style={{ fontSize: '11.5px', fontWeight: '600', opacity: 0.8, position: 'relative', zIndex: 2 }}>
              Live Fleet Operations Channel
            </div>
            {showChannelInfo && (
              <div className={styles.channelInfoPopover}>
                Shared across Daily Maint Admin, Super Admin &amp; Fleet Staff. Excludes Garage, Spare &amp; Pump roles.
              </div>
            )}
          </div>

          {/* Channels Switcher */}
          <div className={styles.filterSection}>
            <div className={styles.sectionLabel}>
              <span>Channel</span>
            </div>
            <button
              type="button"
              className={`${styles.memberRow} ${activeChannel === 'whatsapp' ? styles.memberRowActive : ''}`}
              onClick={() => {
                setActiveChannel('whatsapp');
                setSenderFilter('');
                setTagFilter('ALL');
              }}
            >
              <div className={styles.avatar} style={{ background: '#16a34a' }}>
                <IndianRupee size={15} />
              </div>
              <div className={styles.memberMeta}>
                <div className={styles.memberName}>Daily Maintenance</div>
                <div className={styles.memberRole}>
                  {waReceivers.length > 0 ? `${waReceivers.length} Receiver(s)` : 'API Master'} &bull; {waMessages.length} Msg(s)
                </div>
              </div>
            </button>
          </div>

          {/* Members List */}
          <div className={styles.filterSection} style={{ borderBottom: 'none', paddingBottom: '6px' }}>
            <div className={styles.sectionLabel}>
              <span>Group Members ({members.length})</span>
              {senderFilter && (
                <button type="button" onClick={() => setSenderFilter('')} style={{ border: 'none', background: 'none', color: '#0284c7', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                  Show All
                </button>
              )}
            </div>
          </div>
          <div className={styles.membersScroll}>
            <button
              type="button"
              className={`${styles.memberRow} ${activeChannel === 'maint' && !senderFilter ? styles.memberRowActive : ''}`}
              onClick={() => {
                setActiveChannel('maint');
                setSenderFilter('');
                setWaStatusBanner('');
                if (typeof window !== 'undefined' && window.innerWidth <= 960) {
                  setShowSidebar(false);
                }
              }}
            >
              <div className={styles.avatar} style={{ background: '#059669' }}>
                <MessageSquare size={15} />
              </div>
              <div className={styles.memberMeta}>
                <div className={styles.memberName}>Maint Team Chat</div>
                <div className={styles.memberRole}>{messages.length} Internal Msg(s)</div>
              </div>
            </button>
            {members.map(m => {
              const rs = getRoleStyle(m.role);
              const isSelected = senderFilter === m.id || senderFilter === m.userId;
              const isMe = m.id === myId || m.userId === currentUser?.userId;
              const initials = (m.name || m.userId || 'U').slice(0, 2).toUpperCase();
              return (
                <button
                  key={m.id || m.userId}
                  type="button"
                  className={`${styles.memberRow} ${isSelected ? styles.memberRowActive : ''}`}
                  onClick={() => {
                    setSenderFilter(isSelected ? '' : (m.id || m.userId));
                    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
                      setShowSidebar(false);
                    }
                  }}
                  title={`Click to filter messages by ${m.name}`}
                >
                  <div className={styles.avatar} style={{ background: rs.avatar }}>
                    {initials}
                    <span className={styles.onlineDot} />
                  </div>
                  <div className={styles.memberMeta}>
                    <div className={styles.memberName}>
                      {m.name} {isMe ? '(You)' : ''}
                    </div>
                    <div className={styles.memberRole}>
                      {rs.label} &bull; @{m.userId}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Date Filter */}
          <div className={styles.filterSection}>
            <div className={styles.sectionLabel}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Calendar size={12} />
                Filter by Date
              </span>
              {dateFilter && (
                <button type="button" onClick={() => setDateFilter('')} style={{ border: 'none', background: 'none', color: '#0284c7', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                  Reset
                </button>
              )}
            </div>
            <div className={styles.chipRow}>
              <button type="button" className={`${styles.filterChip} ${dateFilter === '' ? styles.filterChipActive : ''}`} onClick={() => setDateFilter('')}>All Dates</button>
              <button type="button" className={`${styles.filterChip} ${dateFilter === todayKey ? styles.filterChipActive : ''}`} onClick={() => setDateFilter(todayKey)}>Today</button>
              <button type="button" className={`${styles.filterChip} ${dateFilter === yesterdayKey ? styles.filterChipActive : ''}`} onClick={() => setDateFilter(yesterdayKey)}>Yesterday</button>
            </div>
            <input
              type="date"
              className={styles.smallInput}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>

          {/* Tag & TT Filter */}
          <div className={styles.filterSection}>
            <div className={styles.sectionLabel}>
              <span>Tag &amp; Vehicle Filter</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <select className={styles.smallInput} value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
                <option value="ALL">All Tags</option>
                <option value="PINNED">📌 Pinned ({pinnedMessages.length})</option>
                {CHAT_MESSAGE_TAGS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <select className={styles.smallInput} value={ttFilter} onChange={(e) => setTtFilter(e.target.value)}>
                <option value="ALL">All TTs</option>
                {tts.map(t => <option key={t.id} value={t.ttNumber}>{t.ttNumber}</option>)}
              </select>
            </div>
          </div>

        </aside>
      )}

      {/* RIGHT PANEL: ACTIVE CHAT WINDOW */}
      <section
        className={styles.chatStage}
        onDragOver={(e) => {
          if (activeChannel === 'whatsapp') {
            e.preventDefault();
            setIsDraggingFile(true);
          }
        }}
        onDragLeave={() => {
          if (isDraggingFile) setIsDraggingFile(false);
        }}
        onDrop={async (e) => {
          if (activeChannel !== 'whatsapp') return;
          e.preventDefault();
          setIsDraggingFile(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) await processAttachedFile(file);
        }}
      >
        {isDraggingFile && activeChannel === 'whatsapp' && (
          <div
            style={{
              position: 'absolute',
              inset: '12px',
              zIndex: 50,
              borderRadius: '18px',
              border: '2.5px dashed #10b981',
              background: 'rgba(16, 185, 129, 0.14)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              color: '#047857',
              fontWeight: '800',
              fontSize: '15px',
              pointerEvents: 'none'
            }}
          >
            <UploadCloud size={36} />
            <span>Drop Image / QR or PDF Document to send via WhatsApp</span>
          </div>
        )}

        {/* Top Chat Header */}
        <div className={styles.chatTopBar}>
          <div className={styles.chatTitleGroup}>
            <button
              type="button"
              className={styles.miniActionBtn}
              style={{ padding: '7px 9px' }}
              onClick={() => setShowSidebar(s => !s)}
              title="Channels & Date Filters"
            >
              <PanelLeft size={16} />
              <span className={styles.membersToggleBadge}>{members.length}</span>
            </button>
            <div className={styles.chatGroupIcon}>
              {activeChannel === 'whatsapp' ? <IndianRupee size={19} /> : <MessageSquare size={19} />}
            </div>
            <div className={styles.chatTitleTextWrap}>
              <div className={styles.chatTitleHeading}>
                {activeChannel === 'whatsapp' ? 'Daily Maintenance' : 'Maint Team Live Chat'}
              </div>
              <div className={styles.chatTitleSub}>
                {activeChannel === 'whatsapp'
                  ? `${waReceivers.length > 0 ? `${waReceivers.length} Receiver(s) via WhatsApp API Master` : 'Configure receivers in WhatsApp API Master'} • ${filteredMessages.length} Msg(s)`
                  : `${members.length} Team Members • ${filteredMessages.length} Msg(s)`}
              </div>
            </div>
          </div>

          <div className={styles.chatTopBarActions}>
            {hasActiveFilters && (
              <button
                type="button"
                className={styles.miniActionBtn}
                style={{ background: '#fef2f2', color: '#dc2626', borderColor: '#fecaca', padding: '5px 9px' }}
                onClick={clearAllFilters}
              >
                <X size={12} />
                <span className={styles.clearBtnLabel}>Clear</span>
              </button>
            )}
            <div className={`${styles.searchBarWrap} ${showMobileSearch ? styles.searchBarWrapOpen : ''}`}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className={styles.smallInput}
                style={{ paddingLeft: '30px', borderRadius: '999px' }}
                placeholder="Search chat, TT, staff..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button
              type="button"
              className={`${styles.miniActionBtn} ${styles.mobileSearchBtn}`}
              style={{ padding: '7px' }}
              onClick={() => setShowMobileSearch(s => !s)}
              title="Search Messages"
            >
              {showMobileSearch ? <X size={15} /> : <Search size={15} />}
            </button>
            <button type="button" className={styles.miniActionBtn} style={{ padding: '7px' }} onClick={loadInitial} title="Refresh Chat">
              <RefreshCw size={14} />
            </button>
            {onToggleFullScreen && !embedded && (
              <button
                type="button"
                className={`${styles.miniActionBtn} ${isFullScreen ? styles.fullScreenBtnActive : ''}`}
                style={{ padding: '7px 9px' }}
                onClick={onToggleFullScreen}
                title={isFullScreen ? 'Exit Full Screen' : 'Full Screen View'}
              >
                {isFullScreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Mobile Search Drawer */}
        {showMobileSearch && (
          <div className={styles.mobileSearchDrop}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className={styles.smallInput}
                style={{ paddingLeft: '30px', borderRadius: '999px' }}
                placeholder="Search messages, TT no., or staff..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoFocus
              />
            </div>
          </div>
        )}

        {/* Pinned Message Banner */}
        {latestPinned && (
          <div className={styles.pinnedBanner} onClick={() => jumpToMessage(latestPinned.id)} title="Click to jump to pinned message">
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', overflow: 'hidden' }}>
              <Pin size={13} style={{ flexShrink: 0 }} />
              <strong style={{ flexShrink: 0 }}>{latestPinned.senderName}:</strong>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {latestPinned.text || 'Attachment / Voice Note'}
              </span>
            </div>
            <span style={{ fontSize: '11px', fontWeight: '800', flexShrink: 0 }}>
              Pinned ({pinnedMessages.length})
            </span>
          </div>
        )}

        {/* Messages Canvas */}
        <div className={styles.messagesCanvas} onClick={() => setActiveReactionMsgId(null)}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Loading Daily Maintenance Team Chat...
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className={styles.emptyStateCard}>
              <div className={styles.emptyIconBadge}>
                <MessageSquare size={24} />
              </div>
              <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                {hasActiveFilters ? 'No messages match these filters' : 'Daily Maintenance Team Workspace'}
              </h4>
              <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                {hasActiveFilters
                  ? 'Try clearing the date, sender, or search filter.'
                  : 'Tag a TT vehicle, attach repair photos or voice notes, and coordinate instantly with the team.'}
              </p>
              {!hasActiveFilters && (
                <div className={styles.quickPromptGrid}>
                  {[
                    { label: 'TT Breakdown', text: 'TT Breakdown reported — needs immediate inspection: ', tag: 'Urgent' },
                    { label: 'Tyre / Battery', text: 'Tyre / Battery check requested for TT: ', tag: 'Maintenance' },
                    { label: 'Spare Request', text: 'Spare part requirement logged for workshop: ', tag: 'Spare Parts' },
                    { label: 'Daily Update', text: 'Daily maintenance status update: ', tag: 'General' }
                  ].map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      className={styles.quickPromptChip}
                      onClick={() => {
                        setText(tpl.text);
                        if (CHAT_MESSAGE_TAGS.includes(tpl.tag)) {
                          setCategoryTag(tpl.tag);
                        }
                      }}
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            groupedByDate.map(item => {
              if (item.type === 'date') {
                return (
                  <div key={`date_${item.key}`} className={styles.dateSeparator}>
                    {item.label}
                  </div>
                );
              }
              const msg = item.msg;
              const isMine = (msg.senderId && msg.senderId === myId) || (msg.senderUserId && currentUser?.userId && msg.senderUserId.toLowerCase() === currentUser.userId.toLowerCase());
              const rs = getRoleStyle(msg.senderRole);
              const tc = getTagColors(msg.categoryTag);
              const reactionEntries = Object.entries(msg.reactions || {}).filter(([, list]) => Array.isArray(list) && list.length > 0);
              const canDeleteThis = isMine || canModerate;

              const senderInitials = (msg.senderName || msg.senderUserId || 'U').slice(0, 2).toUpperCase();

              return (
                <div
                  key={msg.id}
                  ref={(el) => { if (el) msgRefs.current[msg.id] = el; }}
                  className={`${styles.msgRow} ${isMine ? styles.msgRowOutgoing : styles.msgRowIncoming}`}
                >
                  <div className={styles.msgCluster}>
                    {!isMine && (
                      <div className={styles.msgAvatar} style={{ background: rs.avatar }} title={msg.senderName}>
                        {senderInitials}
                      </div>
                    )}
                    <div className={`${styles.bubble} ${isMine ? styles.bubbleOutgoing : styles.bubbleIncoming} ${highlightedMsgId === msg.id ? styles.bubbleHighlighted : ''}`}>
                    {/* Sender + Badges */}
                    <div className={styles.senderHeader}>
                      <span className={styles.senderName} style={{ color: isMine ? '#047857' : rs.color }}>
                        {isMine ? `${msg.senderName} (You)` : msg.senderName}
                      </span>
                      <span className={styles.rolePill} style={{ background: rs.bg, color: rs.color }}>
                        {rs.label}
                      </span>
                      {msg.categoryTag && msg.categoryTag !== 'General' && (
                        <span className={styles.tagPill} style={{ background: tc.bg, color: tc.color }}>
                          {msg.categoryTag}
                        </span>
                      )}
                      {msg.ttNumber && (
                        <span className={styles.ttPill}>
                          <Truck size={10} />
                          {msg.ttNumber}
                        </span>
                      )}
                      {msg.isPinned && (
                        <Pin size={11} color="#d97706" title="Pinned Message" />
                      )}
                    </div>

                    {/* Quoted Reply */}
                    {msg.replyTo && (
                      <div className={styles.replyQuoteBox} onClick={() => jumpToMessage(msg.replyTo.id)}>
                        <div className={styles.replyQuoteSender}>
                          {msg.replyTo.senderName} {msg.replyTo.ttNumber ? `• ${msg.replyTo.ttNumber}` : ''}
                        </div>
                        <div className={styles.replyQuoteText}>{msg.replyTo.text}</div>
                      </div>
                    )}

                    {/* Message Body */}
                    {msg.text && <div className={styles.msgText}>{msg.text}</div>}

                    {/* Attached Image */}
                    {msg.attachmentImage && (
                      <img
                        src={msg.attachmentImage}
                        alt={msg.attachmentName || 'Attachment'}
                        className={styles.msgImage}
                        onClick={() => setLightboxMsg(msg)}
                      />
                    )}

                    {/* Attached PDF / Document */}
                    {msg.attachmentDocument && (
                      <a
                        href={msg.attachmentDocument}
                        download={msg.attachmentName || 'document.pdf'}
                        style={{
                          marginTop: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '7px',
                          padding: '7px 11px',
                          borderRadius: '10px',
                          background: 'rgba(15, 23, 42, 0.06)',
                          color: 'var(--text-primary)',
                          fontSize: '12px',
                          fontWeight: '700',
                          textDecoration: 'none',
                          border: '1px solid var(--border-color)'
                        }}
                      >
                        <FileText size={15} color="#dc2626" />
                        <span>{msg.attachmentName || 'Document.pdf'}</span>
                        <Download size={13} />
                      </a>
                    )}

                    {/* Voice Note */}
                    {msg.hasAudioMemo && (
                      <div style={{ marginTop: '6px' }}>
                        <VoiceNotePlayer audioDataUrl={msg.audioDataUrl} duration={msg.audioDuration} />
                      </div>
                    )}

                    {/* Footer: Reactions + Time */}
                    <div className={styles.msgFooter}>
                      {reactionEntries.length > 0 && (
                        <div className={styles.reactionRow}>
                          {reactionEntries.map(([emoji, usersList]) => (
                            <button
                              key={emoji}
                              type="button"
                              className={`${styles.reactionPill} ${usersList.includes(myId) ? styles.reactionPillMine : ''}`}
                              onClick={() => handleReaction(msg, emoji)}
                            >
                              <span>{emoji}</span>
                              <span>{usersList.length}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <span className={styles.msgTime}>
                        {msg.timeLabel || (() => {
                          const d = new Date(msg.createdAt);
                          return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        })()}
                        {isMine && <CheckCheck size={12} color="#059669" />}
                      </span>
                    </div>
                    </div>

                    {/* WhatsApp-Style Side Action Rail + Reaction Emoji Popup */}
                    <div className={styles.sideActionWrap}>
                      <button
                        type="button"
                        className={`${styles.emojiTriggerBtn} ${activeReactionMsgId === msg.id ? styles.emojiTriggerBtnActive : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveReactionMsgId((prev) => (prev === msg.id ? null : msg.id));
                        }}
                        title="React with emoji"
                        aria-label="React with emoji"
                      >
                        <SmilePlus size={16} />
                      </button>
                      <button type="button" className={styles.sideMiniBtn} onClick={() => setReplyingTo(msg)} title="Reply">
                        <Reply size={13} />
                      </button>
                      {canModerate && (
                        <button type="button" className={styles.sideMiniBtn} onClick={() => handleTogglePin(msg)} title={msg.isPinned ? 'Unpin' : 'Pin'}>
                          <Pin size={13} />
                        </button>
                      )}
                      {canDeleteThis && (
                        <button type="button" className={styles.sideMiniBtn} style={{ color: '#dc2626' }} onClick={() => handleDeleteMsg(msg)} title="Delete Message">
                          <Trash2 size={13} />
                        </button>
                      )}

                      {activeReactionMsgId === msg.id && (
                        <div
                          className={`${styles.reactionPickerPopup} ${isMine ? styles.reactionPickerRight : styles.reactionPickerLeft}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {REACTION_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              className={styles.reactionPickerEmoji}
                              onClick={() => {
                                handleReaction(msg, emoji);
                                setActiveReactionMsgId(null);
                              }}
                              title={`React ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Rich Composer */}
        <form className={styles.composerWrapper} onSubmit={handleSend}>
          {activeChannel === 'whatsapp' && waStatusBanner && (
            <div style={{ padding: '7px 11px', borderRadius: '9px', background: '#fef3c7', color: '#92400e', fontSize: '12px', fontWeight: '700', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{waStatusBanner}</span>
              <button type="button" onClick={() => setWaStatusBanner('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#92400e' }}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* Reply Banner */}
          {replyingTo && (
            <div className={styles.replyPreviewBanner}>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#0284c7' }}>
                  Replying to {replyingTo.senderName} ({replyingTo.senderRole})
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {replyingTo.text || 'Attachment / Voice Note'}
                </div>
              </div>
              <button type="button" onClick={() => setReplyingTo(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569' }}>
                <X size={15} />
              </button>
            </div>
          )}

          {/* Meta Chips Row */}
          <div className={styles.composerMetaRow} style={{ gap: '10px', marginBottom: '2px' }}>
            {activeChannel === 'whatsapp' && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  height: '38px',
                  padding: '0 12px',
                  borderRadius: '10px',
                  border: '1.5px solid #a7f3d0',
                  background: 'var(--bg-app)',
                  boxShadow: '0 2px 6px rgba(5, 150, 105, 0.08)'
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '22px',
                    height: '22px',
                    borderRadius: '6px',
                    background: '#d1fae5',
                    color: '#047857',
                    fontWeight: '800'
                  }}
                >
                  <IndianRupee size={13} />
                </span>
                <input
                  type="number"
                  placeholder="Enter Amount (₹)"
                  value={waAmount}
                  onChange={(e) => setWaAmount(e.target.value)}
                  style={{
                    width: '145px',
                    border: 'none',
                    background: 'transparent',
                    fontSize: '14px',
                    fontWeight: '800',
                    outline: 'none',
                    color: 'var(--text-primary)'
                  }}
                />
              </div>
            )}

            <select
              className={styles.composerSelect}
              value={selectedTT}
              onChange={(e) => setSelectedTT(e.target.value)}
              title="Tag Vehicle TT No. (Optional)"
              style={{ height: '38px', padding: '0 12px', borderRadius: '10px', fontSize: '13px' }}
            >
              <option value="">🚛 Tag TT No. (Optional)</option>
              {tts.map(t => (
                <option key={t.id} value={t.ttNumber}>
                  {t.ttNumber}{t.companyName ? ` (${t.companyName})` : ''}
                </option>
              ))}
            </select>

            {activeChannel === 'maint' && (
              <select className={styles.composerSelect} value={categoryTag} onChange={(e) => setCategoryTag(e.target.value)} title="Message Status Tag">
                {CHAT_MESSAGE_TAGS.map(t => <option key={t} value={t}>🏷️ {t}</option>)}
              </select>
            )}

            {attachmentImage && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#ffffff',
                  border: '1px solid #bae6fd',
                  padding: '4px 8px 4px 4px',
                  borderRadius: '8px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
                }}
              >
                <img
                  src={attachmentImage}
                  alt={attachmentName || 'Preview'}
                  onClick={() => setLightboxImage(attachmentImage)}
                  style={{
                    width: '44px',
                    height: '44px',
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    cursor: 'pointer'
                  }}
                />
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0369a1', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {attachmentName || 'Photo Ready'}
                </span>
                <X
                  size={14}
                  style={{ cursor: 'pointer', color: '#dc2626', flexShrink: 0 }}
                  onClick={() => { setAttachmentImage(''); setAttachmentName(''); }}
                  title="Remove photo"
                />
              </div>
            )}

            {attachmentDocument && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#fee2e2', color: '#b91c1c', padding: '3px 9px', borderRadius: '8px', fontSize: '11.5px', fontWeight: '700' }}>
                📄 {attachmentName || 'Document Ready'}
                <X size={12} style={{ cursor: 'pointer' }} onClick={() => { setAttachmentDocument(''); setAttachmentName(''); }} />
              </span>
            )}

            {audioDraft && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#fef3c7', color: '#b45309', padding: '3px 9px', borderRadius: '8px', fontSize: '11.5px', fontWeight: '700' }}>
                🎙️ Voice Note ({audioDraft.duration}) Ready
                <X size={12} style={{ cursor: 'pointer' }} onClick={() => setAudioDraft(null)} />
              </span>
            )}
          </div>

          {/* Input & Send Row */}
          <div className={styles.composerInputRow}>
            <input type="file" ref={fileInputRef} accept="image/*" style={{ display: 'none' }} onChange={handleImagePick} />
            <input type="file" ref={docInputRef} accept="application/pdf,.pdf,.doc,.docx,.xls,.xlsx" style={{ display: 'none' }} onChange={handleDocPick} />

            <button type="button" className={styles.iconCircleBtn} onClick={() => fileInputRef.current?.click()} title={activeChannel === 'whatsapp' ? 'Attach Image / QR (or drag & drop)' : 'Attach Photo / Receipt'}>
              {activeChannel === 'whatsapp' ? <ImageIcon size={17} /> : <Paperclip size={17} />}
            </button>

            <button
              type="button"
              className={styles.iconCircleBtn}
              onClick={() => {
                setQrSelectedTT('');
                setQrSelectedEmpId('');
                setIsEmpQrModalOpen(true);
              }}
              title="Upload QR from Employee Master"
            >
              <QrCode size={16} />
            </button>

            {activeChannel === 'whatsapp' && (
              <button type="button" className={styles.iconCircleBtn} onClick={() => docInputRef.current?.click()} title="Attach PDF / Document (or drag & drop)">
                <FileText size={16} />
              </button>
            )}

            <button
              type="button"
              className={`${styles.iconCircleBtn} ${isRecording ? styles.iconCircleBtnRecording : ''}`}
              onClick={handleToggleRecording}
              title={isRecording ? `Stop Recording (${recordingSec}s)` : 'Record Voice Note'}
            >
              {isRecording ? <Square size={14} fill="#fff" /> : <Mic size={17} />}
            </button>

            <textarea
              rows={1}
              className={styles.chatTextarea}
              placeholder={
                isRecording
                  ? `Recording... ${recordingSec}s`
                  : activeChannel === 'whatsapp'
                  ? 'Type a message...'
                  : 'Message...'
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />

            <button
              type="submit"
              className={styles.sendBtn}
              disabled={isSending || (!text.trim() && !attachmentImage && !attachmentDocument && !audioDraft && !waAmount)}
            >
              <Send size={15} />
              <span className={styles.sendBtnText}>
                {isSending ? 'Sending...' : activeChannel === 'whatsapp' ? 'Send WhatsApp' : 'Send'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Attachment Lightbox */}
      {lightboxMsg && (
        <div className={styles.lightboxOverlay} onClick={() => setLightboxMsg(null)}>
          <div style={{ maxWidth: '800px', width: '95%', background: 'var(--bg-surface)', borderRadius: '14px', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '13.5px', fontWeight: '800' }}>
                {lightboxMsg.senderName} {lightboxMsg.ttNumber ? `• ${lightboxMsg.ttNumber}` : ''}
              </div>
              <button type="button" onClick={() => setLightboxMsg(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <img src={lightboxMsg.attachmentImage} alt="Chat attachment" style={{ width: '100%', maxHeight: '72vh', objectFit: 'contain', background: '#0f172a' }} />
            <div style={{ padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{lightboxMsg.text}</span>
              <a href={lightboxMsg.attachmentImage} download={`${lightboxMsg.id}.jpg`} className={styles.miniActionBtn} style={{ padding: '6px 12px' }}>
                <Download size={13} />
                <span>Download</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Upload QR from Employee Master Modal */}
      {isEmpQrModalOpen && (() => {
        const isVehicleRole = qrCategory === 'Driver' || qrCategory === 'Helper';
        const getEmpQr = (emp) =>
          emp?.upiScannerPhoto || emp?.upiScannerImage || emp?.upiScanner || emp?.qrImage || emp?.qrCode || emp?.scannerImage || '';

        const filteredEmps = (employees || []).filter((e) => {
          const role = String(e.role || e.designation || '').toLowerCase();
          if (qrCategory === 'Driver') return role.includes('driver');
          if (qrCategory === 'Helper') return role.includes('helper');
          if (qrCategory === 'Manager') return role.includes('manager');
          return !role.includes('driver') && !role.includes('helper') && !role.includes('manager');
        });

        let resolvedEmp = null;
        if (isVehicleRole && qrSelectedTT) {
          const matchedTT = (tts || []).find((t) => String(t.ttNumber || t.id) === qrSelectedTT);
          if (matchedTT) {
            resolvedEmp = (employees || []).find((e) =>
              qrCategory === 'Driver'
                ? (matchedTT.driverId && e.id === matchedTT.driverId) || (matchedTT.driverName && String(e.name || '').toLowerCase() === String(matchedTT.driverName).toLowerCase())
                : (matchedTT.helperId && e.id === matchedTT.helperId) || (matchedTT.helperName && String(e.name || '').toLowerCase() === String(matchedTT.helperName).toLowerCase())
            ) || null;
          }
        } else if (!isVehicleRole && qrSelectedEmpId) {
          resolvedEmp = (employees || []).find((e) => e.id === qrSelectedEmpId) || null;
        }
        const resolvedQr = getEmpQr(resolvedEmp);

        return (
          <div className={styles.lightboxOverlay} onClick={() => setIsEmpQrModalOpen(false)}>
            <div
              style={{
                width: 'min(440px, 94vw)',
                background: 'var(--bg-surface)',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                padding: '18px',
                boxShadow: '0 20px 50px rgba(0,0,0,0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '15px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <QrCode size={17} color="#00a884" />
                  <span>Select QR from Employee Master</span>
                </span>
                <button type="button" onClick={() => setIsEmpQrModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                  <X size={17} />
                </button>
              </div>

              {/* Category Selector */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {['Driver', 'Helper', 'Manager', 'Employee'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setQrCategory(cat);
                      setQrSelectedTT('');
                      setQrSelectedEmpId('');
                    }}
                    style={{
                      padding: '7px 6px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: qrCategory === cat ? '1.5px solid #00a884' : '1px solid var(--border-color)',
                      background: qrCategory === cat ? '#dcfce7' : 'var(--bg-app)',
                      color: qrCategory === cat ? '#166534' : 'var(--text-primary)'
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Conditional Selector: TT No for Driver/Helper, Name for Manager/Employee */}
              {isVehicleRole ? (
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>
                    Select TT No ({qrCategory}) *
                  </label>
                  <select
                    className={styles.smallInput}
                    style={{ width: '100%' }}
                    value={qrSelectedTT}
                    onChange={(e) => setQrSelectedTT(e.target.value)}
                  >
                    <option value="">-- Choose TT Number --</option>
                    {tts.map((t) => (
                      <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                        {t.ttNumber} {qrCategory === 'Driver' && t.driverName ? `— ${t.driverName}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>
                    Select {qrCategory} Name *
                  </label>
                  <select
                    className={styles.smallInput}
                    style={{ width: '100%' }}
                    value={qrSelectedEmpId}
                    onChange={(e) => setQrSelectedEmpId(e.target.value)}
                  >
                    <option value="">-- Choose {qrCategory} --</option>
                    {(filteredEmps.length > 0 ? filteredEmps : employees).map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} {e.designation || e.role ? `(${e.designation || e.role})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Preview */}
              {resolvedEmp && (
                <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-app)', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' }}>
                    {resolvedEmp.name} {qrSelectedTT ? `(${qrSelectedTT})` : ''}
                  </div>
                  {resolvedQr ? (
                    <img src={resolvedQr} alt="Employee UPI QR" style={{ maxWidth: '180px', maxHeight: '180px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                  ) : (
                    <div style={{ fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>
                      No UPI QR uploaded in Employee Master for this person.
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className={styles.miniActionBtn} style={{ padding: '7px 12px' }} onClick={() => setIsEmpQrModalOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.sendBtn}
                  disabled={!resolvedQr}
                  onClick={() => {
                    if (!resolvedQr) return;
                    setAttachmentImage(resolvedQr);
                    setAttachmentName(`QR_${resolvedEmp?.name || qrCategory}.png`);
                    if (qrSelectedTT) setSelectedTT(qrSelectedTT);
                    setIsEmpQrModalOpen(false);
                  }}
                >
                  Use This QR
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
