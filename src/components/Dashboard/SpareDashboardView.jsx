import React, { useState, useEffect, useMemo } from 'react';
import styles from './SpareDashboardView.module.css';
import { spareService } from '../../services/spareService';
import { ttService } from '../../services/ttService';
import { workAllocationService } from '../../services/workAllocationService';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Package,
  Truck,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertCircle,
  MapPin,
  Phone,
  User,
  Printer,
  FileText,
  Edit2,
  Trash2,
  ArrowLeft,
  X,
  Layers,
  ShieldCheck,
  Building,
  Image as ImageIcon,
  UploadCloud,
  Eye,
  Download
} from 'lucide-react';
import { PortalProfileView } from '../Portals/PortalProfileView';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';

export const SpareDashboardView = ({ currentUser, spareContext, onBackToAdmin }) => {
  const effectiveVendor = spareContext || (currentUser?.role === 'Spare' ? currentUser : null);
  const vendorId = effectiveVendor?.id || effectiveVendor?.userId || 'usr_kalinga_spares';
  const vendorName = effectiveVendor?.name || 'Kalinga Auto Spares & Bearing Depot';
  const isSuperAdminInspection = Boolean(spareContext);

  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_spare_dash') || 'sales');

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_spare_dash', activeTab);
  }, [activeTab]);

  const [metrics, setMetrics] = useState({
    totalBills: 0,
    totalBilling: 0,
    pendingPayment: 0,
    passedBilling: 0,
    paidBilling: 0
  });

  const [sales, setSales] = useState([]);
  const [assignedRequisitions, setAssignedRequisitions] = useState([]);
  const [updatingRequisition, setUpdatingRequisition] = useState(null);
  const [requisitionModalData, setRequisitionModalData] = useState({
    spareCost: '',
    spareBillNo: '',
    spareStatus: 'Parts Collected & Billed',
    spareRemarks: ''
  });

  const [activeTTs, setActiveTTs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [spareFromDate, setSpareFromDate] = useState('');
  const [spareToDate, setSpareToDate] = useState('');

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [formData, setFormData] = useState({
    billNo: '',
    date: new Date().toISOString().split('T')[0],
    ttNumber: '',
    manager: 'Sunil Kumar Behera (Fleet Manager)',
    items: [
      { id: 1, partName: '', qty: '', unit: 'Nos', rate: '', amount: '' }
    ],
    description: '',
    amount: '',
    billPhoto: null,
    status: 'Pending Passing',
    remarks: ''
  });

  // Photo Viewer Modal
  const [viewingPhoto, setViewingPhoto] = useState(null);

  // Print Slip Modal State
  const [viewingSlip, setViewingSlip] = useState(null);
  const [storeProfile, setStoreProfile] = useState(null);

  useEffect(() => {
    loadData();
    loadTTs();
  }, [vendorId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fetchedSales, fetchedMetrics, fetchedRequisitions, fetchedProfile] = await Promise.all([
        spareService.listSpareSales({ vendorId }),
        spareService.getSpareMetrics(vendorId),
        workAllocationService.getWorkAllocationsForSpare(effectiveVendor || vendorId),
        spareService.getSpareVendor(vendorId).catch(() => null)
      ]);
      setSales(fetchedSales || []);
      setMetrics(fetchedMetrics || {
        totalBills: 0,
        totalBilling: 0,
        pendingPayment: 0,
        passedBilling: 0,
        paidBilling: 0
      });
      setAssignedRequisitions(fetchedRequisitions || []);
      setStoreProfile(fetchedProfile || null);
    } catch (e) {
      console.error('Error loading spare dashboard data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const isGstRegistered = Boolean(storeProfile?.gstn && storeProfile.gstn.trim());

  const handleOpenRequisitionUpdate = (req) => {
    setUpdatingRequisition(req);

    // Prepare items with pricing
    let items = [];
    if (Array.isArray(req.spareItems) && req.spareItems.length > 0) {
      items = req.spareItems.map((it, idx) => ({
        id: it.id || idx + 1,
        partName: it.partName || it.name || '',
        qty: it.qty || 1,
        unit: it.unit || 'Nos',
        rate: it.rate !== undefined && it.rate !== '' ? it.rate : '',
        amount: it.amount !== undefined && it.amount !== '' ? it.amount : ''
      }));
    } else if (req.sparePartRequired) {
      items = [
        {
          id: 1,
          partName: req.sparePartRequired,
          qty: req.spareQty || 1,
          unit: req.spareUnit || 'Nos',
          rate: req.spareCost && req.spareQty ? Math.round(Number(req.spareCost) / Number(req.spareQty)) : '',
          amount: req.spareCost || ''
        }
      ];
    } else {
      items = [
        { id: 1, partName: 'Replacement Part', qty: '', unit: 'Nos', rate: '', amount: req.spareCost || '' }
      ];
    }

    // Compute initial total from items
    const initialTotal = items.reduce((sum, it) => {
      const lineAmt = it.amount !== '' && !isNaN(Number(it.amount))
        ? Number(it.amount)
        : (Number(it.qty || 1) * Number(it.rate || 0));
      return sum + lineAmt;
    }, 0);

    const costValue = initialTotal > 0 ? String(initialTotal) : (req.spareCost ? String(req.spareCost) : '');

    setRequisitionModalData({
      spareCost: costValue,
      items: items,
      spareBillNo: req.spareBillNo || `SPR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      spareStatus: req.spareStatus || 'Parts Collected & Billed',
      spareRemarks: req.spareRemarks || ''
    });
  };

  const handleUpdateRequisitionItem = (index, field, value) => {
    setRequisitionModalData(prev => {
      const updatedItems = [...prev.items];
      const item = { ...updatedItems[index], [field]: value };

      if (field === 'rate') {
        const r = Number(value || 0);
        const q = Number(item.qty || 1);
        if (value !== '') {
          item.amount = r > 0 ? String(Math.round(r * q)) : '';
        }
      }

      if (field === 'amount') {
        const a = Number(value || 0);
        const q = Number(item.qty || 1);
        if (value !== '' && q > 0) {
          item.rate = a > 0 ? String(Math.round((a / q) * 100) / 100) : '';
        }
      }

      updatedItems[index] = item;

      // Recalculate total sum
      const totalCost = updatedItems.reduce((sum, it) => {
        const lineAmt = it.amount !== '' && !isNaN(Number(it.amount))
          ? Number(it.amount)
          : (Number(it.qty || 1) * Number(it.rate || 0));
        return sum + lineAmt;
      }, 0);

      return {
        ...prev,
        items: updatedItems,
        spareCost: totalCost > 0 ? String(totalCost) : ''
      };
    });
  };

  const handleAddRequisitionItem = () => {
    setRequisitionModalData(prev => ({
      ...prev,
      items: [
        ...prev.items,
        { id: Date.now() + Math.random(), partName: '', qty: '', unit: 'Nos', rate: '', amount: '' }
      ]
    }));
  };

  const handleRemoveRequisitionItem = (index) => {
    setRequisitionModalData(prev => {
      const updated = prev.items.filter((_, i) => i !== index);
      const totalCost = updated.reduce((sum, it) => {
        const lineAmt = it.amount !== '' && !isNaN(Number(it.amount))
          ? Number(it.amount)
          : (Number(it.qty || 1) * Number(it.rate || 0));
        return sum + lineAmt;
      }, 0);
      return {
        ...prev,
        items: updated,
        spareCost: totalCost > 0 ? String(totalCost) : ''
      };
    });
  };

  const handleSubmitRequisitionUpdate = async (e) => {
    e.preventDefault();
    if (!updatingRequisition) return;
    setIsSubmitting(true);
    try {
      const cost = Number(requisitionModalData.spareCost || 0);
      await workAllocationService.updateSpareStatus(
        updatingRequisition.id,
        requisitionModalData.spareStatus,
        cost,
        requisitionModalData.spareBillNo,
        requisitionModalData.spareRemarks,
        requisitionModalData.items
      );
      if (requisitionModalData.spareStatus === 'Parts Collected & Billed') {
        alert(`✓ Spare parts for ${updatingRequisition.ttNumber} billed and issued to fleet!\nTotal Bill Amount: ₹${cost.toLocaleString('en-IN')}.\nFleet Supervisor has been notified in real time.`);
      } else {
        alert(`Requisition status updated for ${updatingRequisition.ttNumber}.`);
      }
      setUpdatingRequisition(null);
      await loadData();
    } catch (err) {
      alert(`Failed to update spare requisition: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadTTs = async () => {
    try {
      const list = await ttService.listTTs();
      setActiveTTs(list || []);
    } catch (e) {
      console.warn('Could not load TTs for spare dropdown:', e);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingSale(null);
    const defaultTT = activeTTs[0]?.ttNumber || '';
    setFormData({
      billNo: `SPR-${new Date().getFullYear()}-${String(sales.length + 101).padStart(3, '0')}`,
      date: new Date().toISOString().split('T')[0],
      ttNumber: defaultTT,
      manager: 'Sunil Kumar Behera (Fleet Manager)',
      items: [
        { id: Date.now(), partName: '', qty: '', unit: 'Nos', rate: '', amount: '' }
      ],
      description: '',
      amount: '',
      billPhoto: null,
      status: 'Pending Passing',
      remarks: ''
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sale) => {
    setEditingSale(sale);
    // Parse items from sale or convert single item
    let initialItems = [];
    if (Array.isArray(sale.items) && sale.items.length > 0) {
      initialItems = sale.items.map((it, idx) => ({
        id: it.id || idx + 1,
        partName: it.partName || it.name || it.description || '',
        qty: it.qty || it.quantity || 1,
        unit: it.unit || 'Nos',
        rate: it.rate !== undefined && it.rate !== '' ? it.rate : (it.amount ? Math.round(Number(it.amount) / (it.qty || 1)) : ''),
        amount: it.amount !== undefined && it.amount !== '' ? it.amount : ''
      }));
    } else {
      // Legacy single-item bill fallback
      const totalAmt = sale.amount !== undefined ? sale.amount : (sale.totalAmount || '');
      initialItems = [
        {
          id: 1,
          partName: sale.description || sale.partName || '',
          qty: sale.quantity || 1,
          unit: sale.unit || 'Nos',
          rate: totalAmt ? Math.round(Number(totalAmt) / (sale.quantity || 1)) : '',
          amount: totalAmt
        }
      ];
    }

    setFormData({
      billNo: sale.billNo || sale.slipNo || '',
      date: sale.date || new Date().toISOString().split('T')[0],
      ttNumber: sale.ttNumber || '',
      manager: sale.manager || 'Sunil Kumar Behera (Fleet Manager)',
      items: initialItems,
      description: sale.description || sale.partName || '',
      amount: sale.amount !== undefined ? sale.amount : (sale.totalAmount || ''),
      billPhoto: sale.billPhoto || null,
      status: sale.status || 'Pending Passing',
      remarks: sale.remarks || ''
    });
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [
        ...prev.items,
        { id: Date.now() + Math.random(), partName: '', qty: '', unit: 'Nos', rate: '', amount: '' }
      ]
    }));
  };

  const handleRemoveItem = (index) => {
    setFormData(prev => {
      const updated = prev.items.filter((_, i) => i !== index);
      const totalAmount = updated.reduce((sum, it) => {
        const val = it.amount !== '' && !isNaN(Number(it.amount))
          ? Number(it.amount)
          : (Number(it.qty || 0) * Number(it.rate || 0));
        return sum + val;
      }, 0);
      const autoDesc = updated.filter(it => it.partName && it.partName.trim()).map(it => `${it.partName.trim()} (${it.qty} ${it.unit || 'Nos'})`).join(', ');
      return {
        ...prev,
        items: updated.length ? updated : [{ id: 1, partName: '', qty: '', unit: 'Nos', rate: '', amount: '' }],
        amount: totalAmount > 0 ? String(totalAmount) : prev.amount,
        description: autoDesc || prev.description
      };
    });
  };

  const handleUpdateItem = (index, field, value) => {
    setFormData(prev => {
      const updatedItems = [...prev.items];
      const item = { ...updatedItems[index], [field]: value };

      if (field === 'qty' || field === 'rate') {
        const q = field === 'qty' ? Number(value || 0) : Number(item.qty || 0);
        const r = field === 'rate' ? Number(value || 0) : Number(item.rate || 0);
        if (q > 0 && r > 0) {
          item.amount = String(q * r);
        }
      }

      updatedItems[index] = item;

      const totalAmount = updatedItems.reduce((sum, it) => {
        const lineAmt = it.amount !== '' && !isNaN(Number(it.amount))
          ? Number(it.amount)
          : (Number(it.qty || 0) * Number(it.rate || 0));
        return sum + lineAmt;
      }, 0);

      const autoDesc = updatedItems
        .filter(it => it.partName && it.partName.trim())
        .map(it => `${it.partName.trim()} (${it.qty} ${it.unit || 'Nos'}${it.rate ? ` @ ₹${it.rate}` : ''})`)
        .join(', ');

      return {
        ...prev,
        items: updatedItems,
        amount: totalAmount > 0 ? String(totalAmount) : prev.amount,
        description: autoDesc || prev.description
      };
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      setFormData(prev => ({
        ...prev,
        billPhoto: {
          name: file.name,
          size: `${(file.size / 1024).toFixed(0)} KB`,
          type: file.type,
          uploadDate: new Date().toISOString().split('T')[0],
          previewUrl: previewUrl,
          status: 'Uploaded'
        }
      }));
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.billNo || !formData.billNo.trim()) {
      alert('Mandatory Bill Number is required.');
      return;
    }
    if (!formData.ttNumber || !formData.ttNumber.trim()) {
      alert('Vehicle (TT No.) is required.');
      return;
    }

    const validItems = formData.items.filter(it => it.partName && it.partName.trim());
    if (validItems.length === 0 && (!formData.description || !formData.description.trim())) {
      alert('Please enter at least one spare part item description.');
      return;
    }

    if (!formData.amount || Number(formData.amount) <= 0) {
      alert('Valid Bill Amount (₹) is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const computedDescription = formData.description && formData.description.trim()
        ? formData.description
        : validItems.map(it => `${it.partName} (${it.qty} ${it.unit || 'Nos'})`).join(', ');

      const payload = {
        ...formData,
        description: computedDescription,
        items: validItems.length > 0 ? validItems : [{ partName: computedDescription, qty: 1, unit: 'Nos', amount: Number(formData.amount) }],
        vendorId,
        vendorName,
        totalAmount: Number(formData.amount),
        slipNo: formData.billNo
      };

      if (editingSale) {
        await spareService.updateSpareSale(editingSale.id, payload);
        alert('Spare Parts Bill updated successfully!');
      } else {
        await spareService.createSpareSale(payload);
        alert('New Spare Parts Bill Entry logged successfully!');
      }

      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSale = async (sale) => {
    const billName = sale.billNo || sale.slipNo || sale.id;
    if (window.confirm(`Are you sure you want to delete Bill ${billName}?`)) {
      try {
        await spareService.deleteSpareSale(sale.id);
        await loadData();
      } catch (err) {
        alert(`Delete failed: ${err.message}`);
      }
    }
  };

  // Filter sales
  const filteredSales = sales.filter(s => {
    if (spareFromDate || spareToDate) {
      if (!isDateInRange(s.date || s.createdAt, spareFromDate, spareToDate)) return false;
    }
    const st = s.status || (s.billingStatus === 'Paid' ? 'Paid' : s.billingStatus === 'Billed' ? 'Passed by Admin' : 'Pending Passing');
    if (statusFilter !== 'All' && st !== statusFilter) return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (s.billNo || '').toLowerCase().includes(q) ||
      (s.slipNo || '').toLowerCase().includes(q) ||
      (s.ttNumber || '').toLowerCase().includes(q) ||
      (s.manager || '').toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q) ||
      (s.partName || '').toLowerCase().includes(q)
    );
  });

  // Calculate Running Balance across records (Accounts Ledger format)
  const salesWithRunningBalance = useMemo(() => {
    let cumulative = 0;
    return filteredSales.map((s, idx) => {
      const amt = Number(s.amount !== undefined ? s.amount : s.totalAmount || 0);
      const isPaid = s.status === 'Paid' || s.billingStatus === 'Paid';
      if (!isPaid) {
        cumulative += amt;
      }
      return {
        ...s,
        rowSrNo: idx + 1,
        numericAmount: amt,
        runningBalance: cumulative
      };
    });
  }, [filteredSales]);

  return (
    <div className={styles.dashboard}>
      {/* Super Admin Inspection Mode Banner */}
      {isSuperAdminInspection && (
        <div className={styles.inspectionBanner}>
          <div className={styles.inspectionInfo}>
            <ShieldCheck size={22} />
            <div>
              <strong>Super Admin Inspection Mode</strong>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>
                Inspecting real-time spare parts bills submitted by <strong>{vendorName}</strong>
              </div>
            </div>
          </div>
          {onBackToAdmin && (
            <button type="button" className={styles.backBtn} onClick={onBackToAdmin}>
              <ArrowLeft size={15} />
              <span>Back to Spares List</span>
            </button>
          )}
        </div>
      )}

      {/* Spare Depot Header Card */}
      <div className={styles.headerCard}>
        <div className={styles.headerMeta}>
          <div className={styles.headerIcon}>
            <Package size={28} />
          </div>
          <div className={styles.titleArea}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1>{vendorName}</h1>
              <span className={styles.statusActive}>Active Depot</span>
            </div>
            <div className={styles.metaTags}>
              <span className={styles.metaTag}>
                <MapPin size={14} style={{ color: '#4f46e5' }} />
                <span>{effectiveVendor?.address || 'Commercial Gate 2, Paradip Port Road'}</span>
              </span>
              <span className={styles.metaTag}>
                <User size={14} style={{ color: '#4f46e5' }} />
                <span>Contact: {effectiveVendor?.contactPerson || 'Authorized Supplier'}</span>
              </span>
              <span className={styles.metaTag}>
                <Phone size={14} style={{ color: '#4f46e5' }} />
                <span>Ph: {effectiveVendor?.mobile || '9937012345'}</span>
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className={styles.tabPillGroup}>
            <button
              type="button"
              className={`${styles.tabPill} ${activeTab === 'sales' ? styles.tabPillActive : ''}`}
              onClick={() => setActiveTab('sales')}
            >
              <Package size={14} />
              <span>Bills & Spares ({sales.length})</span>
            </button>
            <button
              type="button"
              className={`${styles.tabPill} ${activeTab === 'profile' ? styles.tabPillActive : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <Building size={14} />
              <span>Store Profile & KYC</span>
            </button>
          </div>

          {activeTab === 'sales' && (
            <button type="button" className={styles.primaryBtn} onClick={handleOpenCreateModal}>
              <Plus size={16} />
              <span>+ Add Bill Entry</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'profile' ? (
        <PortalProfileView
          portalType="spare"
          currentUser={currentUser}
          vendorContext={effectiveVendor}
          onBackToAdmin={onBackToAdmin}
          onNavigateToDashboard={() => setActiveTab('sales')}
        />
      ) : (
        <>
          {/* KPI Cards Row - Simple, Clean English */}
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Bills Logged</span>
                <span className={styles.statValue}>{sales.length} Bills</span>
                <span className={styles.statSub}>Overall spare invoices</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
                <Package size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Pending Passing</span>
                <span className={styles.statValue} style={{ color: '#d97706' }}>
                  ₹ {(metrics.pendingPayment || 0).toLocaleString('en-IN')}
                </span>
                <span className={styles.statSub}>Awaiting admin verification</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#fef3c7', color: '#d97706' }}>
                <Clock size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Passed / Approved Credit</span>
                <span className={styles.statValue} style={{ color: '#16a34a' }}>
                  ₹ {(metrics.passedBilling || 0).toLocaleString('en-IN')}
                </span>
                <span className={styles.statSub}>Added to ledger credit</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#dcfce7', color: '#16a34a' }}>
                <CheckCircle2 size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Spares Billing</span>
                <span className={styles.statValue} style={{ color: '#059669' }}>
                  ₹ {(metrics.totalBilling || 0).toLocaleString('en-IN')}
                </span>
                <span className={styles.statSub}>Total parts supplied</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
                <DollarSign size={22} />
              </div>
            </div>
          </div>

          {/* Fleet Supervisor Spare Part Requisitions Panel */}
          <div className={styles.supervisorSection}>
            <div className={styles.supervisorHeader}>
              <div className={styles.supervisorTitleBox}>
                <div className={styles.supervisorIconBox}>
                  <Package size={20} />
                </div>
                <div>
                  <h2>Assigned TT Spare Requisitions from Fleet Supervisor</h2>
                  <div className={styles.supervisorSubtitle}>
                    Parts requisitioned by Fleet Supervisor for tanker vehicles. Update part invoice and pricing when collected by company driver.
                  </div>
                </div>
              </div>
              <span className={styles.allocBadgeCount}>
                <Layers size={14} />
                <span>{assignedRequisitions.length} Spare Requisitions</span>
              </span>
            </div>

            {assignedRequisitions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)', background: 'var(--bg-app)', borderRadius: '10px' }}>
                No active spare requisitions assigned to this store currently.
              </div>
            ) : (
              <div className={styles.allocCardsGrid}>
                {assignedRequisitions.map(req => {
                  const isBilled = req.spareStatus === 'Parts Collected & Billed';
                  return (
                    <div
                      key={req.id}
                      className={`${styles.allocCard} ${isBilled ? styles.allocCardDone : styles.allocCardProgress}`}
                    >
                      <div>
                        <div className={styles.allocCardTop}>
                          <div className={styles.allocTTNumber}>
                            <Truck size={16} />
                            <span>{req.ttNumber}</span>
                          </div>
                          <span className={styles.allocCompanyTag}>{req.company} • {req.capacityKL} KL</span>
                        </div>

                        <div className={styles.allocMetaRow}>
                          <span>Folder: <strong>{req.id}</strong></span>
                          <span>Date: {req.entryDate}</span>
                        </div>

                        {req.spareItems && req.spareItems.length > 0 ? (
                          <div style={{ marginTop: '8px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e0e7ff', padding: '8px 10px' }}>
                            <div style={{ fontSize: '11px', fontWeight: '800', color: '#4338ca', marginBottom: '6px', textTransform: 'uppercase', display: 'flex', justifyContent: 'space-between' }}>
                              <span>Requisitioned Parts List:</span>
                              <span>{req.spareItems.length} Items</span>
                            </div>
                            <table style={{ width: '100%', fontSize: '11.5px', borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ color: 'var(--text-secondary)', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                                  <th style={{ padding: '3px 4px', width: '22px' }}>#</th>
                                  <th style={{ padding: '3px 4px' }}>Item Description</th>
                                  <th style={{ padding: '3px 4px', textAlign: 'right' }}>Qty</th>
                                </tr>
                              </thead>
                              <tbody>
                                {req.spareItems.map((it, idx) => (
                                  <tr key={it.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={{ padding: '3px 4px', color: 'var(--text-muted)' }}>{idx + 1}</td>
                                    <td style={{ padding: '3px 4px', fontWeight: '600', color: 'var(--text-primary)' }}>{it.partName}</td>
                                    <td style={{ padding: '3px 4px', textAlign: 'right', fontWeight: '700', color: '#4338ca' }}>
                                      {it.qty} {it.unit || 'Nos'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className={styles.allocDesc}>
                            <strong style={{ display: 'block', fontSize: '11px', color: '#4f46e5', textTransform: 'uppercase', marginBottom: '2px' }}>
                              Required Spare Part & Quantity:
                            </strong>
                            <strong>{req.sparePartRequired}</strong> — {req.spareQty} {req.spareUnit}
                          </div>
                        )}

                        <div style={{ marginTop: '8px', fontSize: '11.5px', background: '#f8fafc', color: '#334155', padding: '6px 10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                          👤 <strong>Fleet Driver:</strong> {req.driverName || 'Assigned Driver'} ({req.driverMobile || 'Pickup Contact'})
                          <div style={{ fontSize: '11px', opacity: 0.85, marginTop: '2px' }}>
                            Assigned Garage: {req.currentGarageName}
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className={styles.allocMetaRow}>
                          <span>Supervisor: {req.supervisorName}</span>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: '700',
                            background: isBilled ? '#dcfce7' : '#e0e7ff',
                            color: isBilled ? '#15803d' : '#4338ca'
                          }}>
                            {req.spareStatus}
                          </span>
                        </div>

                        <div className={styles.allocFooter}>
                          <div className={styles.allocCostBox}>
                            <span className={styles.allocCostLabel}>Spare Bill Amount</span>
                            <span className={styles.allocCostValue}>
                              {req.spareCost > 0 ? `₹ ${req.spareCost.toLocaleString('en-IN')}` : '₹ 0 (Pending)'}
                            </span>
                            {req.spareBillNo && (
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Bill #{req.spareBillNo}</span>
                            )}
                          </div>

                          <button
                            type="button"
                            className={`${styles.allocActionBtn} ${isBilled ? styles.allocDoneBtn : ''}`}
                            onClick={() => handleOpenRequisitionUpdate(req)}
                          >
                            <Edit2 size={13} />
                            <span>{isBilled ? 'Edit Bill / Amount' : 'Issue Parts & Enter Bill'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Search & Filter Toolbar */}
          <div className={styles.tableToolbar} style={{ flexWrap: 'wrap', gap: '10px' }}>
            <div className={styles.searchBox}>
              <Search size={15} style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search Bill No, TT No, Manager, Spare Part..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <DateRangeFilter
              fromDate={spareFromDate}
              toDate={spareToDate}
              onFromChange={setSpareFromDate}
              onToChange={setSpareToDate}
            />

            <div className={styles.statusTabs}>
              {['All', 'Pending Passing', 'Passed by Admin', 'Paid'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  className={`${styles.tabBtn} ${statusFilter === tab ? styles.tabBtnActive : ''}`}
                  onClick={() => setStatusFilter(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Accounts Ledger Format: SR NO | DATE | VEHICLE NO | DESCRIPTION (CLICK TO VIEW FULL) | AMOUNT | BALANCE */}
          <div className={styles.tableCard}>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: '45px', textAlign: 'center' }}>SR NO</th>
                    <th>BILL NO</th>
                    <th>DATE</th>
                    <th>VEHICLE NO</th>
                    <th>DESCRIPTION (CLICK TO EXPAND)</th>
                    <th>AMOUNT (₹)</th>
                    <th>RUNNING BALANCE (₹)</th>
                    <th style={{ textAlign: 'center' }}>BILL PHOTO</th>
                    <th>STATUS</th>
                    <th style={{ textAlign: 'center' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <TableLoaderRow colSpan={10} message="Loading spare store bills & running balance..." />
                  ) : salesWithRunningBalance.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                        No spare parts bill records found. Click <strong>"+ Add Bill Entry"</strong> to record a parts bill.
                      </td>
                    </tr>
                  ) : (
                    salesWithRunningBalance.map((sale) => (
                      <tr key={sale.id || sale.rowSrNo}>
                        <td style={{ textAlign: 'center', fontWeight: '700', color: 'var(--text-secondary)' }}>
                          {sale.rowSrNo}
                        </td>
                        <td>
                          <strong style={{ color: '#4f46e5', fontSize: '13px' }}>
                            {sale.billNo || sale.slipNo || '-'}
                          </strong>
                          {(isGstRegistered || sale.gstApplied || sale.gstApplicable) && (
                            <span style={{ marginLeft: '6px', fontSize: '10px', background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac', padding: '1px 5px', borderRadius: '4px', fontWeight: '800' }}>
                              ✔ GST
                            </span>
                          )}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {sale.date || '-'}
                        </td>
                        <td>
                          <span style={{ fontWeight: '700', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Truck size={13} />
                            {sale.ttNumber}
                          </span>
                        </td>
                        <td>
                          <div
                            onClick={() => setViewingSlip(sale)}
                            style={{ cursor: 'pointer', maxWidth: '300px' }}
                            title="Click to view full parts & work breakdown"
                          >
                            <div style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--text-primary)' }}>
                              {sale.description || sale.partName || (sale.items ? sale.items.map(it => it.partName).join(', ') : 'Spare parts supply')}
                            </div>
                            <div style={{ marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {Array.isArray(sale.items) && sale.items.length > 0 && (
                                <span style={{ fontSize: '10.5px', background: '#e0e7ff', color: '#4338ca', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                                  {sale.items.length} Parts Breakdown
                                </span>
                              )}
                              <span style={{ fontSize: '11px', color: '#0284c7', textDecoration: 'underline', fontWeight: '700' }}>
                                Show Full 🔍
                              </span>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px', whiteSpace: 'nowrap' }}>
                          ₹ {Number(sale.numericAmount).toLocaleString('en-IN')}
                        </td>
                        <td style={{ fontWeight: '800', color: sale.status === 'Paid' || sale.billingStatus === 'Paid' ? '#10b981' : '#b45309', fontSize: '13.5px', whiteSpace: 'nowrap' }}>
                          ₹ {Number(sale.runningBalance).toLocaleString('en-IN')}
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '500' }}>
                            {sale.status === 'Paid' || sale.billingStatus === 'Paid' ? 'Paid / Cleared' : 'Net Outstanding'}
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                          {sale.billPhoto ? (
                            <button
                              type="button"
                              className={`${styles.photoBtn} ${styles.photoBtnHas}`}
                              onClick={() => setViewingPhoto({ ...sale, photo: sale.billPhoto })}
                              title="Click to view uploaded bill receipt"
                            >
                              <ImageIcon size={13} />
                              <span>View Bill</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={styles.photoBtn}
                              onClick={() => handleOpenEditModal(sale)}
                              title="Attach bill photo"
                            >
                              <UploadCloud size={13} />
                              <span>Upload</span>
                            </button>
                          )}
                        </td>
                        <td>
                          <span className={`${styles.badge} ${
                            sale.status === 'Paid' || sale.billingStatus === 'Paid'
                              ? styles.badgeApproved
                              : sale.status === 'Passed by Admin' || sale.billingStatus === 'Billed'
                              ? styles.badgeCompleted
                              : styles.badgePending
                          }`}>
                            {sale.status || (sale.billingStatus === 'Billed' ? 'Passed by Admin' : 'Pending Passing')}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => setViewingSlip(sale)}
                              title="Print / View Issue Slip"
                            >
                              <Printer size={14} />
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => handleOpenEditModal(sale)}
                              title="Edit Bill Entry"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                              onClick={() => handleDeleteSale(sale)}
                              title="Delete Bill"
                            >
                              <Trash2 size={14} />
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
        </>
      )}

      {/* Add / Edit Bill Entry Modal */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modalCard} ${styles.spareBillModalCard}`}>
            <div className={styles.modalHeader}>
              <h2>{editingSale ? `Edit Bill Entry — ${formData.billNo}` : `+ Add Spare Parts Bill Entry`}</h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className={styles.modalBody}>
                {/* Row 1: Bill No & Date */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Bill No. * (Mandatory)</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. SPR-2026-101 or BILL-9092"
                      value={formData.billNo}
                      onChange={(e) => setFormData({ ...formData, billNo: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Bill Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      required
                    />
                  </div>
                </div>

                {/* Row 2: Vehicle TT No & Manager */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <input
                      type="text"
                      list="spareTTList"
                      className={styles.formInput}
                      placeholder="Select or enter TT No (e.g. OD-05-AW-4821)"
                      value={formData.ttNumber}
                      onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value })}
                      required
                    />
                    <datalist id="spareTTList">
                      {activeTTs.map(t => (
                        <option key={t.id} value={t.ttNumber || t.id}>{t.manufacturer || ''} ({t.capacityKL || 20} KL)</option>
                      ))}
                    </datalist>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Manager (Passing / In-Charge) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.manager}
                      onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
                    >
                      <option value="Sunil Kumar Behera (Fleet Manager)">Sunil Kumar Behera (Fleet Manager)</option>
                      <option value="Pradeep Kumar Swain (Supervisor)">Pradeep Kumar Swain (Supervisor)</option>
                      <option value="PUPU (Admin Master)">PUPU (Admin Master)</option>
                      <option value="Ramesh Sahoo (Terminal Head)">Ramesh Sahoo (Terminal Head)</option>
                    </select>
                  </div>
                </div>

                {/* Row 3: Dynamic Spare Parts & Materials Items List */}
                <div className={styles.spareItemsContainer}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Package size={16} style={{ color: '#4f46e5' }} />
                      <label style={{ margin: 0, fontWeight: '700', fontSize: '13px', color: '#1e293b' }}>
                        Spare Parts & Items Breakdown * ({formData.items.length} Item{formData.items.length > 1 ? 's' : ''})
                      </label>
                    </div>
                    <button
                      type="button"
                      className={styles.btnAddItemSmall}
                      onClick={handleAddItem}
                      title="Add another spare part item"
                    >
                      <Plus size={13} />
                      <span>+ Add Item</span>
                    </button>
                  </div>

                  {/* Header Row for Columns */}
                  <div className={styles.spareItemHeaderRow}>
                    <span style={{ textAlign: 'center' }}>#</span>
                    <span>Item / Part Description *</span>
                    <span style={{ textAlign: 'center' }}>Qty *</span>
                    <span>Unit</span>
                    <span>Rate (₹)</span>
                    <span>Total (₹)</span>
                    <span style={{ textAlign: 'center' }}>Del</span>
                  </div>

                  {/* Items Rows */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {formData.items.map((item, idx) => (
                      <div key={item.id || idx} className={styles.spareItemRow}>
                        <div className={styles.dynamicItemIndex}>#{idx + 1}</div>
                        <div>
                          <input
                            type="text"
                            className={styles.formInput}
                            placeholder="e.g. Ceramic Brake Lining Set, Engine Oil"
                            value={item.partName}
                            onChange={(e) => handleUpdateItem(idx, 'partName', e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            min="1"
                            className={styles.formInput}
                            style={{ textAlign: 'center' }}
                            placeholder="e.g. 1"
                            value={item.qty}
                            onChange={(e) => handleUpdateItem(idx, 'qty', sanitizeNumericInput(e.target.value))}
                            required
                          />
                        </div>
                        <div>
                          <select
                            className={styles.formInput}
                            value={item.unit || 'Nos'}
                            onChange={(e) => handleUpdateItem(idx, 'unit', e.target.value)}
                          >
                            <option value="Nos">Nos</option>
                            <option value="Sets">Sets</option>
                            <option value="Pcs">Pcs</option>
                            <option value="Buckets">Buckets</option>
                            <option value="Ltrs">Ltrs</option>
                            <option value="Mtrs">Mtrs</option>
                            <option value="Pairs">Pairs</option>
                            <option value="Kgs">Kgs</option>
                          </select>
                        </div>
                        <div>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className={styles.formInput}
                            placeholder="Rate"
                            value={item.rate}
                            onChange={(e) => handleUpdateItem(idx, 'rate', sanitizeNumericInput(e.target.value))}
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className={styles.formInput}
                            style={{ fontWeight: '700', color: '#059669' }}
                            placeholder="Total"
                            value={item.amount}
                            onChange={(e) => handleUpdateItem(idx, 'amount', sanitizeNumericInput(e.target.value))}
                          />
                        </div>
                        {formData.items.length > 1 ? (
                          <button
                            type="button"
                            className={styles.btnDeleteItem}
                            onClick={() => handleRemoveItem(idx)}
                            title="Remove this item"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : (
                          <div style={{ width: '32px' }} />
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    className={styles.btnAddItem}
                    onClick={handleAddItem}
                    style={{ marginTop: '10px', width: '100%' }}
                  >
                    <Plus size={14} />
                    <span>+ Add Another Part / Item to Bill</span>
                  </button>
                </div>

                {/* Auto-compiled Bill Description / Summary */}
                <div className={styles.formGroup} style={{ marginBottom: '12px' }}>
                  <label>Bill Summary / Description *</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="Auto-summarized from parts above (or add specific details)..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                  />
                </div>

                {/* Auto-Fetched Locked GST Indicator (Store Profile) */}
                {(() => {
                  const basePartsTotal = Number(formData.amount || 0);
                  const gstAmount = isGstRegistered ? Math.round(basePartsTotal * 0.18) : 0;
                  const grossTotal = basePartsTotal + gstAmount;

                  return (
                    <div style={{
                      background: isGstRegistered ? '#ecfdf5' : '#f8fafc',
                      border: `1px solid ${isGstRegistered ? '#10b981' : '#cbd5e1'}`,
                      borderRadius: '8px',
                      padding: '10px 14px',
                      marginBottom: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <input
                          type="checkbox"
                          checked={isGstRegistered}
                          disabled
                          readOnly
                          style={{ width: '18px', height: '18px', accentColor: '#10b981', cursor: 'not-allowed' }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <strong style={{ fontSize: '13px', color: isGstRegistered ? '#065f46' : '#475569' }}>
                              {isGstRegistered ? '✔ GST Applied' : 'Non-GST Bill'}
                            </strong>
                            {isGstRegistered && (
                              <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace', fontWeight: '700' }}>
                                GSTIN: {storeProfile?.gstn}
                              </span>
                            )}
                            <span style={{ fontSize: '10.5px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                              🔒 Profile Linked (Locked)
                            </span>
                          </div>
                          <div style={{ fontSize: '11px', color: isGstRegistered ? '#047857' : '#64748b', marginTop: '2px' }}>
                            {isGstRegistered
                              ? 'Tax Invoice Mode Active. Auto-verified from spare store profile.'
                              : 'No GSTIN registered in spare store profile (Update profile to add GST).'}
                          </div>
                        </div>
                      </div>

                      {isGstRegistered && (
                        <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#047857', background: '#ffffff', padding: '4px 10px', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                          <div>Base Spares: <strong>₹ {basePartsTotal.toLocaleString('en-IN')}</strong></div>
                          <div>GST (18%): <strong>+₹ {gstAmount.toLocaleString('en-IN')}</strong></div>
                          <div style={{ fontWeight: '800', color: '#065f46' }}>Gross Total: ₹ {grossTotal.toLocaleString('en-IN')}</div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Row 4: Bill Amount & Status */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label>Total Bill Amount (₹) *</label>
                      <span style={{ fontSize: '11px', color: '#059669', fontWeight: '700' }}>
                        Auto-calculated from items
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#059669', fontSize: '16px' }}
                      placeholder="e.g. 8024"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Passing / Approval Status</label>
                    <select
                      className={styles.formInput}
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    >
                      <option value="Pending Passing">Pending Passing (Sent to Admin)</option>
                      <option value="Passed by Admin">Passed by Admin (Approved Credit)</option>
                      <option value="Paid">Paid / Settled</option>
                    </select>
                  </div>
                </div>

                {/* Row 5: Photo Upload (BILL) */}
                <div className={styles.formGroup}>
                  <label>Photo Upload (BILL Receipt)</label>
                  <div style={{
                    border: '1.5px dashed var(--border-color)',
                    borderRadius: '8px',
                    padding: '14px',
                    textAlign: 'center',
                    background: 'var(--bg-app)'
                  }}>
                    {formData.billPhoto ? (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <CheckCircle2 size={16} style={{ color: '#10b981' }} />
                          <span style={{ fontSize: '13px', fontWeight: '600' }}>
                            {formData.billPhoto.name} ({formData.billPhoto.size})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, billPhoto: null }))}
                          style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', cursor: 'pointer', fontWeight: '700' }}
                        >
                          Remove Photo
                        </button>
                      </div>
                    ) : (
                      <div>
                        <input
                          type="file"
                          id="spareBillPhotoInput"
                          accept="image/*,.pdf"
                          onChange={handleFileChange}
                          style={{ display: 'none' }}
                        />
                        <label
                          htmlFor="spareBillPhotoInput"
                          style={{
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            color: '#4f46e5',
                            fontWeight: '700',
                            fontSize: '13px'
                          }}
                        >
                          <UploadCloud size={16} />
                          <span>Click here to browse & upload Bill Photo / Invoice Receipt</span>
                        </label>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Supports JPG, PNG or PDF bills (Max 5MB)
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.backBtn} onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : (editingSale ? 'Update Bill Entry' : 'Save & Submit Bill')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bill Photo Viewer Modal */}
      {viewingPhoto && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '540px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ImageIcon size={18} style={{ color: '#4f46e5' }} />
                <h2>Bill Photo — {viewingPhoto.billNo || viewingPhoto.slipNo}</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody} style={{ textAlign: 'center' }}>
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '24px',
                minHeight: '220px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px'
              }}>
                <FileText size={48} style={{ color: '#4f46e5' }} />
                <div>
                  <div style={{ fontWeight: '700', fontSize: '15px' }}>{viewingPhoto.photo?.name || 'spare_bill_receipt.jpg'}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Size: {viewingPhoto.photo?.size || '1.1 MB'} &bull; Uploaded: {viewingPhoto.photo?.uploadDate || viewingPhoto.date}
                  </div>
                </div>
                <div style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '10px 16px',
                  fontSize: '12.5px',
                  textAlign: 'left',
                  width: '100%',
                  marginTop: '8px'
                }}>
                  <div><strong>Vehicle (TT No):</strong> {viewingPhoto.ttNumber}</div>
                  <div><strong>Manager:</strong> {viewingPhoto.manager}</div>
                  <div><strong>Description:</strong> {viewingPhoto.description || viewingPhoto.partName}</div>
                  <div><strong>Bill Amount:</strong> ₹ {Number(viewingPhoto.amount || viewingPhoto.totalAmount || 0).toLocaleString('en-IN')}</div>
                  <div><strong>Passing Status:</strong> {viewingPhoto.status || 'Pending Passing'}</div>
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.backBtn} onClick={() => setViewingPhoto(null)}>
                Close
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => alert(`Downloading ${viewingPhoto.photo?.name || 'spare_bill_receipt.jpg'}...`)}
              >
                <Download size={14} />
                <span>Download Bill Copy</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Spare Issue Slip Modal */}
      {viewingSlip && (
        <div className={styles.modalOverlay}>
          <div
            className={styles.modalCard}
            style={{ maxWidth: '640px', background: '#ffffff', color: '#0f172a' }}
          >
            <div className={styles.modalHeader} style={{ background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} style={{ color: '#4f46e5' }} />
                <h2 style={{ fontSize: '15px' }}>SPARE PARTS SUPPLY BILL SLIP — {viewingSlip.billNo || viewingSlip.slipNo}</h2>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  onClick={() => window.print()}
                >
                  <Printer size={13} />
                  <span>Print Slip</span>
                </button>
                <button type="button" onClick={() => setViewingSlip(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.modalBody} style={{ fontSize: '13px', lineHeight: 1.6 }}>
              <div style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '14px', textAlign: 'center' }}>
                <h2 style={{ fontSize: '17px', margin: '0 0 2px', fontWeight: '800', color: '#1e3a8a' }}>
                  OMM MAA LOGIVENTURES PVT LTD
                </h2>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  FLEET OPERATIONS &bull; SPARE PARTS ISSUE ORDER
                </div>
                <div style={{ marginTop: '8px', fontWeight: '700', color: '#4f46e5', fontSize: '13.5px' }}>
                  Vendor / Depot: {viewingSlip.vendorName || vendorName}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: '#f8fafc', padding: '12px', borderRadius: '8px' }}>
                <div><strong>Bill No:</strong> {viewingSlip.billNo || viewingSlip.slipNo}</div>
                <div><strong>Vehicle TT:</strong> <span style={{ color: '#0284c7', fontWeight: '700' }}>{viewingSlip.ttNumber}</span></div>
                <div><strong>Bill Date:</strong> {viewingSlip.date || '-'}</div>
                <div><strong>Manager:</strong> {viewingSlip.manager}</div>
                <div><strong>Status:</strong> {viewingSlip.status || 'Pending Passing'}</div>
                <div><strong>Bill Photo:</strong> {viewingSlip.billPhoto?.name || 'Attached'}</div>
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px' }}>
                <strong style={{ display: 'block', marginBottom: '6px' }}>Spare Parts / Material Supplied:</strong>
                {Array.isArray(viewingSlip.items) && viewingSlip.items.length > 0 ? (
                  <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse', marginTop: '6px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textAlign: 'left' }}>
                        <th style={{ padding: '6px 8px' }}>#</th>
                        <th style={{ padding: '6px 8px' }}>Part Description</th>
                        <th style={{ padding: '6px 8px', textAlign: 'center' }}>Qty</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Rate (₹)</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewingSlip.items.map((it, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '6px 8px', color: '#94a3b8' }}>{idx + 1}</td>
                          <td style={{ padding: '6px 8px', fontWeight: '600' }}>{it.partName}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'center' }}>{it.qty} {it.unit || 'Nos'}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right' }}>{it.rate ? `₹ ${Number(it.rate).toLocaleString('en-IN')}` : '-'}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: '700', color: '#059669' }}>
                            ₹ {Number(it.amount || (Number(it.qty || 1) * Number(it.rate || 0))).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ margin: '4px 0 0', color: '#334155' }}>
                    {viewingSlip.description || viewingSlip.partName || 'Spare parts supply'}
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '12px 16px', borderRadius: '8px' }}>
                <span style={{ fontWeight: '800', fontSize: '14px', color: '#166534' }}>Total Payable Amount:</span>
                <span style={{ fontWeight: '800', fontSize: '16px', color: '#166534' }}>
                  ₹ {Number(viewingSlip.amount !== undefined ? viewingSlip.amount : viewingSlip.totalAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '35px' }}></div>
                  <div style={{ borderTop: '1px solid #94a3b8', width: '150px', fontSize: '11px', color: '#64748b' }}>
                    Receiving Driver
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '35px' }}></div>
                  <div style={{ borderTop: '1px solid #94a3b8', width: '170px', fontSize: '11px', color: '#64748b' }}>
                    Spare Store Stamp
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '35px' }}></div>
                  <div style={{ borderTop: '1px solid #94a3b8', width: '170px', fontSize: '11px', color: '#64748b' }}>
                    Fleet Manager Passing
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Spare Shopkeeper to Update Requisition & Record Bill */}
      {updatingRequisition && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '720px', width: 'min(720px, 96vw)' }}>
            <div className={styles.modalHeader}>
              <h2>Issue Spare Parts — {updatingRequisition.ttNumber}</h2>
              <button
                type="button"
                onClick={() => setUpdatingRequisition(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitRequisitionUpdate}>
              <div className={styles.modalBody}>
                {/* Requisition Meta Header */}
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: '#4338ca' }}>
                      Requisition #{updatingRequisition.id} • {updatingRequisition.ttNumber} ({updatingRequisition.company})
                    </div>
                    <span style={{ fontSize: '11px', fontWeight: '700', background: '#e0e7ff', color: '#4338ca', padding: '2px 8px', borderRadius: '10px' }}>
                      {requisitionModalData.items?.length || 0} Items
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary, #64748b)', marginTop: '4px' }}>
                    👤 Fleet Driver: <strong>{updatingRequisition.driverName}</strong> ({updatingRequisition.driverMobile}) • Supervisor: <strong>{updatingRequisition.supervisorName}</strong>
                  </div>
                </div>

                {/* Itemized Parts Pricing Table */}
                <div style={{ marginBottom: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '12px', fontWeight: '800', textTransform: 'uppercase', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                      <Package size={14} style={{ color: '#4f46e5' }} />
                      <span>Itemized Spare Parts Pricing (Enter Price per Item) *</span>
                    </label>
                    <button
                      type="button"
                      className={styles.btnAddItemSmall}
                      onClick={handleAddRequisitionItem}
                      title="Add extra item to requisition"
                    >
                      <Plus size={12} />
                      <span>+ Add Part</span>
                    </button>
                  </div>

                  <div style={{
                    maxHeight: '260px',
                    overflowY: 'auto',
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '2px'
                  }}>
                    <table style={{ width: '100%', fontSize: '12.5px', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0', color: '#475569', fontSize: '11px', textAlign: 'left', textTransform: 'uppercase' }}>
                          <th style={{ padding: '6px 6px', textAlign: 'center', width: '28px' }}>#</th>
                          <th style={{ padding: '6px 8px' }}>Part / Item Description</th>
                          <th style={{ padding: '6px 8px', textAlign: 'center', width: '90px' }}>Qty & Unit</th>
                          <th style={{ padding: '6px 8px', width: '105px' }}>Unit Rate (₹)</th>
                          <th style={{ padding: '6px 8px', width: '125px' }}>Total Price (₹) *</th>
                          <th style={{ padding: '6px 4px', textAlign: 'center', width: '28px' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {requisitionModalData.items && requisitionModalData.items.map((item, idx) => (
                          <tr key={item.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '6px 4px', color: '#94a3b8', textAlign: 'center', fontWeight: '700', fontSize: '11px' }}>
                              #{idx + 1}
                            </td>
                            <td style={{ padding: '6px 8px', fontWeight: '600', color: '#0f172a' }}>
                              <input
                                type="text"
                                className={styles.formInput}
                                style={{ padding: '6px 8px', fontSize: '12px', width: '100%', boxSizing: 'border-box' }}
                                placeholder="Part description..."
                                value={item.partName}
                                onChange={(e) => handleUpdateRequisitionItem(idx, 'partName', e.target.value)}
                                required
                              />
                            </td>
                            <td style={{ padding: '6px 6px', textAlign: 'center' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', justifyContent: 'center' }}>
                                <input
                                  type="number"
                                  min="1"
                                  placeholder="e.g. 1"
                                  className={styles.formInput}
                                  style={{ padding: '6px 4px', fontSize: '12px', width: '48px', textAlign: 'center', boxSizing: 'border-box' }}
                                  value={item.qty}
                                  onChange={(e) => handleUpdateRequisitionItem(idx, 'qty', sanitizeNumericInput(e.target.value))}
                                  required
                                />
                                <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit || 'Nos'}</span>
                              </div>
                            </td>
                            <td style={{ padding: '6px 6px' }}>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className={styles.formInput}
                                style={{ padding: '6px 8px', fontSize: '12px', width: '100%', boxSizing: 'border-box' }}
                                placeholder="Rate"
                                value={item.rate !== undefined && item.rate !== null ? item.rate : ''}
                                onChange={(e) => handleUpdateRequisitionItem(idx, 'rate', sanitizeNumericInput(e.target.value))}
                              />
                            </td>
                            <td style={{ padding: '6px 6px' }}>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className={styles.formInput}
                                style={{ padding: '6px 8px', fontSize: '12.5px', fontWeight: '800', color: '#059669', width: '100%', boxSizing: 'border-box' }}
                                placeholder="Item Total ₹"
                                value={item.amount !== undefined && item.amount !== null ? item.amount : ''}
                                onChange={(e) => handleUpdateRequisitionItem(idx, 'amount', sanitizeNumericInput(e.target.value))}
                                required
                              />
                            </td>
                            <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                              {requisitionModalData.items.length > 1 ? (
                                <button
                                  type="button"
                                  className={styles.btnDeleteItem}
                                  style={{ width: '26px', height: '28px', padding: 0 }}
                                  onClick={() => handleRemoveRequisitionItem(idx)}
                                  title="Remove part"
                                >
                                  <Trash2 size={12} />
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Status & Auto-Calculated Total Grid */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Requisition Status *</label>
                    <select
                      className={styles.formInput}
                      value={requisitionModalData.spareStatus}
                      onChange={(e) => setRequisitionModalData({ ...requisitionModalData, spareStatus: e.target.value })}
                      required
                    >
                      <option value="Requisition Sent (Pending Store Pickup)">Requisition Sent (Pending Store Pickup)</option>
                      <option value="Parts Collected & Billed">Parts Collected & Billed</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label>Spare Part Total Cost (₹) *</label>
                      <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '700' }}>
                        ⚡ Auto-sum of item prices
                      </span>
                    </div>
                    <div style={{
                      background: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontWeight: '800',
                      color: '#166534',
                      fontSize: '15px',
                      minHeight: '38px',
                      boxSizing: 'border-box'
                    }}>
                      <span>Overall Total:</span>
                      <span>₹ {Number(requisitionModalData.spareCost || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>

                {/* Auto-Fetched Locked GST Indicator (Store Profile) */}
                {(() => {
                  const baseSparesCost = Number(requisitionModalData.spareCost || 0);
                  const gstAmount = isGstRegistered ? Math.round(baseSparesCost * 0.18) : 0;
                  const grossTotal = baseSparesCost + gstAmount;

                  return (
                    <div style={{
                      background: isGstRegistered ? '#ecfdf5' : '#f8fafc',
                      border: `1px solid ${isGstRegistered ? '#10b981' : '#cbd5e1'}`,
                      borderRadius: '8px',
                      padding: '10px 14px',
                      marginBottom: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <input
                          type="checkbox"
                          checked={isGstRegistered}
                          disabled
                          readOnly
                          style={{ width: '18px', height: '18px', accentColor: '#10b981', cursor: 'not-allowed' }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <strong style={{ fontSize: '13px', color: isGstRegistered ? '#065f46' : '#475569' }}>
                              {isGstRegistered ? '✔ GST Applied' : 'Non-GST Bill'}
                            </strong>
                            {isGstRegistered && (
                              <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace', fontWeight: '700' }}>
                                GSTIN: {storeProfile?.gstn}
                              </span>
                            )}
                            <span style={{ fontSize: '10.5px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                              🔒 Profile Linked (Locked)
                            </span>
                          </div>
                          <div style={{ fontSize: '11px', color: isGstRegistered ? '#047857' : '#64748b', marginTop: '2px' }}>
                            {isGstRegistered
                              ? 'Tax Invoice Mode Active. Auto-verified from spare store profile.'
                              : 'No GSTIN registered in spare store profile.'}
                          </div>
                        </div>
                      </div>

                      {isGstRegistered && (
                        <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#047857', background: '#ffffff', padding: '4px 10px', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                          <div>Base Spares: <strong>₹ {baseSparesCost.toLocaleString('en-IN')}</strong></div>
                          <div>GST (18%): <strong>+₹ {gstAmount.toLocaleString('en-IN')}</strong></div>
                          <div style={{ fontWeight: '800', color: '#065f46' }}>Gross Total: ₹ {grossTotal.toLocaleString('en-IN')}</div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className={styles.formGroup}>
                  <label>Store Invoice / Bill No. *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. SPR-2026-105"
                    value={requisitionModalData.spareBillNo}
                    onChange={(e) => setRequisitionModalData({ ...requisitionModalData, spareBillNo: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Store Remarks / Delivery Note</label>
                  <textarea
                    className={styles.formInput}
                    rows="2"
                    placeholder="e.g. Handed over parts to vehicle driver..."
                    value={requisitionModalData.spareRemarks}
                    onChange={(e) => setRequisitionModalData({ ...requisitionModalData, spareRemarks: e.target.value })}
                  />
                </div>

                {requisitionModalData.spareStatus === 'Parts Collected & Billed' && (
                  <div style={{ background: '#dcfce7', border: '1px solid #86efac', padding: '10px 12px', borderRadius: '8px', color: '#15803d', fontSize: '12px' }}>
                    ✓ <strong>Parts Delivered & Billed:</strong> Setting this status records the bill amount in the Fleet Supervisor's ledger and updates the vehicle repair order immediately.
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setUpdatingRequisition(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)' }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <><ButtonSpinner /><span>Billing...</span></> : 'Save & Bill to Fleet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
