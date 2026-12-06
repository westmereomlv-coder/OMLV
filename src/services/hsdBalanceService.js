import { dbHelper } from './dbHelper.js';

const BALANCE_COLLECTION = 'ttFuelBalances';
const ALLOTMENT_COLLECTION = 'extraHsdAllotments';
const LOG_COLLECTION = 'ttFuelBalanceLogs';

export const normalizeTTKey = (ttNumber = '') =>
  String(ttNumber || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

const buildBalanceDocId = (cleanTT) =>
  `BAL_${cleanTT.replace(/[^A-Z0-9]/g, '') || 'UNKNOWN'}`;

const round2 = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
};

export const hsdBalanceService = {
  normalizeTTKey,

  listBalances: async () => {
    const list = (await dbHelper.list(BALANCE_COLLECTION)) || [];
    return list.sort((a, b) => (a.ttNumber || '').localeCompare(b.ttNumber || ''));
  },

  getBalanceMap: async () => {
    const list = await hsdBalanceService.listBalances();
    const map = {};
    list.forEach((b) => {
      const key = normalizeTTKey(b.ttNumber || b.id?.replace(/^BAL_/, ''));
      if (key) {
        map[key] = Number(b.currentBalance || 0);
      }
    });
    return map;
  },

  getBalanceForTT: async (ttNumber) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) return 0;
    const list = await hsdBalanceService.listBalances();
    const matched = list.find(
      (b) => normalizeTTKey(b.ttNumber) === cleanTT || b.id === buildBalanceDocId(cleanTT)
    );
    return Number(matched?.currentBalance || 0);
  },

  listBalanceLogs: async (ttNumber = '') => {
    const list = (await dbHelper.list(LOG_COLLECTION)) || [];
    const cleanTarget = ttNumber ? normalizeTTKey(ttNumber) : '';
    return list
      .filter((l) => !cleanTarget || normalizeTTKey(l.ttNumber) === cleanTarget)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  },

  listExtraAllotments: async (ttNumber = '') => {
    const list = (await dbHelper.list(ALLOTMENT_COLLECTION)) || [];
    const cleanTarget = ttNumber ? normalizeTTKey(ttNumber) : '';
    return list
      .filter((a) => !cleanTarget || normalizeTTKey(a.ttNumber) === cleanTarget)
      .sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
  },

  setOpeningBalance: async ({
    ttNumber,
    ttId = '',
    companyName = '',
    subCompanyName = '',
    driverName = '',
    openingBalance = 0,
    note = 'Opening Fuel Balance updated in Balance Master',
    updatedBy = 'Admin'
  }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) throw new Error('TT Number is required');

    const numericBal = Math.max(0, round2(openingBalance));
    const docId = buildBalanceDocId(cleanTT);
    const existingList = await hsdBalanceService.listBalances();
    const existing = existingList.find(
      (b) => normalizeTTKey(b.ttNumber) === cleanTT || b.id === docId
    );
    const previousBalance = Number(existing?.currentBalance || 0);
    const now = new Date().toISOString();

    const payload = {
      id: existing?.id || docId,
      ttNumber: cleanTT,
      ttId: ttId || existing?.ttId || '',
      companyName: companyName || existing?.companyName || '',
      subCompanyName: subCompanyName || existing?.subCompanyName || '',
      driverName: driverName || existing?.driverName || '',
      openingBalance: numericBal,
      currentBalance: numericBal,
      lastActionType: 'OPENING_BALANCE',
      lastActionNote: note,
      updatedBy,
      updatedAt: now,
      createdAt: existing?.createdAt || now
    };

    if (existing) {
      await dbHelper.update(BALANCE_COLLECTION, existing.id, payload);
    } else {
      await dbHelper.create(BALANCE_COLLECTION, payload, docId);
    }

    const logId = `hsdlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    await dbHelper.create(
      LOG_COLLECTION,
      {
        id: logId,
        ttNumber: cleanTT,
        changeType: 'OPENING_BALANCE',
        litresDelta: round2(numericBal - previousBalance),
        previousBalance,
        newBalance: numericBal,
        referenceNo: 'Balance Master',
        note,
        updatedBy,
        createdAt: now
      },
      logId,
      { silent: true }
    );

    return payload;
  },

  /**
   * Cycles TT Fuel Balance on TT Loading creation:
   * - Effective Required = hsdReq
   * - Available Previous Balance = prevBal
   * - Net To Give = max(0, hsdReq - prevBal)
   * - Actual Given = hsdGiven
   * - New Balance = max(0, prevBal + hsdGiven - hsdReq)
   * Example: prevBal=25, req=150 -> netToGive=125. If given=130 -> newBal = 25 + 130 - 150 = 5 L!
   */
  applyDispatchFuelUpdate: async ({
    ttNumber,
    ttId = '',
    companyName = '',
    subCompanyName = '',
    driverName = '',
    loadingId = '',
    invoiceNo = '',
    hsdReq = 0,
    hsdGiven = 0,
    updatedBy = 'Dispatch Desk'
  }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) return { previousBalance: 0, netToGive: Number(hsdReq || 0), newBalance: 0 };

    const req = Math.max(0, round2(hsdReq));
    const given = Math.max(0, round2(hsdGiven));

    const docId = buildBalanceDocId(cleanTT);
    const existingList = await hsdBalanceService.listBalances();
    const existing = existingList.find(
      (b) => normalizeTTKey(b.ttNumber) === cleanTT || b.id === docId
    );
    const previousBalance = round2(existing?.currentBalance || 0);
    const netToGive = Math.max(0, round2(req - previousBalance));
    const newBalance = Math.max(0, round2(previousBalance + given - req));
    const now = new Date().toISOString();

    const note = `TT Loading ${invoiceNo || loadingId}: Req ${req}L - Bal ${previousBalance}L = Net ${netToGive}L; Given ${given}L -> New Bal ${newBalance}L`;

    const payload = {
      id: existing?.id || docId,
      ttNumber: cleanTT,
      ttId: ttId || existing?.ttId || '',
      companyName: companyName || existing?.companyName || '',
      subCompanyName: subCompanyName || existing?.subCompanyName || '',
      driverName: driverName || existing?.driverName || '',
      openingBalance: existing?.openingBalance ?? 0,
      currentBalance: newBalance,
      lastActionType: 'TT_LOADING',
      lastActionNote: note,
      updatedBy,
      updatedAt: now,
      createdAt: existing?.createdAt || now
    };

    if (existing) {
      await dbHelper.update(BALANCE_COLLECTION, existing.id, payload, { silent: true });
    } else {
      await dbHelper.create(BALANCE_COLLECTION, payload, docId, { silent: true });
    }

    const logId = `hsdlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    await dbHelper.create(
      LOG_COLLECTION,
      {
        id: logId,
        ttNumber: cleanTT,
        changeType: 'TT_LOADING',
        litresDelta: round2(newBalance - previousBalance),
        previousBalance,
        newBalance,
        hsdReq: req,
        hsdGiven: given,
        netToGive,
        referenceNo: invoiceNo || loadingId || 'TT Loading',
        note,
        updatedBy,
        createdAt: now
      },
      logId,
      { silent: true }
    );

    return { previousBalance, netToGive, newBalance };
  },

  /**
   * Applies incremental delta when an existing TT Loading dispatch is edited.
   */
  adjustBalanceOnDispatchEdit: async ({
    ttNumber,
    invoiceNo = '',
    loadingId = '',
    oldHsdReq = 0,
    oldHsdGiven = 0,
    newHsdReq = 0,
    newHsdGiven = 0,
    updatedBy = 'Admin Edit'
  }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) return null;

    const oldImpact = round2(oldHsdGiven) - round2(oldHsdReq);
    const newImpact = round2(newHsdGiven) - round2(newHsdReq);
    const delta = round2(newImpact - oldImpact);
    if (delta === 0) return null;

    const docId = buildBalanceDocId(cleanTT);
    const existingList = await hsdBalanceService.listBalances();
    const existing = existingList.find(
      (b) => normalizeTTKey(b.ttNumber) === cleanTT || b.id === docId
    );
    const previousBalance = round2(existing?.currentBalance || 0);
    const newBalance = Math.max(0, round2(previousBalance + delta));
    const now = new Date().toISOString();
    const note = `Edited Dispatch ${invoiceNo || loadingId}: Balance adjusted by ${delta >= 0 ? '+' : ''}${delta}L -> ${newBalance}L`;

    if (existing) {
      await dbHelper.update(
        BALANCE_COLLECTION,
        existing.id,
        {
          currentBalance: newBalance,
          lastActionType: 'LOADING_EDIT',
          lastActionNote: note,
          updatedBy,
          updatedAt: now
        },
        { silent: true }
      );
    } else {
      await dbHelper.create(
        BALANCE_COLLECTION,
        {
          id: docId,
          ttNumber: cleanTT,
          openingBalance: 0,
          currentBalance: newBalance,
          lastActionType: 'LOADING_EDIT',
          lastActionNote: note,
          updatedBy,
          updatedAt: now,
          createdAt: now
        },
        docId,
        { silent: true }
      );
    }

    const logId = `hsdlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    await dbHelper.create(
      LOG_COLLECTION,
      {
        id: logId,
        ttNumber: cleanTT,
        changeType: 'LOADING_EDIT',
        litresDelta: round2(newBalance - previousBalance),
        previousBalance,
        newBalance,
        referenceNo: invoiceNo || loadingId || 'TT Loading Edit',
        note,
        updatedBy,
        createdAt: now
      },
      logId,
      { silent: true }
    );

    return { previousBalance, newBalance };
  },

  /**
   * Allots Extra HSD to a TT (post-dispatch / mid-route / reserve top-up).
   * Increases the TT's live fuel balance by allottedLitres and logs pump fuel dispatch.
   */
  allotExtraHsd: async ({
    ttNumber,
    ttId = '',
    companyName = '',
    subCompanyName = '',
    driverName = '',
    date = new Date().toISOString().slice(0, 10),
    allottedLitres,
    fuelPumpId = '',
    fuelPumpName = '',
    ppu = 89.5,
    reason = 'Extra HSD requirement on trip',
    loadingRef = '',
    allottedBy = 'Admin'
  }) => {
    const cleanTT = normalizeTTKey(ttNumber);
    if (!cleanTT) throw new Error('Vehicle (TT No) is required');

    const litres = round2(allottedLitres);
    if (!Number.isFinite(litres) || litres <= 0) {
      throw new Error('Extra HSD Litres must be greater than 0');
    }

    const unitPrice = round2(ppu || 0);
    const totalAmount = Math.round(litres * unitPrice);
    const now = new Date().toISOString();

    const docId = buildBalanceDocId(cleanTT);
    const existingList = await hsdBalanceService.listBalances();
    const existing = existingList.find(
      (b) => normalizeTTKey(b.ttNumber) === cleanTT || b.id === docId
    );
    const previousBalance = round2(existing?.currentBalance || 0);
    const newBalance = round2(previousBalance + litres);

    const allotmentId = `hsd_allot_${Date.now()}`;
    const allotmentRecord = {
      id: allotmentId,
      ttNumber: cleanTT,
      ttId: ttId || existing?.ttId || '',
      companyName: companyName || existing?.companyName || '',
      subCompanyName: subCompanyName || existing?.subCompanyName || '',
      driverName: driverName || existing?.driverName || '',
      date,
      allottedLitres: litres,
      fuelPumpId,
      fuelPumpName: fuelPumpName || 'Partner Petrol Pump',
      ppu: unitPrice,
      totalAmount,
      previousBalance,
      newBalance,
      reason: String(reason || '').trim() || 'Extra HSD allotment',
      loadingRef: String(loadingRef || '').trim(),
      allottedBy,
      createdAt: now
    };

    await dbHelper.create(ALLOTMENT_COLLECTION, allotmentRecord, allotmentId);

    const note = `Extra HSD Allotted (+${litres}L @ ${fuelPumpName || 'Pump'}): ${previousBalance}L -> ${newBalance}L`;
    const balancePayload = {
      id: existing?.id || docId,
      ttNumber: cleanTT,
      ttId: ttId || existing?.ttId || '',
      companyName: companyName || existing?.companyName || '',
      subCompanyName: subCompanyName || existing?.subCompanyName || '',
      driverName: driverName || existing?.driverName || '',
      openingBalance: existing?.openingBalance ?? 0,
      currentBalance: newBalance,
      lastActionType: 'EXTRA_ALLOTMENT',
      lastActionNote: note,
      updatedBy: allottedBy,
      updatedAt: now,
      createdAt: existing?.createdAt || now
    };

    if (existing) {
      await dbHelper.update(BALANCE_COLLECTION, existing.id, balancePayload, { silent: true });
    } else {
      await dbHelper.create(BALANCE_COLLECTION, balancePayload, docId, { silent: true });
    }

    const logId = `hsdlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    await dbHelper.create(
      LOG_COLLECTION,
      {
        id: logId,
        ttNumber: cleanTT,
        changeType: 'EXTRA_ALLOTMENT',
        litresDelta: litres,
        previousBalance,
        newBalance,
        referenceNo: loadingRef || allotmentId,
        note,
        updatedBy: allottedBy,
        createdAt: now
      },
      logId,
      { silent: true }
    );

    // Sync into Petrol Pump dispatches ledger so Section 4.3 / Pump Vendor reports stay reconciled
    if (fuelPumpId || fuelPumpName) {
      try {
        const existingPumpsTx = (await dbHelper.list('pumpFuelDispatches')) || [];
        const pmpId = `PMP-ALLOT-${Date.now().toString().slice(-6)}`;
        await dbHelper.create(
          'pumpFuelDispatches',
          {
            id: pmpId,
            srNo: existingPumpsTx.length + 1,
            date,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ttNo: cleanTT,
            ltrType: 'by_ltr',
            ltr: litres,
            ppu: unitPrice,
            amount: totalAmount,
            ureaBuckets: 0,
            manager: allottedBy,
            pumpId: fuelPumpId,
            pumpVendor: fuelPumpName || 'Partner Petrol Pump',
            source: 'Extra HSD Allotment',
            extraAllotmentId: allotmentId,
            notes: allotmentRecord.reason,
            forwardedToAdmin: true,
            forwardedAt: new Date().toLocaleString(),
            adminPassed: false,
            passedAt: null,
            createdAt: now
          },
          pmpId,
          { silent: true }
        );
      } catch (e) {
        console.warn('[hsdBalanceService] pumpFuelDispatches sync note:', e);
      }
    }

    return allotmentRecord;
  }
};
