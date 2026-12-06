import React, { useState, useEffect, useRef, useMemo } from 'react';
import styles from './DailyMaintenanceDashboardView.module.css';
import {
  dailyMaintenanceService,
  DAILY_MAINTENANCE_CATEGORIES,
  CHECKLIST_ITEMS
} from '../../services/dailyMaintenanceService';
import { ttService } from '../../services/ttService';
import { companyService } from '../../services/companyService';
import { employeeService } from '../../services/employeeService';
import { ledgerService } from '../../services/ledgerService';
import { vendorService } from '../../services/vendorService';
import { garageService } from '../../services/garageService';
import { DailyMaintenanceChatView } from '../Maintenance/DailyMaintenanceChatView';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import { sanitizeNumericInput } from '../../utils/numberInput';
import * as XLSX from 'xlsx';
import {
  Wrench,
  Plus,
  Search,
  Truck,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertTriangle,
  QrCode,
  Upload,
  Download,
  X,
  Send,
  Image as ImageIcon,
  Mic,
  Volume2,
  Trash2,
  Check,
  Square,
  RefreshCw,
  ClipboardCheck,
  BarChart3,
  ShieldAlert,
  XCircle,
  Eye,
  Printer,
  LogOut,
  MessageSquare
} from 'lucide-react';

// Compress uploaded receipt screenshots cleanly so they persist safely in localStorage / Firestore
const fileToCompressedDataUrl = (file, maxWidth = 960, quality = 0.72) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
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

const buildInitialChecklistState = () => {
  const obj = {};
  CHECKLIST_ITEMS.forEach(item => {
    obj[item.key] = 'OK';
  });
  return obj;
};

