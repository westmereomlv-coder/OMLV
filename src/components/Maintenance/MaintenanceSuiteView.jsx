import React, { useState, useEffect, useRef } from 'react';
import styles from './MaintenanceSuiteView.module.css';
import { loadingService } from '../../services/loadingService';
import { garageService } from '../../services/garageService';
import { ttService } from '../../services/ttService';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import * as XLSX from 'xlsx';
import {
  Wrench,
  Plus,
  Search,
  Truck,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertCircle,
  QrCode,
  Building,
  Upload,
  Printer,
  Download,
  X,
  ArrowRight,
  ShieldCheck,
  Send,
  Image as ImageIcon,
  Mic,
  MicOff,
  Volume2,
  Trash2,
  Eye,
  Check,
  RotateCcw,
  Sparkles,
  FileText,
  Play,
  Square,
  UserCheck
} from 'lucide-react';

export const MaintenanceSuiteView = ({ currentUser, initialTab = 'workflow' }) => {
  const [activeTab, setActiveTab] = useState(initialTab === 'ongoing' ? 'ongoing' : 'workflow');

  useEffect(() => {
    if (initialTab === 'ongoing' || initialTab === 'workflow') {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [logs, setLogs] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [garages, setGarages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [maintenanceFromDate, setMaintenanceFromDate] = useState('');
  const [maintenanceToDate, setMaintenanceToDate] = useState('');
  const [dailyFromDate, setDailyFromDate] = useState('');
  const [dailyToDate, setDailyToDate] = useState('');

  // Maintenance Log Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    ttNumber: '',
    company: 'BPCL',
    fieldManager: currentUser?.name || 'Sunil Kumar Behera (Fleet Manager)',
    managerContact: '9437108922',
    garageId: 'usr_tarini_garage',
    garageName: 'Maa Tarini Auto Garage & Workshop',
    description: '',
    inDate: new Date().toISOString().slice(0, 10),
    actionType: 'Normal Service', // 'by spare', 'out', 'shift TT'
    amount: '',
    gstApplicable: true,
    gstSlab: 18,
    photoProofName: 'maintenance_direct_photo.jpg'
  });

  // ==========================================
  // PAGE 18: DAILY MAINTENANCE & FIELD STAFF STATE
  // ==========================================
  const [selectedStaffName, setSelectedStaffName] = useState('Rajesh Kumar (Field Staff)');
  const [selectedCompany, setSelectedCompany] = useState('OMM MAA LOGIVENTURES PVT LTD');
  const [selectedSubCompany, setSelectedSubCompany] = useState('OMLV - BPCL-PARADEEP');

  // Multi-Screenshot Gallery Queue (Multiple Select -> Individual Posts)
  const [galleryUploadQueue, setGalleryUploadQueue] = useState([]);
  const [activeRecordingId, setActiveRecordingId] = useState(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const fileInputRef = useRef(null);

  // Daily Approvals Filter & Lightbox
  const [dailyFilter, setDailyFilter] = useState('All'); // 'All' | 'Pending' | 'Passed' | 'Done'
  const [dailySearch, setDailySearch] = useState('');
  const [viewingReceipt, setViewingReceipt] = useState(null);

  // Daily Maintenance Entries List (Matching Page 18 specs)
  const [dailyEntries, setDailyEntries] = useState([]);

  const [isDailyModalOpen, setIsDailyModalOpen] = useState(false);
  const [dailyFormData, setDailyFormData] = useState({
    ttNumber: '',
    company: 'OMM MAA LOGIVENTURES PVT LTD',
    subCompany: 'OMLV - BPCL-PARADEEP',
    description: '',
    amount: '',
    receiptImage: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&q=80',
    payingBank: 'SBI Current A/c 3012',
    hasAudioMemo: false,
    audioDuration: '0:06'
  });

  // Recording Timer effect
  useEffect(() => {
    let interval = null;
    if (activeRecordingId) {
      interval = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeRecordingId]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fetchedLogs, fetchedTTs, fetchedGarages] = await Promise.all([
        loadingService.listMaintenanceLogs({}),
        ttService.listTTs({}, true),
        garageService.listGarages()
      ]);
      setLogs(fetchedLogs || []);
      setActiveTTs(fetchedTTs || []);
      setGarages(fetchedGarages || []);
      if (fetchedTTs?.length > 0) {
        setFormData(prev => ({ ...prev, ttNumber: fetchedTTs[0].ttNumber }));
        setDailyFormData(prev => ({ ...prev, ttNumber: fetchedTTs[0].ttNumber }));
      }
    } catch (e) {
      console.error('Error loading maintenance data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    const firstTT = activeTTs[0];
    const firstGarage = garages[0];
    setFormData({
      ttNumber: firstTT?.ttNumber || '',
      company: firstTT?.companyName || 'BPCL',
      fieldManager: currentUser?.name || '',
      managerContact: '',
      garageId: firstGarage?.id || '',
      garageName: firstGarage?.name || '',
      description: '',
      inDate: new Date().toISOString().slice(0, 10),
      actionType: 'Normal Service',
      amount: '',
      gstApplicable: true,
      gstSlab: 18,
      photoProofName: 'maintenance_direct_photo.jpg'
    });
    setIsModalOpen(true);
  };

  const handleActionChange = (action) => {
    if (action === 'out') {
      if (!window.confirm('Are you sure you want to mark this TT as OUT from garage?')) {
        return;
      }
    } else if (action === 'shift TT') {
      alert('Shift TT selected! A notification dispatch message will be sent to the destination garage for remaining overhaul work.');
    }
    setFormData(prev => ({ ...prev, actionType: action }));
  };

  const handleSubmitMaintenance = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await loadingService.createMaintenanceLog(formData);
      alert(`Vehicle Maintenance request logged and redirected to ${formData.garageName}!`);
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitDaily = (e) => {
    e.preventDefault();
    const newEntry = {
      id: `DM-${Math.floor(1000 + Math.random() * 9000)}`,
      ttNumber: dailyFormData.ttNumber,
      company: dailyFormData.company,
      subCompany: dailyFormData.subCompany,
      staffName: selectedStaffName,
      staffRole: 'Field Staff',
      description: dailyFormData.description,
      amount: Number(dailyFormData.amount),
      receiptImage: dailyFormData.receiptImage,
      payingBank: dailyFormData.payingBank,
      hasAudioMemo: dailyFormData.hasAudioMemo,
      audioDuration: dailyFormData.audioDuration,
      superAdminPassed: false,
      passedAt: null,
      staffApprovedDone: false,
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setDailyEntries(prev => [newEntry, ...prev]);
    alert('Daily Maintenance payment voucher submitted! Redirected to Super Admin daily payment approval queue.');
    setIsDailyModalOpen(false);
  };

  // ==========================================
  // PAGE 18: GALLERY MULTI-UPLOAD HANDLERS
  // ==========================================
  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newQueueItems = files.map((file, idx) => {
      const defaultTT = activeTTs[idx % (activeTTs.length || 1)]?.ttNumber || '';
      return {
        id: `queue_${Date.now()}_${idx}`,
        previewUrl: URL.createObjectURL(file),
        fileName: file.name,
        ttNumber: defaultTT,
        company: selectedCompany,
        subCompany: selectedSubCompany,
        staffName: selectedStaffName,
        amount: '',
        description: '',
        hasAudioMemo: false,
        audioDuration: '0:00',
        isPlayingAudio: false
      };
    });

    setGalleryUploadQueue(prev => [...newQueueItems, ...prev]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLoadDemoGallery = () => {
    const demoItems = [
      {
        id: `demo_${Date.now()}_1`,
        previewUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&q=80',
        fileName: 'Screenshot_UPI_2400_HosePipe.jpg',
        ttNumber: activeTTs[0]?.ttNumber || '',
        company: selectedCompany,
        subCompany: selectedSubCompany,
        staffName: selectedStaffName,
        amount: 2400,
        description: 'Emergency hydraulic brake pipe welding & clamp renewal at Cuttack highway',
        hasAudioMemo: true,
        audioDuration: '0:08',
        isPlayingAudio: false
      },
      {
        id: `demo_${Date.now()}_2`,
        previewUrl: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=600&q=80',
        fileName: 'PhonePe_Paid_1800_Greasing.jpg',
        ttNumber: activeTTs[1]?.ttNumber || 'OD-05-BX-9024',
        company: selectedCompany,
        subCompany: 'OMLV - KCCL-SUKINDA',
        staffName: selectedStaffName,
        amount: 1800,
        description: 'Wheel hub greasing, axle seal kit replacement & washer renewal near Panikoili bypass',
        hasAudioMemo: false,
        audioDuration: '0:00',
        isPlayingAudio: false
      },
      {
        id: `demo_${Date.now()}_3`,
        previewUrl: 'https://images.unsplash.com/photo-1607344645866-009c320b5ab8?w=600&q=80',
        fileName: 'GPay_Paid_3250_AdBlue.jpg',
        ttNumber: activeTTs[2]?.ttNumber || 'OD-05-CC-1190',
        company: selectedCompany,
        subCompany: 'OMLV - RELIANCE-JAMNAGAR',
        staffName: selectedStaffName,
        amount: 3250,
        description: 'Emergency 50L AdBlue drum + air pressure check valve fitting at highway dhaba point',
        hasAudioMemo: true,
        audioDuration: '0:14',
        isPlayingAudio: false
      }
    ];
    setGalleryUploadQueue(prev => [...demoItems, ...prev]);
  };

  const handleUpdateQueueItem = (id, field, value) => {
    setGalleryUploadQueue(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleRemoveQueueItem = (id) => {
    setGalleryUploadQueue(prev => prev.filter(item => item.id !== id));
  };

  // Mic voice note recording simulation
  const handleToggleMic = (queueId) => {
    if (activeRecordingId === queueId) {
      // Stop recording
      const durationFormatted = `0:${recordingSeconds < 10 ? '0' : ''}${recordingSeconds}`;
      setGalleryUploadQueue(prev => prev.map(item => {
        if (item.id === queueId) {
          return {
            ...item,
            hasAudioMemo: true,
            audioDuration: durationFormatted || '0:07',
            isPlayingAudio: false
          };
        }
        return item;
      }));
      setActiveRecordingId(null);
    } else {
      // Start recording
      setRecordingSeconds(0);
      setActiveRecordingId(queueId);
    }
  };

  // Post individual card
  const handlePostIndividual = (queueId) => {
    const item = galleryUploadQueue.find(q => q.id === queueId);
    if (!item) return;
    if (!item.amount || Number(item.amount) <= 0) {
      alert('Please enter a valid payment amount (₹) before posting.');
      return;
    }
    const newEntry = {
      id: `DM-${Math.floor(1000 + Math.random() * 9000)}`,
      ttNumber: item.ttNumber,
      company: item.company,
      subCompany: item.subCompany,
      staffName: item.staffName,
      staffRole: 'Field Staff',
      description: item.description || 'Highway emergency repair & spare purchase',
      amount: Number(item.amount),
      receiptImage: item.previewUrl,
      hasAudioMemo: item.hasAudioMemo,
      audioDuration: item.audioDuration,
      payingBank: 'SBI Current A/c 3012',
      superAdminPassed: false,
      passedAt: null,
      staffApprovedDone: false,
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setDailyEntries(prev => [newEntry, ...prev]);
    setGalleryUploadQueue(prev => prev.filter(q => q.id !== queueId));
    alert(`Voucher for TT ${item.ttNumber} (₹${item.amount}) posted to Super Admin daily payment approval queue!`);
  };

  // Post all cards in batch
  const handlePostAllQueue = () => {
    if (galleryUploadQueue.length === 0) return;
    const invalidItems = galleryUploadQueue.filter(q => !q.amount || Number(q.amount) <= 0);
    if (invalidItems.length > 0) {
      alert(`Please ensure all ${galleryUploadQueue.length} items have a valid amount filled before posting all.`);
      return;
    }
    const newEntries = galleryUploadQueue.map((item, idx) => ({
      id: `DM-${Math.floor(1000 + Math.random() * 9000) + idx}`,
      ttNumber: item.ttNumber,
      company: item.company,
      subCompany: item.subCompany,
      staffName: item.staffName,
      staffRole: 'Field Staff',
      description: item.description || 'Emergency maintenance / spare purchase',
      amount: Number(item.amount),
      receiptImage: item.previewUrl,
      hasAudioMemo: item.hasAudioMemo,
      audioDuration: item.audioDuration,
      payingBank: 'SBI Current A/c 3012',
      superAdminPassed: false,
      passedAt: null,
      staffApprovedDone: false,
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));
    setDailyEntries(prev => [...newEntries, ...prev]);
    setGalleryUploadQueue([]);
    alert(`Successfully posted all ${newEntries.length} vouchers to Super Admin Daily Payment queue!`);
  };

  // Super Admin passing payment
  const handleAdminPass = (entryId) => {
    const entry = dailyEntries.find(d => d.id === entryId);
    setDailyEntries(prev => prev.map(item => {
      if (item.id === entryId) {
        return {
          ...item,
          superAdminPassed: true,
          passedAt: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
        };
      }
      return item;
    }));
    alert(`Payment of ₹${entry?.amount?.toLocaleString('en-IN')} passed by Super Admin via ${entry?.payingBank || 'Bank'}!`);
  };

  // Staff mark done
  const handleStaffDone = (entryId) => {
    setDailyEntries(prev => prev.map(item => {
      if (item.id === entryId) {
        return {
          ...item,
          staffApprovedDone: true
        };
      }
      return item;
    }));
    alert(`Voucher ${entryId} verified and marked Done & Closed by Staff!`);
  };

  // Export to Excel
  const handleExportDailyExcel = () => {
    const rows = filteredDailyEntries.map(de => ({
      'Voucher ID': de.id,
      'Date': de.date,
      'Time': de.time || '10:00 AM',
      'Staff Name': de.staffName,
      'Vehicle (TT No)': de.ttNumber,
      'Company': de.company,
      'Sub-Company': de.subCompany,
      'Description': de.description,
      'Amount (₹)': de.amount,
      'Paying Bank': de.payingBank,
      'Super Admin Passing': de.superAdminPassed ? `Passed (${de.passedAt})` : 'Pending Passing',
      'Staff Verification': de.staffApprovedDone ? 'Done & Closed' : 'Awaiting Staff Done',
      'Audio VC Memo Attached': de.hasAudioMemo ? `Yes (${de.audioDuration})` : 'No'
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Daily Maintenance');
    XLSX.writeFile(workbook, `Daily_Maintenance_Vouchers_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Filtered daily entries
  const filteredDailyEntries = dailyEntries.filter(de => {
    if (dailyFromDate || dailyToDate) {
      if (!isDateInRange(de.voucherDate || de.date || de.createdAt, dailyFromDate, dailyToDate)) return false;
    }
    if (dailyFilter === 'Pending' && de.superAdminPassed) return false;
    if (dailyFilter === 'Passed' && (!de.superAdminPassed || de.staffApprovedDone)) return false;
    if (dailyFilter === 'Done' && !de.staffApprovedDone) return false;

    if (dailySearch) {
      const q = dailySearch.toLowerCase();
      const match =
        (de.ttNumber || '').toLowerCase().includes(q) ||
        (de.staffName || '').toLowerCase().includes(q) ||
        (de.description || '').toLowerCase().includes(q) ||
        (de.id || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  // Calculate Daily KPIs
  const totalDailyVouchersCount = dailyEntries.length;
  const totalDailyVouchersAmount = dailyEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const pendingPassingAmount = dailyEntries.filter(e => !e.superAdminPassed).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const passedAmount = dailyEntries.filter(e => e.superAdminPassed).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const closedAmount = dailyEntries.filter(e => e.staffApprovedDone).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const filteredLogs = logs.filter(l => {
    if (maintenanceFromDate || maintenanceToDate) {
      if (!isDateInRange(l.inDate || l.createdAt, maintenanceFromDate, maintenanceToDate)) return false;
    }
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (l.ttNumber || '').toLowerCase().includes(q) ||
      (l.garageName || '').toLowerCase().includes(q) ||
      (l.description || '').toLowerCase().includes(q) ||
      (l.fieldManager || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={handleOpenCreateModal}
        >
          <Plus size={15} />
          <span>Dispatch Vehicle to Garage</span>
        </button>
      </div>

      {/* Tabs */}
      <div className={styles.tabsBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'workflow' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('workflow')}
        >
          <Wrench size={15} />
          <span>Garage Redirect Workflow &amp; Bills</span>
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'ongoing' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('ongoing')}
        >
          <Clock size={15} />
          <span>Ongoing Maintenance Report Page</span>
        </button>
      </div>

      {isLoading ? (
        <PageLoader message="Loading maintenance workflows & daily vouchers..." />
      ) : (
        <>
          {/* 1. TAB: WORKFLOW & GARAGE BILLS */}
          {activeTab === 'workflow' && (
            <div className={styles.tableCard}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    Field Manager Garage Dispatch & Routing (PDF Page 7 & 8)
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Field managers search vehicle no, assign authorized workshop, and select actions (Normal / By Spare / Out / Shift TT). Invoices can be downloaded by garage, spare store, and admin.
                  </p>
                </div>
                <DateRangeFilter
                  fromDate={maintenanceFromDate}
                  toDate={maintenanceToDate}
                  onFromChange={setMaintenanceFromDate}
                  onToChange={setMaintenanceToDate}
                />
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Vehicle (TT No.)</th>
                      <th>In Date</th>
                      <th>Assigned Workshop</th>
                      <th>Field Manager & Contact</th>
                      <th>Work Description</th>
                      <th>Action Mode</th>
                      <th>Bill Amount (₹)</th>
                      <th>GST Slab</th>
                      <th>Total With GST</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map(l => (
                      <tr key={l.id}>
                        <td>
                          <strong style={{ color: 'var(--primary)' }}>{l.ttNumber}</strong>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{l.company}</div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{l.inDate}</td>
                        <td>
                          <strong>{l.garageName}</strong>
                        </td>
                        <td>
                          <div>{l.fieldManager}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Ph: {l.managerContact}</div>
                        </td>
                        <td>
                          <div style={{ maxWidth: '240px', fontSize: '12.5px', lineHeight: 1.4 }}>
                            {l.description}
                          </div>
                        </td>
                        <td>
                          <span style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '2px 8px', borderRadius: '4px', fontSize: '11.5px', fontWeight: '600' }}>
                            {l.actionType}
                          </span>
                        </td>
                        <td style={{ fontWeight: '700' }}>₹ {Number(l.amount || 0).toLocaleString('en-IN')}</td>
                        <td>{l.gstSlab}% GST</td>
                        <td style={{ fontWeight: '800', color: '#059669' }}>
                          ₹ {Number(l.totalWithGst || l.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <span className={styles.badgeCompleted}>
                            {l.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. TAB: ONGOING REPORT */}
          {activeTab === 'ongoing' && (
            <div className={styles.tableCard}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)' }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                  Maintenance Ongoing Report — Vehicle Details (PDF Page 8)
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Live status for vehicles currently in garage bays: manager contact, spare parts consumed, GST slab calculation, and direct photographic verification.
                </p>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Vehicle No.</th>
                      <th>Manager</th>
                      <th>Manager Contact</th>
                      <th>By Spare Store</th>
                      <th>Service Amount (₹)</th>
                      <th>GST % (Slab)</th>
                      <th>Final Bill Amount (₹)</th>
                      <th>Photo Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map(l => (
                      <tr key={l.id}>
                        <td>
                          <strong style={{ color: 'var(--primary)' }}>{l.ttNumber}</strong>
                        </td>
                        <td>{l.fieldManager}</td>
                        <td>{l.managerContact}</td>
                        <td>{l.actionType === 'by spare' ? 'Kalinga Auto Spares' : 'In-House'}</td>
                        <td style={{ fontWeight: '700' }}>₹ {Number(l.amount || 0).toLocaleString('en-IN')}</td>
                        <td>{l.gstSlab}% (+ ₹ {l.gstAmount || 0})</td>
                        <td style={{ fontWeight: '800', color: '#059669', fontSize: '14px' }}>
                          ₹ {Number(l.totalWithGst || l.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => alert(`Opening direct maintenance photo proof for ${l.ttNumber}...`)}
                          >
                            <ImageIcon size={13} />
                            <span>View Photo</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. TAB: PAGE 18 DAILY MAINTENANCE & FIELD STAFF FAST UPLOAD */}
          {activeTab === 'daily' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Field Staff Header Profile Bar (Page 18 Spec) */}
              <div className={styles.dailyStaffCard}>
                <div className={styles.staffMeta}>
                  <div className={styles.staffAvatar}>RK</div>
                  <div className={styles.staffDetails}>
                    <h4>Field Staff: {selectedStaffName}</h4>
                    <p>Office Admin & Field Operations &bull; Highway Fast Screenshot Upload & Voice Memo [Mic]</p>
                  </div>
                </div>

                <div className={styles.companySelectors}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)' }}>Company (C):</span>
                    <select
                      className={styles.formInput}
                      style={{ padding: '6px 10px', fontSize: '12.5px', fontWeight: '600' }}
                      value={selectedCompany}
                      onChange={(e) => setSelectedCompany(e.target.value)}
                    >
                      <option value="OMM MAA LOGIVENTURES PVT LTD">OMM MAA LOGIVENTURES PVT LTD</option>
                      <option value="BPCL - BHARAT PETROLEUM">BPCL - BHARAT PETROLEUM</option>
                      <option value="IOCL - INDIAN OIL CORP">IOCL - INDIAN OIL CORP</option>
                      <option value="KCCL - KALINGA COMMERCIAL">KCCL - KALINGA COMMERCIAL</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)' }}>Sub-Company (SC):</span>
                    <select
                      className={styles.formInput}
                      style={{ padding: '6px 10px', fontSize: '12.5px', fontWeight: '600' }}
                      value={selectedSubCompany}
                      onChange={(e) => setSelectedSubCompany(e.target.value)}
                    >
                      <option value="OMLV - BPCL-PARADEEP">OMLV - BPCL-PARADEEP</option>
                      <option value="OMLV - KCCL-SUKINDA">OMLV - KCCL-SUKINDA</option>
                      <option value="OMLV - RELIANCE-JAMNAGAR">OMLV - RELIANCE-JAMNAGAR</option>
                      <option value="OMLV - IOCL-BALASORE">OMLV - IOCL-BALASORE</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* KPI Summary Cards */}
              <div className={styles.statGrid}>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Total Vouchers</span>
                  <span className={styles.statVal}>{totalDailyVouchersCount}</span>
                  <span className={styles.statSub}>Total ₹ {totalDailyVouchersAmount.toLocaleString('en-IN')} logged</span>
                </div>
                <div className={styles.statCard} style={{ borderColor: '#fde68a' }}>
                  <span className={styles.statLabel} style={{ color: '#b45309' }}>Awaiting Admin Passing</span>
                  <span className={styles.statVal} style={{ color: '#d97706' }}>
                    ₹ {pendingPassingAmount.toLocaleString('en-IN')}
                  </span>
                  <span className={styles.statSub}>
                    {dailyEntries.filter(e => !e.superAdminPassed).length} vouchers pending payout
                  </span>
                </div>
                <div className={styles.statCard} style={{ borderColor: '#a7f3d0' }}>
                  <span className={styles.statLabel} style={{ color: '#047857' }}>Passed by Super Admin</span>
                  <span className={styles.statVal} style={{ color: '#059669' }}>
                    ₹ {passedAmount.toLocaleString('en-IN')}
                  </span>
                  <span className={styles.statSub}>Funds disbursed via bank</span>
                </div>
                <div className={styles.statCard} style={{ borderColor: '#bbf7d0' }}>
                  <span className={styles.statLabel} style={{ color: '#15803d' }}>Done & Closed by Staff</span>
                  <span className={styles.statVal} style={{ color: '#16a34a' }}>
                    ₹ {closedAmount.toLocaleString('en-IN')}
                  </span>
                  <span className={styles.statSub}>Physically verified & reconciled</span>
                </div>
              </div>

              {/* PAGE 18 SPECIFICATION: Fast Gallery Multi-Select Screenshot Box */}
              <div
                className={styles.galleryDropzone}
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  multiple
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleFilesSelected}
                />
                <div className={styles.dropzoneIcon}>
                  <Upload size={26} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    Page 18 Spec: Upload Paid Screenshots from Phone Gallery (Multiple Select)
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                    <em>"Jab upload par click karenge Gallery khul jaega to select paid screenshot (multiple select) Par har screenshot individual post hoga."</em>
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '12px', background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '12px', fontWeight: '600' }}>
                    Supports JPG, PNG, Screenshots, UPI Receipts
                  </span>
                  <span style={{ fontSize: '12px', background: '#fef3c7', color: '#b45309', padding: '4px 10px', borderRadius: '12px', fontWeight: '600' }}>
                    Fast Voice Note [Mic] on each card
                  </span>
                </div>
              </div>

              {/* QUEUE OF UNPOSTED INDIVIDUAL SCREENSHOT CARDS (Page 18 wireframe) */}
              {galleryUploadQueue.length > 0 && (
                <div className={styles.queueSection}>
                  <div className={styles.queueHeader}>
                    <div>
                      <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                        Gallery Unposted Screenshot Queue ({galleryUploadQueue.length} Individual Cards)
                      </h3>
                      <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                        Each screenshot below is treated as an individual post. Enter TT No, Amount, Description, and record a Quick VC Note [Mic]!
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => setGalleryUploadQueue([])}
                      >
                        <Trash2 size={13} />
                        <span>Clear All Queue</span>
                      </button>
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={handlePostAllQueue}
                        style={{ background: '#059669', color: '#ffffff' }}
                      >
                        <CheckCircle2 size={15} />
                        <span>Post All ({galleryUploadQueue.length}) to Admin</span>
                      </button>
                    </div>
                  </div>

                  <div className={styles.queueGrid}>
                    {galleryUploadQueue.map((item, idx) => (
                      <div key={item.id} className={styles.queueCard}>
                        {/* Top Row: Thumbnail + Meta */}
                        <div className={styles.cardTopRow}>
                          <img
                            src={item.previewUrl}
                            alt="Screenshot Preview"
                            className={styles.cardThumb}
                            onClick={() => setViewingReceipt({ ...item, title: `Screenshot #${idx + 1}` })}
                            title="Click to zoom screenshot"
                          />
                          <div className={styles.cardTopMeta}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span style={{ fontWeight: '800', color: 'var(--text-primary)', fontSize: '13px' }}>
                                Screenshot #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveQueueItem(item.id)}
                                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }}
                                title="Discard this screenshot"
                              >
                                <X size={15} />
                              </button>
                            </div>
                            <span>{item.fileName}</span>
                            <span style={{ color: '#0284c7', fontWeight: '600', marginTop: '2px' }}>
                              Staff: {item.staffName}
                            </span>
                          </div>
                        </div>

                        {/* TT No & Amount Row (Page 18 wireframe TT & AMT) */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                              Vehicle TT No *
                            </label>
                            <select
                              className={styles.formInput}
                              style={{ padding: '6px 8px', fontSize: '12px', fontWeight: '700' }}
                              value={item.ttNumber}
                              onChange={(e) => handleUpdateQueueItem(item.id, 'ttNumber', e.target.value)}
                            >
                              {activeTTs.map(t => (
                                <option key={t.id} value={t.ttNumber}>{t.ttNumber}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                              Amount (₹) *
                            </label>
                            <input
                              type="number"
                              placeholder="e.g. 2400"
                              className={styles.formInput}
                              style={{ padding: '6px 8px', fontSize: '13px', fontWeight: '800', color: '#059669' }}
                              value={item.amount}
                              onChange={(e) => handleUpdateQueueItem(item.id, 'amount', e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Description (Page 18 Des) */}
                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                            Description (Des) *
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Hose pipe welding & clamp fitting"
                            className={styles.formInput}
                            style={{ padding: '6px 8px', fontSize: '12px' }}
                            value={item.description}
                            onChange={(e) => handleUpdateQueueItem(item.id, 'description', e.target.value)}
                          />
                        </div>

                        {/* Page 18: "To send a Quick VC Note [Mic]" */}
                        <div className={styles.micBox}>
                          <button
                            type="button"
                            className={`${styles.micBtn} ${activeRecordingId === item.id ? styles.micBtnRecording : ''}`}
                            onClick={() => handleToggleMic(item.id)}
                            title={activeRecordingId === item.id ? 'Click to Stop & Save Voice Memo' : 'Click to Record Voice Note [Mic]'}
                          >
                            {activeRecordingId === item.id ? <Square size={14} fill="#fff" /> : <Mic size={16} />}
                          </button>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            {activeRecordingId === item.id ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', animation: 'pulseMic 1s infinite' }} />
                                <span style={{ fontSize: '12px', fontWeight: '700', color: '#ef4444' }}>
                                  Recording VC Note... 0:{recordingSeconds < 10 ? '0' : ''}{recordingSeconds}s
                                </span>
                              </div>
                            ) : item.hasAudioMemo ? (
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span className={styles.voiceNotePill}>
                                  <Volume2 size={13} />
                                  Voice Note ({item.audioDuration}s) Attached
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateQueueItem(item.id, 'hasAudioMemo', false)}
                                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '11px' }}
                                >
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                Click <strong>[Mic]</strong> to record a Quick VC Note
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bottom Action: Individual Post */}
                        <button
                          type="button"
                          className={styles.primaryBtn}
                          style={{ padding: '8px 14px', fontSize: '12.5px', justifyContent: 'center' }}
                          onClick={() => handlePostIndividual(item.id)}
                        >
                          <Send size={13} />
                          <span>Post Individual Voucher</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SUPER ADMIN DAILY PAYMENT APPROVALS & PASSING TABLE */}
              <div className={styles.tableCard}>
                <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                        Daily Payment Admin Dashboard & Passing (Page 18 Spec)
                      </h3>
                      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                        Super Admin verifies QR receipts & VC notes, selects disbursing bank, and passes payout. Staff confirms Done upon physical receipt.
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={handleExportDailyExcel}
                      >
                        <Download size={14} />
                        <span>Export to Excel (XLSX)</span>
                      </button>
                    </div>
                  </div>

                  {/* Filters and Search Bar */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginTop: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {['All', 'Pending', 'Passed', 'Done'].map(tab => (
                        <button
                          key={tab}
                          type="button"
                          className={`${styles.tabBtn} ${dailyFilter === tab ? styles.tabBtnActive : ''}`}
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                          onClick={() => setDailyFilter(tab)}
                        >
                          {tab === 'All' && `All (${dailyEntries.length})`}
                          {tab === 'Pending' && `Pending Admin Passing (${dailyEntries.filter(e => !e.superAdminPassed).length})`}
                          {tab === 'Passed' && `Passed Today (${dailyEntries.filter(e => e.superAdminPassed && !e.staffApprovedDone).length})`}
                          {tab === 'Done' && `Done & Closed (${dailyEntries.filter(e => e.staffApprovedDone).length})`}
                        </button>
                      ))}
                    </div>

                    <DateRangeFilter
                      fromDate={dailyFromDate}
                      toDate={dailyToDate}
                      onFromChange={setDailyFromDate}
                      onToChange={setDailyToDate}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '280px' }}>
                      <div style={{ position: 'relative', width: '100%' }}>
                        <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Search TT, Staff, Voucher..."
                          style={{ paddingLeft: '32px', fontSize: '12px', width: '100%' }}
                          value={dailySearch}
                          onChange={(e) => setDailySearch(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Voucher ID & Date</th>
                        <th>Field Staff</th>
                        <th>Vehicle (TT No.)</th>
                        <th>Company / Sub-Company</th>
                        <th>Expense Description</th>
                        <th>QR / Bill Proof</th>
                        <th>Voice Note (VC)</th>
                        <th>Amount (₹)</th>
                        <th>Paying Bank (Super Admin)</th>
                        <th>Super Admin Passing</th>
                        <th>Staff Verification</th>
                        <th style={{ textAlign: 'center' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDailyEntries.length === 0 ? (
                        <tr>
                          <td colSpan={12} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                            No daily maintenance vouchers match the selected filter.
                          </td>
                        </tr>
                      ) : (
                        filteredDailyEntries.map(de => (
                          <tr key={de.id}>
                            <td>
                              <strong>{de.id}</strong>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                {de.date} {de.time ? `• ${de.time}` : ''}
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: '700', color: 'var(--text-primary)' }}>{de.staffName}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{de.staffRole || 'Field Staff'}</div>
                            </td>
                            <td>
                              <strong style={{ color: 'var(--primary)' }}>{de.ttNumber}</strong>
                            </td>
                            <td>
                              <div style={{ fontSize: '12px', fontWeight: '600' }}>{de.company}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{de.subCompany}</div>
                            </td>
                            <td>
                              <div style={{ maxWidth: '220px', fontSize: '12.5px', lineHeight: 1.4 }}>
                                {de.description}
                              </div>
                            </td>
                            <td>
                              {de.receiptImage ? (
                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  onClick={() => setViewingReceipt(de)}
                                  style={{ border: '1px solid #bae6fd', background: '#f0f9ff', color: '#0369a1' }}
                                >
                                  <ImageIcon size={13} />
                                  <span>View Receipt</span>
                                </button>
                              ) : (
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>No Receipt</span>
                              )}
                            </td>
                            <td>
                              {de.hasAudioMemo ? (
                                <span className={styles.voiceNotePill} title="Quick VC audio memo recorded">
                                  <Volume2 size={12} />
                                  {de.audioDuration || '0:08'}s VC
                                </span>
                              ) : (
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>None</span>
                              )}
                            </td>
                            <td style={{ fontWeight: '800', color: '#059669', fontSize: '14px' }}>
                              ₹ {Number(de.amount).toLocaleString('en-IN')}
                            </td>
                            <td>
                              <select
                                className={styles.formInput}
                                style={{ padding: '4px 6px', fontSize: '11.5px', fontWeight: '600' }}
                                value={de.payingBank}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDailyEntries(prev => prev.map(item => item.id === de.id ? { ...item, payingBank: val } : item));
                                }}
                              >
                                <option value="SBI Current A/c 3012">SBI Current A/c 3012</option>
                                <option value="HDFC Corporate A/c 8812">HDFC Corporate A/c 8812</option>
                                <option value="Axis Bank Fleet A/c 4410">Axis Bank Fleet A/c 4410</option>
                              </select>
                            </td>
                            <td>
                              {de.superAdminPassed ? (
                                <span className={styles.badgePassed}>
                                  <CheckCircle2 size={12} />
                                  Passed ({de.passedAt || 'Approved'})
                                </span>
                              ) : (
                                <span className={styles.badgePending}>
                                  <Clock size={12} />
                                  Pending Admin
                                </span>
                              )}
                            </td>
                            <td>
                              {de.staffApprovedDone ? (
                                <span className={styles.badgeClosed}>
                                  <Check size={12} />
                                  Done & Closed
                                </span>
                              ) : (
                                <span className={styles.badgePending}>
                                  <Clock size={12} />
                                  Awaiting Staff
                                </span>
                              )}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                                {!de.superAdminPassed && (
                                  <button
                                    type="button"
                                    className={styles.primaryBtn}
                                    style={{ padding: '5px 9px', fontSize: '11.5px' }}
                                    onClick={() => handleAdminPass(de.id)}
                                    title="Pass payment and disburse funds"
                                  >
                                    <CheckCircle2 size={12} />
                                    <span>Pass Payout</span>
                                  </button>
                                )}
                                {de.superAdminPassed && !de.staffApprovedDone && (
                                  <button
                                    type="button"
                                    className={styles.actionBtn}
                                    style={{ background: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0' }}
                                    onClick={() => handleStaffDone(de.id)}
                                    title="Confirm staff done & close entry"
                                  >
                                    <Check size={12} />
                                    <span>Staff Done</span>
                                  </button>
                                )}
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
        </>
      )}

      {/* DISPATCH TO GARAGE MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>+ Dispatch Vehicle to Authorized Garage</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitMaintenance}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.ttNumber}
                      onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value })}
                      required
                    >
                      {activeTTs.map(t => (
                        <option key={t.id} value={t.ttNumber}>{t.ttNumber} ({t.companyName || 'Fleet'})</option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Select Authorized Garage * (Redirect Target)</label>
                    <select
                      className={styles.formInput}
                      value={formData.garageName}
                      onChange={(e) => setFormData({ ...formData, garageName: e.target.value })}
                      required
                    >
                      {garages.map(g => (
                        <option key={g.id} value={g.name}>{g.name} ({g.address || 'Workshop'})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Field Manager Name *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.fieldManager}
                      onChange={(e) => setFormData({ ...formData, fieldManager: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Field Manager Contact No. *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.managerContact}
                      onChange={(e) => setFormData({ ...formData, managerContact: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Service / Repair Description *</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="Describe issue (e.g. rear axle leaf spring repair, brake drum overhaul, valve manifold welding...)"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Action Mode (By Spare / Out / Shift TT) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.actionType}
                      onChange={(e) => handleActionChange(e.target.value)}
                    >
                      <option value="Normal Service">Normal Service (Standard Bay)</option>
                      <option value="by spare">By Spare (Parts Replaced via Spare Depot)</option>
                      <option value="out">Out (Discharged & Exit)</option>
                      <option value="shift TT">Shift TT (Remaining Work to Next Garage)</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>In Date (Calendar) *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={formData.inDate}
                      onChange={(e) => setFormData({ ...formData, inDate: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Service Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      style={{ fontWeight: '700' }}
                      placeholder="e.g. 4500"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>GST Slab (%)</label>
                    <select
                      className={styles.formInput}
                      value={formData.gstSlab}
                      onChange={(e) => setFormData({ ...formData, gstSlab: Number(e.target.value) })}
                    >
                      <option value="0">0% (Nil)</option>
                      <option value="5">5% GST</option>
                      <option value="12">12% GST</option>
                      <option value="18">18% GST (Standard)</option>
                      <option value="28">28% GST</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Dispatching...</span></> : 'Confirm Dispatch & Redirect'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SINGLE DAILY MAINTENANCE VOUCHER MODAL */}
      {isDailyModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>+ New Daily Maintenance Payment (Page 18 Spec)</h2>
              <button type="button" onClick={() => setIsDailyModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitDaily}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <select
                      className={styles.formInput}
                      value={dailyFormData.ttNumber}
                      onChange={(e) => setDailyFormData({ ...dailyFormData, ttNumber: e.target.value })}
                      required
                    >
                      {activeTTs.map(t => (
                        <option key={t.id} value={t.ttNumber}>{t.ttNumber} ({t.companyName})</option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Paying Bank (Super Admin Payment Passing) *</label>
                    <select
                      className={styles.formInput}
                      value={dailyFormData.payingBank}
                      onChange={(e) => setDailyFormData({ ...dailyFormData, payingBank: e.target.value })}
                    >
                      <option value="SBI Current A/c 3012">State Bank of India (A/c 3012)</option>
                      <option value="HDFC Corporate A/c 8812">HDFC Bank (A/c 8812)</option>
                      <option value="Axis Bank Fleet A/c 4410">Axis Bank (A/c 4410)</option>
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Company (C) *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={dailyFormData.company}
                      onChange={(e) => setDailyFormData({ ...dailyFormData, company: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Sub-Company (SC) *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={dailyFormData.subCompany}
                      onChange={(e) => setDailyFormData({ ...dailyFormData, subCompany: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Description of Repair / Purchase *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Emergency air line hose coupling & clamp fitting"
                    value={dailyFormData.description}
                    onChange={(e) => setDailyFormData({ ...dailyFormData, description: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Payment Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#059669', fontSize: '15px' }}
                      placeholder="e.g. 2400"
                      value={dailyFormData.amount}
                      onChange={(e) => setDailyFormData({ ...dailyFormData, amount: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Attach Voice Note / VC Memo (Page 18 Spec)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid var(--border-color)', padding: '7px 10px', borderRadius: '8px', background: 'var(--bg-app)' }}>
                      <input
                        type="checkbox"
                        id="vcMemoCheck"
                        checked={dailyFormData.hasAudioMemo}
                        onChange={(e) => setDailyFormData({ ...dailyFormData, hasAudioMemo: e.target.checked })}
                      />
                      <label htmlFor="vcMemoCheck" style={{ fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                        Include Quick VC Voice Memo (0:08s)
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} onClick={() => setIsDailyModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn}>
                  Submit to Super Admin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIPT LIGHTBOX POPUP MODAL */}
      {viewingReceipt && (
        <div className={styles.lightboxOverlay}>
          <div className={styles.lightboxContent}>
            <div className={styles.modalHeader}>
              <div>
                <h3 style={{ margin: '0 0 2px', fontSize: '15px', fontWeight: '800' }}>
                  Daily Payment Receipt & Screenshot — {viewingReceipt.ttNumber}
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Voucher: {viewingReceipt.id} &bull; Staff: {viewingReceipt.staffName} &bull; ₹ {Number(viewingReceipt.amount).toLocaleString('en-IN')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <img
              src={viewingReceipt.receiptImage || viewingReceipt.previewUrl}
              alt="Payment Receipt"
              className={styles.lightboxImg}
            />

            <div style={{ padding: '16px 20px', background: 'var(--bg-app)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <strong style={{ fontSize: '13px' }}>Expense Details:</strong>
                <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  {viewingReceipt.description}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={viewingReceipt.receiptImage || viewingReceipt.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  download="receipt.jpg"
                  className={styles.actionBtn}
                >
                  <Download size={13} />
                  <span>Download Image</span>
                </a>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setViewingReceipt(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
