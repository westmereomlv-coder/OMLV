import React, { useState, useEffect } from 'react';
import styles from './TyreManagementView.module.css';
import { tyreService } from '../../services/tyreService';
import { ttService } from '../../services/ttService';
import { vendorService } from '../../services/vendorService';
import { garageService } from '../../services/garageService';
import { TankerTruckBlueprint2D, TRUCK_BLUEPRINT_CONFIGS } from './TankerTruckBlueprint2D';
import { PageLoader, TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  CircleDot,
  Plus,
  Search,
  Truck,
  RotateCcw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  FileSpreadsheet,
  Download,
  Calendar,
  Layers,
  ArrowRightLeft,
  DollarSign,
  Eye,
  Package
} from 'lucide-react';

export const TyreManagementView = ({ onNavigateToTyreMaster }) => {
  const [tyres, setTyres] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_tyre') || 'inventory');
  const [searchTerm, setSearchTerm] = useState('');
  const [tyreFromDate, setTyreFromDate] = useState('');
  const [tyreToDate, setTyreToDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_tyre', activeTab);
  }, [activeTab]);

  // Modals
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [changingTyre, setChangingTyre] = useState(null);
  const [inspectCatalogModalItem, setInspectCatalogModalItem] = useState(null);

  // Interactive Truck Wireframe & Multi-Tyre Selection State
  const [selectedWireframeTT, setSelectedWireframeTT] = useState('');
  const [wheelConfig, setWheelConfig] = useState('10W'); // '6W' | '10W' | '12W' | '14W' | '16W' | '18W'
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [inspectedTyre, setInspectedTyre] = useState(null);
  const [bulkSerials, setBulkSerials] = useState({});

  const activeWheelSpec = TRUCK_BLUEPRINT_CONFIGS[wheelConfig] || TRUCK_BLUEPRINT_CONFIGS['10W'];
  const activePositionOptions = [
    ...activeWheelSpec.axles.flatMap(a => [...a.left.map(x => x.pos), ...a.right.map(x => x.pos)]),
    'Stepney / Spare'
  ];

  // Register / Mount Form (selects Tyre SKU from Tyre Master OR Returned/Warehouse Stock)
  const [mountSource, setMountSource] = useState('catalog'); // 'catalog' | 'in_stock'
  const [selectedStockTyreId, setSelectedStockTyreId] = useState('');
  const [oldDispositionMap, setOldDispositionMap] = useState({});
  const [receiveModalTyre, setReceiveModalTyre] = useState(null);
  const [receiveForm, setReceiveForm] = useState({
    returnDate: new Date().toISOString().slice(0, 10),
    finalCost: '',
    notes: ''
  });

  const [formData, setFormData] = useState({
    catalogId: '',
    srNo: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    ttNumber: '',
    axlePosition: 'Front Steer (Left)'
  });

  // Removal & Scrap Form
  const [changeForm, setChangeForm] = useState({
    actionType: 'In Stock', // 'In Stock' | 'Sent for Repair' | 'Resoled' | 'Warranty Claim' | 'Shift' | 'Sold' | 'Scrap'
    vendorId: '',
    vendorName: '',
    repairCost: '',
    soldPrice: '',
    soldBuyer: '',
    resolingPrice: '',
    resolingVendor: '',
    shiftTargetTT: '',
    shiftTargetAxle: '',
    shiftReason: 'Routine Axle Rotation',
    scrapPrice: '',
    scrapBuyer: 'Scrap Yard',
    notes: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [list, tts, catList, vendorList, garageList] = await Promise.all([
        tyreService.listTyres(),
        ttService.listTTs().catch(() => []),
        tyreService.listCatalog().catch(() => []),
        vendorService.listVendors({}, false).catch(() => []),
        garageService.listGarages().catch(() => [])
      ]);
      setTyres(list || []);
      setActiveTTs(tts || []);
      setCatalog(catList || []);

      // Merge Vendors & Registered Garages so Tyre Repair/Retreading/Claim always shows real partners
      const combinedVendors = [];
      const seenVendorNames = new Set();
      [...(vendorList || []), ...(garageList || [])].forEach((v) => {
        const vName = String(v.name || v.workshopName || '').trim();
        if (!vName) return;
        const key = vName.toLowerCase();
        if (!seenVendorNames.has(key)) {
          seenVendorNames.add(key);
          combinedVendors.push({
            id: v.id || key,
            name: vName,
            category: v.vendorCategory || (v.workshopName ? 'Garage Workshop' : 'Vendor')
          });
        }
      });
      setVendors(combinedVendors.sort((a, b) => a.name.localeCompare(b.name)));

      if (catList && catList.length > 0) {
        const firstInStock = catList.find((c) => Number(c.stockQty || 0) > 0) || catList[0];
        setFormData((prev) => {
          const chosen = (prev.catalogId && catList.find((c) => c.id === prev.catalogId)) || firstInStock;
          const avail = Array.isArray(chosen?.serialItems)
            ? chosen.serialItems.filter((it) => it.status !== 'Mounted')
            : [];
          return {
            ...prev,
            catalogId: chosen.id,
            srNo: avail[0]?.srNo || ''
          };
        });
      }
      if (tts && tts.length > 0) {
        const firstPlate = tts[0].ttNumber || tts[0].id;
        if (!formData.ttNumber) {
          setFormData(prev => ({ ...prev, ttNumber: firstPlate }));
        }
        if (!selectedWireframeTT) {
          setSelectedWireframeTT(firstPlate);
        }
      }
    } catch (e) {
      console.error('Error loading tyre data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const inStockTyres = tyres.filter((t) => t.status === 'In Stock');
  const vendorHoldTyres = tyres.filter((t) =>
    ['In Repair (Vendor)', 'In Retreading (Vendor)', 'Warranty Claim (Vendor)'].includes(t.status)
  );

  const selectedCatalogItem = catalog.find((c) => c.id === formData.catalogId) || null;
  const selectedStockTyreItem = inStockTyres.find((t) => t.id === selectedStockTyreId) || null;

  const targetModalTT = (selectedSlots.length > 0 ? (formData.ttNumber || selectedWireframeTT) : formData.ttNumber) || '';
  const targetModalSlots = selectedSlots.length > 0 ? selectedSlots : (formData.axlePosition ? [formData.axlePosition] : []);
  const occupiedSlotMappings = targetModalSlots
    .map((slot) => ({
      slot,
      oldTyre: tyres.find(
        (t) =>
          t.status === 'Active' &&
          t.ttNumber &&
          t.ttNumber.toUpperCase() === targetModalTT.toUpperCase() &&
          (t.axlePosition || '').toLowerCase() === slot.toLowerCase()
      ) || null
    }))
    .filter((m) => Boolean(m.oldTyre));

  const updateOldDisposition = (slot, patch) => {
    setOldDispositionMap((prev) => {
      const existing = prev[slot] || {
        actionType: 'In Stock',
        vendorId: vendors[0]?.id || '',
        vendorName: vendors[0]?.name || '',
        customVendorName: '',
        cost: '',
        shiftTargetTT: targetModalTT,
        shiftTargetAxle: 'Stepney / Spare',
        buyerOrYard: '',
        notes: ''
      };
      return {
        ...prev,
        [slot]: { ...existing, ...patch }
      };
    });
  };

  const getEffectiveDisposition = (slot) =>
    oldDispositionMap[slot] || {
      actionType: 'In Stock',
      vendorId: vendors[0]?.id || '',
      vendorName: vendors[0]?.name || '',
      customVendorName: '',
      cost: '',
      shiftTargetTT: targetModalTT,
      shiftTargetAxle: 'Stepney / Spare',
      buyerOrYard: '',
      notes: ''
    };

  const calculatedWarrantyExpire = (() => {
    if (!formData.purchaseDate || !selectedCatalogItem) return '-';
    const d = new Date(formData.purchaseDate);
    d.setMonth(d.getMonth() + Number(selectedCatalogItem.warrantyMonths || 12));
    return d.toISOString().slice(0, 10);
  })();

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();

    if (mountSource === 'catalog') {
      if (!formData.catalogId) {
        return alert('Please select a Tyre from Tyre Master dropdown first.');
      }
      const needCount = selectedSlots.length > 0 ? selectedSlots.length : 1;
      if (selectedCatalogItem && Number(selectedCatalogItem.stockQty || 0) < needCount) {
        return alert(`Insufficient stock in Tyre Master! Available: ${selectedCatalogItem.stockQty}, Required: ${needCount}. Please add stock in Tyre Master.`);
      }
    } else {
      if (!selectedStockTyreId) {
        return alert('Please select a Tyre from Returned / Warehouse Stock.');
      }
      if (selectedSlots.length > 1) {
        return alert('Warehouse Stock tyres have individual Serial Numbers and can be mounted 1 slot at a time.');
      }
    }

    // Validate all Old Tyre dispositions before processing
    for (const { slot, oldTyre } of occupiedSlotMappings) {
      const disp = getEffectiveDisposition(slot);
      const isVendorDest = ['Sent for Repair', 'Resoled', 'Warranty Claim'].includes(disp.actionType);
      const resolvedVendor =
        disp.vendorId === 'CUSTOM' ? (disp.customVendorName || '').trim() : (disp.vendorName || '').trim();
      if (isVendorDest && !resolvedVendor) {
        return alert(`Please select or enter the Vendor for old tyre ${oldTyre.srNo} on ${slot}.`);
      }
      if (disp.actionType === 'Shift' && !disp.shiftTargetTT) {
        return alert(`Please select Target Vehicle for shifting old tyre ${oldTyre.srNo}.`);
      }
    }

    setIsSubmitting(true);
    try {
      // 1. Process Old Tyre dispositions first so slots are cleanly vacated & tracked
      for (const { slot, oldTyre } of occupiedSlotMappings) {
        const disp = getEffectiveDisposition(slot);
        const resolvedVendor =
          disp.vendorId === 'CUSTOM' ? (disp.customVendorName || '').trim() : (disp.vendorName || '').trim();
        await tyreService.removeOrChangeTyre(oldTyre.id, {
          actionType: disp.actionType,
          vendorId: disp.vendorId === 'CUSTOM' ? '' : disp.vendorId,
          vendorName: resolvedVendor,
          repairCost: disp.cost,
          resolingPrice: disp.cost,
          resolingVendor: resolvedVendor,
          claimVendor: resolvedVendor,
          shiftTargetTT: disp.shiftTargetTT,
          shiftTargetAxle: disp.shiftTargetAxle,
          soldPrice: disp.cost,
          soldBuyer: disp.buyerOrYard,
          scrapPrice: disp.cost,
          scrapBuyer: disp.buyerOrYard,
          notes: disp.notes || `Removed from ${targetModalTT} (${slot}) during replacement`
        });
      }

      // 2. Mount replacement / new tyre(s)
      if (mountSource === 'in_stock') {
        const targetAxle = selectedSlots.length === 1 ? selectedSlots[0] : formData.axlePosition;
        await tyreService.remountStockTyre(selectedStockTyreId, {
          ttNumber: targetModalTT,
          axlePosition: targetAxle,
          mountDate: formData.purchaseDate
        });
        alert(`✓ Stock Tyre remounted on ${targetModalTT} (${targetAxle})!`);
        setSelectedStockTyreId('');
        setSelectedSlots([]);
      } else if (selectedSlots.length > 0) {
        const targetTT = formData.ttNumber || selectedWireframeTT;
        const availSerials = Array.isArray(selectedCatalogItem?.serialItems)
          ? selectedCatalogItem.serialItems.filter((it) => it.status !== 'Mounted')
          : [];
        const brandCode = String(selectedCatalogItem?.tyreBrand || 'TYRE').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
        const batchSuffix = String(Date.now()).slice(-4);

        for (let idx = 0; idx < selectedSlots.length; idx++) {
          const slot = selectedSlots[idx];
          const chosenSr = (bulkSerials[slot] || availSerials[idx]?.srNo || '').trim();
          const finalSr = chosenSr || `${brandCode}-${batchSuffix}-${idx + 1}`;
          await tyreService.registerTyre({
            catalogId: formData.catalogId,
            purchaseDate: formData.purchaseDate,
            ttNumber: targetTT,
            srNo: finalSr,
            axlePosition: slot
          });
        }
        alert(`✓ Successfully mounted ${selectedSlots.length} tyres on ${targetTT}!`);
        setSelectedSlots([]);
        setBulkSerials({});
      } else {
        const availSerials = Array.isArray(selectedCatalogItem?.serialItems)
          ? selectedCatalogItem.serialItems.filter((it) => it.status !== 'Mounted')
          : [];
        const brandCode = String(selectedCatalogItem?.tyreBrand || 'TYRE').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
        const resolvedSrNo = (formData.srNo || availSerials[0]?.srNo || `${brandCode}-${String(Date.now()).slice(-5)}`).trim();

        await tyreService.registerTyre({
          catalogId: formData.catalogId,
          srNo: resolvedSrNo,
          purchaseDate: formData.purchaseDate,
          ttNumber: formData.ttNumber,
          axlePosition: formData.axlePosition
        });
        alert(`✓ Tyre ${resolvedSrNo} mounted on ${formData.ttNumber} (${formData.axlePosition})!`);
        setFormData(prev => ({ ...prev, srNo: '' }));
      }
      setOldDispositionMap({});
      setIsRegisterModalOpen(false);
      await loadData();
    } catch (err) {
      alert(`Registration failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeSubmit = async (e) => {
    e.preventDefault();
    if (!changingTyre) return;
    setIsSubmitting(true);
    try {
      await tyreService.removeOrChangeTyre(changingTyre.id, changeForm);
      alert(`✓ Tyre status updated to "${changeForm.actionType}"!`);
      setChangingTyre(null);
      await loadData();
    } catch (err) {
      alert(`Action failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceiveFromVendorSubmit = async (e) => {
    e.preventDefault();
    if (!receiveModalTyre) return;
    setIsSubmitting(true);
    try {
      await tyreService.receiveFromVendorToStock(receiveModalTyre.id, receiveForm);
      setReceiveModalTyre(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to receive tyre back into stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper: Calculate tyre life in months/days
  const calculateTyreLife = (pDate) => {
    if (!pDate) return '0 Mo';
    const diffMs = Math.abs(new Date() - new Date(pDate));
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const months = Math.floor(days / 30.4);
    return `${months} Months (${days} Days)`;
  };

  const filteredTyres = tyres.filter(t => {
    if (tyreFromDate || tyreToDate) {
      if (!isDateInRange(t.purchaseDate, tyreFromDate, tyreToDate)) return false;
    }
    const q = searchTerm.toLowerCase();
    return (
      (t.srNo || '').toLowerCase().includes(q) ||
      (t.ttNumber || '').toLowerCase().includes(q) ||
      (t.tyreBrand || '').toLowerCase().includes(q) ||
      (t.axlePosition || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        {onNavigateToTyreMaster && (
          <button
            type="button"
            className="omlv-btn omlv-btn-accent"
            onClick={onNavigateToTyreMaster}
          >
            <Package size={15} />
            <span>Tyre Master ({catalog.reduce((s, c) => s + Number(c.stockQty || 0), 0)} Stock)</span>
          </button>
        )}
        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={() => setIsRegisterModalOpen(true)}
        >
          <Plus size={15} />
          <span>Mount Tyre</span>
        </button>
      </div>

      {/* Interactive Tanker Truck & Multi-Tyre Studio */}
      {(() => {
        const allPositions = activePositionOptions;
        const mountedForTT = tyres.filter(
          t => t.status === 'Active' && (!selectedWireframeTT || t.ttNumber === selectedWireframeTT)
        );
        const findMounted = (posName) => mountedForTT.find(t => (t.axlePosition || '').toLowerCase() === posName.toLowerCase());

        const toggleSlot = (posName) => {
          const mounted = findMounted(posName);
          if (mounted) {
            setInspectedTyre(mounted);
          } else {
            setInspectedTyre(null);
          }
          setSelectedSlots(prev =>
            prev.includes(posName) ? prev.filter(p => p !== posName) : [...prev, posName]
          );
        };

        return (
          <section className={styles.wireframeCard}>
            <div className={styles.wireframeHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: '800', fontSize: '14px', color: 'var(--text-primary, #0f172a)' }}>
                  <Truck size={17} style={{ color: '#2563eb' }} />
                  <span>Vehicle Studio</span>
                </div>
                <select
                  className={styles.formInput}
                  style={{ width: '175px', height: '33px', fontSize: '12.5px', fontWeight: '700' }}
                  value={selectedWireframeTT}
                  onChange={(e) => {
                    setSelectedWireframeTT(e.target.value);
                    setInspectedTyre(null);
                  }}
                >
                  <option value="">All / Preview Tanker</option>
                  {activeTTs.map(t => (
                    <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                      {t.ttNumber || t.id}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.wireframeControls}>
                <div style={{ display: 'flex', gap: '3px', background: 'var(--border-color, #e2e8f0)', padding: '3px', borderRadius: '8px' }}>
                  {['6W', '10W', '12W', '14W', '16W', '18W'].map(cfg => (
                    <button
                      key={cfg}
                      type="button"
                      onClick={() => {
                        setWheelConfig(cfg);
                        setSelectedSlots([]);
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: 'none',
                        fontSize: '11.5px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        background: wheelConfig === cfg ? '#2563eb' : 'transparent',
                        color: wheelConfig === cfg ? '#ffffff' : 'var(--text-secondary, #475569)'
                      }}
                    >
                      {cfg}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.wireframeGrid}>
              {/* Left: Realistic 2D Animated Tanker Truck + Top-View Selector + (i) Spec Modal */}
              <TankerTruckBlueprint2D
                ttNumber={selectedWireframeTT}
                wheelConfig={wheelConfig}
                selectedSlots={selectedSlots}
                findMounted={findMounted}
                onToggleSlot={toggleSlot}
              />

              {/* Right: Clean Selected Slots & Tyre Inspector */}
              <div className={styles.inspectorPanel}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <strong style={{ fontSize: '13.5px', color: 'var(--text-primary, #0f172a)' }}>
                    Selected Slots ({selectedSlots.length})
                  </strong>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      style={{ padding: '4px 10px', fontSize: '11.5px' }}
                      onClick={() => {
                        const emptySlots = allPositions.filter(p => !findMounted(p));
                        setSelectedSlots(emptySlots);
                      }}
                    >
                      Select All Empty
                    </button>
                    {selectedSlots.length > 0 && (
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        style={{ padding: '4px 10px', fontSize: '11.5px' }}
                        onClick={() => setSelectedSlots([])}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {selectedSlots.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {selectedSlots.map(slot => (
                      <span key={slot} className={styles.selectedChip}>
                        <span>{slot}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedSlots(prev => prev.filter(s => s !== slot))}
                          style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, fontWeight: '900' }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary, #64748b)', background: 'var(--bg-surface, #ffffff)', padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color, #cbd5e1)' }}>
                    Click any tyre slot on the truck diagram to inspect details or mount multiple tyres.
                  </div>
                )}

                {selectedSlots.length > 0 && (() => {
                  const hasOccupiedSelected = selectedSlots.some((s) => Boolean(findMounted(s)));
                  return (
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}
                      onClick={() => {
                        setMountSource('catalog');
                        setOldDispositionMap({});
                        if (selectedWireframeTT) {
                          setFormData(prev => ({ ...prev, ttNumber: selectedWireframeTT }));
                        }
                        setIsRegisterModalOpen(true);
                      }}
                    >
                      <Plus size={16} />
                      <span>
                        {hasOccupiedSelected
                          ? `Replace / Mount ${selectedSlots.length} Selected ${selectedSlots.length === 1 ? 'Tyre' : 'Tyres'}`
                          : `Register ${selectedSlots.length} Selected ${selectedSlots.length === 1 ? 'Tyre' : 'Tyres'}`}
                      </span>
                    </button>
                  );
                })()}

                {inspectedTyre && (
                  <div style={{ background: 'var(--bg-surface, #ffffff)', border: '1px solid var(--border-color, #cbd5e1)', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '13px', color: 'var(--text-primary, #0f172a)', fontFamily: 'monospace' }}>
                        {inspectedTyre.srNo}
                      </strong>
                      <span style={{ fontSize: '10.5px', fontWeight: '800', padding: '2px 8px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}>
                        {inspectedTyre.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary, #475569)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                      <span><strong>Brand:</strong> {inspectedTyre.tyreBrand}</span>
                      <span><strong>Size:</strong> {inspectedTyre.tyreSize}</span>
                      <span><strong>Position:</strong> {inspectedTyre.axlePosition}</span>
                      <span><strong>Cost:</strong> ₹ {Number(inspectedTyre.purchasePrice || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      style={{ padding: '6px 10px', fontSize: '12px', justifyContent: 'center' }}
                      onClick={() => {
                        setChangingTyre(inspectedTyre);
                        setChangeForm({
                          actionType: 'In Stock',
                          vendorId: vendors[0]?.id || '',
                          vendorName: vendors[0]?.name || '',
                          repairCost: '',
                          soldPrice: '',
                          soldBuyer: '',
                          resolingPrice: '',
                          resolingVendor: vendors[0]?.name || '',
                          shiftTargetTT: '',
                          shiftTargetAxle: 'Stepney / Spare',
                          shiftReason: 'Axle Rotation',
                          scrapPrice: '',
                          scrapBuyer: 'Scrap Depot',
                          notes: ''
                        });
                      }}
                    >
                      <ArrowRightLeft size={13} />
                      <span>Move Old Tyre (Stock / Repair / Vendor / Scrap)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Tabs matching the 6 required reports in the document */}
      <div className={styles.tabsBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'inventory' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Layers size={14} />
          <span>Active Tyre Inventory</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'vendorQueue' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('vendorQueue')}
        >
          <Package size={14} />
          <span>Stock &amp; Vendor Tracker ({inStockTyres.length + vendorHoldTyres.length})</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'positions' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('positions')}
        >
          <Truck size={14} />
          <span>1. TT-Wise Tyre Positions</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'purchases' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('purchases')}
        >
          <DollarSign size={14} />
          <span>2. Purchase Report</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'resoling' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('resoling')}
        >
          <RotateCcw size={14} />
          <span>3. Resoling History</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'scrap' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('scrap')}
        >
          <Trash2 size={14} />
          <span>4. Tyre Scrap Report</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'warranty' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('warranty')}
        >
          <CheckCircle2 size={14} />
          <span>5. Warranty Status</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'life' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('life')}
        >
          <Calendar size={14} />
          <span>6. Tyre Life Report</span>
        </button>
      </div>

      {isLoading ? (
        <PageLoader message="Loading tyre inventory & life reports..." />
      ) : (
        <>
      {/* TAB: ACTIVE INVENTORY & ALL TYRES */}
      {activeTab === 'inventory' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div className={styles.searchBox}>
              <Search size={14} />
              <input
                type="text"
                placeholder="Search Serial No, Vehicle TT, Brand, or Axle..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <DateRangeFilter
              fromDate={tyreFromDate}
              toDate={tyreToDate}
              onFromChange={setTyreFromDate}
              onToChange={setTyreToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Serial No.</th>
                  <th>Brand & Model</th>
                  <th>Size</th>
                  <th>Type</th>
                  <th>Mounted TT</th>
                  <th>Axle Position</th>
                  <th>Purchase Date</th>
                  <th>Cost (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Removal / Change</th>
                </tr>
              </thead>
              <tbody>
                {filteredTyres.map(t => (
                  <tr key={t.id}>
                    <td>
                      <strong style={{ fontFamily: 'monospace', fontSize: '13px', color: '#0f172a' }}>
                        {t.srNo}
                      </strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: '700' }}>{t.tyreBrand}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.tyreModel}</div>
                    </td>
                    <td>{t.tyreSize}</td>
                    <td>
                      <span style={{
                        fontSize: '11px',
                        padding: '2px 7px',
                        borderRadius: '4px',
                        fontWeight: '700',
                        background: t.tyreType === 'New' ? '#dcfce7' : '#fef3c7',
                        color: t.tyreType === 'New' ? '#15803d' : '#b45309'
                      }}>
                        {t.tyreType}
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: '#0284c7' }}>{t.ttNumber}</strong>
                    </td>
                    <td>{t.axlePosition}</td>
                    <td>{t.purchaseDate}</td>
                    <td>₹ {Number(t.purchasePrice || 0).toLocaleString('en-IN')}</td>
                    <td>
                      <span style={{
                        fontSize: '11px',
                        padding: '2px 7px',
                        borderRadius: '4px',
                        fontWeight: '700',
                        background: t.status === 'Active' ? '#dcfce7' : '#fee2e2',
                        color: t.status === 'Active' ? '#15803d' : '#dc2626'
                      }}>
                        {t.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {t.status === 'Active' && (
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          style={{ padding: '4px 10px', fontSize: '11.5px' }}
                          onClick={() => {
                            setChangingTyre(t);
                            setChangeForm({
                              actionType: 'In Stock',
                              vendorId: vendors[0]?.id || '',
                              vendorName: vendors[0]?.name || '',
                              repairCost: '',
                              soldPrice: '',
                              soldBuyer: '',
                              resolingPrice: '',
                              resolingVendor: vendors[0]?.name || '',
                              shiftTargetTT: '',
                              shiftTargetAxle: 'Stepney / Spare',
                              shiftReason: 'Axle Rotation',
                              scrapPrice: '',
                              scrapBuyer: 'Scrap Depot',
                              notes: ''
                            });
                          }}
                        >
                          <ArrowRightLeft size={12} />
                          <span>Change / Remove</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: WAREHOUSE STOCK & VENDOR REPAIR / RETREAD TRACKER */}
      {activeTab === 'vendorQueue' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>
                Old Tyre Warehouse Stock &amp; Vendor Repair / Retread Tracker
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Track usable tyres kept In Stock and tyres currently sent to Vendors for Repair, Retreading, or Warranty Claim
              </span>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Serial No.</th>
                  <th>Brand &amp; Model</th>
                  <th>Current Status</th>
                  <th>Vendor / Warehouse Location</th>
                  <th>Removed From (Prev TT)</th>
                  <th>Sent Date &amp; Est. Cost</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {[...vendorHoldTyres, ...inStockTyres].length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No old tyres are currently In Stock or at a Vendor. When you replace or remove a tyre, choose its destination to track it here.
                    </td>
                  </tr>
                ) : (
                  [...vendorHoldTyres, ...inStockTyres].map((t) => {
                    const isAtVendor = t.status !== 'In Stock';
                    const lastHistory = (t.removalHistory || []).slice(-1)[0] || null;
                    return (
                      <tr key={t.id}>
                        <td>
                          <strong style={{ fontFamily: 'monospace', fontSize: '13px' }}>{t.srNo}</strong>
                        </td>
                        <td>
                          <div style={{ fontWeight: '700' }}>{t.tyreBrand} {t.tyreModel}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.tyreSize} &bull; {t.tyreType}</div>
                        </td>
                        <td>
                          <span style={{
                            fontSize: '11px',
                            padding: '3px 8px',
                            borderRadius: '999px',
                            fontWeight: '800',
                            background: isAtVendor ? '#fef3c7' : '#ecfdf5',
                            color: isAtVendor ? '#b45309' : '#047857'
                          }}>
                            {t.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: '700' }}>{t.currentVendorName || t.currentLocation || 'Company Stock'}</div>
                          {lastHistory?.notes && (
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{lastHistory.notes}</div>
                          )}
                        </td>
                        <td>
                          <strong>{lastHistory?.previousTT || '-'}</strong>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{lastHistory?.previousAxle || ''}</div>
                        </td>
                        <td>
                          <div>{t.sentToVendorDate || t.returnedFromVendorDate || lastHistory?.date || '-'}</div>
                          {Number(t.pendingVendorCost || t.lastVendorCost || 0) > 0 && (
                            <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#0284c7' }}>
                              ₹ {Number(t.pendingVendorCost || t.lastVendorCost || 0).toLocaleString('en-IN')}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {isAtVendor ? (
                              <button
                                type="button"
                                className={styles.primaryBtn}
                                style={{ padding: '5px 10px', fontSize: '11.5px' }}
                                onClick={() => {
                                  setReceiveModalTyre(t);
                                  setReceiveForm({
                                    returnDate: new Date().toISOString().slice(0, 10),
                                    finalCost: String(t.pendingVendorCost || ''),
                                    notes: ''
                                  });
                                }}
                              >
                                Receive &rarr; In Stock
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={styles.primaryBtn}
                                style={{ padding: '5px 10px', fontSize: '11.5px' }}
                                onClick={() => {
                                  setMountSource('in_stock');
                                  setSelectedStockTyreId(t.id);
                                  setIsRegisterModalOpen(true);
                                }}
                              >
                                Mount on TT
                              </button>
                            )}
                            <button
                              type="button"
                              className={styles.secondaryBtn}
                              style={{ padding: '5px 9px', fontSize: '11.5px' }}
                              onClick={() => {
                                setChangingTyre(t);
                                setChangeForm({
                                  actionType: 'Scrap',
                                  vendorId: vendors[0]?.id || '',
                                  vendorName: vendors[0]?.name || '',
                                  repairCost: '',
                                  soldPrice: '',
                                  soldBuyer: '',
                                  resolingPrice: '',
                                  resolingVendor: vendors[0]?.name || '',
                                  shiftTargetTT: '',
                                  shiftTargetAxle: 'Stepney / Spare',
                                  shiftReason: 'Reassignment',
                                  scrapPrice: '',
                                  scrapBuyer: 'Scrap Depot',
                                  notes: ''
                                });
                              }}
                            >
                              Scrap / Sell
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

      {/* TAB: 1. TT-WISE TYRE POSITIONS */}
      {activeTab === 'positions' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>1. TT-Wise Mounted Tyre Position Layout</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Shows exactly which serial numbered tyre is currently mounted on which axle of each vehicle.
              </p>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Vehicle TT No.</th>
                  <th>Mounted Axle Position</th>
                  <th>Tyre Serial No.</th>
                  <th>Brand & Size</th>
                  <th>Type</th>
                  <th>Life on Road</th>
                </tr>
              </thead>
              <tbody>
                {tyres.filter(t => t.status === 'Active').map(t => (
                  <tr key={t.id}>
                    <td><strong style={{ color: '#0284c7' }}>{t.ttNumber}</strong></td>
                    <td><strong>{t.axlePosition}</strong></td>
                    <td style={{ fontFamily: 'monospace' }}>{t.srNo}</td>
                    <td>{t.tyreBrand} ({t.tyreSize})</td>
                    <td>{t.tyreType}</td>
                    <td style={{ color: '#059669', fontWeight: '700' }}>{calculateTyreLife(t.purchaseDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: 2. TYRE PURCHASE REPORT */}
      {activeTab === 'purchases' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>2. Tyre Purchase & Procurement Ledger</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Historical log of when each tyre was purchased and at what price from Vendor Master.
              </p>
            </div>
            <DateRangeFilter
              fromDate={tyreFromDate}
              toDate={tyreToDate}
              onFromChange={setTyreFromDate}
              onToChange={setTyreToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Purchase Date</th>
                  <th>Serial No.</th>
                  <th>Brand & Model</th>
                  <th>Size</th>
                  <th>Procured Price (₹)</th>
                  <th>Supplier (Vendor Master)</th>
                  <th>Initial Allocation</th>
                </tr>
              </thead>
              <tbody>
                {tyres.filter(t => isDateInRange(t.purchaseDate, tyreFromDate, tyreToDate)).map(t => (
                  <tr key={t.id}>
                    <td>{t.purchaseDate}</td>
                    <td style={{ fontFamily: 'monospace', fontWeight: '700' }}>{t.srNo}</td>
                    <td>{t.tyreBrand} {t.tyreModel}</td>
                    <td>{t.tyreSize}</td>
                    <td style={{ fontWeight: '800', color: '#059669' }}>₹ {Number(t.purchasePrice || 0).toLocaleString('en-IN')}</td>
                    <td>{t.supplierName}</td>
                    <td>{t.ttNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: 3. RESOLING HISTORY */}
      {activeTab === 'resoling' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>3. Cold Retreading & Resoling History</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Tracks which tyre was resoled, retread date, cost, and retreading workshop.
              </p>
            </div>
            <DateRangeFilter
              fromDate={tyreFromDate}
              toDate={tyreToDate}
              onFromChange={setTyreFromDate}
              onToChange={setTyreToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Tyre Serial No.</th>
                  <th>Brand & Size</th>
                  <th>Vehicle</th>
                  <th>Resoling Date</th>
                  <th>Resoling Cost (₹)</th>
                  <th>Retreading Workshop</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {tyres
                  .filter(t => Array.isArray(t.resolingHistory) && t.resolingHistory.length > 0)
                  .flatMap(t => t.resolingHistory.filter(rh => isDateInRange(rh.date, tyreFromDate, tyreToDate)).map((rh, idx) => (
                    <tr key={`${t.id}_${idx}`}>
                      <td style={{ fontFamily: 'monospace', fontWeight: '700' }}>{t.srNo}</td>
                      <td>{t.tyreBrand} ({t.tyreSize})</td>
                      <td><strong style={{ color: '#0284c7' }}>{t.ttNumber}</strong></td>
                      <td>{rh.date}</td>
                      <td style={{ fontWeight: '800', color: '#b45309' }}>₹ {Number(rh.resolingPrice || 0).toLocaleString('en-IN')}</td>
                      <td>{rh.vendor}</td>
                      <td>{rh.reason || rh.notes}</td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: 4. TYRE SCRAP REPORT */}
      {activeTab === 'scrap' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>4. Tyre Disposal & Scrap Realization Report</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Salvaged tyre sales, realization amount, and scrap buyers.
              </p>
            </div>
            <DateRangeFilter
              fromDate={tyreFromDate}
              toDate={tyreToDate}
              onFromChange={setTyreFromDate}
              onToChange={setTyreToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Tyre Serial No.</th>
                  <th>Brand</th>
                  <th>Scrap / Sale Date</th>
                  <th>Realized Price (₹)</th>
                  <th>Scrap Buyer</th>
                  <th>Disposal Reason</th>
                </tr>
              </thead>
              <tbody>
                {tyres
                  .filter(t => t.status === 'Scrapped' || t.status === 'Sold')
                  .filter(t => {
                    const lastRemoval = t.removalHistory && t.removalHistory.length > 0 ? t.removalHistory[t.removalHistory.length - 1] : {};
                    return isDateInRange(lastRemoval.date || t.purchaseDate, tyreFromDate, tyreToDate);
                  })
                  .map(t => {
                    const lastRemoval = t.removalHistory && t.removalHistory.length > 0 ? t.removalHistory[t.removalHistory.length - 1] : {};
                    return (
                      <tr key={t.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: '700' }}>{t.srNo}</td>
                        <td>{t.tyreBrand} ({t.tyreSize})</td>
                        <td>{lastRemoval.date || t.purchaseDate}</td>
                        <td style={{ fontWeight: '800', color: '#16a34a' }}>
                          ₹ {Number(lastRemoval.scrapPrice || lastRemoval.soldPrice || 1500).toLocaleString('en-IN')}
                        </td>
                        <td>{lastRemoval.buyer || 'Scrap Yard'}</td>
                        <td>{lastRemoval.reason || 'End of tyre life'}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: 5. WARRANTY STATUS */}
      {activeTab === 'warranty' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>5. Manufacturer Warranty Status</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Remaining warranty period and claim eligibility for active radial tyres.
              </p>
            </div>
            <DateRangeFilter
              fromDate={tyreFromDate}
              toDate={tyreToDate}
              onFromChange={setTyreFromDate}
              onToChange={setTyreToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Tyre Serial No.</th>
                  <th>Brand & Model</th>
                  <th>Mounted TT</th>
                  <th>Purchase Date</th>
                  <th>Warranty Term</th>
                  <th>Expiry Date</th>
                  <th>Warranty Status</th>
                </tr>
              </thead>
              <tbody>
                {tyres.filter(t => isDateInRange(t.purchaseDate, tyreFromDate, tyreToDate)).map(t => {
                  const isUnderWarranty = new Date(t.warrantyExpire) > new Date();
                  return (
                    <tr key={t.id}>
                      <td style={{ fontFamily: 'monospace', fontWeight: '700' }}>{t.srNo}</td>
                      <td>{t.tyreBrand} {t.tyreModel}</td>
                      <td><strong style={{ color: '#0284c7' }}>{t.ttNumber}</strong></td>
                      <td>{t.purchaseDate}</td>
                      <td>{t.warrantyMonths} Months</td>
                      <td>{t.warrantyExpire}</td>
                      <td>
                        {isUnderWarranty ? (
                          <span style={{ fontSize: '11px', background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                            ✔ Valid Under Warranty
                          </span>
                        ) : (
                          <span style={{ fontSize: '11px', background: '#fee2e2', color: '#dc2626', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                            Expired
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: 6. TYRE LIFE REPORT */}
      {activeTab === 'life' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>6. Tyre Life & Wear Performance Report</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Operational life calculated dynamically from date of purchase to present.
              </p>
            </div>
            <DateRangeFilter
              fromDate={tyreFromDate}
              toDate={tyreToDate}
              onFromChange={setTyreFromDate}
              onToChange={setTyreToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Serial No.</th>
                  <th>Brand</th>
                  <th>Mounted TT</th>
                  <th>Axle</th>
                  <th>Purchase Date</th>
                  <th>Calculated Tyre Life</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tyres.filter(t => isDateInRange(t.purchaseDate, tyreFromDate, tyreToDate)).map(t => (
                  <tr key={t.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: '700' }}>{t.srNo}</td>
                    <td>{t.tyreBrand}</td>
                    <td><strong style={{ color: '#0284c7' }}>{t.ttNumber}</strong></td>
                    <td>{t.axlePosition}</td>
                    <td>{t.purchaseDate}</td>
                    <td>
                      <strong style={{ color: '#059669', fontSize: '13.5px' }}>
                        {calculateTyreLife(t.purchaseDate)}
                      </strong>
                    </td>
                    <td>{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </>
      )}

      {/* MODAL 1: REGISTER NEW TYRE */}
      {isRegisterModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>
                {selectedSlots.length > 0
                  ? `+ Bulk Mount ${selectedSlots.length} Selected ${selectedSlots.length === 1 ? 'Tyre' : 'Tyres'}`
                  : '+ Mount / Register New Tyre'}
              </h2>
              <button type="button" className={styles.closeBtn} onClick={() => setIsRegisterModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit}>
              <div className={styles.modalBody}>
                {/* Tyre Source Switcher: Tyre Master New Stock vs Returned/Warehouse Stock */}
                {inStockTyres.length > 0 && selectedSlots.length <= 1 && (
                  <div style={{ display: 'flex', gap: '8px', background: '#f1f5f9', padding: '5px', borderRadius: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setMountSource('catalog')}
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '7px',
                        border: 'none',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        background: mountSource === 'catalog' ? '#0284c7' : 'transparent',
                        color: mountSource === 'catalog' ? '#ffffff' : '#475569'
                      }}
                    >
                      From Tyre Master Stock ({catalog.reduce((s, c) => s + Number(c.stockQty || 0), 0)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMountSource('in_stock');
                        if (!selectedStockTyreId && inStockTyres[0]) {
                          setSelectedStockTyreId(inStockTyres[0].id);
                        }
                      }}
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '7px',
                        border: 'none',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        background: mountSource === 'in_stock' ? '#059669' : 'transparent',
                        color: mountSource === 'in_stock' ? '#ffffff' : '#475569'
                      }}
                    >
                      From Warehouse / Old Stock ({inStockTyres.length})
                    </button>
                  </div>
                )}

                {mountSource === 'catalog' ? (
                  <>
                    {/* Select Tyre from Tyre Master Dropdown + Eye Icon to Inspect Full Specs */}
                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <label>Select Tyre from Tyre Master Stock *</label>
                        {onNavigateToTyreMaster && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsRegisterModalOpen(false);
                              onNavigateToTyreMaster();
                            }}
                            style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer', padding: 0 }}
                          >
                            + Add / Manage Tyre Master Stock
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <select
                          className={styles.formInput}
                          style={{ flex: 1 }}
                          value={formData.catalogId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            const nextCat = catalog.find((c) => c.id === nextId);
                            const nextAvail = Array.isArray(nextCat?.serialItems)
                              ? nextCat.serialItems.filter((it) => it.status !== 'Mounted')
                              : [];
                            setFormData((prev) => ({
                              ...prev,
                              catalogId: nextId,
                              srNo: nextAvail[0]?.srNo || ''
                            }));
                            if (selectedSlots.length > 0) {
                              const nextBulk = {};
                              selectedSlots.forEach((slot, idx) => {
                                nextBulk[slot] = nextAvail[idx]?.srNo || '';
                              });
                              setBulkSerials(nextBulk);
                            }
                          }}
                          required
                        >
                          <option value="">-- Select Tyre (Brand, Size, Price &amp; Stock) --</option>
                          {catalog.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.tyreBrand} {item.tyreModel} ({item.tyreSize}) — ₹{Number(item.purchasePrice || 0).toLocaleString('en-IN')} | Stock: {item.stockQty} Left
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          style={{ padding: '8px 11px', flexShrink: 0 }}
                          disabled={!selectedCatalogItem}
                          onClick={() => selectedCatalogItem && setInspectCatalogModalItem(selectedCatalogItem)}
                          title="View Full Tyre Details (Brand, Vendor, Warranty, Specs)"
                        >
                          <Eye size={16} />
                        </button>
                      </div>

                      {catalog.length === 0 && (
                        <div style={{ fontSize: '12px', color: '#dc2626', background: '#fef2f2', padding: '8px 10px', borderRadius: '6px', border: '1px solid #fecaca' }}>
                          No tyres found in Tyre Master. Please add stock in <strong>Tyre Master</strong> first.
                        </div>
                      )}
                    </div>

                    {selectedCatalogItem && (
                      <div style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: Number(selectedCatalogItem.stockQty || 0) > 0 ? '#ecfdf5' : '#fef2f2',
                        border: `1px solid ${Number(selectedCatalogItem.stockQty || 0) > 0 ? '#a7f3d0' : '#fecaca'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        fontSize: '12px'
                      }}>
                        <div>
                          <strong>{selectedCatalogItem.tyreBrand} {selectedCatalogItem.tyreModel}</strong> ({selectedCatalogItem.tyreSize} &bull; {selectedCatalogItem.tyreType})
                          <div style={{ color: '#475569', fontSize: '11px', marginTop: '2px' }}>
                            Unit Price: <strong>₹ {Number(selectedCatalogItem.purchasePrice || 0).toLocaleString('en-IN')}</strong> &bull; Warranty Expiry: <strong>{calculatedWarrantyExpire}</strong>
                          </div>
                        </div>
                        <span style={{
                          fontWeight: '800',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: '#ffffff',
                          color: Number(selectedCatalogItem.stockQty || 0) > 0 ? '#047857' : '#b91c1c'
                        }}>
                          {selectedCatalogItem.stockQty} Left in Stock
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className={styles.formGroup}>
                    <label>Select Returned / Warehouse Old Stock Tyre *</label>
                    <select
                      className={styles.formInput}
                      value={selectedStockTyreId}
                      onChange={(e) => setSelectedStockTyreId(e.target.value)}
                      required
                    >
                      <option value="">-- Choose Tyre in Warehouse Stock --</option>
                      {inStockTyres.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.srNo} — {st.tyreBrand} {st.tyreModel} ({st.tyreSize} • {st.tyreType})
                        </option>
                      ))}
                    </select>
                    {selectedStockTyreItem && (
                      <div style={{ fontSize: '11.5px', color: '#047857', background: '#ecfdf5', padding: '7px 10px', borderRadius: '6px', border: '1px solid #a7f3d0', marginTop: '4px' }}>
                        Re-mounting stock tyre <strong>{selectedStockTyreItem.srNo}</strong>
                        {selectedStockTyreItem.lastVendorName ? ` (Returned from ${selectedStockTyreItem.lastVendorName})` : ''}
                      </div>
                    )}
                  </div>
                )}

                {/* Vehicle, Mounting Date & Position */}
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Mount on Vehicle (TT No.) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.ttNumber}
                      onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value })}
                      required
                    >
                      <option value="">Select TT...</option>
                      {activeTTs.map(t => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                          {t.ttNumber || t.id}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Mounting Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={formData.purchaseDate}
                      onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                      required
                    />
                  </div>
                </div>

                {/* Serial Number(s) Auto-Selected from Tyre Master Stock + Axle Position */}
                {mountSource === 'catalog' && (() => {
                  const availableSerials = Array.isArray(selectedCatalogItem?.serialItems)
                    ? selectedCatalogItem.serialItems.filter((it) => it.status !== 'Mounted')
                    : [];

                  return selectedSlots.length === 0 ? (
                    <div className={availableSerials.length > 0 ? styles.formGrid2 : styles.formGroup}>
                      {availableSerials.length > 0 && (
                        <div className={styles.formGroup}>
                          <label>Stocked Tyre Serial No. (Auto-Picked) *</label>
                          <select
                            className={styles.formInput}
                            value={formData.srNo || availableSerials[0]?.srNo || ''}
                            onChange={(e) => setFormData({ ...formData, srNo: e.target.value })}
                            required
                          >
                            {availableSerials.map((it) => (
                              <option key={it.srNo} value={it.srNo}>
                                {it.srNo} — ₹{Number(it.price || 0).toLocaleString('en-IN')}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className={styles.formGroup}>
                        <label>Axle Position *</label>
                        <select
                          className={styles.formInput}
                          value={formData.axlePosition}
                          onChange={(e) => setFormData({ ...formData, axlePosition: e.target.value })}
                        >
                          {activePositionOptions.map(pos => (
                            <option key={pos} value={pos}>{pos}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.formGroup} style={{ background: '#f0f9ff', padding: '12px', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                      <label style={{ color: '#0369a1', fontWeight: '800', marginBottom: '8px', display: 'block' }}>
                        {availableSerials.length > 0
                          ? `Select Stocked Serial for Each Axle Position (${selectedSlots.length}) *`
                          : `Selected Axle Positions (${selectedSlots.length}) — Auto-assigned from Stock`}
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                        {selectedSlots.map((slot, idx) => (
                          <div key={slot} style={{ background: '#ffffff', padding: '8px', borderRadius: '6px', border: '1px solid #e0f2fe' }}>
                            <div style={{ fontSize: '11px', fontWeight: '800', color: '#0284c7', marginBottom: '4px' }}>{slot}</div>
                            {availableSerials.length > 0 ? (
                              <select
                                className={styles.formInput}
                                style={{ height: '32px', fontSize: '12px' }}
                                value={bulkSerials[slot] || availableSerials[idx]?.srNo || ''}
                                onChange={(e) => setBulkSerials(prev => ({ ...prev, [slot]: e.target.value }))}
                                required
                              >
                                {availableSerials.map((it) => (
                                  <option key={it.srNo} value={it.srNo}>
                                    {it.srNo} — ₹{Number(it.price || 0).toLocaleString('en-IN')}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div style={{ fontSize: '11.5px', color: '#047857', fontWeight: '700' }}>
                                Auto-issued from {selectedCatalogItem?.tyreBrand || 'Tyre Master'} Stock
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {mountSource === 'in_stock' && selectedSlots.length === 0 && (
                  <div className={styles.formGroup}>
                    <label>Target Axle Position *</label>
                    <select
                      className={styles.formInput}
                      value={formData.axlePosition}
                      onChange={(e) => setFormData({ ...formData, axlePosition: e.target.value })}
                    >
                      {activePositionOptions.map(pos => (
                        <option key={pos} value={pos}>{pos}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* OLD TYRE DISPOSITION PANEL: Auto-appears when replacing an occupied tyre slot */}
                {occupiedSlotMappings.length > 0 && (
                  <div style={{
                    background: '#fffbeb',
                    border: '1.5px solid #fcd34d',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#92400e', textTransform: 'uppercase' }}>
                      Old Tyre Status &amp; Destination ({occupiedSlotMappings.length} Existing Tyre{occupiedSlotMappings.length > 1 ? 's' : ''} Being Replaced) *
                    </div>

                    {occupiedSlotMappings.map(({ slot, oldTyre }) => {
                      const disp = getEffectiveDisposition(slot);
                      const needsVendor = ['Sent for Repair', 'Resoled', 'Warranty Claim'].includes(disp.actionType);
                      return (
                        <div key={`old_${slot}`} style={{ background: '#ffffff', border: '1px solid #fde68a', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a' }}>
                            Slot: <span style={{ color: '#0284c7' }}>{slot}</span> &bull; Old Tyre: <strong style={{ fontFamily: 'monospace' }}>{oldTyre.srNo}</strong> ({oldTyre.tyreBrand} {oldTyre.tyreSize})
                          </div>

                          <div className={styles.formGroup}>
                            <label>Where is this Old Tyre going? *</label>
                            <select
                              className={styles.formInput}
                              value={disp.actionType}
                              onChange={(e) => updateOldDisposition(slot, { actionType: e.target.value })}
                            >
                              <option value="In Stock">Keep In Stock (Warehouse / Usable Spare Pool)</option>
                              <option value="Sent for Repair">Sent for Repair / Puncture (At Vendor)</option>
                              <option value="Resoled">Sent for Retreading / Resoling (At Vendor)</option>
                              <option value="Warranty Claim">Warranty / OEM Claim (At Vendor)</option>
                              <option value="Shift">Shift to Stepney / Other Vehicle</option>
                              <option value="Sold">Sold (Second-Hand Sale)</option>
                              <option value="Scrap">Scrap / Discarded</option>
                            </select>
                          </div>

                          {needsVendor && (
                            <div className={styles.formGrid2}>
                              <div className={styles.formGroup}>
                                <label>Select Vendor (Repair / Retread / OEM) *</label>
                                <select
                                  className={styles.formInput}
                                  value={disp.vendorId || 'CUSTOM'}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const matched = vendors.find((v) => v.id === val);
                                    updateOldDisposition(slot, {
                                      vendorId: val,
                                      vendorName: matched ? matched.name : ''
                                    });
                                  }}
                                  required
                                >
                                  <option value="">-- Select Vendor --</option>
                                  {vendors.map((v) => (
                                    <option key={v.id} value={v.id}>
                                      {v.name} ({v.category})
                                    </option>
                                  ))}
                                  <option value="CUSTOM">-- Other / Enter Vendor Name --</option>
                                </select>
                                {disp.vendorId === 'CUSTOM' && (
                                  <input
                                    type="text"
                                    className={styles.formInput}
                                    style={{ marginTop: '5px' }}
                                    placeholder="Enter Vendor / Workshop Name *"
                                    value={disp.customVendorName || ''}
                                    onChange={(e) => updateOldDisposition(slot, { customVendorName: e.target.value })}
                                    required
                                  />
                                )}
                              </div>

                              <div className={styles.formGroup}>
                                <label>Expected / Vendor Cost (₹)</label>
                                <input
                                  type="number"
                                  min="0"
                                  className={styles.formInput}
                                  placeholder="e.g. 1200 or 4500"
                                  value={disp.cost || ''}
                                  onChange={(e) => updateOldDisposition(slot, { cost: sanitizeNumericInput(e.target.value) })}
                                />
                              </div>
                            </div>
                          )}

                          {disp.actionType === 'Shift' && (
                            <div className={styles.formGrid2}>
                              <div className={styles.formGroup}>
                                <label>Target Vehicle (TT No.) *</label>
                                <select
                                  className={styles.formInput}
                                  value={disp.shiftTargetTT}
                                  onChange={(e) => updateOldDisposition(slot, { shiftTargetTT: e.target.value })}
                                  required
                                >
                                  <option value="">Select TT...</option>
                                  {activeTTs.map((t) => (
                                    <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                                      {t.ttNumber || t.id}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className={styles.formGroup}>
                                <label>Target Position</label>
                                <select
                                  className={styles.formInput}
                                  value={disp.shiftTargetAxle || 'Stepney / Spare'}
                                  onChange={(e) => updateOldDisposition(slot, { shiftTargetAxle: e.target.value })}
                                >
                                  <option value="Stepney / Spare">Stepney / Spare</option>
                                  {activePositionOptions
                                    .filter(pos => pos !== 'Stepney / Spare')
                                    .map(pos => (
                                      <option key={pos} value={pos}>{pos}</option>
                                    ))}
                                </select>
                              </div>
                            </div>
                          )}

                          {(disp.actionType === 'Sold' || disp.actionType === 'Scrap') && (
                            <div className={styles.formGrid2}>
                              <div className={styles.formGroup}>
                                <label>{disp.actionType === 'Sold' ? 'Buyer Name' : 'Scrap Yard / Buyer'}</label>
                                <input
                                  type="text"
                                  className={styles.formInput}
                                  placeholder={disp.actionType === 'Sold' ? 'Buyer name' : 'Scrap dealer name'}
                                  value={disp.buyerOrYard || ''}
                                  onChange={(e) => updateOldDisposition(slot, { buyerOrYard: e.target.value })}
                                />
                              </div>
                              <div className={styles.formGroup}>
                                <label>{disp.actionType === 'Sold' ? 'Sale Value (₹)' : 'Scrap Value (₹)'}</label>
                                <input
                                  type="number"
                                  min="0"
                                  className={styles.formInput}
                                  placeholder="e.g. 1500"
                                  value={disp.cost || ''}
                                  onChange={(e) => updateOldDisposition(slot, { cost: sanitizeNumericInput(e.target.value) })}
                                />
                              </div>
                            </div>
                          )}

                          <input
                            type="text"
                            className={styles.formInput}
                            style={{ fontSize: '12px', padding: '6px 10px' }}
                            placeholder="Reason / Remarks for old tyre (e.g. Sidewall cut, tread worn, routine change)"
                            value={disp.notes || ''}
                            onChange={(e) => updateOldDisposition(slot, { notes: e.target.value })}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsRegisterModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={isSubmitting || (mountSource === 'catalog' ? !formData.catalogId : !selectedStockTyreId)}
                >
                  {isSubmitting
                    ? <><ButtonSpinner /><span>Saving...</span></>
                    : occupiedSlotMappings.length > 0
                      ? 'Replace Old Tyre & Mount New'
                      : mountSource === 'in_stock'
                        ? 'Mount Warehouse Tyre'
                        : 'Mount Tyre & Deduct Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: REMOVAL & SCRAP (SOLD / RESOLED / SHIFT / SCRAP) */}
      {changingTyre && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>Tyre Removal & Scrap — {changingTyre.srNo}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setChangingTyre(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleChangeSubmit}>
              <div className={styles.modalBody}>
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div>Current Vehicle: <strong style={{ color: '#0284c7' }}>{changingTyre.ttNumber}</strong></div>
                  <div>Axle: <strong>{changingTyre.axlePosition}</strong> &bull; Brand: <strong>{changingTyre.tyreBrand}</strong></div>
                </div>

                <div className={styles.formGroup}>
                  <label>Old Tyre New Status / Destination *</label>
                  <select
                    className={styles.formInput}
                    value={changeForm.actionType}
                    onChange={(e) => setChangeForm({ ...changeForm, actionType: e.target.value })}
                  >
                    <option value="In Stock">Keep In Stock (Warehouse / Spare Pool)</option>
                    <option value="Sent for Repair">Sent for Repair / Puncture (At Vendor)</option>
                    <option value="Resoled">Sent for Retreading / Resoling (At Vendor)</option>
                    <option value="Warranty Claim">Warranty / OEM Claim (At Vendor)</option>
                    <option value="Shift">Shift (Rotate to another vehicle/axle)</option>
                    <option value="Sold">Sold (Sell worn carcass)</option>
                    <option value="Scrap">Scrap (Discard damaged tyre)</option>
                  </select>
                </div>

                {/* Conditional Fields based on action */}
                {['Sent for Repair', 'Resoled', 'Warranty Claim'].includes(changeForm.actionType) && (
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label>Select Vendor (Repair / Retread / OEM) *</label>
                      <select
                        className={styles.formInput}
                        value={changeForm.vendorId || 'CUSTOM'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const matched = vendors.find((v) => v.id === val);
                          setChangeForm((prev) => ({
                            ...prev,
                            vendorId: val,
                            vendorName: matched ? matched.name : '',
                            resolingVendor: matched ? matched.name : ''
                          }));
                        }}
                        required
                      >
                        <option value="">-- Select Vendor --</option>
                        {vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.category})
                          </option>
                        ))}
                        <option value="CUSTOM">-- Other / Type Vendor Name --</option>
                      </select>
                      {changeForm.vendorId === 'CUSTOM' && (
                        <input
                          type="text"
                          className={styles.formInput}
                          style={{ marginTop: '6px' }}
                          placeholder="Enter Vendor / Workshop Name *"
                          value={changeForm.vendorName}
                          onChange={(e) => setChangeForm((prev) => ({ ...prev, vendorName: e.target.value, resolingVendor: e.target.value }))}
                          required
                        />
                      )}
                    </div>

                    <div className={styles.formGroup}>
                      <label>{changeForm.actionType === 'Resoled' ? 'Price of Resoling (₹)' : 'Estimated Cost (₹)'}</label>
                      <input
                        type="number"
                        min="0"
                        className={styles.formInput}
                        placeholder="e.g. 4800"
                        value={changeForm.actionType === 'Resoled' ? changeForm.resolingPrice : changeForm.repairCost}
                        onChange={(e) => {
                          const raw = sanitizeNumericInput(e.target.value);
                          setChangeForm((prev) => ({ ...prev, resolingPrice: raw, repairCost: raw }));
                        }}
                      />
                    </div>
                  </div>
                )}

                {changeForm.actionType === 'Shift' && (
                  <>
                    <div className={styles.formGroup}>
                      <label>Target Vehicle (New TT No.) *</label>
                      <select
                        className={styles.formInput}
                        value={changeForm.shiftTargetTT}
                        onChange={(e) => setChangeForm({ ...changeForm, shiftTargetTT: e.target.value })}
                        required
                      >
                        <option value="">Select Target TT...</option>
                        {activeTTs
                          .map(t => (
                            <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                              {t.ttNumber || t.id}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Shift Reason *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Steer axle rotation, rear balance"
                        value={changeForm.shiftReason}
                        onChange={(e) => setChangeForm({ ...changeForm, shiftReason: e.target.value })}
                        required
                      />
                    </div>
                  </>
                )}

                {changeForm.actionType === 'Sold' && (
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label>Selling Price (₹) *</label>
                      <input
                        type="number"
                        min="1"
                        className={styles.formInput}
                        placeholder="e.g. 3500"
                        value={changeForm.soldPrice}
                        onChange={(e) => setChangeForm({ ...changeForm, soldPrice: sanitizeNumericInput(e.target.value) })}
                        required
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Buyer Name</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="Buyer name"
                        value={changeForm.soldBuyer}
                        onChange={(e) => setChangeForm({ ...changeForm, soldBuyer: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {changeForm.actionType === 'Scrap' && (
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label>Scrap Value Realized (₹) *</label>
                      <input
                        type="number"
                        min="0"
                        className={styles.formInput}
                        placeholder="e.g. 1500"
                        value={changeForm.scrapPrice}
                        onChange={(e) => setChangeForm({ ...changeForm, scrapPrice: sanitizeNumericInput(e.target.value) })}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Scrap Yard / Buyer *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        value={changeForm.scrapBuyer}
                        onChange={(e) => setChangeForm({ ...changeForm, scrapBuyer: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                )}

                <div className={styles.formGroup}>
                  <label>Remarks / Notes</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="Inspection remarks..."
                    value={changeForm.notes}
                    onChange={(e) => setChangeForm({ ...changeForm, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setChangingTyre(null)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Processing...</span></> : `Confirm ${changeForm.actionType}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EYE ICON — FULL TYRE MASTER SPECIFICATIONS */}
      {inspectCatalogModalItem && (
        <div className={styles.modalOverlay} style={{ zIndex: 1200 }} onClick={() => setInspectCatalogModalItem(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Tyre Master Details — {inspectCatalogModalItem.tyreBrand}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setInspectCatalogModalItem(null)}>
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>BRAND</span>
                  <strong>{inspectCatalogModalItem.tyreBrand}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>MODEL / PATTERN</span>
                  <strong>{inspectCatalogModalItem.tyreModel}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>TYRE SIZE</span>
                  <strong>{inspectCatalogModalItem.tyreSize}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>TYPE / CONDITION</span>
                  <strong>{inspectCatalogModalItem.tyreType || 'New'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>UNIT PRICE</span>
                  <strong style={{ color: '#059669' }}>₹ {Number(inspectCatalogModalItem.purchasePrice || 0).toLocaleString('en-IN')}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>AVAILABLE STOCK</span>
                  <strong style={{ color: Number(inspectCatalogModalItem.stockQty || 0) > 0 ? '#0284c7' : '#dc2626' }}>
                    {inspectCatalogModalItem.stockQty} Tyres Left ({inspectCatalogModalItem.mountedCount || 0} Mounted)
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>SUPPLIER / VENDOR</span>
                  <strong>{inspectCatalogModalItem.supplierName || '-'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>WARRANTY</span>
                  <strong>{inspectCatalogModalItem.warrantyMonths || 12} Months</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>PURCHASE DATE</span>
                  <strong>{inspectCatalogModalItem.purchaseDate || '-'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>INVOICE NO.</span>
                  <strong>{inspectCatalogModalItem.invoiceNo || '-'}</strong>
                </div>
              </div>
              {inspectCatalogModalItem.notes && (
                <div style={{ fontSize: '12px', color: '#475569', background: '#f0f9ff', padding: '10px 12px', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                  <strong>Specs / Notes:</strong> {inspectCatalogModalItem.notes}
                </div>
              )}
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.primaryBtn} onClick={() => setInspectCatalogModalItem(null)}>
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: RECEIVE TYRE BACK FROM VENDOR -> IN STOCK */}
      {receiveModalTyre && (
        <div className={styles.modalOverlay} onClick={() => setReceiveModalTyre(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Receive Tyre From Vendor — {receiveModalTyre.srNo}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setReceiveModalTyre(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleReceiveFromVendorSubmit}>
              <div className={styles.modalBody}>
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: '8px', fontSize: '12.5px' }}>
                  <div>Current Status: <strong>{receiveModalTyre.status}</strong></div>
                  <div>Vendor: <strong>{receiveModalTyre.currentVendorName || '-'}</strong></div>
                </div>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Return Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={receiveForm.returnDate}
                      onChange={(e) => setReceiveForm((prev) => ({ ...prev, returnDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Final Vendor Bill Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      className={styles.formInput}
                      placeholder="e.g. 4500"
                      value={receiveForm.finalCost}
                      onChange={(e) => setReceiveForm((prev) => ({ ...prev, finalCost: sanitizeNumericInput(e.target.value) }))}
                    />
                  </div>
                </div>
                <div className={styles.formGroup}>
                  <label>Inspection / Return Remarks</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Cold retread done cleanly, ready to mount"
                    value={receiveForm.notes}
                    onChange={(e) => setReceiveForm((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setReceiveModalTyre(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? 'Receiving...' : 'Receive Into Warehouse Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

