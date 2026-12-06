import { dbHelper } from './dbHelper.js';
import { loadingService } from './loadingService';

export const khataService = {
  getKhataRecords: async ({ company, subCompany, ttNumber, month }) => {
    // 1. Fetch real loadings from loadingService
    const allLoadings = await loadingService.listLoadings({
      company: company === 'ALL' ? undefined : company,
      ttNumber: ttNumber === 'ALL' ? undefined : ttNumber
    });

    // 2. Fetch any user-entered Khata overrides/edits from db
    const khataEdits = await dbHelper.list('vehicleKhataEdits');
    const editMap = {};
    khataEdits.forEach(e => {
      editMap[e.id] = e;
    });

    // 3. Filter by month if provided
    let filtered = allLoadings;
    if (month && month !== 'ALL') {
      filtered = filtered.filter(l => (l.loadingDate || '').startsWith(month));
    }

    if (subCompany && subCompany !== 'ALL') {
      filtered = filtered.filter(l => (l.subCompany || '').toUpperCase().includes(subCompany.toUpperCase()));
    }

    // Map into Khata structure
    const records = filtered.map((load, idx) => {
      const edit = editMap[load.id] || {};
      const freightBilled = Number(load.estimatedFreight || 0);
      const freightReceived = edit.freightReceived !== undefined ? Number(edit.freightReceived) : (load.freightReceived !== undefined ? Number(load.freightReceived) : freightBilled);
      const tollPaid = edit.tollPaid !== undefined ? Number(edit.tollPaid) : Number(load.tollAmount || 1200);
      const driverAdvance = edit.driverAdvance !== undefined ? Number(edit.driverAdvance) : Number(load.driverAdvance || 3500);
      const fuelCost = Number(load.hsdAmt || Math.round((load.hsdGiven || 0) * (load.ppu || 89.5)));
      const netOperating = freightReceived - (fuelCost + tollPaid + driverAdvance);

      return {
        id: load.id,
        srNo: idx + 1,
        loadingDate: load.loadingDate || '-',
        unloadingDate: edit.unloadingDate || load.unloadingDate || load.unloadingDateDisplay || '',
        fromPlant: load.fromPlantName || load.fromPlantCode || 'Depot',
        toRo: load.toRoName || load.toRoCode || 'Retail Outlet',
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
        status: load.status || 'Delivered'
      };
    });

    return records;
  },

  updateKhataCell: async (recordId, updates) => {
    const existing = (await dbHelper.get('vehicleKhataEdits', recordId)) || { id: recordId };
    const merged = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    await dbHelper.create('vehicleKhataEdits', merged, recordId);
    return merged;
  }
};