export const DailyMaintenanceDashboardView = ({ currentUser, onSwitchUser }) => {
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_daily_maint') || 'overview');
  useEffect(() => {
    sessionStorage.setItem('omlv_tab_daily_maint', activeTab);
  }, [activeTab]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live Database State
  const [vouchers, setVouchers] = useState([]);
  const [checks, setChecks] = useState([]);
  const [serviceLogs, setServiceLogs] = useState([]);
  const [garageJobs, setGarageJobs] = useState([]);
  const [spareSales, setSpareSales] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);

  // Masters from DB
  const [tts, setTts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [subCompanies, setSubCompanies] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [garages, setGarages] = useState([]);

  // Filters
  const [voucherFilter, setVoucherFilter] = useState('All'); // 'All' | 'Pending' | 'Passed' | 'Done' | 'Rejected'
  const [voucherSearch, setVoucherSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [companyFilter, setCompanyFilter] = useState('All');
  const [ttFilter, setTtFilter] = useState('All');
  const [dateSearch, setDateSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [workshopSearch, setWorkshopSearch] = useState('');
  const [ttLedgerSearch, setTtLedgerSearch] = useState('');
  const [checkSearch, setCheckSearch] = useState('');
  const [checkStatusFilter, setCheckStatusFilter] = useState('All');

  // Gallery Multi-Upload Queue (Persisted DataURL receipts + Voice Memos)
  const fileInputRef = useRef(null);
  const [galleryQueue, setGalleryQueue] = useState([]);
  const [activeRecordingId, setActiveRecordingId] = useState(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // Single Voucher Modal
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [voucherForm, setVoucherForm] = useState({
    ttNumber: '',
    company: '',
    subCompany: '',
    category: DAILY_MAINTENANCE_CATEGORIES[0],
    staffName: '',
    vendorName: '',
    description: '',
    amount: '',
    paymentMode: 'UPI / QR',
    payingBank: '',
    utrRef: '',
    receiptImage: '',
    receiptFileName: '',
    date: new Date().toISOString().slice(0, 10),
    passImmediately: false
  });

  // Daily TT Inspection Checklist Modal
  const [isCheckModalOpen, setIsCheckModalOpen] = useState(false);
  const [checkForm, setCheckForm] = useState({
    ttNumber: '',
    company: '',
    subCompany: '',
    driverName: '',
    checkDate: new Date().toISOString().slice(0, 10),
    odometerKm: '',
    checklist: buildInitialChecklistState(),
    overallStatus: 'Fit for Dispatch',
    remarks: ''
  });

  // Pass Modal / Receipt Lightbox / TT History Modal
  const [passingVoucher, setPassingVoucher] = useState(null);
  const [passBank, setPassBank] = useState('');
  const [passUtr, setPassUtr] = useState('');
  const [viewingReceipt, setViewingReceipt] = useState(null);
  const [selectedTTForHistory, setSelectedTTForHistory] = useState(null);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [streams, ttList, compList, subList, empList, accList, vendList, garageList] = await Promise.all([
        dailyMaintenanceService.loadAllMaintenanceStreams(),
        ttService.listTTs({}, true).catch(() => []),
        companyService.listCompanies().catch(() => []),
        companyService.listSubCompanies().catch(() => []),
        employeeService.listEmployees().catch(() => []),
        ledgerService.listCompanyAccounts().catch(() => []),
        vendorService.listVendors().catch(() => []),
        garageService.listGarages(true).catch(() => [])
      ]);

      setVouchers(streams.vouchers);
      setChecks(streams.checks);
      setServiceLogs(streams.serviceLogs);
      setGarageJobs(streams.garageJobs);
      setSpareSales(streams.spareSales);
      setWorkOrders(streams.workOrders);

      setTts(ttList || []);
      setCompanies(compList || []);
      setSubCompanies(subList || []);
      setEmployees(empList || []);
      setBankAccounts(accList || []);
      setVendors(vendList || []);
      setGarages(garageList || []);
    } catch (err) {
      console.error('Failed loading Daily Maintenance Dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let timer = null;
    if (activeRecordingId) {
      timer = setInterval(() => setRecordingSeconds(s => s + 1), 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeRecordingId]);

  useEffect(() => {
    loadAllData();
  }, []);

  const formatBankLabel = (acc) => {
    if (!acc) return '';
    const name = acc.bankName || acc.name || acc.accountHolder || 'Bank';
    const num = acc.accountNumber || acc.accountNo || '';
    return num ? `${name} (A/C: ${num})` : name;
  };

  const getTTMeta = (ttNum) => {
    const matched = tts.find(t => (t.ttNumber || '').toUpperCase() === String(ttNum || '').toUpperCase());
    return {
      company: matched?.companyName || '',
      subCompany: matched?.subCompanyName || '',
      driverName: matched?.driverName || ''
    };
  };

  // --- Voucher Create Modal Helpers ---
  const handleOpenVoucherModal = (prefill = {}) => {
    const defaultTT = prefill.ttNumber || tts[0]?.ttNumber || '';
    const meta = getTTMeta(defaultTT);
    const firstBank = bankAccounts[0] ? formatBankLabel(bankAccounts[0]) : '';
    const firstStaff = employees[0]?.name || currentUser?.name || '';
    setVoucherForm({
      ttNumber: defaultTT,
      company: prefill.company || meta.company || (companies[0]?.name || ''),
      subCompany: prefill.subCompany || meta.subCompany || '',
      category: prefill.category || DAILY_MAINTENANCE_CATEGORIES[0],
      staffName: prefill.staffName || meta.driverName || firstStaff,
      vendorName: prefill.vendorName || '',
      description: prefill.description || '',
      amount: prefill.amount || '',
      paymentMode: 'UPI / QR',
      payingBank: firstBank,
      utrRef: '',
      receiptImage: '',
      receiptFileName: '',
      date: new Date().toISOString().slice(0, 10),
      passImmediately: false
    });
    setIsVoucherModalOpen(true);
  };

  const handleVoucherTTChange = (ttNumber) => {
    const meta = getTTMeta(ttNumber);
    setVoucherForm(prev => ({
      ...prev,
      ttNumber,
      company: meta.company || prev.company,
      subCompany: meta.subCompany || prev.subCompany,
      staffName: meta.driverName || prev.staffName
    }));
  };

  const handleSingleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToCompressedDataUrl(file);
    setVoucherForm(prev => ({
      ...prev,
      receiptImage: dataUrl,
      receiptFileName: file.name
    }));
  };

  const handleCreateVoucherSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        ...voucherForm,
        staffRole: currentUser?.role || 'Daily Maintenance Admin'
      };
      if (voucherForm.passImmediately && voucherForm.payingBank) {
        const nowStr = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
        payload.adminPassed = true;
        payload.passedBy = currentUser?.name || 'Daily Maintenance Admin';
        payload.passedAt = nowStr;
        payload.status = 'Passed';
      }
      await dailyMaintenanceService.createVoucher(payload);
      setIsVoucherModalOpen(false);
      await loadAllData();
      alert('Daily maintenance voucher saved successfully.');
    } catch (err) {
      alert(err.message || 'Failed to save voucher');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Gallery Multi-Screenshot Queue ---
  const handleFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const firstStaff = employees[0]?.name || currentUser?.name || 'Field Staff';
    const items = await Promise.all(
      files.map(async (file, idx) => {
        const previewUrl = await fileToCompressedDataUrl(file);
        const tt = tts[idx % Math.max(tts.length, 1)];
        const ttNum = tt?.ttNumber || '';
        return {
          id: `queue_${Date.now()}_${idx}`,
          previewUrl,
          fileName: file.name,
          ttNumber: ttNum,
          company: tt?.companyName || companies[0]?.name || '',
          subCompany: tt?.subCompanyName || '',
          category: DAILY_MAINTENANCE_CATEGORIES[0],
          staffName: tt?.driverName || firstStaff,
          amount: '',
          description: '',
          hasAudioMemo: false,
          audioDuration: '0:00',
          audioDataUrl: ''
        };
      })
    );

    setGalleryQueue(prev => [...items, ...prev]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setActiveTab('vouchers');
  };

  const handleUpdateQueueItem = (id, field, value) => {
    setGalleryQueue(prev => prev.map(item => {
      if (item.id !== id) return item;
      const next = { ...item, [field]: value };
      if (field === 'ttNumber') {
        const meta = getTTMeta(value);
        if (meta.company) next.company = meta.company;
        if (meta.subCompany) next.subCompany = meta.subCompany;
        if (meta.driverName) next.staffName = meta.driverName;
      }
      return next;
    }));
  };

  const handleToggleMic = async (queueId) => {
    if (activeRecordingId === queueId) {
      // Stop recording
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        const dur = `0:${recordingSeconds < 10 ? '0' : ''}${recordingSeconds}`;
        setGalleryQueue(prev => prev.map(it => it.id === queueId ? { ...it, hasAudioMemo: true, audioDuration: dur } : it));
      }
      setActiveRecordingId(null);
      return;
    }

    setRecordingSeconds(0);
    setActiveRecordingId(queueId);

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
            const dur = `0:${recordingSeconds < 10 ? '0' : ''}${Math.max(recordingSeconds, 1)}`;
            setGalleryQueue(prev => prev.map(it =>
              it.id === queueId
                ? { ...it, hasAudioMemo: true, audioDuration: dur, audioDataUrl: String(reader.result || '') }
                : it
            ));
          };
          reader.readAsDataURL(blob);
          stream.getTracks().forEach(t => t.stop());
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      }
    } catch {
      // Fallback gracefully to timed voice memo tag if browser denies microphone permission
      mediaRecorderRef.current = null;
    }
  };

  const handlePostQueueItem = async (queueId) => {
    const item = galleryQueue.find(q => q.id === queueId);
    if (!item) return;
    if (!item.ttNumber) {
      alert('Please select a Vehicle (TT No.) before posting.');
      return;
    }
    if (!item.amount || Number(item.amount) <= 0) {
      alert('Please enter a valid Amount (₹) before posting.');
      return;
    }
    setIsSubmitting(true);
    try {
      await dailyMaintenanceService.createVoucher({
        ttNumber: item.ttNumber,
        company: item.company,
        subCompany: item.subCompany,
        category: item.category,
        staffName: item.staffName,
        description: item.description || item.category,
        amount: Number(item.amount),
        paymentMode: 'UPI / QR',
        payingBank: bankAccounts[0] ? formatBankLabel(bankAccounts[0]) : '',
        receiptImage: item.previewUrl,
        receiptFileName: item.fileName,
        hasAudioMemo: item.hasAudioMemo,
        audioDuration: item.audioDuration,
        audioDataUrl: item.audioDataUrl
      });
      setGalleryQueue(prev => prev.filter(q => q.id !== queueId));
      await loadAllData();
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePostAllQueue = async () => {
    if (galleryQueue.length === 0) return;
    const invalid = galleryQueue.filter(q => !q.ttNumber || !q.amount || Number(q.amount) <= 0);
    if (invalid.length > 0) {
      alert('Please ensure every queued screenshot has a TT No. and valid Amount (₹).');
      return;
    }
    setIsSubmitting(true);
    try {
      const defaultBank = bankAccounts[0] ? formatBankLabel(bankAccounts[0]) : '';
      for (const item of galleryQueue) {
        await dailyMaintenanceService.createVoucher({
          ttNumber: item.ttNumber,
          company: item.company,
          subCompany: item.subCompany,
          category: item.category,
          staffName: item.staffName,
          description: item.description || item.category,
          amount: Number(item.amount),
          paymentMode: 'UPI / QR',
          payingBank: defaultBank,
          receiptImage: item.previewUrl,
          receiptFileName: item.fileName,
          hasAudioMemo: item.hasAudioMemo,
          audioDuration: item.audioDuration,
          audioDataUrl: item.audioDataUrl
        });
      }
      setGalleryQueue([]);
      await loadAllData();
      alert(`Posted ${galleryQueue.length} daily maintenance voucher(s) to queue.`);
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Voucher Workflow Actions ---
  const handleOpenPassModal = (voucher) => {
    setPassingVoucher(voucher);
    setPassBank(voucher.payingBank || (bankAccounts[0] ? formatBankLabel(bankAccounts[0]) : 'Cash / Petty Imprest'));
    setPassUtr(voucher.utrRef || '');
  };

  const handleConfirmPass = async (e) => {
    e.preventDefault();
    if (!passingVoucher) return;
    setIsSubmitting(true);
    try {
      await dailyMaintenanceService.passVoucher(passingVoucher.id, {
        payingBank: passBank,
        passedBy: currentUser?.name || 'Daily Maintenance Admin',
        utrRef: passUtr
      });
      setPassingVoucher(null);
      await loadAllData();
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkStaffDone = async (id) => {
    try {
      await dailyMaintenanceService.markStaffDone(id, currentUser?.name || 'Field Staff');
      await loadAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRejectVoucher = async (id) => {
    const reason = window.prompt('Enter rejection reason:');
    if (reason === null) return;
    try {
      await dailyMaintenanceService.rejectVoucher(id, {
        reason: reason.trim() || 'Rejected during Daily Maintenance review',
        rejectedBy: currentUser?.name || 'Daily Maintenance Admin'
      });
      await loadAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteVoucher = async (id) => {
    if (!window.confirm(`Delete daily voucher ${id}?`)) return;
    try {
      await dailyMaintenanceService.deleteVoucher(id);
      await loadAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  // --- Daily TT Inspection Checklist Handlers ---
  const handleOpenCheckModal = () => {
    const firstTT = tts[0]?.ttNumber || '';
    const meta = getTTMeta(firstTT);
    setCheckForm({
      ttNumber: firstTT,
      company: meta.company || companies[0]?.name || '',
      subCompany: meta.subCompany || '',
      driverName: meta.driverName || '',
      checkDate: new Date().toISOString().slice(0, 10),
      odometerKm: '',
      checklist: buildInitialChecklistState(),
      overallStatus: 'Fit for Dispatch',
      remarks: ''
    });
    setIsCheckModalOpen(true);
  };

  const handleCreateCheckSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await dailyMaintenanceService.createCheck({
        ...checkForm,
        inspectorName: currentUser?.name || 'Daily Maintenance Admin'
      });
      setIsCheckModalOpen(false);
      await loadAllData();
      alert('Daily TT inspection logged successfully.');
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Filtered Views & Computed Analytics ---
  const filteredVouchers = useMemo(() => {
    return vouchers.filter(v => {
      const rowDate = String(v.date || (v.createdAt || '').slice(0, 10));
      if (dateSearch && !rowDate.includes(dateSearch)) return false;
      if (fromDate || toDate) {
        if (!isDateInRange(v.date || v.createdAt, fromDate, toDate)) return false;
      }
      if (voucherFilter !== 'All' && (v.status || 'Pending') !== voucherFilter) return false;
      if (categoryFilter !== 'All' && v.category !== categoryFilter) return false;
      if (companyFilter !== 'All' && v.company !== companyFilter) return false;
      if (ttFilter !== 'All' && String(v.ttNumber || '').toUpperCase() !== ttFilter.toUpperCase()) return false;
      if (voucherSearch) {
        const q = voucherSearch.toLowerCase();
        const hit =
          (v.id || '').toLowerCase().includes(q) ||
          (v.ttNumber || '').toLowerCase().includes(q) ||
          (v.staffName || '').toLowerCase().includes(q) ||
          (v.category || '').toLowerCase().includes(q) ||
          (v.description || '').toLowerCase().includes(q) ||
          (v.vendorName || '').toLowerCase().includes(q) ||
          rowDate.includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [vouchers, dateSearch, fromDate, toDate, voucherFilter, categoryFilter, companyFilter, ttFilter, voucherSearch]);

  const handleExportDayWiseExcel = () => {
    if (!filteredVouchers || filteredVouchers.length === 0) {
      alert('No daily payment entries match the current filter.');
      return;
    }

    const sorted = [...filteredVouchers].sort((a, b) =>
      String(a.date || a.createdAt || '').localeCompare(String(b.date || b.createdAt || ''))
    );

    const rows = sorted.map((v) => {
      const bankStr = String(v.payingBank || '');
      const digitMatch = bankStr.match(/\d{4,}/);
      const last4 = digitMatch ? digitMatch[0].slice(-4) : '';
      const modeText = v.paymentMode || 'UPI / QR';
      const paymentAccountDisplay = last4 ? `${modeText} (A/C ****${last4})` : modeText;

      const workDone = [v.category, v.description].filter(Boolean).join(' - ') || 'Daily Maintenance Work';
      const isPaid = ['Passed', 'Done', 'Paid'].includes(v.status) || Boolean(v.adminPassed);

      return {
        Date: v.date || (v.createdAt || '').slice(0, 10),
        'TT Number': v.ttNumber || '-',
        'Work Done': workDone,
        'Payment Mode / A/C (Last 4 Digits)': paymentAccountDisplay,
        'Amount (₹)': Number(v.amount || 0),
        'Paid Status': isPaid ? 'Paid' : 'Not Paid'
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Day-Wise Payments');
    XLSX.writeFile(wb, `MLV_Daily_Payment_DayWise_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const filteredChecks = useMemo(() => {
    return checks.filter(c => {
      if (fromDate || toDate) {
        if (!isDateInRange(c.checkDate || c.createdAt, fromDate, toDate)) return false;
      }
      if (checkStatusFilter !== 'All' && c.overallStatus !== checkStatusFilter) return false;
      if (checkSearch) {
        const q = checkSearch.toLowerCase();
        if (
          !(c.ttNumber || '').toLowerCase().includes(q) &&
          !(c.driverName || '').toLowerCase().includes(q) &&
          !(c.remarks || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [checks, fromDate, toDate, checkStatusFilter, checkSearch]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const kpis = useMemo(() => {
    const todayVouchers = vouchers.filter(v => v.date === todayStr && v.status !== 'Rejected');
    const todaySpend = todayVouchers.reduce((s, v) => s + (Number(v.amount) || 0), 0);

    const pendingList = vouchers.filter(v => (v.status || 'Pending') === 'Pending');
    const pendingSpend = pendingList.reduce((s, v) => s + (Number(v.amount) || 0), 0);

    const passedList = vouchers.filter(v => v.status === 'Passed' || v.status === 'Done');
    const passedSpend = passedList.reduce((s, v) => s + (Number(v.amount) || 0), 0);

    const activeWorkshops = workOrders.filter(w => w.overallStatus !== 'Completed').length;
    const flaggedChecks = checks.filter(c => c.overallStatus !== 'Fit for Dispatch').length;

    const garageTotal = garageJobs.reduce((s, j) => s + (Number(j.amount || j.totalAmount) || 0), 0);
    const spareTotal = spareSales.reduce((s, sp) => s + (Number(sp.totalAmount || sp.amount) || 0), 0);
    const dailyTotal = vouchers.filter(v => v.status !== 'Rejected').reduce((s, v) => s + (Number(v.amount) || 0), 0);

    return {
      todayCount: todayVouchers.length,
      todaySpend,
      pendingCount: pendingList.length,
      pendingSpend,
      passedCount: passedList.length,
      passedSpend,
      activeWorkshops,
      flaggedChecks,
      combinedSpend: dailyTotal + garageTotal + spareTotal,
      dailyTotal,
      garageTotal,
      spareTotal
    };
  }, [vouchers, checks, workOrders, garageJobs, spareSales, todayStr]);

  const categoryBreakdown = useMemo(() => {
    const map = {};
    vouchers.filter(v => v.status !== 'Rejected').forEach(v => {
      const cat = v.category || 'General Daily Maintenance';
      if (!map[cat]) map[cat] = { category: cat, count: 0, amount: 0 };
      map[cat].count += 1;
      map[cat].amount += Number(v.amount) || 0;
    });
    const list = Object.values(map).sort((a, b) => b.amount - a.amount);
    const maxAmt = list[0]?.amount || 1;
    return list.map(item => ({ ...item, pct: Math.round((item.amount / maxAmt) * 100) }));
  }, [vouchers]);

  // TT-Wise Consolidated Maintenance Cost Ledger
  const ttMaintenanceLedger = useMemo(() => {
    const byTT = {};
    const ensureTT = (ttNum, meta = {}) => {
      const key = String(ttNum || '').trim().toUpperCase();
      if (!key) return null;
      if (!byTT[key]) {
        const master = tts.find(t => (t.ttNumber || '').toUpperCase() === key);
        byTT[key] = {
          ttNumber: key,
          company: master?.companyName || meta.company || '-',
          subCompany: master?.subCompanyName || meta.subCompany || '-',
          capacityKL: master?.capacityKL || '-',
          dailyCount: 0,
          dailyAmount: 0,
          garageCount: 0,
          garageAmount: 0,
          spareCount: 0,
          spareAmount: 0,
          lastDate: '',
          lastIssue: '',
          events: []
        };
      }
      return byTT[key];
    };

    tts.forEach(t => ensureTT(t.ttNumber, { company: t.companyName, subCompany: t.subCompanyName }));

    vouchers.filter(v => v.status !== 'Rejected').forEach(v => {
      const rec = ensureTT(v.ttNumber, { company: v.company, subCompany: v.subCompany });
      if (!rec) return;
      const amt = Number(v.amount) || 0;
      rec.dailyCount += 1;
      rec.dailyAmount += amt;
      if (!rec.lastDate || (v.date && v.date >= rec.lastDate)) {
        rec.lastDate = v.date || '';
        rec.lastIssue = v.description || v.category;
      }
      rec.events.push({
        source: 'Daily Voucher',
        id: v.id,
        date: v.date,
        title: `${v.category}: ${v.description}`,
        status: v.status || 'Pending',
        amount: amt
      });
    });

    garageJobs.forEach(j => {
      const rec = ensureTT(j.ttNumber);
      if (!rec) return;
      const amt = Number(j.amount || j.totalAmount) || 0;
      rec.garageCount += 1;
      rec.garageAmount += amt;
      rec.events.push({
        source: 'Garage Job',
        id: j.billNo || j.id,
        date: j.date || (j.createdAt || '').slice(0, 10),
        title: j.description || j.workDone || 'Workshop Repair',
        status: j.status || 'Logged',
        amount: amt
      });
    });

    spareSales.forEach(s => {
      const rec = ensureTT(s.ttNumber);
      if (!rec) return;
      const amt = Number(s.totalAmount || s.amount) || 0;
      rec.spareCount += 1;
      rec.spareAmount += amt;
      rec.events.push({
        source: 'Spare Parts',
        id: s.invoiceNo || s.id,
        date: s.date || (s.createdAt || '').slice(0, 10),
        title: s.partName || s.itemsSummary || 'Spare Part Issue',
        status: s.status || 'Billed',
        amount: amt
      });
    });

    return Object.values(byTT)
      .map(r => ({
        ...r,
        totalSpend: r.dailyAmount + r.garageAmount + r.spareAmount,
        events: r.events.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      }))
      .filter(r => {
        if (!ttLedgerSearch) return true;
        const q = ttLedgerSearch.toLowerCase();
        return (
          r.ttNumber.toLowerCase().includes(q) ||
          (r.company || '').toLowerCase().includes(q) ||
          (r.subCompany || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.totalSpend - a.totalSpend);
  }, [tts, vouchers, garageJobs, spareSales, ttLedgerSearch]);

  // Unified Workshop Feed (Garage Jobs + Spare Bills + Work Orders + Service Logs)
  const workshopFeed = useMemo(() => {
    const combined = [
      ...workOrders.map(w => ({
        id: w.id,
        type: 'Supervisor Work Order',
        ttNumber: w.ttNumber,
        party: w.currentGarageName || 'Assigned Garage',
        description: w.problemDescription,
        date: w.entryDate || (w.createdAt || '').slice(0, 10),
        amount: Number(w.garageCost || 0) + Number(w.spareCost || 0),
        status: w.overallStatus || 'Allocated'
      })),
      ...garageJobs.map(g => ({
        id: g.billNo || g.id,
        type: 'Garage Job Card',
        ttNumber: g.ttNumber,
        party: g.garageName || 'Garage Workshop',
        description: g.description || g.workDone || 'Garage Repair',
        date: g.date || (g.createdAt || '').slice(0, 10),
        amount: Number(g.amount || g.totalAmount || 0),
        status: g.status || 'Logged'
      })),
      ...spareSales.map(s => ({
        id: s.invoiceNo || s.id,
        type: 'Spare Parts Bill',
        ttNumber: s.ttNumber,
        party: s.vendorName || s.spareVendorName || 'Spare Store',
        description: s.partName || s.itemsSummary || 'Spare Requisition',
        date: s.date || (s.createdAt || '').slice(0, 10),
        amount: Number(s.totalAmount || s.amount || 0),
        status: s.status || 'Billed'
      })),
      ...serviceLogs.map(l => ({
        id: l.id,
        type: 'Maintenance Log',
        ttNumber: l.ttNumber,
        party: l.garageName || 'Workshop',
        description: l.description,
        date: l.inDate || (l.createdAt || '').slice(0, 10),
        amount: Number(l.totalWithGst || l.amount || 0),
        status: l.status || 'Active'
      }))
    ];

    return combined
      .filter(item => {
        if (!workshopSearch) return true;
        const q = workshopSearch.toLowerCase();
        return (
          (item.ttNumber || '').toLowerCase().includes(q) ||
          (item.party || '').toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.type || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [workOrders, garageJobs, spareSales, serviceLogs, workshopSearch]);

  // Exports
  const handleExportVouchers = () => {
    const rows = filteredVouchers.map(v => ({
      'Voucher ID': v.id,
      'Date': v.date,
      'Time': v.time || '',
      'TT No': v.ttNumber,
      'Company': v.company || '-',
      'Sub-Company': v.subCompany || '-',
      'Category': v.category,
      'Staff / Driver': v.staffName,
      'Vendor / Workshop': v.vendorName || '-',
      'Description': v.description,
      'Amount (₹)': Number(v.amount || 0),
      'Payment Mode': v.paymentMode || 'UPI / QR',
      'Paying Bank': v.payingBank || '-',
      'UTR / Ref': v.utrRef || '-',
      'Status': v.status || 'Pending',
      'Passed By': v.passedBy || '-',
      'Passed At': v.passedAt || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Daily Maintenance');
    XLSX.writeFile(wb, `Daily_Maintenance_Vouchers_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportTTLedger = () => {
    const rows = ttMaintenanceLedger.map(r => ({
      'TT Number': r.ttNumber,
      'Company': r.company,
      'Sub-Company': r.subCompany,
      'Capacity (KL)': r.capacityKL,
      'Daily Vouchers Count': r.dailyCount,
      'Daily Vouchers (₹)': r.dailyAmount,
      'Garage Jobs Count': r.garageCount,
      'Garage Spend (₹)': r.garageAmount,
      'Spare Bills Count': r.spareCount,
      'Spare Spend (₹)': r.spareAmount,
      'Total Maintenance Cost (₹)': r.totalSpend,
      'Last Maint Date': r.lastDate || '-',
      'Latest Issue': r.lastIssue || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TT Maintenance Ledger');
    XLSX.writeFile(wb, `TT_Maintenance_Cost_Ledger_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const renderStatusBadge = (status) => {
    if (status === 'Done') return <span className={styles.badgeClosed}><Check size={11} /> Staff Verified</span>;
    if (status === 'Passed') return <span className={styles.badgePassed}><CheckCircle2 size={11} /> Passed</span>;
    if (status === 'Rejected') return <span className={styles.badgeRejected}><XCircle size={11} /> Rejected</span>;
    return <span className={styles.badgePending}><Clock size={11} /> Pending Passing</span>;
  };

  const getCheckStatusBadge = (status) => {
    if (status === 'Hold - Send to Garage') return <span className={styles.badgeRejected}><ShieldAlert size={11} /> {status}</span>;
    if (status === 'Minor Repair Needed') return <span className={styles.badgePending}><AlertTriangle size={11} /> {status}</span>;
    return <span className={styles.badgeClosed}><CheckCircle2 size={11} /> {status}</span>;
  };

  const bankOptions = useMemo(() => bankAccounts.map(formatBankLabel).filter(Boolean), [bankAccounts]);
  const companyNames = useMemo(() => {
    const s = new Set(companies.map(c => c.name).filter(Boolean));
    vouchers.forEach(v => { if (v.company) s.add(v.company); });
    return Array.from(s);
  }, [companies, vouchers]);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn" onClick={loadAllData} title="Refresh live database">
          <RefreshCw size={14} />
          <span>Refresh</span>
        </button>
        <button type="button" className="omlv-btn omlv-btn-accent" onClick={handleOpenCheckModal}>
          <ClipboardCheck size={14} />
          <span>Daily TT Check</span>
        </button>
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={() => handleOpenVoucherModal()}>
          <Plus size={15} />
          <span>New Daily Voucher</span>
        </button>
        {onSwitchUser && (
          <button type="button" className="omlv-btn" onClick={onSwitchUser} title="Sign Out / Switch Portal User">
            <LogOut size={14} />
            <span>Switch User</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className={styles.statGrid}>
        <div className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>Today&apos;s Daily Spend</span>
            <DollarSign size={16} color="#0284c7" />
          </div>
          <span className={styles.statVal} style={{ color: '#0284c7' }}>
            ₹ {kpis.todaySpend.toLocaleString('en-IN')}
          </span>
          <span className={styles.statSub}>{kpis.todayCount} voucher(s) logged today ({todayStr})</span>
        </div>

        <div className={styles.statCard} style={{ borderColor: '#fde68a' }}>
          <div className={styles.statTop}>
            <span className={styles.statLabel} style={{ color: '#b45309' }}>Pending Admin Passing</span>
            <Clock size={16} color="#d97706" />
          </div>
          <span className={styles.statVal} style={{ color: '#d97706' }}>
            ₹ {kpis.pendingSpend.toLocaleString('en-IN')}
          </span>
          <span className={styles.statSub}>{kpis.pendingCount} voucher(s) awaiting verification</span>
        </div>

        <div className={styles.statCard} style={{ borderColor: '#bfdbfe' }}>
          <div className={styles.statTop}>
            <span className={styles.statLabel} style={{ color: '#1d4ed8' }}>Passed &amp; Disbursed</span>
            <CheckCircle2 size={16} color="#2563eb" />
          </div>
          <span className={styles.statVal} style={{ color: '#1d4ed8' }}>
            ₹ {kpis.passedSpend.toLocaleString('en-IN')}
          </span>
          <span className={styles.statSub}>{kpis.passedCount} voucher(s) approved &amp; paid</span>
        </div>

        <div className={styles.statCard} style={{ borderColor: '#fed7aa' }}>
          <div className={styles.statTop}>
            <span className={styles.statLabel} style={{ color: '#c2410c' }}>Flagged / In Workshop</span>
            <Truck size={16} color="#ea580c" />
          </div>
          <span className={styles.statVal} style={{ color: '#ea580c' }}>
            {kpis.activeWorkshops} / {kpis.flaggedChecks}
          </span>
          <span className={styles.statSub}>Active workshop TTs / Flagged daily checks</span>
        </div>

        <div className={styles.statCard} style={{ borderColor: '#bbf7d0' }}>
          <div className={styles.statTop}>
            <span className={styles.statLabel} style={{ color: '#15803d' }}>Total Fleet Maint. Cost</span>
            <BarChart3 size={16} color="#16a34a" />
          </div>
          <span className={styles.statVal} style={{ color: '#15803d' }}>
            ₹ {kpis.combinedSpend.toLocaleString('en-IN')}
          </span>
          <span className={styles.statSub}>
            Daily ₹{kpis.dailyTotal.toLocaleString('en-IN')} + Garage ₹{kpis.garageTotal.toLocaleString('en-IN')} + Spare ₹{kpis.spareTotal.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Portal Tabs */}
      <div className={styles.tabsBar}>
        <button type="button" className={`${styles.tabBtn} ${activeTab === 'overview' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('overview')}>
          <BarChart3 size={15} />
          <span>Overview &amp; Priority Queue</span>
        </button>
        <button type="button" className={`${styles.tabBtn} ${activeTab === 'vouchers' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('vouchers')}>
          <QrCode size={15} />
          <span>Daily Vouchers &amp; QR Passing ({vouchers.length})</span>
        </button>
        <button type="button" className={`${styles.tabBtn} ${activeTab === 'checklists' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('checklists')}>
          <ClipboardCheck size={15} />
          <span>Daily TT Inspection Checklist ({checks.length})</span>
        </button>
        <button type="button" className={`${styles.tabBtn} ${activeTab === 'workshop' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('workshop')}>
          <Wrench size={15} />
          <span>Garage, Spare &amp; Work Orders ({workshopFeed.length})</span>
        </button>
        <button type="button" className={`${styles.tabBtn} ${activeTab === 'tt-cost' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('tt-cost')}>
          <Truck size={15} />
          <span>TT-Wise Cost Ledger ({ttMaintenanceLedger.length})</span>
        </button>
        <button type="button" className={`${styles.tabBtn} ${activeTab === 'chat' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('chat')}>
          <MessageSquare size={15} />
          <span>Team Chat</span>
        </button>
      </div>

      {isLoading ? (
        <PageLoader message="Syncing live daily maintenance registers, vehicles, and bank masters..." />
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div className={styles.overviewGrid}>
                {/* Pending Approvals Action Queue */}
                <div className={styles.panelCard}>
                  <div className={styles.panelHeader}>
                    <div>
                      <h3>Pending Admin Passing Queue ({kpis.pendingCount})</h3>
                      <p>Verify paid QR screenshots, attach bank account, and pass daily payouts immediately</p>
                    </div>
                    <button type="button" className={styles.btnSecondary} onClick={() => { setVoucherFilter('Pending'); setActiveTab('vouchers'); }}>
                      View All Queue
                    </button>
                  </div>
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>TT No</th>
                          <th>Category &amp; Details</th>
                          <th>Staff</th>
                          <th>Amount</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vouchers.filter(v => (v.status || 'Pending') === 'Pending').slice(0, 6).length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                              No pending daily maintenance vouchers awaiting approval.
                            </td>
                          </tr>
                        ) : (
                          vouchers.filter(v => (v.status || 'Pending') === 'Pending').slice(0, 6).map(v => (
                            <tr key={v.id}>
                              <td>
                                <strong style={{ color: 'var(--primary)' }}>{v.ttNumber}</strong>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.date}</div>
                              </td>
                              <td>
                                <div style={{ fontWeight: '700', fontSize: '12px' }}>{v.category}</div>
                                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{v.description}</div>
                              </td>
                              <td style={{ fontSize: '12px' }}>{v.staffName}</td>
                              <td style={{ fontWeight: '800', color: '#059669' }}>₹ {Number(v.amount).toLocaleString('en-IN')}</td>
                              <td>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                  {v.receiptImage && (
                                    <button type="button" className={styles.btnSecondary} style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => setViewingReceipt(v)}>
                                      <Eye size={12} />
                                    </button>
                                  )}
                                  <button type="button" className={styles.btnPrimary} style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={() => handleOpenPassModal(v)}>
                                    <CheckCircle2 size={12} />
                                    <span>Pass</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Category-wise Spend Breakdown */}
                <div className={styles.panelCard}>
                  <div className={styles.panelHeader}>
                    <div>
                      <h3>Category-Wise Daily Spend</h3>
                      <p>Real-time maintenance outflow grouped by repair head</p>
                    </div>
                  </div>
                  <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {categoryBreakdown.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '13px' }}>
                        Log daily maintenance vouchers to see category-wise analytics.
                      </div>
                    ) : (
                      categoryBreakdown.slice(0, 7).map(cat => (
                        <div key={cat.category} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: '700' }}>
                            <span>{cat.category} ({cat.count})</span>
                            <span style={{ color: '#0284c7' }}>₹ {cat.amount.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ height: '7px', borderRadius: '999px', background: 'var(--bg-app)', overflow: 'hidden' }}>
                            <div style={{ width: `${cat.pct}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7, #38bdf8)', borderRadius: '999px' }} />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Flagged Inspection Alerts & Recent Workshop Events */}
              <div className={styles.panelCard}>
                <div className={styles.panelHeader}>
                  <div>
                    <h3>Flagged Daily Inspections &amp; Fleet Repair Alerts</h3>
                    <p>Vehicles marked Minor Repair Needed or Hold - Send to Garage from daily checks</p>
                  </div>
                  <button type="button" className={styles.btnSecondary} onClick={() => setActiveTab('checklists')}>
                    Open Inspection Checklist
                  </button>
                </div>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>TT No</th>
                        <th>Company</th>
                        <th>Driver / Inspector</th>
                        <th>Status</th>
                        <th>Remarks</th>
                        <th>Quick Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {checks.filter(c => c.overallStatus !== 'Fit for Dispatch').slice(0, 5).length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                            All inspected vehicles are currently Fit for Dispatch (no open inspection flags).
                          </td>
                        </tr>
                      ) : (
                        checks.filter(c => c.overallStatus !== 'Fit for Dispatch').slice(0, 5).map(c => (
                          <tr key={c.id}>
                            <td>{c.checkDate}</td>
                            <td><strong style={{ color: 'var(--primary)' }}>{c.ttNumber}</strong></td>
                            <td>{c.company || '-'}</td>
                            <td>{c.driverName || c.inspectorName || '-'}</td>
                            <td>{getCheckStatusBadge(c.overallStatus)}</td>
                            <td>{c.remarks || '-'}</td>
                            <td>
                              <button
                                type="button"
                                className={styles.btnPrimary}
                                style={{ padding: '4px 10px', fontSize: '11.5px' }}
                                onClick={() => handleOpenVoucherModal({
                                  ttNumber: c.ttNumber,
                                  company: c.company,
                                  subCompany: c.subCompany,
                                  description: `Inspection follow-up: ${c.remarks || c.overallStatus}`
                                })}
                              >
                                + Log Repair Voucher
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DAILY VOUCHERS & QR PASSING */}
          {activeTab === 'vouchers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Multi-Screenshot Upload Dropzone */}
              <div className={styles.galleryDropzone} onClick={() => fileInputRef.current && fileInputRef.current.click()}>
                <input
                  type="file"
                  ref={fileInputRef}
                  multiple
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleFilesSelected}
                />
                <div className={styles.dropzoneIcon}>
                  <Upload size={24} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '15.5px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    Upload Paid QR / UPI / Bill Screenshots (Multi-Select Supported)
                  </h3>
                  <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                    Select one or multiple screenshots from device &mdash; each image creates an individual voucher card with persisted proof &amp; voice note.
                  </p>
                </div>
              </div>

              {/* Queued Individual Screenshot Cards */}
              {galleryQueue.length > 0 && (
                <div className={styles.queueSection}>
                  <div className={styles.queueHeader}>
                    <div>
                      <h3 style={{ margin: '0 0 3px', fontSize: '15.5px', fontWeight: '800' }}>
                        Queued Screenshot Cards ({galleryQueue.length})
                      </h3>
                      <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Select TT No, Maintenance Category, Amount (₹), Description, and record optional Voice Memo before posting.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" className={styles.btnSecondary} onClick={() => setGalleryQueue([])}>
                        <Trash2 size={13} />
                        <span>Clear Queue</span>
                      </button>
                      <button type="button" className={styles.btnPrimary} style={{ background: '#059669' }} onClick={handlePostAllQueue} disabled={isSubmitting}>
                        <CheckCircle2 size={14} />
                        <span>Post All ({galleryQueue.length})</span>
                      </button>
                    </div>
                  </div>

                  <div className={styles.queueGrid}>
                    {galleryQueue.map((item, idx) => (
                      <div key={item.id} className={styles.queueCard}>
                        <div className={styles.cardTopRow}>
                          <img
                            src={item.previewUrl}
                            alt={item.fileName}
                            className={styles.cardThumb}
                            onClick={() => setViewingReceipt({ receiptImage: item.previewUrl, ttNumber: item.ttNumber || 'Preview', id: `Queue #${idx + 1}`, staffName: item.staffName, amount: item.amount || 0, description: item.description || item.fileName })}
                          />
                          <div className={styles.cardTopMeta}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <strong style={{ color: 'var(--text-primary)' }}>Screenshot #{idx + 1}</strong>
                              <button type="button" onClick={() => setGalleryQueue(prev => prev.filter(q => q.id !== item.id))} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}>
                                <X size={15} />
                              </button>
                            </div>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.fileName}</span>
                          </div>
                        </div>

                        <div className={styles.formGrid2}>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700' }}>TT No *</label>
                            <select className={styles.formInput} value={item.ttNumber} onChange={(e) => handleUpdateQueueItem(item.id, 'ttNumber', e.target.value)}>
                              <option value="">Select TT...</option>
                              {tts.map(t => <option key={t.id} value={t.ttNumber}>{t.ttNumber}</option>)}
                            </select>
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700' }}>Amount (₹) *</label>
                            <input
                              type="number"
                              min="1"
                              className={styles.formInput}
                              placeholder="e.g. 2400"
                              value={item.amount}
                              onChange={(e) => handleUpdateQueueItem(item.id, 'amount', sanitizeNumericInput(e.target.value))}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700' }}>Category</label>
                          <select className={styles.formInput} value={item.category} onChange={(e) => handleUpdateQueueItem(item.id, 'category', e.target.value)}>
                            {DAILY_MAINTENANCE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>

                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700' }}>Description *</label>
                          <input
                            type="text"
                            className={styles.formInput}
                            placeholder="Repair work / spare bought..."
                            value={item.description}
                            onChange={(e) => handleUpdateQueueItem(item.id, 'description', e.target.value)}
                          />
                        </div>

                        <div className={styles.micBox}>
                          <button
                            type="button"
                            className={`${styles.micBtn} ${activeRecordingId === item.id ? styles.micBtnRecording : ''}`}
                            onClick={() => handleToggleMic(item.id)}
                          >
                            {activeRecordingId === item.id ? <Square size={13} fill="#fff" /> : <Mic size={15} />}
                          </button>
                          <div style={{ flex: 1, fontSize: '12px' }}>
                            {activeRecordingId === item.id ? (
                              <span style={{ color: '#dc2626', fontWeight: '700' }}>Recording... 0:{recordingSeconds < 10 ? '0' : ''}{recordingSeconds}</span>
                            ) : item.hasAudioMemo ? (
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span className={styles.voiceNotePill}><Volume2 size={12} /> VC Note ({item.audioDuration})</span>
                                <button type="button" onClick={() => handleUpdateQueueItem(item.id, 'hasAudioMemo', false)} style={{ background: 'none', border: 'none', fontSize: '11px', cursor: 'pointer', color: 'var(--text-muted)' }}>Remove</button>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-secondary)' }}>Tap Mic to attach quick voice note</span>
                            )}
                          </div>
                        </div>

                        <button type="button" className={styles.btnPrimary} style={{ justifyContent: 'center' }} onClick={() => handlePostQueueItem(item.id)} disabled={isSubmitting}>
                          <Send size={13} />
                          <span>Post Individual Voucher</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Vouchers Table */}
              <div className={styles.panelCard}>
                <div className={styles.panelHeader}>
                  <div>
                    <h3>Daily Maintenance Vouchers &amp; Payout Approval Desk</h3>
                    <p>Filter, inspect uploaded receipts, listen to voice notes, assign Bank Master account, and pass daily payouts</p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className={styles.btnSecondary} onClick={handleExportVouchers}>
                      <Download size={14} />
                      <span>Export Excel</span>
                    </button>
                    <button type="button" className={styles.btnPrimary} onClick={() => handleOpenVoucherModal()}>
                      <Plus size={14} />
                      <span>+ Add Voucher</span>
                    </button>
                  </div>
                </div>

                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {['All', 'Pending', 'Passed', 'Done', 'Rejected'].map(st => (
                      <button
                        key={st}
                        type="button"
                        className={`${styles.tabBtn} ${voucherFilter === st ? styles.tabBtnActive : ''}`}
                        style={{ padding: '5px 11px', fontSize: '12px', border: '1px solid var(--border-color)' }}
                        onClick={() => setVoucherFilter(st)}
                      >
                        {st} ({st === 'All' ? vouchers.length : vouchers.filter(v => (v.status || 'Pending') === st).length})
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <select className={styles.formInput} style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }} value={ttFilter} onChange={(e) => setTtFilter(e.target.value)}>
                      <option value="All">All Vehicles (TT)</option>
                      {tts.map(t => <option key={t.id || t.ttNumber} value={t.ttNumber}>{t.ttNumber}</option>)}
                    </select>
                    <select className={styles.formInput} style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                      <option value="All">All Categories</option>
                      {DAILY_MAINTENANCE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select className={styles.formInput} style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }} value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)}>
                      <option value="All">All Companies</option>
                      {companyNames.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input
                      type="date"
                      className={styles.formInput}
                      style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }}
                      value={dateSearch}
                      onChange={(e) => setDateSearch(e.target.value)}
                      title="Filter by specific date"
                    />
                    <DateRangeFilter fromDate={fromDate} toDate={toDate} onFromChange={setFromDate} onToChange={setToDate} />
                    <div style={{ position: 'relative', width: '210px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-muted)' }} />
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ paddingLeft: '30px', fontSize: '12px' }}
                        placeholder="Search TT, date, work..."
                        value={voucherSearch}
                        onChange={(e) => setVoucherSearch(e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      style={{ background: '#059669', borderColor: '#059669', padding: '6px 12px', fontSize: '12px' }}
                      onClick={handleExportDayWiseExcel}
                      title="Download Day-wise Excel Report"
                    >
                      <Download size={14} />
                      <span>Day-wise Excel</span>
                    </button>
                  </div>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Voucher &amp; Date</th>
                        <th>TT No &amp; Company</th>
                        <th>Category &amp; Description</th>
                        <th>Staff / Vendor</th>
                        <th>Proof &amp; VC</th>
                        <th>Amount (₹)</th>
                        <th>Paying Bank &amp; UTR</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVouchers.length === 0 ? (
                        <tr>
                          <td colSpan={9} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                            No daily maintenance vouchers found. Click <strong>+ New Daily Voucher</strong> or upload QR receipts above.
                          </td>
                        </tr>
                      ) : (
                        filteredVouchers.map(v => (
                          <tr key={v.id}>
                            <td>
                              <strong>{v.id}</strong>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.date} {v.time ? `• ${v.time}` : ''}</div>
                            </td>
                            <td>
                              <strong style={{ color: 'var(--primary)' }}>{v.ttNumber}</strong>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                {v.company || '-'}{v.subCompany ? ` / ${v.subCompany}` : ''}
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: '700', fontSize: '12px' }}>{v.category}</div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '240px' }}>{v.description}</div>
                            </td>
                            <td>
                              <div style={{ fontWeight: '600', fontSize: '12.5px' }}>{v.staffName}</div>
                              {v.vendorName && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.vendorName}</div>}
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                {v.receiptImage ? (
                                  <button type="button" className={styles.btnSecondary} style={{ padding: '3px 8px', fontSize: '11px', color: '#0369a1', borderColor: '#bae6fd', background: '#f0f9ff' }} onClick={() => setViewingReceipt(v)}>
                                    <ImageIcon size={12} />
                                    <span>View Receipt</span>
                                  </button>
                                ) : (
                                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>No Receipt</span>
                                )}
                                {v.hasAudioMemo && (
                                  v.audioDataUrl ? (
                                    <audio controls src={v.audioDataUrl} style={{ height: '24px', width: '140px' }} />
                                  ) : (
                                    <span className={styles.voiceNotePill}><Volume2 size={11} /> VC {v.audioDuration || '0:06'}</span>
                                  )
                                )}
                              </div>
                            </td>
                            <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                              ₹ {Number(v.amount || 0).toLocaleString('en-IN')}
                              <div style={{ fontSize: '10.5px', fontWeight: '600', color: 'var(--text-muted)' }}>{v.paymentMode || 'UPI / QR'}</div>
                            </td>
                            <td>
                              <div style={{ fontSize: '12px', fontWeight: '600' }}>{v.payingBank || 'Not assigned'}</div>
                              {v.utrRef && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>UTR: {v.utrRef}</div>}
                            </td>
                            <td>
                              {renderStatusBadge(v.status || 'Pending')}
                              {v.passedAt && <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>{v.passedAt}</div>}
                              {v.rejectionReason && <div style={{ fontSize: '10.5px', color: '#dc2626', marginTop: '2px' }}>{v.rejectionReason}</div>}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                {(v.status || 'Pending') === 'Pending' && (
                                  <>
                                    <button type="button" className={styles.btnPrimary} style={{ padding: '5px 9px', fontSize: '11px' }} onClick={() => handleOpenPassModal(v)}>
                                      <CheckCircle2 size={12} />
                                      <span>Pass</span>
                                    </button>
                                    <button type="button" className={styles.btnSecondary} style={{ padding: '5px 8px', fontSize: '11px', color: '#dc2626' }} onClick={() => handleRejectVoucher(v.id)} title="Reject Voucher">
                                      <XCircle size={12} />
                                    </button>
                                  </>
                                )}
                                {v.status === 'Passed' && (
                                  <button type="button" className={styles.btnSecondary} style={{ padding: '5px 9px', fontSize: '11px', color: '#15803d', borderColor: '#bbf7d0', background: '#f0fdf4' }} onClick={() => handleMarkStaffDone(v.id)}>
                                    <Check size={12} />
                                    <span>Verify Done</span>
                                  </button>
                                )}
                                <button type="button" className={styles.btnSecondary} style={{ padding: '5px 8px', fontSize: '11px', color: '#dc2626' }} onClick={() => handleDeleteVoucher(v.id)} title="Delete Voucher">
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DAILY TT INSPECTION CHECKLIST */}
          {activeTab === 'checklists' && (
            <div className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <h3>Daily TT Pre-Trip &amp; Bay Inspection Register</h3>
                  <p>Check Brakes, Tyres, Engine Oil, AdBlue, Tanker Valves, Lights &amp; Safety Gear before highway dispatch</p>
                </div>
                <button type="button" className={styles.btnPrimary} onClick={handleOpenCheckModal}>
                  <Plus size={14} />
                  <span>+ Log Daily TT Check</span>
                </button>
              </div>

              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {['All', 'Fit for Dispatch', 'Minor Repair Needed', 'Hold - Send to Garage'].map(st => (
                    <button
                      key={st}
                      type="button"
                      className={`${styles.tabBtn} ${checkStatusFilter === st ? styles.tabBtnActive : ''}`}
                      style={{ padding: '5px 11px', fontSize: '12px', border: '1px solid var(--border-color)' }}
                      onClick={() => setCheckStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div style={{ position: 'relative', width: '240px' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-muted)' }} />
                  <input type="text" className={styles.formInput} style={{ paddingLeft: '30px', fontSize: '12px' }} placeholder="Search TT, driver, remarks..." value={checkSearch} onChange={(e) => setCheckSearch(e.target.value)} />
                </div>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date &amp; ID</th>
                      <th>TT No</th>
                      <th>Driver / Inspector</th>
                      <th>Odometer</th>
                      <th>System Checks</th>
                      <th>Overall Status</th>
                      <th>Remarks</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredChecks.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                          No daily inspection checks logged yet. Click <strong>+ Log Daily TT Check</strong> to inspect a vehicle.
                        </td>
                      </tr>
                    ) : (
                      filteredChecks.map(c => {
                        const issues = CHECKLIST_ITEMS.filter(ci => c.checklist?.[ci.key] && c.checklist[ci.key] !== 'OK');
                        return (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.checkDate}</strong>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{c.id}</div>
                            </td>
                            <td>
                              <strong style={{ color: 'var(--primary)' }}>{c.ttNumber}</strong>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{c.company || '-'}</div>
                            </td>
                            <td>
                              <div>{c.driverName || '-'}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>By: {c.inspectorName}</div>
                            </td>
                            <td>{c.odometerKm ? `${Number(c.odometerKm).toLocaleString('en-IN')} km` : '-'}</td>
                            <td>
                              {issues.length === 0 ? (
                                <span style={{ fontSize: '12px', color: '#15803d', fontWeight: '700' }}>All 7 Points OK</span>
                              ) : (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                  {issues.map(iss => (
                                    <span key={iss.key} style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', background: '#fef3c7', color: '#92400e', fontWeight: '700' }}>
                                      {iss.label}: {c.checklist[iss.key]}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td>{getCheckStatusBadge(c.overallStatus)}</td>
                            <td style={{ maxWidth: '220px', fontSize: '12px' }}>{c.remarks || '-'}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                {c.overallStatus !== 'Fit for Dispatch' && (
                                  <button
                                    type="button"
                                    className={styles.btnSecondary}
                                    style={{ padding: '4px 8px', fontSize: '11px', color: '#0284c7' }}
                                    onClick={() => handleOpenVoucherModal({
                                      ttNumber: c.ttNumber,
                                      company: c.company,
                                      subCompany: c.subCompany,
                                      description: c.remarks || `Daily check repair (${c.overallStatus})`
                                    })}
                                  >
                                    + Voucher
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={styles.btnSecondary}
                                  style={{ padding: '4px 8px', fontSize: '11px', color: '#dc2626' }}
                                  onClick={async () => {
                                    if (!window.confirm('Delete this inspection record?')) return;
                                    await dailyMaintenanceService.deleteCheck(c.id);
                                    await loadAllData();
                                  }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: WORKSHOP, GARAGE & SPARE FEED */}
          {activeTab === 'workshop' && (
            <div className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <h3>Live Garage Jobs, Spare Bills &amp; Work Allocations</h3>
                  <p>Unified live feed synced from Garage Portals, Spare Stores, and Fleet Supervisor Work Orders</p>
                </div>
                <div style={{ position: 'relative', width: '260px' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className={styles.formInput}
                    style={{ paddingLeft: '30px', fontSize: '12px' }}
                    placeholder="Search TT, garage, spare, issue..."
                    value={workshopSearch}
                    onChange={(e) => setWorkshopSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Source &amp; Ref</th>
                      <th>Date</th>
                      <th>TT No</th>
                      <th>Garage / Spare Vendor</th>
                      <th>Work / Part Description</th>
                      <th>Amount (₹)</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workshopFeed.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                          No workshop jobs, spare bills, or work orders found.
                        </td>
                      </tr>
                    ) : (
                      workshopFeed.map((item, idx) => (
                        <tr key={`${item.type}-${item.id}-${idx}`}>
                          <td>
                            <span style={{ fontSize: '11px', fontWeight: '800', color: '#0369a1' }}>{item.type}</span>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{item.id}</div>
                          </td>
                          <td>{item.date || '-'}</td>
                          <td><strong style={{ color: 'var(--primary)' }}>{item.ttNumber || '-'}</strong></td>
                          <td>{item.party}</td>
                          <td style={{ maxWidth: '280px' }}>{item.description || '-'}</td>
                          <td style={{ fontWeight: '800', color: '#059669' }}>₹ {Number(item.amount || 0).toLocaleString('en-IN')}</td>
                          <td>
                            <span className={item.status === 'Completed' || item.status === 'Passed' ? styles.badgeClosed : styles.badgePending}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: TT-WISE MAINTENANCE COST LEDGER */}
          {activeTab === 'tt-cost' && (
            <div className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <h3>Vehicle-Wise (TT) Maintenance Cost Ledger</h3>
                  <p>Combined maintenance outflow per Tanker Truck across Daily Vouchers, Garage Bills &amp; Spare Parts</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '230px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      className={styles.formInput}
                      style={{ paddingLeft: '30px', fontSize: '12px' }}
                      placeholder="Filter TT No or Company..."
                      value={ttLedgerSearch}
                      onChange={(e) => setTtLedgerSearch(e.target.value)}
                    />
                  </div>
                  <button type="button" className={styles.btnSecondary} onClick={handleExportTTLedger}>
                    <Download size={14} />
                    <span>Export TT Ledger</span>
                  </button>
                </div>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>TT Number</th>
                      <th>Company / Sub-Company</th>
                      <th>Daily Vouchers (₹)</th>
                      <th>Garage Jobs (₹)</th>
                      <th>Spare Bills (₹)</th>
                      <th>Total Maint. Cost (₹)</th>
                      <th>Last Activity</th>
                      <th>History</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ttMaintenanceLedger.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                          No vehicles available in TT Master yet.
                        </td>
                      </tr>
                    ) : (
                      ttMaintenanceLedger.map(r => (
                        <tr key={r.ttNumber}>
                          <td>
                            <strong style={{ color: 'var(--primary)' }}>{r.ttNumber}</strong>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.capacityKL} KL</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '12.5px', fontWeight: '600' }}>{r.company}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.subCompany}</div>
                          </td>
                          <td>
                            ₹ {r.dailyAmount.toLocaleString('en-IN')}
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '4px' }}>({r.dailyCount})</span>
                          </td>
                          <td>
                            ₹ {r.garageAmount.toLocaleString('en-IN')}
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '4px' }}>({r.garageCount})</span>
                          </td>
                          <td>
                            ₹ {r.spareAmount.toLocaleString('en-IN')}
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '4px' }}>({r.spareCount})</span>
                          </td>
                          <td style={{ fontWeight: '900', color: '#dc2626', fontSize: '13.5px' }}>
                            ₹ {r.totalSpend.toLocaleString('en-IN')}
                          </td>
                          <td>
                            <div style={{ fontSize: '12px' }}>{r.lastDate || '-'}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {r.lastIssue || 'No recent repair'}
                            </div>
                          </td>
                          <td>
                            <button type="button" className={styles.btnSecondary} style={{ padding: '4px 10px', fontSize: '11.5px' }} onClick={() => setSelectedTTForHistory(r)}>
                              <Eye size={12} />
                              <span>Timeline ({r.events.length})</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: TEAM CHAT */}
          {activeTab === 'chat' && (
            <DailyMaintenanceChatView currentUser={currentUser} embedded />
          )}
        </>
      )}

      {/* MODAL 1: CREATE DAILY VOUCHER */}
      {isVoucherModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsVoucherModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>+ New Daily Maintenance Voucher</h2>
              <button type="button" onClick={() => setIsVoucherModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateVoucherSubmit} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <select className={styles.formInput} value={voucherForm.ttNumber} onChange={(e) => handleVoucherTTChange(e.target.value)} required>
                      <option value="">Select TT Number...</option>
                      {tts.map(t => (
                        <option key={t.id} value={t.ttNumber}>
                          {t.ttNumber}{t.companyName ? ` (${t.companyName})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Voucher Date *</label>
                    <input type="date" className={styles.formInput} value={voucherForm.date} onChange={(e) => setVoucherForm({ ...voucherForm, date: e.target.value })} required />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Company</label>
                    <select className={styles.formInput} value={voucherForm.company} onChange={(e) => setVoucherForm({ ...voucherForm, company: e.target.value })}>
                      <option value="">Select Company...</option>
                      {companyNames.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Sub-Company</label>
                    <select className={styles.formInput} value={voucherForm.subCompany} onChange={(e) => setVoucherForm({ ...voucherForm, subCompany: e.target.value })}>
                      <option value="">Select Sub-Company...</option>
                      {subCompanies
                        .filter(s => !voucherForm.company || (s.companyName || '').toLowerCase() === voucherForm.company.toLowerCase())
                        .map(s => <option key={s.id || s.name} value={s.name}>{s.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Maintenance Category *</label>
                    <select className={styles.formInput} value={voucherForm.category} onChange={(e) => setVoucherForm({ ...voucherForm, category: e.target.value })} required>
                      {DAILY_MAINTENANCE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Staff / Driver Name *</label>
                    <input
                      type="text"
                      list="dailyMaintStaffList"
                      className={styles.formInput}
                      placeholder="Select or type staff name"
                      value={voucherForm.staffName}
                      onChange={(e) => setVoucherForm({ ...voucherForm, staffName: e.target.value })}
                      required
                    />
                    <datalist id="dailyMaintStaffList">
                      {employees.map(emp => <option key={emp.id} value={emp.name} />)}
                    </datalist>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#059669' }}
                      placeholder="e.g. 2400"
                      value={voucherForm.amount}
                      onChange={(e) => setVoucherForm({ ...voucherForm, amount: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Vendor / Garage (Optional)</label>
                    <input
                      type="text"
                      list="dailyMaintVendorList"
                      className={styles.formInput}
                      placeholder="Mechanic / workshop / shop name"
                      value={voucherForm.vendorName}
                      onChange={(e) => setVoucherForm({ ...voucherForm, vendorName: e.target.value })}
                    />
                    <datalist id="dailyMaintVendorList">
                      {garages.map(g => <option key={g.id} value={g.name} />)}
                      {vendors.map(v => <option key={v.id} value={v.name} />)}
                    </datalist>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Repair / Expense Description *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Exact repair work, parts purchased, or highway breakdown details"
                    value={voucherForm.description}
                    onChange={(e) => setVoucherForm({ ...voucherForm, description: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Payment Mode</label>
                    <select className={styles.formInput} value={voucherForm.paymentMode} onChange={(e) => setVoucherForm({ ...voucherForm, paymentMode: e.target.value })}>
                      <option value="UPI / QR">UPI / QR Scan</option>
                      <option value="Bank NEFT / IMPS">Bank NEFT / IMPS</option>
                      <option value="Cash">Cash / Petty Imprest</option>
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Paying Bank (Bank Master)</label>
                    <select className={styles.formInput} value={voucherForm.payingBank} onChange={(e) => setVoucherForm({ ...voucherForm, payingBank: e.target.value })}>
                      <option value="">Select Bank Account...</option>
                      {bankOptions.map(b => <option key={b} value={b}>{b}</option>)}
                      <option value="Cash / Petty Imprest">Cash / Petty Imprest</option>
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Attach QR / Bill Photo</label>
                    <input type="file" accept="image/*" className={styles.formInput} onChange={handleSingleReceiptUpload} />
                  </div>
                  <div className={styles.formGroup}>
                    <label>UTR / Reference No (Optional)</label>
                    <input type="text" className={styles.formInput} placeholder="UTR / Ref" value={voucherForm.utrRef} onChange={(e) => setVoucherForm({ ...voucherForm, utrRef: e.target.value })} />
                  </div>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', color: '#0369a1' }}>
                  <input
                    type="checkbox"
                    checked={voucherForm.passImmediately}
                    onChange={(e) => setVoucherForm({ ...voucherForm, passImmediately: e.target.checked })}
                  />
                  <span>Approve &amp; Mark Passed Immediately</span>
                </label>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsVoucherModalOpen(false)}>Cancel</button>
                <button type="submit" className={styles.btnPrimary} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Save Daily Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: DAILY TT INSPECTION CHECKLIST */}
      {isCheckModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsCheckModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>+ Daily Vehicle Inspection Checklist</h2>
              <button type="button" onClick={() => setIsCheckModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateCheckSubmit} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <select
                      className={styles.formInput}
                      value={checkForm.ttNumber}
                      onChange={(e) => {
                        const meta = getTTMeta(e.target.value);
                        setCheckForm(prev => ({
                          ...prev,
                          ttNumber: e.target.value,
                          company: meta.company || prev.company,
                          subCompany: meta.subCompany || prev.subCompany,
                          driverName: meta.driverName || prev.driverName
                        }));
                      }}
                      required
                    >
                      <option value="">Select TT Number...</option>
                      {tts.map(t => <option key={t.id} value={t.ttNumber}>{t.ttNumber}</option>)}
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Inspection Date *</label>
                    <input type="date" className={styles.formInput} value={checkForm.checkDate} onChange={(e) => setCheckForm({ ...checkForm, checkDate: e.target.value })} required />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Driver Name</label>
                    <input type="text" className={styles.formInput} value={checkForm.driverName} onChange={(e) => setCheckForm({ ...checkForm, driverName: e.target.value })} />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Odometer Reading (KM)</label>
                    <input type="number" className={styles.formInput} placeholder="e.g. 142500" value={checkForm.odometerKm} onChange={(e) => setCheckForm({ ...checkForm, odometerKm: sanitizeNumericInput(e.target.value) })} />
                  </div>
                </div>

                <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px', marginBottom: '12px', background: 'var(--bg-app)' }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', marginBottom: '8px', color: 'var(--text-primary)' }}>
                    7-Point Daily Tanker Check
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {CHECKLIST_ITEMS.map(ci => (
                      <div key={ci.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12.5px' }}>
                        <span style={{ fontWeight: '600' }}>{ci.label}</span>
                        <select
                          className={styles.formInput}
                          style={{ width: '160px', padding: '4px 8px', fontSize: '12px' }}
                          value={checkForm.checklist[ci.key] || 'OK'}
                          onChange={(e) => setCheckForm(prev => ({
                            ...prev,
                            checklist: { ...prev.checklist, [ci.key]: e.target.value }
                          }))}
                        >
                          <option value="OK">OK</option>
                          <option value="Top-up / Minor Fix">Top-up / Minor Fix</option>
                          <option value="Faulty / Replace">Faulty / Replace</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Overall Dispatch Verdict *</label>
                    <select className={styles.formInput} value={checkForm.overallStatus} onChange={(e) => setCheckForm({ ...checkForm, overallStatus: e.target.value })}>
                      <option value="Fit for Dispatch">Fit for Dispatch</option>
                      <option value="Minor Repair Needed">Minor Repair Needed</option>
                      <option value="Hold - Send to Garage">Hold - Send to Garage</option>
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Inspection Remarks</label>
                    <input type="text" className={styles.formInput} placeholder="Any notes or parts needed..." value={checkForm.remarks} onChange={(e) => setCheckForm({ ...checkForm, remarks: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsCheckModalOpen(false)}>Cancel</button>
                <button type="submit" className={styles.btnPrimary} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Save Daily Inspection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PASS PAYOUT MODAL */}
      {passingVoucher && (
        <div className={styles.modalOverlay} onClick={() => setPassingVoucher(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Approve &amp; Pass Daily Payout</h2>
              <button type="button" onClick={() => setPassingVoucher(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmPass}>
              <div className={styles.modalBody}>
                <div style={{ padding: '12px', borderRadius: '10px', background: '#f0f9ff', border: '1px solid #bae6fd', marginBottom: '14px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: '#0369a1' }}>
                    {passingVoucher.id} &bull; {passingVoucher.ttNumber}
                  </div>
                  <div style={{ fontSize: '12px', color: '#0c4a6e', marginTop: '2px' }}>
                    {passingVoucher.category}: {passingVoucher.description}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '900', color: '#059669', marginTop: '6px' }}>
                    ₹ {Number(passingVoucher.amount || 0).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Paying Bank Account (Bank Master) *</label>
                  <select className={styles.formInput} value={passBank} onChange={(e) => setPassBank(e.target.value)} required>
                    <option value="">Select Paying Bank...</option>
                    {bankOptions.map(b => <option key={b} value={b}>{b}</option>)}
                    <option value="Cash / Petty Imprest">Cash / Petty Imprest</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>UTR / Transaction Ref (Optional)</label>
                  <input type="text" className={styles.formInput} placeholder="Enter UPI/NEFT reference" value={passUtr} onChange={(e) => setPassUtr(e.target.value)} />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setPassingVoucher(null)}>Cancel</button>
                <button type="submit" className={styles.btnPrimary} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Passing...</span></> : 'Confirm Pass Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: RECEIPT LIGHTBOX */}
      {viewingReceipt && (
        <div className={styles.modalOverlay} onClick={() => setViewingReceipt(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3>Daily Maintenance Receipt &mdash; {viewingReceipt.ttNumber}</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {viewingReceipt.id} &bull; Staff: {viewingReceipt.staffName} &bull; ₹ {Number(viewingReceipt.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <button type="button" onClick={() => setViewingReceipt(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <img src={viewingReceipt.receiptImage} alt="Payment Receipt" className={styles.lightboxImg} />
            <div style={{ padding: '14px 20px', background: 'var(--bg-app)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{viewingReceipt.description}</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <a href={viewingReceipt.receiptImage} download={`${viewingReceipt.id || 'receipt'}.jpg`} className={styles.btnSecondary}>
                  <Download size={13} />
                  <span>Download</span>
                </a>
                <button type="button" className={styles.btnSecondary} onClick={() => window.print()}>
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button type="button" className={styles.btnPrimary} onClick={() => setViewingReceipt(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: TT MAINTENANCE HISTORY TIMELINE */}
      {selectedTTForHistory && (
        <div className={styles.modalOverlay} onClick={() => setSelectedTTForHistory(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '760px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h2>Maintenance Timeline &mdash; {selectedTTForHistory.ttNumber}</h2>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {selectedTTForHistory.company} {selectedTTForHistory.subCompany ? `/ ${selectedTTForHistory.subCompany}` : ''} &bull; Combined Spend: ₹ {selectedTTForHistory.totalSpend.toLocaleString('en-IN')}
                </span>
              </div>
              <button type="button" onClick={() => setSelectedTTForHistory(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Ref ID</th>
                    <th>Work / Description</th>
                    <th>Status</th>
                    <th>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedTTForHistory.events.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                        No maintenance events recorded for {selectedTTForHistory.ttNumber} yet.
                      </td>
                    </tr>
                  ) : (
                    selectedTTForHistory.events.map((ev, i) => (
                      <tr key={`${ev.id}-${i}`}>
                        <td>{ev.date || '-'}</td>
                        <td><span style={{ fontSize: '11px', fontWeight: '800', color: '#0369a1' }}>{ev.source}</span></td>
                        <td style={{ fontSize: '11.5px' }}>{ev.id}</td>
                        <td>{ev.title}</td>
                        <td>{ev.status}</td>
                        <td style={{ fontWeight: '800', color: '#059669' }}>₹ {Number(ev.amount || 0).toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.btnPrimary} onClick={() => setSelectedTTForHistory(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
