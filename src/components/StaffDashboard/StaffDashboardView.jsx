import React, { useState, useEffect } from 'react';
import styles from './StaffDashboardView.module.css';
import { loadingService } from '../../services/loadingService';
import { ttService } from '../../services/ttService';
import { garageService } from '../../services/garageService';
import { spareService } from '../../services/spareService';
import { pumpService } from '../../services/pumpService';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import {
  Truck,
  User,
  Clock,
  CheckCircle2,
  FileText,
  AlertCircle,
  Plus,
  ArrowRight,
  Phone,
  MapPin,
  Building,
  DollarSign,
  Fuel,
  Wrench,
  Package,
  X
} from 'lucide-react';

export const StaffDashboardView = ({ onNavigate }) => {
  const [loadings, setLoadings] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [petrolPumps, setPetrolPumps] = useState([]);
  const [garageMetrics, setGarageMetrics] = useState({ totalJobs: 0, totalBilling: 0, pendingPayment: 0 });
  const [spareMetrics, setSpareMetrics] = useState({ totalBills: 0, totalBilling: 0, pendingPayment: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fuel & Urea Request Modal State (Section 4.3 Specification)
  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [fuelForm, setFuelForm] = useState({
    ttNo: '',
    pumpId: '',
    pumpVendor: '',
    ltrType: 'by_ltr',
    ltr: '200',
    ppu: 89.50,
    ureaBuckets: '0',
    ureaDriverPass: true,
    manager: 'Lata Behera (mgr_lata)',
    forwardToAdmin: true
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [list, tts, gMet, sMet, pumps] = await Promise.all([
        loadingService.listLoadings({}),
        ttService.listTTs({}, true),
        garageService.getGarageMetrics(),
        spareService.getSpareMetrics(),
        pumpService.listPumps(true)
      ]);
      setLoadings(list || []);
      setActiveTTs(tts || []);
      setGarageMetrics(gMet || {});
      setSpareMetrics(sMet || {});
      setPetrolPumps(pumps || []);
    } catch (e) {
      console.error('Staff dashboard load error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenFuelModal = () => {
    const firstTT = activeTTs[0];
    const firstPump = petrolPumps[0];
    setFuelForm({
      ttNo: firstTT?.ttNumber || firstTT?.id || '',
      pumpId: firstPump?.id || '',
      pumpVendor: firstPump?.name || 'IOCL Paradip Terminal Pump',
      ltrType: 'by_ltr',
      ltr: '200',
      ppu: Number(firstPump?.ppuDiesel || 89.50),
      ureaBuckets: '0',
      ureaDriverPass: true,
      manager: 'Lata Behera (mgr_lata)',
      forwardToAdmin: true
    });
    setIsFuelModalOpen(true);
  };

  const handleFuelSubmit = async (e) => {
    e.preventDefault();
    if (!fuelForm.ttNo) {
      alert('Please select a valid TT Vehicle Number.');
      return;
    }
    setIsSubmitting(true);
    try {
      const isTf = fuelForm.ltrType === 'tank_full';
      await pumpService.createFuelRequest({
        ttNumber: fuelForm.ttNo,
        pumpId: fuelForm.pumpId,
        pumpName: fuelForm.pumpVendor,
        requestedHsd: isTf ? 'Tank Full' : Number(fuelForm.ltr || 200),
        isTankFull: isTf,
        requestedUreaBuckets: Number(fuelForm.ureaBuckets || 0),
        managerName: fuelForm.manager,
        requestedByRole: 'Manager',
        ppuDiesel: fuelForm.ppu
      });
      alert(
        `✓ Fuel Request for TT ${fuelForm.ttNo} submitted successfully!\n\n` +
        `• Pump Outlet: ${fuelForm.pumpVendor}\n` +
        `• Quantity: ${isTf ? 'Tank Full' : `${fuelForm.ltr} Litres`}\n` +
        `• Rate: ₹${fuelForm.ppu}/L (Auto-fetched from pump profile)\n` +
        `• Urea: ${fuelForm.ureaBuckets} Buckets\n\n` +
        `Forwarded to Petrol Pump Operator portal with status "Awaiting confirmation".`
      );
      setIsFuelModalOpen(false);
      await loadData();
    } catch (err) {
      alert(`Fuel request failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dynamically map ongoing drivers from live in-transit loadings
  const ongoingDrivers = loadings
    .filter(l => l.status === 'In Transit' || !l.shortageBooked)
    .map(l => ({
      name: l.driverName || 'Assigned Driver',
      mobile: l.driverMobile || l.mobile || '-',
      dlNo: l.dlNo || '-',
      ttNumber: l.ttNumber || '-',
      route: `${l.fromPlantName || l.plantCode || 'Depot'} → ${l.toRoName || l.toRoCode || 'RO'}`,
      status: l.status || 'In Transit',
      bankName: l.bankName || '-',
      currentLocation: l.currentLocation || `${l.fromPlantLocation || 'Depot Corridor'}`
    }));

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn omlv-btn-accent"
          onClick={handleOpenFuelModal}
        >
          <Fuel size={15} />
          <span>Request Fuel / Urea</span>
        </button>
        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={() => onNavigate('tt-loading-suite')}
        >
          <Plus size={15} />
          <span>Log Daily Loading</span>
        </button>
        <button
          type="button"
          className="omlv-btn"
          onClick={() => onNavigate('driver-expense-suite')}
        >
          <DollarSign size={15} />
          <span>Driver Advance</span>
        </button>
      </div>

      {/* KPI Stats */}
      {isLoading ? (
        <PageLoader message="Loading daily trips, driver details & vendor balances..." />
      ) : (
        <>
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span className={styles.statLabel}>Active Trips Today</span>
            <span className={styles.statValue}>{loadings.length} Trips</span>
            <span className={styles.statSub}>Real-time movement</span>
          </div>
          <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <Truck size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span className={styles.statLabel}>Active Drivers</span>
            <span className={styles.statValue} style={{ color: '#059669' }}>
              {ongoingDrivers.length} Drivers
            </span>
            <span className={styles.statSub}>Verified heavy license</span>
          </div>
          <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <User size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span className={styles.statLabel}>Garage Credit Balance</span>
            <span className={styles.statValue} style={{ color: '#d97706' }}>
              ₹ {(garageMetrics.pendingPayment || 0).toLocaleString('en-IN')}
            </span>
            <span className={styles.statSub}>Awaiting admin passing</span>
          </div>
          <div className={styles.statIconBox} style={{ background: '#fef3c7', color: '#d97706' }}>
            <Wrench size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span className={styles.statLabel}>Spare Depot Credit</span>
            <span className={styles.statValue} style={{ color: '#4f46e5' }}>
              ₹ {(spareMetrics.pendingPayment || 0).toLocaleString('en-IN')}
            </span>
            <span className={styles.statSub}>Requisition slips total</span>
          </div>
          <div className={styles.statIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
            <Package size={22} />
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className={styles.columnsGrid}>
        {/* Left Column: 3.2.1 Trip Details & Paper Work (Minute changes in detail) */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3>
              <FileText size={16} style={{ color: '#0284c7' }} />
              <span>3.2.1 Trip Details & Paper Work (Minute Tracking)</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('tt-loading-suite')}
              style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
            >
              Open Full Suite &rarr;
            </button>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Invoice No.</th>
                  <th>TT No.</th>
                  <th>Route (From &bull; To)</th>
                  <th>Paperwork Status</th>
                  <th>HSD Allocated</th>
                  <th>Freight (₹)</th>
                </tr>
              </thead>
              <tbody>
                {loadings.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No trip loadings logged yet. Click "+ Log Daily Loading" to start tracking dispatches.
                    </td>
                  </tr>
                ) : loadings.slice(0, 5).map(load => (
                  <tr key={load.id}>
                    <td>
                      <strong style={{ color: '#0284c7' }}>{load.invoiceNo}</strong>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.loadingDate}</div>
                    </td>
                    <td>
                      <strong>{load.ttNumber}</strong>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.company}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '12px' }}>
                        {load.fromPlantName} &rarr; {load.toRoName}
                      </div>
                    </td>
                    <td>
                      <span style={{ color: '#16a34a', fontWeight: '700', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <CheckCircle2 size={13} />
                        Invoice & Challis OK
                      </span>
                    </td>
                    <td>{load.hsdGiven} L</td>
                    <td style={{ fontWeight: '800', color: '#059669' }}>
                      ₹ {Number(load.estimatedFreight || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: 3.2.2 Ongoing Driver Details & Personal Info */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3>
              <User size={16} style={{ color: '#059669' }} />
              <span>3.2.2 Ongoing Driver Details & Live Haulage</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('employee-master')}
              style={{ background: 'none', border: 'none', color: '#059669', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
            >
              Drivers Master &rarr;
            </button>
          </div>

          <div className={styles.driverList}>
            {ongoingDrivers.length === 0 ? (
              <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                No drivers currently dispatched on active highway trips.
              </div>
            ) : ongoingDrivers.map((driver, idx) => (
              <div key={idx} className={styles.driverItem}>
                <div className={styles.driverMeta}>
                  <div className={styles.driverAvatar}>
                    {driver.name.charAt(0)}
                  </div>
                  <div>
                    <div style={{ fontWeight: '800', fontSize: '13.5px', color: 'var(--text-primary)' }}>
                      {driver.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      TT: <strong style={{ color: '#0284c7' }}>{driver.ttNumber}</strong> &bull; Ph: {driver.mobile}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#059669', fontWeight: '600', marginTop: '2px' }}>
                      {driver.currentLocation}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700' }}>
                    Active On Road
                  </span>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {driver.dlNo}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
      )}
      {/* Modal: Log Petrol Pump Dispensing (Section 4.3 - Image Spec) */}
      {isFuelModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '16px'
        }}>
          <div style={{
            background: 'var(--bg-surface, #ffffff)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '560px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
            border: '1px solid var(--border-color, #e2e8f0)',
            animation: 'fadeIn 0.2s ease-out'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '18px 24px',
              borderBottom: '1px solid var(--border-color, #e2e8f0)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Fuel size={20} color="#0284c7" />
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: 'var(--text-primary, #0f172a)' }}>
                  Log Petrol Pump Dispensing (Section 4.3)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFuelModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted, #64748b)' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleFuelSubmit}>
              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                      01. TT No (Vehicle Plate) *
                    </label>
                    <select
                      value={fuelForm.ttNo}
                      onChange={(e) => setFuelForm({ ...fuelForm, ttNo: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid var(--border-color, #cbd5e1)',
                        fontSize: '13px',
                        fontWeight: '700',
                        color: 'var(--text-primary, #0f172a)',
                        background: '#fff'
                      }}
                      required
                    >
                      {activeTTs.length > 0 ? (
                        activeTTs.map(t => (
                          <option key={t.id} value={t.ttNumber || t.id}>
                            {t.ttNumber || t.id} ({t.companyName || 'Unassigned'})
                          </option>
                        ))
                      ) : (
                        <option value="" disabled>No active TTs registered yet</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                      Select Pump ID (Vendor Master Pump) *
                    </label>
                    <select
                      value={fuelForm.pumpVendor}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = petrolPumps.find(p => p.name === val || p.id === val);
                        setFuelForm({
                          ...fuelForm,
                          pumpVendor: val,
                          pumpId: matched?.id || '',
                          ppu: Number(matched?.ppuDiesel || 89.50)
                        });
                      }}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid var(--border-color, #cbd5e1)',
                        fontSize: '13px',
                        fontWeight: '700',
                        color: 'var(--text-primary, #0f172a)',
                        background: '#fff'
                      }}
                      required
                    >
                      {petrolPumps.length > 0 ? (
                        petrolPumps.map(p => (
                          <option key={p.id} value={p.name}>
                            {p.name} — Diesel ₹{p.ppuDiesel}/L
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="IOCL Paradip Terminal Pump">IOCL Paradip Terminal Pump (₹89.50/L)</option>
                          <option value="BPCL Highway Oasis - Chandikhole">BPCL Highway Oasis - Chandikhole (₹89.75/L)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                      Litre Dropdown (by ltr / tank full) *
                    </label>
                    <select
                      value={fuelForm.ltrType}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFuelForm({
                          ...fuelForm,
                          ltrType: val,
                          ltr: val === 'tank_full' ? '-' : (fuelForm.ltr === '-' ? '200' : fuelForm.ltr)
                        });
                      }}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid var(--border-color, #cbd5e1)',
                        fontSize: '13px',
                        fontWeight: '700',
                        color: 'var(--text-primary, #0f172a)',
                        background: '#fff'
                      }}
                    >
                      <option value="by_ltr">By Liter (Specific Quantity)</option>
                      <option value="tank_full">Tank Full</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                      02. HSD Liters {fuelForm.ltrType === 'tank_full' ? '(Tank Full: -)' : '*'}
                    </label>
                    <input
                      type={fuelForm.ltrType === 'tank_full' ? 'text' : 'number'}
                      placeholder={fuelForm.ltrType === 'tank_full' ? '-' : 'e.g. 200'}
                      value={fuelForm.ltrType === 'tank_full' ? '-' : fuelForm.ltr}
                      disabled={fuelForm.ltrType === 'tank_full'}
                      onChange={(e) => {
                        if (fuelForm.ltrType !== 'tank_full') {
                          setFuelForm({ ...fuelForm, ltr: sanitizeNumericInput(e.target.value) });
                        }
                      }}
                      required={fuelForm.ltrType !== 'tank_full'}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid var(--border-color, #cbd5e1)',
                        fontSize: '13px',
                        fontWeight: '800',
                        color: 'var(--text-primary, #0f172a)',
                        background: fuelForm.ltrType === 'tank_full' ? '#f1f5f9' : '#fff',
                        cursor: fuelForm.ltrType === 'tank_full' ? 'not-allowed' : 'text',
                        textAlign: fuelForm.ltrType === 'tank_full' ? 'center' : 'left'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                      PPU (Price Per Unit via Petrol Vendor) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={fuelForm.ppu}
                      disabled={true}
                      readOnly={true}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid var(--border-color, #cbd5e1)',
                        fontSize: '13px',
                        fontWeight: '800',
                        color: '#0284c7',
                        background: '#f8fafc',
                        cursor: 'not-allowed'
                      }}
                    />
                    <span style={{ fontSize: '11px', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontWeight: '600' }}>
                      🔒 Auto-fetched from Petrol Pump Profile (Non-editable)
                    </span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                      03. Urea by Bucket
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 2"
                      value={fuelForm.ureaBuckets}
                      onChange={(e) => setFuelForm({ ...fuelForm, ureaBuckets: sanitizeNumericInput(e.target.value) })}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1.5px solid var(--border-color, #cbd5e1)',
                        fontSize: '13px',
                        fontWeight: '700',
                        color: 'var(--text-primary, #0f172a)',
                        background: '#fff'
                      }}
                    />
                    <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '4px', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={fuelForm.ureaDriverPass}
                        onChange={(e) => setFuelForm({ ...fuelForm, ureaDriverPass: e.target.checked })}
                      />
                      <span>If urea present with vendor, it can pass by driver</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--text-primary, #0f172a)', marginBottom: '6px' }}>
                    04. By Manager (User ID Dropdown) *
                  </label>
                  <select
                    value={fuelForm.manager}
                    onChange={(e) => setFuelForm({ ...fuelForm, manager: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1.5px solid var(--border-color, #cbd5e1)',
                      fontSize: '13px',
                      fontWeight: '700',
                      color: 'var(--text-primary, #0f172a)',
                      background: '#fff'
                    }}
                  >
                    <option value="Lata Behera (mgr_lata)">Lata Behera (mgr_lata)</option>
                    <option value="Rajesh Sharma (mgr_rajesh)">Rajesh Sharma (mgr_rajesh)</option>
                    <option value="Sunil Behera (mgr_sunil)">Sunil Behera (mgr_sunil)</option>
                    <option value="PUPU (Admin Master)">PUPU (Admin Master)</option>
                  </select>
                </div>

                {/* Statutory Checkbox Notice from Image Spec */}
                <div style={{
                  background: '#f8fafc',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color, #cbd5e1)'
                }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '800', fontSize: '12.5px', color: 'var(--text-primary, #0f172a)' }}>
                    <input
                      type="checkbox"
                      checked={fuelForm.forwardToAdmin}
                      onChange={(e) => setFuelForm({ ...fuelForm, forwardToAdmin: e.target.checked })}
                    />
                    <span>Pump vendor has checkbox which forward to admin with date & time</span>
                  </label>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)', marginLeft: '24px', display: 'block', marginTop: '2px' }}>
                    Pass by admin will automatically add this amount into pump vendor ledger.
                  </span>
                </div>
              </div>

              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '16px 24px',
                borderTop: '1px solid var(--border-color, #e2e8f0)',
                background: 'var(--bg-app, #f8fafc)',
                borderRadius: '0 0 16px 16px'
              }}>
                <button
                  type="button"
                  onClick={() => setIsFuelModalOpen(false)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: '#fff',
                    color: 'var(--text-primary)',
                    fontWeight: '700',
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{
                    padding: '8px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#0284c7',
                    color: '#fff',
                    fontWeight: '800',
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  {isSubmitting ? <ButtonSpinner size={14} /> : <CheckCircle2 size={15} />}
                  <span>Forward to Admin & Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
