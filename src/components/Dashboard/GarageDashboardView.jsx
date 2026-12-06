import React, { useState, useEffect, useMemo } from 'react';
import styles from './GarageDashboardView.module.css';
import { garageService } from '../../services/garageService';
import { ttService } from '../../services/ttService';
import { workAllocationService } from '../../services/workAllocationService';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Wrench,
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
  ExternalLink,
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

export const GarageDashboardView = ({ currentUser, garageContext, onBackToAdmin }) => {
  const effectiveGarage = garageContext || (currentUser?.role === 'Garage' ? currentUser : null);
  const garageId = effectiveGarage?.id || effectiveGarage?.userId || 'usr_tarini_garage';
  const garageName = effectiveGarage?.name || 'Maa Tarini Auto Garage & Workshop';
  const isSuperAdminInspection = Boolean(garageContext);

  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_garage_dash') || 'jobs');

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_garage_dash', activeTab);
  }, [activeTab]);

  const [metrics, setMetrics] = useState({
    totalJobs: 0,
    inProgressJobs: 0,
    completedJobs: 0,
    totalBilling: 0,
    pendingPayment: 0,
    passedBilling: 0
  });

  const [jobs, setJobs] = useState([]);
  const [assignedOrders, setAssignedOrders] = useState([]);
  const [updatingOrder, setUpdatingOrder] = useState(null);
  const [orderModalData, setOrderModalData] = useState({
    jobs: [
      { id: 1, jobTitle: '', amount: '' }
    ],
    garageCost: '',
    garageBillNo: '',
    garageStatus: 'Work In Progress',
    garageRemarks: ''
  });

  const [activeTTs, setActiveTTs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [garageFromDate, setGarageFromDate] = useState('');
  const [garageToDate, setGarageToDate] = useState('');

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [formData, setFormData] = useState({
    billNo: '',
    date: new Date().toISOString().split('T')[0],
    ttNumber: '',
    manager: 'Sunil Kumar Behera (Fleet Manager)',
    jobs: [
      { id: 1, jobTitle: '', amount: '' }
    ],
    description: '',
    amount: '',
    billPhoto: null,
    status: 'Pending Passing',
    remarks: ''
  });

  // Photo Viewer Modal
  const [viewingPhoto, setViewingPhoto] = useState(null);

  // Garage Profile with GST details
  const [garageProfile, setGarageProfile] = useState(null);

  // Printable Job Card Slip Modal
  const [viewingJobCard, setViewingJobCard] = useState(null);

  useEffect(() => {
    loadData();
    loadTTs();
  }, [garageId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fetchedJobs, fetchedMetrics, fetchedAssigned, fetchedProfile] = await Promise.all([
        garageService.listRepairJobs({ garageId }),
        garageService.getGarageMetrics(garageId),
        workAllocationService.getWorkAllocationsForGarage(effectiveGarage || garageId),
        garageService.getGarage(garageId)
      ]);
      setJobs(fetchedJobs || []);
      setMetrics(fetchedMetrics || {
        totalJobs: 0,
        inProgressJobs: 0,
        completedJobs: 0,
        totalBilling: 0,
        pendingPayment: 0,
        passedBilling: 0
      });
      setAssignedOrders(fetchedAssigned || []);
      setGarageProfile(fetchedProfile || effectiveGarage || null);
    } catch (e) {
      console.error('Error loading garage dashboard data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const isGstRegistered = Boolean(garageProfile?.gstn && garageProfile.gstn.trim());

  const handleOpenOrderUpdate = (order) => {
    setUpdatingOrder(order);

    let initialJobs = [];
    if (Array.isArray(order.garageJobs) && order.garageJobs.length > 0) {
      initialJobs = order.garageJobs.map((j, idx) => ({
        id: j.id || idx + 1,
        jobTitle: j.jobTitle || j.title || j.description || '',
        amount: j.price !== undefined && j.price !== null && j.price !== '' ? String(j.price) : ''
      }));
    } else if (order.problemDescription) {
      initialJobs = [
        { id: 1, jobTitle: order.problemDescription, amount: order.garageCost ? String(order.garageCost) : '' }
      ];
    } else {
      initialJobs = [
        { id: 1, jobTitle: '', amount: '' }
      ];
    }

    const calculatedTotal = initialJobs.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
    const finalCost = calculatedTotal > 0 ? String(calculatedTotal) : (order.garageCost ? String(order.garageCost) : '');

    setOrderModalData({
      jobs: initialJobs,
      garageCost: finalCost,
      garageBillNo: order.garageBillNo || `GRG-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      garageStatus: order.garageStatus || 'Work In Progress',
      garageRemarks: order.garageRemarks || ''
    });
  };

  const handleAddOrderJob = () => {
    setOrderModalData(prev => ({
      ...prev,
      jobs: [
        ...prev.jobs,
        { id: Date.now() + Math.random(), jobTitle: '', amount: '' }
      ]
    }));
  };

  const handleRemoveOrderJob = (index) => {
    setOrderModalData(prev => {
      const updated = prev.jobs.filter((_, i) => i !== index);
      const total = updated.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
      return {
        ...prev,
        jobs: updated.length > 0 ? updated : [{ id: 1, jobTitle: '', amount: '' }],
        garageCost: total > 0 ? String(total) : ''
      };
    });
  };

  const handleUpdateOrderJob = (index, field, value) => {
    setOrderModalData(prev => {
      const updated = [...prev.jobs];
      updated[index] = { ...updated[index], [field]: value };
      const total = updated.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
      return {
        ...prev,
        jobs: updated,
        garageCost: total > 0 ? String(total) : prev.garageCost
      };
    });
  };

  const handleSubmitOrderUpdate = async (e) => {
    e.preventDefault();
    if (!updatingOrder) return;
    setIsSubmitting(true);
    try {
      const cost = Number(orderModalData.garageCost || 0);
      await workAllocationService.updateGarageStatus(
        updatingOrder.id,
        orderModalData.garageStatus,
        cost,
        orderModalData.garageBillNo,
        orderModalData.garageRemarks,
        orderModalData.jobs
      );
      if (orderModalData.garageStatus === 'Work Done (OK)') {
        alert(`✓ Work marked Done (OK) for ${updatingOrder.ttNumber}!\nTotal Labour & Repair Cost: ₹${cost.toLocaleString('en-IN')}.\nFleet Supervisor has been notified in real time. Vehicle is unlocked for Shift TT.`);
      } else {
        alert(`Job progress updated for ${updatingOrder.ttNumber}. Total: ₹${cost.toLocaleString('en-IN')}`);
      }
      setUpdatingOrder(null);
      await loadData();
    } catch (err) {
      alert(`Failed to update job: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadTTs = async () => {
    try {
      const list = await ttService.listTTs();
      setActiveTTs(list || []);
    } catch (e) {
      console.warn('Could not load TTs for dropdown:', e);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingJob(null);
    const defaultTT = activeTTs[0]?.ttNumber || '';
    setFormData({
      billNo: `GRG-${new Date().getFullYear()}-${String(jobs.length + 101).padStart(3, '0')}`,
      date: new Date().toISOString().split('T')[0],
      ttNumber: defaultTT,
      manager: 'Sunil Kumar Behera (Fleet Manager)',
      jobs: [
        { id: 1, jobTitle: '', amount: '' }
      ],
      description: '',
      amount: '',
      billPhoto: null,
      status: 'Pending Passing',
      remarks: ''
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (job) => {
    setEditingJob(job);

    let initialJobs = [];
    if (Array.isArray(job.jobs) && job.jobs.length > 0) {
      initialJobs = job.jobs.map((j, idx) => ({
        id: j.id || idx + 1,
        jobTitle: j.jobTitle || j.title || j.description || '',
        amount: j.amount !== undefined && j.amount !== null && j.amount !== ''
          ? String(j.amount)
          : (j.price !== undefined && j.price !== null ? String(j.price) : '')
      }));
    } else {
      const desc = job.description || job.workDone || job.problemReported || '';
      const amt = job.amount !== undefined ? String(job.amount) : (job.totalAmount !== undefined ? String(job.totalAmount) : '');
      initialJobs = [
        { id: 1, jobTitle: desc, amount: amt }
      ];
    }

    const calculatedTotal = initialJobs.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
    const totalAmt = calculatedTotal > 0 ? String(calculatedTotal) : (job.amount !== undefined ? String(job.amount) : String(job.totalAmount || ''));

    setFormData({
      billNo: job.billNo || job.jobCardNo || '',
      date: job.date || job.entryDate || new Date().toISOString().split('T')[0],
      ttNumber: job.ttNumber || '',
      manager: job.manager || 'Sunil Kumar Behera (Fleet Manager)',
      jobs: initialJobs,
      description: job.description || job.workDone || job.problemReported || '',
      amount: totalAmt,
      billPhoto: job.billPhoto || null,
      status: job.status || 'Pending Passing',
      remarks: job.remarks || ''
    });
    setIsModalOpen(true);
  };

  const handleAddJobRow = () => {
    setFormData(prev => ({
      ...prev,
      jobs: [
        ...prev.jobs,
        { id: Date.now() + Math.random(), jobTitle: '', amount: '' }
      ]
    }));
  };

  const handleRemoveJobRow = (index) => {
    setFormData(prev => {
      const updated = prev.jobs.filter((_, i) => i !== index);
      const totalAmount = updated.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
      const autoDesc = updated.filter(j => j.jobTitle && j.jobTitle.trim()).map(j => j.jobTitle.trim()).join(', ');
      return {
        ...prev,
        jobs: updated.length > 0 ? updated : [{ id: 1, jobTitle: '', amount: '' }],
        amount: totalAmount > 0 ? String(totalAmount) : prev.amount,
        description: autoDesc || prev.description
      };
    });
  };

  const handleUpdateJobRow = (index, field, value) => {
    setFormData(prev => {
      const updated = [...prev.jobs];
      updated[index] = { ...updated[index], [field]: value };

      const totalAmount = updated.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
      const autoDesc = updated.filter(j => j.jobTitle && j.jobTitle.trim()).map(j => `${j.jobTitle.trim()}${j.amount ? ` (₹${j.amount})` : ''}`).join(', ');

      return {
        ...prev,
        jobs: updated,
        amount: totalAmount > 0 ? String(totalAmount) : prev.amount,
        description: autoDesc || prev.description
      };
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Simulate file upload with local preview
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

    const validJobs = (formData.jobs || []).filter(j => j.jobTitle && j.jobTitle.trim());
    if (validJobs.length === 0 && (!formData.description || !formData.description.trim())) {
      alert('At least one repair job description is required.');
      return;
    }

    const computedDescription = formData.description && formData.description.trim()
      ? formData.description.trim()
      : validJobs.map(j => j.jobTitle.trim()).join(', ');

    if (!formData.amount || Number(formData.amount) <= 0) {
      alert('Valid Bill Amount (₹) is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        garageId,
        garageName,
        jobs: validJobs.length > 0 ? validJobs : [{ jobTitle: computedDescription, amount: Number(formData.amount) }],
        description: computedDescription,
        totalAmount: Number(formData.amount),
        amount: Number(formData.amount),
        jobCardNo: formData.billNo
      };

      if (editingJob) {
        await garageService.updateRepairJob(editingJob.id, payload);
        alert('Repair Bill updated successfully with itemized jobs!');
      } else {
        await garageService.createRepairJob(payload);
        alert('New Repair Bill Entry logged successfully with itemized jobs!');
      }

      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteJob = async (job) => {
    const billName = job.billNo || job.jobCardNo || job.id;
    if (window.confirm(`Are you sure you want to delete Bill ${billName}?`)) {
      try {
        await garageService.deleteRepairJob(job.id);
        await loadData();
      } catch (err) {
        alert(`Delete failed: ${err.message}`);
      }
    }
  };

  // Filter jobs by search, status, and date
  const filteredJobs = jobs.filter(j => {
    if (garageFromDate || garageToDate) {
      if (!isDateInRange(j.date || j.entryDate || j.createdAt, garageFromDate, garageToDate)) return false;
    }
    const st = j.status || j.paymentStatus || 'Pending Passing';
    if (statusFilter !== 'All' && st !== statusFilter) return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (j.billNo || '').toLowerCase().includes(q) ||
      (j.jobCardNo || '').toLowerCase().includes(q) ||
      (j.ttNumber || '').toLowerCase().includes(q) ||
      (j.manager || '').toLowerCase().includes(q) ||
      (j.description || '').toLowerCase().includes(q) ||
      (j.workDone || '').toLowerCase().includes(q)
    );
  });

  // Calculate Running Balance across records (Accounts Ledger format)
  const jobsWithRunningBalance = useMemo(() => {
    let cumulative = 0;
    return filteredJobs.map((j, idx) => {
      const amt = Number(j.amount !== undefined ? j.amount : j.totalAmount || 0);
      const isPaid = j.status === 'Paid';
      if (!isPaid) {
        cumulative += amt;
      }
      return {
        ...j,
        rowSrNo: idx + 1,
        numericAmount: amt,
        runningBalance: cumulative
      };
    });
  }, [filteredJobs]);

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
                Inspecting real-time bills and repairs submitted by <strong>{garageName}</strong>
              </div>
            </div>
          </div>
          {onBackToAdmin && (
            <button type="button" className={styles.backBtn} onClick={onBackToAdmin}>
              <ArrowLeft size={15} />
              <span>Back to Garages List</span>
            </button>
          )}
        </div>
      )}

      {/* Workshop Profile Header Card */}
      <div className={styles.headerCard}>
        <div className={styles.headerMeta}>
          <div className={styles.headerIcon}>
            <Wrench size={28} />
          </div>
          <div className={styles.titleArea}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1>{garageName}</h1>
              <span className={styles.statusActive}>Active Workshop</span>
            </div>
            <div className={styles.metaTags}>
              <span className={styles.metaTag}>
                <MapPin size={14} style={{ color: '#d97706' }} />
                <span>{effectiveGarage?.address || 'Panikoili Terminal Zone, NH-16'}</span>
              </span>
              <span className={styles.metaTag}>
                <User size={14} style={{ color: '#d97706' }} />
                <span>Contact: {effectiveGarage?.contactPerson || 'Head Mechanic'}</span>
              </span>
              <span className={styles.metaTag}>
                <Phone size={14} style={{ color: '#d97706' }} />
                <span>Ph: {effectiveGarage?.mobile || '9437108922'}</span>
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className={styles.tabPillGroup}>
            <button
              type="button"
              className={`${styles.tabPill} ${activeTab === 'jobs' ? styles.tabPillActive : ''}`}
              onClick={() => setActiveTab('jobs')}
            >
              <Wrench size={14} />
              <span>Bills & Repairs ({jobs.length})</span>
            </button>
            <button
              type="button"
              className={`${styles.tabPill} ${activeTab === 'profile' ? styles.tabPillActive : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <Building size={14} />
              <span>Workshop Profile & KYC</span>
            </button>
          </div>

          {activeTab === 'jobs' && (
            <button type="button" className={styles.primaryBtn} onClick={handleOpenCreateModal}>
              <Plus size={16} />
              <span>+ Add Bill Entry</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'profile' ? (
        <PortalProfileView
          portalType="garage"
          currentUser={currentUser}
          vendorContext={effectiveGarage}
          onBackToAdmin={onBackToAdmin}
          onNavigateToDashboard={() => setActiveTab('jobs')}
        />
      ) : (
        <>
          {/* KPI Cards Row - Simple, Clean English */}
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Bills Logged</span>
                <span className={styles.statValue}>{jobs.length} Bills</span>
                <span className={styles.statSub}>Overall garage bills</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                <Truck size={22} />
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
                <span className={styles.statLabel}>Total Bill Amount</span>
                <span className={styles.statValue} style={{ color: '#059669' }}>
                  ₹ {(metrics.totalBilling || 0).toLocaleString('en-IN')}
                </span>
                <span className={styles.statSub}>Total work value</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
                <DollarSign size={22} />
              </div>
            </div>
          </div>

          {/* Fleet Supervisor Vehicle Allocations Panel */}
          <div className={styles.supervisorSection}>
            <div className={styles.supervisorHeader}>
              <div className={styles.supervisorTitleBox}>
                <div className={styles.supervisorIconBox}>
                  <Wrench size={20} />
                </div>
                <div>
                  <h2>Assigned TT Work Orders from Fleet Supervisor</h2>
                  <div className={styles.supervisorSubtitle}>
                    Vehicles dispatched by Fleet Supervisor for workshop repair. Update status and cost here; marking "Work Done (OK)" unlocks Shift TT for supervisor.
                  </div>
                </div>
              </div>
              <span className={styles.allocBadgeCount}>
                <Truck size={14} />
                <span>{assignedOrders.length} Allocated TT Jobs</span>
              </span>
            </div>

            {assignedOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)', background: 'var(--bg-app)', borderRadius: '10px' }}>
                No active TT vehicle maintenance allocations assigned to this garage currently.
              </div>
            ) : (
              <div className={styles.allocCardsGrid}>
                {assignedOrders.map(order => {
                  const isDone = order.garageStatus === 'Work Done (OK)';
                  return (
                    <div
                      key={order.id}
                      className={`${styles.allocCard} ${isDone ? styles.allocCardDone : styles.allocCardProgress}`}
                    >
                      <div>
                        <div className={styles.allocCardTop}>
                          <div className={styles.allocTTNumber}>
                            <Truck size={16} />
                            <span>{order.ttNumber}</span>
                          </div>
                          <span className={styles.allocCompanyTag}>{order.company} • {order.capacityKL} KL</span>
                        </div>

                        <div className={styles.allocMetaRow}>
                          <span>Order: <strong>{order.id}</strong></span>
                          <span>Entry: {order.entryDate}</span>
                        </div>

                        <div className={styles.allocDesc}>
                          <strong style={{ display: 'block', fontSize: '11px', color: '#d97706', textTransform: 'uppercase', marginBottom: '2px' }}>
                            Problem Reported:
                          </strong>
                          {order.problemDescription}
                        </div>

                        {Array.isArray(order.garageJobs) && order.garageJobs.length > 0 && (
                          <div style={{ marginTop: '6px', fontSize: '11.5px', background: '#fffbeb', color: '#b45309', padding: '6px 8px', borderRadius: '6px', border: '1px solid #fde68a' }}>
                            <strong>🛠️ {order.garageJobs.length} Assigned Jobs:</strong>
                            <ul style={{ margin: '4px 0 0', paddingLeft: '16px', fontSize: '11px' }}>
                              {order.garageJobs.map((j, i) => (
                                <li key={i}>{j.jobTitle || j.title || j.description} {j.price ? `(₹${Number(j.price).toLocaleString('en-IN')})` : ''}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {order.hasSpareAllocated && (
                          <div style={{ marginTop: '8px', fontSize: '11.5px', background: '#eff6ff', color: '#1e40af', padding: '6px 10px', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                            ⚙️ <strong>Spare Requisition:</strong> {order.sparePartRequired} ({order.spareQty} {order.spareUnit})
                            <div style={{ fontSize: '11px', opacity: 0.85, marginTop: '2px' }}>
                              Store: {order.spareVendorName} • Status: {order.spareStatus}
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className={styles.allocMetaRow}>
                          <span>Supervisor: {order.supervisorName}</span>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: '700',
                            background: isDone ? '#dcfce7' : '#fef3c7',
                            color: isDone ? '#15803d' : '#b45309'
                          }}>
                            {order.garageStatus}
                          </span>
                        </div>

                        <div className={styles.allocFooter}>
                          <div className={styles.allocCostBox}>
                            <span className={styles.allocCostLabel}>Labour / Repair Cost</span>
                            <span className={styles.allocCostValue}>
                              {order.garageCost > 0 ? `₹ ${order.garageCost.toLocaleString('en-IN')}` : '₹ 0 (Pending)'}
                            </span>
                            {order.garageBillNo && (
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Bill #{order.garageBillNo}</span>
                            )}
                          </div>

                          <button
                            type="button"
                            className={`${styles.allocActionBtn} ${isDone ? styles.allocDoneBtn : ''}`}
                            onClick={() => handleOpenOrderUpdate(order)}
                          >
                            <Edit2 size={13} />
                            <span>{isDone ? 'Edit Cost & Bill' : 'Update Work & Mark OK'}</span>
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
                placeholder="Search Bill No, TT No, Manager, Work..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <DateRangeFilter
              fromDate={garageFromDate}
              toDate={garageToDate}
              onFromChange={setGarageFromDate}
              onToChange={setGarageToDate}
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
                    <TableLoaderRow colSpan={10} message="Loading workshop job bills & running balance..." />
                  ) : jobsWithRunningBalance.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                        No garage bill records found. Click <strong>"+ Add Bill Entry"</strong> to record a repair bill.
                      </td>
                    </tr>
                  ) : (
                    jobsWithRunningBalance.map((job) => (
                      <tr key={job.id || job.rowSrNo}>
                        <td style={{ textAlign: 'center', fontWeight: '700', color: 'var(--text-secondary)' }}>
                          {job.rowSrNo}
                        </td>
                        <td>
                          <strong style={{ color: '#d97706', fontSize: '13px' }}>
                            {job.billNo || job.jobCardNo || '-'}
                          </strong>
                          {(isGstRegistered || job.gstApplied || job.gstApplicable) && (
                            <span style={{ marginLeft: '6px', fontSize: '10px', background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac', padding: '1px 5px', borderRadius: '4px', fontWeight: '800' }}>
                              ✔ GST
                            </span>
                          )}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {job.date || job.entryDate || '-'}
                        </td>
                        <td>
                          <span style={{ fontWeight: '700', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Truck size={13} />
                            {job.ttNumber}
                          </span>
                        </td>
                        <td>
                          <div
                            onClick={() => setViewingJobCard(job)}
                            style={{ cursor: 'pointer', maxWidth: '300px' }}
                            title="Click to view full repair tasks & breakdown"
                          >
                            <div style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--text-primary)' }}>
                              {job.description || job.workDone || job.problemReported || 'Vehicle repair'}
                            </div>
                            <div style={{ marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {Array.isArray(job.jobs) && job.jobs.length > 0 && (
                                <span style={{ fontSize: '10.5px', background: '#fef3c7', color: '#b45309', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                                  {job.jobs.length} Repair Jobs Breakdown
                                </span>
                              )}
                              <span style={{ fontSize: '11px', color: '#0284c7', textDecoration: 'underline', fontWeight: '700' }}>
                                Show Full 🔍
                              </span>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px', whiteSpace: 'nowrap' }}>
                          ₹ {Number(job.numericAmount).toLocaleString('en-IN')}
                        </td>
                        <td style={{ fontWeight: '800', color: job.status === 'Paid' ? '#10b981' : '#b45309', fontSize: '13.5px', whiteSpace: 'nowrap' }}>
                          ₹ {Number(job.runningBalance).toLocaleString('en-IN')}
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '500' }}>
                            {job.status === 'Paid' ? 'Paid / Cleared' : 'Net Outstanding'}
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                          {job.billPhoto ? (
                            <button
                              type="button"
                              className={`${styles.photoBtn} ${styles.photoBtnHas}`}
                              onClick={() => setViewingPhoto({ ...job, photo: job.billPhoto })}
                              title="Click to view uploaded bill receipt"
                            >
                              <ImageIcon size={13} />
                              <span>View Bill</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={styles.photoBtn}
                              onClick={() => handleOpenEditModal(job)}
                              title="Attach bill photo"
                            >
                              <UploadCloud size={13} />
                              <span>Upload</span>
                            </button>
                          )}
                        </td>
                        <td>
                          <span className={`${styles.badge} ${
                            job.status === 'Paid'
                              ? styles.badgeApproved
                              : job.status === 'Passed by Admin'
                              ? styles.badgeCompleted
                              : styles.badgePending
                          }`}>
                            {job.status || 'Pending Passing'}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => setViewingJobCard(job)}
                              title="Print / View Job Slip"
                            >
                              <Printer size={14} />
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => handleOpenEditModal(job)}
                              title="Edit Bill Entry"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                              onClick={() => handleDeleteJob(job)}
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
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>{editingJob ? `Edit Bill Entry — ${formData.billNo}` : `+ Add Garage Bill Entry`}</h2>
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
                      placeholder="e.g. GRG-2026-101 or BILL-4412"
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
                      list="activeTTList"
                      className={styles.formInput}
                      placeholder="Select or enter TT No (e.g. OD-05-AW-4821)"
                      value={formData.ttNumber}
                      onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value })}
                      required
                    />
                    <datalist id="activeTTList">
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

                {/* Row 3: Dynamic Garage Repair Jobs Breakdown (User Requirement: Multiple jobs with pricing, no quantity) */}
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '14px', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Wrench size={16} style={{ color: '#d97706' }} />
                      <label style={{ margin: 0, fontWeight: '800', fontSize: '13px', color: '#92400e' }}>
                        Garage Repair Jobs Breakdown * ({formData.jobs.length} Job{formData.jobs.length > 1 ? 's' : ''})
                      </label>
                    </div>
                    <button
                      type="button"
                      style={{ background: '#ffffff', color: '#b45309', border: '1px solid #fcd34d', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      onClick={handleAddJobRow}
                      title="Add another job item"
                    >
                      <Plus size={13} />
                      <span>+ Add Job</span>
                    </button>
                  </div>

                  {/* Column Headers: # | Job Description | Price (₹) (NO QTY) | Del */}
                  <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr 140px 32px', gap: '8px', padding: '6px 8px', background: '#fef3c7', borderRadius: '6px', fontSize: '11px', fontWeight: '800', color: '#78350f', textTransform: 'uppercase', marginBottom: '6px' }}>
                    <span style={{ textAlign: 'center' }}>#</span>
                    <span>Job / Repair Task Description *</span>
                    <span style={{ textAlign: 'right' }}>Price / Labour (₹) *</span>
                    <span style={{ textAlign: 'center' }}>Del</span>
                  </div>

                  {/* Job Rows */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {formData.jobs.map((job, idx) => (
                      <div key={job.id || idx} style={{ display: 'grid', gridTemplateColumns: '28px 1fr 140px 32px', gap: '8px', alignItems: 'center' }}>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#b45309', textAlign: 'center' }}>#{idx + 1}</div>
                        <div>
                          <input
                            type="text"
                            className={styles.formInput}
                            placeholder="e.g. Rear brake shoe replacement, leaf spring bush renewal, air pipe welding"
                            value={job.jobTitle}
                            onChange={(e) => handleUpdateJobRow(idx, 'jobTitle', e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className={styles.formInput}
                            style={{ fontWeight: '800', color: '#059669', textAlign: 'right' }}
                            placeholder="Price (₹)"
                            value={job.amount}
                            onChange={(e) => handleUpdateJobRow(idx, 'amount', sanitizeNumericInput(e.target.value))}
                            required
                          />
                        </div>
                        {formData.jobs.length > 1 ? (
                          <button
                            type="button"
                            style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '6px', width: '32px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                            onClick={() => handleRemoveJobRow(idx)}
                            title="Remove this job"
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
                    onClick={handleAddJobRow}
                    style={{ marginTop: '10px', width: '100%', background: '#ffffff', border: '1px dashed #d97706', color: '#b45309', padding: '8px', borderRadius: '6px', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Plus size={14} />
                    <span>+ Add Another Repair Job to Bill</span>
                  </button>
                </div>

                {/* Auto-compiled Bill Description / Summary */}
                <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
                  <label>Bill Summary / Description *</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="Auto-summarized from repair jobs above (or add specific details)..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                  />
                </div>

                {/* Auto-applied GST Section (User Requirement: Auto-ticked & Locked from Profile) */}
                {(() => {
                  const baseJobsTotal = formData.jobs.reduce((sum, j) => sum + (Number(j.amount) || 0), 0);
                  const gstAmount = isGstRegistered ? Math.round(baseJobsTotal * 0.18) : 0;
                  const grossBillTotal = baseJobsTotal + gstAmount;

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
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ fontSize: '13px', color: isGstRegistered ? '#065f46' : '#475569' }}>
                              {isGstRegistered ? '✔ GST Applied' : 'Non-GST Bill'}
                            </strong>
                            {isGstRegistered && (
                              <span style={{ fontSize: '11px', background: '#d1fae5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontFamily: 'monospace', fontWeight: '700' }}>
                                GSTIN: {garageProfile?.gstn}
                              </span>
                            )}
                            <span style={{ fontSize: '10.5px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                              🔒 Auto-fetched from Profile (Locked)
                            </span>
                          </div>
                          <div style={{ fontSize: '11px', color: isGstRegistered ? '#047857' : '#64748b', marginTop: '2px' }}>
                            {isGstRegistered
                              ? 'Tax Invoice Mode Active. Auto-verified from your registered garage workshop profile.'
                              : 'No GSTIN registered in garage workshop profile (Update profile to add GST).'}
                          </div>
                        </div>
                      </div>

                      {isGstRegistered && (
                        <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#047857', background: '#ffffff', padding: '4px 10px', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                          <div>Base Labour: <strong>₹ {baseJobsTotal.toLocaleString('en-IN')}</strong></div>
                          <div>GST (18%): <strong>+₹ {gstAmount.toLocaleString('en-IN')}</strong></div>
                          <div style={{ fontWeight: '800', color: '#065f46' }}>Gross Total: ₹ {grossBillTotal.toLocaleString('en-IN')}</div>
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
                        Auto-calculated from jobs
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#059669', fontSize: '16px' }}
                      placeholder="e.g. 5000"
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
                          id="billPhotoInput"
                          accept="image/*,.pdf"
                          onChange={handleFileChange}
                          style={{ display: 'none' }}
                        />
                        <label
                          htmlFor="billPhotoInput"
                          style={{
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            color: '#d97706',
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
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : (editingJob ? 'Update Bill Entry' : 'Save & Submit Bill')}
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
                <ImageIcon size={18} style={{ color: '#d97706' }} />
                <h2>Bill Photo — {viewingPhoto.billNo || viewingPhoto.jobCardNo}</h2>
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
                <FileText size={48} style={{ color: '#d97706' }} />
                <div>
                  <div style={{ fontWeight: '700', fontSize: '15px' }}>{viewingPhoto.photo?.name || 'bill_receipt.jpg'}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Size: {viewingPhoto.photo?.size || '1.2 MB'} &bull; Uploaded: {viewingPhoto.photo?.uploadDate || viewingPhoto.date}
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
                  <div><strong>Description:</strong> {viewingPhoto.description}</div>
                  <div><strong>Bill Amount:</strong> ₹ {Number(viewingPhoto.amount || viewingPhoto.totalAmount || 0).toLocaleString('en-IN')}</div>
                  <div><strong>Passing Status:</strong> {viewingPhoto.status}</div>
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
                onClick={() => alert(`Downloading ${viewingPhoto.photo?.name || 'bill_receipt.jpg'}...`)}
              >
                <Download size={14} />
                <span>Download Bill Copy</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Job Slip Modal */}
      {viewingJobCard && (
        <div className={styles.modalOverlay}>
          <div
            className={styles.modalCard}
            style={{ maxWidth: '640px', background: '#ffffff', color: '#0f172a' }}
          >
            <div className={styles.modalHeader} style={{ background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} style={{ color: '#d97706' }} />
                <h2 style={{ fontSize: '15px' }}>GARAGE REPAIR BILL SLIP — {viewingJobCard.billNo || viewingJobCard.jobCardNo}</h2>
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
                <button type="button" onClick={() => setViewingJobCard(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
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
                  FLEET MAINTENANCE WING &bull; GARAGE REPAIR SLIP
                </div>
                <div style={{ marginTop: '8px', fontWeight: '700', color: '#d97706', fontSize: '13.5px' }}>
                  Workshop: {viewingJobCard.garageName || garageName}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: '#f8fafc', padding: '12px', borderRadius: '8px' }}>
                <div><strong>Bill No:</strong> {viewingJobCard.billNo || viewingJobCard.jobCardNo}</div>
                <div><strong>Vehicle TT:</strong> <span style={{ color: '#0284c7', fontWeight: '700' }}>{viewingJobCard.ttNumber}</span></div>
                <div><strong>Bill Date:</strong> {viewingJobCard.date || viewingJobCard.entryDate || '-'}</div>
                <div><strong>Manager:</strong> {viewingJobCard.manager}</div>
                <div><strong>Status:</strong> {viewingJobCard.status}</div>
                <div><strong>Bill Photo:</strong> {viewingJobCard.billPhoto?.name || 'Attached'}</div>
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px' }}>
                <strong>Work / Repair Done:</strong>
                <p style={{ margin: '4px 0 0', color: '#334155' }}>
                  {viewingJobCard.description || viewingJobCard.workDone || 'Repair maintenance work'}
                </p>
                {Array.isArray(viewingJobCard.jobs) && viewingJobCard.jobs.length > 0 && (
                  <div style={{ marginTop: '10px', border: '1px solid #fde68a', borderRadius: '6px', overflow: 'hidden' }}>
                    <table style={{ width: '100%', fontSize: '11.5px', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: '#fffbeb', borderBottom: '1px solid #fde68a', textAlign: 'left' }}>
                          <th style={{ padding: '4px 8px' }}>#</th>
                          <th style={{ padding: '4px 8px' }}>Job / Repair Task</th>
                          <th style={{ padding: '4px 8px', textAlign: 'right' }}>Cost (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewingJobCard.jobs.map((j, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #fef3c7' }}>
                            <td style={{ padding: '4px 8px' }}>{idx + 1}</td>
                            <td style={{ padding: '4px 8px', fontWeight: '600' }}>{j.jobTitle || j.title || j.description}</td>
                            <td style={{ padding: '4px 8px', textAlign: 'right', fontWeight: '700', color: '#059669' }}>
                              ₹ {Number(j.amount || j.price || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '12px 16px', borderRadius: '8px' }}>
                <span style={{ fontWeight: '800', fontSize: '14px', color: '#166534' }}>Total Payable Amount:</span>
                <span style={{ fontWeight: '800', fontSize: '16px', color: '#166534' }}>
                  ₹ {Number(viewingJobCard.amount !== undefined ? viewingJobCard.amount : viewingJobCard.totalAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '35px' }}></div>
                  <div style={{ borderTop: '1px solid #94a3b8', width: '150px', fontSize: '11px', color: '#64748b' }}>
                    Driver's Signature
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '35px' }}></div>
                  <div style={{ borderTop: '1px solid #94a3b8', width: '170px', fontSize: '11px', color: '#64748b' }}>
                    Workshop In-Charge Stamp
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

      {/* Modal for Garage Operator to Update Assigned Work Order from Supervisor */}
      {updatingOrder && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '520px' }}>
            <div className={styles.modalHeader}>
              <h2>Update Job — {updatingOrder.ttNumber}</h2>
              <button
                type="button"
                onClick={() => setUpdatingOrder(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitOrderUpdate}>
              <div className={styles.modalBody}>
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary, #0284c7)' }}>
                    Order #{updatingOrder.id} • {updatingOrder.ttNumber} ({updatingOrder.company})
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-primary, #0f172a)', marginTop: '4px' }}>
                    <strong>Work Required:</strong> {updatingOrder.problemDescription}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary, #64748b)', marginTop: '4px' }}>
                    Dispatched by: {updatingOrder.supervisorName} on {updatingOrder.entryDate}
                  </div>
                </div>

                {/* Multi-Job Breakdown for Assigned Order */}
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '12px', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Wrench size={14} />
                      <span>Assigned Repair Tasks & Itemized Pricing ({orderModalData.jobs?.length || 0} Jobs)</span>
                    </div>
                    <button
                      type="button"
                      style={{ background: '#ffffff', color: '#b45309', border: '1px solid #fcd34d', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      onClick={handleAddOrderJob}
                    >
                      <Plus size={12} />
                      <span>+ Add Job</span>
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '24px 1fr 130px 28px', gap: '6px', padding: '4px 6px', background: '#fef3c7', borderRadius: '4px', fontSize: '10.5px', fontWeight: '800', color: '#78350f', textTransform: 'uppercase', marginBottom: '6px' }}>
                    <span style={{ textAlign: 'center' }}>#</span>
                    <span>Job / Task Description</span>
                    <span style={{ textAlign: 'right' }}>Price (₹)</span>
                    <span style={{ textAlign: 'center' }}>Del</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {orderModalData.jobs?.map((job, idx) => (
                      <div key={job.id || idx} style={{ display: 'grid', gridTemplateColumns: '24px 1fr 130px 28px', gap: '6px', alignItems: 'center' }}>
                        <div style={{ fontSize: '11px', fontWeight: '800', color: '#b45309', textAlign: 'center' }}>#{idx + 1}</div>
                        <input
                          type="text"
                          className={styles.formInput}
                          style={{ padding: '6px 8px', fontSize: '12px' }}
                          placeholder="Job Description"
                          value={job.jobTitle}
                          onChange={(e) => handleUpdateOrderJob(idx, 'jobTitle', e.target.value)}
                          required
                        />
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className={styles.formInput}
                          style={{ padding: '6px 8px', fontSize: '12px', fontWeight: '800', color: '#059669', textAlign: 'right' }}
                          placeholder="Price (₹)"
                          value={job.amount}
                          onChange={(e) => handleUpdateOrderJob(idx, 'amount', sanitizeNumericInput(e.target.value))}
                          required
                        />
                        {orderModalData.jobs.length > 1 ? (
                          <button
                            type="button"
                            style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '4px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                            onClick={() => handleRemoveOrderJob(idx)}
                            title="Remove"
                          >
                            <Trash2 size={12} />
                          </button>
                        ) : (
                          <div style={{ width: '28px' }} />
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleAddOrderJob}
                    style={{ marginTop: '8px', width: '100%', background: '#ffffff', border: '1px dashed #d97706', color: '#b45309', padding: '6px', borderRadius: '4px', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <Plus size={13} />
                    <span>+ Add Extra Job Found During Inspection</span>
                  </button>
                </div>

                {/* Auto-Fetched Locked GST Indicator (Garage Profile) */}
                {(() => {
                  const baseLabour = Number(orderModalData.garageCost || 0);
                  const gstAmount = isGstRegistered ? Math.round(baseLabour * 0.18) : 0;
                  const grossTotal = baseLabour + gstAmount;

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
                                GSTIN: {garageProfile?.gstn}
                              </span>
                            )}
                            <span style={{ fontSize: '10.5px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                              🔒 Profile Linked (Locked)
                            </span>
                          </div>
                          <div style={{ fontSize: '11px', color: isGstRegistered ? '#047857' : '#64748b', marginTop: '2px' }}>
                            {isGstRegistered
                              ? 'Tax Invoice Mode Active. Auto-verified from garage workshop profile.'
                              : 'No GSTIN registered in garage workshop profile.'}
                          </div>
                        </div>
                      </div>

                      {isGstRegistered && (
                        <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#047857', background: '#ffffff', padding: '4px 10px', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                          <div>Base Labour: <strong>₹ {baseLabour.toLocaleString('en-IN')}</strong></div>
                          <div>GST (18%): <strong>+₹ {gstAmount.toLocaleString('en-IN')}</strong></div>
                          <div style={{ fontWeight: '800', color: '#065f46' }}>Gross Total: ₹ {grossTotal.toLocaleString('en-IN')}</div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Repair Status *</label>
                    <select
                      className={styles.formInput}
                      value={orderModalData.garageStatus}
                      onChange={(e) => setOrderModalData({ ...orderModalData, garageStatus: e.target.value })}
                      required
                    >
                      <option value="Work In Progress">Work In Progress</option>
                      <option value="Work Done (OK)">Work Done (OK) — Ready for Shift TT</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label>Total Labour Cost (₹) *</label>
                      <span style={{ fontSize: '10.5px', color: '#059669', fontWeight: '700' }}>Auto-sum</span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#059669', fontSize: '15px' }}
                      placeholder="e.g. 2800"
                      value={orderModalData.garageCost}
                      onChange={(e) => setOrderModalData({ ...orderModalData, garageCost: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Garage Invoice / Bill No. *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. GRG-2026-042"
                    value={orderModalData.garageBillNo}
                    onChange={(e) => setOrderModalData({ ...orderModalData, garageBillNo: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Work Done Report / Remarks</label>
                  <textarea
                    className={styles.formInput}
                    rows="3"
                    placeholder="Detail the mechanical repairs, argon welding, or part replacements completed..."
                    value={orderModalData.garageRemarks}
                    onChange={(e) => setOrderModalData({ ...orderModalData, garageRemarks: e.target.value })}
                  />
                </div>

                {orderModalData.garageStatus === 'Work Done (OK)' && (
                  <div style={{ background: '#dcfce7', border: '1px solid #86efac', padding: '10px 12px', borderRadius: '8px', color: '#15803d', fontSize: '12px' }}>
                    ✓ <strong>Ready for Shift:</strong> Marking this job as "Work Done (OK)" enables the Fleet Supervisor to shift this vehicle to another garage or release it back to active fleet service.
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setUpdatingOrder(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  style={{ background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)' }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Save & Update Fleet Supervisor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
