import React, { useState, useEffect } from 'react';
import styles from './VehicleKhataView.module.css';
import { khataService } from '../../services/khataService';
import { ttService } from '../../services/ttService';
import { companyService } from '../../services/companyService';
import { FreightCalcModal } from '../Modals/FreightCalcModal';
import { TableLoaderRow } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  BookOpen,
  Calculator,
  Search,
  Table as TableIcon,
  Columns,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';

export const VehicleKhataView = () => {
  const [selectedCompany, setSelectedCompany] = useState('ALL');
  const [selectedSubCompany, setSelectedSubCompany] = useState('ALL');
  const [selectedTT, setSelectedTT] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [khataFromDate, setKhataFromDate] = useState('');
  const [khataToDate, setKhataToDate] = useState('');

  // 2 Type UI Modes: 'book' (Traditional Khata Book) vs 'table' (Spreadsheet Table)
  const [viewMode, setViewMode] = useState(() => sessionStorage.getItem('omlv_khata_view_mode') || 'book');
  // Khata Book spread: 'two-page' (Open book 2 pages) vs 'single' (1 page)
  const [spreadMode, setSpreadMode] = useState(() => sessionStorage.getItem('omlv_khata_spread_mode') || 'two-page');
  const [khataSearchTerm, setKhataSearchTerm] = useState('');
  const [currentBookPage, setCurrentBookPage] = useState(1);

  const [companies, setCompanies] = useState([]);
  const [subCompanies, setSubCompanies] = useState([]);
  const [allTTs, setAllTTs] = useState([]);
  const [records, setRecords] = useState([]);
  const [totalFreightReceivedInput, setTotalFreightReceivedInput] = useState(185000);
  const [isCalcModalOpen, setIsCalcModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    sessionStorage.setItem('omlv_khata_view_mode', viewMode);
  }, [viewMode]);

  useEffect(() => {
    sessionStorage.setItem('omlv_khata_spread_mode', spreadMode);
  }, [spreadMode]);

  useEffect(() => {
    setCurrentBookPage(1);
  }, [selectedCompany, selectedSubCompany, selectedTT, selectedMonth, khataFromDate, khataToDate, khataSearchTerm]);

  useEffect(() => {
    loadMasters();
  }, []);

  useEffect(() => {
    loadKhataData();
  }, [selectedCompany, selectedSubCompany, selectedTT, selectedMonth]);

  const loadMasters = async () => {
    try {
      const [compList, tts] = await Promise.all([
        companyService.listCompanies().catch(() => []),
        ttService.listTTs().catch(() => [])
      ]);
      setCompanies(compList || []);
      setAllTTs(tts || []);
    } catch (e) {
      console.warn('Error loading khata masters:', e);
    }
  };

  const loadKhataData = async () => {
    setIsLoading(true);
    try {
      const data = await khataService.getKhataRecords({
        company: selectedCompany,
        subCompany: selectedSubCompany,
        ttNumber: selectedTT,
        month: selectedMonth
      });
      setRecords(data || []);
      const totalBilled = (data || []).reduce((sum, r) => sum + (Number(r.freightBilled) || 0), 0);
      if (totalFreightReceivedInput === 185000 && totalBilled > 0) {
        setTotalFreightReceivedInput(Math.round(totalBilled * 0.95)); // realistic settlement
      }
    } catch (e) {
      console.error('Error loading khata records:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCellBlur = async (recordId, field, value) => {
    try {
      await khataService.updateKhataCell(recordId, { [field]: value });
      // Update in local state
      setRecords(prev => prev.map(r => r.id === recordId ? { ...r, [field]: value } : r));
    } catch (e) {
      console.error('Failed to update cell:', e);
    }
  };

  // Filtered TTs based on selected company
  const availableTTs = allTTs.filter(t => {
    if (selectedCompany === 'ALL') return true;
    return (t.companyName || t.company || '').toUpperCase() === selectedCompany.toUpperCase();
  });

  const filteredRecords = records.filter(r => {
    if (khataFromDate || khataToDate) {
      if (!isDateInRange(r.loadingDate || r.unloadingDate, khataFromDate, khataToDate)) return false;
    }
    if (khataSearchTerm) {
      const q = khataSearchTerm.toLowerCase();
      const match =
        (r.fromPlant || '').toLowerCase().includes(q) ||
        (r.toRo || '').toLowerCase().includes(q) ||
        (r.ttNumber || '').toLowerCase().includes(q) ||
        (r.company || '').toLowerCase().includes(q) ||
        (r.invoiceNo || '').toLowerCase().includes(q) ||
        (r.loadingDate || '').toLowerCase().includes(q) ||
        (r.unloadingDate || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const totalBilledFreight = filteredRecords.reduce((sum, r) => sum + (Number(r.freightBilled) || 0), 0);
  const totalHsdLitres = filteredRecords.reduce((sum, r) => sum + (Number(r.hsdGiven) || 0), 0);
  const totalToll = filteredRecords.reduce((sum, r) => sum + (Number(r.tollPaid) || 0), 0);
  const totalAdvance = filteredRecords.reduce((sum, r) => sum + (Number(r.driverAdvance) || 0), 0);
  const totalFuelCost = filteredRecords.reduce((sum, r) => sum + (Number(r.fuelCost) || 0), 0);
  const totalNetMargin = Number(totalFreightReceivedInput) - (totalFuelCost + totalToll + totalAdvance);

  // Khata Book Pagination Computations
  const isTwoPage = spreadMode === 'two-page';
  const recordsPerPage = isTwoPage ? 4 : 6;
  const totalBookPages = Math.max(1, Math.ceil(filteredRecords.length / recordsPerPage));
  const totalSpreads = Math.max(1, Math.ceil(totalBookPages / 2));
  const currentSpread = Math.min(totalSpreads - 1, Math.floor((currentBookPage - 1) / 2));

  // In 2-page spread:
  const leftPageNum = currentSpread * 2 + 1;
  const rightPageNum = currentSpread * 2 + 2;
  const leftRecords = filteredRecords.slice((leftPageNum - 1) * 4, leftPageNum * 4);
  const rightRecords = filteredRecords.slice((rightPageNum - 1) * 4, rightPageNum * 4);

  // In single-page mode:
  const activeSinglePage = Math.min(totalBookPages, currentBookPage);
  const singleRecords = filteredRecords.slice((activeSinglePage - 1) * 6, activeSinglePage * 6);

  const handleNextPage = () => {
    if (isTwoPage) {
      if ((currentSpread + 1) * 2 + 1 <= totalBookPages) {
        setCurrentBookPage((currentSpread + 1) * 2 + 1);
      }
    } else {
      if (currentBookPage < totalBookPages) {
        setCurrentBookPage(p => p + 1);
      }
    }
  };

  const handlePrevPage = () => {
    if (isTwoPage) {
      if (currentSpread > 0) {
        setCurrentBookPage((currentSpread - 1) * 2 + 1);
      }
    } else {
      if (currentBookPage > 1) {
        setCurrentBookPage(p => p - 1);
      }
    }
  };

  const handleFirstPage = () => {
    setCurrentBookPage(1);
  };

  const handleLastPage = () => {
    if (isTwoPage) {
      setCurrentBookPage((totalSpreads - 1) * 2 + 1);
    } else {
      setCurrentBookPage(totalBookPages);
    }
  };

  const calcPageTotals = (pageList) => {
    const freight = pageList.reduce((sum, r) => sum + (Number(r.freightBilled) || 0), 0);
    const fuel = pageList.reduce((sum, r) => sum + (Number(r.fuelCost) || 0), 0);
    const toll = pageList.reduce((sum, r) => sum + (Number(r.tollPaid) || 0), 0);
    const advance = pageList.reduce((sum, r) => sum + (Number(r.driverAdvance) || 0), 0);
    const totalExp = fuel + toll + advance;
    const net = freight - totalExp;
    return { freight, totalExp, net };
  };

  // Reusable component to render an authentic Indian Bahi-Khata ledger page
  const renderKhataPage = ({ pageList, pageNumber, isLeftPage, isSinglePage }) => {
    const totals = calcPageTotals(pageList);
    const minRows = 4;
    const emptyRowsCount = Math.max(0, minRows - pageList.length);

    return (
      <div className={`${styles.khataPage} ${isSinglePage ? '' : isLeftPage ? styles.leftPage : styles.rightPage}`}>
        {/* Auspicious Header */}
        <div className={styles.auspiciousBanner}>
          <span style={{ fontSize: '12px', fontWeight: '800', letterSpacing: '0.06em', textTransform: 'uppercase' }}>MLV Ledger Register</span>
          <span className={styles.companyKhataName}>MLV Logistics Pvt. Ltd.</span>
          <span className={styles.pageNumberBadge}>Page {pageNumber}</span>
        </div>

        {/* Page Metadata Bar */}
        <div className={styles.pageMetaBar}>
          <div>
            <strong>Vehicle (TT):</strong> <span className={styles.inkBlue}>{selectedTT !== 'ALL' ? selectedTT : (pageList[0]?.ttNumber || 'All Vehicles')}</span>
          </div>
          <div>
            <strong>Month:</strong> <span className={styles.inkBlue}>{selectedMonth !== 'ALL' ? selectedMonth : 'All Months'}</span>
          </div>
          <div>
            <strong>Company:</strong> <span className={styles.inkBlue}>{selectedCompany}</span>
          </div>
        </div>

        {/* Ruled Ledger Table */}
        <div className={styles.ledgerTableWrapper}>
          <table className={styles.ledgerTable}>
            <thead>
              <tr>
                <th style={{ width: '70px' }}>Date</th>
                <th>Vehicle &amp; Route</th>
                <th style={{ width: '80px' }}>Fuel (HSD)</th>
                <th style={{ width: '110px' }}>Expense (Toll/Adv)</th>
                <th style={{ width: '90px', textAlign: 'right' }}>Credit (₹)</th>
                <th style={{ width: '90px', textAlign: 'right' }}>Net Balance</th>
              </tr>
            </thead>
            <tbody>
              {pageList.length === 0 && emptyRowsCount === minRows ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    No entries on this page.
                  </td>
                </tr>
              ) : (
                pageList.map((r, idx) => (
                  <tr key={r.id || idx}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div className={styles.inkBlue} style={{ fontWeight: '800' }}>{r.loadingDate}</div>
                      {r.unloadingDate && (
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Unload: {r.unloadingDate}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: '800' }} className={styles.inkBlue}>
                        {r.ttNumber} <span style={{ fontSize: '10.5px', color: '#64748b' }}>({r.company})</span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        {r.fromPlant} ➔ <strong>{r.toRo}</strong>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>RTKM: {r.rtkm} km</div>
                    </td>
                    <td>
                      <div className={styles.inkBlue}>{r.hsdGiven} L</div>
                      <div style={{ fontSize: '11px', color: '#b45309' }}>₹ {Number(r.fuelCost || 0).toLocaleString('en-IN')}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '11px', color: '#b91c1c' }}>
                          Toll: ₹
                          <input
                            type="number"
                            defaultValue={r.tollPaid}
                            className={styles.inkInput}
                            onBlur={(e) => handleCellBlur(r.id, 'tollPaid', Number(e.target.value))}
                            title="Edit Toll inline"
                          />
                        </span>
                        <span style={{ fontSize: '11px', color: '#7c2d12' }}>
                          Advance: ₹
                          <input
                            type="number"
                            defaultValue={r.driverAdvance}
                            className={styles.inkInput}
                            onBlur={(e) => handleCellBlur(r.id, 'driverAdvance', Number(e.target.value))}
                            title="Edit Driver Advance inline"
                          />
                        </span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className={styles.inkBlue} style={{ fontSize: '14px', fontWeight: '800' }}>
                        ₹ {Number(r.freightBilled || 0).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className={r.netOperating >= 0 ? styles.inkGreen : styles.inkRed} style={{ fontSize: '14px', fontWeight: '800' }}>
                        {r.netOperating >= 0 ? `+ ₹ ${Number(r.netOperating).toLocaleString('en-IN')}` : `- ₹ ${Number(Math.abs(r.netOperating)).toLocaleString('en-IN')}`}
                      </div>
                    </td>
                  </tr>
                ))
              )}

              {/* Decorative empty ruled lines so page always looks full like real physical register */}
              {Array.from({ length: emptyRowsCount }).map((_, i) => (
                <tr key={`empty_${i}`} style={{ height: '42px', opacity: 0.35 }}>
                  <td style={{ borderBottom: '1px solid rgba(59, 130, 246, 0.15)' }}>&nbsp;</td>
                  <td style={{ borderBottom: '1px solid rgba(59, 130, 246, 0.15)' }}>&nbsp;</td>
                  <td style={{ borderBottom: '1px solid rgba(59, 130, 246, 0.15)' }}>&nbsp;</td>
                  <td style={{ borderBottom: '1px solid rgba(59, 130, 246, 0.15)' }}>&nbsp;</td>
                  <td style={{ borderBottom: '1px solid rgba(59, 130, 246, 0.15)' }}>&nbsp;</td>
                  <td style={{ borderBottom: '1px solid rgba(59, 130, 246, 0.15)' }}>&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Page Subtotal Footer */}
        <div className={styles.pageFooterSummary}>
          <div>
            <strong>Page Total Credit (Cr):</strong> <span className={styles.inkBlue}>₹ {totals.freight.toLocaleString('en-IN')}</span>
          </div>
          <div>
            <strong>Total Expense (Dr):</strong> <span className={styles.inkRed}>₹ {totals.totalExp.toLocaleString('en-IN')}</span>
          </div>
          <div>
            <strong>Net Margin:</strong>{' '}
            <span className={totals.net >= 0 ? styles.inkGreen : styles.inkRed} style={{ fontWeight: '800' }}>
              ₹ {totals.net.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Official Stamped Seal Watermark */}
        <div className={styles.verifiedStamp}>
          <span>★ MLV ★</span>
          <span>VERIFIED</span>
          <span>LEDGER</span>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {/* 4-Step Hierarchy Filter: Company -> Sub-Company -> TT -> Month */}
      <div className={styles.filterCard}>
        <div className={styles.filterGrid}>
          {/* Step 1: Select Company */}
          <div className={styles.filterGroup}>
            <label>1. Select Company</label>
            <select
              className={styles.filterSelect}
              value={selectedCompany}
              onChange={(e) => {
                setSelectedCompany(e.target.value);
                setSelectedSubCompany('ALL');
                setSelectedTT('ALL');
              }}
            >
              <option value="ALL">All Companies (Parent OMLV)</option>
              <option value="BPCL">BPCL (Bharat Petroleum)</option>
              <option value="KCCL">KCCL (Mining & Freight)</option>
              <option value="RELIANCE">Reliance Petroleum</option>
            </select>
          </div>

          {/* Step 2: Select Sub-Company */}
          <div className={styles.filterGroup}>
            <label>2. Select Sub-Company</label>
            <select
              className={styles.filterSelect}
              value={selectedSubCompany}
              onChange={(e) => setSelectedSubCompany(e.target.value)}
            >
              <option value="ALL">All Sub-Companies</option>
              {selectedCompany === 'BPCL' && (
                <>
                  <option value="BPCL-PARADEEP">OMLV - BPCL-PARADEEP</option>
                  <option value="OMT-BPCL">OMT - BPCL - PARADEEP</option>
                  <option value="BG-BPCL">BG - BPCL</option>
                  <option value="ML-BPCL">ML - BPCL</option>
                </>
              )}
              {selectedCompany === 'KCCL' && (
                <option value="KCCL-MUGALSARAI">OMLV - KCCL - MUGALSARAI</option>
              )}
              {selectedCompany === 'RELIANCE' && (
                <option value="RELIANCE">OMT - RELIANCE</option>
              )}
              {selectedCompany === 'ALL' && (
                <>
                  <option value="PARADEEP">BPCL Paradeep Division</option>
                  <option value="MUGALSARAI">KCCL Mughalsarai Division</option>
                  <option value="RELIANCE">Reliance Terminals</option>
                </>
              )}
            </select>
          </div>

          {/* Step 3: Select TT Number */}
          <div className={styles.filterGroup}>
            <label>3. Select Vehicle (TT No.)</label>
            <select
              className={styles.filterSelect}
              value={selectedTT}
              onChange={(e) => setSelectedTT(e.target.value)}
            >
              <option value="ALL">All Vehicles ({availableTTs.length} TTs)</option>
              {availableTTs.map(t => (
                <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                  {t.ttNumber || t.id} ({t.companyName || 'OMC'})
                </option>
              ))}
            </select>
          </div>

          {/* Step 4: For the month of */}
          <div className={styles.filterGroup}>
            <label>4. For The Month Of</label>
            <select
              className={styles.filterSelect}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="ALL">All Months (Consolidated)</option>
              <option value="2026-11">November 2026</option>
              <option value="2026-10">October 2026</option>
              <option value="2026-09">September 2026</option>
              <option value="2026-08">August 2026</option>
            </select>
          </div>
        </div>
      </div>

      {/* Actual Freight Received & Reconciliation Box */}
      <div className={styles.reconciliationBox}>
        <div>
          <div style={{ fontSize: '13px', fontWeight: '800', color: '#1e40af', textTransform: 'uppercase', marginBottom: '4px' }}>
            Reconciliation & Actual Freight Calculator
          </div>
          <div style={{ fontSize: '12.5px', color: '#3b82f6' }}>
            Total Billed Freight: <strong>₹ {totalBilledFreight.toLocaleString('en-IN')}</strong> &bull; Fuel: <strong>₹ {totalFuelCost.toLocaleString('en-IN')}</strong> &bull; Tolls: <strong>₹ {totalToll.toLocaleString('en-IN')}</strong>
          </div>
        </div>

        <div className={styles.reconcileInputs}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#1e40af' }}>Total Freight Received (₹):</span>
            <input
              type="number"
              className={styles.receivedInput}
              placeholder="e.g. 185000"
              value={totalFreightReceivedInput}
              onChange={(e) => setTotalFreightReceivedInput(sanitizeNumericInput(e.target.value))}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <span style={{ fontSize: '11px', fontWeight: '800', color: totalNetMargin >= 0 ? '#15803d' : '#b91c1c' }}>
              Net Operating Margin:
            </span>
            <div style={{
              background: '#ffffff',
              padding: '8px 14px',
              borderRadius: '6px',
              fontWeight: '800',
              fontSize: '15px',
              color: totalNetMargin >= 0 ? '#15803d' : '#b91c1c',
              border: '1.5px solid #cbd5e1'
            }}>
              ₹ {totalNetMargin.toLocaleString('en-IN')}
            </div>
          </div>

          <button
            type="button"
            className={styles.calcBtn}
            onClick={() => setIsCalcModalOpen(true)}
          >
            <Calculator size={15} />
            <span>Open Freight Calculator</span>
          </button>
        </div>
      </div>

      {/* 2-Type UI Mode Toolbar: Spreadsheet Table vs Khata Book */}
      <div className={styles.viewControlsCard}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div className={styles.viewModePills}>
            <button
              type="button"
              className={`${styles.viewModeBtn} ${viewMode === 'table' ? styles.viewModeBtnActive : ''}`}
              onClick={() => setViewMode('table')}
            >
              <TableIcon size={15} />
              <span>1. Spreadsheet Table View</span>
            </button>
            <button
              type="button"
              className={`${styles.viewModeBtn} ${viewMode === 'book' ? styles.viewModeBtnKhataActive : ''}`}
              onClick={() => setViewMode('book')}
            >
              <BookOpen size={15} />
              <span>2. Traditional Ledger Book</span>
            </button>
          </div>

          {viewMode === 'book' && (
            <button
              type="button"
              className={styles.spreadToggleBtn}
              onClick={() => setSpreadMode(m => m === 'two-page' ? 'single' : 'two-page')}
              title="Toggle between Two-Page Open Book spread or Single Page"
            >
              <Columns size={14} />
              <span>{isTwoPage ? '2-Page Spread' : 'Single Page'}</span>
            </button>
          )}
        </div>

        {/* Quick Search across all fields */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div className={styles.searchBox}>
            <Search size={14} color="#64748b" />
            <input
              type="text"
              placeholder="🔍 Search TT No, Plant, RO, Date, Invoice..."
              value={khataSearchTerm}
              onChange={(e) => setKhataSearchTerm(e.target.value)}
            />
            {khataSearchTerm && (
              <span style={{ fontSize: '11px', color: '#0284c7', fontWeight: '700' }}>
                {filteredRecords.length} found
              </span>
            )}
          </div>

          <DateRangeFilter
            fromDate={khataFromDate}
            toDate={khataToDate}
            onFromChange={setKhataFromDate}
            onToChange={setKhataToDate}
          />
        </div>
      </div>

      {/* RENDER VIEW 1: AUTHENTIC KHATA BOOK (खाता बही) */}
      {viewMode === 'book' ? (
        <div className={styles.bookDesk}>
          <div className={styles.physicalBook}>
            {/* Hanging Ribbon Bookmark */}
            <div className={styles.ribbonBookmark} />

            {/* Inner Book Spread */}
            {isLoading ? (
              <div style={{ background: '#fffdfa', padding: '60px', textAlign: 'center', borderRadius: '8px' }}>
                <TableLoaderRow colSpan={6} message="Opening Vehicle Khata Ledger..." />
              </div>
            ) : filteredRecords.length === 0 ? (
              <div style={{ background: '#fffdfa', padding: '60px 20px', textAlign: 'center', borderRadius: '8px', color: '#64748b' }}>
                <BookOpen size={36} color="#881337" style={{ marginBottom: '10px' }} />
                <h3 style={{ margin: '0 0 6px', color: '#881337' }}>No Vehicle Ledger Records Found</h3>
                <p style={{ margin: 0, fontSize: '13px' }}>Try adjusting company, vehicle, or date filters.</p>
              </div>
            ) : isTwoPage ? (
              <div className={styles.spreadContainer}>
                {/* 3D Center Spine Crease */}
                <div className={styles.bookSpineCrease} />

                {/* Left Page */}
                {renderKhataPage({
                  pageList: leftRecords,
                  pageNumber: leftPageNum,
                  isLeftPage: true,
                  isSinglePage: false
                })}

                {/* Right Page */}
                {renderKhataPage({
                  pageList: rightRecords,
                  pageNumber: rightPageNum,
                  isLeftPage: false,
                  isSinglePage: false
                })}
              </div>
            ) : (
              <div className={styles.singlePageContainer}>
                {renderKhataPage({
                  pageList: singleRecords,
                  pageNumber: activeSinglePage,
                  isLeftPage: false,
                  isSinglePage: true
                })}
              </div>
            )}

            {/* Physical Khata Book Bottom Navigation */}
            {filteredRecords.length > 0 && (
              <div className={styles.bookNavFooter}>
                <div className={styles.navBtnGroup}>
                  <button
                    type="button"
                    className={styles.navPageBtn}
                    onClick={handleFirstPage}
                    disabled={isTwoPage ? currentSpread === 0 : currentBookPage === 1}
                    title="First Page"
                  >
                    <ChevronsLeft size={14} />
                    <span>First</span>
                  </button>
                  <button
                    type="button"
                    className={styles.navPageBtn}
                    onClick={handlePrevPage}
                    disabled={isTwoPage ? currentSpread === 0 : currentBookPage === 1}
                  >
                    <ChevronLeft size={14} />
                    <span>Previous Page</span>
                  </button>
                </div>

                <div className={styles.pageIndicatorPill}>
                  {isTwoPage
                    ? `Pages ${leftPageNum} - ${Math.min(rightPageNum, totalBookPages)} of ${totalBookPages}`
                    : `Page ${activeSinglePage} of ${totalBookPages}`}
                  <span style={{ opacity: 0.85, marginLeft: '8px', fontSize: '11.5px' }}>
                    ({filteredRecords.length} Total Entries)
                  </span>
                </div>

                <div className={styles.navBtnGroup}>
                  <button
                    type="button"
                    className={styles.navPageBtn}
                    onClick={handleNextPage}
                    disabled={isTwoPage ? (currentSpread + 1) * 2 >= totalBookPages : currentBookPage >= totalBookPages}
                  >
                    <span>Next Page</span>
                    <ChevronRight size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.navPageBtn}
                    onClick={handleLastPage}
                    disabled={isTwoPage ? (currentSpread + 1) * 2 >= totalBookPages : currentBookPage >= totalBookPages}
                    title="Last Page"
                  >
                    <span>Last</span>
                    <ChevronsRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* RENDER VIEW 2: STANDARD SPREADSHEET TABLE */
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar}>
            <div>
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>
                Vehicle Khata Trips ({filteredRecords.length} Trip Entries)
              </strong>
              <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginLeft: '10px' }}>
                * Pre-filled values are locked. Empty dashed cells can be edited inline.
              </span>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Loading Date</th>
                  <th>Unloading Date</th>
                  <th>Plant (FROM)</th>
                  <th>RO / Outlet (TO)</th>
                  <th>RTKM</th>
                  <th>HSD Req.</th>
                  <th>HSD Given</th>
                  <th>Toll Paid (₹)</th>
                  <th>Driver Advance (₹)</th>
                  <th>Freight Billed (₹)</th>
                  <th>Net Margin (₹)</th>
                  <th>Vehicle & OMC</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <TableLoaderRow colSpan={13} message="Loading Vehicle Khata trips..." />
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={13} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No trips found for selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((r, idx) => (
                    <tr key={r.id}>
                      <td>#{idx + 1}</td>
                      {/* Non-editable Loading Date */}
                      <td className={styles.lockedCell}>{r.loadingDate}</td>

                      {/* Unloading Date (Editable if empty or clickable) */}
                      <td>
                        {r.unloadingDate ? (
                          <span className={styles.lockedCell}>{r.unloadingDate}</span>
                        ) : (
                          <input
                            type="date"
                            className={styles.editableInput}
                            placeholder="Set Date"
                            onBlur={(e) => handleCellBlur(r.id, 'unloadingDate', e.target.value)}
                          />
                        )}
                      </td>

                      {/* Plant From (Locked) */}
                      <td className={styles.lockedCell}>{r.fromPlant}</td>

                      {/* RO To (Locked) */}
                      <td className={styles.lockedCell}>{r.toRo}</td>

                      {/* RTKM (Locked) */}
                      <td className={styles.lockedCell}><strong>{r.rtkm} km</strong></td>

                      {/* HSD Req (Locked) */}
                      <td className={styles.lockedCell}>{r.hsdReq} L</td>

                      {/* HSD Given (Locked) */}
                      <td className={styles.lockedCell}>
                        <span style={{ color: '#059669', fontWeight: '700' }}>{r.hsdGiven} L</span>
                      </td>

                      {/* Toll Paid (Editable if required) */}
                      <td>
                        <input
                          type="number"
                          defaultValue={r.tollPaid}
                          className={styles.editableInput}
                          onBlur={(e) => handleCellBlur(r.id, 'tollPaid', Number(e.target.value))}
                        />
                      </td>

                      {/* Driver Advance (Editable if required) */}
                      <td>
                        <input
                          type="number"
                          defaultValue={r.driverAdvance}
                          className={styles.editableInput}
                          onBlur={(e) => handleCellBlur(r.id, 'driverAdvance', Number(e.target.value))}
                        />
                      </td>

                      {/* Freight Billed (Locked) */}
                      <td className={styles.lockedCell} style={{ color: '#0284c7', fontWeight: '800' }}>
                        ₹ {r.freightBilled.toLocaleString('en-IN')}
                      </td>

                      {/* Net Margin (Locked) */}
                      <td className={styles.lockedCell} style={{ color: r.netOperating >= 0 ? '#15803d' : '#b91c1c', fontWeight: '800' }}>
                        ₹ {r.netOperating.toLocaleString('en-IN')}
                      </td>

                      {/* Vehicle */}
                      <td>
                        <span style={{ fontWeight: '700', color: '#334155' }}>{r.ttNumber}</span>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{r.company}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Actual Freight Calculator Modal */}
      {isCalcModalOpen && (
        <FreightCalcModal
          isOpen={isCalcModalOpen}
          onClose={() => setIsCalcModalOpen(false)}
        />
      )}
    </div>
  );
};
