import React, { useState, useEffect, useRef, useMemo } from 'react';
import styles from './DailyMaintenanceChatView.module.css';
import {
  maintenanceChatService,
  CHAT_MESSAGE_TAGS
} from '../../services/maintenanceChatService';
import { ttService } from '../../services/ttService';
import { whatsappService } from '../../services/whatsappService';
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
  IndianRupee
} from 'lucide-react';
import {
  TankerHeaderArt,
  DailyMaintAnimatedArt
} from './ChatIllustrations';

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
  const [tts, setTts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  // Filters & Navigation
  const [showSidebar, setShowSidebar] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showChannelInfo, setShowChannelInfo] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState(null);

  // WhatsApp Payment Request Modal State
  const [isPayReqOpen, setIsPayReqOpen] = useState(false);
  const [payReqAmount, setPayReqAmount] = useState('');
  const [payReqNote, setPayReqNote] = useState('');
  const [payReqPayerPhone, setPayReqPayerPhone] = useState('');
  const [payReqQrImage, setPayReqQrImage] = useState('');
  const [isSendingPayReq, setIsSendingPayReq] = useState(false);
  const [payReqFeedback, setPayReqFeedback] = useState('');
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

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const msgRefs = useRef({});
  const myId = currentUser?.id || currentUser?.uid || currentUser?.userId || '';

  const loadInitial = async () => {
    setIsLoading(true);
    try {
      const [msgs, eligibleUsers, ttList] = await Promise.all([
        maintenanceChatService.listMessages(),
        maintenanceChatService.listEligibleMembers(),
        ttService.listTTs({}, false).catch(() => [])
      ]);
      setMessages(msgs);
      setMembers(eligibleUsers);
      setTts((ttList || []).filter(t => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap'));
    } catch (err) {
      console.error('Failed loading maintenance chat:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitial();
    const unsub = maintenanceChatService.subscribeMessages((liveMsgs) => {
      setMessages(liveMsgs);
    });
    return () => unsub && unsub();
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
  }, [isLoading]);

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

  const filteredMessages = useMemo(() => {
    return messages.filter(m => {
      if (dateFilter && m.dateKey !== dateFilter) return false;
      if (senderFilter && m.senderId !== senderFilter && m.senderUserId !== senderFilter) return false;
      if (tagFilter === 'PINNED' && !m.isPinned) return false;
      if (tagFilter !== 'ALL' && tagFilter !== 'PINNED' && m.categoryTag !== tagFilter) return false;
      if (ttFilter !== 'ALL' && m.ttNumber !== ttFilter) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const hay = `${m.text || ''} ${m.senderName || ''} ${m.senderRole || ''} ${m.ttNumber || ''} ${m.categoryTag || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [messages, dateFilter, senderFilter, tagFilter, ttFilter, searchTerm]);

  const pinnedMessages = useMemo(() => messages.filter(m => m.isPinned), [messages]);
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

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    setAttachmentImage(dataUrl);
    setAttachmentName(file.name);
    if (fileInputRef.current) fileInputRef.current.value = '';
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
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            const dur = `0:${recordingSec < 10 ? '0' : ''}${Math.max(recordingSec, 1)}`;
            setAudioDraft({ dataUrl: String(reader.result || ''), duration: dur });
          };
          reader.readAsDataURL(blob);
          stream.getTracks().forEach(t => t.stop());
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
    if (!text.trim() && !attachmentImage && !audioDraft) return;

    setIsSending(true);
    try {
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
    if (!window.confirm('Delete this message from team chat?')) return;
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

          <div className={styles.sidebarGarageBanner} aria-hidden="true">
            <DailyMaintAnimatedArt className={styles.sidebarGarageImg} />
            <div className={styles.sidebarGarageFade} />
          </div>
        </aside>
      )}

      {/* RIGHT PANEL: WHATSAPP-STYLE CHAT WINDOW */}
      <section className={styles.chatStage}>
        {/* Top Chat Header */}
        <div className={styles.chatTopBar}>
          <div className={styles.chatTitleGroup}>
            <button
              type="button"
              className={styles.miniActionBtn}
              style={{ padding: '7px 9px' }}
              onClick={() => setShowSidebar(s => !s)}
              title="Team Members & Date Filters"
            >
              <PanelLeft size={16} />
              <span className={styles.membersToggleBadge}>{members.length}</span>
            </button>
            <div className={styles.chatGroupIcon}>
              <MessageSquare size={19} />
            </div>
            <div className={styles.chatTitleTextWrap}>
              <div className={styles.chatTitleHeading}>
                Daily Maintenance Live Chat
              </div>
              <div className={styles.chatTitleSub}>
                {members.length} Team Members &bull; {filteredMessages.length} Msg(s)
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
                        {msg.timeLabel || new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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

          {/* Meta Chips Row: TT Selector, Tag Selector, Draft Attachment */}
          <div className={styles.composerMetaRow}>
            <select className={styles.composerSelect} value={selectedTT} onChange={(e) => setSelectedTT(e.target.value)} title="Tag Vehicle TT No. (Optional)">
              <option value="">🚛 Tag TT No. (Optional)</option>
              {tts.map(t => (
                <option key={t.id} value={t.ttNumber}>
                  {t.ttNumber}{t.companyName ? ` (${t.companyName})` : ''}
                </option>
              ))}
            </select>

            <select className={styles.composerSelect} value={categoryTag} onChange={(e) => setCategoryTag(e.target.value)} title="Message Status Tag">
              {CHAT_MESSAGE_TAGS.map(t => <option key={t} value={t}>🏷️ {t}</option>)}
            </select>

            <button
              type="button"
              onClick={() => {
                setPayReqFeedback('');
                if (attachmentImage && !payReqQrImage) {
                  setPayReqQrImage(attachmentImage);
                }
                setIsPayReqOpen(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 10px',
                borderRadius: '8px',
                border: '1px solid #10b981',
                background: 'rgba(16, 185, 129, 0.1)',
                color: '#047857',
                fontSize: '11.5px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
              title="Trigger WhatsApp Payment Request to Payer"
            >
              <IndianRupee size={13} />
              <span>Pay Request (WhatsApp)</span>
            </button>

            {attachmentImage && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#e0f2fe', color: '#0369a1', padding: '3px 9px', borderRadius: '8px', fontSize: '11.5px', fontWeight: '700' }}>
                📷 {attachmentName || 'Photo Ready'}
                <X size={12} style={{ cursor: 'pointer' }} onClick={() => { setAttachmentImage(''); setAttachmentName(''); }} />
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
            <button type="button" className={styles.iconCircleBtn} onClick={() => fileInputRef.current?.click()} title="Attach Photo / Receipt">
              <Paperclip size={17} />
            </button>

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
              placeholder={isRecording ? `Recording voice note... ${recordingSec}s` : 'Type message for Daily Maintenance team... (Enter to send)'}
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
              disabled={isSending || (!text.trim() && !attachmentImage && !audioDraft)}
            >
              <Send size={15} />
              <span className={styles.sendBtnText}>{isSending ? 'Sending...' : 'Send'}</span>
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

      {/* WhatsApp Payment Request Modal */}
      {isPayReqOpen && (
        <div className={styles.lightboxOverlay} onClick={() => setIsPayReqOpen(false)}>
          <form
            style={{ maxWidth: '430px', width: '94%', background: 'var(--bg-surface)', borderRadius: '18px', padding: '22px', border: '1px solid var(--border-color)', boxShadow: '0 20px 50px rgba(15,23,42,0.25)', display: 'flex', flexDirection: 'column', gap: '14px' }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!payReqAmount) return;
              setIsSendingPayReq(true);
              setPayReqFeedback('');
              const requestId = `REQ-${Date.now().toString().slice(-6)}`;
              try {
                await maintenanceChatService.sendMessage({
                  senderId: myId,
                  senderUserId: currentUser?.userId || '',
                  senderName: currentUser?.name || currentUser?.userId || 'Staff',
                  senderRole: currentUser?.role || 'Staff',
                  text: `💳 Payment Request (${requestId}) — ₹${payReqAmount}${selectedTT ? ` • TT: ${selectedTT}` : ''}${payReqNote ? ` • ${payReqNote}` : ''}`,
                  categoryTag: 'Approval Request',
                  ttNumber: selectedTT,
                  attachmentImage: payReqQrImage,
                  attachmentName: payReqQrImage ? `${requestId}-qr.jpg` : ''
                });

                const waRes = await whatsappService.sendPaymentRequest({
                  to: payReqPayerPhone,
                  requestId,
                  amount: payReqAmount,
                  ttNumber: selectedTT,
                  note: payReqNote,
                  senderName: currentUser?.name || currentUser?.userId || 'OMLV Staff',
                  qrImageBase64: payReqQrImage
                });

                if (waRes.ok) {
                  setIsPayReqOpen(false);
                  setPayReqAmount('');
                  setPayReqNote('');
                  setPayReqQrImage('');
                } else if (waRes.configured === false) {
                  setPayReqFeedback(`Logged in chat (${requestId}). Add real Meta WhatsApp credentials in Vercel Env Vars to deliver to WhatsApp.`);
                } else {
                  setPayReqFeedback(waRes.error || 'Logged in chat, but WhatsApp delivery failed.');
                }
              } finally {
                setIsSendingPayReq(false);
              }
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: '15.5px', fontWeight: '800', color: 'var(--text-primary)' }}>
                Send WhatsApp Payment Request
              </div>
              <button type="button" onClick={() => setIsPayReqOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <X size={18} />
              </button>
            </div>

            {payReqFeedback && (
              <div style={{ padding: '9px 12px', borderRadius: '10px', background: '#fef3c7', color: '#92400e', fontSize: '12px', fontWeight: '600' }}>
                {payReqFeedback}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>Amount (₹) *</label>
              <input
                type="number"
                required
                placeholder="e.g. 2500"
                className={styles.smallInput}
                value={payReqAmount}
                onChange={(e) => setPayReqAmount(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>Payer WhatsApp No. (Optional — defaults to .env)</label>
              <input
                type="text"
                placeholder="e.g. 919876543210"
                className={styles.smallInput}
                value={payReqPayerPhone}
                onChange={(e) => setPayReqPayerPhone(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>Purpose / Note</label>
              <input
                type="text"
                placeholder="e.g. Brake pad & spare parts bill"
                className={styles.smallInput}
                value={payReqNote}
                onChange={(e) => setPayReqNote(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>Attach UPI / Payment QR Image (Optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const dataUrl = await compressImageToDataUrl(file);
                  setPayReqQrImage(dataUrl);
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" className={styles.miniActionBtn} style={{ padding: '8px 14px' }} onClick={() => setIsPayReqOpen(false)}>
                Cancel
              </button>
              <button type="submit" className={styles.sendBtn} disabled={isSendingPayReq}>
                <Send size={14} />
                <span>{isSendingPayReq ? 'Sending...' : 'Send Request'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
