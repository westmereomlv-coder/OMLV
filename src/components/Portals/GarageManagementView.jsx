import React, { useState, useEffect } from 'react';
import styles from './PortalManagement.module.css';
import { garageService } from '../../services/garageService';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import {
  Wrench,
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
  ShieldCheck
} from 'lucide-react';

export const GarageManagementView = ({ onViewGarageDashboard, onViewGarageProfile }) => {
  const [garages, setGarages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPasswords, setShowPasswords] = useState({});

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGarage, setEditingGarage] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    contactPerson: '',
    mobile: '',
    address: '',
    specialization: '',
    userId: '',
    password: '',
    gstn: '',
    status: 'Active'
  });

  useEffect(() => {
    loadGarages();
  }, []);

  const loadGarages = async () => {
    setIsLoading(true);
    try {
      const list = await garageService.listGarages(true);
      // Enrich with job counts and total billing
      const allJobs = await garageService.listRepairJobs();
      const enriched = list.map(g => {
        const gJobs = allJobs.filter(j => j.garageId === g.id || j.garageId === g.userId);
        const totalBilled = gJobs.reduce((sum, j) => sum + (Number(j.totalAmount) || 0), 0);
        return {
          ...g,
          jobsCount: gJobs.length,
          totalBilled
        };
      });
      setGarages(enriched);
    } catch (e) {
      console.error('Failed to load garages:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingGarage(null);
    setFormData({
      name: '',
      contactPerson: '',
      mobile: '',
      address: '',
      specialization: 'Heavy Tanker Mechanical, Air Brakes & Suspension',
      userId: '',
      password: '',
      gstn: '',
      status: 'Active'
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (garage) => {
    setEditingGarage(garage);
    setFormData({
      name: garage.name || '',
      contactPerson: garage.contactPerson || '',
      mobile: garage.mobile || '',
      address: garage.address || '',
      specialization: garage.specialization || '',
      userId: garage.userId || '',
      password: garage.password || '',
      gstn: garage.gstn || '',
      status: garage.status || 'Active'
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingGarage) {
        await garageService.updateGarageUser(editingGarage.id, formData);
        alert('Garage details updated successfully!');
      } else {
        await garageService.createGarageUser(formData);
        alert('New Garage added successfully! The garage person can now login with these credentials.');
      }
      setIsModalOpen(false);
      await loadGarages();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (garage) => {
    const isCurrentlyActive = garage.status !== 'Inactive' && garage.isActive !== false;
    const newStatus = isCurrentlyActive ? 'Inactive' : 'Active';
    if (window.confirm(`Are you sure you want to ${isCurrentlyActive ? 'deactivate' : 'activate'} ${garage.name}?`)) {
      try {
        await garageService.updateGarageUser(garage.id, {
          status: newStatus,
          isActive: !isCurrentlyActive
        });
        await loadGarages();
      } catch (err) {
        alert(`Status update failed: ${err.message}`);
      }
    }
  };

  const togglePasswordVisibility = (id) => {
    setShowPasswords(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const filteredGarages = garages.filter(g => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (g.name || '').toLowerCase().includes(q) ||
      (g.userId || '').toLowerCase().includes(q) ||
      (g.contactPerson || '').toLowerCase().includes(q) ||
      (g.address || '').toLowerCase().includes(q)
    );
  });

  const totalRepairs = garages.reduce((sum, g) => sum + (g.jobsCount || 0), 0);
  const totalRepairAmount = garages.reduce((sum, g) => sum + (g.totalBilled || 0), 0);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={handleOpenCreateModal}>
          <Plus size={15} />
          <span>Add Garage</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div>
            <span>Registered Garages</span>
            <h3>{garages.length} Workshops</h3>
          </div>
          <div style={{ padding: '10px', borderRadius: '10px', background: '#fef3c7', color: '#d97706' }}>
            <Wrench size={20} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>Total Fleet Repairs</span>
            <h3 style={{ color: '#0284c7' }}>{totalRepairs} Jobs</h3>
          </div>
          <div style={{ padding: '10px', borderRadius: '10px', background: '#e0f2fe', color: '#0284c7' }}>
            <Truck size={20} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>Total Repair Billings</span>
            <h3 style={{ color: '#059669' }}>₹ {totalRepairAmount.toLocaleString('en-IN')}</h3>
          </div>
          <div style={{ padding: '10px', borderRadius: '10px', background: '#ecfdf5', color: '#059669' }}>
            <DollarSign size={20} />
          </div>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className={styles.tableToolbar}>
        <div className={styles.searchBox}>
          <Search size={15} style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search garage name, user ID, contact person, location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          Showing <strong>{filteredGarages.length}</strong> garages
        </div>
      </div>

      {/* Garages Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Garage / Workshop Name</th>
                <th>Contact & Mobile</th>
                <th>Workshop Location</th>
                <th>Login User ID</th>
                <th>Password</th>
                <th>Jobs Done</th>
                <th>Total Billed (₹)</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Live Dashboard</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoaderRow colSpan={11} message="Loading garages & repair workshops..." />
              ) : filteredGarages.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No garages found. Click <strong>"+ Add Garage"</strong> above to register a garage with login credentials.
                  </td>
                </tr>
              ) : (
                filteredGarages.map((garage, idx) => (
                  <tr key={garage.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong style={{ color: '#d97706', fontSize: '13.5px' }}>{garage.name}</strong>
                      {garage.specialization && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {garage.specialization}
                        </div>
                      )}
                    </td>
                    <td>
                      <div><strong>{garage.contactPerson || '-'}</strong></div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{garage.mobile || '-'}</div>
                    </td>
                    <td>
                      <div style={{ maxWidth: '180px', fontSize: '12px' }}>
                        {garage.address || '-'}
                      </div>
                    </td>
                    <td>
                      <code style={{ background: 'var(--bg-app)', padding: '3px 8px', borderRadius: '4px', fontWeight: '700', color: 'var(--primary)' }}>
                        {garage.userId}
                      </code>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <code style={{ background: 'var(--bg-app)', padding: '3px 8px', borderRadius: '4px', fontSize: '11px' }}>
                          {showPasswords[garage.id] ? garage.password : '••••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() => togglePasswordVisibility(garage.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                          title={showPasswords[garage.id] ? 'Hide Password' : 'Show Password'}
                        >
                          {showPasswords[garage.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontWeight: '700' }}>{garage.jobsCount || 0} Jobs</span>
                    </td>
                    <td style={{ fontWeight: '700', color: '#059669' }}>
                      ₹ {Number(garage.totalBilled || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={garage.status !== 'Inactive' && garage.isActive !== false ? styles.badgeActive : styles.badgeInactive}>
                        {garage.status || 'Active'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                        <button
                          type="button"
                          className={styles.viewDashboardBtn}
                          onClick={() => onViewGarageDashboard && onViewGarageDashboard(garage)}
                          title={`Open live dashboard for ${garage.name}`}
                        >
                          <ExternalLink size={13} />
                          <span>Dashboard</span>
                        </button>
                        <button
                          type="button"
                          className={styles.viewDashboardBtn}
                          style={{
                            background: garage.verificationStatus === 'Verified' ? '#ecfdf5' : garage.verificationStatus === 'Changes Suggested' ? '#fffbeb' : '#f0f9ff',
                            color: garage.verificationStatus === 'Verified' ? '#059669' : garage.verificationStatus === 'Changes Suggested' ? '#b45309' : '#0284c7',
                            borderColor: garage.verificationStatus === 'Verified' ? '#a7f3d0' : garage.verificationStatus === 'Changes Suggested' ? '#fde68a' : '#bae6fd'
                          }}
                          onClick={() => onViewGarageProfile && onViewGarageProfile(garage)}
                          title={`Review Profile, KYC & Documents for ${garage.name}`}
                        >
                          <ShieldCheck size={13} />
                          <span>{garage.verificationStatus === 'Verified' ? 'Verified' : garage.verificationStatus === 'Changes Suggested' ? 'Suggestions' : 'Profile & KYC'}</span>
                        </button>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className={styles.actions} style={{ justifyContent: 'center' }}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => handleOpenEditModal(garage)}
                          title="Edit Garage Details / Password"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                          onClick={() => handleToggleStatus(garage)}
                          title={garage.status !== 'Inactive' && garage.isActive !== false ? 'Deactivate Garage' : 'Activate Garage'}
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

      {/* Add / Edit Garage Modal */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>{editingGarage ? `Edit Garage — ${editingGarage.name}` : `+ Add New Garage Workshop`}</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Workshop / Garage Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Maa Tarini Auto Garage & Workshop"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Contact Person / Head Mechanic *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Bijay Kumar Patra"
                      value={formData.contactPerson}
                      onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Contact Mobile *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. 9437108922"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Workshop Address & City *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Plot 42, Near IOCL Terminal Gate, Panikoili"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Specialization / Services Offered</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Heavy Brakes, Suspension, Welding"
                      value={formData.specialization}
                      onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>GSTN / Tax No (Optional)</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. 21AAAAA0000A1Z5"
                      value={formData.gstn}
                      onChange={(e) => setFormData({ ...formData, gstn: e.target.value })}
                    />
                  </div>
                </div>

                {/* Login Credentials Box */}
                <div style={{ background: '#fef3c7', padding: '16px', borderRadius: '10px', border: '1px solid #fde68a' }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#b45309', marginBottom: '10px' }}>
                    GARAGE PORTAL LOGIN CREDENTIALS:
                  </div>
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label style={{ color: '#92400e' }}>Login User ID *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ background: '#ffffff', borderColor: '#f59e0b' }}
                        placeholder="e.g. tarini_garage"
                        value={formData.userId}
                        onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                        required
                        disabled={Boolean(editingGarage)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label style={{ color: '#92400e' }}>Portal Password *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ background: '#ffffff', borderColor: '#f59e0b' }}
                        placeholder="Set garage password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div style={{ fontSize: '11px', color: '#b45309', marginTop: '6px' }}>
                    * The garage person will login with this User ID and Password directly to view their dedicated dashboard.
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Account Status</label>
                  <select
                    className={styles.formInput}
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Active">Active (Permitted to log in and add repairs)</option>
                    <option value="Inactive">Inactive (Access Suspended)</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} style={{ padding: '8px 16px' }} onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} style={{ background: '#d97706' }} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : (editingGarage ? 'Update Garage' : 'Create Garage & Generate Login')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
