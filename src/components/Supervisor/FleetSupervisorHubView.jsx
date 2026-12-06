import React, { useState, useEffect } from 'react';
import styles from './FleetSupervisorHubView.module.css';
import { workAllocationService } from '../../services/workAllocationService';
import { ttService } from '../../services/ttService';
import { garageService } from '../../services/garageService';
import { spareService } from '../../services/spareService';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Truck,
  Wrench,
  Store,
  Plus,
  Search,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Layers,
  Printer,
  X,
  Lock,
  FileText,
  DollarSign,
  User,
  ShieldCheck,
  Tag,
  CornerDownRight,
  GitBranch,
  LayoutGrid,
  List,
  RotateCcw,
  FolderOpen,
  Trash2,
  Eye
} from 'lucide-react';

export const FleetSupervisorHubView = ({ currentUser, onNavigateToMaster, onInspectVendor }) => {
  const [workOrders, setWorkOrders] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [garages, setGarages] = useState([]);
  const [spareVendors, setSpareVendors] = useState([]);
  const [metrics, setMetrics] = useState({
    totalOrders: 0,
    activeOrdersCount: 0,
    readyForShiftCount: 0,
    inProgressCount: 0,
    completedCount: 0,
    totalGarageExpenditure: 0,
    totalSpareExpenditure: 0,
    totalExpenditure: 0
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [orderFromDate, setOrderFromDate] = useState('');
  const [orderToDate, setOrderToDate] = useState('');
  const [viewMode, setViewMode] = useState(() => sessionStorage.getItem('omlv_tab_supervisor') || 'folders');

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_supervisor', viewMode);
  }, [viewMode]);

  // Detailed Work Folder Modal State (User Requirement: Open full page/modal with all folder details)
  const [openFolderOrder, setOpenFolderOrder] = useState(null);

  // Modal 1: Create New Work Order (Allocate to Garage / Spare)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    ttNumber: '',
    company: 'BPCL',
    capacityKL: 20,
    driverName: '',
    driverMobile: '',
    priority: 'Normal',
    problemDescription: '',
    currentGarageId: '',
    garageRemarks: '',
    garageJobs: [
      { id: 1, jobTitle: '', remarks: '' }
    ],
    hasSpareAllocated: false,
    spareVendorId: '',
    spareItems: [
      { id: 1, partName: '', qty: '', unit: 'Nos' }
    ],
    spareRemarks: ''
  });

  // Modal 2: Shift TT to Another Garage
  const [shiftingOrder, setShiftingOrder] = useState(null);
  const [shiftFormData, setShiftFormData] = useState({
    destinationGarageId: '',
    destinationGarageName: '',
    shiftReason: 'Shifted for specialized body welding & tank hydro pressure testing',
    additionalInstructions: 'Check tank ear bracket weld and complete final pressure calibration'
  });

  // Modal 3: Allocate Additional Spare Part to existing order (Supports multi-item list & works while in progress)
  const [addingSpareOrder, setAddingSpareOrder] = useState(null);
  const [additionalSpareData, setAdditionalSpareData] = useState({
    spareVendorId: '',
    spareItems: [
      { id: 1, partName: '', qty: '', unit: 'Nos' }
    ],
    spareRemarks: ''
  });

  // Dynamic Item List Helpers for Form 1 (Create Work Order)
  const addFormDataSpareItem = () => {
    setFormData(prev => ({
      ...prev,
      spareItems: [...(prev.spareItems || []), { id: Date.now(), partName: '', qty: '', unit: 'Nos' }]
    }));
  };

  const removeFormDataSpareItem = (index) => {
    setFormData(prev => ({
      ...prev,
      spareItems: (prev.spareItems || []).filter((_, i) => i !== index)
    }));
  };

  const updateFormDataSpareItem = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      spareItems: (prev.spareItems || []).map((it, i) => i === index ? { ...it, [field]: value } : it)
    }));
  };

  // Dynamic Item List Helpers for Garage Jobs (Form 1 - Allocate to Garage)
  const addFormDataGarageJob = () => {
    setFormData(prev => ({
      ...prev,
      garageJobs: [...(prev.garageJobs || []), { id: Date.now(), jobTitle: '', remarks: '' }]
    }));
  };

  const removeFormDataGarageJob = (index) => {
    setFormData(prev => {
      const updated = (prev.garageJobs || []).filter((_, i) => i !== index);
      const autoDesc = updated.filter(j => j.jobTitle && j.jobTitle.trim()).map(j => j.jobTitle.trim()).join('; ');
      return {
        ...prev,
        garageJobs: updated.length > 0 ? updated : [{ id: 1, jobTitle: '', remarks: '' }],
        problemDescription: autoDesc || prev.problemDescription
      };
    });
  };

  const updateFormDataGarageJob = (index, field, value) => {
    setFormData(prev => {
      const updated = (prev.garageJobs || []).map((j, i) => i === index ? { ...j, [field]: value } : j);
      const autoDesc = updated.filter(j => j.jobTitle && j.jobTitle.trim()).map(j => j.jobTitle.trim()).join('; ');
      return {
        ...prev,
        garageJobs: updated,
        problemDescription: autoDesc || prev.problemDescription
      };
    });
  };

  // Dynamic Item List Helpers for Form 3 (Add Spare Requisitions to Existing Order)
  const addAdditionalSpareItem = () => {
    setAdditionalSpareData(prev => ({
      ...prev,
      spareItems: [...(prev.spareItems || []), { id: Date.now(), partName: '', qty: '', unit: 'Nos' }]
    }));
  };

  const removeAdditionalSpareItem = (index) => {
    setAdditionalSpareData(prev => ({
      ...prev,
      spareItems: (prev.spareItems || []).filter((_, i) => i !== index)
    }));
  };

  const updateAdditionalSpareItem = (index, field, value) => {
    setAdditionalSpareData(prev => ({
      ...prev,
      spareItems: (prev.spareItems || []).map((it, i) => i === index ? { ...it, [field]: value } : it)
    }));
  };

  // Modal 4: View Printable Work Folder Manifest
  const [viewingManifest, setViewingManifest] = useState(null);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [fetchedOrders, fetchedTTs, fetchedGarages, fetchedSpares, met] = await Promise.all([
        workAllocationService.listWorkOrders(),
        ttService.listTTs({}, true),
        garageService.listGarages(true),
        spareService.listSpareVendors(true),
        workAllocationService.getSupervisorMetrics()
      ]);

      setWorkOrders(fetchedOrders || []);
      setActiveTTs(fetchedTTs || []);
      setGarages(fetchedGarages || []);
      setSpareVendors(fetchedSpares || []);
      setMetrics(met);

      // If openFolderOrder modal is currently open, sync it with the latest data
      if (openFolderOrder) {
        const fresh = (fetchedOrders || []).find(o => o.id === openFolderOrder.id);
        if (fresh) setOpenFolderOrder(fresh);
      }
      setSpareVendors(fetchedSpares || []);
      setMetrics(met);

      // Pre-set default garage and TT for modal
      if (fetchedTTs?.length > 0 && !formData.ttNumber) {
        const first = fetchedTTs[0];
        setFormData(prev => ({
          ...prev,
          ttNumber: first.ttNumber || first.id,
          company: first.companyName || 'BPCL',
          capacityKL: first.capacityKL || 20,
          driverName: first.driverName || 'Assigned Driver',
          currentGarageId: fetchedGarages[0]?.id || 'usr_tarini_garage'
        }));
      }
    } catch (e) {
      console.error('Failed to load supervisor data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // TT selection in creation modal: auto-loads vehicle specs and driver
  const handleTTSelect = (ttNo) => {
    const clean = ttNo.trim().toUpperCase();
    const matched = activeTTs.find(t => (t.ttNumber || t.id || '').toUpperCase() === clean);
    setFormData(prev => ({
      ...prev,
      ttNumber: clean,
      company: matched?.companyName || prev.company,
      capacityKL: matched?.capacityKL || 20,
      driverName: matched?.driverName || prev.driverName,
      driverMobile: matched?.driverMobile || prev.driverMobile
    }));
  };

  // Submit New Work Order
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await workAllocationService.createWorkOrder({
        ...formData,
        spareItems: (formData.spareItems || []).map(it => ({ ...it, qty: Number(it.qty || 1) })),
        supervisorName: currentUser?.name || 'Pradeep Nayak (Fleet Supervisor)'
      });
      alert(`Vehicle TT ${formData.ttNumber} successfully allocated to Garage & Spare partner!`);
      setIsCreateModalOpen(false);
      await loadAllData();
    } catch (err) {
      alert(`Allocation failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Shift TT
  const handleShiftSubmit = async (e) => {
    e.preventDefault();
    if (!shiftingOrder || !shiftFormData.destinationGarageId) return;

    const matchedDest = garages.find(g => g.id === shiftFormData.destinationGarageId || g.userId === shiftFormData.destinationGarageId);
    setIsSubmitting(true);
    try {
      await workAllocationService.shiftTT(
        shiftingOrder.id,
        shiftFormData.destinationGarageId,
        matchedDest?.name || shiftFormData.destinationGarageName || 'Destination Garage',
        shiftFormData.shiftReason,
        shiftFormData.additionalInstructions,
        currentUser?.name || 'Pradeep Nayak (Fleet Supervisor)'
      );
      alert(`TT ${shiftingOrder.ttNumber} has been SHIFTED from ${shiftingOrder.currentGarageName} to ${matchedDest?.name}!`);
      setShiftingOrder(null);
      await loadAllData();
    } catch (err) {
      alert(`Shift failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Complete and Release Vehicle
  const handleCompleteOrder = async (order) => {
    if (window.confirm(`Are you sure you want to mark TT ${order.ttNumber} (Folder #${order.id}) as COMPLETED & RELEASED from maintenance?`)) {
      try {
        await workAllocationService.completeWorkOrder(order.id);
        alert(`TT ${order.ttNumber} maintenance completed and vehicle released for active highway dispatch!`);
        await loadAllData();
      } catch (err) {
        alert(`Action failed: ${err.message}`);
      }
    }
  };

  const filteredOrders = workOrders.filter(order => {
    if (orderFromDate || orderToDate) {
      if (!isDateInRange(order.entryDate || order.dispatchDate || order.createdAt, orderFromDate, orderToDate)) return false;
    }
    if (statusFilter !== 'All') {
      if (statusFilter === 'Ready for Shift' && !order.canShiftTT && order.overallStatus !== 'Ready for Shift') return false;
      if (statusFilter !== 'Ready for Shift' && order.overallStatus !== statusFilter) return false;
    }

    const q = searchTerm.toLowerCase();
    return (
      (order.ttNumber || '').toLowerCase().includes(q) ||
      (order.currentGarageName || '').toLowerCase().includes(q) ||
      (order.spareVendorName || '').toLowerCase().includes(q) ||
      (order.problemDescription || '').toLowerCase().includes(q) ||
      (order.id || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={() => setIsCreateModalOpen(true)}
        >
          <Plus size={15} />
          <span>Allocate Work to Garage / Spare</span>
        </button>
      </div>

      {/* Stats Summary Bar */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>ACTIVE WORK FOLDERS</span>
            <h3>{metrics.activeOrdersCount} TTs</h3>
            <p>Undergoing maintenance</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <Truck size={22} />
          </div>
        </div>

        <div className={styles.statCard} style={{ borderColor: metrics.readyForShiftCount > 0 ? '#86efac' : '#e2e8f0', background: metrics.readyForShiftCount > 0 ? '#f0fdf4' : '#fff' }}>
          <div className={styles.statInfo}>
            <span style={{ color: metrics.readyForShiftCount > 0 ? '#15803d' : '#64748b' }}>
              ⚡ READY FOR SHIFT TT
            </span>
            <h3 style={{ color: metrics.readyForShiftCount > 0 ? '#16a34a' : '#0f172a' }}>
              {metrics.readyForShiftCount} TTs
            </h3>
            <p style={{ color: metrics.readyForShiftCount > 0 ? '#15803d' : 'var(--text-muted)' }}>
              1st Garage work done (OK)
            </p>
          </div>
          <div className={styles.statIconBox} style={{ background: metrics.readyForShiftCount > 0 ? '#dcfce7' : '#f1f5f9', color: metrics.readyForShiftCount > 0 ? '#16a34a' : '#64748b' }}>
            <GitBranch size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>TOTAL GARAGE REPAIRS</span>
            <h3 style={{ color: '#b45309' }}>₹ {metrics.totalGarageExpenditure.toLocaleString('en-IN')}</h3>
            <p>Mechanical & body labour</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <Wrench size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>TOTAL SPARE PARTS</span>
            <h3 style={{ color: '#4338ca' }}>₹ {metrics.totalSpareExpenditure.toLocaleString('en-IN')}</h3>
            <p>Requisitions & billed parts</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
            <Store size={22} />
          </div>
        </div>

        <div className={styles.statCard} style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)' }}>
          <div className={styles.statInfo}>
            <span style={{ color: '#0f172a' }}>TOTAL OVERHAUL EXPENDITURE</span>
            <h3 style={{ color: '#059669', fontSize: '22px' }}>₹ {metrics.totalExpenditure.toLocaleString('en-IN')}</h3>
            <p style={{ color: '#059669', fontWeight: '700' }}>Garages + Spares Combined</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <DollarSign size={22} />
          </div>
        </div>
      </div>

      {/* View Switcher & Toolbar */}
      <div className={styles.viewToolbar}>
        {/* 3 View Mode Tabs */}
        <div className={styles.viewModeTabs}>
          <button
            type="button"
            className={`${styles.viewModeBtn} ${viewMode === 'folders' ? styles.viewModeBtnActive : ''}`}
            onClick={() => setViewMode('folders')}
            title="Card Folder View"
          >
            <LayoutGrid size={15} />
            <span className={styles.viewModeBtnFull}>🗂️ Work Folder Cards ({workOrders.length})</span>
            <span className={styles.viewModeBtnShort}>Cards ({workOrders.length})</span>
          </button>

          <button
            type="button"
            className={`${styles.viewModeBtn} ${viewMode === 'diagram' ? styles.viewModeBtnActive : ''}`}
            onClick={() => setViewMode('diagram')}
            title="Graphical Workflow View"
          >
            <GitBranch size={15} />
            <span className={styles.viewModeBtnFull}>📊 Graphical Flow Diagram View</span>
            <span className={styles.viewModeBtnShort}>Diagram</span>
          </button>

          <button
            type="button"
            className={`${styles.viewModeBtn} ${viewMode === 'table' ? styles.viewModeBtnActive : ''}`}
            onClick={() => setViewMode('table')}
            title="List Table View"
          >
            <List size={15} />
            <span className={styles.viewModeBtnFull}>📋 Spreadsheet List View</span>
            <span className={styles.viewModeBtnShort}>List</span>
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className={styles.filterToolbarContainer}>
          <div className={styles.searchBox}>
            <Search size={15} color="#94a3b8" />
            <input
              type="text"
              placeholder="Search TT No, garage, spare store..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <DateRangeFilter
            fromDate={orderFromDate}
            toDate={orderToDate}
            onFromChange={setOrderFromDate}
            onToChange={setOrderToDate}
          />

          <div className={styles.statusFilterGroup}>
            {['All', 'In Progress', 'Ready for Shift', 'Shifted TT', 'Completed & Released'].map(st => (
              <button
                key={st}
                type="button"
                className={styles.statusFilterChip}
                style={{
                  background: statusFilter === st ? '#0284c7' : 'var(--bg-app)',
                  color: statusFilter === st ? '#fff' : 'var(--text-secondary)',
                  borderColor: statusFilter === st ? '#0284c7' : 'var(--border-color)',
                  fontWeight: statusFilter === st ? '700' : '600'
                }}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <PageLoader message="Loading Fleet Supervisor work allocations & shift dockets..." />
      ) : (
        <>
      {/* 1. VIEW MODE A: FOLDER CARDS VIEW (Clean Physical Docket Cards + Open Work Folder Modal) */}
      {viewMode === 'folders' && (
        <div className={styles.foldersGrid}>
          {filteredOrders.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', padding: '40px', textAlign: 'center', background: '#fff', borderRadius: '16px', color: 'var(--text-muted)' }}>
              No vehicle maintenance folders found matching your search. Click <strong>"+ Allocate Work to Garage / Spare"</strong> to dispatch a vehicle.
            </div>
          ) : (
            filteredOrders.map(order => {
              const isGarageDone = order.garageStatus === 'Work Done (OK)' || order.canShiftTT;
              const hasShifted = (order.shiftHistory || []).length > 0;
              const hasSpares = Boolean(order.hasSpareAllocated);

              return (
                <div key={order.id} className={styles.folderDocketCard}>
                  {/* Top Manila Docket Tab */}
                  <div className={styles.folderDocketTab}>
                    <div className={styles.folderDocketTabLeft}>
                      <span className={styles.folderDocketBadge}>
                        📁 DOCKET #{order.id}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span className={`${styles.priorityBadge} ${
                        order.priority === 'Urgent'
                          ? styles.priorityUrgent
                          : order.priority === 'High'
                          ? styles.priorityHigh
                          : styles.priorityNormal
                      }`}>
                        {order.priority}
                      </span>
                      <span style={{
                        fontSize: '11px',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        fontWeight: '800',
                        background: order.overallStatus === 'Completed & Released' ? '#f3e8ff' : order.overallStatus === 'Ready for Shift' ? '#dcfce7' : '#e0f2fe',
                        color: order.overallStatus === 'Completed & Released' ? '#7c3aed' : order.overallStatus === 'Ready for Shift' ? '#15803d' : '#0369a1'
                      }}>
                        {order.overallStatus}
                      </span>
                    </div>
                  </div>

                  {/* Docket Body */}
                  <div className={styles.folderDocketBody}>
                    {/* Vehicle Plate & OMC */}
                    <div className={styles.folderVehiclePlate}>
                      <div className={styles.folderTTTitle}>
                        <Truck size={20} color="#0284c7" />
                        <span>{order.ttNumber}</span>
                      </div>
                      <span className={styles.folderCompanyTag}>
                        {order.company} &bull; {order.capacityKL} KL
                      </span>
                    </div>

                    {/* Driver & Date Meta */}
                    <div className={styles.folderDriverMeta}>
                      <span>👤 <strong>Driver:</strong> {order.driverName}</span>
                      <span>📅 <strong>Date:</strong> {order.entryDate}</span>
                    </div>

                    {/* Mobile Only: Sleek 1-line partner summary chip */}
                    <div className={styles.mobilePartnerChipRow}>
                      <span className={styles.mobilePartnerChip}>
                        <Wrench size={10} color="#d97706" /> {order.currentGarageName ? order.currentGarageName.replace('Auto Garage & Workshop', '').replace('Garage', '').trim() : 'Garage'} ({isGarageDone ? 'Done' : 'In Progress'})
                      </span>
                      {hasSpares && (
                        <span className={styles.mobilePartnerChip}>
                          <Store size={10} color="#4f46e5" /> {order.spareVendorName ? order.spareVendorName.replace('Auto Spares & Bearing Depot', '').replace('Spares', '').trim() : 'Spares'}
                        </span>
                      )}
                    </div>

                    {/* Reported Issue Preview */}
                    <div
                      style={{
                        fontSize: '12px',
                        color: '#334155',
                        background: '#f8fafc',
                        padding: '7px 10px',
                        borderRadius: '6px',
                        borderLeft: '3px solid #0284c7',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                      title={order.problemDescription}
                    >
                      <strong style={{ color: '#0369a1' }}>Work:</strong> {order.problemDescription}
                    </div>

                    {/* Compact 2-Column Partner Summary */}
                    <div className={styles.folderSummaryGrid}>
                      {/* Col 1: Garage Workshop */}
                      <div className={styles.folderSummaryCol}>
                        <div className={styles.folderSummaryLabel}>
                          <Wrench size={11} color="#d97706" />
                          <span>Workshop</span>
                        </div>
                        <div className={styles.folderSummaryValue} title={order.currentGarageName}>
                          {order.currentGarageName}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <span style={{
                            fontSize: '10.5px',
                            fontWeight: '700',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            background: isGarageDone ? '#dcfce7' : '#fef3c7',
                            color: isGarageDone ? '#15803d' : '#b45309'
                          }}>
                            {isGarageDone ? '✓ Done (OK)' : '⚡ In Progress'}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            ₹{Number(order.garageCost || 0).toLocaleString('en-IN')}
                          </span>
                          {order.garageJobs?.length > 0 && (
                            <span className={styles.mobileHiddenBadge} style={{ fontSize: '10.5px', background: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                              {order.garageJobs.length} Jobs
                            </span>
                          )}
                          {(order.garageGstApplied || order.garageHasGst) && (
                            <span className={styles.mobileHiddenBadge} style={{ fontSize: '10px', background: '#d1fae5', color: '#047857', border: '1px solid #a7f3d0', padding: '1px 5px', borderRadius: '4px', fontWeight: '800' }}>
                              ✔ GST
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Col 2: Spare Depot */}
                      <div className={styles.folderSummaryCol}>
                        <div className={styles.folderSummaryLabel}>
                          <Store size={11} color="#4f46e5" />
                          <span>Spares Depot</span>
                        </div>
                        <div className={styles.folderSummaryValue} title={hasSpares ? order.spareVendorName : 'None Allocated'}>
                          {hasSpares ? order.spareVendorName : 'None Allocated'}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          {hasSpares ? (
                            <>
                              <span style={{
                                fontSize: '10.5px',
                                fontWeight: '700',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: order.spareStatus === 'Parts Collected & Billed' ? '#dcfce7' : '#e0e7ff',
                                color: order.spareStatus === 'Parts Collected & Billed' ? '#15803d' : '#4338ca'
                              }}>
                                {order.spareItems?.length ? `${order.spareItems.length} Part(s)` : (order.spareStatus === 'Parts Collected & Billed' ? '✓ Billed' : '⚡ Requisition')}
                              </span>
                              <span style={{ fontSize: '11px', color: '#64748b' }}>
                                ₹{Number(order.spareCost || 0).toLocaleString('en-IN')}
                              </span>
                              {(order.spareGstApplied || order.spareHasGst) && (
                                <span className={styles.mobileHiddenBadge} style={{ fontSize: '10px', background: '#d1fae5', color: '#047857', border: '1px solid #a7f3d0', padding: '1px 5px', borderRadius: '4px', fontWeight: '800' }}>
                                  ✔ GST
                                </span>
                              )}
                            </>
                          ) : (
                            <span style={{ fontSize: '10.5px', color: '#94a3b8', fontStyle: 'italic' }}>
                              No parts requested
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Docket Footer: Total Cost + Open Folder Action */}
                  <div className={styles.folderDocketFooter}>
                    <div className={styles.folderCostPill}>
                      <span className={styles.folderCostLabel}>OVERHAUL COST</span>
                      <span className={styles.folderCostAmount}>
                        ₹ {Number(order.totalEstimatedCost || 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {/* Button to Open the Full Comprehensive Work Folder */}
                      <button
                        type="button"
                        className={styles.btnOpenFolder}
                        onClick={() => setOpenFolderOrder(order)}
                        title="Open Full Vehicle Work Folder Details"
                      >
                        <Eye size={13} className={styles.eyeIconMobile} />
                        <FolderOpen size={14} className={styles.folderIconDesktop} />
                        <span className={styles.btnOpenFolderTextDesktop}>📂 Open Work Folder</span>
                        <span className={styles.btnOpenFolderTextMobile}>View Details</span>
                      </button>

                      {/* Quick action to add spare parts while in progress */}
                      {order.overallStatus !== 'Completed & Released' && (
                        <button
                          type="button"
                          className={`${styles.btnSecondaryAction} ${styles.mobileCardHiddenBtn}`}
                          style={{ padding: '6px 8px', fontSize: '11px' }}
                          title="Allocate / Add Spare Parts Requisition"
                          onClick={() => {
                            setAddingSpareOrder(order);
                            setAdditionalSpareData({
                              spareVendorId: order.spareVendorId || spareVendors[0]?.id || 'usr_kalinga_spares',
                              spareItems: [{ id: Date.now(), partName: '', qty: '', unit: 'Nos' }],
                              spareRemarks: ''
                            });
                          }}
                        >
                          <Plus size={12} />
                          <span>Spares</span>
                        </button>
                      )}

                      {/* Shift TT Button (Unlocked when Garage marks Work Done OK) */}
                      {isGarageDone && order.overallStatus !== 'Completed & Released' && (
                        <button
                          type="button"
                          className={styles.btnShift}
                          style={{ padding: '6px 8px', fontSize: '11px' }}
                          onClick={() => {
                            setShiftingOrder(order);
                            const remainingGarages = garages.filter(g => g.id !== order.currentGarageId);
                            setShiftFormData({
                              destinationGarageId: remainingGarages[0]?.id || '',
                              destinationGarageName: remainingGarages[0]?.name || '',
                              shiftReason: 'Shifted for second stage body welding / hydro testing',
                              additionalInstructions: 'Proceed with frame reinforcement'
                            });
                          }}
                          title="Garage 1 finished work! Shift TT to another garage"
                        >
                          <GitBranch size={12} />
                          <span>Shift</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className={`${styles.btnSecondaryAction} ${styles.mobileCardHiddenBtn}`}
                        style={{ padding: '6px 8px' }}
                        onClick={() => setViewingManifest(order)}
                        title="Print Vehicle Maintenance Docket"
                      >
                        <Printer size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. VIEW MODE B: GRAPHICAL FLOW DIAGRAM VIEW */}
      {viewMode === 'diagram' && (
        <div className={styles.diagramCard}>
          <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
            <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: '800' }}>
              Graphical Vehicle Work Allocation & Multi-Leg Shift Pipeline
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
              Visual step-by-step flowchart showing active vehicle dispatches, garage overhaul state, shift progression, and spare parts supply lines.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {filteredOrders.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', background: '#fff', borderRadius: '16px', color: 'var(--text-muted)' }}>
                No vehicle maintenance allocations found. Click <strong>"+ Allocate Work to Garage / Spare"</strong> to dispatch a vehicle.
              </div>
            ) : (
              filteredOrders.map(order => {
              const isGarageDone = order.garageStatus === 'Work Done (OK)' || order.canShiftTT;
              const hasShifted = (order.shiftHistory || []).length > 0;

              return (
                <div key={order.id} className={styles.flowDiagramItem}>
                  <div className={styles.flowDiagramHeader}>
                    <div className={styles.flowHeaderMainRow}>
                      <div className={styles.flowHeaderLeft}>
                        <span className={styles.flowFolderBadge}>Folder #{order.id}</span>
                        <span className={styles.flowTTBadge}>{order.ttNumber}</span>
                        <span className={styles.flowCompanyBadge}>{order.company}</span>
                      </div>
                      <span className={`${styles.flowPriorityBadge} ${
                        order.priority === 'Urgent' ? styles.priorityUrgent : (order.priority === 'High' ? styles.priorityHigh : styles.priorityNormal)
                      }`}>
                        {order.priority}
                      </span>
                    </div>

                    <div className={styles.flowHeaderActionRow}>
                      <div className={styles.flowCostGroup}>
                        <span className={styles.flowCostLabel}>Overhaul Cost:</span>
                        <span className={styles.flowCostBadge}>
                          ₹ {Number(order.totalEstimatedCost || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div className={styles.flowBtnGroup}>
                        <button
                          type="button"
                          className={styles.btnEyeView}
                          onClick={() => setOpenFolderOrder(order)}
                          title="View Full Vehicle Work Folder"
                        >
                          <Eye size={12} />
                          <span>View Details</span>
                        </button>
                        {order.canShiftTT && order.overallStatus !== 'Completed & Released' && (
                          <button
                            type="button"
                            className={styles.btnShift}
                            onClick={() => {
                              setShiftingOrder(order);
                              const remainingGarages = garages.filter(g => g.id !== order.currentGarageId);
                              setShiftFormData({
                                destinationGarageId: remainingGarages[0]?.id || '',
                                destinationGarageName: remainingGarages[0]?.name || '',
                                shiftReason: 'Shifted for second stage body welding / hydro testing',
                                additionalInstructions: 'Proceed with frame reinforcement'
                              });
                            }}
                          >
                            <GitBranch size={11} />
                            <span>Shift TT</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Flow Nodes Diagram Row */}
                  <div className={styles.flowNodesRow}>
                    {/* Node 1: Tanker Truck Origin */}
                    <div className={`${styles.flowNode} ${styles.flowNodeActive}`}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#0284c7', textTransform: 'uppercase' }}>
                        1. Tanker Truck Vehicle
                      </div>
                      <div style={{ fontWeight: '800', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Truck size={16} color="#0284c7" />
                        <span>{order.ttNumber}</span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        Capacity: {order.capacityKL} KL &bull; Driver: {order.driverName}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Issue: {order.problemDescription.slice(0, 50)}...
                      </div>
                    </div>

                    <div className={styles.flowArrow}>
                      <ArrowRight size={20} />
                    </div>

                    {/* Node 2: Initial Garage or Shift History */}
                    {hasShifted ? (
                      <>
                        <div className={`${styles.flowNode} ${styles.flowNodeShifted}`}>
                          <div style={{ fontSize: '11px', fontWeight: '700', color: '#4f46e5', textTransform: 'uppercase' }}>
                            2A. Garage 1 (Shifted Out)
                          </div>
                          <div style={{ fontWeight: '800', fontSize: '13px' }}>
                            {order.shiftHistory[0].fromGarageName}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '700' }}>
                            ✓ Billed: ₹ {order.shiftHistory[0].firstGarageCost || 0}
                          </div>
                          <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                            {order.shiftHistory[0].reason}
                          </div>
                        </div>

                        <div className={styles.flowArrow}>
                          <ArrowRight size={20} color="#4f46e5" />
                        </div>

                        <div className={`${styles.flowNode} ${styles.flowNodeActive}`}>
                          <div style={{ fontSize: '11px', fontWeight: '700', color: '#0284c7', textTransform: 'uppercase' }}>
                            2B. Garage 2 (Active Shift)
                          </div>
                          <div style={{ fontWeight: '800', fontSize: '13px' }}>
                            {order.currentGarageName}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#b45309', fontWeight: '700' }}>
                            Status: {order.garageStatus}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            Est: ₹ {order.garageCost || 0}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className={`${styles.flowNode} ${isGarageDone ? styles.flowNodeReady : styles.flowNodeActive}`}>
                        <div style={{ fontSize: '11px', fontWeight: '700', color: isGarageDone ? '#15803d' : '#0284c7', textTransform: 'uppercase' }}>
                          2. Assigned Garage
                        </div>
                        <div style={{ fontWeight: '800', fontSize: '13px' }}>
                          {order.currentGarageName}
                        </div>
                        <div style={{ fontSize: '11.5px', fontWeight: '800', color: isGarageDone ? '#15803d' : '#b45309' }}>
                          {isGarageDone ? '✓ Work Done (OK)' : '⚡ Work In Progress'}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          Labour: ₹ {Number(order.garageCost || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    )}

                    <div className={styles.flowArrow}>
                      <ArrowRight size={20} />
                    </div>

                    {/* Node 3: Spare Store Requisition */}
                    <div className={`${styles.flowNode} ${order.spareStatus === 'Parts Collected & Billed' ? styles.flowNodeReady : ''}`}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#4338ca', textTransform: 'uppercase' }}>
                        3. Spare Parts Depot
                      </div>
                      <div style={{ fontWeight: '800', fontSize: '13px' }}>
                        {order.spareVendorName || 'No Store Assigned'}
                      </div>
                      {order.hasSpareAllocated ? (
                        <>
                          <div style={{ fontSize: '11.5px', color: order.spareStatus === 'Parts Collected & Billed' ? '#15803d' : '#b45309', fontWeight: '700' }}>
                            {order.spareStatus === 'Parts Collected & Billed' ? '✓ Parts Handed Over' : '⚡ Requisition Sent'}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {order.spareItems?.length ? `${order.spareItems.length} Part(s) Required` : order.sparePartRequired} (₹{order.spareCost || 0})
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          No parts required
                        </div>
                      )}
                      {order.overallStatus !== 'Completed & Released' && (
                        <button
                          type="button"
                          style={{
                            marginTop: '6px',
                            fontSize: '11px',
                            padding: '3px 8px',
                            background: '#e0e7ff',
                            color: '#4338ca',
                            border: '1px solid #c7d2fe',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontWeight: '700'
                          }}
                          onClick={() => {
                            setAddingSpareOrder(order);
                            setAdditionalSpareData({
                              spareVendorId: order.spareVendorId || spareVendors[0]?.id || 'usr_kalinga_spares',
                              spareItems: [{ id: Date.now(), partName: '', qty: '', unit: 'Nos' }],
                              spareRemarks: ''
                            });
                          }}
                        >
                          + {order.hasSpareAllocated ? 'Add More Spares' : 'Allocate Spares'}
                        </button>
                      )}
                    </div>

                    <div className={styles.flowArrow}>
                      <ArrowRight size={20} />
                    </div>

                    {/* Node 4: Release & Passing */}
                    <div className={`${styles.flowNode} ${order.overallStatus === 'Completed & Released' ? styles.flowNodeReady : ''}`} style={{ borderColor: order.overallStatus === 'Completed & Released' ? '#16a34a' : '#cbd5e1' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>
                        4. Final Release
                      </div>
                      <div style={{ fontWeight: '800', fontSize: '13px', color: order.overallStatus === 'Completed & Released' ? '#15803d' : '#64748b' }}>
                        {order.overallStatus}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Verified by Supervisor
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          </div>
        </div>
      )}

      {/* 3. VIEW MODE C: TABLE SPREADSHEET VIEW */}
      {viewMode === 'table' && (
        <div className={styles.tableCard}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Job Folder #</th>
                  <th>Vehicle (TT No.)</th>
                  <th>Company</th>
                  <th>Problem Reported</th>
                  <th>Current Garage & Status</th>
                  <th>Spare Store & Status</th>
                  <th>Total Cost (₹)</th>
                  <th>Shift State</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No vehicle maintenance folders found matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map(order => {
                    const isGarageDone = order.garageStatus === 'Work Done (OK)' || order.canShiftTT;

                    return (
                      <tr key={order.id}>
                        <td>
                          <strong style={{ color: '#0284c7' }}>{order.id}</strong>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{order.entryDate}</div>
                        </td>

                        <td>
                          <span style={{ fontWeight: '800', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Truck size={13} />
                            {order.ttNumber}
                          </span>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {order.driverName} ({order.capacityKL} KL)
                          </div>
                        </td>

                        <td>
                          <span style={{ fontWeight: '700' }}>{order.company}</span>
                        </td>

                        <td>
                          <div style={{ maxWidth: '220px', fontSize: '12px' }} title={order.problemDescription}>
                            {order.problemDescription.slice(0, 60)}...
                          </div>
                        </td>

                        <td>
                          <div style={{ fontWeight: '700', fontSize: '12px' }}>{order.currentGarageName}</div>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: '800',
                            color: isGarageDone ? '#15803d' : '#b45309'
                          }}>
                            {isGarageDone ? '✓ Work Done' : '⚡ ' + order.garageStatus} (₹{order.garageCost || 0})
                          </span>
                        </td>

                        <td>
                          {order.hasSpareAllocated ? (
                            <div>
                              <div style={{ fontWeight: '700', fontSize: '12px' }}>{order.spareVendorName}</div>
                              <span style={{ fontSize: '11px', color: order.spareStatus === 'Parts Collected & Billed' ? '#15803d' : '#b45309', fontWeight: '700' }}>
                                {order.spareStatus === 'Parts Collected & Billed' ? '✓ Handed Over' : '⚡ Pending'} (₹{order.spareCost || 0})
                              </span>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>None</span>
                          )}
                        </td>

                        <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                          ₹ {Number(order.totalEstimatedCost || 0).toLocaleString('en-IN')}
                        </td>

                        <td>
                          {order.canShiftTT ? (
                            <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '800' }}>
                              ⚡ Ready to Shift
                            </span>
                          ) : order.overallStatus === 'Shifted TT' ? (
                            <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '800' }}>
                              Shifted (2nd Garage)
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                              In 1st Garage
                            </span>
                          )}
                        </td>

                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              className={styles.btnSecondaryAction}
                              style={{ padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              onClick={() => setOpenFolderOrder(order)}
                              title="Open Full Vehicle Work Folder"
                            >
                              <FolderOpen size={12} />
                              <span>Folder</span>
                            </button>

                            {order.overallStatus !== 'Completed & Released' && (
                              <button
                                type="button"
                                className={styles.btnSecondaryAction}
                                style={{ padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#e0e7ff', color: '#4338ca', borderColor: '#c7d2fe' }}
                                onClick={() => {
                                  setAddingSpareOrder(order);
                                  setAdditionalSpareData({
                                    spareVendorId: order.spareVendorId || spareVendors[0]?.id || 'usr_kalinga_spares',
                                    spareItems: [{ id: Date.now(), partName: '', qty: '', unit: 'Nos' }],
                                    spareRemarks: ''
                                  });
                                }}
                                title="Allocate / Add Spare Parts Requisition"
                              >
                                <Plus size={12} />
                                <span>Spares</span>
                              </button>
                            )}

                            {order.canShiftTT && (
                              <button
                                type="button"
                                className={styles.btnShift}
                                style={{ padding: '4px 8px', fontSize: '11px' }}
                                onClick={() => {
                                  setShiftingOrder(order);
                                  const remainingGarages = garages.filter(g => g.id !== order.currentGarageId);
                                  setShiftFormData({
                                    destinationGarageId: remainingGarages[0]?.id || '',
                                    destinationGarageName: remainingGarages[0]?.name || '',
                                    shiftReason: 'Shifted for second stage body welding / hydro testing',
                                    additionalInstructions: 'Proceed with frame reinforcement'
                                  });
                                }}
                                title="Shift TT to another garage"
                              >
                                Shift
                              </button>
                            )}

                            <button
                              type="button"
                              className={styles.btnSecondaryAction}
                              style={{ padding: '4px 8px' }}
                              onClick={() => setViewingManifest(order)}
                              title="Print Docket Manifest"
                            >
                              <Printer size={12} />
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
        </>
      )}

      {/* MODAL 1: NEW WORK ALLOCATION TO GARAGE & SPARE */}
      {isCreateModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: '#fef3c7', color: '#d97706', padding: '8px', borderRadius: '10px' }}>
                  <Wrench size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                    Allocate Vehicle Maintenance (Garage & Spare Parts)
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Dispatch vehicle to partner workshop and reserve spare parts from stores.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setIsCreateModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              <div className={styles.modalBody}>
                {/* 1. Vehicle Selection */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Select Tanker Truck (TT No.) * (From TT Master)</label>
                    <select
                      className={styles.formInput}
                      value={formData.ttNumber}
                      onChange={(e) => handleTTSelect(e.target.value)}
                      required
                    >
                      <option value="">-- Select TT Vehicle --</option>
                      {activeTTs.map(t => (
                        <option key={t.id} value={t.ttNumber}>
                          {t.ttNumber} ({t.companyName || 'OMC'} &bull; {t.capacityKL || 20} KL &bull; Driver: {t.driverName || 'Driver'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Priority</label>
                    <select
                      className={styles.formInput}
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    >
                      <option value="Normal">Normal Service</option>
                      <option value="High">High Priority</option>
                      <option value="Urgent">🚨 Urgent Overhaul</option>
                    </select>
                  </div>
                </div>

                {/* 2. Problem Description */}
                <div className={styles.formGroup}>
                  <label>Problem Description / Service Required *</label>
                  <textarea
                    className={styles.formInput}
                    rows={3}
                    placeholder="e.g. Rear axle leaf spring tension bolt replacement & brake drum overhaul..."
                    value={formData.problemDescription}
                    onChange={(e) => setFormData({ ...formData, problemDescription: e.target.value })}
                    required
                  />
                </div>

                {/* 3. Garage Allocation */}
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '14px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: '#b45309', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Wrench size={15} color="#b45309" />
                    <span>Select Authorized Garage Workshop *</span>
                  </div>

                  <div className={styles.formGroup} style={{ marginBottom: '12px' }}>
                    <select
                      className={styles.formInput}
                      value={formData.currentGarageId}
                      onChange={(e) => setFormData({ ...formData, currentGarageId: e.target.value })}
                      required
                      style={{ fontWeight: '700' }}
                    >
                      <option value="">-- Select Partner Garage --</option>
                      {garages.map(g => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.city || g.address}) &bull; {g.contactPerson} ({g.mobile})
                        </option>
                      ))}
                    </select>

                    {/* Auto-fetched Locked GST Applied Badge for Garage */}
                    {formData.currentGarageId && (() => {
                      const selG = garages.find(g => g.id === formData.currentGarageId || g.userId === formData.currentGarageId);
                      const hasGst = Boolean(selG?.gstn && selG.gstn.trim());
                      return (
                        <div style={{
                          background: hasGst ? '#ecfdf5' : '#f8fafc',
                          border: `1px solid ${hasGst ? '#10b981' : '#cbd5e1'}`,
                          borderRadius: '8px',
                          padding: '8px 12px',
                          marginTop: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input
                              type="checkbox"
                              checked={hasGst}
                              disabled
                              readOnly
                              style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'not-allowed' }}
                            />
                            <div>
                              <div style={{ fontSize: '12px', fontWeight: '800', color: hasGst ? '#065f46' : '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span>{hasGst ? '✔ GST Applied' : 'Non-GST Vendor'}</span>
                                {hasGst && (
                                  <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>
                                    GSTIN: {selG.gstn}
                                  </span>
                                )}
                                <span style={{ fontSize: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                                  🔒 Auto-fetched from Profile
                                </span>
                              </div>
                              <div style={{ fontSize: '10.5px', color: hasGst ? '#047857' : '#64748b' }}>
                                {hasGst
                                  ? 'Staff cannot edit or uncheck. 18% GST Tax Invoice will be applied to garage billing.'
                                  : 'No GSTIN registered in garage workshop profile.'}
                              </div>
                            </div>
                          </div>
                          <span style={{ fontSize: '10.5px', fontWeight: '700', color: hasGst ? '#059669' : '#64748b', background: hasGst ? 'rgba(16, 185, 129, 0.15)' : 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '999px' }}>
                            {hasGst ? '18% GST Applicable' : 'Non-GST'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Dynamic Multi-Job Garage Allocation Table */}
                  <div style={{ background: '#ffffff', border: '1px solid #fcd34d', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#b45309', textTransform: 'uppercase' }}>
                        Itemized Garage Repair Jobs / Tasks ({formData.garageJobs?.length || 0} Jobs)
                      </span>
                      <button
                        type="button"
                        style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                        onClick={addFormDataGarageJob}
                      >
                        <Plus size={12} />
                        <span>+ Add Job</span>
                      </button>
                    </div>

                    {formData.garageJobs?.map((job, idx) => (
                      <div key={job.id || idx} style={{ display: 'grid', gridTemplateColumns: '26px 1fr 32px', gap: '8px', alignItems: 'center' }}>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#b45309', textAlign: 'center' }}>#{idx + 1}</div>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Job / Repair Task (e.g. Rear axle brake overhaul, Leaf spring renewal)"
                          value={job.jobTitle}
                          onChange={(e) => updateFormDataGarageJob(idx, 'jobTitle', e.target.value)}
                          required
                        />
                        {formData.garageJobs.length > 1 ? (
                          <button
                            type="button"
                            className={styles.btnDeleteItem}
                            onClick={() => removeFormDataGarageJob(idx)}
                            title="Remove this job"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : (
                          <div style={{ width: '32px' }} />
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={addFormDataGarageJob}
                      style={{ marginTop: '4px', width: '100%', background: '#fffbeb', border: '1px dashed #f59e0b', color: '#b45309', padding: '8px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                    >
                      <Plus size={14} />
                      <span>+ Add Another Job / Repair Task to Garage</span>
                    </button>
                  </div>
                </div>

                {/* 4. Spare Store Allocation (Optional) */}
                <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '10px', padding: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#6d28d9', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Store size={15} color="#6d28d9" />
                      <span>Also Allocate Spare Part Requisition for this TT?</span>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formData.hasSpareAllocated}
                        onChange={(e) => setFormData({
                          ...formData,
                          hasSpareAllocated: e.target.checked,
                          spareVendorId: e.target.checked ? (spareVendors[0]?.id || '') : ''
                        })}
                      />
                      <span>Yes, Allocate Spares</span>
                    </label>
                  </div>

                  {formData.hasSpareAllocated && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                      <div className={styles.formGroup}>
                        <label>Select Spare Parts Supplier Store</label>
                        <select
                          className={styles.formInput}
                          value={formData.spareVendorId}
                          onChange={(e) => setFormData({ ...formData, spareVendorId: e.target.value })}
                          required={formData.hasSpareAllocated}
                        >
                          <option value="">-- Select Spare Store --</option>
                          {spareVendors.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.city || s.address}) &bull; {s.contactPerson}
                            </option>
                          ))}
                        </select>

                        {/* Auto-fetched Locked GST Applied Badge for Spare Store */}
                        {formData.spareVendorId && (() => {
                          const selS = spareVendors.find(s => s.id === formData.spareVendorId || s.userId === formData.spareVendorId);
                          const hasGst = Boolean(selS?.gstn && selS.gstn.trim());
                          return (
                            <div style={{
                              background: hasGst ? '#ecfdf5' : '#f8fafc',
                              border: `1px solid ${hasGst ? '#10b981' : '#cbd5e1'}`,
                              borderRadius: '8px',
                              padding: '8px 12px',
                              marginTop: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '8px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input
                                  type="checkbox"
                                  checked={hasGst}
                                  disabled
                                  readOnly
                                  style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'not-allowed' }}
                                />
                                <div>
                                  <div style={{ fontSize: '12px', fontWeight: '800', color: hasGst ? '#065f46' : '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <span>{hasGst ? '✔ GST Applied' : 'Non-GST Store'}</span>
                                    {hasGst && (
                                      <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>
                                        GSTIN: {selS.gstn}
                                      </span>
                                    )}
                                    <span style={{ fontSize: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                                      🔒 Auto-fetched from Profile
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '10.5px', color: hasGst ? '#047857' : '#64748b' }}>
                                    {hasGst
                                      ? 'Staff cannot edit or uncheck. Store profile has registered GSTIN.'
                                      : 'No GSTIN registered in spare store profile.'}
                                  </div>
                                </div>
                              </div>
                              <span style={{ fontSize: '10.5px', fontWeight: '700', color: hasGst ? '#059669' : '#64748b', background: hasGst ? 'rgba(16, 185, 129, 0.15)' : 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '999px' }}>
                                {hasGst ? 'Tax Invoice Store' : 'Non-GST'}
                              </span>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Dynamic Multi-Item Requisition Table with [+] Add Item (User Requirement) */}
                      <div className={styles.dynamicItemsCard}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#4338ca', textTransform: 'uppercase' }}>
                            Itemized Spare Parts List ({formData.spareItems?.length || 0} items)
                          </span>
                        </div>

                        {formData.spareItems?.map((item, idx) => (
                          <div key={item.id || idx} className={styles.dynamicItemRow}>
                            <div className={styles.dynamicItemIndex}>#{idx + 1}</div>
                            <input
                              type="text"
                              className={styles.formInput}
                              placeholder="Part / Item Description (e.g. Brake Shoe, Oil Filter)"
                              value={item.partName}
                              onChange={(e) => updateFormDataSpareItem(idx, 'partName', e.target.value)}
                              required={formData.hasSpareAllocated}
                            />
                            <input
                              type="number"
                              min="1"
                              className={styles.formInput}
                              placeholder="e.g. 1"
                              value={item.qty}
                              onChange={(e) => updateFormDataSpareItem(idx, 'qty', sanitizeNumericInput(e.target.value))}
                              required={formData.hasSpareAllocated}
                            />
                            <select
                              className={styles.formInput}
                              value={item.unit || 'Nos'}
                              onChange={(e) => updateFormDataSpareItem(idx, 'unit', e.target.value)}
                            >
                              <option value="Nos">Nos</option>
                              <option value="Sets">Sets</option>
                              <option value="Pcs">Pcs</option>
                              <option value="Buckets">Buckets</option>
                              <option value="Ltrs">Ltrs</option>
                              <option value="Mtrs">Mtrs</option>
                            </select>
                            {formData.spareItems.length > 1 ? (
                              <button
                                type="button"
                                className={styles.btnDeleteItem}
                                onClick={() => removeFormDataSpareItem(idx)}
                                title="Remove Part Item"
                              >
                                <Trash2 size={13} />
                              </button>
                            ) : (
                              <div />
                            )}
                          </div>
                        ))}

                        <button
                          type="button"
                          className={styles.btnAddItem}
                          onClick={addFormDataSpareItem}
                        >
                          <Plus size={14} />
                          <span>+ Add Another Part / Item</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.btnSecondaryAction}
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <ButtonSpinner size={16} /> : <CheckCircle2 size={16} />}
                  <span>{isSubmitting ? 'Allocating...' : 'Dispatch & Allocate Vehicle'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: SHIFT TT TO ANOTHER GARAGE */}
      {shiftingOrder && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: '#dcfce7', color: '#15803d', padding: '8px', borderRadius: '10px' }}>
                  <GitBranch size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#15803d' }}>
                    Shift TT {shiftingOrder.ttNumber} to 2nd Garage
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Initial garage <strong>{shiftingOrder.currentGarageName}</strong> has finished work (OK). Route vehicle to next destination garage.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setShiftingOrder(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleShiftSubmit}>
              <div className={styles.modalBody}>
                {/* 1st Garage Summary */}
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '12px 14px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#166534', marginBottom: '4px' }}>
                    ✓ Work Completed at 1st Garage:
                  </div>
                  <div style={{ fontSize: '13px', color: '#0f172a' }}>
                    {shiftingOrder.currentGarageName} &bull; Labour Cost: <strong>₹ {Number(shiftingOrder.garageCost || 0).toLocaleString('en-IN')}</strong>
                    {shiftingOrder.garageBillNo && ` (Bill #${shiftingOrder.garageBillNo})`}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#15803d', marginTop: '2px' }}>
                    Remarks: "{shiftingOrder.garageRemarks || 'Completed'}"
                  </div>
                </div>

                {/* 2nd Destination Garage Selection */}
                <div className={styles.formGroup}>
                  <label>Select Destination Garage Workshop *</label>
                  <select
                    className={styles.formInput}
                    value={shiftFormData.destinationGarageId}
                    onChange={(e) => {
                      const selId = e.target.value;
                      const g = garages.find(item => item.id === selId);
                      setShiftFormData({
                        ...shiftFormData,
                        destinationGarageId: selId,
                        destinationGarageName: g?.name || ''
                      });
                    }}
                    required
                    style={{ fontWeight: '700' }}
                  >
                    <option value="">-- Select Next Garage --</option>
                    {garages
                      .filter(g => g.id !== shiftingOrder.currentGarageId)
                      .map(g => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.city || g.address}) &bull; {g.specialization || 'Body & Alignment'}
                        </option>
                      ))}
                  </select>

                  {/* Auto-fetched Locked GST Applied Badge for Destination Garage */}
                  {shiftFormData.destinationGarageId && (() => {
                    const selG = garages.find(g => g.id === shiftFormData.destinationGarageId || g.userId === shiftFormData.destinationGarageId);
                    const hasGst = Boolean(selG?.gstn && selG.gstn.trim());
                    return (
                      <div style={{
                        background: hasGst ? '#ecfdf5' : '#f8fafc',
                        border: `1px solid ${hasGst ? '#10b981' : '#cbd5e1'}`,
                        borderRadius: '8px',
                        padding: '8px 12px',
                        marginTop: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="checkbox"
                            checked={hasGst}
                            disabled
                            readOnly
                            style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'not-allowed' }}
                          />
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: '800', color: hasGst ? '#065f46' : '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span>{hasGst ? '✔ GST Applied' : 'Non-GST Vendor'}</span>
                              {hasGst && (
                                <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>
                                  GSTIN: {selG.gstn}
                                </span>
                              )}
                              <span style={{ fontSize: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                                🔒 Auto-fetched from Profile
                              </span>
                            </div>
                            <div style={{ fontSize: '10.5px', color: hasGst ? '#047857' : '#64748b' }}>
                              {hasGst
                                ? 'Staff cannot edit or uncheck. 18% GST Tax Invoice will be applied.'
                                : 'No GSTIN registered in garage workshop profile.'}
                            </div>
                          </div>
                        </div>
                        <span style={{ fontSize: '10.5px', fontWeight: '700', color: hasGst ? '#059669' : '#64748b', background: hasGst ? 'rgba(16, 185, 129, 0.15)' : 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '999px' }}>
                          {hasGst ? '18% GST' : 'Non-GST'}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <div className={styles.formGroup}>
                  <label>Reason for Shifting TT *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={shiftFormData.shiftReason}
                    onChange={(e) => setShiftFormData({ ...shiftFormData, shiftReason: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Instructions for 2nd Garage Workshop</label>
                  <textarea
                    className={styles.formInput}
                    rows={2}
                    value={shiftFormData.additionalInstructions}
                    onChange={(e) => setShiftFormData({ ...shiftFormData, additionalInstructions: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.btnSecondaryAction}
                  onClick={() => setShiftingOrder(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnShift}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <ButtonSpinner size={15} /> : <GitBranch size={15} />}
                  <span>{isSubmitting ? 'Shifting TT...' : 'Confirm & Shift TT Dispatch'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ADD / ALLOCATE SPARE REQUISITIONS TO EXISTING ORDER (Dynamic Multi-Item) */}
      {addingSpareOrder && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '620px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Store size={22} color="#4f46e5" />
                <div>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                    Allocate Spare Parts Requisition &bull; {addingSpareOrder.ttNumber}
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Folder #{addingSpareOrder.id} &bull; Workshop: <strong>{addingSpareOrder.currentGarageName}</strong>
                  </p>
                </div>
              </div>
              <button type="button" className={styles.closeBtn} onClick={() => setAddingSpareOrder(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await workAllocationService.addSpareRequisition(
                  addingSpareOrder.id,
                  additionalSpareData.spareVendorId,
                  (additionalSpareData.spareItems || []).map(it => ({ ...it, qty: Number(it.qty || 1) })),
                  additionalSpareData.spareRemarks
                );
                alert(`Spare parts requisition successfully sent to store for TT ${addingSpareOrder.ttNumber}!`);
                setAddingSpareOrder(null);
                await loadAllData();
              } catch (err) {
                alert(`Requisition failed: ${err.message}`);
              }
            }}>
              <div className={styles.modalBody}>
                {/* Vehicle & Workshop Context Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px', fontSize: '12.5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0f172a' }}>
                    <span>🚛 <strong>Vehicle TT:</strong> {addingSpareOrder.ttNumber} ({addingSpareOrder.company} &bull; {addingSpareOrder.capacityKL} KL)</span>
                    <span>👤 <strong>Driver:</strong> {addingSpareOrder.driverName}</span>
                  </div>
                  <div style={{ marginTop: '4px', color: '#64748b', fontSize: '11.5px' }}>
                    Current Garage: <strong>{addingSpareOrder.currentGarageName}</strong> ({addingSpareOrder.garageStatus})
                  </div>
                </div>

                {/* Spare Store Selection */}
                <div className={styles.formGroup}>
                  <label>Select Authorized Spare Parts Store *</label>
                  <select
                    className={styles.formInput}
                    value={additionalSpareData.spareVendorId}
                    onChange={(e) => setAdditionalSpareData({ ...additionalSpareData, spareVendorId: e.target.value })}
                    required
                    style={{ fontWeight: '700' }}
                  >
                    <option value="">-- Select Spare Store --</option>
                    {spareVendors.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.city || s.address}) &bull; {s.contactPerson} ({s.mobile})
                      </option>
                    ))}
                  </select>

                  {/* Auto-fetched Locked GST Applied Badge for Spare Store */}
                  {additionalSpareData.spareVendorId && (() => {
                    const selS = spareVendors.find(s => s.id === additionalSpareData.spareVendorId || s.userId === additionalSpareData.spareVendorId);
                    const hasGst = Boolean(selS?.gstn && selS.gstn.trim());
                    return (
                      <div style={{
                        background: hasGst ? '#ecfdf5' : '#f8fafc',
                        border: `1px solid ${hasGst ? '#10b981' : '#cbd5e1'}`,
                        borderRadius: '8px',
                        padding: '8px 12px',
                        marginTop: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="checkbox"
                            checked={hasGst}
                            disabled
                            readOnly
                            style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'not-allowed' }}
                          />
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: '800', color: hasGst ? '#065f46' : '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span>{hasGst ? '✔ GST Applied' : 'Non-GST Store'}</span>
                              {hasGst && (
                                <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>
                                  GSTIN: {selS.gstn}
                                </span>
                              )}
                              <span style={{ fontSize: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                                🔒 Auto-fetched from Profile
                              </span>
                            </div>
                            <div style={{ fontSize: '10.5px', color: hasGst ? '#047857' : '#64748b' }}>
                              {hasGst
                                ? 'Staff cannot edit or uncheck. Store profile has registered GSTIN.'
                                : 'No GSTIN registered in spare store profile.'}
                            </div>
                          </div>
                        </div>
                        <span style={{ fontSize: '10.5px', fontWeight: '700', color: hasGst ? '#059669' : '#64748b', background: hasGst ? 'rgba(16, 185, 129, 0.15)' : 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '999px' }}>
                          {hasGst ? 'Tax Invoice' : 'Non-GST'}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                {/* Dynamic Itemized Parts List with [+] button */}
                <div className={styles.dynamicItemsCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#4338ca', textTransform: 'uppercase' }}>
                      Requisition Items ({additionalSpareData.spareItems?.length || 0} items)
                    </span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>
                      Specify each required part with quantity & unit
                    </span>
                  </div>

                  {additionalSpareData.spareItems?.map((item, idx) => (
                    <div key={item.id || idx} className={styles.dynamicItemRow}>
                      <div className={styles.dynamicItemIndex}>#{idx + 1}</div>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="Part / Item Description (e.g. Brake Shoe 16-Hole)"
                        value={item.partName}
                        onChange={(e) => updateAdditionalSpareItem(idx, 'partName', e.target.value)}
                        required
                      />
                      <input
                        type="number"
                        min="1"
                        className={styles.formInput}
                        placeholder="e.g. 1"
                        value={item.qty}
                        onChange={(e) => updateAdditionalSpareItem(idx, 'qty', sanitizeNumericInput(e.target.value))}
                        required
                      />
                      <select
                        className={styles.formInput}
                        value={item.unit || 'Nos'}
                        onChange={(e) => updateAdditionalSpareItem(idx, 'unit', e.target.value)}
                      >
                        <option value="Nos">Nos</option>
                        <option value="Sets">Sets</option>
                        <option value="Pcs">Pcs</option>
                        <option value="Buckets">Buckets</option>
                        <option value="Ltrs">Ltrs</option>
                        <option value="Mtrs">Mtrs</option>
                      </select>
                      {additionalSpareData.spareItems.length > 1 ? (
                        <button
                          type="button"
                          className={styles.btnDeleteItem}
                          onClick={() => removeAdditionalSpareItem(idx)}
                          title="Remove Item"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : (
                        <div />
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    className={styles.btnAddItem}
                    onClick={addAdditionalSpareItem}
                  >
                    <Plus size={14} />
                    <span>+ Add Another Part / Item</span>
                  </button>
                </div>

                <div className={styles.formGroup}>
                  <label>Store Delivery Instructions / Requisition Notes</label>
                  <textarea
                    className={styles.formInput}
                    rows={2}
                    placeholder="e.g. Vehicle driver Ramesh will collect items from counter with vehicle slip..."
                    value={additionalSpareData.spareRemarks}
                    onChange={(e) => setAdditionalSpareData({ ...additionalSpareData, spareRemarks: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondaryAction} onClick={() => setAddingSpareOrder(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} style={{ background: '#4338ca' }}>
                  <Store size={15} />
                  <span>Send Requisition to Store</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULL COMPREHENSIVE WORK FOLDER DOSSIER MODAL (User Requirement) */}
      {openFolderOrder && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '880px', width: '95%' }}>
            {/* Modal Header */}
            <div className={styles.modalHeader} style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ background: '#e0f2fe', color: '#0284c7', padding: '10px', borderRadius: '12px' }}>
                  <FolderOpen size={24} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
                      Job Docket Folder #{openFolderOrder.id} &bull; {openFolderOrder.ttNumber}
                    </h2>
                    <span className={`${styles.priorityBadge} ${
                      openFolderOrder.priority === 'Urgent'
                        ? styles.priorityUrgent
                        : openFolderOrder.priority === 'High'
                        ? styles.priorityHigh
                        : styles.priorityNormal
                    }`}>
                      {openFolderOrder.priority}
                    </span>
                    <span style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      fontWeight: '800',
                      background: openFolderOrder.overallStatus === 'Completed & Released' ? '#f3e8ff' : openFolderOrder.overallStatus === 'Ready for Shift' ? '#dcfce7' : '#e0f2fe',
                      color: openFolderOrder.overallStatus === 'Completed & Released' ? '#7c3aed' : openFolderOrder.overallStatus === 'Ready for Shift' ? '#15803d' : '#0369a1'
                    }}>
                      {openFolderOrder.overallStatus}
                    </span>
                  </div>
                  <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                    Operating OMC: <strong>{openFolderOrder.company}</strong> ({openFolderOrder.capacityKL} KL) &bull; Driver: <strong>{openFolderOrder.driverName}</strong> &bull; Dispatch: {openFolderOrder.entryDate}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setOpenFolderOrder(null)}
                title="Close Folder View"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className={styles.modalBody} style={{ gap: '18px' }}>
              {/* Section A: Reported Issue & Driver Dossier */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', fontSize: '12.5px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', marginBottom: '10px' }}>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Fleet Vehicle TT</span>
                    <div style={{ fontWeight: '800', fontSize: '14px', color: '#0284c7' }}>{openFolderOrder.ttNumber}</div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Operating Company</span>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{openFolderOrder.company} ({openFolderOrder.capacityKL} KL)</div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Assigned Driver</span>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{openFolderOrder.driverName} {openFolderOrder.driverMobile ? `(${openFolderOrder.driverMobile})` : ''}</div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Fleet Supervisor</span>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{openFolderOrder.supervisorName}</div>
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#0369a1', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                    Reported Problem / Job Description:
                  </span>
                  <div style={{ fontSize: '13px', color: '#1e293b', lineHeight: 1.5 }}>
                    {openFolderOrder.problemDescription}
                  </div>
                </div>
              </div>

              {/* Section B: Workshop Overhaul (Current Garage & History) */}
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#b45309', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Wrench size={16} />
                    <span>1. Workshop Overhaul & Labour Repairs</span>
                  </div>
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: '800',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    background: (openFolderOrder.garageStatus === 'Work Done (OK)' || openFolderOrder.canShiftTT) ? '#dcfce7' : '#fef3c7',
                    color: (openFolderOrder.garageStatus === 'Work Done (OK)' || openFolderOrder.canShiftTT) ? '#15803d' : '#b45309'
                  }}>
                    {(openFolderOrder.garageStatus === 'Work Done (OK)' || openFolderOrder.canShiftTT) ? '✓ Work Done (OK)' : '⚡ ' + openFolderOrder.garageStatus}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', fontSize: '12.5px', background: '#ffffff', padding: '10px 12px', borderRadius: '8px', border: '1px solid #fcd34d' }}>
                  <div>
                    <span style={{ color: '#78350f', fontSize: '11px', fontWeight: '700' }}>Active Workshop:</span>
                    <div style={{ fontWeight: '800', fontSize: '13.5px', color: '#0f172a' }}>{openFolderOrder.currentGarageName}</div>
                  </div>
                  <div>
                    <span style={{ color: '#78350f', fontSize: '11px', fontWeight: '700' }}>Labour & Repair Cost:</span>
                    <div style={{ fontWeight: '800', fontSize: '14px', color: '#b45309' }}>
                      ₹ {Number(openFolderOrder.garageCost || 0).toLocaleString('en-IN')}
                      {openFolderOrder.garageBillNo && <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '500' }}> (Bill #{openFolderOrder.garageBillNo})</span>}
                    </div>
                  </div>
                  <div>
                    <span style={{ color: '#78350f', fontSize: '11px', fontWeight: '700' }}>Workshop Remarks:</span>
                    <div style={{ fontStyle: 'italic', color: '#334155' }}>
                      "{openFolderOrder.garageRemarks || 'In Progress'}"
                    </div>
                  </div>
                </div>

                {/* Itemized Garage Jobs List if present */}
                {Array.isArray(openFolderOrder.garageJobs) && openFolderOrder.garageJobs.length > 0 && (
                  <div style={{ marginTop: '10px', background: '#ffffff', border: '1px solid #fcd34d', borderRadius: '8px', padding: '10px 14px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#b45309', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Wrench size={13} />
                      <span>Allocated Garage Repair Jobs Breakdown ({openFolderOrder.garageJobs.length} Jobs):</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {openFolderOrder.garageJobs.map((j, idx) => (
                        <div key={j.id || idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#fffbeb', borderRadius: '6px', fontSize: '12px', border: '1px solid #fef3c7' }}>
                          <span><strong>#{idx + 1}.</strong> {j.jobTitle || j.title || j.description}</span>
                          <span style={{ fontWeight: '800', color: '#b45309' }}>
                            {j.price ? `₹ ${Number(j.price).toLocaleString('en-IN')}` : 'Pricing in Progress'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Shift History if shifted from Garage 1 */}
                {openFolderOrder.shiftHistory?.length > 0 && (
                  <div style={{ marginTop: '10px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#1e40af', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <GitBranch size={13} />
                      <span>Shift History & Multi-Garage Progress:</span>
                    </div>
                    {openFolderOrder.shiftHistory.map((sh, idx) => (
                      <div key={idx} style={{ fontSize: '12px', color: '#1e3a8a' }}>
                        &bull; Shifted from <strong>{sh.fromGarageName}</strong> (Billed ₹{Number(sh.firstGarageCost || 0).toLocaleString('en-IN')}) &bull; Date: {sh.shiftedAt ? sh.shiftedAt.slice(0, 10) : 'Recorded'}
                        <div style={{ fontSize: '11px', color: '#3b82f6', marginLeft: '12px' }}>Reason: "{sh.reason}"</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section C: Spare Parts Requisition & Procurement (Itemized List) */}
              <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '10px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#6d28d9', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Store size={16} />
                    <span>2. Spare Parts Store Procurement & Requisitions</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {openFolderOrder.hasSpareAllocated && (
                      <span style={{
                        fontSize: '11.5px',
                        fontWeight: '800',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        background: openFolderOrder.spareStatus === 'Parts Collected & Billed' ? '#dcfce7' : '#e0e7ff',
                        color: openFolderOrder.spareStatus === 'Parts Collected & Billed' ? '#15803d' : '#4338ca'
                      }}>
                        {openFolderOrder.spareStatus === 'Parts Collected & Billed' ? '✓ Parts Handed Over & Billed' : '⚡ ' + openFolderOrder.spareStatus}
                      </span>
                    )}

                    {/* Button to add spare parts directly inside folder */}
                    {openFolderOrder.overallStatus !== 'Completed & Released' && (
                      <button
                        type="button"
                        className={styles.btnSecondaryAction}
                        style={{ padding: '3px 10px', fontSize: '11.5px', background: '#ffffff', color: '#4338ca', borderColor: '#a5b4fc', fontWeight: '700' }}
                        onClick={() => {
                          setAddingSpareOrder(openFolderOrder);
                          setAdditionalSpareData({
                            spareVendorId: openFolderOrder.spareVendorId || spareVendors[0]?.id || 'usr_kalinga_spares',
                            spareItems: [{ id: Date.now(), partName: '', qty: '', unit: 'Nos' }],
                            spareRemarks: ''
                          });
                        }}
                      >
                        <Plus size={12} />
                        <span>+ Add / Allocate More Spares</span>
                      </button>
                    )}
                  </div>
                </div>

                {openFolderOrder.hasSpareAllocated ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', background: '#ffffff', padding: '8px 12px', borderRadius: '8px', border: '1px solid #c7d2fe' }}>
                      <span>🏬 <strong>Supplier Store:</strong> {openFolderOrder.spareVendorName}</span>
                      <span style={{ color: '#059669', fontWeight: '800' }}>
                        Billed Parts Cost: ₹ {Number(openFolderOrder.spareCost || 0).toLocaleString('en-IN')}
                        {openFolderOrder.spareBillNo && ` (Bill #${openFolderOrder.spareBillNo})`}
                      </span>
                    </div>

                    {/* Itemized Table */}
                    {Array.isArray(openFolderOrder.spareItems) && openFolderOrder.spareItems.length > 0 ? (
                      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                        <table style={{ width: '100%', fontSize: '12.5px', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b', fontSize: '11.5px' }}>
                              <th style={{ padding: '8px 12px', width: '40px' }}>#</th>
                              <th style={{ padding: '8px 12px' }}>Part / Item Description</th>
                              <th style={{ padding: '8px 12px', textAlign: 'right', width: '120px' }}>Required Quantity</th>
                            </tr>
                          </thead>
                          <tbody>
                            {openFolderOrder.spareItems.map((it, idx) => (
                              <tr key={it.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '8px 12px', color: '#94a3b8' }}>{idx + 1}</td>
                                <td style={{ padding: '8px 12px', fontWeight: '600', color: '#0f172a' }}>{it.partName}</td>
                                <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '800', color: '#4338ca' }}>
                                  {it.qty} {it.unit || 'Nos'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}>
                        <strong>Requisitioned Part:</strong> {openFolderOrder.sparePartRequired} ({openFolderOrder.spareQty} {openFolderOrder.spareUnit || 'Nos'})
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ background: '#ffffff', padding: '14px', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                    No spare parts store has been allocated for this vehicle yet. Click <strong>"+ Add / Allocate More Spares"</strong> above to assign required items anytime.
                  </div>
                )}
              </div>

              {/* Section D: Financial Breakdown Banner */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', background: '#ecfdf5', border: '1.5px solid #a7f3d0', borderRadius: '10px', padding: '14px 18px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#166534', textTransform: 'uppercase' }}>Workshop Labour Cost</span>
                  <div style={{ fontSize: '16px', fontWeight: '800', color: '#b45309' }}>
                    ₹ {Number(openFolderOrder.garageCost || 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#166534', textTransform: 'uppercase' }}>Spare Parts Total Cost</span>
                  <div style={{ fontSize: '16px', fontWeight: '800', color: '#4338ca' }}>
                    ₹ {Number(openFolderOrder.spareCost || 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>TOTAL OVERHAUL EXPENDITURE</span>
                  <div style={{ fontSize: '20px', fontWeight: '900', color: '#059669' }}>
                    ₹ {Number(openFolderOrder.totalEstimatedCost || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className={styles.modalFooter} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {/* Allocate Spares button */}
                {openFolderOrder.overallStatus !== 'Completed & Released' && (
                  <button
                    type="button"
                    className={styles.btnSecondaryAction}
                    style={{ background: '#e0e7ff', color: '#4338ca', borderColor: '#c7d2fe', fontWeight: '700' }}
                    onClick={() => {
                      setAddingSpareOrder(openFolderOrder);
                      setAdditionalSpareData({
                        spareVendorId: openFolderOrder.spareVendorId || spareVendors[0]?.id || 'usr_kalinga_spares',
                        spareItems: [{ id: Date.now(), partName: '', qty: '', unit: 'Nos' }],
                        spareRemarks: ''
                      });
                    }}
                  >
                    <Plus size={14} />
                    <span>+ Allocate Spares</span>
                  </button>
                )}

                {/* Shift TT Button (if garage work done) */}
                {(openFolderOrder.garageStatus === 'Work Done (OK)' || openFolderOrder.canShiftTT) && openFolderOrder.overallStatus !== 'Completed & Released' && (
                  <button
                    type="button"
                    className={styles.btnShift}
                    onClick={() => {
                      setShiftingOrder(openFolderOrder);
                      const remainingGarages = garages.filter(g => g.id !== openFolderOrder.currentGarageId);
                      setShiftFormData({
                        destinationGarageId: remainingGarages[0]?.id || '',
                        destinationGarageName: remainingGarages[0]?.name || '',
                        shiftReason: 'Shifted for second stage body welding / hydro testing',
                        additionalInstructions: 'Proceed with frame reinforcement'
                      });
                    }}
                  >
                    <GitBranch size={14} />
                    <span>⚡ Shift TT to 2nd Garage</span>
                  </button>
                )}

                {/* Release TT button */}
                {openFolderOrder.overallStatus !== 'Completed & Released' && (
                  <button
                    type="button"
                    className={styles.btnSecondaryAction}
                    style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0', fontWeight: '700' }}
                    onClick={() => handleCompleteOrder(openFolderOrder)}
                  >
                    <CheckCircle2 size={14} />
                    <span>Release TT (Mark Completed)</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className={styles.btnSecondaryAction}
                  onClick={() => setViewingManifest(openFolderOrder)}
                >
                  <Printer size={14} />
                  <span>Print Dossier</span>
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => setOpenFolderOrder(null)}
                >
                  Close Folder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: PRINTABLE WORK FOLDER MANIFEST */}
      {viewingManifest && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '640px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Printer size={18} color="#0284c7" />
                <h2 style={{ margin: 0 }}>Vehicle Maintenance Docket &bull; Folder #{viewingManifest.id}</h2>
              </div>
              <button type="button" className={styles.closeBtn} onClick={() => setViewingManifest(null)}>
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody} id="printableJobFolder">
              <div style={{ border: '2px solid #0f172a', padding: '20px', borderRadius: '10px', background: '#fff' }}>
                <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '12px', marginBottom: '14px' }}>
                  <div style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '0.5px' }}>
                    OMM MAA LOGIVENTURES PVT LTD
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>
                    FLEET MAINTENANCE DISPATCH & WORK ORDER DOCKET
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', marginBottom: '14px' }}>
                  <div><strong>ORDER ID:</strong> {viewingManifest.id}</div>
                  <div><strong>DISPATCH DATE:</strong> {viewingManifest.entryDate}</div>
                  <div><strong>VEHICLE TT NO:</strong> <span style={{ fontSize: '14px', fontWeight: '900', color: '#0284c7' }}>{viewingManifest.ttNumber}</span></div>
                  <div><strong>OPERATING OMC:</strong> {viewingManifest.company} ({viewingManifest.capacityKL} KL)</div>
                  <div><strong>DRIVER NAME:</strong> {viewingManifest.driverName}</div>
                  <div><strong>SUPERVISOR:</strong> {viewingManifest.supervisorName}</div>
                </div>

                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '10px', borderRadius: '6px', fontSize: '12px', marginBottom: '14px' }}>
                  <strong>REPORTED WORK:</strong> {viewingManifest.problemDescription}
                </div>

                <div style={{ fontSize: '12.5px', fontWeight: '800', marginBottom: '6px', color: '#b45309' }}>
                  1. WORKSHOP OVERHAUL BREAKDOWN:
                </div>
                <div style={{ fontSize: '12px', marginBottom: '10px', paddingLeft: '8px' }}>
                  <div>&bull; Current Garage: <strong>{viewingManifest.currentGarageName}</strong> ({viewingManifest.garageStatus})</div>
                  <div>&bull; Labour / Repair Billed: <strong>₹ {Number(viewingManifest.garageCost || 0).toLocaleString('en-IN')}</strong> {viewingManifest.garageBillNo && `(Bill: ${viewingManifest.garageBillNo})`}</div>
                  {Array.isArray(viewingManifest.garageJobs) && viewingManifest.garageJobs.length > 0 && (
                    <div style={{ margin: '6px 0 10px', border: '1px solid #fed7aa', borderRadius: '4px', overflow: 'hidden' }}>
                      <table style={{ width: '100%', fontSize: '11px', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ background: '#fffbeb', borderBottom: '1px solid #fde68a', textAlign: 'left' }}>
                            <th style={{ padding: '3px 6px' }}>#</th>
                            <th style={{ padding: '3px 6px' }}>Job / Repair Task</th>
                            <th style={{ padding: '3px 6px', textAlign: 'right' }}>Cost (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewingManifest.garageJobs.map((j, idx) => (
                            <tr key={idx} style={{ borderBottom: '1px solid #fff7ed' }}>
                              <td style={{ padding: '3px 6px' }}>{idx + 1}</td>
                              <td style={{ padding: '3px 6px', fontWeight: '600' }}>{j.jobTitle || j.title || j.description}</td>
                              <td style={{ padding: '3px 6px', textAlign: 'right', fontWeight: '700' }}>{j.price ? `₹ ${Number(j.price).toLocaleString('en-IN')}` : '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {viewingManifest.shiftHistory?.length > 0 && (
                    <div style={{ marginTop: '4px', color: '#4f46e5' }}>
                      &bull; Shifted from: {viewingManifest.shiftHistory[0].fromGarageName} (Cost: ₹{viewingManifest.shiftHistory[0].firstGarageCost})
                    </div>
                  )}
                </div>

                {viewingManifest.hasSpareAllocated && (
                  <>
                    <div style={{ fontSize: '12.5px', fontWeight: '800', marginBottom: '6px', color: '#4338ca' }}>
                      2. SPARE PARTS PROCUREMENT BREAKDOWN:
                    </div>
                    <div style={{ fontSize: '12px', marginBottom: '14px', paddingLeft: '8px' }}>
                      <div>&bull; Store: <strong>{viewingManifest.spareVendorName}</strong> ({viewingManifest.spareStatus})</div>
                      {Array.isArray(viewingManifest.spareItems) && viewingManifest.spareItems.length > 0 ? (
                        <div style={{ margin: '6px 0', border: '1px solid #cbd5e1', borderRadius: '4px', overflow: 'hidden' }}>
                          <table style={{ width: '100%', fontSize: '11px', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                                <th style={{ padding: '3px 6px' }}>#</th>
                                <th style={{ padding: '3px 6px' }}>Part Description</th>
                                <th style={{ padding: '3px 6px', textAlign: 'right' }}>Qty</th>
                              </tr>
                            </thead>
                            <tbody>
                              {viewingManifest.spareItems.map((it, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid #f8fafc' }}>
                                  <td style={{ padding: '3px 6px' }}>{idx + 1}</td>
                                  <td style={{ padding: '3px 6px', fontWeight: '600' }}>{it.partName}</td>
                                  <td style={{ padding: '3px 6px', textAlign: 'right', fontWeight: '700' }}>{it.qty} {it.unit || 'Nos'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div>&bull; Item: {viewingManifest.sparePartRequired} ({viewingManifest.spareQty} {viewingManifest.spareUnit})</div>
                      )}
                      <div>&bull; Parts Billed: <strong>₹ {Number(viewingManifest.spareCost || 0).toLocaleString('en-IN')}</strong> {viewingManifest.spareBillNo && `(Bill: ${viewingManifest.spareBillNo})`}</div>
                    </div>
                  </>
                )}

                <div style={{ borderTop: '2px solid #0f172a', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', fontSize: '15px', fontWeight: '900' }}>
                  <span>TOTAL VEHICLE SERVICE COST:</span>
                  <span style={{ color: '#059669' }}>₹ {Number(viewingManifest.totalEstimatedCost || 0).toLocaleString('en-IN')}</span>
                </div>

                <div style={{ marginTop: '30px', display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                  <div style={{ textAlign: 'center' }}>
                    <div>____________________</div>
                    <div>Garage Technician</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div>____________________</div>
                    <div>Vehicle Driver</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div>____________________</div>
                    <div>Fleet Supervisor Seal</div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button type="button" className={styles.btnSecondaryAction} onClick={() => setViewingManifest(null)}>
                Close
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => window.print()}
              >
                <Printer size={14} />
                <span>Print Official Docket</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

