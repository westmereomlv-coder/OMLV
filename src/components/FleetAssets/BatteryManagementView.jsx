import React, { useState, useEffect } from 'react';
import styles from './BatteryManagementView.module.css';
import { batteryService } from '../../services/batteryService';
import { ttService } from '../../services/ttService';
import { vendorService } from '../../services/vendorService';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  BatteryCharging,
  Plus,
  Search,
  Truck,
  RotateCcw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  ShieldCheck,
  ShieldAlert,
  ArrowRightLeft
} from 'lucide-react';

export const BatteryManagementView = () => {
  const [batteries, setBatteries] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [batteryFromDate, setBatteryFromDate] = useState('');
  const [batteryToDate, setBatteryToDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [shiftingBattery, setShiftingBattery] = useState(null);
  const [claimingBattery, setClaimingBattery] = useState(null);
  const [scrappingBattery, setScrappingBattery] = useState(null);

  // Register Form
  const [brandOptions, setBrandOptions] = useState([
    'Exide',
    'Amaron',
    'Tata Green',
    'Luminous',
    'SF Sonic',
    'Livguard',
    'PowerZone',
    'Bosch'
  ]);
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [customBrandInput, setCustomBrandInput] = useState('');

  const [formData, setFormData] = useState({
    brand: 'Exide',
    modelName: 'Exide Express 150Ah 12V',
    srNo: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    purchaseAmt: '',
    supplierName: 'Mahabir Heavy Spares & Battery Hub',
    warrantyPeriod: '',
    ttNumber: '',
    company: 'BPCL'
  });

  // Action Forms
  const [shiftForm, setShiftForm] = useState({ targetTT: '', reason: '' });
  const [claimForm, setClaimForm] = useState({ replacementSrNo: '', replacementBrand: 'Exide', replacementModel: '', claimNotes: '' });
  const [scrapForm, setScrapForm] = useState({ scrapAmt: '', buyer: 'Maa Tarini Scrap Works', reason: 'Cells dead, low gravity' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [list, tts, vList] = await Promise.all([
        batteryService.listBatteries(),
        ttService.listTTs().catch(() => []),
        vendorService.listVendors ? vendorService.listVendors().catch(() => []) : []
      ]);
      setBatteries(list || []);
      setActiveTTs(tts || []);
      setVendors(vList || []);
      if (tts && tts.length > 0 && !formData.ttNumber) {
        setFormData(prev => ({ ...prev, ttNumber: tts[0].ttNumber || tts[0].id }));
      }
    } catch (e) {
      console.error('Error loading battery data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto calculate warranty expiry date
  const calculatedWarrantyExpire = (() => {
    if (!formData.purchaseDate) return '-';
    const d = new Date(formData.purchaseDate);
    d.setMonth(d.getMonth() + Number(formData.warrantyPeriod || 18));
    return d.toISOString().slice(0, 10);
  })();

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const finalBrand = (isCustomBrand ? customBrandInput.trim() : formData.brand) || 'Exide';
      if (!finalBrand) {
        alert('Please specify a battery brand.');
        return;
      }
      if (isCustomBrand && customBrandInput.trim() && !brandOptions.includes(customBrandInput.trim())) {
        setBrandOptions(prev => [...prev, customBrandInput.trim()]);
      }
      await batteryService.createBattery({
        ...formData,
        brand: finalBrand
      });
      alert(`✓ Battery ${formData.srNo} registered and allocated to ${formData.ttNumber}!`);
      setIsRegisterModalOpen(false);
      setIsCustomBrand(false);
      setCustomBrandInput('');
      setFormData(prev => ({ ...prev, srNo: '', brand: finalBrand }));
      await loadData();
    } catch (err) {
      alert(`Registration failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleShiftSubmit = async (e) => {
    e.preventDefault();
    if (!shiftingBattery) return;
    setIsSubmitting(true);
    try {
      await batteryService.shiftBattery(shiftingBattery.id, shiftForm);
      alert(`✓ Battery shifted to ${shiftForm.targetTT} successfully!`);
      setShiftingBattery(null);
      await loadData();
    } catch (err) {
      alert(`Shift failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimingBattery) return;
    setIsSubmitting(true);
    try {
      await batteryService.claimWarranty(claimingBattery.id, claimForm);
      alert(`✓ Warranty claim accepted! New replacement battery ${claimForm.replacementSrNo} allocated to vehicle.`);
      setClaimingBattery(null);
      await loadData();
    } catch (err) {
      alert(`Claim failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleScrapSubmit = async (e) => {
    e.preventDefault();
    if (!scrappingBattery) return;
    setIsSubmitting(true);
    try {
      await batteryService.scrapBattery(scrappingBattery.id, scrapForm);
      alert(`✓ Battery marked as Scrapped for ₹${scrapForm.scrapAmt}!`);
      setScrappingBattery(null);
      await loadData();
    } catch (err) {
      alert(`Scrap failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Metrics
  const activeCount = batteries.filter(b => b.status === 'Active').length;
  const underWarrantyCount = batteries.filter(b => b.status === 'Active' && new Date(b.warrantyExpire) > new Date()).length;
  const scrappedCount = batteries.filter(b => b.status === 'Scrapped').length;
  const claimCount = batteries.filter(b => b.status === 'Claim Replaced').length;

  const filteredBatteries = batteries.filter(b => {
    if (batteryFromDate || batteryToDate) {
      if (!isDateInRange(b.purchaseDate, batteryFromDate, batteryToDate)) return false;
    }
    const q = searchTerm.toLowerCase();
    const matchSearch =
      (b.srNo || '').toLowerCase().includes(q) ||
      (b.ttNumber || '').toLowerCase().includes(q) ||
      (b.brand || '').toLowerCase().includes(q);
    const matchStatus = statusFilter === 'All' || b.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={() => setIsRegisterModalOpen(true)}
        >
          <Plus size={15} />
          <span>Register New Battery</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div>
            <div className={styles.statLabel}>Active on Fleet</div>
            <div className={styles.statValue} style={{ color: '#0284c7' }}>{activeCount} Units</div>
          </div>
          <Truck size={22} style={{ color: '#0284c7' }} />
        </div>

        <div className={styles.statCard}>
          <div>
            <div className={styles.statLabel}>Under Warranty</div>
            <div className={styles.statValue} style={{ color: '#16a34a' }}>{underWarrantyCount} Units</div>
          </div>
          <ShieldCheck size={22} style={{ color: '#16a34a' }} />
        </div>

        <div className={styles.statCard}>
          <div>
            <div className={styles.statLabel}>Warranty Claims Replaced</div>
            <div className={styles.statValue} style={{ color: '#4338ca' }}>{claimCount} Swaps</div>
          </div>
          <RotateCcw size={22} style={{ color: '#4338ca' }} />
        </div>

        <div className={styles.statCard}>
          <div>
            <div className={styles.statLabel}>Scrapped / Sold</div>
            <div className={styles.statValue} style={{ color: '#dc2626' }}>{scrappedCount} Salvaged</div>
          </div>
          <Trash2 size={22} style={{ color: '#dc2626' }} />
        </div>
      </div>

      {/* Table Card */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div className={styles.searchBox}>
              <Search size={14} />
              <input
                type="text"
                placeholder="🔍 Search by Battery Serial No, TT, or Brand..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className={styles.formInput}
              style={{ padding: '7px 10px', fontSize: '12.5px' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active on Fleet</option>
              <option value="Claim Replaced">Warranty Claimed</option>
              <option value="Scrapped">Scrapped</option>
            </select>
          </div>

          <DateRangeFilter
            fromDate={batteryFromDate}
            toDate={batteryToDate}
            onFromChange={setBatteryFromDate}
            onToChange={setBatteryToDate}
          />
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Serial No.</th>
                <th>Brand & Model</th>
                <th>Allocated TT</th>
                <th>Purchase Date</th>
                <th>Purchase Cost (₹)</th>
                <th>Supplier (Vendor)</th>
                <th>Warranty Expiry</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoaderRow colSpan={9} message="Loading heavy commercial batteries..." />
              ) : filteredBatteries.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    No battery records found. Click "+ Register New Battery" above to add one.
                  </td>
                </tr>
              ) : filteredBatteries.map(b => {
                const isUnderWarranty = b.status === 'Active' && new Date(b.warrantyExpire) > new Date();
                return (
                  <tr key={b.id}>
                    <td>
                      <strong style={{ fontFamily: 'monospace', fontSize: '13px', color: '#0f172a' }}>
                        {b.srNo}
                      </strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: '700' }}>{b.brand}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{b.modelName}</div>
                    </td>
                    <td>
                      <strong style={{ color: '#0284c7' }}>{b.ttNumber || '-'}</strong>
                    </td>
                    <td>{b.purchaseDate}</td>
                    <td>₹ {Number(b.purchaseAmt || 0).toLocaleString('en-IN')}</td>
                    <td style={{ fontSize: '12px' }}>{b.supplierName}</td>
                    <td>
                      <div>{b.warrantyExpire}</div>
                      {isUnderWarranty ? (
                        <span style={{ fontSize: '10.5px', color: '#16a34a', fontWeight: '700' }}>
                          ✔ Under Warranty ({b.warrantyPeriod} Mo)
                        </span>
                      ) : (
                        <span style={{ fontSize: '10.5px', color: '#dc2626', fontWeight: '700' }}>
                          Expired
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`${styles.badge} ${
                        b.status === 'Active'
                          ? styles.badgeActive
                          : b.status === 'Scrapped'
                          ? styles.badgeScrapped
                          : styles.badgeClaim
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td>
                      {b.status === 'Active' && (
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            style={{ padding: '4px 8px', fontSize: '11px' }}
                            onClick={() => {
                              setShiftingBattery(b);
                              setShiftForm({ targetTT: '', reason: '' });
                            }}
                            title="Shift to Another TT"
                          >
                            <ArrowRightLeft size={12} />
                            <span>Shift</span>
                          </button>

                          {isUnderWarranty && (
                            <button
                              type="button"
                              className={styles.secondaryBtn}
                              style={{ padding: '4px 8px', fontSize: '11px', borderColor: '#4338ca', color: '#4338ca' }}
                              onClick={() => {
                                setClaimingBattery(b);
                                setClaimForm({ replacementSrNo: '', replacementBrand: b.brand, replacementModel: b.modelName, claimNotes: '' });
                              }}
                              title="Warranty Claim & Swap"
                            >
                              <RotateCcw size={12} />
                              <span>Claim</span>
                            </button>
                          )}

                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            style={{ padding: '4px 8px', fontSize: '11px', borderColor: '#ef4444', color: '#dc2626' }}
                            onClick={() => {
                              setScrappingBattery(b);
                              setScrapForm({ scrapAmt: '', buyer: 'Maa Tarini Scrap Works', reason: 'Dead plates' });
                            }}
                            title="Scrap Battery"
                          >
                            <Trash2 size={12} />
                            <span>Scrap</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: REGISTER NEW BATTERY */}
      {isRegisterModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>+ Register New Heavy Battery</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setIsRegisterModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ margin: 0, fontWeight: '700' }}>Battery Brand *</label>
                      <button
                        type="button"
                        onClick={() => {
                          const nextState = !isCustomBrand;
                          setIsCustomBrand(nextState);
                          if (nextState) {
                            setCustomBrandInput('');
                          } else {
                            setFormData({ ...formData, brand: brandOptions[0] || 'Exide' });
                          }
                        }}
                        style={{
                          background: isCustomBrand ? '#f1f5f9' : '#ecfdf5',
                          color: isCustomBrand ? '#475569' : '#059669',
                          border: isCustomBrand ? '1px solid #cbd5e1' : '1px solid #a7f3d0',
                          borderRadius: '5px',
                          padding: '3px 8px',
                          fontSize: '11px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                        title={isCustomBrand ? "Switch to brand dropdown list" : "Click to manually enter a custom battery brand"}
                      >
                        {isCustomBrand ? (
                          <span>↩ Select from List</span>
                        ) : (
                          <>
                            <Plus size={12} />
                            <span>+ Add Brand</span>
                          </>
                        )}
                      </button>
                    </div>

                    {isCustomBrand ? (
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="Type custom brand (e.g. Livguard, Bosch)..."
                        value={customBrandInput}
                        onChange={(e) => {
                          setCustomBrandInput(e.target.value);
                          setFormData({ ...formData, brand: e.target.value });
                        }}
                        required
                        autoFocus
                      />
                    ) : (
                      <select
                        className={styles.formInput}
                        value={formData.brand}
                        onChange={(e) => {
                          if (e.target.value === '__add_new__') {
                            setIsCustomBrand(true);
                            setCustomBrandInput('');
                          } else {
                            setFormData({ ...formData, brand: e.target.value });
                          }
                        }}
                      >
                        {brandOptions.map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                        <option value="__add_new__" style={{ color: '#0284c7', fontWeight: '700' }}>
                          + Add Other / New Brand...
                        </option>
                      </select>
                    )}
                  </div>

                  <div className={styles.formGroup}>
                    <label>Model Name *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Express Commercial 150Ah"
                      value={formData.modelName}
                      onChange={(e) => setFormData({ ...formData, modelName: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Serial Number (Sr. No) *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. EXD-2026-9012"
                      value={formData.srNo}
                      onChange={(e) => setFormData({ ...formData, srNo: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Allocate to Vehicle (TT No.) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.ttNumber}
                      onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value })}
                      required
                    >
                      <option value="">Select TT...</option>
                      {activeTTs.map(t => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                          {t.ttNumber || t.id} ({t.companyName || 'OMC'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Purchase Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={formData.purchaseDate}
                      onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Purchase Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      placeholder="e.g. 14500"
                      value={formData.purchaseAmt}
                      onChange={(e) => setFormData({ ...formData, purchaseAmt: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Supplier Name (Vendor Master) *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Supplier name"
                    value={formData.supplierName}
                    onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Warranty Period (Months) *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      placeholder="e.g. 24"
                      value={formData.warrantyPeriod}
                      onChange={(e) => setFormData({ ...formData, warrantyPeriod: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Calculated Warranty Expiry Date</label>
                    <div style={{
                      background: '#f0fdf4',
                      border: '1px solid #86efac',
                      padding: '9px 12px',
                      borderRadius: '6px',
                      fontWeight: '800',
                      color: '#166534',
                      fontSize: '13px'
                    }}>
                      ⚡ {calculatedWarrantyExpire}
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsRegisterModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Register Battery & Allocate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: SHIFT BATTERY */}
      {shiftingBattery && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>Shift Battery — {shiftingBattery.srNo}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setShiftingBattery(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleShiftSubmit}>
              <div className={styles.modalBody}>
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div>Current Vehicle: <strong style={{ color: '#0284c7' }}>{shiftingBattery.ttNumber}</strong></div>
                  <div>Battery: <strong>{shiftingBattery.brand} {shiftingBattery.modelName}</strong></div>
                </div>

                <div className={styles.formGroup}>
                  <label>Select Target Vehicle (New TT No.) *</label>
                  <select
                    className={styles.formInput}
                    value={shiftForm.targetTT}
                    onChange={(e) => setShiftForm({ ...shiftForm, targetTT: e.target.value })}
                    required
                  >
                    <option value="">Select Destination TT...</option>
                    {activeTTs
                      .filter(t => (t.ttNumber || t.id) !== shiftingBattery.ttNumber)
                      .map(t => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                          {t.ttNumber || t.id} ({t.companyName || 'OMC'})
                        </option>
                      ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Reason for Battery Shift *</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="e.g. Swapped during breakdown roadside emergency, or alternator testing..."
                    value={shiftForm.reason}
                    onChange={(e) => setShiftForm({ ...shiftForm, reason: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setShiftingBattery(null)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Shifting...</span></> : 'Confirm Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: WARRANTY CLAIM SWAP */}
      {claimingBattery && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>Claim Supplier Warranty & Swap Battery</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setClaimingBattery(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleClaimSubmit}>
              <div className={styles.modalBody}>
                <div style={{ background: '#eff6ff', padding: '12px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                  <div>Original Defective Battery: <strong>{claimingBattery.srNo}</strong> ({claimingBattery.brand})</div>
                  <div>Vehicle: <strong style={{ color: '#0284c7' }}>{claimingBattery.ttNumber}</strong></div>
                  <div>Supplier: <strong>{claimingBattery.supplierName}</strong></div>
                </div>

                <div className={styles.formGroup}>
                  <label>Replacement Battery Serial No. (Sr. No) *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="New Replacement Serial Number"
                    value={claimForm.replacementSrNo}
                    onChange={(e) => setClaimForm({ ...claimForm, replacementSrNo: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Replacement Brand</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={claimForm.replacementBrand}
                      onChange={(e) => setClaimForm({ ...claimForm, replacementBrand: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Replacement Model</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={claimForm.replacementModel}
                      onChange={(e) => setClaimForm({ ...claimForm, replacementModel: e.target.value })}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Claim Notes / Defect Description</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="e.g. Acid leakage / internal short circuit confirmed by dealer..."
                    value={claimForm.claimNotes}
                    onChange={(e) => setClaimForm({ ...claimForm, claimNotes: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setClaimingBattery(null)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} style={{ background: '#4338ca' }} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Swapping...</span></> : 'Accept Replacement & Swap'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: SCRAP BATTERY */}
      {scrappingBattery && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>Scrap Battery — {scrappingBattery.srNo}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setScrappingBattery(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleScrapSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Scrap Value / Realization Amount (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    className={styles.formInput}
                    placeholder="e.g. 2200"
                    value={scrapForm.scrapAmt}
                    onChange={(e) => setScrapForm({ ...scrapForm, scrapAmt: sanitizeNumericInput(e.target.value) })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Scrap Merchant / Buyer *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={scrapForm.buyer}
                    onChange={(e) => setScrapForm({ ...scrapForm, buyer: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Disposal Reason *</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    value={scrapForm.reason}
                    onChange={(e) => setScrapForm({ ...scrapForm, reason: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setScrappingBattery(null)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} style={{ background: '#dc2626' }} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Scrapping...</span></> : 'Confirm Scrap'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

