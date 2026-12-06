import React, { useState, useEffect } from 'react';
import styles from './PortalManagement.module.css';
import { pumpService } from '../../services/pumpService';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import {
  Fuel,
  Plus,
  Search,
  ExternalLink,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  MapPin,
  Phone,
  User,
  X,
  Truck,
  DollarSign,
  ShieldCheck,
  AlertCircle,
  TrendingUp,
  Tag
} from 'lucide-react';

export const PumpManagementView = ({ onViewPumpDashboard }) => {
  const [pumps, setPumps] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPasswords, setShowPasswords] = useState({});

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPump, setEditingPump] = useState(null);
  const [formData, setFormData] = useState({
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
    userId: '',
    password: '',
    gstn: '',
    status: 'Active'
  });

  useEffect(() => {
    loadPumps();
  }, []);

  const loadPumps = async () => {
    setIsLoading(true);
    try {
      const list = await pumpService.listPumps(true);
      // Enrich with metrics from indents
      const enriched = await Promise.all(
        list.map(async (p) => {
          const metrics = await pumpService.getPumpMetrics(p.id, p.name);
          return {
            ...p,
            metrics
          };
        })
      );
      setPumps(enriched);
    } catch (e) {
      console.error('Failed to load petrol pumps:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingPump(null);
    setFormData({
      name: '',
      code: `PUMP-${Math.floor(100 + Math.random() * 900)}`,
      contactPerson: '',
      mobile: '',
      altPhone: '',
      email: '',
      address: '',
      city: 'Paradip',
      state: 'Odisha',
      pincode: '754142',
      landmark: '',
      ppuDiesel: '',
      ppuPetrol: '',
      ureaAvailable: true,
      ureaPrice: '',
      userId: '',
      password: '',
      gstn: '',
      status: 'Active'
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (pump) => {
    setEditingPump(pump);
    setFormData({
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
      ppuDiesel: pump.ppuDiesel !== undefined && pump.ppuDiesel !== null ? String(pump.ppuDiesel) : '',
      ppuPetrol: pump.ppuPetrol !== undefined && pump.ppuPetrol !== null ? String(pump.ppuPetrol) : '',
      ureaAvailable: pump.ureaAvailable !== undefined ? pump.ureaAvailable : true,
      ureaPrice: pump.ureaPrice !== undefined && pump.ureaPrice !== null ? String(pump.ureaPrice) : '',
      userId: pump.userId || '',
      password: pump.password || '',
      gstn: pump.gstn || '',
      status: pump.status || 'Active'
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        ppuDiesel: Number(formData.ppuDiesel || 0),
        ppuPetrol: Number(formData.ppuPetrol || 0),
        ureaPrice: Number(formData.ureaPrice || 0)
      };
      if (editingPump) {
        await pumpService.updatePump(editingPump.id, payload);
        alert(`Petrol Pump "${formData.name}" updated successfully!`);
      } else {
        await pumpService.createPump(payload);
        alert(`Petrol Pump "${formData.name}" registered successfully with Login ID: ${formData.userId}!`);
      }
      setIsModalOpen(false);
      await loadPumps();
    } catch (err) {
      alert(`Error saving petrol pump: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (pump) => {
    if (window.confirm(`Are you sure you want to remove "${pump.name}" (${pump.userId})? This will also remove login access.`)) {
      try {
        await pumpService.deletePump(pump.id);
        await loadPumps();
      } catch (err) {
        alert(`Delete failed: ${err.message}`);
      }
    }
  };

  const togglePasswordVisibility = (pumpId) => {
    setShowPasswords(prev => ({
      ...prev,
      [pumpId]: !prev[pumpId]
    }));
  };

  const filteredPumps = pumps.filter(p => {
    const q = searchTerm.toLowerCase();
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.userId || '').toLowerCase().includes(q) ||
      (p.city || '').toLowerCase().includes(q) ||
      (p.contactPerson || '').toLowerCase().includes(q) ||
      (p.mobile || '').includes(q)
    );
  });

  const totalLitresAll = pumps.reduce((sum, p) => sum + (p.metrics?.totalLitresDispensed || 0), 0);
  const totalAmountAll = pumps.reduce((sum, p) => sum + (p.metrics?.totalAmount || 0), 0);
  const totalPendingIndents = pumps.reduce((sum, p) => sum + (p.metrics?.pendingCount || 0), 0);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={handleOpenCreateModal}
        >
          <Plus size={15} />
          <span>Add New Petrol Pump</span>
        </button>
      </div>

      {/* Stats Summary Bar */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
              REGISTERED PUMPS
            </span>
            <h3>{pumps.length} Outlets</h3>
            <span style={{ fontSize: '11px', color: '#059669', fontWeight: '600' }}>
              {pumps.filter(p => p.status === 'Active').length} Active for Dispatches
            </span>
          </div>
          <div style={{
            background: '#e0f2fe',
            color: '#0284c7',
            padding: '12px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Fuel size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
              TOTAL DIESEL DISPENSED
            </span>
            <h3 style={{ color: '#d97706' }}>
              {totalLitresAll.toLocaleString('en-IN')} L
            </h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Verified HSD through TT indents
            </span>
          </div>
          <div style={{
            background: '#fef3c7',
            color: '#d97706',
            padding: '12px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Truck size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
              TOTAL FUEL BILLED
            </span>
            <h3 style={{ color: '#059669' }}>
              ₹ {totalAmountAll.toLocaleString('en-IN')}
            </h3>
            <span style={{ fontSize: '11px', color: '#059669', fontWeight: '600' }}>
              Auto-calculated from PPU
            </span>
          </div>
          <div style={{
            background: '#ecfdf5',
            color: '#059669',
            padding: '12px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <DollarSign size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
              PENDING FUEL INDENTS
            </span>
            <h3 style={{ color: totalPendingIndents > 0 ? '#ea580c' : '#64748b' }}>
              {totalPendingIndents} Indents
            </h3>
            <span style={{ fontSize: '11px', color: totalPendingIndents > 0 ? '#ea580c' : 'var(--text-muted)' }}>
              Awaiting confirmation at pump
            </span>
          </div>
          <div style={{
            background: totalPendingIndents > 0 ? '#fff7ed' : '#f1f5f9',
            color: totalPendingIndents > 0 ? '#ea580c' : '#64748b',
            padding: '12px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <AlertCircle size={22} />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className={styles.tableCard}>
        {/* Table Toolbar */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-app, #f8fafc)',
            border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '8px',
            padding: '8px 12px',
            width: '320px'
          }}>
            <Search size={15} color="#94a3b8" />
            <input
              type="text"
              placeholder="Search pump name, city, login ID, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                background: 'transparent',
                width: '100%',
                fontSize: '13px'
              }}
            />
          </div>

          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Showing <strong>{filteredPumps.length}</strong> configured petrol pumps
          </div>
        </div>

        {/* Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Pump Details</th>
                <th>Location & Contact</th>
                <th>Price Per Unit (PPU)</th>
                <th>Dashboard Login</th>
                <th>Fuel Activity</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Portal & Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoaderRow colSpan={7} message="Loading petrol pump outlets & PPU rates..." />
              ) : filteredPumps.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    No petrol pumps found. Click <strong>"+ Add New Petrol Pump"</strong> above to register an outlet.
                  </td>
                </tr>
              ) : (
                filteredPumps.map((pump) => (
                  <tr key={pump.id}>
                    <td>
                      <div style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '13.5px' }}>
                        {pump.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                        <span style={{
                          background: '#e0f2fe',
                          color: '#0284c7',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: '700'
                        }}>
                          {pump.code || 'OUTLET'}
                        </span>
                        {pump.gstn && (
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            GST: {pump.gstn}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}>
                        <MapPin size={13} color="#64748b" />
                        <span>{pump.city ? `${pump.city}, ${pump.state || ''}` : pump.address}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        <Phone size={12} color="#64748b" />
                        <span>{pump.contactPerson || 'Operator'} &bull; {pump.mobile}</span>
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{
                          background: '#fef3c7',
                          color: '#b45309',
                          padding: '2px 8px',
                          borderRadius: '5px',
                          fontSize: '12px',
                          fontWeight: '800',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          width: 'fit-content'
                        }}>
                          <span>Diesel (HSD):</span>
                          <span>₹ {Number(pump.ppuDiesel || 89.50).toFixed(2)}/L</span>
                        </div>
                        <div style={{
                          fontSize: '11px',
                          color: 'var(--text-muted)',
                          paddingLeft: '4px'
                        }}>
                          Petrol (MS): ₹ {Number(pump.ppuPetrol || 95.20).toFixed(2)}/L
                        </div>
                        <div style={{
                          fontSize: '11px',
                          fontWeight: '700',
                          paddingLeft: '4px',
                          color: pump.ureaAvailable !== false ? '#15803d' : '#b91c1c'
                        }}>
                          {pump.ureaAvailable !== false ? (
                            <span>✓ DEF Urea: ₹{Number(pump.ureaPrice || 700)}/Bucket (In Stock)</span>
                          ) : (
                            <span>✕ Urea: Out of Stock</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{
                        background: 'var(--bg-app, #f8fafc)',
                        border: '1px solid var(--border-color, #e2e8f0)',
                        borderRadius: '6px',
                        padding: '5px 8px',
                        display: 'inline-flex',
                        flexDirection: 'column',
                        gap: '2px'
                      }}>
                        <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-primary)' }}>
                          ID: <span style={{ color: '#0284c7' }}>{pump.userId}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                          <span>
                            Pass: {showPasswords[pump.id] ? pump.password : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility(pump.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              color: 'var(--text-secondary)',
                              display: 'inline-flex'
                            }}
                            title={showPasswords[pump.id] ? 'Hide Password' : 'Show Password'}
                          >
                            {showPasswords[pump.id] ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontSize: '12px', fontWeight: '700' }}>
                        {pump.metrics?.totalIndents || 0} Total Indents
                      </div>
                      <div style={{ fontSize: '11px', color: '#059669', marginTop: '2px' }}>
                        {pump.metrics?.totalLitresDispensed ? `${pump.metrics.totalLitresDispensed.toLocaleString('en-IN')} L dispensed` : '0 L dispensed'}
                      </div>
                      {pump.metrics?.pendingCount > 0 && (
                        <span style={{
                          background: '#ffedd5',
                          color: '#c2410c',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          fontSize: '10.5px',
                          fontWeight: '700',
                          marginTop: '2px',
                          display: 'inline-block'
                        }}>
                          ⚡ {pump.metrics.pendingCount} Pending Fill
                        </span>
                      )}
                    </td>

                    <td>
                      <span className={`${styles.badge} ${pump.status === 'Active' ? styles.badgeActive : styles.badgeInactive}`}>
                        {pump.status || 'Active'}
                      </span>
                    </td>

                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                        {/* Open Pump Portal Button */}
                        <button
                          type="button"
                          className={styles.actionBtn}
                          style={{
                            background: '#e0f2fe',
                            color: '#0284c7',
                            border: '1px solid #bae6fd',
                            fontWeight: '700'
                          }}
                          onClick={() => onViewPumpDashboard && onViewPumpDashboard(pump)}
                          title="Open this Petrol Pump's Dedicated Portal"
                        >
                          <ExternalLink size={13} />
                          <span>Inspect Portal</span>
                        </button>

                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => handleOpenEditModal(pump)}
                          title="Edit Pump & PPU Rate"
                        >
                          <Edit2 size={13} />
                        </button>

                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                          onClick={() => handleDelete(pump)}
                          title="Delete Petrol Pump"
                        >
                          <Trash2 size={13} />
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

      {/* Add / Edit Petrol Pump Modal */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '680px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  background: '#e0f2fe',
                  color: '#0284c7',
                  padding: '8px',
                  borderRadius: '10px'
                }}>
                  <Fuel size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                    {editingPump ? `Edit Petrol Pump — ${formData.name}` : 'Register New Petrol Pump'}
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Set up outlet details, Price Per Unit (PPU) rate, and operator login credentials.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setIsModalOpen(false)}
                title="Close Modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className={styles.modalBody} style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                
                {/* Section 1: Basic Outlet Information */}
                <div style={{ marginBottom: '18px' }}>
                  <div style={{
                    fontSize: '13px',
                    fontWeight: '800',
                    color: 'var(--text-primary)',
                    marginBottom: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <Fuel size={14} color="#0284c7" />
                    <span>Petrol Pump Outlet Identity</span>
                  </div>

                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Petrol Pump Name *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. IOCL Paradip Terminal Pump"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Outlet Code / Terminal Station Code</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. PUMP-PRD-01"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Fuel Price Per Unit (PPU) Configuration */}
                <div style={{
                  marginBottom: '18px',
                  background: '#f8fafc',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0'
                }}>
                  <div style={{
                    fontSize: '13px',
                    fontWeight: '800',
                    color: '#b45309',
                    marginBottom: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <Tag size={14} color="#b45309" />
                    <span>Configured Price Per Unit (PPU) * (Auto-fetched in TT Loading)</span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    When this petrol pump is selected during TT Loading dispatch creation, these unit prices will be automatically loaded and multiplied by fuel litres.
                  </p>

                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        Diesel (HSD) Price Per Litre (₹/L) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        className={styles.formInput}
                        placeholder="e.g. 89.50"
                        value={formData.ppuDiesel}
                        onChange={(e) => setFormData({ ...formData, ppuDiesel: sanitizeNumericInput(e.target.value) })}
                        required
                        style={{ fontWeight: '700', color: '#b45309' }}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        Petrol (MS) Price Per Litre (₹/L)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        className={styles.formInput}
                        placeholder="e.g. 95.20"
                        value={formData.ppuPetrol}
                        onChange={(e) => setFormData({ ...formData, ppuPetrol: sanitizeNumericInput(e.target.value) })}
                        style={{ fontWeight: '700' }}
                      />
                    </div>
                  </div>

                  {/* Urea Availability & Pricing */}
                  <div className={styles.formGrid2} style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px dashed #e2e8f0' }}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        Urea (DEF) Stock Availability *
                      </label>
                      <select
                        className={styles.formInput}
                        value={formData.ureaAvailable ? 'Available' : 'Out of Stock'}
                        onChange={(e) => setFormData({ ...formData, ureaAvailable: e.target.value === 'Available' })}
                        style={{ fontWeight: '700', color: formData.ureaAvailable ? '#15803d' : '#b91c1c' }}
                      >
                        <option value="Available">✓ In Stock & Available at Outlet</option>
                        <option value="Out of Stock">✕ Out of Stock / Unavailable</option>
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        Urea (DEF) Price Per Bucket (₹)
                      </label>
                      <input
                        type="number"
                        className={styles.formInput}
                        placeholder="e.g. 700"
                        value={formData.ureaPrice}
                        onChange={(e) => setFormData({ ...formData, ureaPrice: sanitizeNumericInput(e.target.value) })}
                        disabled={!formData.ureaAvailable}
                        style={{ fontWeight: '700', color: '#0284c7' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Contact & Location */}
                <div style={{ marginBottom: '18px' }}>
                  <div style={{
                    fontSize: '13px',
                    fontWeight: '800',
                    color: 'var(--text-primary)',
                    marginBottom: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <MapPin size={14} color="#0284c7" />
                    <span>Location & Contact Details</span>
                  </div>

                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Contact Person / Station Manager</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Rajesh Pradhan"
                        value={formData.contactPerson}
                        onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Mobile Number *</label>
                      <input
                        type="tel"
                        className={styles.formInput}
                        placeholder="e.g. 9861011223"
                        value={formData.mobile}
                        onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.formGroup} style={{ marginTop: '10px' }}>
                    <label className={styles.formLabel}>Station Address / Corridor Location *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Paradip Port Gate No. 3, Coastal Corridor"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGrid3} style={{ marginTop: '10px' }}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>City / District</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Paradip"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>State</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Odisha"
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Pincode</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. 754142"
                        value={formData.pincode}
                        onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 4: Portal Login Credentials */}
                <div style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '10px',
                  padding: '14px 16px'
                }}>
                  <div style={{
                    fontSize: '13px',
                    fontWeight: '800',
                    color: '#15803d',
                    marginBottom: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <ShieldCheck size={14} color="#15803d" />
                    <span>Petrol Pump Dashboard Login Credentials *</span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#166534' }}>
                    The pump operator will use this User ID & Password to sign in to their dedicated Petrol Pump portal to view incoming fuel indents.
                  </p>

                  <div className={styles.formGrid3}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Login User ID *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. pump_paradip"
                        value={formData.userId}
                        onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                        disabled={Boolean(editingPump)}
                        required
                        style={{ background: editingPump ? '#f1f5f9' : '#ffffff' }}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Login Password *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="Set portal password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Account Status</label>
                      <select
                        className={styles.formInput}
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                </div>

              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setIsModalOpen(false)}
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
                  <span>{isSubmitting ? 'Saving...' : (editingPump ? 'Update Petrol Pump' : 'Save & Register Pump')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

