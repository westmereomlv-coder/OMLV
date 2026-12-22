import React, { useState, useRef } from 'react';
import styles from './ExcelImportModal.module.css';
import { excelHelper } from './excelHelper';
import {
  Upload,
  X,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle,
  Plus,
  Trash2,
  Edit3,
  Loader2,
  Database,
  FileDown,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export const ExcelImportModal = ({
  isOpen,
  onClose,
  title = 'Import Excel Sheet',
  onImport,
  targetContext = null, // optional additional context like selected TT
  requireTT = false,
  ttList = [],
  requireCompanySelection = false,
  companiesList = [],
  subCompaniesList = [],
  onDownloadSample = null
}) => {
  const [file, setFile] = useState(null);
  const [selectedTTId, setSelectedTTId] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [selectedSubCompanyId, setSelectedSubCompanyId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rowStatusMap, setRowStatusMap] = useState({}); // { [rowIdx]: { status: 'imported' | 'error', error?: string } }
  const [parsedData, setParsedData] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showErrorsList, setShowErrorsList] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setErrorMsg('');
    setImportResult(null);
    setFile(selectedFile);
    setIsProcessing(true);

    try {
      const parsed = await excelHelper.parseFile(selectedFile);
      if (parsed.rows.length === 0) {
        throw new Error('The uploaded Excel file contains no data rows.');
      }
      setParsedData({
        sheetName: parsed.sheetName,
        headers: [...parsed.headers],
        rows: parsed.rows.map(row => ({ ...row }))
      });
    } catch (err) {
      setErrorMsg(err.message);
      setParsedData(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCellChange = (rowIndex, headerKey, value) => {
    setParsedData(prev => {
      if (!prev) return prev;
      const updatedRows = [...prev.rows];
      updatedRows[rowIndex] = {
        ...updatedRows[rowIndex],
        [headerKey]: value
      };
      return {
        ...prev,
        rows: updatedRows
      };
    });
  };

  const handleDeleteRow = (rowIndex) => {
    setParsedData(prev => {
      if (!prev) return prev;
      const updatedRows = prev.rows.filter((_, idx) => idx !== rowIndex);
      return {
        ...prev,
        rows: updatedRows
      };
    });
    setRowStatusMap(prev => {
      if (!prev || Object.keys(prev).length === 0) return prev;
      const next = {};
      Object.keys(prev).forEach(k => {
        const idx = Number(k);
        if (idx < rowIndex) next[idx] = prev[idx];
        else if (idx > rowIndex) next[idx - 1] = prev[idx];
      });
      return next;
    });
  };

  const handleAddRow = () => {
    setParsedData(prev => {
      if (!prev) return prev;
      const newRow = {};
      prev.headers.forEach(h => {
        newRow[h] = '';
      });
      return {
        ...prev,
        rows: [newRow, ...prev.rows]
      };
    });
  };

  const failedRowIndices = Object.keys(rowStatusMap)
    .map(Number)
    .filter(idx => rowStatusMap[idx]?.status === 'error' && idx < (parsedData?.rows?.length || 0))
    .sort((a, b) => a - b);
  const hasRowErrors = Boolean(importResult && failedRowIndices.length > 0);

  const runImportForIndices = async (targetIndices = null) => {
    if (!parsedData || !onImport) return;

    if (requireTT && !selectedTTId) {
      setErrorMsg('Please select a Tanker Truck (TT No) before importing toll data.');
      return;
    }

    const indicesToRun = targetIndices || parsedData.rows.map((_, i) => i);
    const rowsToSend = indicesToRun.map(i => parsedData.rows[i]);
    if (rowsToSend.length === 0) return;

    setIsProcessing(true);
    setErrorMsg('');

    try {
      const selComp = companiesList.find((c) => c.id === selectedCompanyId);
      const selSub = subCompaniesList.find((s) => s.id === selectedSubCompanyId);
      const result = await onImport(
        rowsToSend,
        file ? file.name : 'import.xlsx',
        selectedTTId || targetContext,
        {
          fromDate,
          toDate,
          defaultCompanyId: selComp?.id || '',
          defaultCompanyName: selComp?.name || '',
          defaultCompanyCode: selComp?.code || '',
          defaultSubCompanyId: selSub?.id || '',
          defaultSubCompanyName: selSub?.name || ''
        }
      );

      const nextStatusMap = targetIndices ? { ...rowStatusMap } : {};
      const errMap = new Map();
      (result?.errors || []).forEach((errItem, eIdx) => {
        const relIdx = typeof errItem.row === 'number' ? errItem.row - 2 : eIdx;
        if (relIdx >= 0 && relIdx < indicesToRun.length) {
          errMap.set(indicesToRun[relIdx], errItem.error || errItem.message || String(errItem));
        }
      });

      indicesToRun.forEach(origIdx => {
        if (errMap.has(origIdx)) {
          nextStatusMap[origIdx] = { status: 'error', error: errMap.get(origIdx) };
        } else {
          nextStatusMap[origIdx] = { status: 'imported' };
        }
      });

      setRowStatusMap(nextStatusMap);
      setImportResult(result);
    } catch (err) {
      setErrorMsg(err.message || 'Import failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmImport = async () => {
    await runImportForIndices(null);
  };

  const handleRetryFailed = async () => {
    await runImportForIndices(failedRowIndices);
  };

  const handleReset = () => {
    setFile(null);
    setParsedData(null);
    setErrorMsg('');
    setImportResult(null);
    setRowStatusMap({});
    setSelectedTTId('');
    setFromDate('');
    setToDate('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className={styles.overlay} style={isFullScreen ? { padding: 0 } : undefined}>
      <div
        className={styles.modal}
        style={isFullScreen ? {
          width: '100vw',
          height: '100vh',
          maxWidth: '100vw',
          maxHeight: '100vh',
          borderRadius: 0
        } : undefined}
      >
        {/* Full-Modal Uploading Loader Overlay */}
        {isProcessing && (
          <div className={styles.loadingOverlay}>
            <div className={styles.loadingCard}>
              <div className={styles.spinnerWrapper}>
                <Loader2 size={44} className={styles.spinner} />
                <Database size={20} className={styles.innerDbIcon} />
              </div>
              <div className={styles.loadingTitle}>Uploading Data to Database</div>
              <div className={styles.loadingDesc}>
                Saving and synchronizing records with backend collections... Please wait a moment.
              </div>
              <div className={styles.loadingBar}>
                <div className={styles.loadingBarProgress}></div>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileSpreadsheet size={22} style={{ color: 'var(--primary)' }} />
            <div>
              <h2 className={styles.title}>{title}</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Upload .xlsx, edit preview data directly, then import to database
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {onDownloadSample && !isProcessing && (
              <button
                type="button"
                className={styles.btnHeaderSample}
                onClick={onDownloadSample}
                title="Download formatted sample Excel sheet"
              >
                <FileDown size={14} />
                <span>Sample Excel</span>
              </button>
            )}
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => setIsFullScreen((v) => !v)}
              title={isFullScreen ? 'Exit full screen' : 'Expand to full screen'}
            >
              {isFullScreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              disabled={isProcessing}
              title="Close modal"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {errorMsg && (
            <div className={styles.errorAlert}>
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Default Company & Sub-Company Fallback for TT Master Import */}
          {requireCompanySelection && (
            <div className={styles.ttSelectCard} style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', marginBottom: '6px', color: 'var(--text-primary)' }}>
                Default Company &amp; Sub-Company (Used if blank in Excel)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <select
                  value={selectedCompanyId}
                  onChange={(e) => {
                    setSelectedCompanyId(e.target.value);
                    setSelectedSubCompanyId('');
                  }}
                  className={styles.ttSelectDropdown}
                  disabled={isProcessing}
                >
                  <option value="">-- Select Default Company (Optional) --</option>
                  {companiesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSubCompanyId}
                  onChange={(e) => setSelectedSubCompanyId(e.target.value)}
                  className={styles.ttSelectDropdown}
                  disabled={isProcessing}
                >
                  <option value="">-- Select Default Sub-Company (Optional) --</option>
                  {subCompaniesList
                    .filter((s) => !selectedCompanyId || s.companyId === selectedCompanyId || !s.companyId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {/* Note 9: TT Selector and Statement Period (From Date / To Date) for Toll Master */}
          {requireTT && (
            <div className={styles.ttSelectCard}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', marginBottom: '6px', color: 'var(--text-primary)' }}>
                Step 1: Select Tanker Truck (TT No) *
              </label>
              <select
                value={selectedTTId}
                onChange={(e) => setSelectedTTId(e.target.value)}
                className={styles.ttSelectDropdown}
                required
                disabled={isProcessing}
              >
                <option value="">-- Choose TT No. (e.g. BHU077) --</option>
                {ttList.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.ttNumber || t.id} — {t.manufacturer || 'Tanker'} ({t.capacityKL || 20} KL{t.wheels ? ` • ${t.wheels} Wheels` : ''}) - {t.companyName || 'Fleet'}
                  </option>
                ))}
              </select>

              {/* Statement / Toll Period: From Date & To Date */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px', color: 'var(--text-secondary)' }}>
                    From Date (Statement Period)
                  </label>
                  <input
                    type="date"
                    className={styles.ttSelectDropdown}
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    disabled={isProcessing}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px', color: 'var(--text-secondary)' }}>
                    To Date (Statement Period)
                  </label>
                  <input
                    type="date"
                    className={styles.ttSelectDropdown}
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    disabled={isProcessing}
                  />
                </div>
              </div>

              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                Per Note 9: Toll Excel format must have columns: <code>Date & Time</code>, <code>Description</code>, <code>Debit Amt</code>.
              </div>
            </div>
          )}

          {/* Success / Issue summary message */}
          {importResult && (
            <div
              className={styles.successAlert}
              style={importResult.imported === 0 && importResult.skipped > 0 ? {
                background: '#fffbeb',
                borderColor: '#fcd34d',
                color: '#92400e'
              } : undefined}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', marginBottom: '6px' }}>
                {importResult.imported === 0 && importResult.skipped > 0 ? (
                  <AlertCircle size={20} style={{ color: '#d97706' }} />
                ) : (
                  <CheckCircle size={20} />
                )}
                <span>
                  {importResult.imported === 0 && importResult.skipped > 0
                    ? 'Import Completed — All Rows Skipped'
                    : (importResult.skipped > 0 ? 'Import Completed with Skipped Rows' : 'Import Completed Successfully!')}
                </span>
              </div>
              <div style={{ fontSize: '13px', lineHeight: '1.5' }}>
                Total Records: <strong>{importResult.totalRows}</strong> | Imported: <strong style={{ color: '#059669' }}>{importResult.imported}</strong> | Skipped: <strong style={{ color: importResult.skipped > 0 ? '#dc2626' : 'inherit' }}>{importResult.skipped}</strong> {importResult.duplicateRows ? `| Duplicates: ${importResult.duplicateRows}` : ''}
              </div>
              {importResult.errors && importResult.errors.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setShowErrorsList((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid #fca5a5',
                      background: 'var(--bg-surface)',
                      color: '#b91c1c',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    <span>
                      {showErrorsList ? 'Hide' : 'Show'} {importResult.errors.length} Row Issue(s)
                    </span>
                    {showErrorsList ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {showErrorsList && (
                    <div style={{
                      marginTop: '8px',
                      padding: '10px 12px',
                      background: 'var(--bg-surface)',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      maxHeight: isFullScreen ? '240px' : '150px',
                      overflowY: 'auto'
                    }}>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: 'var(--danger, #b91c1c)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {importResult.errors.map((errItem, idx) => (
                          <li key={idx}>
                            <strong>Row {errItem.row || idx + 1}{errItem.name ? ` (${errItem.name})` : ''}:</strong>{' '}
                            {errItem.error || errItem.message || String(errItem)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {!file ? (
            <div
              className={styles.dropzone}
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
            >
              <div className={styles.uploadIconCircle}>
                <Upload size={32} style={{ color: 'var(--primary)' }} />
              </div>
              <span className={styles.dropzoneText}>Click or drag to select Excel sheet (.xlsx, .xls, .csv)</span>
              <span className={styles.dropzoneSub}>Parses columns, allows inline spreadsheet editing, and prevents duplicates</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              {onDownloadSample && (
                <div
                  className={styles.dropzoneSampleBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadSample();
                  }}
                  title="Download standard template file (.xlsx)"
                >
                  <FileDown size={14} />
                  <span>Download Sample Format (.xlsx)</span>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* File Info Card */}
              <div className={styles.fileCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div className={styles.fileIconBadge}>
                    <FileSpreadsheet size={22} style={{ color: 'var(--success)' }} />
                  </div>
                  <div>
                    <span className={styles.fileName}>{file.name}</span>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {(file.size / 1024).toFixed(1)} KB • {parsedData ? `${parsedData.rows.length} rows detected` : 'Parsing sheet...'}
                    </div>
                  </div>
                </div>
                {!isProcessing && !importResult && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className={styles.btnChangeFile}
                  >
                    Change File
                  </button>
                )}
              </div>

              {/* Summary Stats Badges */}
              {parsedData && (
                <div className={styles.summaryRow}>
                  <div className={styles.summaryBox}>
                    <div className={styles.summaryVal}>{parsedData.rows.length}</div>
                    <div className={styles.summaryLbl}>Total Rows</div>
                  </div>
                  <div className={styles.summaryBox}>
                    <div className={styles.summaryVal} style={{ color: 'var(--primary)' }}>{parsedData.headers.length}</div>
                    <div className={styles.summaryLbl}>Columns</div>
                  </div>
                  <div className={styles.summaryBox}>
                    <div className={styles.summaryVal} style={{ color: 'var(--success)' }}>{parsedData.rows.length}</div>
                    <div className={styles.summaryLbl}>Ready to Import</div>
                  </div>
                  <div className={styles.summaryBox}>
                    <div className={styles.summaryVal} style={{ color: 'var(--warning)' }}>Editable</div>
                    <div className={styles.summaryLbl}>Spreadsheet Grid</div>
                  </div>
                </div>
              )}

              {/* Action Controls Above Spreadsheet Grid */}
              {parsedData && parsedData.rows.length > 0 && (!importResult || hasRowErrors) && (
                <div className={styles.tableControls}>
                  <div className={styles.tableHint}>
                    <Edit3 size={15} style={{ color: hasRowErrors ? '#dc2626' : 'var(--primary)' }} />
                    <span>
                      {hasRowErrors ? (
                        <>
                          <strong style={{ color: '#b91c1c' }}>Fix Highlighted Rows:</strong> Edit the light-red rows below (or remove unwanted rows) and click <strong>Retry Failed Row(s)</strong> to import them.
                        </>
                      ) : (
                        <>
                          <strong>Editable Grid:</strong> Click and edit any cell directly. Changes will be saved to the database on import.
                        </>
                      )}
                    </span>
                  </div>
                  {!importResult && (
                    <button
                      type="button"
                      className={styles.btnAddRow}
                      onClick={handleAddRow}
                      disabled={isProcessing}
                      title="Add a blank row at top"
                    >
                      <Plus size={14} />
                      <span>Add Row</span>
                    </button>
                  )}
                </div>
              )}

              {/* Data Preview Table with Full 2D Scrolling and Sticky Headers */}
              {parsedData && parsedData.rows.length > 0 && (
                <div className={styles.previewWrapper}>
                  <table className={styles.previewTable}>
                    <thead>
                      <tr>
                        <th className={styles.stickyColHeader}>#</th>
                        {(!importResult || hasRowErrors) && <th className={styles.stickyActionHeader}>Action</th>}
                        {importResult && <th style={{ minWidth: '220px', background: '#f8fafc', color: '#334155' }}>Import Status / Issue</th>}
                        {parsedData.headers.map((h, i) => (
                          <th key={i}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {parsedData.rows.map((row, idx) => {
                        const rowMeta = rowStatusMap[idx];
                        const isErrorRow = rowMeta?.status === 'error';
                        const isImportedRow = rowMeta?.status === 'imported';
                        const canEditRow = !importResult || isErrorRow;

                        return (
                          <tr
                            key={idx}
                            style={isErrorRow ? {
                              background: '#fef2f2',
                              boxShadow: 'inset 3px 0 0 #ef4444'
                            } : isImportedRow ? {
                              background: '#f0fdf4',
                              opacity: 0.85
                            } : undefined}
                          >
                            <td
                              className={styles.stickyColCell}
                              style={isErrorRow ? { background: '#fee2e2', color: '#991b1b', fontWeight: 700 } : isImportedRow ? { background: '#dcfce7', color: '#166534' } : undefined}
                            >
                              {idx + 1}
                            </td>
                            {(!importResult || hasRowErrors) && (
                              <td
                                className={styles.stickyActionCell}
                                style={isErrorRow ? { background: '#fee2e2' } : isImportedRow ? { background: '#dcfce7' } : undefined}
                              >
                                {canEditRow ? (
                                  <button
                                    type="button"
                                    className={styles.rowDeleteBtn}
                                    onClick={() => handleDeleteRow(idx)}
                                    disabled={isProcessing}
                                    title="Remove row from import"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                ) : (
                                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>✓</span>
                                )}
                              </td>
                            )}
                            {importResult && (
                              <td style={{ padding: '6px 10px', fontSize: '11.5px', borderBottom: '1px solid var(--border-color)', whiteSpace: 'normal', minWidth: '220px' }}>
                                {isErrorRow ? (
                                  <span style={{ color: '#b91c1c', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <AlertCircle size={13} style={{ flexShrink: 0 }} />
                                    <span>{rowMeta.error}</span>
                                  </span>
                                ) : isImportedRow ? (
                                  <span style={{ color: '#15803d', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <CheckCircle size={13} /> Imported
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>Pending</span>
                                )}
                              </td>
                            )}
                            {parsedData.headers.map((h, i) => (
                              <td key={i} className={styles.cellTd}>
                                {canEditRow ? (
                                  <input
                                    type="text"
                                    className={styles.cellInput}
                                    style={isErrorRow ? { background: '#ffffff', borderColor: '#fca5a5' } : undefined}
                                    value={row[h] !== undefined && row[h] !== null ? String(row[h]) : ''}
                                    onChange={(e) => handleCellChange(idx, h, e.target.value)}
                                    disabled={isProcessing}
                                    placeholder="—"
                                  />
                                ) : (
                                  <span className={styles.staticCellVal}>
                                    {row[h] !== undefined && row[h] !== null ? String(row[h]) : '—'}
                                  </span>
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {parsedData?.rows?.length > 0 && (() => {
                const totalAmt = parsedData.rows.reduce((sum, r) => {
                  const val = r['Amount'] ?? r['amount'] ?? r['Toll Amount'] ?? r['Fare'] ?? r['Amount (₹)'] ?? r['Debit'] ?? 0;
                  const num = Number(String(val).replace(/[^\d.-]/g, ''));
                  return sum + (Number.isFinite(num) ? num : 0);
                }, 0);
                return (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '6px', padding: '10px 14px', marginTop: '10px' }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0369a1' }}>
                      No. of Tolls / Rows: <strong>{parsedData.rows.length}</strong>
                      {selectedTTId ? ` • TT: ${selectedTTId}` : ''}
                      {fromDate || toDate ? ` • ${fromDate || '...'} to ${toDate || '...'}` : ''}
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#059669' }}>
                      Total Amount: ₹ {totalAmt.toLocaleString('en-IN')}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.btnCancel}
            onClick={onClose}
            disabled={isProcessing}
          >
            {importResult ? 'Close' : 'Cancel'}
          </button>
          {!importResult && file && parsedData && (
            <button
              type="button"
              className={styles.btnImport}
              disabled={isProcessing || parsedData.rows.length === 0}
              onClick={handleConfirmImport}
            >
              {isProcessing ? (
                <>
                  <Loader2 size={16} className={styles.btnSpinner} />
                  <span>Importing Data...</span>
                </>
              ) : (
                <>
                  <Database size={16} />
                  <span>Import {parsedData.rows.length} Records to DB</span>
                </>
              )}
            </button>
          )}
          {hasRowErrors && (
            <button
              type="button"
              className={styles.btnImport}
              style={{ background: '#dc2626', borderColor: '#dc2626' }}
              disabled={isProcessing || failedRowIndices.length === 0}
              onClick={handleRetryFailed}
            >
              {isProcessing ? (
                <>
                  <Loader2 size={16} className={styles.btnSpinner} />
                  <span>Retrying Failed Rows...</span>
                </>
              ) : (
                <>
                  <Database size={16} />
                  <span>Retry {failedRowIndices.length} Failed Row(s)</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
