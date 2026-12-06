import { dbHelper } from './dbHelper.js';

const DOCS_COLLECTION = 'ttDocuments';
const RENEWALS_COLLECTION = 'ttDocumentRenewals';
const VAULT_PAPERS_COLLECTION = 'ttVaultPapers';
const VAULT_META_COLLECTION = 'ttVaultBinders';

export const TT_DOCUMENT_TYPES = [
  { key: 'insuranceExpiry', label: 'Insurance' },
  { key: 'fitnessExpiry', label: 'Fitness Certificate' },
  { key: 'puccExpiry', label: 'PUCC (Pollution)' },
  { key: 'statePermitExpiry', label: 'State Permit' },
  { key: 'nationalPermitExpiry', label: 'National Permit' },
  { key: 'explosiveExpiry', label: 'PESO Explosive' },
  { key: 'calibrationExpiry', label: 'Calibration Certificate' },
  { key: 'safetyExpiry', label: 'Safety Certificate' },
  { key: 'quarterTaxExpiry', label: 'Quarter Tax' }
];

export const normalizeTTKey = (ttNo = '') =>
  String(ttNo || '').trim().toUpperCase().replace(/\s+/g, '');

const sanitizeSlug = (val = '') =>
  String(val || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

const buildDocRecordId = (ttNo) => `TTDOC_${sanitizeSlug(ttNo)}`;
const buildBinderMetaId = (ttNo) => `BINDER_${sanitizeSlug(ttNo)}`;
const buildPaperDocId = (ttNo, docTypeKey) =>
  `PAPER_${sanitizeSlug(ttNo)}_${sanitizeSlug(docTypeKey)}`;

export const resolveDocTypeObj = (typeInput = '') => {
  const raw = String(typeInput || '').trim().toLowerCase();
  const matched = TT_DOCUMENT_TYPES.find(
    (d) => d.key.toLowerCase() === raw || d.label.toLowerCase() === raw || raw.includes(d.label.split(' ')[0].toLowerCase())
  );
  if (matched) return matched;
  const fallbackKey = raw.replace(/[^a-z0-9]/g, '_') || 'custom_doc';
  return { key: fallbackKey, label: String(typeInput || 'Custom Document').trim() };
};

export const getExpiryStatus = (dateStr) => {
  if (!dateStr) return { status: 'missing', daysLeft: null, label: 'Not Set' };
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return { status: 'missing', daysLeft: null, label: 'Invalid' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { status: 'expired', daysLeft: diffDays, label: `Expired (${Math.abs(diffDays)}d ago)` };
  if (diffDays <= 5) return { status: 'critical', daysLeft: diffDays, label: diffDays === 0 ? 'Expires Today' : `${diffDays}d Left` };
  if (diffDays <= 30) return { status: 'warning', daysLeft: diffDays, label: `${diffDays}d Left` };
  return { status: 'valid', daysLeft: diffDays, label: `${diffDays}d Left` };
};

export const ttDocumentService = {
  TT_DOCUMENT_TYPES,
  normalizeTTKey,
  getExpiryStatus,

  // =========================================================
  // 1. TT DOCUMENTS MATRIX (9 EXPIRIES - NO PREMIUM OR TAX AMT)
  // =========================================================
  listDocuments: async () => {
    const list = (await dbHelper.list(DOCS_COLLECTION)) || [];
    return list.sort((a, b) => (a.ttNumber || '').localeCompare(b.ttNumber || ''));
  },

  upsertTTDocument: async (data) => {
    const cleanTT = normalizeTTKey(data.ttNumber);
    if (!cleanTT) throw new Error('TT Number is required');

    const docId = buildDocRecordId(cleanTT);
    const existingList = await ttDocumentService.listDocuments();
    const existing = existingList.find(
      (d) => normalizeTTKey(d.ttNumber) === cleanTT || d.id === docId
    );
    const now = new Date().toISOString();

    const payload = {
      id: existing?.id || docId,
      ttNumber: cleanTT,
      companyName: data.companyName ?? existing?.companyName ?? '',
      subCompanyName: data.subCompanyName ?? existing?.subCompanyName ?? '',
      insuranceExpiry: data.insuranceExpiry ?? existing?.insuranceExpiry ?? '',
      fitnessExpiry: data.fitnessExpiry ?? existing?.fitnessExpiry ?? '',
      puccExpiry: data.puccExpiry ?? existing?.puccExpiry ?? '',
      statePermitExpiry: data.statePermitExpiry ?? existing?.statePermitExpiry ?? '',
      nationalPermitExpiry: data.nationalPermitExpiry ?? existing?.nationalPermitExpiry ?? '',
      explosiveExpiry: data.explosiveExpiry ?? existing?.explosiveExpiry ?? '',
      calibrationExpiry: data.calibrationExpiry ?? existing?.calibrationExpiry ?? '',
      safetyExpiry: data.safetyExpiry ?? existing?.safetyExpiry ?? '',
      quarterTaxExpiry: data.quarterTaxExpiry ?? existing?.quarterTaxExpiry ?? '',
      notes: data.notes ?? existing?.notes ?? '',
      updatedBy: data.updatedBy || 'Admin',
      updatedAt: now,
      createdAt: existing?.createdAt || now
    };

    if (existing) {
      await dbHelper.update(DOCS_COLLECTION, existing.id, payload);
    } else {
      await dbHelper.create(DOCS_COLLECTION, payload, docId);
    }
    return payload;
  },

  deleteTTDocument: async (id) => {
    return dbHelper.delete(DOCS_COLLECTION, id);
  },

  // =========================================================
  // 2. RENEWAL WORKFLOW & HISTORY + VAULT DOCUMENT REPLACEMENT
  // =========================================================
  listRenewals: async (ttNumber = '') => {
    const list = (await dbHelper.list(RENEWALS_COLLECTION)) || [];
    const target = ttNumber ? normalizeTTKey(ttNumber) : '';
    return list
      .filter((r) => !target || normalizeTTKey(r.ttNumber) === target)
      .sort((a, b) => new Date(b.createdAt || b.validFrom || 0) - new Date(a.createdAt || a.validFrom || 0));
  },

  renewDocument: async ({
    ttNumber,
    documentTypeKey,
    documentTypeLabel,
    validFrom,
    validTo,
    amount = 0,
    bankAccountId = '',
    bankName = '',
    accountNumber = '',
    ifscCode = '',
    paymentMode = 'NEFT / Online Portal',
    referenceNo = '',
    remarks = '',
    fileAction = 'keep', // 'keep' | 'replace'
    newFile = null, // { fileName, fileType, fileSize, fileDataUrl }
    renewedBy = 'Admin'
  }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) throw new Error('TT Number is required');
    if (!validFrom) throw new Error('Valid From Date is required');
    if (!validTo) throw new Error('Valid To (Expiry) Date is required');

    const numAmt = Number(amount || 0);
    if (!Number.isFinite(numAmt) || numAmt < 0) {
      throw new Error('Renewal Amount must be valid');
    }

    const typeObj = resolveDocTypeObj(documentTypeKey || documentTypeLabel);
    const resolvedLabel = documentTypeLabel || typeObj.label;
    const now = new Date().toISOString();

    // 1. Update TT Document expiry date for this document type
    const updateData = { ttNumber: cleanTT, updatedBy: renewedBy };
    if (TT_DOCUMENT_TYPES.some((t) => t.key === typeObj.key)) {
      updateData[typeObj.key] = validTo;
    }
    await ttDocumentService.upsertTTDocument(updateData);

    // 2. Handle TT Vault document file (Keep Existing OR Replace With New Upload)
    const paperId = buildPaperDocId(cleanTT, typeObj.key);
    const allPapers = (await dbHelper.list(VAULT_PAPERS_COLLECTION)) || [];
    const existingPaper = allPapers.find((p) => p.id === paperId || (normalizeTTKey(p.ttNumber) === cleanTT && p.docTypeKey === typeObj.key));

    let finalFileName = existingPaper?.fileName || '';
    let replacedInVault = false;

    if (fileAction === 'replace' && newFile && newFile.fileDataUrl) {
      await ttDocumentService.saveVaultPaper({
        ttNumber: cleanTT,
        docTypeKey: typeObj.key,
        docTypeLabel: resolvedLabel,
        fileName: newFile.fileName,
        fileType: newFile.fileType,
        fileSize: newFile.fileSize,
        fileDataUrl: newFile.fileDataUrl,
        validFrom,
        validTo,
        remarks: remarks || `Updated via Document Renewal (${validFrom} to ${validTo})`,
        uploadedBy: renewedBy
      });
      finalFileName = newFile.fileName;
      replacedInVault = true;
    } else if (existingPaper) {
      // Keep existing file in Vault, just refresh its validity period
      await dbHelper.update(
        VAULT_PAPERS_COLLECTION,
        existingPaper.id,
        { validFrom, validTo, updatedAt: now },
        { silent: true }
      );
    }

    // 3. Log Renewal History record
    const renewalId = `ttren_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const renewalRecord = {
      id: renewalId,
      ttNumber: cleanTT,
      documentTypeKey: typeObj.key,
      documentTypeLabel: resolvedLabel,
      validFrom,
      validTo,
      amount: Number(numAmt.toFixed(2)),
      bankAccountId,
      bankName: String(bankName || '').trim(),
      accountNumber: String(accountNumber || '').trim(),
      ifscCode: String(ifscCode || '').trim().toUpperCase(),
      paymentMode: paymentMode || 'Online / Bank',
      referenceNo: String(referenceNo || '').trim(),
      remarks: String(remarks || '').trim(),
      fileAction: replacedInVault ? 'Replaced Document' : existingPaper ? 'Kept Existing Document' : 'No File Attached',
      fileName: finalFileName,
      renewedBy,
      createdAt: now
    };

    await dbHelper.create(RENEWALS_COLLECTION, renewalRecord, renewalId);
    return renewalRecord;
  },

  // =========================================================
  // 3. TT VAULT (HADDI BINDERS & UPLOADED PDF / IMAGE PAPERS)
  // =========================================================
  listVaultBinders: async () => {
    const list = (await dbHelper.list(VAULT_META_COLLECTION)) || [];
    return list;
  },

  saveBinderHaddiNumber: async ({ ttNumber, haddiNumber, shelfLocation = '', notes = '' }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) throw new Error('TT Number is required');
    const docId = buildBinderMetaId(cleanTT);
    const existingList = await ttDocumentService.listVaultBinders();
    const existing = existingList.find((b) => b.id === docId || normalizeTTKey(b.ttNumber) === cleanTT);
    const now = new Date().toISOString();
    const payload = {
      id: existing?.id || docId,
      ttNumber: cleanTT,
      haddiNumber: String(haddiNumber || '').trim(),
      shelfLocation: String(shelfLocation || '').trim(),
      notes: String(notes || '').trim(),
      updatedAt: now,
      createdAt: existing?.createdAt || now
    };
    if (existing) {
      await dbHelper.update(VAULT_META_COLLECTION, existing.id, payload);
    } else {
      await dbHelper.create(VAULT_META_COLLECTION, payload, docId);
    }
    return payload;
  },

  listVaultPapers: async (ttNumber = '') => {
    const list = (await dbHelper.list(VAULT_PAPERS_COLLECTION)) || [];
    const target = ttNumber ? normalizeTTKey(ttNumber) : '';
    return list
      .filter((p) => !target || normalizeTTKey(p.ttNumber) === target)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  },

  saveVaultPaper: async ({
    ttNumber,
    docTypeKey,
    docTypeLabel,
    fileName,
    fileType = '',
    fileSize = 0,
    fileDataUrl,
    validFrom = '',
    validTo = '',
    docNumber = '',
    remarks = '',
    uploadedBy = 'Admin'
  }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) throw new Error('TT Number is required');
    if (!fileDataUrl) throw new Error('Please choose a PDF or Image document file');

    const typeObj = resolveDocTypeObj(docTypeKey || docTypeLabel);
    const paperId = buildPaperDocId(cleanTT, typeObj.key);
    const existingList = await ttDocumentService.listVaultPapers(cleanTT);
    const existing = existingList.find((p) => p.id === paperId || p.docTypeKey === typeObj.key);
    const now = new Date().toISOString();

    const payload = {
      id: existing?.id || paperId,
      ttNumber: cleanTT,
      docTypeKey: typeObj.key,
      docTypeLabel: docTypeLabel || typeObj.label,
      fileName: fileName || 'document.pdf',
      fileType: fileType || 'application/pdf',
      fileSize: Number(fileSize || 0),
      fileDataUrl,
      validFrom: validFrom || existing?.validFrom || '',
      validTo: validTo || existing?.validTo || '',
      docNumber: docNumber !== undefined ? String(docNumber).trim() : existing?.docNumber || '',
      remarks: remarks !== undefined ? String(remarks).trim() : existing?.remarks || '',
      uploadedBy,
      updatedAt: now,
      createdAt: existing?.createdAt || now
    };

    if (existing) {
      await dbHelper.update(VAULT_PAPERS_COLLECTION, existing.id, payload);
    } else {
      await dbHelper.create(VAULT_PAPERS_COLLECTION, payload, paperId);
    }

    // Also sync Valid To into TT Document Matrix if provided for standard types
    if (validTo && TT_DOCUMENT_TYPES.some((t) => t.key === typeObj.key)) {
      try {
        await ttDocumentService.upsertTTDocument({
          ttNumber: cleanTT,
          [typeObj.key]: validTo,
          updatedBy: uploadedBy
        });
      } catch (e) {
        console.warn('[ttDocumentService] Sync expiry note:', e);
      }
    }

    return payload;
  },

  deleteVaultPaper: async (paperId) => {
    return dbHelper.delete(VAULT_PAPERS_COLLECTION, paperId);
  }
};
