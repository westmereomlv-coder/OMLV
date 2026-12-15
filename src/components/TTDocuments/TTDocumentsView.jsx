import React, { useState, useEffect, useMemo } from 'react';
import styles from './TTDocumentsViews.module.css';
import {
  ttDocumentService,
  TT_DOCUMENT_TYPES,
  normalizeTTKey,
  getExpiryStatus
} from '../../services/ttDocumentService';
import { ttService } from '../../services/ttService';
import { ledgerService } from '../../services/ledgerService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { readDocumentFile } from '../../utils/documentFileHelper';
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderOpen,
  History,
  Edit2,
  Trash2,
  X,
  Upload,
  Eye,
  Download
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

export const TTDocumentsView = ({
  currentUser,
  initialTab = 'list',
  onOpenVaultForTT
}) => {
  const [activeTab, setActiveTab] = useState(initialTab); // 'list' | 'renewals' | 'warnings'
  const [docs, setDocs] = useState([]);
  const [tts, setTts] = useState([]);
  const [renewals, setRenewals] = useState([]);
  const [vaultPapers, setVaultPapers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Add / Edit TT Document Modal (NO Insurance Premium & NO Tax Amount!)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [docForm, setDocForm] = useState({
    ttNumber: '',
    insuranceExpiry: '',
    fitnessExpiry: '',
    puccExpiry: '',
    statePermitExpiry: '',
    nationalPermitExpiry: '',
    explosiveExpiry: '',
    calibrationExpiry: '',
    safetyExpiry: '',
    quarterTaxExpiry: ''
  });
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  // Renew Document Modal
  const [renewModalTT, setRenewModalTT] = useState(null);
  const [renewForm, setRenewForm] = useState({
    ttNumber: '',
    documentTypeKey: 'insuranceExpiry',
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: '',
    amount: '',
    bankAccountId: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    paymentMode: 'NEFT / Online Portal',
    referenceNo: '',
    remarks: '',
    fileAction: 'keep', // 'keep' | 'replace'
    newFile: null
  });
  const [isSavingRenew, setIsSavingRenew] = useState(false);

  // Per-TT Renewal History Modal & Preview Modal
  const [historyTTNo, setHistoryTTNo] = useState('');
  const [previewPaper, setPreviewPaper] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [docList, ttList, renList, paperList, bankList] = await Promise.all([
        ttDocumentService.listDocuments(),
        ttService.listTTs({}, false),
        ttDocumentService.listRenewals(),
        ttDocumentService.listVaultPapers(),
        ledgerService.listCompanyAccounts().catch(() => [])
      ]);
      setDocs(docList || []);
      setTts((ttList || []).filter((t) => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap'));
      setRenewals(renList || []);
      setVaultPapers(paperList || []);
      setBankAccounts(bankList || []);
    } catch (err) {
      console.error('TT Documents load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const docRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return docs.filter((d) => {
      if (!q) return true;
      return `${d.ttNumber} ${d.companyName} ${d.subCompanyName}`.toLowerCase().includes(q);
    });
  }, [docs, searchTerm]);

  const warningItems = useMemo(() => {
    const alerts = [];
    docs.forEach((doc) => {
      TT_DOCUMENT_TYPES.forEach((dt) => {
        const dateVal = doc[dt.key];
        const info = getExpiryStatus(dateVal);
        if (info.status === 'expired' || info.status === 'critical' || info.status === 'warning') {
          alerts.push({
            ttNumber: doc.ttNumber,
            companyName: doc.companyName,
            docTypeKey: dt.key,
            docTypeLabel: dt.label,
            expiryDate: dateVal,
            ...info
          });
        }
      });
    });
    const q = searchTerm.trim().toLowerCase();
    return alerts
      .filter((a) => !q || `${a.ttNumber} ${a.docTypeLabel}`.toLowerCase().includes(q))
      .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999));
  }, [docs, searchTerm]);

  const filteredRenewals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return renewals.filter((r) => {
      if (!q) return true;
      return `${r.ttNumber} ${r.documentTypeLabel} ${r.bankName} ${r.accountNumber} ${r.referenceNo}`.toLowerCase().includes(q);
    });
  }, [renewals, searchTerm]);

  const stats = useMemo(() => {
    let expired = 0;
    let expiringSoon = 0;
    let compliant = 0;
    docs.forEach((doc) => {
      let hasExpired = false;
      let hasWarning = false;
      TT_DOCUMENT_TYPES.forEach((dt) => {
        const s = getExpiryStatus(doc[dt.key]).status;
        if (s === 'expired') hasExpired = true;
        else if (s === 'critical' || s === 'warning') hasWarning = true;
      });
      if (hasExpired) expired += 1;
      else if (hasWarning) expiringSoon += 1;
      else compliant += 1;
    });
    return {
      totalTTs: docs.length,
      expired,
      expiringSoon,
      compliant,
      totalRenewals: renewals.length
    };
  }, [docs, renewals]);

  const openCreateModal = (existing = null) => {
    setEditingDoc(existing);
    if (existing) {
      setDocForm({
        ttNumber: existing.ttNumber || '',
        insuranceExpiry: existing.insuranceExpiry || '',
        fitnessExpiry: existing.fitnessExpiry || '',
        puccExpiry: existing.puccExpiry || '',
        statePermitExpiry: existing.statePermitExpiry || '',
        nationalPermitExpiry: existing.nationalPermitExpiry || '',
        explosiveExpiry: existing.explosiveExpiry || '',
        calibrationExpiry: existing.calibrationExpiry || '',
        safetyExpiry: existing.safetyExpiry || '',
        quarterTaxExpiry: existing.quarterTaxExpiry || ''
      });
    } else {
      const firstUnadded = tts.find(
        (t) => !docs.some((d) => normalizeTTKey(d.ttNumber) === normalizeTTKey(t.ttNumber))
      );
      setDocForm({
        ttNumber: firstUnadded?.ttNumber || tts[0]?.ttNumber || '',
        insuranceExpiry: '',
        fitnessExpiry: '',
        puccExpiry: '',
        statePermitExpiry: '',
        nationalPermitExpiry: '',
        explosiveExpiry: '',
        calibrationExpiry: '',
        safetyExpiry: '',
        quarterTaxExpiry: ''
      });
    }
    setIsCreateModalOpen(true);
  };

  const handleSaveDoc = async (e) => {
    e.preventDefault();
    if (!docForm.ttNumber) return alert('Please select a TT No.');
    const matchedTT = tts.find((t) => normalizeTTKey(t.ttNumber) === normalizeTTKey(docForm.ttNumber));
    setIsSavingDoc(true);
    try {
      await ttDocumentService.upsertTTDocument({
        ...docForm,
        companyName: matchedTT?.companyName || matchedTT?.company || '',
        subCompanyName: matchedTT?.subCompanyName || matchedTT?.subCompany || '',
        updatedBy: currentUser?.name || currentUser?.userId || 'Admin'
      });
      setIsCreateModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save TT document record');
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleDeleteDoc = async (doc) => {
    if (!window.confirm(`Delete TT Document schedule for ${doc.ttNumber}?`)) return;
    await ttDocumentService.deleteTTDocument(doc.id);
    await loadData();
  };

  const openRenewModal = (ttNo, presetDocTypeKey = 'insuranceExpiry') => {
    const cleanTT = normalizeTTKey(ttNo || docs[0]?.ttNumber || tts[0]?.ttNumber || '');
    const firstBank = bankAccounts[0] || null;
    const today = new Date().toISOString().slice(0, 10);
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);

    const existingPaper = vaultPapers.find(
      (p) => normalizeTTKey(p.ttNumber) === cleanTT && p.docTypeKey === presetDocTypeKey
    );

    setRenewModalTT(cleanTT);
    setRenewForm({
      ttNumber: cleanTT,
      documentTypeKey: presetDocTypeKey,
      validFrom: today,
      validTo: nextYear.toISOString().slice(0, 10),
      amount: '',
      bankAccountId: firstBank?.id || '',
      bankName: firstBank?.bankName || firstBank?.name || '',
      accountNumber: firstBank?.accountNumber || firstBank?.accountNo || '',
      ifscCode: firstBank?.ifscCode || firstBank?.ifsc || '',
      paymentMode: 'NEFT / Online Portal',
      referenceNo: '',
      remarks: '',
      fileAction: existingPaper ? 'keep' : 'replace',
      newFile: null
    });
  };

  const currentVaultPaperForRenew = useMemo(() => {
    if (!renewModalTT) return null;
    return vaultPapers.find(
      (p) =>
        normalizeTTKey(p.ttNumber) === normalizeTTKey(renewForm.ttNumber) &&
        p.docTypeKey === renewForm.documentTypeKey
    ) || null;
  }, [vaultPapers, renewModalTT, renewForm.ttNumber, renewForm.documentTypeKey]);

  const handleRenewBankSelect = (bankId) => {
    if (!bankId || bankId === 'MANUAL') {
      setRenewForm((prev) => ({
        ...prev,
        bankAccountId: '',
        bankName: bankId === 'MANUAL' ? '' : prev.bankName,
        accountNumber: bankId === 'MANUAL' ? '' : prev.accountNumber,
        ifscCode: bankId === 'MANUAL' ? '' : prev.ifscCode
      }));
      return;
    }
    const matched = bankAccounts.find((b) => b.id === bankId || b.accountNumber === bankId);
    if (matched) {
      setRenewForm((prev) => ({
        ...prev,
        bankAccountId: matched.id || bankId,
        bankName: matched.bankName || matched.name || '',
        accountNumber: matched.accountNumber || matched.accountNo || '',
        ifscCode: matched.ifscCode || matched.ifsc || ''
      }));
    }
  };

  const handleRenewFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readDocumentFile(file);
      setRenewForm((prev) => ({ ...prev, fileAction: 'replace', newFile: parsed }));
    } catch (err) {
      alert(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveRenewal = async (e) => {
    e.preventDefault();
    setIsSavingRenew(true);
    try {
      const typeObj = TT_DOCUMENT_TYPES.find((d) => d.key === renewForm.documentTypeKey);
      await ttDocumentService.renewDocument({
        ttNumber: renewForm.ttNumber,
        documentTypeKey: renewForm.documentTypeKey,
        documentTypeLabel: typeObj?.label || renewForm.documentTypeKey,
        validFrom: renewForm.validFrom,
        validTo: renewForm.validTo,
        amount: Number(renewForm.amount || 0),
        bankAccountId: renewForm.bankAccountId,
        bankName: renewForm.bankName,
        accountNumber: renewForm.accountNumber,
        ifscCode: renewForm.ifscCode,
        paymentMode: renewForm.paymentMode,
        referenceNo: renewForm.referenceNo,
        remarks: renewForm.remarks,
        fileAction: renewForm.fileAction,
        newFile: renewForm.newFile,
        renewedBy: currentUser?.name || currentUser?.userId || 'Admin'
      });
      setRenewModalTT(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to renew TT document');
    } finally {
      setIsSavingRenew(false);
    }
  };

  const renderStatusPill = (doc, docType) => {
    const dateVal = doc[docType.key];
    const st = getExpiryStatus(dateVal);
    const cls =
      st.status === 'expired'
        ? styles.statusExpired
        : st.status === 'critical'
          ? styles.statusCritical
          : st.status === 'warning'
            ? styles.statusWarning
            : st.status === 'valid'
              ? styles.statusValid
              : styles.statusMissing;

    return (
      <button
        type="button"
        className={`${styles.expiryBtnPill} ${cls}`}
        onClick={() => openRenewModal(doc.ttNumber, docType.key)}
        title={`Click to Renew ${docType.label} for ${doc.ttNumber}`}
      >
        <span>{dateVal || 'Not Set'}</span>
        {dateVal && <span style={{ fontSize: '9.5px', opacity: 0.88 }}>{st.label}</span>}
      </button>
    );
  };

  const ttRenewalHistoryForModal = useMemo(() => {
    const target = historyTTNo || renewForm.ttNumber;
    if (!target) return [];
    return renewals.filter((r) => normalizeTTKey(r.ttNumber) === normalizeTTKey(target));
  }, [renewals, historyTTNo, renewForm.ttNumber]);

  return (
    <div className={styles.docPage}>
      <div className="omlv-toolbar">
        {onOpenVaultForTT && (
          <button type="button" className="omlv-btn" onClick={() => onOpenVaultForTT('')}>
            <FolderOpen size={15} />
            <span>Open TT Vault</span>
          </button>
        )}
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={() => openCreateModal(null)}>
          <Plus size={15} />
          <span>Add TT Document</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      {/* Right-Side More Details Drawer (KPIs) */}
      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="TT Documents — Summary"
        subtitle="Document compliance & renewal overview"
      >
      <div className={styles.kpiGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Monitored Tankers</div>
            <div className={styles.kpiValue}>{stats.totalTTs}</div>
            <div className={styles.kpiSub}>Active TT Document profiles</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <FileText size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Expired Certificates</div>
            <div className={styles.kpiValue} style={{ color: stats.expired > 0 ? '#dc2626' : undefined }}>{stats.expired}</div>
            <div className={styles.kpiSub}>Immediate renewal needed</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fef2f2', color: '#dc2626' }}>
            <AlertTriangle size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Expiring Within 30d</div>
            <div className={styles.kpiValue} style={{ color: stats.expiringSoon > 0 ? '#d97706' : undefined }}>{stats.expiringSoon}</div>
            <div className={styles.kpiSub}>Upcoming due dates</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fffbeb', color: '#d97706' }}>
            <Clock size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Renewal Entries Logged</div>
            <div className={styles.kpiValue}>{stats.totalRenewals}</div>
            <div className={styles.kpiSub}>Compliant TTs: {stats.compliant}</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Tabs */}
      <div className={styles.tabBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'list' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('list')}
        >
          <FileText size={15} />
          <span>TT Documents Matrix ({docs.length})</span>
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'renewals' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('renewals')}
        >
          <History size={15} />
          <span>Renewal History ({renewals.length})</span>
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'warnings' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('warnings')}
        >
          <AlertTriangle size={15} />
          <span>Expiry Warnings ({warningItems.length})</span>
        </button>
      </div>

      {/* Content Card */}
      <div className={styles.panelCard}>
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search TT No, Document Type, Paying Bank..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className={styles.renewBtn} onClick={() => openRenewModal(docs[0]?.ttNumber || tts[0]?.ttNumber || '', 'insuranceExpiry')}>
              <RefreshCw size={13} />
              <span>Quick Renew</span>
            </button>
            <button type="button" className={styles.ghostBtn} onClick={loadData}>
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {activeTab === 'list' && (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>TT No</th>
                  {TT_DOCUMENT_TYPES.map((dt) => (
                    <th key={dt.key}>{dt.label}</th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      Loading TT Documents...
                    </td>
                  </tr>
                ) : docRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No TT Document profiles added yet. Click <strong>+ Add TT Document</strong> to add one, then use <strong>Renew</strong> anytime.
                    </td>
                  </tr>
                ) : (
                  docRows.map((doc) => {
                    const ttRenewCount = renewals.filter(
                      (r) => normalizeTTKey(r.ttNumber) === normalizeTTKey(doc.ttNumber)
                    ).length;
                    return (
                      <tr key={doc.id}>
                        <td>
                          <span className={styles.ttBadge}>{doc.ttNumber}</span>
                          {doc.companyName && (
                            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                              {doc.companyName}
                            </div>
                          )}
                        </td>
                        {TT_DOCUMENT_TYPES.map((dt) => (
                          <td key={dt.key}>{renderStatusPill(doc, dt)}</td>
                        ))}
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className={styles.renewBtn}
                              onClick={() => openRenewModal(doc.ttNumber, 'insuranceExpiry')}
                            >
                              <RefreshCw size={12} />
                              <span>Renew</span>
                            </button>
                            {onOpenVaultForTT && (
                              <button
                                type="button"
                                className={styles.vaultBtn}
                                onClick={() => onOpenVaultForTT(doc.ttNumber)}
                                title="Open TT Vault Binder"
                              >
                                <FolderOpen size={12} />
                                <span>Vault</span>
                              </button>
                            )}
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              onClick={() => setHistoryTTNo(doc.ttNumber)}
                              title="View Renewal History"
                            >
                              <History size={12} />
                              <span>{ttRenewCount}</span>
                            </button>
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              onClick={() => openCreateModal(doc)}
                              title="Edit Dates"
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              style={{ color: '#dc2626' }}
                              onClick={() => handleDeleteDoc(doc)}
                              title="Delete"
                            >
                              <Trash2 size={12} />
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
        )}

        {activeTab === 'renewals' && (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>TT No</th>
                  <th>Document Type</th>
                  <th>Valid From → Valid To</th>
                  <th>Amount (₹)</th>
                  <th>Paid From Account</th>
                  <th>Vault Document</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {filteredRenewals.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No renewal history recorded yet. Click <strong>Renew</strong> on any TT document row to renew.
                    </td>
                  </tr>
                ) : (
                  filteredRenewals.map((r) => {
                    const linkedPaper = vaultPapers.find(
                      (p) => normalizeTTKey(p.ttNumber) === normalizeTTKey(r.ttNumber) && p.docTypeKey === r.documentTypeKey
                    );
                    return (
                      <tr key={r.id}>
                        <td><span className={styles.ttBadge}>{r.ttNumber}</span></td>
                        <td style={{ fontWeight: '700' }}>{r.documentTypeLabel}</td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: '600' }}>
                          {r.validFrom} &rarr; <span style={{ color: '#059669' }}>{r.validTo}</span>
                        </td>
                        <td style={{ fontWeight: '800', color: '#0f172a' }}>
                          ₹ {Number(r.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <div style={{ fontWeight: '700' }}>{r.bankName || '-'}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {r.accountNumber ? `A/C ${r.accountNumber}` : ''} {r.paymentMode ? `• ${r.paymentMode}` : ''}
                            {r.referenceNo ? ` • ${r.referenceNo}` : ''}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '11.5px', fontWeight: '700' }}>{r.fileAction}</div>
                          {linkedPaper && (
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              style={{ marginTop: '3px', padding: '3px 8px', fontSize: '11px' }}
                              onClick={() => setPreviewPaper(linkedPaper)}
                            >
                              <Eye size={11} />
                              <span>{linkedPaper.fileName}</span>
                            </button>
                          )}
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{r.remarks || '-'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'warnings' && (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>TT No</th>
                  <th>Document Type</th>
                  <th>Expiry Date</th>
                  <th>Urgency Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {warningItems.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '28px', color: '#059669', fontWeight: '700' }}>
                      All configured TT documents are valid beyond 30 days!
                    </td>
                  </tr>
                ) : (
                  warningItems.map((w, idx) => (
                    <tr key={`${w.ttNumber}_${w.docTypeKey}_${idx}`}>
                      <td><span className={styles.ttBadge}>{w.ttNumber}</span></td>
                      <td style={{ fontWeight: '700' }}>{w.docTypeLabel}</td>
                      <td style={{ fontWeight: '700' }}>{w.expiryDate}</td>
                      <td>
                        <span className={`${styles.expiryBtnPill} ${w.status === 'expired' ? styles.statusExpired : w.status === 'critical' ? styles.statusCritical : styles.statusWarning}`}>
                          {w.label}
                        </span>
                      </td>
                      <td>
                        <button type="button" className={styles.renewBtn} onClick={() => openRenewModal(w.ttNumber, w.docTypeKey)}>
                          <RefreshCw size={12} />
                          <span>Renew Now</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit TT Document Modal (NO Insurance Premium & NO Tax Amount!) */}
      {isCreateModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsCreateModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingDoc ? `Edit TT Documents — ${editingDoc.ttNumber}` : 'New Entry — Add TT Document Expiries'}
              </h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setIsCreateModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveDoc}>
              <div className={styles.modalBody}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Select Tanker (TT No) *</label>
                  <select
                    className={styles.fieldInput}
                    value={docForm.ttNumber}
                    onChange={(e) => setDocForm((prev) => ({ ...prev, ttNumber: e.target.value }))}
                    disabled={Boolean(editingDoc)}
                    required
                  >
                    <option value="">-- Select TT from TT Master --</option>
                    {tts.map((t) => (
                      <option key={t.id || t.ttNumber} value={t.ttNumber}>
                        {t.ttNumber}{t.companyName ? ` — ${t.companyName}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGrid2}>
                  {TT_DOCUMENT_TYPES.map((dt) => (
                    <div key={dt.key} className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>{dt.label} Expiry Date</label>
                      <input
                        type="date"
                        className={styles.fieldInput}
                        value={docForm[dt.key] || ''}
                        onChange={(e) => setDocForm((prev) => ({ ...prev, [dt.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.ghostBtn} onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSavingDoc}>
                  {isSavingDoc ? 'Saving...' : 'Save Document Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Renew TT Document Modal (with Paying Account Details, Validity From->To, File Keep/Replace & Renew History) */}
      {renewModalTT !== null && (
        <div className={styles.modalBackdrop} onClick={() => setRenewModalTT(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Renew TT Document</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Updates validity dates, logs paying bank account, and keeps or replaces the document inside TT Vault
                </div>
              </div>
              <button type="button" className={styles.ghostBtn} onClick={() => setRenewModalTT(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveRenewal}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>TT No. *</label>
                    <select
                      className={styles.fieldInput}
                      value={renewForm.ttNumber}
                      onChange={(e) => setRenewForm((prev) => ({ ...prev, ttNumber: e.target.value }))}
                      required
                    >
                      <option value="">-- Select TT No. --</option>
                      {tts.map((t) => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber}>{t.ttNumber}</option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Type of Document *</label>
                    <select
                      className={styles.fieldInput}
                      value={renewForm.documentTypeKey}
                      onChange={(e) => setRenewForm((prev) => ({ ...prev, documentTypeKey: e.target.value }))}
                      required
                    >
                      {TT_DOCUMENT_TYPES.map((dt) => (
                        <option key={dt.key} value={dt.key}>{dt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Validity Period (From -> To) & Renewal Amount */}
                <div className={styles.formGrid3}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Valid From Date *</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={renewForm.validFrom}
                      onChange={(e) => setRenewForm((prev) => ({ ...prev, validFrom: e.target.value }))}
                      required
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Valid Until (Expiry Date) *</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={renewForm.validTo}
                      onChange={(e) => setRenewForm((prev) => ({ ...prev, validTo: e.target.value }))}
                      required
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Renewal Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={styles.fieldInput}
                      placeholder="e.g. 18500"
                      value={renewForm.amount}
                      onChange={(e) => setRenewForm((prev) => ({ ...prev, amount: sanitizeNumericInput(e.target.value) }))}
                      required
                    />
                  </div>
                </div>

                {/* Paid From Account (Bank Master) & UTR / Payment Ref */}
                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Paid From Account (Bank Master) *</label>
                    <select
                      className={styles.fieldInput}
                      value={renewForm.bankAccountId}
                      onChange={(e) => handleRenewBankSelect(e.target.value)}
                      required
                    >
                      <option value="">-- Select Paying Bank Account --</option>
                      {bankAccounts.map((b) => {
                        const optVal = b.id || b.accountNumber;
                        return (
                          <option key={optVal} value={optVal}>
                            {b.bankName} — A/C {b.accountNumber}{b.ifscCode ? ` (${b.ifscCode})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>UTR / Payment Ref &amp; Mode</label>
                    <input
                      type="text"
                      className={styles.fieldInput}
                      placeholder="UTR / Txn Ref"
                      value={renewForm.referenceNo}
                      onChange={(e) => setRenewForm((prev) => ({ ...prev, referenceNo: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Keep Same Document vs Replace Document in TT Vault */}
                <div className={styles.fileActionBox}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-primary)' }}>
                      TT Vault Document File Option
                    </span>
                    {currentVaultPaperForRenew ? (
                      <button
                        type="button"
                        className={styles.ghostBtn}
                        style={{ padding: '4px 9px', fontSize: '11px' }}
                        onClick={() => setPreviewPaper(currentVaultPaperForRenew)}
                      >
                        <Eye size={12} />
                        <span>Current in Vault: {currentVaultPaperForRenew.fileName}</span>
                      </button>
                    ) : (
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        No existing file in TT Vault for this document
                      </span>
                    )}
                  </div>

                  <div className={styles.radioRow}>
                    <button
                      type="button"
                      className={`${styles.radioPill} ${renewForm.fileAction === 'keep' ? styles.radioPillActive : ''}`}
                      onClick={() => setRenewForm((prev) => ({ ...prev, fileAction: 'keep', newFile: null }))}
                    >
                      Keep Same Document
                    </button>
                    <button
                      type="button"
                      className={`${styles.radioPill} ${renewForm.fileAction === 'replace' ? styles.radioPillActive : ''}`}
                      onClick={() => setRenewForm((prev) => ({ ...prev, fileAction: 'replace' }))}
                    >
                      <Upload size={13} />
                      <span>Change / Replace Document (PDF or Image)</span>
                    </button>
                  </div>

                  {renewForm.fileAction === 'replace' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={handleRenewFilePick}
                        style={{ fontSize: '12.5px' }}
                      />
                      {renewForm.newFile && (
                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#059669' }}>
                          Ready to replace: {renewForm.newFile.fileName}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Remarks (Optional)</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. Renewed online via Parivahan / Insurance broker"
                    value={renewForm.remarks}
                    onChange={(e) => setRenewForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  />
                </div>

                {/* Renewal History Inside Modal */}
                {ttRenewalHistoryForModal.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '10px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                      Recent Renewal History — {renewForm.ttNumber} ({ttRenewalHistoryForModal.length})
                    </div>
                    <div className={styles.tableWrap} style={{ maxHeight: '150px', overflowY: 'auto' }}>
                      <table className={styles.dataTable}>
                        <thead>
                          <tr>
                            <th>Document</th>
                            <th>Valid Period</th>
                            <th>Amount</th>
                            <th>Account</th>
                            <th>Vault File</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ttRenewalHistoryForModal.map((r) => (
                            <tr key={r.id}>
                              <td style={{ fontWeight: '700' }}>{r.documentTypeLabel}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>{r.validFrom} → {r.validTo}</td>
                              <td style={{ fontWeight: '800' }}>₹{Number(r.amount || 0).toLocaleString('en-IN')}</td>
                              <td>{r.bankName} ({r.accountNumber})</td>
                              <td style={{ fontSize: '11px' }}>{r.fileAction}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.ghostBtn} onClick={() => setRenewModalTT(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSavingRenew}>
                  {isSavingRenew ? 'Renewing...' : 'Confirm & Save Renewal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-TT Renewal History Modal */}
      {historyTTNo && (
        <div className={styles.modalBackdrop} onClick={() => setHistoryTTNo('')}>
          <div className={styles.modalCard} style={{ maxWidth: '760px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Renewal History — {historyTTNo}</h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setHistoryTTNo('')}>
                <X size={16} />
              </button>
            </div>
            <div className={styles.modalBody}>
              {ttRenewalHistoryForModal.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No renewals logged yet for {historyTTNo}.
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Document Type</th>
                        <th>Valid From → To</th>
                        <th>Amount</th>
                        <th>Account Paid From</th>
                        <th>Vault File</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ttRenewalHistoryForModal.map((r) => (
                        <tr key={r.id}>
                          <td style={{ fontWeight: '700' }}>{r.documentTypeLabel}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{r.validFrom} → {r.validTo}</td>
                          <td style={{ fontWeight: '800' }}>₹{Number(r.amount || 0).toLocaleString('en-IN')}</td>
                          <td>{r.bankName} • {r.accountNumber}{r.referenceNo ? ` (${r.referenceNo})` : ''}</td>
                          <td>{r.fileAction}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Document PDF/Image Preview Modal */}
      {previewPaper && (
        <div className={styles.modalBackdrop} onClick={() => setPreviewPaper(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '820px' }} onClick={(e) => e.stopPropagation()}>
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
                  style={{ width: '100%', height: '70vh', border: '1px solid var(--border-color)', borderRadius: '10px' }}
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
