import React, { useState, useEffect } from 'react';
import styles from './MobilOilHubView.module.css';
import { mobilService } from '../../services/mobilService';
import { ttService } from '../../services/ttService';
import { employeeService } from '../../services/employeeService';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Fuel,
  Plus,
  Search,
  Download,
  AlertTriangle,
  DollarSign,
  Layers,
  FileSpreadsheet,
  X,
  Droplet,
  Edit2,
  MapPin
} from 'lucide-react';

export const MobilOilHubView = ({ onNavigateToDashboard }) => {
  const [drums, setDrums] = useState([]);
  const [selectedDrumId, setSelectedDrumId] = useState('ALL');

  const [metrics, setMetrics] = useState({
    isAllDrums: true,
    remainingValue: 0,
    remainingLtr: 0,
    capacityLtr: 210,
    totalSpentConsumed: 0,
    totalLitresConsumed: 0,
    fillPercentage: 0,
    isLowStock: false,
    lowStockDrums: [],
    lowStockThreshold: 20,
    currentDrumPpu: 285
  });

  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_mobil') || 'stock-out');
  const [stockInList, setStockInList] = useState([]);
  const [stockOutList, setStockOutList] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [tableDrumFilter, setTableDrumFilter] = useState('ALL');

  const [stockOutFromDate, setStockOutFromDate] = useState('');
  const [stockOutToDate, setStockOutToDate] = useState('');
  const [stockInFromDate, setStockInFromDate] = useState('');
  const [stockInToDate, setStockInToDate] = useState('');
  const [reportFromDate, setReportFromDate] = useState('');
  const [reportToDate, setReportToDate] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_mobil', activeTab);
  }, [activeTab]);

  // Modals state
  const [isStockInModalOpen, setIsStockInModalOpen] = useState(false);
  const [isStockOutModalOpen, setIsStockOutModalOpen] = useState(false);
  const [isAddDrumModalOpen, setIsAddDrumModalOpen] = useState(false);
  const [editingDrum, setEditingDrum] = useState(null);

  // Form: Add / Edit Drum
  const [drumForm, setDrumForm] = useState({
    drumName: '',
    brand: 'Servo Pride TC',
    oilGrade: '15W-40 CI-4 Heavy Duty',
    capacityLtr: 210,
    currentStockLtr: 210,
    currentPpu: 285.00,
    location: 'Main Bay 1',
    lowStockThreshold: 20
  });

  // Form: Stock-In
  const [stockInForm, setStockInForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    drumId: 'drum_001',
    isNewDrum: false,
    newDrumName: '',
    newBrand: 'Servo Pride TC',
    newOilGrade: '15W-40 CI-4 Heavy Duty',
    newCapacityLtr: 210,
    invoiceNo: '',
    supplierName: '',
    litresPurchased: 210,
    totalPricePaid: 59850,
    notes: '210L Sealed Heavy Duty Barrel'
  });

  // Form: Stock-Out
  const [stockOutForm, setStockOutForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    drumId: '',
    ttNumber: '',
    company: 'BPCL',
    litresDispensed: '',
    userRole: '',
    recipientName: '',
    purpose: 'Routine 20,000 KM Engine Oil Change',
    meterReading: ''
  });

  useEffect(() => {
    loadAllData(selectedDrumId);
  }, [selectedDrumId]);

  const loadAllData = async (targetDrumId = selectedDrumId) => {
    setIsLoading(true);
    try {
      const [m, drumList, inList, outList, tts, empList] = await Promise.all([
        mobilService.getKpiMetrics(targetDrumId),
        mobilService.listDrums(),
        mobilService.listStockIn(),
        mobilService.listStockOut(),
        ttService.listTTs().catch(() => []),
        employeeService.listEmployees().catch(() => [])
      ]);

      setMetrics(m);
      setDrums(drumList || []);
      setStockInList(inList || []);
      setStockOutList(outList || []);
      setActiveTTs(tts || []);
      setEmployees(empList || []);

      // Default drum for stock-out form if none selected or invalid
      if (drumList && drumList.length > 0) {
        setStockOutForm(prev => {
          const currentValid = drumList.find(d => d.id === prev.drumId && Number(d.currentStockLtr) > 0);
          if (currentValid) return prev;
          const firstWithStock = drumList.find(d => Number(d.currentStockLtr) > 0) || drumList[0];
          return {
            ...prev,
            drumId: firstWithStock.id
          };
        });

        // Default drum for stock-in form
        setStockInForm(prev => {
          if (prev.drumId && drumList.some(d => d.id === prev.drumId)) return prev;
          return {
            ...prev,
            drumId: drumList[0].id
          };
        });
      }

      if (empList && empList.length > 0 && !stockOutForm.userRole) {
        const first = empList[0];
        setStockOutForm(prev => ({
          ...prev,
          userRole: `${first.name}${first.designation ? ` (${first.designation})` : ''}`
        }));
      }

      if (tts && tts.length > 0 && !stockOutForm.ttNumber) {
        setStockOutForm(prev => ({
          ...prev,
          ttNumber: tts[0].ttNumber || tts[0].id,
          company: tts[0].companyName || tts[0].company || 'BPCL'
        }));
      }
    } catch (e) {
      console.error('Error loading mobil oil data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Quick Action: Open Dispense Modal for a specific drum
  const handleOpenDispenseForDrum = (drum) => {
    setStockOutForm(prev => ({
      ...prev,
      drumId: drum.id,
      litresDispensed: ''
    }));
    setIsStockOutModalOpen(true);
  };

  // Quick Action: Open Stock-In Modal for a specific drum
  const handleOpenStockInForDrum = (drum) => {
    setStockInForm(prev => ({
      ...prev,
      drumId: drum.id,
      isNewDrum: false,
      litresPurchased: 210,
      totalPricePaid: Math.round(210 * (drum.currentPpu || 285))
    }));
    setIsStockInModalOpen(true);
  };

  // Quick Action: Open Edit Drum Modal
  const handleOpenEditDrum = (drum) => {
    setEditingDrum(drum);
    setDrumForm({
      drumName: drum.drumName || '',
      brand: drum.brand || '',
      oilGrade: drum.oilGrade || '15W-40 CI-4 Heavy Duty',
      capacityLtr: drum.capacityLtr || 210,
      currentStockLtr: drum.currentStockLtr !== undefined ? drum.currentStockLtr : 210,
      currentPpu: drum.currentPpu || 285.00,
      location: drum.location || 'Workshop Bay 1',
      lowStockThreshold: drum.lowStockThreshold || 20
    });
    setIsAddDrumModalOpen(true);
  };

  // Submit: Create or Update Drum
  const handleSaveDrumSubmit = async (e) => {
    e.preventDefault();
    if (!drumForm.drumName.trim()) {
      alert('Please enter a valid Drum Name');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingDrum) {
        await mobilService.updateDrum(editingDrum.id, drumForm);
        alert(`✓ Drum "${drumForm.drumName}" updated successfully!`);
      } else {
        await mobilService.createDrum({
          ...drumForm,
          createStockInRecord: Number(drumForm.currentStockLtr) > 0
        });
        alert(`✓ New Drum "${drumForm.drumName}" registered and added to yard rack!`);
      }
      setIsAddDrumModalOpen(false);
      setEditingDrum(null);
      await loadAllData();
    } catch (err) {
      alert(`Drum save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit: Stock-In
  const handleStockInSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await mobilService.recordStockIn(stockInForm);
      alert('✓ Mobil Stock-In recorded successfully! Target drum inventory & active PPU updated.');
      setIsStockInModalOpen(false);
      await loadAllData();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit: Stock-Out (Dispense)
  const handleStockOutSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await mobilService.recordStockOut(stockOutForm);
      const prevStock = Number(activeDispenseDrum?.currentStockLtr || 0);
      const dispensed = Number(stockOutForm.litresDispensed || 0);
      const remainingAfter = Math.max(0, prevStock - dispensed);
      const threshold = Number(activeDispenseDrum?.lowStockThreshold || 20);
      if (remainingAfter <= threshold) {
        alert(`✓ Dispensed ${dispensed}L Mobil to ${stockOutForm.ttNumber}!\n\n⚠️ LOW STOCK REFILL ALERT: Only ${remainingAfter}L remaining in ${activeDispenseDrum?.drumName || 'Drum'} (<= ${threshold}L). Please Refill!`);
      } else {
        alert(`✓ Dispensed ${dispensed}L Mobil to ${stockOutForm.ttNumber} successfully!`);
      }
      setIsStockOutModalOpen(false);
      await loadAllData();
    } catch (err) {
      alert(`Dispensing failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Active drum resolution for Dispense modal
  const activeDispenseDrum = drums.find(d => d.id === stockOutForm.drumId) || drums[0] || null;
  const dispenseDrumPpu = activeDispenseDrum?.currentPpu || 285.00;
  const calculatedOutCost = Math.round((Number(stockOutForm.litresDispensed) || 0) * dispenseDrumPpu);

  // Active drum resolution for Stock-In modal
  const calculatedPpuIn = Number(stockInForm.litresPurchased) > 0
    ? (Number(stockInForm.totalPricePaid || 0) / Number(stockInForm.litresPurchased)).toFixed(2)
    : '0.00';

  // Export CSV
  const exportReportToCsv = () => {
    const headers = ['Date', 'Vehicle TT', 'Source Drum', 'Company', 'Litres Dispensed', 'PPU (Rs/L)', 'Total Cost (Rs)', 'Authorized By', 'Recipient', 'Purpose'];
    const rows = stockOutList.map(o => [
      o.date,
      o.ttNumber,
      `"${o.drumName || 'Main Depot Drum'}"`,
      o.company,
      o.litresDispensed,
      o.ppu,
      o.totalPrice,
      `"${o.userRole || ''}"`,
      `"${o.recipientName || ''}"`,
      `"${o.purpose || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `omlv_mobil_consumption_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // TT consumption summary
  const ttConsumptionSummary = {};
  stockOutList
    .filter(item => isDateInRange(item.date, reportFromDate, reportToDate))
    .forEach(item => {
      const tt = item.ttNumber || 'Unknown';
      if (!ttConsumptionSummary[tt]) {
        ttConsumptionSummary[tt] = { tt, litres: 0, cost: 0, entries: 0, lastDate: item.date, drumsUsed: new Set() };
      }
      ttConsumptionSummary[tt].litres += Number(item.litresDispensed || 0);
      ttConsumptionSummary[tt].cost += Number(item.totalPrice || 0);
      ttConsumptionSummary[tt].entries += 1;
      if (item.drumName) ttConsumptionSummary[tt].drumsUsed.add(item.drumName);
      if (new Date(item.date) > new Date(ttConsumptionSummary[tt].lastDate)) {
        ttConsumptionSummary[tt].lastDate = item.date;
      }
    });
  const summaryArray = Object.values(ttConsumptionSummary);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn"
          onClick={() => {
            setEditingDrum(null);
            setDrumForm({
              drumName: `210L Engine Oil Drum #${drums.length + 1}`,
              brand: 'Servo Pride TC',
              oilGrade: '15W-40 CI-4 Heavy Duty',
              capacityLtr: 210,
              currentStockLtr: 210,
              currentPpu: 285.00,
              location: `Workshop Bay ${drums.length + 1}`,
              lowStockThreshold: 20
            });
            setIsAddDrumModalOpen(true);
          }}
        >
          <Plus size={15} />
          <span>Add New Drum</span>
        </button>

        <button
          type="button"
          className="omlv-btn omlv-btn-accent"
          onClick={() => {
            setStockInForm(prev => ({
              ...prev,
              drumId: drums[0]?.id || 'drum_001',
              isNewDrum: false
            }));
            setIsStockInModalOpen(true);
          }}
        >
          <Plus size={15} />
          <span>Stock-In (Buy Barrel)</span>
        </button>

        <button
          type="button"
          className="omlv-btn omlv-btn-primary"
          onClick={() => {
            const withStock = drums.find(d => Number(d.currentStockLtr) > 0) || drums[0];
            setStockOutForm(prev => ({
              ...prev,
              drumId: withStock?.id || '',
              litresDispensed: ''
            }));
            setIsStockOutModalOpen(true);
          }}
        >
          <Fuel size={15} />
          <span>Dispense Mobil to Vehicle</span>
        </button>
      </div>

      {/* Drum Selection / Filter Pills */}
      <div className={styles.drumPillsRow}>
        <button
          type="button"
          className={`${styles.drumPill} ${selectedDrumId === 'ALL' ? styles.drumPillActive : ''}`}
          onClick={() => setSelectedDrumId('ALL')}
        >
          <Layers size={14} />
          <span>All Drums (Fleet Consolidated)</span>
          <span className={styles.pillBadge}>{drums.length} Drums</span>
        </button>

        {drums.map(d => {
          const isSelected = selectedDrumId === d.id;
          const isLow = Number(d.currentStockLtr || 0) <= (d.lowStockThreshold || 20);
          return (
            <button
              key={d.id}
              type="button"
              className={`${styles.drumPill} ${isSelected ? styles.drumPillActive : ''}`}
              onClick={() => setSelectedDrumId(d.id)}
              style={isLow && !isSelected ? { borderColor: '#fca5a5', color: '#b91c1c', background: '#fef2f2' } : {}}
            >
              <Droplet size={13} style={{ color: isSelected ? '#ffffff' : isLow ? '#ef4444' : '#d97706' }} />
              <span>{d.drumName}</span>
              <span className={styles.pillBadge}>
                {d.currentStockLtr} / {d.capacityLtr}L
              </span>
            </button>
          );
        })}

        <button
          type="button"
          className={styles.drumPill}
          style={{ borderStyle: 'dashed', color: '#059669', borderColor: '#86efac' }}
          onClick={() => {
            setEditingDrum(null);
            setDrumForm({
              drumName: `210L Engine Oil Drum #${drums.length + 1}`,
              brand: 'Castrol CRB Turbomax',
              oilGrade: '15W-40 CI-4 Heavy Duty',
              capacityLtr: 210,
              currentStockLtr: 210,
              currentPpu: 285.00,
              location: 'Depot Yard',
              lowStockThreshold: 20
            });
            setIsAddDrumModalOpen(true);
          }}
        >
          <Plus size={13} />
          <span>New Barrel</span>
        </button>
      </div>

      {/* Low Stock Urgent Alert Banner */}
      {metrics.isLowStock && (
        <div className={styles.lowStockBanner}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={24} />
            <div>
              <strong style={{ fontSize: '14px', textTransform: 'uppercase' }}>
                ⚠️ Low Mobil Stock Alert ({metrics.lowStockDrums?.length || 1} Drum(s) Below Threshold)
              </strong>
              <div style={{ fontSize: '12.5px', marginTop: '2px' }}>
                {metrics.lowStockDrums?.map(d => `${d.drumName}: ${d.currentStockLtr}L left`).join(' • ') || `Only ${metrics.remainingLtr} Litres remaining.`}
                {' '}Refill drums or issue new purchase orders.
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.primaryBtn}
            style={{ background: '#b91c1c' }}
            onClick={() => {
              const lowOne = metrics.lowStockDrums?.[0];
              if (lowOne) handleOpenStockInForDrum(lowOne);
              else setIsStockInModalOpen(true);
            }}
          >
            Refill Low Stock Drum
          </button>
        </div>
      )}

      {/* 4 Standard Specification KPI Boxes */}
      <div className={styles.kpiFourGrid}>
        {/* Box 1: Kitna Amt K Mobil Bch Rh H */}
        <div className={styles.kpiCard} style={{ borderLeft: '4px solid #0284c7' }}>
          <div className={styles.kpiCardHeader}>
            <span className={styles.kpiNumTag} style={{ background: '#e0f2fe', color: '#0284c7' }}>Box 1</span>
            <DollarSign size={18} style={{ color: '#0284c7' }} />
          </div>
          <div className={styles.kpiLabel}>1. Kitna Amt K Mobil Bch Rh H (Remaining Value)</div>
          <div className={styles.kpiValue} style={{ color: '#0284c7' }}>
            ₹ {metrics.remainingValue.toLocaleString('en-IN')}
          </div>
          <div className={styles.kpiSub}>
            {metrics.isAllDrums
              ? `Consolidated across ${drums.length} active drums (Avg PPU ₹ ${Number(metrics.currentDrumPpu).toFixed(2)}/L)`
              : `Based on active PPU ₹ ${Number(metrics.currentDrumPpu).toFixed(2)}/L`}
          </div>
        </div>

        {/* Box 2: Kitne Ltr Bch Rh H */}
        <div className={styles.kpiCard} style={{ borderLeft: `4px solid ${metrics.isLowStock ? '#ef4444' : '#10b981'}` }}>
          <div className={styles.kpiCardHeader}>
            <span className={styles.kpiNumTag} style={{ background: metrics.isLowStock ? '#fee2e2' : '#d1fae5', color: metrics.isLowStock ? '#dc2626' : '#059669' }}>
              Box 2
            </span>
            <Droplet size={18} style={{ color: metrics.isLowStock ? '#dc2626' : '#059669' }} />
          </div>
          <div className={styles.kpiLabel}>2. Kitne Ltr Bch Rh H (Remaining Litres)</div>
          <div className={styles.kpiValue} style={{ color: metrics.isLowStock ? '#dc2626' : '#059669' }}>
            {metrics.remainingLtr} <span style={{ fontSize: '15px', fontWeight: '600' }}>/ {metrics.capacityLtr} Ltr</span>
          </div>
          <div className={styles.kpiSub}>
            {metrics.fillPercentage}% Capacity Available ({metrics.isAllDrums ? 'All Drums' : metrics.drum?.drumName})
          </div>
        </div>

        {/* Box 3: Kitna Khrch Ho Chuka H */}
        <div className={styles.kpiCard} style={{ borderLeft: '4px solid #d97706' }}>
          <div className={styles.kpiCardHeader}>
            <span className={styles.kpiNumTag} style={{ background: '#fef3c7', color: '#b45309' }}>Box 3</span>
            <DollarSign size={18} style={{ color: '#d97706' }} />
          </div>
          <div className={styles.kpiLabel}>3. Kitna Khrch Ho Chuka H (Total Value Consumed)</div>
          <div className={styles.kpiValue} style={{ color: '#d97706' }}>
            ₹ {metrics.totalSpentConsumed.toLocaleString('en-IN')}
          </div>
          <div className={styles.kpiSub}>Cumulative fleet lubrication expense</div>
        </div>

        {/* Box 4: Kitne Ltr K Khrch Ho Chuka H */}
        <div className={styles.kpiCard} style={{ borderLeft: '4px solid #8b5cf6' }}>
          <div className={styles.kpiCardHeader}>
            <span className={styles.kpiNumTag} style={{ background: '#ede9fe', color: '#6d28d9' }}>Box 4</span>
            <Droplet size={18} style={{ color: '#8b5cf6' }} />
          </div>
          <div className={styles.kpiLabel}>4. Kitne Ltr K Khrch Ho Chuka H (Total Ltr Consumed)</div>
          <div className={styles.kpiValue} style={{ color: '#8b5cf6' }}>
            {metrics.totalLitresConsumed} <span style={{ fontSize: '15px', fontWeight: '600' }}>Litres</span>
          </div>
          <div className={styles.kpiSub}>Across {stockOutList.length} vehicle dispensing logs</div>
        </div>
      </div>

      {/* MULTIPLE DRUMS RACK SECTION */}
      <div className={styles.drumRackSection}>
        <div className={styles.drumRackHeader}>
          <div>
            <div className={styles.drumRackTitle}>
              <Layers size={18} style={{ color: '#0284c7' }} />
              <span>Workshop & Depot Drum Inventory Rack</span>
              <span style={{ fontSize: '12px', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '12px', fontWeight: '700' }}>
                {drums.length} Active Barrels
              </span>
            </div>
            <div className={styles.drumRackSubtitle}>
              Click any barrel to filter KPIs and transactions, or use quick action buttons to dispense and refill.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {selectedDrumId !== 'ALL' && (
              <button
                type="button"
                className={styles.secondaryBtn}
                style={{ fontSize: '12px', padding: '6px 12px' }}
                onClick={() => setSelectedDrumId('ALL')}
              >
                Show All Barrels
              </button>
            )}
          </div>
        </div>

        <div className={styles.drumRackGrid}>
          {drums.map(drum => {
            const isSelected = selectedDrumId === drum.id;
            const stock = Number(drum.currentStockLtr || 0);
            const cap = Number(drum.capacityLtr || 210);
            const pct = Math.min(100, Math.max(0, Math.round((stock / cap) * 100)));
            const isLow = stock <= (drum.lowStockThreshold || 20);
            const isEmpty = stock === 0;

            let badgeClass = styles.badgeActive;
            let statusText = drum.status || 'Active';
            if (isEmpty) {
              badgeClass = styles.badgeEmpty;
              statusText = 'Empty';
            } else if (isLow) {
              badgeClass = styles.badgeLow;
              statusText = 'Low Stock';
            } else if (stock >= cap) {
              badgeClass = styles.badgeFull;
              statusText = 'Full (Sealed)';
            }

            return (
              <div
                key={drum.id}
                className={`${styles.drumCard} ${isSelected ? styles.drumCardSelected : ''}`}
                onClick={() => setSelectedDrumId(drum.id)}
              >
                <div className={styles.drumCardHeader}>
                  <div>
                    <div className={styles.drumName}>{drum.drumName}</div>
                    <div className={styles.drumBrand}>{drum.brand} &bull; {drum.oilGrade}</div>
                  </div>
                  <span className={`${styles.statusBadge} ${badgeClass}`}>
                    {statusText}
                  </span>
                </div>

                <div className={styles.drumMiddleRow}>
                  {/* Visual 3D Cylinder Graphic */}
                  <div className={styles.drumVisualContainer}>
                    <div className={styles.drumCap} />
                    <div className={styles.drumCylinder}>
                      <div
                        className={styles.drumLiquid}
                        style={{
                          height: `${pct}%`,
                          background: isEmpty
                            ? '#94a3b8'
                            : isLow
                              ? 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)'
                              : 'linear-gradient(180deg, #f59e0b 0%, #d97706 60%, #92400e 100%)'
                        }}
                      >
                        {!isEmpty && <div className={styles.liquidWave} />}
                      </div>
                    </div>
                    <div className={styles.drumPercentBadge}>
                      {pct}%
                    </div>
                  </div>

                  {/* Stock Metrics */}
                  <div className={styles.drumStatsCol}>
                    <div className={styles.drumStockAmount}>
                      {stock} <span className={styles.drumStockMax}>/ {cap} L</span>
                    </div>

                    <div className={styles.drumProgressBar}>
                      <div
                        className={styles.drumProgressFill}
                        style={{
                          width: `${pct}%`,
                          background: isEmpty ? '#94a3b8' : isLow ? '#ef4444' : '#0284c7'
                        }}
                      />
                    </div>

                    <div className={styles.drumMetaInfo}>
                      <div>
                        PPU: <strong style={{ color: '#059669' }}>₹ {Number(drum.currentPpu || 285).toFixed(2)}/L</strong>
                      </div>
                      <div>
                        Value: <strong>₹ {Math.round(stock * (drum.currentPpu || 285)).toLocaleString('en-IN')}</strong>
                      </div>
                      {drum.location && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px', color: 'var(--text-muted)' }}>
                          <MapPin size={11} />
                          <span>{drum.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Drum Actions */}
                <div className={styles.drumActionsRow} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`${styles.drumActionBtn} ${styles.drumActionPrimary}`}
                    disabled={isEmpty}
                    onClick={() => handleOpenDispenseForDrum(drum)}
                    title={`Dispense oil from ${drum.drumName}`}
                  >
                    <Fuel size={12} />
                    <span>Dispense</span>
                  </button>

                  <button
                    type="button"
                    className={`${styles.drumActionBtn} ${styles.drumActionSecondary}`}
                    onClick={() => handleOpenStockInForDrum(drum)}
                    title={`Refill stock in ${drum.drumName}`}
                  >
                    <Plus size={12} />
                    <span>Refill</span>
                  </button>

                  <button
                    type="button"
                    className={styles.drumActionBtn}
                    onClick={() => handleOpenEditDrum(drum)}
                    title="Edit drum details"
                    style={{ flex: '0 0 32px', padding: '6px' }}
                  >
                    <Edit2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Quick Register New Barrel Card */}
          <div
            className={styles.addDrumCard}
            onClick={() => {
              setEditingDrum(null);
              setDrumForm({
                drumName: `210L Engine Oil Drum #${drums.length + 1}`,
                brand: 'Castrol CRB Turbomax',
                oilGrade: '15W-40 CI-4 Heavy Duty',
                capacityLtr: 210,
                currentStockLtr: 210,
                currentPpu: 285.00,
                location: 'Workshop Bay 2',
                lowStockThreshold: 20
              });
              setIsAddDrumModalOpen(true);
            }}
          >
            <div className={styles.addDrumIcon}>
              <Plus size={22} />
            </div>
            <strong style={{ fontSize: '13.5px', color: 'var(--text-primary)' }}>+ Register New Barrel</strong>
            <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: 0 }}>
              Add a new 210L drum, 50L canister, or specialized grade to your workshop rack.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className={styles.tabsBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'stock-out' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('stock-out')}
        >
          <Fuel size={15} />
          <span>Stock-Out (Vehicle Dispenses)</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'stock-in' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('stock-in')}
        >
          <Plus size={15} />
          <span>Stock-In (Purchase & PPU History)</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'report' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('report')}
        >
          <FileSpreadsheet size={15} />
          <span>Mobil Consumption Report (TT-Wise)</span>
        </button>
      </div>

      {isLoading ? (
        <PageLoader message="Loading Mobil Oil drum stock & dispensing records..." />
      ) : (
        <>
          {/* TAB 1: STOCK OUT LIST */}
          {activeTab === 'stock-out' && (
            <div className={styles.tableCard}>
              <div className={styles.tableHeaderBar} style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <div className={styles.searchBox}>
                    <Search size={14} />
                    <input
                      type="text"
                      placeholder="Search TT, recipient, role, or drum..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>

                  {/* Filter by Drum */}
                  <select
                    className={styles.formInput}
                    style={{ fontSize: '12px', padding: '7px 10px' }}
                    value={tableDrumFilter}
                    onChange={(e) => setTableDrumFilter(e.target.value)}
                  >
                    <option value="ALL">All Source Drums ({drums.length})</option>
                    {drums.map(d => (
                      <option key={d.id} value={d.id}>{d.drumName}</option>
                    ))}
                  </select>

                  <DateRangeFilter
                    fromDate={stockOutFromDate}
                    toDate={stockOutToDate}
                    onFromChange={setStockOutFromDate}
                    onToChange={setStockOutToDate}
                  />
                </div>

                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setIsStockOutModalOpen(true)}
                >
                  <Fuel size={14} />
                  <span>+ Dispense to TT</span>
                </button>
              </div>

              {/* Mobile Native Dispense Cards (Shown only on Mobile) */}
              <div className={styles.mobileCardsList}>
                {stockOutList
                  .filter(o => tableDrumFilter === 'ALL' || o.drumId === tableDrumFilter)
                  .filter(o => isDateInRange(o.date, stockOutFromDate, stockOutToDate))
                  .filter(o =>
                    (o.ttNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (o.userRole || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (o.recipientName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (o.drumName || '').toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(row => (
                    <div key={row.id} className={styles.mobileDispenseCard}>
                      <div className={styles.mobileDispenseHeader}>
                        <span className={styles.mobileDispenseTT}>{row.ttNumber}</span>
                        <span className={styles.mobileDispenseAmount}>
                          {row.litresDispensed}L • ₹ {Number(row.totalPrice || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className={styles.mobileDispenseSub}>
                        <span>{row.drumName || 'Depot Drum'} ({row.company || 'OMLV'})</span>
                        <span>{row.date}</span>
                      </div>
                      <div className={styles.mobileDispenseDetails}>
                        <div><strong>Kisne:</strong> {row.userRole || '-'}</div>
                        <div><strong>Driver:</strong> {row.recipientName || '-'}</div>
                        <div style={{ gridColumn: 'span 2' }}><strong>Purpose:</strong> {row.purpose || '-'}</div>
                      </div>
                    </div>
                  ))}
                {stockOutList.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No vehicle dispensing records found.
                  </div>
                )}
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Vehicle TT</th>
                      <th>Source Drum</th>
                      <th>Company</th>
                      <th>Litres Dispensed</th>
                      <th>PPU (₹/L)</th>
                      <th>Total Cost (₹)</th>
                      <th>User Role (Kisne Liya)</th>
                      <th>Driver / Recipient</th>
                      <th>Purpose / Meter</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockOutList
                      .filter(o => tableDrumFilter === 'ALL' || o.drumId === tableDrumFilter)
                      .filter(o => isDateInRange(o.date, stockOutFromDate, stockOutToDate))
                      .filter(o =>
                        (o.ttNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (o.userRole || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (o.recipientName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (o.drumName || '').toLowerCase().includes(searchTerm.toLowerCase())
                      )
                      .map(row => (
                        <tr key={row.id}>
                          <td style={{ whiteSpace: 'nowrap' }}>{row.date}</td>
                          <td>
                            <strong style={{ color: '#0284c7' }}>{row.ttNumber}</strong>
                          </td>
                          <td>
                            <span style={{ fontSize: '11.5px', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '2px 8px', borderRadius: '4px', fontWeight: '700', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Droplet size={11} style={{ color: '#d97706' }} />
                              {row.drumName || 'Main Depot Drum'}
                            </span>
                          </td>
                          <td>{row.company}</td>
                          <td>
                            <strong style={{ color: '#d97706', fontSize: '13.5px' }}>{row.litresDispensed} L</strong>
                          </td>
                          <td>₹ {Number(row.ppu || 0).toFixed(2)}</td>
                          <td>
                            <strong style={{ color: '#059669' }}>₹ {Number(row.totalPrice || 0).toLocaleString('en-IN')}</strong>
                          </td>
                          <td>
                            <span style={{ fontSize: '12px', background: '#f1f5f9', padding: '2px 8px', borderRadius: '4px', fontWeight: '600' }}>
                              {row.userRole}
                            </span>
                          </td>
                          <td>{row.recipientName || '-'}</td>
                          <td>
                            <div style={{ fontSize: '12px' }}>{row.purpose}</div>
                            {row.meterReading > 0 && (
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Odo: {row.meterReading} KM</div>
                            )}
                          </td>
                        </tr>
                      ))}
                    {stockOutList.length === 0 && (
                      <tr>
                        <td colSpan={10} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                          No vehicle dispensing records found. Click "+ Dispense to TT" above to record a top-up.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: STOCK IN LIST & PPU HISTORY */}
          {activeTab === 'stock-in' && (
            <div className={styles.tableCard}>
              <div className={styles.tableHeaderBar} style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>Stock-In Purchases & Barrel PPU Costing History</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Tracks price variations and batch replenishments linked to specific drums.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <DateRangeFilter
                    fromDate={stockInFromDate}
                    toDate={stockInToDate}
                    onFromChange={setStockInFromDate}
                    onToChange={setStockInToDate}
                  />
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setIsStockInModalOpen(true)}
                  >
                    <Plus size={14} />
                    <span>+ Record New Stock-In</span>
                  </button>
                </div>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Invoice No.</th>
                      <th>Allocated Drum</th>
                      <th>Supplier Depot</th>
                      <th>Purchased (Ltr)</th>
                      <th>Total Price Paid (₹)</th>
                      <th>Calculated PPU (₹/L)</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockInList.filter(item => isDateInRange(item.date, stockInFromDate, stockInToDate)).map(item => (
                      <tr key={item.id}>
                        <td>{item.date}</td>
                        <td>
                          <strong style={{ color: '#0284c7' }}>{item.invoiceNo}</strong>
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                            {item.drumName || 'Main Depot Drum #1'}
                          </span>
                        </td>
                        <td>{item.supplierName}</td>
                        <td>
                          <strong>{item.litresPurchased} L</strong>
                        </td>
                        <td>
                          <strong style={{ color: '#059669' }}>₹ {Number(item.totalPricePaid || 0).toLocaleString('en-IN')}</strong>
                        </td>
                        <td>
                          <span style={{ fontSize: '12px', fontWeight: '800', background: '#ecfdf5', color: '#059669', padding: '3px 8px', borderRadius: '5px' }}>
                            ₹ {Number(item.calculatedPpu || 0).toFixed(2)} / Ltr
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{item.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: TT MOBIL CONSUMPTION REPORT */}
          {activeTab === 'report' && (
            <div className={styles.tableCard}>
              <div className={styles.tableHeaderBar}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>Vehicle-Wise Mobil Consumption Report</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Aggregates total litres and expenditure per tanker truck for fleet operational audit.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <DateRangeFilter
                    fromDate={reportFromDate}
                    toDate={reportToDate}
                    onFromChange={setReportFromDate}
                    onToChange={setReportToDate}
                  />
                  <button type="button" className={styles.secondaryBtn} onClick={exportReportToCsv}>
                    <Download size={14} />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Vehicle (TT No.)</th>
                      <th>Dispensing Events</th>
                      <th>Total Litres Consumed</th>
                      <th>Total Mobil Expenditure (₹)</th>
                      <th>Barrels Used</th>
                      <th>Last Dispensing Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryArray.map(item => (
                      <tr key={item.tt}>
                        <td>
                          <strong style={{ color: '#0284c7' }}>{item.tt}</strong>
                        </td>
                        <td>{item.entries} times</td>
                        <td>
                          <strong style={{ color: '#d97706', fontSize: '13.5px' }}>{item.litres} L</strong>
                        </td>
                        <td>
                          <strong style={{ color: '#059669' }}>₹ {item.cost.toLocaleString('en-IN')}</strong>
                        </td>
                        <td>
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {Array.from(item.drumsUsed).join(', ') || 'Main Depot Drum'}
                          </span>
                        </td>
                        <td>{item.lastDate}</td>
                      </tr>
                    ))}
                    {summaryArray.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                          No consumption records available for the selected filter range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODAL 1: ADD / EDIT DRUM */}
      {isAddDrumModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>{editingDrum ? 'Edit Drum Specification' : '+ Register New Heavy Drum / Barrel'}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setIsAddDrumModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDrumSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Drum / Barrel Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Auxiliary Depot Drum #2 (210L)"
                    value={drumForm.drumName}
                    onChange={(e) => setDrumForm({ ...drumForm, drumName: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Brand / Supplier *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Servo Pride TC / Castrol CRB"
                      value={drumForm.brand}
                      onChange={(e) => setDrumForm({ ...drumForm, brand: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Oil Grade Specification *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. 15W-40 CI-4 or 20W-50 Turbo"
                      value={drumForm.oilGrade}
                      onChange={(e) => setDrumForm({ ...drumForm, oilGrade: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Drum Capacity (Litres) *</label>
                    <input
                      type="number"
                      min="10"
                      max="1000"
                      className={styles.formInput}
                      placeholder="e.g. 210"
                      value={drumForm.capacityLtr !== undefined && drumForm.capacityLtr !== null ? drumForm.capacityLtr : ''}
                      onChange={(e) => setDrumForm({ ...drumForm, capacityLtr: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Initial Stock (Litres) *</label>
                    <input
                      type="number"
                      min="0"
                      max={drumForm.capacityLtr || 1000}
                      className={styles.formInput}
                      placeholder="e.g. 210 (or 0 if empty barrel)"
                      value={drumForm.currentStockLtr !== undefined && drumForm.currentStockLtr !== null ? drumForm.currentStockLtr : ''}
                      onChange={(e) => setDrumForm({ ...drumForm, currentStockLtr: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Price Per Litre (PPU ₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      className={styles.formInput}
                      placeholder="e.g. 285.00"
                      value={drumForm.currentPpu !== undefined && drumForm.currentPpu !== null ? drumForm.currentPpu : ''}
                      onChange={(e) => setDrumForm({ ...drumForm, currentPpu: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Low Stock Alert Threshold (Ltr)</label>
                    <input
                      type="number"
                      min="5"
                      className={styles.formInput}
                      placeholder="e.g. 20"
                      value={drumForm.lowStockThreshold !== undefined && drumForm.lowStockThreshold !== null ? drumForm.lowStockThreshold : ''}
                      onChange={(e) => setDrumForm({ ...drumForm, lowStockThreshold: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Depot / Workshop Location</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Workshop Bay 1, Yard Store"
                    value={drumForm.location}
                    onChange={(e) => setDrumForm({ ...drumForm, location: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsAddDrumModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : editingDrum ? 'Update Drum' : 'Save & Add Barrel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: STOCK-IN (PURCHASE ENTRY) */}
      {isStockInModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>+ Record Mobil Stock-In (Buy Barrel)</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setIsStockInModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleStockInSubmit}>
              <div className={styles.modalBody}>
                {/* Target Drum Choice */}
                <div className={styles.formGroup}>
                  <label>Target Drum / Destination Barrel *</label>
                  <select
                    className={styles.formInput}
                    value={stockInForm.isNewDrum ? 'NEW_DRUM' : stockInForm.drumId}
                    onChange={(e) => {
                      if (e.target.value === 'NEW_DRUM') {
                        setStockInForm({
                          ...stockInForm,
                          isNewDrum: true,
                          newDrumName: `210L Engine Oil Drum #${drums.length + 1}`
                        });
                      } else {
                        setStockInForm({
                          ...stockInForm,
                          isNewDrum: false,
                          drumId: e.target.value
                        });
                      }
                    }}
                    required
                  >
                    <optgroup label="Existing Workshop Barrels">
                      {drums.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.drumName} — Current: {d.currentStockLtr}L / {d.capacityLtr}L (₹ {Number(d.currentPpu).toFixed(2)}/L)
                        </option>
                      ))}
                    </optgroup>
                    <option value="NEW_DRUM">+ Register as a Brand New Barrel...</option>
                  </select>
                </div>

                {/* Inline New Drum Fields if registering fresh barrel */}
                {stockInForm.isNewDrum && (
                  <div style={{ background: '#f0f9ff', padding: '12px', borderRadius: '8px', border: '1px solid #bae6fd', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#0369a1' }}>
                      ✨ Registering New Barrel into Inventory Rack
                    </div>
                    <div className={styles.formGroup}>
                      <label style={{ fontSize: '11px' }}>New Barrel Name *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Yard 2 - Castrol Drum #3"
                        value={stockInForm.newDrumName}
                        onChange={(e) => setStockInForm({ ...stockInForm, newDrumName: e.target.value })}
                        required
                      />
                    </div>
                    <div className={styles.formGrid2}>
                      <div className={styles.formGroup}>
                        <label style={{ fontSize: '11px' }}>Brand</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Castrol CRB Turbomax"
                          value={stockInForm.newBrand}
                          onChange={(e) => setStockInForm({ ...stockInForm, newBrand: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label style={{ fontSize: '11px' }}>Oil Grade</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 15W-40 CI-4"
                          value={stockInForm.newOilGrade}
                          onChange={(e) => setStockInForm({ ...stockInForm, newOilGrade: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Stock-In Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={stockInForm.date}
                      onChange={(e) => setStockInForm({ ...stockInForm, date: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Invoice / Bill No. *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. INV-OIL-9921"
                      value={stockInForm.invoiceNo}
                      onChange={(e) => setStockInForm({ ...stockInForm, invoiceNo: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Supplier / Depot Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={stockInForm.supplierName}
                    onChange={(e) => setStockInForm({ ...stockInForm, supplierName: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Total Litres Purchased *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      placeholder="e.g. 210"
                      value={stockInForm.litresPurchased !== undefined && stockInForm.litresPurchased !== null ? stockInForm.litresPurchased : ''}
                      onChange={(e) => setStockInForm({ ...stockInForm, litresPurchased: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Total Price Paid (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      placeholder="e.g. 59850"
                      value={stockInForm.totalPricePaid !== undefined && stockInForm.totalPricePaid !== null ? stockInForm.totalPricePaid : ''}
                      onChange={(e) => setStockInForm({ ...stockInForm, totalPricePaid: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                {/* Non-Editable PPU */}
                <div className={styles.formGroup}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label>Calculated PPU (Price Per Litre) - Non Editable</label>
                    <span style={{ fontSize: '11px', color: '#059669', fontWeight: '700' }}>⚡ Auto = Total Price / Litres</span>
                  </div>
                  <div style={{
                    background: '#f8fafc',
                    border: '1.5px solid #cbd5e1',
                    padding: '9px 12px',
                    borderRadius: '6px',
                    fontWeight: '800',
                    color: '#059669',
                    fontSize: '15px'
                  }}>
                    ₹ {calculatedPpuIn} / Litre
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Batch / Notes</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder="e.g. 210L Sealed Heavy Duty Barrel..."
                    value={stockInForm.notes}
                    onChange={(e) => setStockInForm({ ...stockInForm, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsStockInModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Save Stock-In & Update Drum'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: STOCK-OUT (DISPENSE TO VEHICLE) */}
      {isStockOutModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>+ Dispense Mobil to Vehicle</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setIsStockOutModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleStockOutSubmit}>
              <div className={styles.modalBody}>
                {/* Source Drum Selector */}
                <div className={styles.formGroup}>
                  <label>Select Source Drum / Barrel *</label>
                  <select
                    className={styles.formInput}
                    value={stockOutForm.drumId}
                    onChange={(e) => setStockOutForm({ ...stockOutForm, drumId: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Drum to Dispense From --</option>
                    {drums.map(d => {
                      const avail = Number(d.currentStockLtr || 0);
                      return (
                        <option key={d.id} value={d.id} disabled={avail <= 0}>
                          {d.drumName} — {avail}L available @ ₹ {Number(d.currentPpu || 285).toFixed(2)}/L ({d.oilGrade}) {avail <= 0 ? '(EMPTY)' : ''}
                        </option>
                      );
                    })}
                  </select>
                  {activeDispenseDrum && (
                    <span style={{ fontSize: '11px', color: '#0284c7', fontWeight: '700', marginTop: '2px' }}>
                      📍 Location: {activeDispenseDrum.location || 'Depot'} &bull; Grade: {activeDispenseDrum.oilGrade}
                    </span>
                  )}
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Dispensing Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={stockOutForm.date}
                      onChange={(e) => setStockOutForm({ ...stockOutForm, date: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <select
                      className={styles.formInput}
                      value={stockOutForm.ttNumber}
                      onChange={(e) => {
                        const sel = e.target.value;
                        const match = activeTTs.find(t => (t.ttNumber || t.id) === sel);
                        setStockOutForm({
                          ...stockOutForm,
                          ttNumber: sel,
                          company: match?.companyName || match?.company || stockOutForm.company
                        });
                      }}
                      required
                    >
                      <option value="">Select Vehicle...</option>
                      {activeTTs.map(t => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                          {t.ttNumber || t.id} ({t.companyName || t.company || 'OMC'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Litres to Dispense *</label>
                    <input
                      type="number"
                      min="1"
                      max={activeDispenseDrum?.currentStockLtr || 1000}
                      className={styles.formInput}
                      placeholder="e.g. 20"
                      value={stockOutForm.litresDispensed !== undefined && stockOutForm.litresDispensed !== null ? stockOutForm.litresDispensed : ''}
                      onChange={(e) => setStockOutForm({ ...stockOutForm, litresDispensed: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Available in drum: <strong style={{ color: Number(activeDispenseDrum?.currentStockLtr || 0) <= 20 ? '#dc2626' : '#15803d' }}>
                        {activeDispenseDrum?.currentStockLtr || 0} L
                      </strong>
                    </span>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Non-Editable PPU (₹/L)</label>
                    <div style={{
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      padding: '9px 12px',
                      borderRadius: '6px',
                      fontWeight: '700',
                      color: '#475569',
                      fontSize: '13px'
                    }}>
                      ₹ {dispenseDrumPpu.toFixed(2)} / Ltr
                    </div>
                  </div>
                </div>

                {/* Auto Calculated Total */}
                <div className={styles.formGroup}>
                  <label>Total Price (Litres × PPU) - Non-Editable *</label>
                  <div style={{
                    background: '#f0fdf4',
                    border: '1.5px solid #86efac',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    fontWeight: '800',
                    color: '#15803d',
                    fontSize: '16px'
                  }}>
                    ₹ {calculatedOutCost.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>User Role (Kisne Liya Hai) *</label>
                    <select
                      className={styles.formInput}
                      value={stockOutForm.userRole}
                      onChange={(e) => setStockOutForm({ ...stockOutForm, userRole: e.target.value })}
                      required
                    >
                      <option value="">-- Select Staff Member --</option>
                      {employees.map(emp => {
                        const label = `${emp.name}${emp.designation ? ` (${emp.designation})` : ''}`;
                        return (
                          <option key={emp.id} value={label}>
                            {label}
                          </option>
                        );
                      })}
                      {employees.length === 0 && (
                        <>
                          <option value="Sunil Kumar Behera (Fleet Manager)">Sunil Kumar Behera (Fleet Manager)</option>
                          <option value="Pradeep Kumar Swain (Supervisor)">Pradeep Kumar Swain (Supervisor)</option>
                          <option value="Bikash Jena (Vendor Manager)">Bikash Jena (Vendor Manager)</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Driver / Recipient</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Ramesh Chandra Sahu"
                      value={stockOutForm.recipientName}
                      onChange={(e) => setStockOutForm({ ...stockOutForm, recipientName: e.target.value })}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Purpose / Maintenance Reason *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={stockOutForm.purpose}
                    onChange={(e) => setStockOutForm({ ...stockOutForm, purpose: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsStockOutModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={isSubmitting || Number(activeDispenseDrum?.currentStockLtr || 0) < Number(stockOutForm.litresDispensed || 0) || Number(activeDispenseDrum?.currentStockLtr || 0) === 0}
                >
                  {isSubmitting ? <><ButtonSpinner /><span>Dispensing...</span></> : 'Confirm Dispense & Deduct from Drum'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
