import React, { useState, useEffect } from 'react';
import styles from './PortalManagement.module.css';
import { spareService } from '../../services/spareService';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import {
  Package,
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
  Layers,
  DollarSign,
  ShieldCheck
} from 'lucide-react';

export const SpareManagementView = ({ onViewSpareDashboard, onViewSpareProfile }) => {
  const [spareVendors, setSpareVendors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPasswords, setShowPasswords] = useState({});

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    contactPerson: '',
    mobile: '',
    address: '',
    category: '',
    userId: '',
    password: '',
    gstn: '',
    status: 'Active'
  });

  useEffect(() => {
    loadVendors();
  }, []);

  const loadVendors = async () => {
    setIsLoading(true);
    try {
      const list = await spareService.listSpareVendors(true);
      const allSales = await spareService.listSpareSales();
      const enriched = list.map(v => {
        const vSales = allSales.filter(s => s.vendorId === v.id || s.vendorId === v.userId);
        const partsCount = vSales.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);
        const totalSales = vSales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0);
        return {
          ...v,
          partsCount,
          totalSales,
          slipsCount: vSales.length
        };
      });
      setSpareVendors(enriched);
    } catch (e) {
      console.error('Failed to load spare vendors:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingVendor(null);
    setFormData({
      name: '',
      contactPerson: '',
      mobile: '',
      address: '',
      category: 'Filters, Bearings, Brake Liners & Lubricants',
      userId: '',
      password: '',
      gstn: '',
      status: 'Active'
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (vendor) => {
    setEditingVendor(vendor);
    setFormData({
      name: vendor.name || '',
      contactPerson: vendor.contactPerson || '',
      mobile: vendor.mobile || '',
      address: vendor.address || '',
      category: vendor.category || '',
      userId: vendor.userId || '',
      password: vendor.password || '',
      gstn: vendor.gstn || '',
      status: vendor.status || 'Active'
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingVendor) {
        await spareService.updateSpareUser(editingVendor.id, formData);
        alert('Spare vendor details updated successfully!');
      } else {
        await spareService.createSpareUser(formData);
        alert('New Spare Store vendor added successfully! The vendor can now login with these credentials.');
      }
      setIsModalOpen(false);
      await loadVendors();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (vendor) => {
    const isCurrentlyActive = vendor.status !== 'Inactive' && vendor.isActive !== false;
    const newStatus = isCurrentlyActive ? 'Inactive' : 'Active';
    if (window.confirm(`Are you sure you want to ${isCurrentlyActive ? 'deactivate' : 'activate'} ${vendor.name}?`)) {
      try {
        await spareService.updateSpareUser(vendor.id, {
          status: newStatus,
          isActive: !isCurrentlyActive
        });
        await loadVendors();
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

  const filteredVendors = spareVendors.filter(v => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (v.name || '').toLowerCase().includes(q) ||
      (v.userId || '').toLowerCase().includes(q) ||
      (v.contactPerson || '').toLowerCase().includes(q) ||
      (v.address || '').toLowerCase().includes(q)
    );
  });

  const totalPartsIssued = spareVendors.reduce((sum, v) => sum + (v.partsCount || 0), 0);
  const totalSpareBilling = spareVendors.reduce((sum, v) => sum + (v.totalSales || 0), 0);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={handleOpenCreateModal}>
          <Plus size={15} />
          <span>Add Spare Store</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div>
            <span>Spare Suppliers</span>
            <h3>{spareVendors.length} Stores</h3>
          </div>
          <div style={{ padding: '10px', borderRadius: '10px', background: '#e0e7ff', color: '#4338ca' }}>
            <Package size={20} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>Total Parts Supplied</span>
            <h3 style={{ color: '#0284c7' }}>{totalPartsIssued} Units</h3>
          </div>
          <div style={{ padding: '10px', borderRadius: '10px', background: '#e0f2fe', color: '#0284c7' }}>
            <Layers size={20} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>Total Spare Consumption</span>
            <h3 style={{ color: '#059669' }}>₹ {totalSpareBilling.toLocaleString('en-IN')}</h3>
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
            placeholder="Search spare store name, user ID, contact person, location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          Showing <strong>{filteredVendors.length}</strong> suppliers
        </div>
      </div>

      {/* Spare Vendors Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Store / Supplier Name</th>
                <th>Contact & Mobile</th>
                <th>Store Location</th>
                <th>Login User ID</th>
                <th>Password</th>
                <th>Parts Issued</th>
                <th>Total Value (₹)</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Live Dashboard</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoaderRow colSpan={11} message="Loading spare parts stores..." />
              ) : filteredVendors.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No spare stores found. Click <strong>"+ Add Spare Store"</strong> above to register a supplier with login credentials.
                  </td>
                </tr>
              ) : (
                filteredVendors.map((vendor, idx) => (
                  <tr key={vendor.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong style={{ color: '#4f46e5', fontSize: '13.5px' }}>{vendor.name}</strong>
                      {vendor.category && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {vendor.category}
                        </div>
                      )}
                    </td>
                    <td>
                      <div><strong>{vendor.contactPerson || '-'}</strong></div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{vendor.mobile || '-'}</div>
                    </td>
                    <td>
                      <div style={{ maxWidth: '180px', fontSize: '12px' }}>
                        {vendor.address || '-'}
                      </div>
                    </td>
                    <td>
                      <code style={{ background: 'var(--bg-app)', padding: '3px 8px', borderRadius: '4px', fontWeight: '700', color: '#4f46e5' }}>
                        {vendor.userId}
                      </code>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <code style={{ background: 'var(--bg-app)', padding: '3px 8px', borderRadius: '4px', fontSize: '11px' }}>
                          {showPasswords[vendor.id] ? vendor.password : '••••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() => togglePasswordVisibility(vendor.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                          title={showPasswords[vendor.id] ? 'Hide Password' : 'Show Password'}
                        >
                          {showPasswords[vendor.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontWeight: '700' }}>{vendor.partsCount || 0} Units</span>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({vendor.slipsCount || 0} slips)</div>
                    </td>
                    <td style={{ fontWeight: '700', color: '#059669' }}>
                      ₹ {Number(vendor.totalSales || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={vendor.status !== 'Inactive' && vendor.isActive !== false ? styles.badgeActive : styles.badgeInactive}>
                        {vendor.status || 'Active'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                        <button
                          type="button"
                          className={styles.viewDashboardBtn}
                          style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)' }}
                          onClick={() => onViewSpareDashboard && onViewSpareDashboard(vendor)}
                          title={`Open live dashboard for ${vendor.name}`}
                        >
                          <ExternalLink size={13} />
                          <span>Dashboard</span>
                        </button>
                        <button
                          type="button"
                          className={styles.viewDashboardBtn}
                          style={{
                            background: vendor.verificationStatus === 'Verified' ? '#ecfdf5' : vendor.verificationStatus === 'Changes Suggested' ? '#fffbeb' : '#f0fdf4',
                            color: vendor.verificationStatus === 'Verified' ? '#059669' : vendor.verificationStatus === 'Changes Suggested' ? '#b45309' : '#16a34a',
                            borderColor: vendor.verificationStatus === 'Verified' ? '#a7f3d0' : vendor.verificationStatus === 'Changes Suggested' ? '#fde68a' : '#bbf7d0'
                          }}
                          onClick={() => onViewSpareProfile && onViewSpareProfile(vendor)}
                          title={`Review Profile, KYC & Documents for ${vendor.name}`}
                        >
                          <ShieldCheck size={13} />
                          <span>{vendor.verificationStatus === 'Verified' ? 'Verified' : vendor.verificationStatus === 'Changes Suggested' ? 'Suggestions' : 'Profile & KYC'}</span>
                        </button>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className={styles.actions} style={{ justifyContent: 'center' }}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => handleOpenEditModal(vendor)}
                          title="Edit Supplier Details / Password"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                          onClick={() => handleToggleStatus(vendor)}
                          title={vendor.status !== 'Inactive' && vendor.isActive !== false ? 'Deactivate Supplier' : 'Activate Supplier'}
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

      {/* Add / Edit Spare Vendor Modal */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>{editingVendor ? `Edit Spare Store — ${editingVendor.name}` : `+ Add New Spare Parts Store`}</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Store / Supplier Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Kalinga Auto Spares & Bearing Depot"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Contact Person / Store Manager *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Debabrata Mohanty"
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
                      placeholder="e.g. 9937012345"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Shop / Depot Address & City *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Commercial Gate 2, Paradip Port Road"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Product Categories Dealt In</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Filters, Bearings, Brake Liners, Batteries"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>GSTN / Tax No (Optional)</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. 21BBBBB0000B1Z8"
                      value={formData.gstn}
                      onChange={(e) => setFormData({ ...formData, gstn: e.target.value })}
                    />
                  </div>
                </div>

                {/* Login Credentials Box */}
                <div style={{ background: '#e0e7ff', padding: '16px', borderRadius: '10px', border: '1px solid #c7d2fe' }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#3730a3', marginBottom: '10px' }}>
                    SPARE PARTS PORTAL LOGIN CREDENTIALS:
                  </div>
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label style={{ color: '#312e81' }}>Login User ID *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ background: '#ffffff', borderColor: '#6366f1' }}
                        placeholder="e.g. kalinga_spares"
                        value={formData.userId}
                        onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                        required
                        disabled={Boolean(editingVendor)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label style={{ color: '#312e81' }}>Portal Password *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ background: '#ffffff', borderColor: '#6366f1' }}
                        placeholder="Set spare store password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div style={{ fontSize: '11px', color: '#3730a3', marginTop: '6px' }}>
                    * The store person will login with this User ID and Password directly to view their dedicated dashboard.
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Account Status</label>
                  <select
                    className={styles.formInput}
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Active">Active (Permitted to log in and issue parts)</option>
                    <option value="Inactive">Inactive (Access Suspended)</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} style={{ padding: '8px 16px' }} onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} style={{ background: '#4f46e5' }} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : (editingVendor ? 'Update Supplier' : 'Create Store & Generate Login')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
