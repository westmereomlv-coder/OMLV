import React, { useState, useEffect, useMemo } from 'react';
import styles from './TTDocumentsViews.module.css';
import {
  ttDocumentService,
  TT_DOCUMENT_TYPES,
  normalizeTTKey,
  getExpiryStatus
} from '../../services/ttDocumentService';
import { ttService } from '../../services/ttService';
import { readDocumentFile } from '../../utils/documentFileHelper';
import {
  FolderOpen,
  FileText,
  Upload,
  Eye,
  Download,
  Trash2,
  ArrowLeft,
  Search,
  RefreshCw,
  Edit2,
  Plus,
  X,
  CheckCircle2,
  Hash
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

const SPINE_THEMES = [
  styles.spineBlue,
  styles.spineGreen,
  styles.spineMaroon,
  styles.spinePurple,
  styles.spineSlate
];

export const TTVaultView = ({ currentUser, initialTT = '' }) => {
  const [tts, setTts] = useState([]);
  const [binders, setBinders] = useState([]);
  const [papers, setPapers] = useState([]);
  const [docs, setDocs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [fileStatusFilter, setFileStatusFilter] = useState('ALL'); // 'ALL' | 'COMPLETE' | 'PARTIAL' | 'EMPTY'
  const [sortBy, setSortBy] = useState('TT_ASC'); // 'TT_ASC' | 'HADDI_ASC' | 'DOCS_DESC' | 'DOCS_ASC' | 'COMP_ASC'
  const [openBinderTT, setOpenBinderTT] = useState(initialTT ? normalizeTTKey(initialTT) : '');

  // Edit Haddi File Number Modal
  const [editingBinder, setEditingBinder] = useState(null);
  const [haddiInput, setHaddiInput] = useState('');
  const [shelfInput, setShelfInput] = useState('');
  const [isSavingBinder, setIsSavingBinder] = useState(false);
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  // Upload / Replace Paper Modal (Supports Standard 9 Papers + Custom Paper)
  const [uploadTarget, setUploadTarget] = useState(null); // { ttNumber, docTypeKey, docTypeLabel, isCustom }
  const [paperForm, setPaperForm] = useState({
    docTypeLabel: '',
    docNumber: '',
    validFrom: '',
    validTo: '',
    remarks: '',
    fileObj: null
  });
  const [isSavingPaper, setIsSavingPaper] = useState(false);

  // PDF / Image Preview Lightbox
  const [previewPaper, setPreviewPaper] = useState(null);

  useEffect(() => {
    if (initialTT) setOpenBinderTT(normalizeTTKey(initialTT));
  }, [initialTT]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ttList, binderList, paperList, docList] = await Promise.all([
        ttService.listTTs({}, false),
        ttDocumentService.listVaultBinders(),
        ttDocumentService.listVaultPapers(),
        ttDocumentService.listDocuments()
      ]);
      const activeTTs = (ttList || [])
        .filter((t) => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap')
        .sort((a, b) => (a.ttNumber || '').localeCompare(b.ttNumber || ''));
      setTts(activeTTs);
      setBinders(binderList || []);
      setPapers(paperList || []);
      setDocs(docList || []);
    } catch (err) {
      console.error('TT Vault load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const binderShelf = useMemo(() => {
    return tts.map((t, index) => {
      const cleanTT = normalizeTTKey(t.ttNumber || t.id);
      const meta = binders.find((b) => normalizeTTKey(b.ttNumber) === cleanTT) || null;
      const ttPapers = papers.filter((p) => normalizeTTKey(p.ttNumber) === cleanTT);
      const ttDocRow = docs.find((d) => normalizeTTKey(d.ttNumber) === cleanTT) || null;
      const defaultHaddi = `FILE-${String(index + 1).padStart(2, '0')}`;
      return {
        ttId: t.id,
        ttNumber: t.ttNumber || cleanTT,
        companyName: t.companyName || t.company || '-',
        subCompanyName: t.subCompanyName || t.subCompany || '',
        driverName: t.driverName || '-',
        haddiNumber: meta?.haddiNumber || defaultHaddi,
        shelfLocation: meta?.shelfLocation || '',
        papers: ttPapers,
        ttDocRow,
        spineClass: SPINE_THEMES[index % SPINE_THEMES.length]
      };
    });
  }, [tts, binders, papers, docs]);

  const availableCompanies = useMemo(() => {
    const names = new Set();
    binderShelf.forEach((b) => {
      if (b.companyName && b.companyName.trim()) names.add(b.companyName.trim());
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [binderShelf]);

  const filteredShelf = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = binderShelf.filter((b) => {
      if (companyFilter !== 'ALL' && (b.companyName || '').trim() !== companyFilter) return false;
      const stdCount = TT_DOCUMENT_TYPES.filter((dt) => b.papers.some((p) => p.docTypeKey === dt.key)).length;
      if (fileStatusFilter === 'COMPLETE' && stdCount < TT_DOCUMENT_TYPES.length) return false;
      if (fileStatusFilter === 'PARTIAL' && (stdCount === 0 || stdCount >= TT_DOCUMENT_TYPES.length)) return false;
      if (fileStatusFilter === 'EMPTY' && b.papers.length > 0) return false;
      if (q) {
        return `${b.ttNumber} ${b.haddiNumber} ${b.companyName} ${b.subCompanyName} ${b.driverName} ${b.shelfLocation}`.toLowerCase().includes(q);
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'HADDI_ASC') {
        return String(a.haddiNumber || 'ZZZ').localeCompare(String(b.haddiNumber || 'ZZZ'), undefined, { numeric: true });
      }
      if (sortBy === 'DOCS_DESC') return b.papers.length - a.papers.length;
      if (sortBy === 'DOCS_ASC') return a.papers.length - b.papers.length;
      if (sortBy === 'COMP_ASC') return String(a.companyName || '').localeCompare(String(b.companyName || ''));
      return String(a.ttNumber || '').localeCompare(String(b.ttNumber || ''));
    });
    return sorted;
  }, [binderShelf, searchTerm, companyFilter, fileStatusFilter, sortBy]);

  const activeBinder = useMemo(() => {
    if (!openBinderTT) return null;
    const clean = normalizeTTKey(openBinderTT);
    return binderShelf.find((b) => normalizeTTKey(b.ttNumber) === clean) || null;
  }, [binderShelf, openBinderTT]);

  const openHaddiModal = (binder, e) => {
    if (e) e.stopPropagation();
    setEditingBinder(binder);
    setHaddiInput(binder.haddiNumber || '');
    setShelfInput(binder.shelfLocation || '');
  };

  const handleSaveHaddi = async (e) => {
    e.preventDefault();
    if (!editingBinder) return;
    setIsSavingBinder(true);
    try {
      await ttDocumentService.saveBinderHaddiNumber({
        ttNumber: editingBinder.ttNumber,
        haddiNumber: haddiInput,
        shelfLocation: shelfInput
      });
      setEditingBinder(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to update Haddi File Number');
    } finally {
      setIsSavingBinder(false);
    }
  };

  const openUploadPaperModal = ({ ttNumber, docTypeKey, docTypeLabel, existingPaper = null, isCustom = false }) => {
    const docRecord = docs.find((d) => normalizeTTKey(d.ttNumber) === normalizeTTKey(ttNumber));
    setUploadTarget({ ttNumber, docTypeKey, docTypeLabel, isCustom, existingPaper });
    setPaperForm({
      docTypeLabel: isCustom ? '' : docTypeLabel,
      docNumber: existingPaper?.docNumber || '',
      validFrom: existingPaper?.validFrom || '',
      validTo: existingPaper?.validTo || (docRecord && docTypeKey ? docRecord[docTypeKey] || '' : ''),
      remarks: existingPaper?.remarks || '',
      fileObj: existingPaper
        ? {
            fileName: existingPaper.fileName,
            fileType: existingPaper.fileType,
            fileSize: existingPaper.fileSize,
            fileDataUrl: existingPaper.fileDataUrl
          }
        : null
    });
  };

  const handlePaperFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readDocumentFile(file);
      setPaperForm((prev) => ({ ...prev, fileObj: parsed }));
    } catch (err) {
      alert(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleSavePaper = async (e) => {
    e.preventDefault();
    if (!uploadTarget) return;
    if (!paperForm.fileObj?.fileDataUrl) {
      return alert('Please choose a PDF or Image document file.');
    }
    const label = uploadTarget.isCustom ? paperForm.docTypeLabel.trim() : uploadTarget.docTypeLabel;
    if (!label) return alert('Document / Paper Title is required.');

    const key = uploadTarget.isCustom
      ? `custom_${label.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString().slice(-4)}`
      : uploadTarget.docTypeKey;

    setIsSavingPaper(true);
    try {
      await ttDocumentService.saveVaultPaper({
        ttNumber: uploadTarget.ttNumber,
        docTypeKey: key,
        docTypeLabel: label,
        fileName: paperForm.fileObj.fileName,
        fileType: paperForm.fileObj.fileType,
        fileSize: paperForm.fileObj.fileSize,
        fileDataUrl: paperForm.fileObj.fileDataUrl,
        validFrom: paperForm.validFrom,
        validTo: paperForm.validTo,
        docNumber: paperForm.docNumber,
        remarks: paperForm.remarks,
        uploadedBy: currentUser?.name || currentUser?.userId || 'Admin'
      });
      setUploadTarget(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save paper in TT Vault');
    } finally {
      setIsSavingPaper(false);
    }
  };

  const handleDeletePaper = async (paper, e) => {
    if (e) e.stopPropagation();
    if (!paper?.id) {
      alert('Cannot delete: document record ID is missing.');
      return;
    }
    if (!window.confirm(`Remove "${paper.docTypeLabel || paper.fileName}" (${paper.fileName}) from ${paper.ttNumber}'s file?`)) return;
    try {
      await ttDocumentService.deleteVaultPaper(paper.id);
      await loadData();
    } catch (err) {
      console.error('Failed to delete vault paper:', err);
      alert(err?.message || 'Failed to delete file from TT Vault.');
    }
  };

  const totalPapersUploaded = papers.length;

  return (
    <div className={styles.docPage}>
      <div className="omlv-toolbar">
        {activeBinder && (
          <button type="button" className="omlv-btn" onClick={() => setOpenBinderTT('')}>
            <ArrowLeft size={15} />
            <span>All TT Files ({binderShelf.length})</span>
          </button>
        )}
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={loadData}>
          <RefreshCw size={15} />
          <span>Sync Vault</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="TT Vault — Summary"
        subtitle="Physical binder & scanned document counts"
      >
      {/* KPI Strip */}
      <div className={styles.kpiGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>TT File Binders (Haddi)</div>
            <div className={styles.kpiValue}>{binderShelf.length}</div>
            <div className={styles.kpiSub}>One indexed file per TT</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <FolderOpen size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Papers Filed</div>
            <div className={styles.kpiValue}>{totalPapersUploaded}</div>
            <div className={styles.kpiSub}>PDFs &amp; scanned copies in Vault</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <FileText size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Files With Docs Uploaded</div>
            <div className={styles.kpiValue}>{binderShelf.filter((b) => b.papers.length > 0).length}</div>
            <div className={styles.kpiSub}>Out of {binderShelf.length} TT Binders</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Standard Slots Per File</div>
            <div className={styles.kpiValue}>{TT_DOCUMENT_TYPES.length}+</div>
            <div className={styles.kpiSub}>Plus unlimited Custom Papers</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#f3e8ff', color: '#7e22ce' }}>
            <Hash size={20} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Mode 1: Shelf of Physical Haddi Binders OR Mode 2: Inside an Open TT File */}
      {!activeBinder ? (
        <div className={styles.panelCard}>
          <div className={styles.toolbar} style={{ flexWrap: 'wrap', gap: '10px' }}>
            <div className={styles.searchWrap}>
              <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search TT No, Haddi File No, Company, Shelf..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className={styles.searchInput}
                style={{ width: 'auto', minWidth: '150px', padding: '7px 10px' }}
                title="Filter by Company"
              >
                <option value="ALL">All Companies</option>
                {availableCompanies.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={fileStatusFilter}
                onChange={(e) => setFileStatusFilter(e.target.value)}
                className={styles.searchInput}
                style={{ width: 'auto', minWidth: '140px', padding: '7px 10px' }}
                title="Filter by File Status"
              >
                <option value="ALL">All File Status</option>
                <option value="COMPLETE">Complete (9/9 Docs)</option>
                <option value="PARTIAL">Partial (1–8 Docs)</option>
                <option value="EMPTY">Empty (0 Docs)</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className={styles.searchInput}
                style={{ width: 'auto', minWidth: '150px', padding: '7px 10px' }}
                title="Sort Files"
              >
                <option value="TT_ASC">Sort: TT No (A → Z)</option>
                <option value="HADDI_ASC">Sort: Haddi File No</option>
                <option value="DOCS_DESC">Sort: Most Docs First</option>
                <option value="DOCS_ASC">Sort: Fewest Docs First</option>
                <option value="COMP_ASC">Sort: Company (A → Z)</option>
              </select>
            </div>
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              Opening TT Vault File Shelf...
            </div>
          ) : filteredShelf.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              No TT file binders match your search.
            </div>
          ) : (
            <div className={styles.bindersGrid}>
              {filteredShelf.map((binder) => {
                const stdUploadedCount = TT_DOCUMENT_TYPES.filter((dt) =>
                  binder.papers.some((p) => p.docTypeKey === dt.key)
                ).length;

                return (
                  <div
                    key={binder.ttNumber}
                    className={styles.binderFileCard}
                    onClick={() => setOpenBinderTT(binder.ttNumber)}
                  >
                    {/* Left Haddi Spine with File Number */}
                    <div className={`${styles.haddiSpine} ${binder.spineClass}`}>
                      <div className={styles.haddiLabelTag}>
                        <span className={styles.haddiTitleTiny}>HADDI</span>
                        <span className={styles.haddiNumberBig}>{binder.haddiNumber}</span>
                      </div>
                      <div className={styles.binderRingHole} title="Binder Pull Ring" />
                      <span style={{ fontSize: '9.5px', fontWeight: '800', opacity: 0.9, letterSpacing: '0.5px' }}>
                        {binder.papers.length} DOCS
                      </span>
                    </div>

                    {/* Manila Cover & Printed Index Box */}
                    <div className={styles.binderCoverBody}>
                      <div>
                        <div className={styles.binderIndexBox}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <strong style={{ fontSize: '15px', color: 'var(--text-primary)' }}>{binder.ttNumber}</strong>
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              style={{ padding: '2px 7px', fontSize: '10.5px' }}
                              onClick={(e) => openHaddiModal(binder, e)}
                              title="Edit Haddi File Number"
                            >
                              <Edit2 size={10} />
                              <span>Haddi #</span>
                            </button>
                          </div>
                          <div style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {binder.companyName}{binder.subCompanyName ? ` • ${binder.subCompanyName}` : ''}
                          </div>
                          {binder.shelfLocation && (
                            <div style={{ fontSize: '10.5px', color: '#b45309', fontWeight: '700', marginTop: '2px' }}>
                              Shelf: {binder.shelfLocation}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Mini Papers Checklist inside file */}
                      <div className={styles.binderPapersPills}>
                        {TT_DOCUMENT_TYPES.slice(0, 6).map((dt) => {
                          const hasPaper = binder.papers.some((p) => p.docTypeKey === dt.key);
                          return (
                            <span
                              key={dt.key}
                              className={`${styles.paperMiniPill} ${hasPaper ? styles.paperPresent : styles.paperMissing}`}
                            >
                              {hasPaper ? '✓' : '○'} {dt.label.split(' ')[0]}
                            </span>
                          );
                        })}
                        {binder.papers.length > stdUploadedCount && (
                          <span className={`${styles.paperMiniPill} ${styles.paperPresent}`}>
                            +{binder.papers.length - stdUploadedCount} Extra
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', fontWeight: '700', color: '#1e3a8a' }}>
                        <span>{stdUploadedCount} / {TT_DOCUMENT_TYPES.length} Standard Filed</span>
                        <span>Open File &rarr;</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Mode 2: Inside Selected TT's Open Binder (Papers Inside the File) */
        <div className={styles.openBinderShell}>
          <div className={styles.openBinderHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button type="button" className={styles.ghostBtn} onClick={() => setOpenBinderTT('')}>
                <ArrowLeft size={14} />
                <span>Back to Shelf</span>
              </button>
              <span style={{
                padding: '6px 12px',
                borderRadius: '8px',
                background: '#1e3a8a',
                color: '#ffffff',
                fontWeight: '900',
                fontSize: '13px'
              }}>
                HADDI: {activeBinder.haddiNumber}
              </span>
              <div>
                <div style={{ fontSize: '17px', fontWeight: '800' }}>{activeBinder.ttNumber} File Papers</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {activeBinder.companyName}{activeBinder.subCompanyName ? ` • ${activeBinder.subCompanyName}` : ''} &bull; Driver: {activeBinder.driverName}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => openHaddiModal(activeBinder)}
              >
                <Edit2 size={13} />
                <span>Edit Haddi #</span>
              </button>
              <button
                type="button"
                className={styles.submitBtn}
                onClick={() =>
                  openUploadPaperModal({
                    ttNumber: activeBinder.ttNumber,
                    docTypeKey: '',
                    docTypeLabel: '',
                    isCustom: true
                  })
                }
              >
                <Plus size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                Add Custom Paper
              </button>
            </div>
          </div>

          <div className={styles.papersGrid}>
            {/* 9 Standard Document Paper Slots */}
            {TT_DOCUMENT_TYPES.map((dt, i) => {
              const uploaded = activeBinder.papers.find((p) => p.docTypeKey === dt.key) || null;
              const matrixExpiry = activeBinder.ttDocRow ? activeBinder.ttDocRow[dt.key] : '';
              const effectiveExpiry = uploaded?.validTo || matrixExpiry || '';
              const st = getExpiryStatus(effectiveExpiry);

              return (
                <div
                  key={dt.key}
                  className={`${styles.paperSheetCard} ${uploaded ? styles.paperSheetUploaded : ''}`}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#0284c7' }}>
                          PAPER #{String(i + 1).padStart(2, '0')}
                        </span>
                        <h4 style={{ margin: '2px 0 0', fontSize: '14.5px', fontWeight: '800' }}>{dt.label}</h4>
                      </div>
                      {effectiveExpiry && (
                        <span
                          className={`${styles.expiryBtnPill} ${
                            st.status === 'expired'
                              ? styles.statusExpired
                              : st.status === 'warning' || st.status === 'critical'
                                ? styles.statusWarning
                                : styles.statusValid
                          }`}
                        >
                          {effectiveExpiry}
                        </span>
                      )}
                    </div>

                    {uploaded ? (
                      <div style={{ marginTop: '10px', padding: '9px 10px', borderRadius: '8px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#166534', wordBreak: 'break-word' }}>
                          📄 {uploaded.fileName}
                        </div>
                        <div style={{ fontSize: '11px', color: '#15803d', marginTop: '3px' }}>
                          {uploaded.validFrom || uploaded.validTo ? `Validity: ${uploaded.validFrom || '?'} → ${uploaded.validTo || '?'}` : 'Uploaded PDF / Image'}
                          {uploaded.docNumber ? ` • Ref: ${uploaded.docNumber}` : ''}
                        </div>
                        {uploaded.remarks && (
                          <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '2px' }}>{uploaded.remarks}</div>
                        )}
                      </div>
                    ) : (
                      <div style={{ marginTop: '10px', padding: '14px 10px', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
                        No PDF or Image filed in this slot yet
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '6px' }}>
                    <button
                      type="button"
                      className={styles.renewBtn}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() =>
                        openUploadPaperModal({
                          ttNumber: activeBinder.ttNumber,
                          docTypeKey: dt.key,
                          docTypeLabel: dt.label,
                          existingPaper: uploaded,
                          isCustom: false
                        })
                      }
                    >
                      <Upload size={12} />
                      <span>{uploaded ? 'Replace File' : 'Upload PDF / Img'}</span>
                    </button>

                    {uploaded && (
                      <>
                        <button
                          type="button"
                          className={styles.ghostBtn}
                          onClick={() => setPreviewPaper(uploaded)}
                          title="View Document"
                        >
                          <Eye size={13} />
                        </button>
                        <a
                          href={uploaded.fileDataUrl}
                          download={uploaded.fileName}
                          className={styles.ghostBtn}
                          title="Download File"
                        >
                          <Download size={13} />
                        </a>
                        <button
                          type="button"
                          className={styles.ghostBtn}
                          style={{ color: '#dc2626' }}
                          onClick={(e) => handleDeletePaper(uploaded, e)}
                          title="Delete File"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Additional Custom Papers Inside Binder */}
            {activeBinder.papers
              .filter((p) => !TT_DOCUMENT_TYPES.some((dt) => dt.key === p.docTypeKey))
              .map((customPaper, idx) => (
                <div key={customPaper.id} className={`${styles.paperSheetCard} ${styles.paperSheetUploaded}`}>
                  <div>
                    <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#7e22ce' }}>
                      EXTRA PAPER #{TT_DOCUMENT_TYPES.length + idx + 1}
                    </span>
                    <h4 style={{ margin: '2px 0 0', fontSize: '14.5px', fontWeight: '800' }}>{customPaper.docTypeLabel}</h4>
                    <div style={{ marginTop: '10px', padding: '9px 10px', borderRadius: '8px', background: '#f5f3ff', border: '1px solid #ddd6fe' }}>
                      <div style={{ fontSize: '12px', fontWeight: '800', color: '#5b21b6', wordBreak: 'break-word' }}>
                        📄 {customPaper.fileName}
                      </div>
                      {customPaper.docNumber && (
                        <div style={{ fontSize: '11px', color: '#6d28d9', marginTop: '2px' }}>Ref: {customPaper.docNumber}</div>
                      )}
                      {customPaper.remarks && (
                        <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '2px' }}>{customPaper.remarks}</div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      onClick={() => setPreviewPaper(customPaper)}
                    >
                      <Eye size={13} />
                      <span>View</span>
                    </button>
                    <a href={customPaper.fileDataUrl} download={customPaper.fileName} className={styles.ghostBtn}>
                      <Download size={13} />
                    </a>
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      style={{ color: '#dc2626' }}
                      onClick={(e) => handleDeletePaper(customPaper, e)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Edit Haddi File Number Modal */}
      {editingBinder && (
        <div className={styles.modalBackdrop} onClick={() => setEditingBinder(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Set Haddi File No. — {editingBinder.ttNumber}</h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setEditingBinder(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveHaddi}>
              <div className={styles.modalBody}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Haddi / Binder Spine Number *</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. FILE-01 or HADDI-104"
                    value={haddiInput}
                    onChange={(e) => setHaddiInput(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Cupboard / Rack Shelf Location (Optional)</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. Office Cabinet A - Shelf 2"
                    value={shelfInput}
                    onChange={(e) => setShelfInput(e.target.value)}
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.ghostBtn} onClick={() => setEditingBinder(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSavingBinder}>
                  {isSavingBinder ? 'Saving...' : 'Save Haddi Number'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload / Replace Paper Modal */}
      {uploadTarget && (
        <div className={styles.modalBackdrop} onClick={() => setUploadTarget(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {uploadTarget.isCustom
                  ? `Add Custom Paper to ${uploadTarget.ttNumber} File`
                  : `${uploadTarget.existingPaper ? 'Replace' : 'Upload'} ${uploadTarget.docTypeLabel} — ${uploadTarget.ttNumber}`}
              </h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setUploadTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSavePaper}>
              <div className={styles.modalBody}>
                {uploadTarget.isCustom && (
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Paper / Document Title *</label>
                    <input
                      type="text"
                      className={styles.fieldInput}
                      placeholder="e.g. RC Book Copy / Toll Exemption / Driver Pass"
                      value={paperForm.docTypeLabel}
                      onChange={(e) => setPaperForm((prev) => ({ ...prev, docTypeLabel: e.target.value }))}
                      required
                    />
                  </div>
                )}

                <div className={styles.fileActionBox}>
                  <label className={styles.fieldLabel}>Choose PDF or Image Document *</label>
                  <input type="file" accept=".pdf,image/*" onChange={handlePaperFilePick} />
                  {paperForm.fileObj && (
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#059669' }}>
                      Selected File: {paperForm.fileObj.fileName}
                    </div>
                  )}
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Document / Policy Number (Optional)</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. POL-99182736"
                    value={paperForm.docNumber}
                    onChange={(e) => setPaperForm((prev) => ({ ...prev, docNumber: e.target.value }))}
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Valid From (Optional)</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={paperForm.validFrom}
                      onChange={(e) => setPaperForm((prev) => ({ ...prev, validFrom: e.target.value }))}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Valid Until (Syncs Expiry)</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={paperForm.validTo}
                      onChange={(e) => setPaperForm((prev) => ({ ...prev, validTo: e.target.value }))}
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Notes / Remarks</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="Optional binder notes"
                    value={paperForm.remarks}
                    onChange={(e) => setPaperForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.ghostBtn} onClick={() => setUploadTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSavingPaper}>
                  {isSavingPaper ? 'Uploading...' : 'Save Paper in TT File'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview PDF / Image Modal */}
      {previewPaper && (
        <div className={styles.modalBackdrop} onClick={() => setPreviewPaper(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '840px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>{previewPaper.docTypeLabel} — {previewPaper.ttNumber}</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{previewPaper.fileName}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <a href={previewPaper.fileDataUrl} download={previewPaper.fileName} className={styles.ghostBtn}>
                  <Download size={13} />
                  <span>Download</span>
                </a>
                <button type="button" className={styles.ghostBtn} onClick={() => setPreviewPaper(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className={styles.modalBody}>
              {String(previewPaper.fileType || '').includes('pdf') || String(previewPaper.fileName || '').toLowerCase().endsWith('.pdf') ? (
                <iframe
                  title={previewPaper.fileName}
                  src={previewPaper.fileDataUrl}
                  style={{ width: '100%', height: '72vh', border: '1px solid var(--border-color)', borderRadius: '10px' }}
                />
              ) : (
                <img
                  src={previewPaper.fileDataUrl}
                  alt={previewPaper.fileName}
                  style={{ width: '100%', maxHeight: '72vh', objectFit: 'contain', background: '#0f172a', borderRadius: '10px' }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
