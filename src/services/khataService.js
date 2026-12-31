import { dbHelper } from './dbHelper.js';
import { loadingService } from './loadingService';

const normTT = (v) => String(v || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
const normDate = (v) => String(v || '').split('T')[0];

export const khataService = {
  getKhataRecords: async ({ company, subCompany, ttNumber, month }) => {
    // Fetch real connected data in parallel (zero dummy fallbacks)
    const [allLoadings, khataEdits, allTolls, allDriverExpenses] = await Promise.all([
      loadingService.listLoadings({
        company: company === 'ALL' ? undefined : company,
        ttNumber: ttNumber === 'ALL' ? undefined : ttNumber
      }).catch(() => []),
      dbHelper.list('vehicleKhataEdits').catch(() => []),
      dbHelper.list('tollTransactions').catch(() => []),
      dbHelper.list('driverExpenses').catch(() => [])
    ]);

    const editMap = {};
    (khataEdits || []).forEach((e) => {
      if (e?.id) editMap[e.id] = e;
    });

    // Index real toll transactions by TT + date
    const tollByTTDate = new Map();
    (allTolls || []).forEach((t) => {
      if (t.isActive === false) return;
      const key = `${normTT(t.ttNumber)}_${normDate(t.date || t.transactionDate)}`;
      tollByTTDate.set(key, (tollByTTDate.get(key) || 0) + Number(t.amount || 0));
    });

    // Index real driver expenses by TT + date
    const expByTTDate = new Map();
    (allDriverExpenses || []).forEach((ex) => {
      if (ex.isActive === false) return;
      const key = `${normTT(ex.ttNumber)}_${normDate(ex.date || ex.expenseDate)}`;
      expByTTDate.set(key, (expByTTDate.get(key) || 0) + Number(ex.amount || 0));
    });

    let filtered = allLoadings || [];
    if (month && month !== 'ALL') {
      filtered = filtered.filter((l) => (l.loadingDate || '').startsWith(month));
    }
    if (subCompany && subCompany !== 'ALL') {
      filtered = filtered.filter((l) => (l.subCompany || '').toUpperCase().includes(subCompany.toUpperCase()));
    }

    return filtered.map((load, idx) => {
      const edit = editMap[load.id] || {};
      const key = `${normTT(load.ttNumber)}_${normDate(load.loadingDate)}`;

      const freightBilled = Number(load.estimatedFreight || 0);
      const freightReceived = edit.freightReceived !== undefined
        ? Number(edit.freightReceived)
        : (load.freightReceived !== undefined ? Number(load.freightReceived) : 0);

      // Strictly real values: manual override > linked record > trip field > 0 (never dummy 1200 / 3500)
      const tollPaid = edit.tollPaid !== undefined
        ? Number(edit.tollPaid)
        : Number(tollByTTDate.get(key) || load.tollAmount || 0);

      const driverAdvance = edit.driverAdvance !== undefined
        ? Number(edit.driverAdvance)
        : Number(expByTTDate.get(key) || load.driverAdvance || 0);

      const fuelCost = Number(
        load.hsdAmt !== undefined && load.hsdAmt !== null
          ? load.hsdAmt
          : Number(((Number(load.hsdGiven || 0)) * (Number(load.ppu || 0))).toFixed(2))
      );

      const netOperating = Number((freightBilled - (fuelCost + tollPaid + driverAdvance)).toFixed(2));

      return {
        id: load.id,
        srNo: idx + 1,
        loadingDate: load.loadingDate || '-',
        unloadingDate: edit.unloadingDate || load.unloadingDate || load.unloadingDateDisplay || '',
        fromPlant: load.fromPlantName || load.fromPlantCode || '-',
        toRo: load.toRoName || load.toRoCode || '-',
        rtkm: Number(load.rtkm || 0),
        hsdReq: Number(load.hsdReq || 0),
        hsdGiven: Number(load.hsdGiven || 0),
        fuelCost,
        tollPaid,
        driverAdvance,
        freightBilled,
        freightReceived,
        netOperating,
        remarks: edit.remarks || load.notes || '',
        ttNumber: load.ttNumber,
        company: load.company,
        subCompany: load.subCompany,
        status: load.status || 'Dispatched'
      };
    });
  },

  updateKhataCell: async (recordId, updates) => {
    const existing = (await dbHelper.get('vehicleKhataEdits', recordId)) || { id: recordId };
    const merged = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    await dbHelper.create('vehicleKhataEdits', merged, recordId);
    return merged;
  }
};
