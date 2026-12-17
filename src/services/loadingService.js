import { dbHelper, generateId } from './dbHelper.js';
import { ttService } from './ttService.js';
import { plantService } from './plantService.js';
import { roService } from './roService.js';
import { freightService } from './freightService.js';
import { hsdBalanceService } from './hsdBalanceService.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';

// Default initial loading dispatches for BPCL, KCCL, and Reliance
const DEFAULT_SAMPLE_LOADINGS = [];

// Default sample driver expenses
const DEFAULT_SAMPLE_DRIVER_EXPENSES = [];

// Default sample maintenance redirect workflows
const DEFAULT_SAMPLE_MAINTENANCE = [];

export const isRelianceLoadingRecord = (item) => {
  if (!item) return false;
  if (item.isRelianceLoading === true) return true;
  const comp = String(item.company || item.companyName || '').toUpperCase();
  const sub = String(item.subCompany || item.subCompanyName || '').toUpperCase();
  return comp.includes('RELIANCE') || sub.includes('RELIANCE');
};

export const loadingService = {
  // Ensure sample seed records exist
  initSeeds: async () => {
    try {
      const existingLoadings = await dbHelper.list('ttLoadings');
      if (existingLoadings.length === 0) {
        for (const item of DEFAULT_SAMPLE_LOADINGS) {
          await dbHelper.create('ttLoadings', item, item.id);
        }
      }

      const existingExpenses = await dbHelper.list('driverExpenses');
      if (existingExpenses.length === 0) {
        for (const exp of DEFAULT_SAMPLE_DRIVER_EXPENSES) {
          await dbHelper.create('driverExpenses', exp, exp.id);
        }
      }

      const existingMaint = await dbHelper.list('maintenanceLogs');
      if (existingMaint.length === 0) {
        for (const m of DEFAULT_SAMPLE_MAINTENANCE) {
          await dbHelper.create('maintenanceLogs', m, m.id);
        }
      }
    } catch (e) {
      console.warn('[loadingService] initSeeds note:', e);
    }
  },

  // 1. TT LOADING OPERATIONS
  listLoadings: async (filters = {}) => {
    await loadingService.initSeeds();
    let list = await dbHelper.list('ttLoadings');

    if (filters.excludeReliance) {
      list = list.filter(item => !isRelianceLoadingRecord(item));
    }
    if (filters.onlyReliance) {
      list = list.filter(item => isRelianceLoadingRecord(item));
    }
    if (filters.company && filters.company !== 'ALL') {
      const targetUpper = filters.company.toUpperCase();
      const tokens = Array.isArray(filters.companyTokens) && filters.companyTokens.length > 0
        ? filters.companyTokens.map(t => String(t).trim().toUpperCase())
        : [targetUpper];
      list = list.filter(item => {
        const compVal = String(item.company || item.companyName || '').trim().toUpperCase();
        const compIdVal = String(item.companyId || '').trim().toUpperCase();
        return tokens.includes(compVal) || tokens.includes(compIdVal) || compVal.includes(targetUpper);
      });
    }
    if (filters.subCompany && filters.subCompany !== 'ALL') {
      const subUpper = filters.subCompany.toUpperCase();
      list = list.filter(item => String(item.subCompany || item.subCompanyName || '').trim().toUpperCase() === subUpper);
    }
    if (filters.ttNumber) {
      const q = filters.ttNumber.toLowerCase();
      list = list.filter(item => (item.ttNumber || '').toLowerCase().includes(q));
    }
    if (filters.status && filters.status !== 'All') {
      list = list.filter(item => item.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(item =>
        (item.invoiceNo || '').toLowerCase().includes(q) ||
        (item.ttNumber || '').toLowerCase().includes(q) ||
        (item.fromPlantName || '').toLowerCase().includes(q) ||
        (item.toRoName || '').toLowerCase().includes(q) ||
        (item.driverName || '').toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => new Date(b.loadingDate || b.createdAt) - new Date(a.loadingDate || a.createdAt));
  },

  getLoading: async (id) => {
    return dbHelper.get('ttLoadings', id);
  },

  createLoading: async (data) => {
    if (!data.ttNumber || !data.ttNumber.trim()) throw new Error('Vehicle (TT No) is required');
    if (!data.company) throw new Error('Operating Company (BPCL / KCCL / RELIANCE) is required');
    if (!data.loadingDate) throw new Error('Loading Date is required');
    if (!data.invoiceNo) throw new Error('Invoice Number is required');

    // Auto-fetch TT specifications
    const cleanTT = data.ttNumber.trim().toUpperCase();
    const allTTs = await ttService.listTTs({}, true);
    const matchedTT = allTTs.find(t => (t.ttNumber || t.id).toUpperCase() === cleanTT);

    const mileage = Number(data.vehicleMileage || matchedTT?.mileage || 3.8);
    const rtkm = Number(data.rtkm || 0);
    const capacityKL = Number(data.capacityKL || matchedTT?.capacityKL || 20);

    // Dynamic formula from doc: *HSD req = total RTKM/ mileage
    const hsdReq = mileage > 0 && rtkm > 0 ? Number((rtkm / mileage).toFixed(1)) : Number(data.hsdReq || 0);
    const hsdGiven =
      data.hsdGiven !== undefined && data.hsdGiven !== '' && data.hsdGiven !== null
        ? Number(data.hsdGiven)
        : hsdReq;
    const ppu = Number(data.ppu || 89.50);
    const hsdAmt = Number((hsdGiven * ppu).toFixed(2));

    const hsdLoadKL = Number(data.hsdLoadKL || 0);
    const msLoadKL = Number(data.msLoadKL || 0);
    const netLoadKL = Number((hsdLoadKL + msLoadKL).toFixed(1)) || capacityKL;

    const rate = Number(data.freightRate || 0);
    const estimatedFreight = data.estimatedFreight !== undefined && data.estimatedFreight !== ''
      ? Number(data.estimatedFreight)
      : Math.round(rtkm * capacityKL * rate);
    const isReliance = isRelianceLoadingRecord(data);
    const loadingId = `load_${Date.now()}`;

    // Auto Trip Serial No for this TT (Trip #1, Trip #2, Trip #3...)
    const existingTTLoadings = await dbHelper.list('ttLoadings', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
    const ttTripCount = (existingTTLoadings || []).reduce((acc, item) => {
      if (String(item?.ttNumber || '').toUpperCase() === cleanTT) {
        return acc + 1 + (item?.hasSupplyTrip ? 1 : 0);
      }
      return acc;
    }, 0);
    const tripNumber = ttTripCount + 1;
    const tripSerialNo = `Trip #${tripNumber}`;

    // Cycle TT Fuel Balance Master (prevBal + hsdGiven - hsdReq)
    let balanceResult = { previousBalance: 0, netToGive: hsdReq, newBalance: 0 };
    try {
      balanceResult = await hsdBalanceService.applyDispatchFuelUpdate({
        ttNumber: cleanTT,
        ttId: matchedTT?.id || '',
        companyName: data.company.toUpperCase(),
        subCompanyName: data.subCompany || matchedTT?.subCompanyName || '',
        driverName: data.driverName || matchedTT?.driverName || '',
        loadingId,
        invoiceNo: data.invoiceNo,
        hsdReq,
        hsdGiven
      });
    } catch (e) {
      console.warn('[loadingService] Fuel balance update note:', e);
    }

    const newLoading = {
      ...data,
      id: loadingId,
      ttNumber: cleanTT,
      company: data.company.toUpperCase(),
      subCompany: data.subCompany || matchedTT?.subCompanyName || '',
      isRelianceLoading: isReliance,
      driverName: data.driverName || matchedTT?.driverName || 'Assigned Driver',
      vehicleMileage: mileage,
      rtkm,
      capacityKL,
      hsdReq,
      hsdGiven,
      openingFuelBalanceUsed: balanceResult.previousBalance,
      netHsdToGive: balanceResult.netToGive,
      closingFuelBalance: balanceResult.newBalance,
      ppu,
      hsdAmt,
      hsdLoadKL,
      msLoadKL,
      netLoadKL,
      estimatedFreight,
      tripNumber,
      tripSerialNo,
      status: data.status || 'In Transit',
      shortageBooked: false,
      fuelIndentStatus: data.fuelIndentStatus || 'Pending Fuel Fill',
      createdAt: new Date().toISOString()
    };

    // 1. Send WhatsApp to ONLY the selected Driver BEFORE saving TT Loading
    const driverPhoneRaw = data.driverMobile || data.driverPhone || matchedTT?.driverMobile || matchedTT?.driverPhone || '';
    const driverPhoneClean = String(driverPhoneRaw).replace(/[^\d]/g, '');
    if (!driverPhoneClean || driverPhoneClean.length < 10) {
      throw new Error('Driver WhatsApp / Mobile Number is required. Please update the Driver Mobile Number before saving TT Loading.');
    }

    const fromLoc = data.fromLocation || data.from || data.plantName || '-';
    const toLoc = data.toLocation || data.to || data.roName || data.depoName || '-';
    const resolvedDriverName = data.driverName || matchedTT?.driverName || 'Assigned Driver';
    const resolvedCompany = data.company.toUpperCase();
    const resolvedSubCompany = data.subCompany || matchedTT?.subCompanyName || '';

    const waMsg = [
      `🚛 *TT Loading Dispatch (${tripSerialNo})*`,
      `Trip: *${tripSerialNo}*`,
      `TT No: *${cleanTT}*`,
      `Driver: ${resolvedDriverName} (${driverPhoneRaw})`,
      `Company: ${resolvedCompany}${resolvedSubCompany ? ` / ${resolvedSubCompany}` : ''}`,
      `Route: ${fromLoc} → ${toLoc}`,
      `RTKM: ${rtkm} km`,
      `Est. Freight: ₹${Number(estimatedFreight || 0).toLocaleString('en-IN')}`
    ].join('\n');

    const waDriverRes = await whatsappApiMasterService.sendModuleNotification('tt-loading', waMsg, [], {
      onlyTargets: [driverPhoneRaw],
      variables: {
        tripSerialNo,
        ttNumber: cleanTT,
        driverName: resolvedDriverName,
        driverPhone: driverPhoneRaw,
        company: resolvedCompany,
        subCompany: resolvedSubCompany || '-',
        fromLocation: fromLoc,
        toLocation: toLoc,
        rtkm,
        estimatedFreight: `₹${Number(estimatedFreight || 0).toLocaleString('en-IN')}`
      }
    });

    if (!waDriverRes || waDriverRes.sent < 1) {
      throw new Error(
        `WhatsApp confirmation failed for Driver (${driverPhoneRaw}): ${waDriverRes?.error || waDriverRes?.skipped || 'Please check WhatsApp API Master / number'}. Record not saved.`
      );
    }

    await dbHelper.create('ttLoadings', newLoading, newLoading.id);

    // Direct Ledger Posting for TT Loading (No passing required)
    if (hsdAmt > 0) {
      try {
        const creditBillId = `CRD-LOAD-${newLoading.id}`;
        await dbHelper.create(
          'creditBills',
          {
            id: creditBillId,
            billNo: newLoading.invoiceNo || newLoading.id,
            date: newLoading.loadingDate || new Date().toISOString().slice(0, 10),
            description: `TT Loading Fuel: ${hsdGiven}L @ ₹${ppu}/L (${newLoading.company})`,
            ttNo: newLoading.ttNumber,
            manager: newLoading.driverName,
            amount: hsdAmt,
            vendor: data.pumpName || data.pumpVendor || 'Loading Fuel Dispatch',
            category: 'TT Loading Fuel',
            ledgerSync: 'Direct Posted',
            createdAt: new Date().toISOString()
          },
          creditBillId,
          { silent: true }
        );
      } catch (err) {
        console.warn('[loadingService] Direct ledger sync note:', err);
      }
    }

    // Dual-Sender WhatsApp Notification (Sender 2: +91 81148 84777 -> ro-master)
    try {
      const driverPhone = data.driverMobile || data.driverPhone || matchedTT?.driverMobile || matchedTT?.driverPhone || '-';
      const fromLoc = data.fromLocation || data.from || data.plantName || '-';
      const toLoc = data.toLocation || data.to || data.roName || data.depoName || '-';

      // Sender 2 (+91 81148 84777 -> ro-master): Polished TT Dispatch Alert to Destination RO / Pump
      const allROs = await roService.listROs({}, false).catch(() => []);
      const destCode = String(data.roCode || '').trim().toUpperCase();
      const destName = String(data.roName || data.toLocation || data.to || '').trim().toUpperCase();
      const matchedRO = (allROs || []).find(
        (r) =>
          (data.roId && r.id === data.roId) ||
          (destCode && String(r.roCode || '').toUpperCase() === destCode) ||
          (destName && String(r.roName || '').toUpperCase() === destName)
      );
      const roPumpPhone = matchedRO?.mobile || matchedRO?.phone || matchedRO?.contactNumber || '';
      const managerPhone = data.managerMobile || data.managerPhone || '-';
      const officePhone = data.officeMobile || data.officePhone || '+91 97775 12555';
      const roMsg = [
        `🚛 *TT Dispatch Notification (${tripSerialNo}) — OMM MAA LOGIVENTURE*`,
        `Dear Partner,`,
        `This TT (*${tripSerialNo}*) has been loaded and dispatched to your pump${matchedRO?.roName ? ` (*${matchedRO.roName}*)` : ''}:`,
        `• *TT Number:* ${newLoading.ttNumber}`,
        `• *Driver Name:* ${newLoading.driverName}`,
        `• *Driver Number:* ${driverPhone}`,
        `• *Manager Number:* ${managerPhone}`,
        `• *Office Number:* ${officePhone}`,
        `Please coordinate with the driver for smooth unloading.`
      ].join('\n');
      whatsappApiMasterService
        .sendModuleNotification('ro-master', roMsg, roPumpPhone ? [roPumpPhone] : [], {
          variables: {
            tripSerialNo,
            roName: matchedRO?.roName || toLoc || 'Destination Pump',
            ttNumber: newLoading.ttNumber,
            driverName: newLoading.driverName,
            driverPhone,
            managerPhone,
            officePhone
          }
        })
        .catch((e) => {
          console.warn('[loadingService] RO Master WA notification skipped:', e?.message || e);
        });
    } catch (waErr) {
      console.warn('[loadingService] WA notification error:', waErr);
    }

    return newLoading;
  },

  updateLoading: async (id, updates) => {
    const existing = await dbHelper.get('ttLoadings', id);
    const updated = await dbHelper.update('ttLoadings', id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    if (existing && (updates.hsdGiven !== undefined || updates.hsdReq !== undefined)) {
      try {
        await hsdBalanceService.adjustBalanceOnDispatchEdit({
          ttNumber: updates.ttNumber || existing.ttNumber,
          invoiceNo: updates.invoiceNo || existing.invoiceNo,
          loadingId: id,
          oldHsdReq: Number(existing.hsdReq || 0),
          oldHsdGiven: Number(existing.hsdGiven || 0),
          newHsdReq: Number(updates.hsdReq !== undefined ? updates.hsdReq : existing.hsdReq || 0),
          newHsdGiven: Number(updates.hsdGiven !== undefined ? updates.hsdGiven : existing.hsdGiven || 0)
        });
      } catch (e) {
        console.warn('[loadingService] Edit fuel balance adjustment note:', e);
      }
    }
    return updated;
  },

  deleteLoading: async (id) => {
    return dbHelper.delete('ttLoadings', id);
  },

  // 2. RELIANCE TT SUPPLY (Special Extra Trip / Partload)
  addRelianceSupply: async (loadingId, supplyData) => {
    const parentLoading = await dbHelper.get('ttLoadings', loadingId);
    if (!parentLoading) throw new Error('Parent TT Loading not found');

    const previousFrom = parentLoading.fromPlantName || parentLoading.fromPlantCode;
    const previousTo = parentLoading.toRoName || parentLoading.toRoCode;

    const loadRtkm = Number(parentLoading.rtkm || 0);
    const supplyRtkm = Number(supplyData.supplyRtkm || 0);

    // PDF Rule: in which RTKM highest they consider the freight according to highest RTKM
    const highestRtkm = Math.max(loadRtkm, supplyRtkm);
    const rate = Number(supplyData.freightRate || 2.15);
    const kl = Number(parentLoading.capacityKL || 20);
    const supplyFreight = Number(supplyData.supplyEstimatedFreight || Math.round(highestRtkm * kl * rate));

    const allLoadings = await dbHelper.list('ttLoadings', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
    const cleanTT = String(parentLoading.ttNumber || '').toUpperCase();
    const ttTripCount = (allLoadings || []).reduce((acc, item) => {
      if (String(item?.ttNumber || '').toUpperCase() === cleanTT) {
        return acc + 1 + (item?.hasSupplyTrip ? 1 : 0);
      }
      return acc;
    }, 0);
    const supplyTripSerialNo = `Trip #${ttTripCount + 1}`;

    const supplyPayload = {
      isSupplyTripAdded: true,
      tripSerialNo: supplyTripSerialNo,
      supplyDate: supplyData.supplyDate || new Date().toISOString().slice(0, 10),
      previousFrom,
      previousTo,
      supplyFrom: previousTo, // Locked: new entry from previous to
      supplyTo: supplyData.supplyTo,
      supplyRtkm,
      isPartLoad: Boolean(supplyData.isPartLoad),
      highestRtkmApplied: highestRtkm,
      supplyHsdGiven: Number(supplyData.supplyHsdGiven || 0),
      supplyEstimatedFreight: supplyFreight,
      supplyTollsAllocated: Number(supplyData.supplyTollAmount ? supplyData.supplyTollsAllocated || 0 : supplyData.supplyTollsAllocated || 0),
      supplyTollAmount: Number(supplyData.supplyTollAmount || 0),
      updatedAt: new Date().toISOString()
    };

    const updatedParent = await dbHelper.update('ttLoadings', loadingId, {
      supplyTrip: supplyPayload,
      hasSupplyTrip: true
    });

    // Reliance Supply Trip WhatsApp Alerts (tt-loading + ro-master)
    try {
      const matchedTT = (await ttService.listTTs({}, true).catch(() => [])).find(
        (t) => String(t.ttNumber || t.id).toUpperCase() === cleanTT
      );
      const driverPhone = parentLoading.driverMobile || parentLoading.driverPhone || matchedTT?.driverMobile || matchedTT?.driverPhone || '-';
      const driverName = parentLoading.driverName || matchedTT?.driverName || 'Assigned Driver';
      const supplyMsg = [
        `🚛 *Reliance TT Supply Dispatch (${supplyTripSerialNo})*`,
        `Trip: *${supplyTripSerialNo}*`,
        `TT No: *${cleanTT}*`,
        `Driver: ${driverName} (${driverPhone})`,
        `Company: ${parentLoading.company || 'RELIANCE'}${parentLoading.subCompany ? ` / ${parentLoading.subCompany}` : ''}`,
        `Route: ${supplyPayload.supplyFrom} → ${supplyPayload.supplyTo}`,
        `RTKM: ${supplyRtkm} km`,
        `Est. Freight: ₹${supplyFreight.toLocaleString('en-IN')}`
      ].join('\n');

      whatsappApiMasterService
        .sendModuleNotification('tt-loading', supplyMsg, [], {
          variables: {
            tripSerialNo: supplyTripSerialNo,
            ttNumber: cleanTT,
            driverName,
            driverPhone,
            company: parentLoading.company || 'RELIANCE',
            subCompany: parentLoading.subCompany || 'RELIANCE',
            fromLocation: supplyPayload.supplyFrom || '-',
            toLocation: supplyPayload.supplyTo || '-',
            rtkm: supplyRtkm,
            estimatedFreight: `₹${supplyFreight.toLocaleString('en-IN')}`
          }
        })
        .catch(() => {});

      const allROs = await roService.listROs({}, false).catch(() => []);
      const destUpper = String(supplyPayload.supplyTo || '').trim().toUpperCase();
      const matchedRO = (allROs || []).find(
        (r) => String(r.roCode || '').toUpperCase() === destUpper || String(r.roName || '').toUpperCase() === destUpper
      );
      const roPumpPhone = matchedRO?.mobile || matchedRO?.phone || matchedRO?.contactNumber || '';
      const roMsg = [
        `🚛 *Reliance TT Supply Alert (${supplyTripSerialNo}) — OMM MAA LOGIVENTURE*`,
        `Dear Partner,`,
        `This TT (*${supplyTripSerialNo}*) has been dispatched to your pump${matchedRO?.roName ? ` (*${matchedRO.roName}*)` : ''}:`,
        `• *TT Number:* ${cleanTT}`,
        `• *Driver Name:* ${driverName}`,
        `• *Driver Number:* ${driverPhone}`,
        `• *Office Number:* +91 97775 12555`
      ].join('\n');
      whatsappApiMasterService
        .sendModuleNotification('ro-master', roMsg, roPumpPhone ? [roPumpPhone] : [], {
          variables: {
            tripSerialNo: supplyTripSerialNo,
            roName: matchedRO?.roName || supplyPayload.supplyTo || 'Destination Pump',
            ttNumber: cleanTT,
            driverName,
            driverPhone,
            managerPhone: '-',
            officePhone: '+91 97775 12555'
          }
        })
        .catch(() => {});
    } catch (e) {
      console.warn('[loadingService] Reliance supply WA error:', e);
    }

    return updatedParent;
  },

  // 3. BOOK SHORTAGE & DECANTATION LOSS REPORT (Trip End -> Dashboard)
  bookShortage: async (loadingId, shortageData) => {
    const loading = await dbHelper.get('ttLoadings', loadingId);
    if (!loading) throw new Error('TT Loading record not found');

    const hsdLossLtr = Number(shortageData.hsdLossLtr || 0);
    const hsdLossAmt = Number(shortageData.hsdLossAmt || 0);
    const msLossLtr = Number(shortageData.msLossLtr || 0);
    const msLossAmt = Number(shortageData.msLossAmt || 0);

    // In Reliance: LOAD + SUPPLY = new trip shortage
    const supplyHsdLossLtr = Number(shortageData.supplyHsdLossLtr || 0);
    const supplyHsdLossAmt = Number(shortageData.supplyHsdLossAmt || 0);
    const supplyMsLossLtr = Number(shortageData.supplyMsLossLtr || 0);
    const supplyMsLossAmt = Number(shortageData.supplyMsLossAmt || 0);

    const totalLossAmt = hsdLossAmt + msLossAmt + supplyHsdLossAmt + supplyMsLossAmt;

    const payload = {
      shortageBooked: true,
      status: 'Completed / Shortage Booked',
      unloadingDate: shortageData.unloadingDate || new Date().toISOString().slice(0, 10),
      shortageDetails: {
        hsdLossLtr,
        hsdLossAmt,
        msLossLtr,
        msLossAmt,
        supplyHsdLossLtr,
        supplyHsdLossAmt,
        supplyMsLossLtr,
        supplyMsLossAmt,
        totalLossAmt,
        unloadingDate: shortageData.unloadingDate || new Date().toISOString().slice(0, 10),
        tripEndedAt: new Date().toISOString()
      }
    };

    return dbHelper.update('ttLoadings', loadingId, payload);
  },

  // 4. TOLL CHECK & INTERACTIVE TRIP ALLOCATION
  listTollSummary: async (ttNumber, month) => {
    await loadingService.initSeeds();
    const allLoadings = await dbHelper.list('ttLoadings');
    const matched = allLoadings.filter(l =>
      (!ttNumber || (l.ttNumber || '').toUpperCase() === ttNumber.toUpperCase()) &&
      (!month || (l.loadingDate || '').startsWith(month))
    );

    const totalTrips = matched.length;
    const totalTolls = matched.reduce((sum, l) => {
      const loadTolls = Number(l.tollsAllocated || 0);
      const supplyTolls = Number(l.supplyTrip?.supplyTollsAllocated || 0);
      return sum + loadTolls + supplyTolls;
    }, 0);

    const totalTollAmt = matched.reduce((sum, l) => {
      const loadAmt = Number(l.totalTollAmount || 0);
      const supplyAmt = Number(l.supplyTrip?.supplyTollAmount || 0);
      return sum + loadAmt + supplyAmt;
    }, 0);

    return {
      trips: matched,
      totalTrips,
      totalTolls,
      totalTollAmt
    };
  },

  // 5. FREIGHT CHECK & DEDUCTION REPORT
  getFreightCheckReport: async (filters = {}) => {
    await loadingService.initSeeds();
    let loadings = await dbHelper.list('ttLoadings');

    if (filters.ttNumber) {
      loadings = loadings.filter(l => (l.ttNumber || '').toUpperCase() === filters.ttNumber.toUpperCase());
    }
    if (filters.company && filters.company !== 'ALL') {
      loadings = loadings.filter(l => (l.company || '').toUpperCase() === filters.company.toUpperCase());
    }

    return loadings.map(l => {
      const tripFreight = Number(l.estimatedFreight || 0);
      const actualFreight = tripFreight;
      // Received freight defaults to 95-100% of actual
      const freightReceived = l.freightReceived !== undefined ? Number(l.freightReceived) : Math.round(actualFreight * 0.98);
      const deductionFreight = Math.max(0, actualFreight - freightReceived);

      return {
        id: l.id,
        ttNumber: l.ttNumber,
        company: l.company,
        loadingDate: l.loadingDate,
        invoiceNo: l.invoiceNo,
        from: l.fromPlantName || l.fromPlantCode,
        to: l.toRoName || l.toRoCode,
        tripDetailsFreight: tripFreight,
        actualFreight,
        freightReceived,
        deductionFreight,
        status: l.status
      };
    });
  },

  // 6. DRIVER EXPENSE & TRANSACTION MANAGEMENT
  listDriverExpenses: async (filters = {}) => {
    await loadingService.initSeeds();
    let expenses = await dbHelper.list('driverExpenses');

    if (filters.ttNumber) {
      expenses = expenses.filter(e => (e.ttNumber || '').toUpperCase() === filters.ttNumber.toUpperCase());
    }
    if (filters.transactionType && filters.transactionType !== 'All') {
      expenses = expenses.filter(e => e.transactionType === filters.transactionType);
    }
    if (filters.company && filters.company !== 'ALL') {
      expenses = expenses.filter(e => (e.company || '').toUpperCase() === filters.company.toUpperCase());
    }

    return expenses.sort((a, b) => new Date(b.transactionDate || b.createdAt) - new Date(a.transactionDate || a.createdAt));
  },

  createDriverExpense: async (expenseData) => {
    if (!expenseData.ttNumber) throw new Error('TT Number is required');
    if (!expenseData.driverName) throw new Error('Driver Name is required');
    if (!expenseData.amount || Number(expenseData.amount) <= 0) throw new Error('Valid Expense Amount is required');

    const cleanTT = expenseData.ttNumber.trim().toUpperCase();
    const newExpense = {
      ...expenseData,
      id: `dexp_${Date.now()}`,
      ttNumber: cleanTT,
      amount: Number(expenseData.amount),
      transactionDate: expenseData.transactionDate || new Date().toISOString().slice(0, 10),
      transactionMode: expenseData.transactionMode || 'UPI Bank Transfer',
      transactionType: expenseData.transactionType || 'Advance',
      status: 'Approved',
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('driverExpenses', newExpense, newExpense.id);
    return newExpense;
  },

  // 7. MAINTENANCE & WORKSHOP REDIRECT WORKFLOW
  listMaintenanceLogs: async (filters = {}) => {
    await loadingService.initSeeds();
    let logs = await dbHelper.list('maintenanceLogs');

    if (filters.ttNumber) {
      logs = logs.filter(m => (m.ttNumber || '').toUpperCase() === filters.ttNumber.toUpperCase());
    }
    if (filters.status && filters.status !== 'All') {
      logs = logs.filter(m => m.status === filters.status);
    }

    return logs.sort((a, b) => new Date(b.inDate || b.createdAt) - new Date(a.inDate || a.createdAt));
  },

  createMaintenanceLog: async (data) => {
    if (!data.ttNumber) throw new Error('Vehicle TT Number is required');
    if (!data.description) throw new Error('Maintenance Description is required');

    const amt = Number(data.amount || 0);
    const gstSlab = Number(data.gstSlab || (data.gstApplicable ? 18 : 0));
    const gstAmount = data.gstApplicable ? Number((amt * (gstSlab / 100)).toFixed(2)) : 0;
    const totalWithGst = Math.round(amt + gstAmount);

    const newLog = {
      ...data,
      id: `maint_${Date.now()}`,
      ttNumber: data.ttNumber.trim().toUpperCase(),
      inDate: data.inDate || new Date().toISOString().slice(0, 10),
      amount: amt,
      gstSlab,
      gstAmount,
      totalWithGst,
      status: data.status || 'Garage Accepted',
      actionType: data.actionType || 'Normal Service',
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('maintenanceLogs', newLog, newLog.id);
    return newLog;
  },

  updateMaintenanceLog: async (id, updates) => {
    return dbHelper.update('maintenanceLogs', id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  }
};
