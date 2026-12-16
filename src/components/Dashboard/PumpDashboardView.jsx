import React, { useState, useEffect } from 'react';
import styles from './PumpDashboardView.module.css';
import { pumpService } from '../../services/pumpService';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Fuel,
  Truck,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertCircle,
  MapPin,
  Phone,
  User,
  Printer,
  FileText,
  X,
  Search,
  Check,
  Ban,
  ArrowLeft,
  BellRing,
  RefreshCw,
  ExternalLink,
  Calendar,
  Layers,
  Store,
  ShieldCheck,
  Save,
  Tag,
  Plus
} from 'lucide-react';

export const PumpDashboardView = ({ currentUser, pumpContext, onBackToAdmin }) => {
  const [effectivePump, setEffectivePump] = useState(null);
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_pump_dash') || 'indents');
  const [fuelSubTab, setFuelSubTab] = useState('requests'); // 'requests' | 'indents'
  const [indents, setIndents] = useState([]);
  const [fuelRequests, setFuelRequests] = useState([]);
  const [selectedRequestForConfirm, setSelectedRequestForConfirm] = useState(null);
  const [confirmForm, setConfirmForm] = useState({
    actualLitres: '',
    ppuDiesel: '',
    actualUreaBuckets: '',
    ureaPrice: '',
    isConfirmedChecked: false,
    notes: ''
  });
  const [isPriceRevisionModalOpen, setIsPriceRevisionModalOpen] = useState(false);
  const [priceRevisionForm, setPriceRevisionForm] = useState({
    newDiesel: '',
    newUrea: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    reason: ''
  });
  const [priceRevisions, setPriceRevisions] = useState([]);
  const [metrics, setMetrics] = useState({
    totalIndents: 0,
    pendingCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
    totalLitresDispensed: 0,
    totalAmount: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_pump_dash', activeTab);
  }, [activeTab]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [pumpFromDate, setPumpFromDate] = useState('');
  const [pumpToDate, setPumpToDate] = useState('');

  // Profile Form State
  const [profileFormData, setProfileFormData] = useState({
    name: '',
    code: '',
    contactPerson: '',
    mobile: '',
    altPhone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    ppuDiesel: '',
    ppuPetrol: '',
    ureaAvailable: true,
    ureaPrice: '',
    gstn: ''
  });

  // Rejection Modal State
  const [rejectingIndent, setRejectingIndent] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedPreset, setSelectedPreset] = useState('');

  // Slip Modal State
  const [viewingSlip, setViewingSlip] = useState(null);

  const REJECTION_PRESETS = [
    'Out of Diesel / HSD Stock at Pump',
    'Dispensing Unit (Nozzle) Under Maintenance',
    'Vehicle TT arrived after operating hours',
    'Fleet Account / Credit Authorization Limit Exceeded',
    'Driver Details / TT Vehicle Number mismatch',
    'Indent allocation already dispensed / duplicate slip'
  ];

  const isSuperAdminInspection = Boolean(pumpContext);

  useEffect(() => {
    initDashboard();
  }, [pumpContext, currentUser]);

  const initDashboard = async () => {
    setIsLoading(true);
    try {
      let pump = pumpContext;
      if (!pump) {
        // If current logged-in user is a petrol pump
        if (currentUser?.role === 'Petrol Pump') {
          const pumpId = currentUser.pumpId || currentUser.id;
          pump = await pumpService.getPump(pumpId);
          if (!pump) {
            const allPumps = await pumpService.listPumps(true);
            pump = allPumps.find(p =>
              p.id === pumpId ||
              (p.userId && p.userId.toLowerCase() === currentUser.userId?.toLowerCase())
            ) || allPumps[0];
          }
        } else {
          // Default to first pump for preview
          const allPumps = await pumpService.listPumps(true);
          pump = allPumps[0];
        }
      }

      setEffectivePump(pump);
      if (pump) {
        setProfileFormData({
          name: pump.name || '',
          code: pump.code || '',
          contactPerson: pump.contactPerson || '',
          mobile: pump.mobile || '',
          altPhone: pump.altPhone || '',
          email: pump.email || '',
          address: pump.address || '',
          city: pump.city || '',
          state: pump.state || '',
          pincode: pump.pincode || '',
          landmark: pump.landmark || '',
          ppuDiesel: pump.ppuDiesel || 89.50,
          ppuPetrol: pump.ppuPetrol || 95.20,
          ureaAvailable: pump.ureaAvailable !== undefined ? pump.ureaAvailable : true,
          ureaPrice: pump.ureaPrice !== undefined ? pump.ureaPrice : 700,
          gstn: pump.gstn || ''
        });
        await loadIndents(pump);
      }
    } catch (e) {
      console.error('Failed to init pump dashboard:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!effectivePump) return;
    setIsSubmitting(true);
    try {
      await pumpService.updatePump(effectivePump.id, profileFormData);
      setEffectivePump(prev => ({ ...prev, ...profileFormData }));
      alert(
        `Outlet Profile & Fuel/Urea Rates updated successfully!\n\n` +
        `• Diesel (HSD) Price: ₹${profileFormData.ppuDiesel}/L\n` +
        `• Petrol (MS) Price: ₹${profileFormData.ppuPetrol}/L\n` +
        `• Urea Status: ${profileFormData.ureaAvailable ? `In Stock (₹${profileFormData.ureaPrice}/Bucket)` : 'Out of Stock'}\n\n` +
        `Super Admin TT Loading dispatches will automatically fetch these updated rates.`
      );
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadIndents = async (pump) => {
    try {
      const [list, reqList, allRevs] = await Promise.all([
        pumpService.listIndents(pump.id, pump.name),
        pumpService.listFuelRequests({ pumpId: pump.id }),
        pumpService.listPriceRevisions()
      ]);
      setIndents(list || []);
      setFuelRequests(reqList || []);
      setPriceRevisions((allRevs || []).filter(r => r.pumpId === pump.id || r.vendor === pump.name));
      const met = await pumpService.getPumpMetrics(pump.id, pump.name);
      setMetrics(met);

      // Auto-select first awaiting confirmation request if none selected
      const firstAwaiting = (reqList || []).find(r => r.status === 'Awaiting confirmation');
      if (firstAwaiting && !selectedRequestForConfirm) {
        handleOpenConfirmRequest(firstAwaiting, pump);
      }
    } catch (e) {
      console.error('Failed to load pump indents:', e);
    }
  };

  const handleOpenConfirmRequest = (req, pumpOverride = null) => {
    const pump = pumpOverride || effectivePump;
    setSelectedRequestForConfirm(req);
    const pDiesel = Number(req.ppuDiesel || pump?.ppuDiesel || 89.50);
    const uPrice = Number(req.ureaPrice || pump?.ureaPrice || 700);
    const litres = req.isTankFull ? 420 : Number(req.requestedHsd || 200);
    const uBuckets = Number(req.requestedUreaBuckets || 0);

    setConfirmForm({
      actualLitres: litres,
      ppuDiesel: pDiesel,
      actualUreaBuckets: uBuckets,
      ureaPrice: uPrice,
      isConfirmedChecked: false,
      notes: ''
    });
  };

  const handleSubmitConfirmation = async () => {
    if (!selectedRequestForConfirm) return;
    if (!confirmForm.isConfirmedChecked) {
      alert('Please check the confirmation box: "I confirm the fuel/urea supply details are correct."');
      return;
    }
    setIsSubmitting(true);
    try {
      await pumpService.confirmFuelSupply(selectedRequestForConfirm.id, {
        actualLitres: Number(confirmForm.actualLitres || 0),
        ppuDiesel: Number(confirmForm.ppuDiesel || effectivePump?.ppuDiesel || 89.50),
        actualUreaBuckets: Number(confirmForm.actualUreaBuckets || 0),
        ureaPrice: Number(confirmForm.ureaPrice || effectivePump?.ureaPrice || 700),
        confirmedBy: effectivePump?.name || currentUser?.name || 'Petrol Pump Vendor'
      });
      alert(
        `✓ Fuel supply for TT ${selectedRequestForConfirm.ttNumber} confirmed by pump vendor!\n\n` +
        `• Actual Litres: ${confirmForm.actualLitres} L @ ₹${confirmForm.ppuDiesel}/L\n` +
        `• HSD Amount: ₹${Math.round(confirmForm.actualLitres * confirmForm.ppuDiesel).toLocaleString('en-IN')}\n` +
        `• Total Bill: ₹${Math.round(confirmForm.actualLitres * confirmForm.ppuDiesel + confirmForm.actualUreaBuckets * confirmForm.ureaPrice).toLocaleString('en-IN')}\n\n` +
        `Forwarded to Super Admin for approval and automated ledger posting.`
      );
      setSelectedRequestForConfirm(null);
      if (effectivePump) await loadIndents(effectivePump);
    } catch (err) {
      alert(`Confirmation failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitPriceRevision = async (e) => {
    e.preventDefault();
    if (!effectivePump) return;
    setIsSubmitting(true);
    try {
      await pumpService.submitPriceRevision({
        pumpId: effectivePump.id,
        vendorName: effectivePump.name,
        prevDiesel: effectivePump.ppuDiesel,
        newDiesel: Number(priceRevisionForm.newDiesel),
        prevUrea: effectivePump.ureaPrice,
        newUrea: Number(priceRevisionForm.newUrea || effectivePump.ureaPrice),
        changedBy: effectivePump.contactPerson ? `${effectivePump.contactPerson} (${effectivePump.name})` : effectivePump.name,
        effectiveDate: priceRevisionForm.effectiveDate
      });
      alert(
        `✓ Price revision submitted for Super Admin approval!\n\n` +
        `• New Diesel: ₹${priceRevisionForm.newDiesel}/L (Current: ₹${effectivePump.ppuDiesel})\n` +
        `• New Urea: ₹${priceRevisionForm.newUrea}/Bucket (Current: ₹${effectivePump.ureaPrice})\n\n` +
        `As per specification rules, old price remains in billing until Super Admin approves. Past supply records retain original prices.`
      );
      setIsPriceRevisionModalOpen(false);
      setPriceRevisionForm({
        newDiesel: '',
        newUrea: '',
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason: ''
      });
      if (effectivePump) await loadIndents(effectivePump);
    } catch (err) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Accept Indent Action
  const handleAccept = async (indent) => {
    setIsSubmitting(true);
    try {
      await pumpService.updateIndentStatus(
        indent.id,
        'Accepted',
        '',
        effectivePump?.name || 'Pump Operator'
      );
      alert(`Fuel Indent #${indent.invoiceNo} for TT ${indent.ttNumber} Accepted! Diesel (${indent.hsdGiven} L) confirmed.`);
      if (effectivePump) await loadIndents(effectivePump);
    } catch (err) {
      alert(`Failed to accept indent: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Rejection Modal
  const handleOpenRejectModal = (indent) => {
    setRejectingIndent(indent);
    setSelectedPreset(REJECTION_PRESETS[0]);
    setRejectionReason(REJECTION_PRESETS[0]);
  };

  // Confirm Rejection
  const handleConfirmReject = async () => {
    if (!rejectingIndent) return;
    const finalReason = rejectionReason.trim() || selectedPreset || 'Rejected by Petrol Pump';
    setIsSubmitting(true);
    try {
      await pumpService.updateIndentStatus(
        rejectingIndent.id,
        'Rejected',
        finalReason,
        effectivePump?.name || 'Pump Operator'
      );
      alert(`Fuel Indent #${rejectingIndent.invoiceNo} for TT ${rejectingIndent.ttNumber} marked as REJECTED.\nReason: ${finalReason}`);
      setRejectingIndent(null);
      if (effectivePump) await loadIndents(effectivePump);
    } catch (err) {
      alert(`Failed to reject indent: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredIndents = indents.filter(item => {
    if (pumpFromDate || pumpToDate) {
      if (!isDateInRange(item.loadingDate || item.dispatchDate || item.indentDate || item.createdAt, pumpFromDate, pumpToDate)) return false;
    }
    const status = item.fuelIndentStatus || 'Pending';
    const normalizedStatus = (status === 'Approved & Filled' || status === 'Accepted') ? 'Accepted' : status === 'Rejected' ? 'Rejected' : 'Pending';

    if (statusFilter !== 'All' && normalizedStatus !== statusFilter) {
      return false;
    }

    const q = searchTerm.toLowerCase();
    return (
      (item.invoiceNo || '').toLowerCase().includes(q) ||
      (item.ttNumber || '').toLowerCase().includes(q) ||
      (item.driverName || '').toLowerCase().includes(q) ||
      (item.driverMobile || '').includes(q) ||
      (item.company || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.dashboard}>
      {/* Super Admin Inspection Notice Banner */}
      {isSuperAdminInspection && (
        <div className={styles.inspectionBanner}>
          <div className={styles.inspectionInfo}>
            <ExternalLink size={18} />
            <div>
              <strong style={{ fontSize: '13.5px' }}>Super Admin Portal Inspection Mode</strong>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>
                Currently viewing the live dashboard for: <strong>{effectivePump?.name}</strong> ({effectivePump?.userId})
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.backBtn}
            onClick={onBackToAdmin}
          >
            <ArrowLeft size={14} />
            <span>Return to Admin Outlets</span>
          </button>
        </div>
      )}

      {/* Real-time Notification Banner for Pending Fuel Indents */}
      {metrics.pendingCount > 0 && (
        <div className={styles.notificationAlert}>
          <div className={styles.notificationContent}>
            <div className={styles.notificationIcon}>
              <BellRing size={20} />
            </div>
            <div>
              <div className={styles.notificationTitle}>
                ⚡ {metrics.pendingCount} New TT Fuel Indent{metrics.pendingCount > 1 ? 's' : ''} Awaiting Confirmation!
              </div>
              <p className={styles.notificationDesc}>
                Transport tankers have been dispatched and are awaiting HSD fuel dispensing authorization at your outlet. Review below to accept or reject.
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.filterBtn}
            style={{ background: '#ea580c', color: '#ffffff', borderColor: '#ea580c', fontWeight: '700' }}
            onClick={() => setStatusFilter('Pending')}
          >
            Show Pending ({metrics.pendingCount})
          </button>
        </div>
      )}

      {/* Outlet Header Card */}
      <div className={styles.headerCard}>
        <div className={styles.headerMeta}>
          <div className={styles.headerIcon}>
            <Fuel size={26} />
          </div>
          <div className={styles.titleArea}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1>{effectivePump?.name || 'Petrol Pump Fuel Dispensing Station'}</h1>
              <span className={styles.outletTag} style={{ background: '#e0f2fe', color: '#0284c7', fontWeight: '800' }}>
                {effectivePump?.code || 'PUMP-OUTLET'}
              </span>
            </div>
            <div className={styles.outletTags}>
              <span className={styles.outletTag}>
                <MapPin size={12} />
                {effectivePump?.address || effectivePump?.city || 'Terminal Bypass'}
              </span>
              <span className={styles.outletTag}>
                <Phone size={12} />
                {effectivePump?.contactPerson || 'Station Manager'}: {effectivePump?.mobile || 'N/A'}
              </span>
              <span className={`${styles.outletTag} ${styles.ppuBadge}`}>
                <DollarSign size={12} />
                Diesel Rate (PPU): ₹ {Number(effectivePump?.ppuDiesel || 89.50).toFixed(2)}/L
              </span>
              {effectivePump?.ppuPetrol && (
                <span className={styles.outletTag}>
                  Petrol Rate: ₹ {Number(effectivePump.ppuPetrol).toFixed(2)}/L
                </span>
              )}
              <span className={styles.outletTag} style={{
                background: effectivePump?.ureaAvailable !== false ? '#f0fdf4' : '#fef2f2',
                color: effectivePump?.ureaAvailable !== false ? '#15803d' : '#b91c1c',
                borderColor: effectivePump?.ureaAvailable !== false ? '#bbf7d0' : '#fecaca',
                fontWeight: '700'
              }}>
                {effectivePump?.ureaAvailable !== false
                  ? `✓ DEF Urea: In Stock (₹${effectivePump?.ureaPrice || 700}/Bucket)`
                  : '✕ DEF Urea: Out of Stock'}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className={styles.filterBtn}
            onClick={() => effectivePump && loadIndents(effectivePump)}
            title="Refresh indents"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs (Indents vs Profile & Rates) */}
      <div className={styles.tabsContainer}>
        <button
          type="button"
          className={`${styles.mainTabBtn} ${activeTab === 'indents' ? styles.mainTabBtnActive : ''}`}
          onClick={() => setActiveTab('indents')}
        >
          <Fuel size={16} />
          <span>Fuel Dispensing Indents ({indents.length})</span>
          {metrics.pendingCount > 0 && (
            <span style={{ background: '#ea580c', color: '#fff', fontSize: '11px', padding: '1px 6px', borderRadius: '10px' }}>
              {metrics.pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`${styles.mainTabBtn} ${activeTab === 'profile' ? styles.mainTabBtnActive : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <Store size={16} />
          <span>Outlet Profile & Pricing Settings</span>
        </button>
      </div>

      {/* TAB 1: INDENTS VIEW */}
      {activeTab === 'indents' && (
        <>
          {/* Key Metrics Grid */}
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span>PENDING INDENTS</span>
                <h3 style={{ color: metrics.pendingCount > 0 ? '#ea580c' : '#64748b' }}>
                  {metrics.pendingCount}
                </h3>
                <p>Awaiting fuel fill approval</p>
              </div>
              <div className={styles.statIconBox} style={{ background: metrics.pendingCount > 0 ? '#fff7ed' : '#f1f5f9', color: metrics.pendingCount > 0 ? '#ea580c' : '#64748b' }}>
                <AlertCircle size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span>ACCEPTED & DISPENSED</span>
                <h3 style={{ color: '#16a34a' }}>
                  {metrics.acceptedCount}
                </h3>
                <p>Confirmed fuel allocations</p>
              </div>
              <div className={styles.statIconBox} style={{ background: '#f0fdf4', color: '#16a34a' }}>
                <CheckCircle2 size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span>TOTAL DIESEL DISPENSED</span>
                <h3 style={{ color: '#d97706' }}>
                  {metrics.totalLitresDispensed.toLocaleString('en-IN')} L
                </h3>
                <p>HSD volume passed at outlet</p>
              </div>
              <div className={styles.statIconBox} style={{ background: '#fef3c7', color: '#d97706' }}>
                <Fuel size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span>TOTAL VALUE (₹)</span>
                <h3 style={{ color: '#0284c7' }}>
                  ₹ {metrics.totalAmount.toLocaleString('en-IN')}
                </h3>
                <p>Calculated at outlet PPU</p>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                <DollarSign size={22} />
              </div>
            </div>
          </div>

          {/* Sub-Tab Navigation: 1. 3-Party Fuel Requests (Image 2) vs 2. TT Loading Indents */}
          <div style={{
            display: 'flex',
            gap: '10px',
            marginBottom: '16px',
            borderBottom: '1.5px solid var(--border-color)',
            paddingBottom: '12px',
            flexWrap: 'wrap'
          }}>
            <button
              type="button"
              onClick={() => setFuelSubTab('requests')}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: '1.5px solid',
                borderColor: fuelSubTab === 'requests' ? '#0284c7' : 'transparent',
                background: fuelSubTab === 'requests' ? '#e0f2fe' : 'var(--bg-surface)',
                color: fuelSubTab === 'requests' ? '#0284c7' : 'var(--text-secondary)',
                fontWeight: '800',
                fontSize: '13px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Fuel size={15} />
              <span>1. Fuel Requests (3-Party Lifecycle)</span>
              <span style={{
                fontSize: '11px',
                background: fuelSubTab === 'requests' ? '#0284c7' : '#e2e8f0',
                color: fuelSubTab === 'requests' ? '#fff' : 'var(--text-primary)',
                padding: '1px 7px',
                borderRadius: '10px',
                fontWeight: '800'
              }}>
                {fuelRequests.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFuelSubTab('indents')}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: '1.5px solid',
                borderColor: fuelSubTab === 'indents' ? '#0284c7' : 'transparent',
                background: fuelSubTab === 'indents' ? '#e0f2fe' : 'var(--bg-surface)',
                color: fuelSubTab === 'indents' ? '#0284c7' : 'var(--text-secondary)',
                fontWeight: '800',
                fontSize: '13px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Truck size={15} />
              <span>2. TT Loading Indents</span>
              <span style={{
                fontSize: '11px',
                background: fuelSubTab === 'indents' ? '#0284c7' : '#e2e8f0',
                color: fuelSubTab === 'indents' ? '#fff' : 'var(--text-primary)',
                padding: '1px 7px',
                borderRadius: '10px',
                fontWeight: '800'
              }}>
                {indents.length}
              </span>
            </button>
          </div>

          {/* SUB-TAB 1: 3-PARTY FUEL REQUESTS (IMAGE 2 SPECIFICATION) */}
          {fuelSubTab === 'requests' && (
            <div>
              {/* IMAGE 2: PETROL PUMP CONFIRMATION CARD */}
              {selectedRequestForConfirm && (
                <div style={{
                  background: '#090d16',
                  color: '#ffffff',
                  borderRadius: '14px',
                  padding: '24px 28px',
                  border: '1.5px solid #1e293b',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
                  marginBottom: '24px',
                  animation: 'fadeIn 0.25s ease-out'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px', color: '#94a3b8', textTransform: 'uppercase' }}>
                      Petrol Pump Request
                    </span>
                    <span style={{
                      background: 'rgba(234, 88, 12, 0.2)',
                      color: '#fb923c',
                      border: '1px solid #ea580c',
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '4px 12px',
                      borderRadius: '999px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      Awaiting confirmation
                    </span>
                  </div>

                  <h2 style={{ fontSize: '30px', fontWeight: '900', letterSpacing: '1px', margin: '0 0 16px', color: '#f8fafc' }}>
                    {selectedRequestForConfirm.ttNumber}
                  </h2>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Requested HSD</span>
                      <strong style={{ fontSize: '18px', color: '#38bdf8' }}>
                        {selectedRequestForConfirm.isTankFull ? 'Tank Full' : `${selectedRequestForConfirm.requestedHsd} L`}
                      </strong>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Urea</span>
                      <strong style={{ fontSize: '18px', color: '#4ade80' }}>
                        {selectedRequestForConfirm.requestedUreaBuckets > 0 ? `Yes – ${selectedRequestForConfirm.requestedUreaBuckets} buckets` : 'No'}
                      </strong>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Pump</span>
                      <div style={{ fontSize: '14px', fontWeight: '700', color: '#e2e8f0' }}>{selectedRequestForConfirm.pumpName}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Manager</span>
                      <div style={{ fontSize: '14px', fontWeight: '700', color: '#e2e8f0' }}>{selectedRequestForConfirm.managerName}</div>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #1e293b', paddingTop: '16px', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#4ade80', fontSize: '13.5px', fontWeight: '700', marginBottom: '4px' }}>
                      <CheckCircle2 size={16} />
                      <span>Pump vendor confirmation</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                      Illustrative interaction – actual confirmation must be performed by the pump vendor.
                    </p>
                  </div>

                  {/* Confirmation Input Fields */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '18px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Actual Litres Dispensed *
                      </label>
                      <input
                        type="number"
                        value={confirmForm.actualLitres}
                        onChange={(e) => setConfirmForm(prev => ({ ...prev, actualLitres: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          color: '#ffffff',
                          fontSize: '14px',
                          fontWeight: '700'
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Price / Litre (PPU)
                      </label>
                      <input
                        type="text"
                        disabled
                        value={`₹ ${confirmForm.ppuDiesel}/L`}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          color: '#38bdf8',
                          fontSize: '14px',
                          fontWeight: '700',
                          cursor: 'not-allowed'
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Actual Urea Buckets
                      </label>
                      <input
                        type="number"
                        value={confirmForm.actualUreaBuckets}
                        onChange={(e) => setConfirmForm(prev => ({ ...prev, actualUreaBuckets: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          background: '#1e293b',
                          border: '1px solid #334155',
                          color: '#ffffff',
                          fontSize: '14px',
                          fontWeight: '700'
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                        Urea Price / Bucket
                      </label>
                      <input
                        type="text"
                        disabled
                        value={`₹ ${confirmForm.ureaPrice}`}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          background: '#0f172a',
                          border: '1px solid #334155',
                          color: '#4ade80',
                          fontSize: '14px',
                          fontWeight: '700',
                          cursor: 'not-allowed'
                        }}
                      />
                    </div>
                  </div>

                  {/* Formula Breakdown Banner (Image 2) */}
                  <div style={{
                    background: '#020617',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '16px 20px',
                    marginBottom: '20px'
                  }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#94a3b8', marginBottom: '8px', textTransform: 'uppercase' }}>
                      When the pump vendor confirms:
                    </div>
                    <ul style={{ margin: '0 0 12px 18px', padding: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.6' }}>
                      <li>Request goes to Admin.</li>
                      <li>Confirmation date and time are recorded.</li>
                      <li>Actual litres and price are recorded.</li>
                      <li>Pump vendor's identity is recorded.</li>
                      <li>Admin receives a notification.</li>
                    </ul>

                    <div style={{ borderTop: '1px solid #1e293b', paddingTop: '10px', fontFamily: 'monospace' }}>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Formula:</div>
                      <div style={{ fontSize: '13.5px', color: '#38bdf8', fontWeight: '700' }}>
                        HSD Amount = Actual Litres ({confirmForm.actualLitres || 0}) × Price/Litre (₹{confirmForm.ppuDiesel}) = ₹ {Math.round(Number(confirmForm.actualLitres || 0) * Number(confirmForm.ppuDiesel)).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '14px', color: '#4ade80', fontWeight: '800', marginTop: '4px' }}>
                        Total Bill = HSD Amount (₹{Math.round(Number(confirmForm.actualLitres || 0) * Number(confirmForm.ppuDiesel)).toLocaleString('en-IN')}) + Urea Amount (₹{Math.round(Number(confirmForm.actualUreaBuckets || 0) * Number(confirmForm.ureaPrice)).toLocaleString('en-IN')}) = ₹ {Math.round(Number(confirmForm.actualLitres || 0) * Number(confirmForm.ppuDiesel) + Number(confirmForm.actualUreaBuckets || 0) * Number(confirmForm.ureaPrice)).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  {/* Checkbox strictly from Image 2 */}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', marginBottom: '20px' }}>
                    <input
                      type="checkbox"
                      checked={confirmForm.isConfirmedChecked}
                      onChange={(e) => setConfirmForm(prev => ({ ...prev, isConfirmedChecked: e.target.checked }))}
                      style={{ width: '18px', height: '18px', accentColor: '#10b981', cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#f1f5f9' }}>
                      I confirm the fuel/urea supply details are correct.
                    </span>
                  </label>

                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedRequestForConfirm(null)}
                      style={{
                        padding: '9px 18px',
                        borderRadius: '8px',
                        background: '#1e293b',
                        color: '#cbd5e1',
                        border: '1px solid #334155',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || !confirmForm.isConfirmedChecked}
                      onClick={handleSubmitConfirmation}
                      style={{
                        padding: '9px 24px',
                        borderRadius: '8px',
                        background: confirmForm.isConfirmedChecked ? '#10b981' : '#334155',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: '800',
                        fontSize: '13.5px',
                        cursor: confirmForm.isConfirmedChecked ? 'pointer' : 'not-allowed',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      {isSubmitting ? <ButtonSpinner size={15} /> : <CheckCircle2 size={16} />}
                      <span>Confirm Supply & Forward to Admin</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Fuel Requests Table */}
              <div className={styles.tableCard}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                      Manager & Driver Fuel Requests Queue
                    </h3>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                      Incoming fuel & urea allocations for TT fleet at this station
                    </p>
                  </div>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Request ID / Date</th>
                        <th>Vehicle (TT No)</th>
                        <th>HSD Requested (Ltr)</th>
                        <th>Urea Requested</th>
                        <th>Manager / Requester</th>
                        <th>Actual Dispensed</th>
                        <th>Total Bill (₹)</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'center' }}>Vendor Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fuelRequests.length === 0 ? (
                        <tr>
                          <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                            No fuel requests in queue yet. Clean system state.
                          </td>
                        </tr>
                      ) : (
                        fuelRequests.map((req) => {
                          const isAwaitingVendor = req.status === 'Awaiting confirmation';
                          const isAwaitingAdmin = req.status === 'Awaiting Admin Approval';
                          const isPassed = req.status === 'Passed';

                          return (
                            <tr key={req.id}>
                              <td>
                                <strong style={{ color: '#0284c7' }}>{req.requestNo || req.id}</strong>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{req.date} {req.time}</div>
                              </td>
                              <td style={{ fontWeight: '800', color: 'var(--primary)' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                  <Truck size={14} color="#0284c7" />
                                  <span>{req.ttNumber}</span>
                                </div>
                              </td>
                              <td>
                                <div><strong>{req.isTankFull ? 'Tank Full' : `${req.requestedHsd} L`}</strong></div>
                                <div style={{ fontSize: '11px', color: '#059669', fontWeight: '700' }}>
                                  {req.isTankFull ? '-' : `₹ ${Number(req.hsdAmount || (Number(req.requestedHsd || 0) * Number(req.ppuDiesel || 89.5))).toLocaleString('en-IN')}`}
                                </div>
                              </td>
                              <td>
                                <div style={{ fontWeight: '700', color: '#4f46e5' }}>
                                  {req.requestedUreaBuckets || 0} Bucket(s)
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                  ₹ {Number(req.ureaAmount || ((req.requestedUreaBuckets || 0) * Number(req.ureaPrice || 700))).toLocaleString('en-IN')}
                                </div>
                              </td>
                              <td>
                                <div style={{ fontWeight: '700' }}>{req.managerName}</div>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{req.requestedByRole}</div>
                              </td>
                              <td>
                                {req.actualLitres ? (
                                  <div>
                                    <strong>{req.actualLitres} L</strong> @ ₹{req.ppuDiesel}/L
                                  </div>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>-</span>
                                )}
                              </td>
                              <td style={{ fontWeight: '800', color: '#059669' }}>
                                ₹ {Number(req.totalBill || 0).toLocaleString('en-IN')}
                              </td>
                              <td>
                                {isAwaitingVendor && (
                                  <span className={`${styles.statusPill} ${styles.statusWarning}`}>
                                    <Clock size={12} />
                                    <span>Awaiting confirmation</span>
                                  </span>
                                )}
                                {isAwaitingAdmin && (
                                  <span className={`${styles.statusPill}`} style={{ background: '#e0f2fe', color: '#0369a1', borderColor: '#7dd3fc' }}>
                                    <Clock size={12} />
                                    <span>Awaiting Admin Approval</span>
                                  </span>
                                )}
                                {isPassed && (
                                  <span className={`${styles.statusPill} ${styles.statusSuccess}`}>
                                    <CheckCircle2 size={12} />
                                    <span>Passed to Ledger</span>
                                  </span>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {isAwaitingVendor ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenConfirmRequest(req)}
                                    style={{
                                      padding: '5px 12px',
                                      borderRadius: '6px',
                                      background: '#0284c7',
                                      color: '#ffffff',
                                      border: 'none',
                                      fontWeight: '700',
                                      fontSize: '11.5px',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    ⚡ Confirm Supply
                                  </button>
                                ) : isAwaitingAdmin ? (
                                  <span style={{ fontSize: '11px', color: '#0369a1', fontWeight: '600' }}>
                                    Forwarded to Admin
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '11px', color: '#059669', fontWeight: '600' }}>
                                    Verified & Passed
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 2: INDENTS VIEW */}
          {fuelSubTab === 'indents' && (
            <div className={styles.tableCard}>
              {/* Toolbar */}
              <div className={styles.toolbar} style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div className={styles.searchBox}>
                  <Search size={15} color="#94a3b8" />
                  <input
                    type="text"
                    placeholder="Search TT No., Invoice #, Driver Name, or Mobile..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                <DateRangeFilter
                  fromDate={pumpFromDate}
                  toDate={pumpToDate}
                  onFromChange={setPumpFromDate}
                  onToChange={setPumpToDate}
                />

                <div className={styles.filterGroup}>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${statusFilter === 'All' ? styles.filterBtnActive : ''}`}
                    onClick={() => setStatusFilter('All')}
                  >
                    All Indents ({indents.length})
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${statusFilter === 'Pending' ? styles.filterBtnActive : ''}`}
                    onClick={() => setStatusFilter('Pending')}
                  >
                    ⚡ Pending ({metrics.pendingCount})
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${statusFilter === 'Accepted' ? styles.filterBtnActive : ''}`}
                    onClick={() => setStatusFilter('Accepted')}
                  >
                    ✓ Accepted ({metrics.acceptedCount})
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn} ${statusFilter === 'Rejected' ? styles.filterBtnActive : ''}`}
                    onClick={() => setStatusFilter('Rejected')}
                  >
                    ✕ Rejected ({metrics.rejectedCount})
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>TT No</th>
                      <th>Manager</th>
                      <th>HSD Requested (Ltr)</th>
                      <th>Urea Requested</th>
                      <th>Total Amt</th>
                      <th>Dispensed Amt</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <TableLoaderRow colSpan={9} message="Loading fuel dispensing indents..." />
                    ) : filteredIndents.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                          No fuel indents found matching your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredIndents.map((indent) => {
                        const rawStatus = indent.fuelIndentStatus || 'Pending';
                        const isAccepted = rawStatus === 'Accepted' || rawStatus === 'Approved & Filled';
                        const isRejected = rawStatus === 'Rejected';
                        const isPending = !isAccepted && !isRejected;

                        return (
                          <tr key={indent.id}>
                            <td>
                              <div style={{ fontWeight: '700', fontSize: '12px' }}>
                                {indent.loadingDate || (indent.createdAt || '').slice(0, 10) || 'Today'}
                              </div>
                              <strong style={{ color: '#0284c7', fontSize: '11px' }}>{indent.invoiceNo}</strong>
                              <div>
                                <span style={{ fontSize: '10px', background: '#f1f5f9', padding: '1px 5px', borderRadius: '4px', fontWeight: '600' }}>
                                  {indent.company || 'OMC'}
                                </span>
                              </div>
                            </td>

                            <td>
                              <span style={{ fontWeight: '800', color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                <Truck size={14} color="#0284c7" />
                                {indent.ttNumber}
                              </span>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                {indent.capacityKL || 20} KL
                              </div>
                            </td>

                            <td>
                              <div style={{ fontWeight: '700', fontSize: '12.5px' }}>
                                {indent.managerName || indent.driverName || 'Assigned Manager'}
                              </div>
                              {(indent.managerMobile || indent.driverMobile) ? (
                                <a
                                  href={`tel:${indent.managerMobile || indent.driverMobile}`}
                                  style={{
                                    fontSize: '11.5px',
                                    color: '#0284c7',
                                    textDecoration: 'none',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    marginTop: '2px'
                                  }}
                                >
                                  <Phone size={11} />
                                  <span>{indent.managerMobile || indent.driverMobile}</span>
                                </a>
                              ) : (
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>-</span>
                              )}
                            </td>

                            <td>
                              <div style={{ fontWeight: '800', fontSize: '13.5px', color: '#b45309' }}>
                                {indent.hsdGiven || indent.hsdReq || 0} L
                              </div>
                              <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#059669' }}>
                                ₹ {Number(indent.hsdAmt || ((indent.hsdGiven || indent.hsdReq || 0) * (indent.ppu || effectivePump?.ppuDiesel || 89.50))).toLocaleString('en-IN')}
                              </div>
                            </td>

                            <td>
                              <div style={{ fontWeight: '700', fontSize: '12.5px', color: '#4f46e5' }}>
                                {indent.ureaBuckets || 0} Bucket(s)
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                ₹ {Number(indent.ureaAmount || ((indent.ureaBuckets || 0) * (indent.ureaPrice || effectivePump?.ureaPrice || 700))).toLocaleString('en-IN')}
                              </div>
                            </td>

                            <td>
                              <div style={{ fontWeight: '800', color: '#0f172a', fontSize: '13px' }}>
                                ₹ {Number(
                                  indent.totalBill ||
                                  (Number(indent.hsdAmt || ((indent.hsdGiven || indent.hsdReq || 0) * (indent.ppu || effectivePump?.ppuDiesel || 89.50))) +
                                    Number(indent.ureaAmount || ((indent.ureaBuckets || 0) * (indent.ureaPrice || effectivePump?.ureaPrice || 700))))
                                ).toLocaleString('en-IN')}
                              </div>
                              <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                                @ ₹{Number(indent.ppu || effectivePump?.ppuDiesel || 89.50).toFixed(2)}/L
                              </div>
                            </td>

                            <td>
                              <div style={{ fontWeight: '800', color: isAccepted ? '#059669' : 'var(--text-muted)', fontSize: '13px' }}>
                                {isAccepted
                                  ? `₹ ${Number(indent.dispensedAmount || indent.actualAmount || indent.hsdAmt || ((indent.hsdGiven || 0) * (indent.ppu || 89.50))).toLocaleString('en-IN')}`
                                  : 'Pending Pump'}
                              </div>
                            </td>

                            <td>
                              {isPending && (
                                <span className={`${styles.badge} ${styles.badgePending}`}>
                                  <Clock size={12} />
                                  <span>Pending Confirmation</span>
                                </span>
                              )}
                              {isAccepted && (
                                <div>
                                  <span className={`${styles.badge} ${styles.badgeAccepted}`}>
                                    <CheckCircle2 size={12} />
                                    <span>Accepted & Dispensed</span>
                                  </span>
                                  {indent.statusUpdatedAt && (
                                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                      Confirmed: {indent.statusUpdatedAt.slice(0, 10)}
                                    </div>
                                  )}
                                </div>
                              )}
                              {isRejected && (
                                <div>
                                  <span className={`${styles.badge} ${styles.badgeRejected}`}>
                                    <Ban size={12} />
                                    <span>Rejected</span>
                                  </span>
                                  {indent.rejectionReason && (
                                    <div style={{ fontSize: '11px', color: '#b91c1c', marginTop: '3px', maxWidth: '200px' }}>
                                      <strong>Reason:</strong> {indent.rejectionReason}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>

                            <td style={{ textAlign: 'center' }}>
                              {isPending && (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                  <button
                                    type="button"
                                    className={`${styles.actionBtn} ${styles.btnAccept}`}
                                    onClick={() => handleAccept(indent)}
                                    title="Accept & Confirm Fuel Dispensing"
                                  >
                                    <Check size={13} />
                                    <span>Accept</span>
                                  </button>

                                  <button
                                    type="button"
                                    className={`${styles.actionBtn} ${styles.btnReject}`}
                                    onClick={() => handleOpenRejectModal(indent)}
                                    title="Reject this Fuel Indent"
                                  >
                                    <Ban size={13} />
                                    <span>Reject</span>
                                  </button>
                                </div>
                              )}

                              {isAccepted && (
                                <button
                                  type="button"
                                  className={`${styles.actionBtn} ${styles.btnSlip}`}
                                  onClick={() => setViewingSlip(indent)}
                                  title="View / Print Fuel Dispensing Slip"
                                >
                                  <Printer size={13} />
                                  <span>Print Slip</span>
                                </button>
                              )}

                              {isRejected && (
                                <button
                                  type="button"
                                  className={styles.filterBtn}
                                  onClick={() => handleAccept(indent)}
                                  title="Re-open & Accept"
                                  style={{ fontSize: '11px', padding: '4px 8px' }}
                                >
                                  Re-Open
                                </button>
                              )}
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
        </>
      )}

      {/* TAB 2: OUTLET PROFILE & RATES EDITING VIEW */}
      {activeTab === 'profile' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Card: Petrol Pump Price Change Alert & Approval Desk (Images 3 & 4) */}
          <div style={{
            background: 'var(--bg-surface, #ffffff)',
            borderRadius: '12px',
            border: '1.5px solid #0284c7',
            padding: '20px 24px',
            boxShadow: 'var(--shadow-sm)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={18} color="#0284c7" />
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                    Petrol Pump Price Change Alert & Approval Desk (Images 3 & 4)
                  </h3>
                </div>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  Submit price updates &bull; Super Admin receives alert &bull; Current price active in billing until Admin approval &bull; Historical supply retains past price
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPriceRevisionForm({
                    newDiesel: effectivePump?.ppuDiesel || '',
                    newUrea: effectivePump?.ureaPrice || '',
                    effectiveDate: new Date().toISOString().slice(0, 10),
                    reason: ''
                  });
                  setIsPriceRevisionModalOpen(true);
                }}
                style={{
                  background: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Plus size={14} />
                <span>+ Submit Price Revision</span>
              </button>
            </div>

            {/* Table of Revisions for this pump */}
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Vendor / Outlet</th>
                    <th>Previous Diesel (₹)</th>
                    <th>New Diesel Price (₹)</th>
                    <th>Previous Urea (₹)</th>
                    <th>New Urea Price (₹)</th>
                    <th>Changed By</th>
                    <th>Change Date</th>
                    <th>Admin Approval Status</th>
                  </tr>
                </thead>
                <tbody>
                  {priceRevisions.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                        No price revisions submitted yet. Current rates active in system.
                      </td>
                    </tr>
                  ) : (
                    priceRevisions.map(rev => (
                      <tr key={rev.id}>
                        <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{rev.vendor}</td>
                        <td>₹ {Number(rev.prevDiesel).toFixed(2)}</td>
                        <td style={{ fontWeight: '800', color: '#0284c7' }}>₹ {Number(rev.newDiesel).toFixed(2)}</td>
                        <td>₹ {Number(rev.prevUrea).toFixed(2)}</td>
                        <td style={{ fontWeight: '800', color: '#0284c7' }}>₹ {Number(rev.newUrea).toFixed(2)}</td>
                        <td style={{ fontSize: '12px' }}>{rev.changedBy}</td>
                        <td style={{ fontSize: '12px' }}>{rev.changeDate}</td>
                        <td>
                          <span className={`${styles.statusPill} ${rev.status === 'Approved' ? styles.statusSuccess :
                              rev.status === 'Rejected' ? styles.statusDanger : styles.statusWarning
                            }`}>
                            {rev.status === 'Approved' && <CheckCircle2 size={12} />}
                            {rev.status === 'Pending Admin Approval' && <Clock size={12} />}
                            <span>{rev.status}</span>
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className={styles.profileCard}>
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: '800' }}>
                Petrol Pump Profile & Unit Fuel/Urea Rates
              </h2>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                Update your outlet operating rates and DEF urea stock availability. Changes are instantly reflected in Super Admin dispatch generation.
              </p>
            </div>

            {/* Section 1: Fuel & Urea Price Configuration */}
            <div className={styles.profileSection} style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
              <div className={styles.profileSectionHeader} style={{ color: '#b45309' }}>
                <Tag size={17} color="#b45309" />
                <span>1. Current Price Per Unit (PPU) & DEF Urea Availability *</span>
              </div>

              <div className={styles.formGrid3}>
                <div className={styles.formGroup}>
                  <label style={{ color: '#b45309' }}>Diesel (HSD) Price Per Litre (₹/L) *</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 89.50"
                    className={styles.formInput}
                    value={profileFormData.ppuDiesel}
                    onChange={(e) => setProfileFormData({ ...profileFormData, ppuDiesel: sanitizeNumericInput(e.target.value) })}
                    required
                    style={{ fontWeight: '800', color: '#b45309', fontSize: '15px' }}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Petrol (MS) Price Per Litre (₹/L)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 95.20"
                    className={styles.formInput}
                    value={profileFormData.ppuPetrol}
                    onChange={(e) => setProfileFormData({ ...profileFormData, ppuPetrol: sanitizeNumericInput(e.target.value) })}
                    style={{ fontWeight: '700' }}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Urea (DEF) Stock Availability *</label>
                  <select
                    className={styles.formInput}
                    value={profileFormData.ureaAvailable ? 'Available' : 'Out of Stock'}
                    onChange={(e) => setProfileFormData({ ...profileFormData, ureaAvailable: e.target.value === 'Available' })}
                    style={{ fontWeight: '800', color: profileFormData.ureaAvailable ? '#15803d' : '#b91c1c' }}
                  >
                    <option value="Available">✓ In Stock & Available for TTs</option>
                    <option value="Out of Stock">✕ Out of Stock / Unavailable</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Urea Price Per Bucket (₹) *</label>
                  <input
                    type="number"
                    placeholder="e.g. 700"
                    className={styles.formInput}
                    value={profileFormData.ureaPrice}
                    onChange={(e) => setProfileFormData({ ...profileFormData, ureaPrice: sanitizeNumericInput(e.target.value) })}
                    disabled={!profileFormData.ureaAvailable}
                    style={{ fontWeight: '700', color: '#0284c7' }}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Outlet Identity & Manager Contact */}
            <div className={styles.profileSection}>
              <div className={styles.profileSectionHeader}>
                <Store size={17} color="#0284c7" />
                <span>2. Station Details & Operating Contact</span>
              </div>

              <div className={styles.formGrid2}>
                <div className={styles.formGroup}>
                  <label>Petrol Pump Outlet Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.name}
                    onChange={(e) => setProfileFormData({ ...profileFormData, name: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Outlet Code / Terminal Station Code</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.code}
                    onChange={(e) => setProfileFormData({ ...profileFormData, code: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Station Manager / Contact Person *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.contactPerson}
                    onChange={(e) => setProfileFormData({ ...profileFormData, contactPerson: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Mobile Number *</label>
                  <input
                    type="tel"
                    className={styles.formInput}
                    value={profileFormData.mobile}
                    onChange={(e) => setProfileFormData({ ...profileFormData, mobile: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Alternate Landline / Station Phone</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.altPhone}
                    onChange={(e) => setProfileFormData({ ...profileFormData, altPhone: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Email Address</label>
                  <input
                    type="email"
                    className={styles.formInput}
                    value={profileFormData.email}
                    onChange={(e) => setProfileFormData({ ...profileFormData, email: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>GSTIN / Tax Registration</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.gstn}
                    onChange={(e) => setProfileFormData({ ...profileFormData, gstn: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Physical Address */}
            <div className={styles.profileSection}>
              <div className={styles.profileSectionHeader}>
                <MapPin size={17} color="#0284c7" />
                <span>3. Station Location & Highway Address</span>
              </div>

              <div className={styles.formGroup}>
                <label>Full Highway / Terminal Address *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={profileFormData.address}
                  onChange={(e) => setProfileFormData({ ...profileFormData, address: e.target.value })}
                  required
                />
              </div>

              <div className={styles.formGrid3} style={{ marginTop: '12px' }}>
                <div className={styles.formGroup}>
                  <label>City / District</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.city}
                    onChange={(e) => setProfileFormData({ ...profileFormData, city: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>State</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.state}
                    onChange={(e) => setProfileFormData({ ...profileFormData, state: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Pincode</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={profileFormData.pincode}
                    onChange={(e) => setProfileFormData({ ...profileFormData, pincode: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
              {isSubmitting ? <ButtonSpinner size={16} /> : <Save size={16} />}
              <span>{isSubmitting ? 'Saving Outlet Rates...' : 'Save & Synchronize Outlet Profile & Rates'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Modal: Submit Petrol Pump Price Revision (Images 3 & 4) */}
      {isPriceRevisionModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '520px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: '#e0f2fe', color: '#0284c7', padding: '8px', borderRadius: '10px' }}>
                  <Fuel size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                    Submit Fuel / Urea Price Revision
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                    Outlet: <strong>{effectivePump?.name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setIsPriceRevisionModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitPriceRevision}>
              <div className={styles.modalBody}>
                {/* Rule Notice Box strictly matching Image 3 & 4 */}
                <div style={{
                  background: '#f8fafc',
                  border: '1.5px solid #0284c7',
                  borderRadius: '10px',
                  padding: '12px 16px'
                }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#0284c7', marginBottom: '4px' }}>
                    Price Revision Protocol & Rules (Images 3 & 4):
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                    <li>Pump vendor submits new price in pump portal.</li>
                    <li>Super Admin receives real-time notification alert.</li>
                    <li>Old price remains active in billing; new price marked Pending.</li>
                    <li>Super Admin approves new price from Approval Desk.</li>
                    <li>Approved price becomes effective for upcoming supplies.</li>
                    <li>Historical transactions retain actual price at time of supply.</li>
                  </ul>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      Previous Diesel Price
                    </label>
                    <input
                      type="text"
                      disabled
                      value={`₹ ${effectivePump?.ppuDiesel || 89.50}/L`}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        background: '#f1f5f9',
                        border: '1px solid var(--border-color)',
                        fontSize: '13.5px',
                        fontWeight: '700',
                        color: 'var(--text-muted)',
                        cursor: 'not-allowed'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#0284c7', display: 'block', marginBottom: '4px' }}>
                      New Diesel Price (₹/L) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="e.g. 89.75"
                      value={priceRevisionForm.newDiesel}
                      onChange={(e) => setPriceRevisionForm(prev => ({ ...prev, newDiesel: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid #0284c7',
                        fontSize: '14px',
                        fontWeight: '800',
                        color: '#0284c7'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      Previous Urea Price
                    </label>
                    <input
                      type="text"
                      disabled
                      value={`₹ ${effectivePump?.ureaPrice || 700}/Bucket`}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        background: '#f1f5f9',
                        border: '1px solid var(--border-color)',
                        fontSize: '13.5px',
                        fontWeight: '700',
                        color: 'var(--text-muted)',
                        cursor: 'not-allowed'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#059669', display: 'block', marginBottom: '4px' }}>
                      New Urea Price (₹/Bucket)
                    </label>
                    <input
                      type="number"
                      step="1"
                      placeholder="e.g. 720"
                      value={priceRevisionForm.newUrea}
                      onChange={(e) => setPriceRevisionForm(prev => ({ ...prev, newUrea: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid #10b981',
                        fontSize: '14px',
                        fontWeight: '800',
                        color: '#059669'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-primary)', display: 'block', marginBottom: '4px' }}>
                    Effective Date
                  </label>
                  <input
                    type="date"
                    value={priceRevisionForm.effectiveDate}
                    onChange={(e) => setPriceRevisionForm(prev => ({ ...prev, effectiveDate: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      fontSize: '13px',
                      fontWeight: '700'
                    }}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.filterBtn}
                  onClick={() => setIsPriceRevisionModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !priceRevisionForm.newDiesel}
                  className={styles.saveBtn}
                  style={{ width: 'auto', padding: '9px 20px', margin: 0 }}
                >
                  {isSubmitting ? <ButtonSpinner size={14} /> : <Check size={14} />}
                  <span>Submit for Admin Approval</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 1: Reject Fuel Indent (with required reason) */}
      {rejectingIndent && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  background: '#fef2f2',
                  color: '#dc2626',
                  padding: '8px',
                  borderRadius: '10px'
                }}>
                  <Ban size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#dc2626' }}>
                    Reject Fuel Indent #{rejectingIndent.invoiceNo}
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Vehicle: <strong>{rejectingIndent.ttNumber}</strong> &bull; Requested: <strong>{rejectingIndent.hsdGiven} Litres</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setRejectingIndent(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '12px 14px', borderRadius: '8px' }}>
                <div style={{ fontSize: '13px', fontWeight: '700', color: '#991b1b', marginBottom: '3px' }}>
                  Please specify the reason for rejecting this fuel dispensing indent
                </div>
                <div style={{ fontSize: '12px', color: '#b91c1c' }}>
                  The Super Administrator and Fleet Supervisor will see this rejection reason on the TT Loading live dispatch table.
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--text-primary)', display: 'block', marginBottom: '8px' }}>
                  Quick Reason Presets:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px' }}>
                  {REJECTION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`${styles.reasonPreset} ${selectedPreset === preset ? styles.reasonPresetActive : ''}`}
                      onClick={() => {
                        setSelectedPreset(preset);
                        setRejectionReason(preset);
                      }}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--text-primary)', display: 'block', marginBottom: '6px' }}>
                  Detailed Reason / Comments *:
                </label>
                <textarea
                  className={styles.searchBox}
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '13px',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Enter specific explanation for why this indent cannot be filled..."
                  required
                />
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.filterBtn}
                onClick={() => setRejectingIndent(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.btnReject}`}
                onClick={handleConfirmReject}
                disabled={isSubmitting || !rejectionReason.trim()}
              >
                {isSubmitting ? <ButtonSpinner size={14} /> : <Ban size={14} />}
                <span>{isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Printable Fuel Dispensing Slip */}
      {viewingSlip && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Printer size={18} color="#0284c7" />
                <h2 style={{ margin: 0 }}>Fuel Dispensing Receipt Slip</h2>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setViewingSlip(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.slipPaper} id="printableFuelSlip">
                <div className={styles.slipHeader}>
                  <div style={{ fontSize: '16px', fontWeight: '800' }}>
                    {effectivePump?.name || viewingSlip.fuelPumpName || 'PETROL PUMP OUTLET'}
                  </div>
                  <div style={{ fontSize: '11px', marginTop: '3px' }}>
                    {effectivePump?.address || 'Terminal Fuel Station'}
                  </div>
                  <div style={{ fontSize: '11px', marginTop: '2px' }}>
                    GST: {effectivePump?.gstn || '21AABCI4492K1Z8'}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: '700', marginTop: '6px', color: '#15803d' }}>
                    *** HSD FUEL DISPENSING SLIP ***
                  </div>
                </div>

                <div className={styles.slipLine}>
                  <span>DISPATCH INVOICE:</span>
                  <strong>{viewingSlip.invoiceNo}</strong>
                </div>
                <div className={styles.slipLine}>
                  <span>DISPENSE DATE:</span>
                  <span>{viewingSlip.loadingDate || new Date().toISOString().slice(0, 10)}</span>
                </div>
                <div className={styles.slipLine}>
                  <span>VEHICLE (TT NO):</span>
                  <strong>{viewingSlip.ttNumber}</strong>
                </div>
                <div className={styles.slipLine}>
                  <span>DRIVER NAME:</span>
                  <span>{viewingSlip.driverName || 'N/A'}</span>
                </div>
                <div className={styles.slipLine}>
                  <span>DRIVER MOBILE:</span>
                  <span>{viewingSlip.driverMobile || 'N/A'}</span>
                </div>
                <div className={styles.slipLine}>
                  <span>OPERATING OMC:</span>
                  <span>{viewingSlip.company}</span>
                </div>

                <div style={{ borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />

                <div className={styles.slipLine}>
                  <span>FUEL TYPE:</span>
                  <strong>DIESEL (HSD)</strong>
                </div>
                <div className={styles.slipLine}>
                  <span>QUANTITY (LTR):</span>
                  <strong style={{ fontSize: '15px' }}>{viewingSlip.hsdGiven} L</strong>
                </div>
                <div className={styles.slipLine}>
                  <span>PRICE PER UNIT (PPU):</span>
                  <span>₹ {Number(viewingSlip.ppu || effectivePump?.ppuDiesel || 89.50).toFixed(2)} / L</span>
                </div>

                {viewingSlip.ureaBuckets > 0 && (
                  <div className={styles.slipLine}>
                    <span>DEF UREA:</span>
                    <span>{viewingSlip.ureaBuckets} Buckets (₹ {viewingSlip.ureaAmount || 700})</span>
                  </div>
                )}

                <div className={styles.slipTotal}>
                  <span>TOTAL AMOUNT:</span>
                  <span>₹ {Number(viewingSlip.hsdAmt || (viewingSlip.hsdGiven * (viewingSlip.ppu || 89.50))).toLocaleString('en-IN')}</span>
                </div>

                <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                  <div style={{ textAlign: 'center' }}>
                    <div>____________________</div>
                    <div style={{ marginTop: '4px' }}>Driver Signature</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div>____________________</div>
                    <div style={{ marginTop: '4px' }}>Pump Operator / Stamp</div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.filterBtn}
                onClick={() => setViewingSlip(null)}
              >
                Close
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.btnSlip}`}
                onClick={() => {
                  window.print();
                }}
              >
                <Printer size={14} />
                <span>Print Official Slip</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

