import React, { useState, useEffect, useMemo } from 'react';
import styles from './TyreManagementView.module.css';
import { tyreService } from '../../services/tyreService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import {
  CircleDot,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  RefreshCw,
  Package,
  IndianRupee,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Lock
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

const createEmptySerialRow = (defaultPrice = '') => ({
  srNo: '',
  price: defaultPrice !== undefined && defaultPrice !== null ? String(defaultPrice) : '',
  status: 'Available'
});

export const TyreMasterView = () => {
  const [catalog, setCatalog] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL'); // 'ALL' | 'IN_STOCK' | 'OUT'
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  // Add / Edit SKU Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    tyreBrand: 'MRF',
    tyreModel: '',
    tyreSize: '295/80 R22.5',
    tyreType: 'New',
    srNo: '',
    purchasePrice: '',
    stockQty: '',
    supplierName: 'National Tyres & Tubes',
    warrantyMonths: '12',
    purchaseDate: new Date().toISOString().slice(0, 10),
    invoiceNo: '',
    notes: ''
  });
  const [queuedEntries, setQueuedEntries] = useState([]);
  const [editingQueuedId, setEditingQueuedId] = useState(null);
  const [serialRows, setSerialRows] = useState([createEmptySerialRow()]);
  const [isSaving, setIsSaving] = useState(false);

  // Quick Add Stock Modal (supports multiple unique serials + prices via + Add Tyre)
  const [restockItem, setRestockItem] = useState(null);
  const [restockRows, setRestockRows] = useState([createEmptySerialRow()]);

  // Inspect Stocked Serials Modal
  const [inspectSkuItem, setInspectSkuItem] = useState(null);

  const loadCatalog = async () => {
    setIsLoading(true);
    try {
      const list = await tyreService.listCatalog();
      setCatalog(list || []);
    } catch (err) {
      console.error('Tyre Master load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return catalog.filter((item) => {
      if (stockFilter === 'IN_STOCK' && Number(item.stockQty || 0) <= 0) return false;
      if (stockFilter === 'OUT' && Number(item.stockQty || 0) > 0) return false;
      if (q) {
        const serialText = Array.isArray(item.serialItems)
          ? item.serialItems.map((s) => s.srNo).join(' ')
          : '';
        const hay = `${item.tyreBrand} ${item.tyreModel} ${item.tyreSize} ${item.tyreType} ${item.supplierName} ${item.invoiceNo} ${serialText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, searchTerm, stockFilter]);

  const stats = useMemo(() => {
    const totalSkus = catalog.length;
    const totalAvailableQty = catalog.reduce((s, i) => s + Number(i.stockQty || 0), 0);
    const totalMounted = catalog.reduce((s, i) => s + Number(i.mountedCount || 0), 0);
    const totalStockValue = Math.round(
      catalog.reduce((s, i) => {
        if (Array.isArray(i.serialItems) && i.serialItems.length > 0) {
          const availVal = i.serialItems
            .filter((it) => it.status !== 'Mounted')
            .reduce((sum, it) => sum + Number(it.price || i.purchasePrice || 0), 0);
          return s + availVal;
        }
        return s + Number(i.stockQty || 0) * Number(i.purchasePrice || 0);
      }, 0)
    );
    return { totalSkus, totalAvailableQty, totalMounted, totalStockValue };
  }, [catalog]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      tyreBrand: 'MRF',
      tyreModel: '',
      tyreSize: '295/80 R22.5',
      tyreType: 'New',
      srNo: '',
      purchasePrice: '',
      stockQty: '',
      supplierName: 'National Tyres & Tubes',
      warrantyMonths: '12',
      purchaseDate: new Date().toISOString().slice(0, 10),
      invoiceNo: '',
      notes: ''
    });
    setQueuedEntries([]);
    setEditingQueuedId(null);
    setSerialRows([createEmptySerialRow()]);
    setIsModalOpen(true);
  };

  const handleQueueCurrentEntry = () => {
    const brand = String(formData.tyreBrand || '').trim();
    const model = String(formData.tyreModel || '').trim();
    const size = String(formData.tyreSize || '').trim();
    const srNo = String(formData.srNo || '').trim().toUpperCase();
    const price = Number(formData.purchasePrice || 0);

    if (!brand) return alert('Please select Tyre Brand / Company');
    if (!model) return alert('Please enter Tyre Model / Pattern');
    if (!size) return alert('Please enter Tyre Size');
    if (!srNo) return alert('Please enter Serial Number (Sr. No)');
    if (!Number.isFinite(price) || price <= 0) return alert('Please enter valid Unit Price (₹)');

    if (queuedEntries.some((item) => item.tempId !== editingQueuedId && item.srNo.toUpperCase() === srNo)) {
      return alert(`Serial Number "${srNo}" is already in your queued list below.`);
    }

    const nextEntry = {
      tempId: editingQueuedId || `${Date.now()}_${Math.random()}`,
      tyreBrand: brand,
      tyreModel: model,
      tyreSize: size,
      tyreType: formData.tyreType || 'New',
      srNo,
      purchasePrice: price,
      supplierName: String(formData.supplierName || 'National Tyres & Tubes').trim(),
      warrantyMonths: Number(formData.warrantyMonths || 12),
      purchaseDate: formData.purchaseDate || new Date().toISOString().slice(0, 10),
      invoiceNo: String(formData.invoiceNo || '').trim(),
      notes: String(formData.notes || '').trim()
    };

    if (editingQueuedId) {
      setQueuedEntries((prev) => prev.map((it) => (it.tempId === editingQueuedId ? nextEntry : it)));
      setEditingQueuedId(null);
    } else {
      setQueuedEntries((prev) => [...prev, nextEntry]);
    }
    // Keep Brand / Model / Size / Price / Invoice ready for fast next entry; clear only Serial No
    setFormData((prev) => ({ ...prev, srNo: '' }));
  };

  const handleEditQueuedEntry = (entry) => {
    setEditingQueuedId(entry.tempId);
    setFormData({
      tyreBrand: entry.tyreBrand || 'MRF',
      tyreModel: entry.tyreModel || '',
      tyreSize: entry.tyreSize || '295/80 R22.5',
      tyreType: entry.tyreType || 'New',
      srNo: entry.srNo || '',
      purchasePrice: String(entry.purchasePrice || ''),
      stockQty: '',
      supplierName: entry.supplierName || 'National Tyres & Tubes',
      warrantyMonths: String(entry.warrantyMonths || 12),
      purchaseDate: entry.purchaseDate || new Date().toISOString().slice(0, 10),
      invoiceNo: entry.invoiceNo || '',
      notes: entry.notes || ''
    });
  };

  const handleCancelQueuedEdit = () => {
    setEditingQueuedId(null);
    setFormData((prev) => ({ ...prev, srNo: '' }));
  };

  const handleRemoveQueuedEntry = (tempId) => {
    if (editingQueuedId === tempId) {
      setEditingQueuedId(null);
      setFormData((prev) => ({ ...prev, srNo: '' }));
    }
    setQueuedEntries((prev) => prev.filter((it) => it.tempId !== tempId));
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      tyreBrand: item.tyreBrand || 'MRF',
      tyreModel: item.tyreModel || '',
      tyreSize: item.tyreSize || '295/80 R22.5',
      tyreType: item.tyreType || 'New',
      purchasePrice: String(item.purchasePrice || ''),
      stockQty: String(item.stockQty ?? 0),
      supplierName: item.supplierName || '',
      warrantyMonths: String(item.warrantyMonths || 12),
      purchaseDate: item.purchaseDate || new Date().toISOString().slice(0, 10),
      invoiceNo: item.invoiceNo || '',
      notes: item.notes || ''
    });
    if (Array.isArray(item.serialItems) && item.serialItems.length > 0) {
      setSerialRows(
        item.serialItems.map((it) => ({
          ...it,
          srNo: it.srNo || '',
          price: String(it.price ?? item.purchasePrice ?? '')
        }))
      );
    } else {
      setSerialRows([]);
    }
    setIsModalOpen(true);
  };

  const handleAddSerialRow = () => {
    setSerialRows((prev) => {
      const lastPrice = prev.length > 0 ? prev[prev.length - 1].price : (formData.purchasePrice || '');
      return [...prev, createEmptySerialRow(lastPrice)];
    });
  };

  const handleUpdateSerialRow = (idx, field, val) => {
    setSerialRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const handleRemoveSerialRow = (idx) => {
    setSerialRows((prev) => {
      if (prev.length <= 1 && !editingItem) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleAddRestockRow = () => {
    setRestockRows((prev) => {
      const lastPrice = prev.length > 0 ? prev[prev.length - 1].price : String(restockItem?.purchasePrice || '');
      return [...prev, createEmptySerialRow(lastPrice)];
    });
  };

  const handleUpdateRestockRow = (idx, field, val) => {
    setRestockRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const handleRemoveRestockRow = (idx) => {
    setRestockRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        const updatePayload = { ...formData };
        if (serialRows.length > 0) {
          updatePayload.serialItems = serialRows;
        }
        await tyreService.updateCatalogItem(editingItem.id, updatePayload);
      } else {
        const entriesToSave = [...queuedEntries];
        const hasPendingSrNo = Boolean(String(formData.srNo || '').trim());

        if (entriesToSave.length === 0 || hasPendingSrNo) {
          const brand = String(formData.tyreBrand || '').trim();
          const model = String(formData.tyreModel || '').trim();
          const size = String(formData.tyreSize || '').trim();
          const srNo = String(formData.srNo || '').trim().toUpperCase();
          const price = Number(formData.purchasePrice || 0);

          if (!brand || !model || !size || !srNo || !Number.isFinite(price) || price <= 0) {
            throw new Error(
              entriesToSave.length === 0
                ? 'Please fill Brand, Model, Size, Serial No & Unit Price (or click + Add to List)'
                : 'Complete the Serial No & Price for the current tyre or clear Serial No before saving.'
            );
          }
          if (entriesToSave.some((it) => it.tempId !== editingQueuedId && it.srNo.toUpperCase() === srNo)) {
            throw new Error(`Duplicate Serial Number "${srNo}" in entry list`);
          }
          const resolvedEntry = {
            tempId: editingQueuedId || `${Date.now()}_pending`,
            tyreBrand: brand,
            tyreModel: model,
            tyreSize: size,
            tyreType: formData.tyreType || 'New',
            srNo,
            purchasePrice: price,
            supplierName: String(formData.supplierName || 'National Tyres & Tubes').trim(),
            warrantyMonths: Number(formData.warrantyMonths || 12),
            purchaseDate: formData.purchaseDate || new Date().toISOString().slice(0, 10),
            invoiceNo: String(formData.invoiceNo || '').trim(),
            notes: String(formData.notes || '').trim()
          };
          if (editingQueuedId) {
            const replaceIdx = entriesToSave.findIndex((it) => it.tempId === editingQueuedId);
            if (replaceIdx >= 0) entriesToSave[replaceIdx] = resolvedEntry;
            else entriesToSave.push(resolvedEntry);
          } else {
            entriesToSave.push(resolvedEntry);
          }
        }

        await tyreService.createBatchCatalogEntries(entriesToSave);
      }
      setIsModalOpen(false);
      await loadCatalog();
    } catch (err) {
      alert(err.message || 'Failed to save Tyre Master item');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.tyreBrand} ${item.tyreModel} (${item.tyreSize})" from Tyre Master?`)) return;
    await tyreService.deleteCatalogItem(item.id);
    await loadCatalog();
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    if (!restockItem) return;
    setIsSaving(true);
    try {
      await tyreService.addCatalogStock(restockItem.id, restockRows);
      setRestockItem(null);
      await loadCatalog();
    } catch (err) {
      alert(err.message || 'Failed to add stock');
    } finally {
      setIsSaving(false);
    }
  };

  const modalAvailableCount = serialRows.filter((r) => r.status !== 'Mounted').length;
  const modalTotalPrice = serialRows.reduce((s, r) => s + Number(r.price || 0), 0);
  const restockTotalPrice = restockRows.reduce((s, r) => s + Number(r.price || 0), 0);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn" onClick={loadCatalog}>
          <RefreshCw size={14} />
          <span>Refresh</span>
        </button>
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={openAddModal}>
          <Plus size={15} />
          <span>Add Tyre Stock</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="Tyre Master — Summary"
        subtitle="Stock SKUs, mounted tyres & valuation"
      >
      {/* KPI Grid */}
      <div className={styles.statsGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Tyre SKUs in Master</span>
          <span className={styles.statValue}>{stats.totalSkus}</span>
          <span style={{ fontSize: '11px', color: '#64748b' }}>Registered Brands &amp; Models</span>
        </div>

        <div className={styles.statCard}>
          <span className={styles.statLabel}>Available Tyre Stock</span>
          <span className={styles.statValue} style={{ color: '#059669' }}>{stats.totalAvailableQty} Tyres</span>
          <span style={{ fontSize: '11px', color: '#64748b' }}>Ready to mount on vehicles</span>
        </div>

        <div className={styles.statCard}>
          <span className={styles.statLabel}>Mounted From Master</span>
          <span className={styles.statValue} style={{ color: '#0284c7' }}>{stats.totalMounted} Tyres</span>
          <span style={{ fontSize: '11px', color: '#64748b' }}>Issued to Tanker Trucks</span>
        </div>

        <div className={styles.statCard}>
          <span className={styles.statLabel}>Current Stock Value</span>
          <span className={styles.statValue} style={{ color: '#b45309' }}>₹ {stats.totalStockValue.toLocaleString('en-IN')}</span>
          <span style={{ fontSize: '11px', color: '#64748b' }}>Warehouse tyre valuation</span>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Table Card */}
      <div className={styles.tableCard}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '16px 20px', borderBottom: '1px solid var(--border-color, #e2e8f0)', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
            <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: '#94a3b8' }} />
            <input
              type="text"
              className={styles.formInput}
              style={{ width: '100%', paddingLeft: '34px', boxSizing: 'border-box' }}
              placeholder="Search Brand, Model, Size, Serial No..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'ALL', label: `All (${catalog.length})` },
              { id: 'IN_STOCK', label: `In Stock (${catalog.filter((i) => Number(i.stockQty || 0) > 0).length})` },
              { id: 'OUT', label: `Out of Stock (${catalog.filter((i) => Number(i.stockQty || 0) <= 0).length})` }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={styles.secondaryBtn}
                style={{
                  background: stockFilter === f.id ? '#0284c7' : undefined,
                  color: stockFilter === f.id ? '#ffffff' : undefined,
                  borderColor: stockFilter === f.id ? '#0284c7' : undefined
                }}
                onClick={() => setStockFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Brand &amp; Model</th>
                <th>Size &amp; Condition</th>
                <th>Avg / Unit Price (₹)</th>
                <th>Available Stock</th>
                <th>Mounted / Total</th>
                <th>Supplier &amp; Warranty</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '28px', color: '#64748b' }}>
                    Loading Tyre Master catalog...
                  </td>
                </tr>
              ) : filteredCatalog.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                    No tyres in Tyre Master yet. Click <strong>+ Add Tyre Stock</strong> to build your tyre inventory.
                  </td>
                </tr>
              ) : (
                filteredCatalog.map((item) => {
                  const qty = Number(item.stockQty || 0);
                  const serialList = Array.isArray(item.serialItems) ? item.serialItems : [];
                  const availableSerials = serialList.filter((s) => s.status !== 'Mounted');

                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: '800', fontSize: '13.5px' }}>{item.tyreBrand}</div>
                        <div style={{ fontSize: '12px', color: '#475569' }}>{item.tyreModel}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: '700' }}>{item.tyreSize}</div>
                        <span style={{
                          display: 'inline-block',
                          marginTop: '3px',
                          padding: '2px 7px',
                          borderRadius: '6px',
                          fontSize: '10.5px',
                          fontWeight: '700',
                          background: item.tyreType === 'Resole' ? '#fef3c7' : '#eff6ff',
                          color: item.tyreType === 'Resole' ? '#b45309' : '#1d4ed8'
                        }}>
                          {item.tyreType || 'New'}
                        </span>
                      </td>
                      <td style={{ fontWeight: '800', fontSize: '13.5px', color: '#0f172a' }}>
                        <IndianRupee size={12} style={{ verticalAlign: 'middle' }} />
                        {Number(item.purchasePrice || 0).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: '800',
                          background: qty > 0 ? '#ecfdf5' : '#fef2f2',
                          color: qty > 0 ? '#047857' : '#b91c1c',
                          border: `1px solid ${qty > 0 ? '#a7f3d0' : '#fecaca'}`
                        }}>
                          {qty > 0 ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                          <span>{qty} Left</span>
                        </span>
                        {availableSerials.length > 0 && (
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', fontFamily: 'monospace' }}>
                            {availableSerials.slice(0, 2).map((s) => s.srNo).join(', ')}
                            {availableSerials.length > 2 ? ` +${availableSerials.length - 2}` : ''}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: '12px', fontWeight: '600' }}>
                        {item.mountedCount || 0} Mounted / {item.totalPurchasedQty || qty} Total
                      </td>
                      <td>
                        <div style={{ fontWeight: '600' }}>{item.supplierName || '-'}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Warranty: {item.warrantyMonths || 12} Months{item.invoiceNo ? ` • Inv: ${item.invoiceNo}` : ''}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className={styles.primaryBtn}
                            style={{ padding: '5px 10px', fontSize: '11.5px' }}
                            onClick={() => {
                              setRestockItem(item);
                              setRestockRows([createEmptySerialRow(item.purchasePrice || '')]);
                            }}
                          >
                            <Package size={12} />
                            <span>+ Stock</span>
                          </button>
                          {serialList.length > 0 && (
                            <button
                              type="button"
                              className={styles.secondaryBtn}
                              style={{ padding: '5px 8px' }}
                              onClick={() => setInspectSkuItem(item)}
                              title="View Serial Numbers & Prices"
                            >
                              <Eye size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            style={{ padding: '5px 8px' }}
                            onClick={() => openEditModal(item)}
                            title="Edit Tyre Details"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            style={{ padding: '5px 8px', color: '#dc2626' }}
                            onClick={() => handleDelete(item)}
                            title="Delete Tyre"
                          >
                            <Trash2 size={13} />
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

      {/* Add / Edit Tyre Master Modal */}
      {isModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
          <div className={styles.modalCard} style={{ maxWidth: '660px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{editingItem ? 'Edit Tyre Master SKU' : 'Add Tyre Stock to Tyre Master'}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className={styles.modalBody}>
                {/* Shared Company / Spec Fields (Entered Once for the Batch) */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Tyre Brand / Company *</label>
                    <select
                      className={styles.formInput}
                      value={formData.tyreBrand}
                      onChange={(e) => setFormData((prev) => ({ ...prev, tyreBrand: e.target.value }))}
                    >
                      <option value="MRF">MRF</option>
                      <option value="Apollo">Apollo</option>
                      <option value="CEAT">CEAT</option>
                      <option value="JK Tyre">JK Tyre</option>
                      <option value="Bridgestone">Bridgestone</option>
                      <option value="Michelin">Michelin</option>
                      <option value="Vikrant / Ralco">Vikrant / Ralco</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Tyre Model / Pattern *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Steel Muscle S3C8"
                      value={formData.tyreModel}
                      onChange={(e) => setFormData((prev) => ({ ...prev, tyreModel: e.target.value }))}
                      required={Boolean(editingItem)}
                      autoFocus
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Tyre Size *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. 295/80 R22.5 or 10.00 R20"
                      value={formData.tyreSize}
                      onChange={(e) => setFormData((prev) => ({ ...prev, tyreSize: e.target.value }))}
                      required={Boolean(editingItem)}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Tyre Type / Condition *</label>
                    <select
                      className={styles.formInput}
                      value={formData.tyreType}
                      onChange={(e) => setFormData((prev) => ({ ...prev, tyreType: e.target.value }))}
                    >
                      <option value="New">New</option>
                      <option value="Resole">Resole (Retread)</option>
                    </select>
                  </div>
                </div>

                {!editingItem && (
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label>Serial Number (Sr. No) *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ textTransform: 'uppercase', fontFamily: 'monospace' }}
                        placeholder="e.g. MRF-2026-01"
                        value={formData.srNo}
                        onChange={(e) => setFormData((prev) => ({ ...prev, srNo: e.target.value }))}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Unit Price (₹) *</label>
                      <input
                        type="number"
                        min="1"
                        className={styles.formInput}
                        placeholder="e.g. 24500"
                        value={formData.purchasePrice}
                        onChange={(e) => setFormData((prev) => ({ ...prev, purchasePrice: sanitizeNumericInput(e.target.value) }))}
                      />
                    </div>
                  </div>
                )}

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Supplier / Vendor</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. National Tyres & Tubes"
                      value={formData.supplierName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, supplierName: e.target.value }))}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Warranty (Months)</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      value={formData.warrantyMonths}
                      onChange={(e) => setFormData((prev) => ({ ...prev, warrantyMonths: sanitizeNumericInput(e.target.value) }))}
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Purchase Date</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={formData.purchaseDate}
                      onChange={(e) => setFormData((prev) => ({ ...prev, purchaseDate: e.target.value }))}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Invoice / Bill Ref No. (Optional)</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. INV-TYRE-204"
                      value={formData.invoiceNo}
                      onChange={(e) => setFormData((prev) => ({ ...prev, invoiceNo: e.target.value }))}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Specs / Notes (Optional)</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. All-position steel radial / highway lug pattern"
                    value={formData.notes}
                    onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                </div>

                {/* Add Mode: + Add to Batch Button & Multi-Brand / Multi-Invoice Queued List */}
                {!editingItem ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                      {editingQueuedId && (
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          style={{ padding: '8px 14px', fontSize: '12.5px' }}
                          onClick={handleCancelQueuedEdit}
                        >
                          Cancel Edit
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        style={{ padding: '8px 16px', fontSize: '12.5px' }}
                        onClick={handleQueueCurrentEntry}
                      >
                        <Plus size={15} />
                        <span>{editingQueuedId ? 'Update Queued Tyre' : 'Add Tyre to List (Stay in Modal)'}</span>
                      </button>
                    </div>

                    <div style={{
                      background: '#f8fafc',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      padding: '12px',
                      marginTop: '6px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                          Queued Tyre Entries ({queuedEntries.length})
                        </strong>
                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#047857' }}>
                          Batch Value: ₹ {queuedEntries.reduce((s, r) => s + Number(r.purchasePrice || 0), 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      {queuedEntries.length === 0 ? (
                        <div style={{ fontSize: '12px', color: '#64748b', background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                          Fill the fields above (Brand, Pattern, Size, Type, Serial No, Price, Invoice) and click <strong>+ Add Tyre to List</strong> to add multiple tyres at once without closing this modal.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '210px', overflowY: 'auto' }}>
                          {queuedEntries.map((entry, idx) => {
                            const isBeingEdited = editingQueuedId === entry.tempId;
                            return (
                              <div
                                key={entry.tempId}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '10px',
                                  background: isBeingEdited ? '#eff6ff' : '#ffffff',
                                  padding: '8px 10px',
                                  borderRadius: '8px',
                                  border: `1.5px solid ${isBeingEdited ? '#2563eb' : '#e2e8f0'}`,
                                  fontSize: '12px'
                                }}
                              >
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontWeight: '800', color: '#0f172a' }}>
                                    #{idx + 1} &bull; {entry.tyreBrand} {entry.tyreModel} ({entry.tyreSize} &bull; {entry.tyreType})
                                    {isBeingEdited && (
                                      <span style={{ marginLeft: '6px', fontSize: '10px', color: '#2563eb', fontWeight: '800' }}>(Editing...)</span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                                    Sr: <strong style={{ fontFamily: 'monospace' }}>{entry.srNo}</strong>
                                    {entry.invoiceNo ? ` • Inv: ${entry.invoiceNo}` : ''}
                                    {entry.supplierName ? ` • ${entry.supplierName}` : ''}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                  <strong style={{ color: '#047857', marginRight: '4px' }}>₹ {Number(entry.purchasePrice || 0).toLocaleString('en-IN')}</strong>
                                  <button
                                    type="button"
                                    className={styles.secondaryBtn}
                                    style={{ padding: '4px 6px', color: '#2563eb' }}
                                    onClick={() => handleEditQueuedEntry(entry)}
                                    title="Edit this queued tyre"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.secondaryBtn}
                                    style={{ padding: '4px 6px', color: '#dc2626' }}
                                    onClick={() => handleRemoveQueuedEntry(entry.tempId)}
                                    title="Remove from batch"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : serialRows.length === 0 ? (
                  <div className={styles.formGrid2} style={{ marginTop: '6px' }}>
                    <div className={styles.formGroup}>
                      <label>Unit Price (₹) *</label>
                      <input
                        type="number"
                        min="1"
                        className={styles.formInput}
                        value={formData.purchasePrice}
                        onChange={(e) => setFormData((prev) => ({ ...prev, purchasePrice: sanitizeNumericInput(e.target.value) }))}
                        required
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Stock Quantity *</label>
                      <input
                        type="number"
                        min="0"
                        className={styles.formInput}
                        value={formData.stockQty}
                        onChange={(e) => setFormData((prev) => ({ ...prev, stockQty: sanitizeNumericInput(e.target.value) }))}
                        required
                      />
                    </div>
                  </div>
                ) : (
                  /* Per-Tyre Unique Serial Number & Price Repeater */
                  <div style={{
                    background: '#f8fafc',
                    border: '1.5px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '12px',
                    marginTop: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                          Tyre Serial Numbers &amp; Prices *
                        </strong>
                        <div style={{ fontSize: '11.5px', color: '#475569' }}>
                          Qty: <strong>{modalAvailableCount}</strong> Available ({serialRows.length} Total) &bull; Total Value: <strong>₹ {modalTotalPrice.toLocaleString('en-IN')}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        style={{ padding: '6px 12px', fontSize: '12px' }}
                        onClick={handleAddSerialRow}
                      >
                        <Plus size={14} />
                        <span>Add Tyre</span>
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '230px', overflowY: 'auto', paddingRight: '2px' }}>
                      {serialRows.map((row, idx) => {
                        const isMounted = row.status === 'Mounted';
                        return (
                          <div
                            key={idx}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '34px 1.4fr 1fr 34px',
                              gap: '8px',
                              alignItems: 'center',
                              background: isMounted ? '#f0fdf4' : '#ffffff',
                              padding: '7px 8px',
                              borderRadius: '8px',
                              border: `1px solid ${isMounted ? '#bbf7d0' : '#e2e8f0'}`
                            }}
                          >
                            <span style={{ fontSize: '11px', fontWeight: '800', color: '#475569', textAlign: 'center' }}>
                              #{idx + 1}
                            </span>

                            <input
                              type="text"
                              className={styles.formInput}
                              style={{ height: '34px', fontSize: '12.5px', textTransform: 'uppercase', fontFamily: 'monospace' }}
                              placeholder={`Serial No. #${idx + 1} (e.g. MRF-2026-0${idx + 1})`}
                              value={row.srNo}
                              disabled={isMounted}
                              onChange={(e) => handleUpdateSerialRow(idx, 'srNo', e.target.value)}
                              required
                            />

                            <input
                              type="number"
                              min="1"
                              className={styles.formInput}
                              style={{ height: '34px', fontSize: '12.5px' }}
                              placeholder="Price (₹)"
                              value={row.price}
                              disabled={isMounted}
                              onChange={(e) => handleUpdateSerialRow(idx, 'price', sanitizeNumericInput(e.target.value))}
                              required
                            />

                            {isMounted ? (
                              <span title={`Mounted on ${row.mountedTT || 'TT'}`} style={{ display: 'flex', justifyContent: 'center', color: '#059669' }}>
                                <Lock size={14} />
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={styles.secondaryBtn}
                                style={{ padding: '6px', color: serialRows.length <= 1 && !editingItem ? '#cbd5e1' : '#dc2626', justifyContent: 'center' }}
                                disabled={serialRows.length <= 1 && !editingItem}
                                onClick={() => handleRemoveSerialRow(idx)}
                                title="Remove this tyre"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
                  {isSaving
                    ? 'Saving...'
                    : editingItem
                    ? 'Update Tyre SKU'
                    : queuedEntries.length > 0
                    ? `Save All (${queuedEntries.length + (String(formData.srNo || '').trim() ? 1 : 0)} Tyres)`
                    : 'Save Tyre Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Stock Modal (+ Add Tyre Serial No & Price list) */}
      {restockItem && (
        <div className={styles.modalOverlay} onClick={() => setRestockItem(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Add Stock — {restockItem.tyreBrand} {restockItem.tyreModel}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setRestockItem(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRestockSubmit}>
              <div className={styles.modalBody}>
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '12.5px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <span>Size: <strong>{restockItem.tyreSize}</strong> &bull; Current: <strong>{restockItem.stockQty} Left</strong></span>
                  <span>Adding: <strong>{restockRows.length} Tyres (₹ {restockTotalPrice.toLocaleString('en-IN')})</strong></span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '13px', color: '#0f172a' }}>Enter Serial No. &amp; Price for Each New Tyre *</strong>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    style={{ padding: '5px 11px', fontSize: '12px' }}
                    onClick={handleAddRestockRow}
                  >
                    <Plus size={14} />
                    <span>Add Tyre</span>
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
                  {restockRows.map((row, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '30px 1.4fr 1fr 34px',
                        gap: '8px',
                        alignItems: 'center',
                        background: '#ffffff',
                        padding: '7px 8px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', textAlign: 'center' }}>#{idx + 1}</span>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ height: '34px', fontSize: '12.5px', textTransform: 'uppercase', fontFamily: 'monospace' }}
                        placeholder={`Serial No. #${idx + 1}`}
                        value={row.srNo}
                        onChange={(e) => handleUpdateRestockRow(idx, 'srNo', e.target.value)}
                        required
                        autoFocus={idx === 0}
                      />
                      <input
                        type="number"
                        min="1"
                        className={styles.formInput}
                        style={{ height: '34px', fontSize: '12.5px' }}
                        placeholder="Price (₹)"
                        value={row.price}
                        onChange={(e) => handleUpdateRestockRow(idx, 'price', sanitizeNumericInput(e.target.value))}
                        required
                      />
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        style={{ padding: '6px', color: restockRows.length <= 1 ? '#cbd5e1' : '#dc2626', justifyContent: 'center' }}
                        disabled={restockRows.length <= 1}
                        onClick={() => handleRemoveRestockRow(idx)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setRestockItem(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
                  {isSaving ? 'Adding...' : `Add ${restockRows.length} Stock`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect All Stocked Serials & Prices Modal */}
      {inspectSkuItem && (
        <div className={styles.modalOverlay} onClick={() => setInspectSkuItem(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{inspectSkuItem.tyreBrand} {inspectSkuItem.tyreModel} — Stocked Serials</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setInspectSkuItem(null)}>
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <div style={{ fontSize: '12.5px', color: '#475569' }}>
                Size: <strong>{inspectSkuItem.tyreSize}</strong> &bull; Available: <strong>{inspectSkuItem.stockQty}</strong> &bull; Mounted: <strong>{inspectSkuItem.mountedCount || 0}</strong>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '320px', overflowY: 'auto' }}>
                {(inspectSkuItem.serialItems || []).map((it, idx) => (
                  <div
                    key={`${it.srNo}_${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: it.status === 'Mounted' ? '#f8fafc' : '#ecfdf5',
                      border: `1px solid ${it.status === 'Mounted' ? '#e2e8f0' : '#a7f3d0'}`,
                      fontSize: '12.5px'
                    }}
                  >
                    <div>
                      <strong style={{ fontFamily: 'monospace' }}>{it.srNo}</strong>
                      {it.mountedTT && (
                        <span style={{ marginLeft: '8px', fontSize: '11px', color: '#475569' }}>
                          ({it.mountedTT})
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <strong>₹ {Number(it.price || 0).toLocaleString('en-IN')}</strong>
                      <span style={{
                        fontSize: '10.5px',
                        fontWeight: '800',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: it.status === 'Mounted' ? '#e2e8f0' : '#059669',
                        color: it.status === 'Mounted' ? '#334155' : '#ffffff'
                      }}>
                        {it.status || 'Available'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.primaryBtn} onClick={() => setInspectSkuItem(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
