import { dbHelper } from './dbHelper.js';
import { loadingService } from './loadingService.js';
import { garageService } from './garageService.js';
import { spareService } from './spareService.js';
import { workAllocationService } from './workAllocationService.js';

export const DAILY_MAINTENANCE_CATEGORIES = [
  'Hydraulic & Welding',
  'Brakes & Air Pressure',
  'Axle, Leaf Spring & Hub Greasing',
  'Engine Oil, Coolant & Filter',
  'AdBlue / DEF Top-up',
  'Tyre Puncture & Tube Repair',
  'Electrical, Battery & Lights',
  'Tanker Valve, Gasket & Calibration',
  'Body Paint & Washing',
  'Spare Part Purchase',
  'Highway Emergency Repair',
  'General Daily Maintenance'
];

export const CHECKLIST_ITEMS = [
  { key: 'brakesAir', label: 'Brakes & Air Pressure' },
  { key: 'tyresNuts', label: 'Tyres & Wheel Nuts' },
  { key: 'engineOilCoolant', label: 'Engine Oil & Coolant' },
  { key: 'adBlueDef', label: 'AdBlue / DEF Level' },
  { key: 'tankerValves', label: 'Tanker Valves & Seal' },
  { key: 'lightsReflectors', label: 'Lights, Horn & Reflectors' },
  { key: 'earthingFire', label: 'Earthing & Fire Extinguisher' }
];

export const VOUCHER_COLLECTION = 'dailyMaintenanceVouchers';
export const CHECK_COLLECTION = 'dailyMaintenanceChecks';

export const dailyMaintenanceService = {
  // 1. Daily Maintenance Vouchers (QR / Cash / Highway Repairs)
  listVouchers: async (filters = {}) => {
    let list = await dbHelper.list(VOUCHER_COLLECTION);
    list = (list || []).filter(item => item.isActive !== false);

    if (filters.ttNumber) {
      const q = filters.ttNumber.toLowerCase();
      list = list.filter(v => (v.ttNumber || '').toLowerCase().includes(q));
    }
    if (filters.status && filters.status !== 'All') {
      list = list.filter(v => (v.status || 'Pending') === filters.status);
    }

    return list.sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
  },

  createVoucher: async (data) => {
    if (!data.ttNumber || !String(data.ttNumber).trim()) {
      throw new Error('Vehicle (TT No.) is required');
    }
    const amt = Number(data.amount);
    if (!amt || amt <= 0) {
      throw new Error('Valid Payment Amount (₹) is required');
    }

    const voucherId = `DM-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;
    const now = new Date();
    const newVoucher = {
      id: voucherId,
      ttNumber: String(data.ttNumber).trim().toUpperCase(),
      company: data.company || '',
      subCompany: data.subCompany || '',
      category: data.category || 'General Daily Maintenance',
      staffName: data.staffName || 'Field Staff',
      staffRole: data.staffRole || 'Field Staff',
      vendorName: data.vendorName || '',
      description: (data.description || 'Daily maintenance expense').trim(),
      amount: Number(amt.toFixed(2)),
      paymentMode: data.paymentMode || 'UPI / QR',
      payingBank: data.payingBank || '',
      utrRef: data.utrRef || '',
      receiptImage: data.receiptImage || '',
      receiptFileName: data.receiptFileName || '',
      hasAudioMemo: Boolean(data.hasAudioMemo),
      audioDuration: data.audioDuration || '0:00',
      audioDataUrl: data.audioDataUrl || '',
      status: data.status || 'Done',
      adminPassed: data.adminPassed !== undefined ? Boolean(data.adminPassed) : true,
      passedAt: data.passedAt || now.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }),
      passedBy: data.passedBy || 'Direct Ledger Entry',
      staffVerifiedDone: true,
      verifiedAt: data.verifiedAt || now.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }),
      rejectionReason: '',
      date: data.date || now.toISOString().slice(0, 10),
      time: data.time || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAt: now.toISOString()
    };

    const created = await dbHelper.create(VOUCHER_COLLECTION, newVoucher, voucherId);

    // Direct Ledger Posting (No passing required for Daily Maintenance)
    try {
      const creditBillId = `CRD-${voucherId}`;
      await dbHelper.create(
        'creditBills',
        {
          id: creditBillId,
          billNo: voucherId,
          date: newVoucher.date,
          description: `${newVoucher.category}: ${newVoucher.description}`,
          ttNo: newVoucher.ttNumber,
          manager: newVoucher.staffName,
          amount: newVoucher.amount,
          vendor: newVoucher.vendorName || newVoucher.payingBank || 'Daily Maintenance',
          category: 'Daily Maintenance',
          ledgerSync: 'Direct Posted',
          createdAt: now.toISOString()
        },
        creditBillId,
        { silent: true }
      );
    } catch (err) {
      console.warn('[dailyMaintenanceService] Direct ledger sync note:', err);
    }

    return created;
  },

  updateVoucher: async (id, updates) => {
    if (!id) throw new Error('Voucher ID is required');
    return dbHelper.update(VOUCHER_COLLECTION, id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  },

  passVoucher: async (id, { payingBank = '', passedBy = 'Daily Maintenance Admin', utrRef = '' } = {}) => {
    const nowStr = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
    return dailyMaintenanceService.updateVoucher(id, {
      payingBank,
      utrRef,
      adminPassed: true,
      passedBy,
      passedAt: nowStr,
      status: 'Passed'
    });
  },

  markStaffDone: async (id, verifiedBy = 'Field Staff') => {
    const nowStr = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
    return dailyMaintenanceService.updateVoucher(id, {
      staffVerifiedDone: true,
      verifiedBy,
      verifiedAt: nowStr,
      status: 'Done'
    });
  },

  rejectVoucher: async (id, { reason = 'Rejected by Daily Maintenance Admin', rejectedBy = 'Daily Maintenance Admin' } = {}) => {
    return dailyMaintenanceService.updateVoucher(id, {
      adminPassed: false,
      staffVerifiedDone: false,
      status: 'Rejected',
      rejectionReason: reason,
      rejectedBy,
      rejectedAt: new Date().toISOString()
    });
  },

  deleteVoucher: async (id) => {
    return dbHelper.delete(VOUCHER_COLLECTION, id, true);
  },

  // 2. Daily Vehicle Inspection Checklist
  listChecks: async () => {
    let list = await dbHelper.list(CHECK_COLLECTION);
    list = (list || []).filter(item => item.isActive !== false);
    return list.sort((a, b) => new Date(b.createdAt || b.checkDate) - new Date(a.createdAt || a.checkDate));
  },

  createCheck: async (data) => {
    if (!data.ttNumber || !String(data.ttNumber).trim()) {
      throw new Error('Vehicle (TT No.) is required for daily inspection');
    }
    const checkId = `CHK-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;
    const now = new Date();
    const record = {
      id: checkId,
      ttNumber: String(data.ttNumber).trim().toUpperCase(),
      company: data.company || '',
      subCompany: data.subCompany || '',
      driverName: data.driverName || '',
      inspectorName: data.inspectorName || 'Daily Maintenance Admin',
      checkDate: data.checkDate || now.toISOString().slice(0, 10),
      odometerKm: Number(data.odometerKm || 0),
      checklist: data.checklist || {},
      overallStatus: data.overallStatus || 'Fit for Dispatch', // 'Fit for Dispatch' | 'Minor Repair Needed' | 'Hold - Send to Garage'
      remarks: (data.remarks || '').trim(),
      createdAt: now.toISOString()
    };
    return dbHelper.create(CHECK_COLLECTION, record, checkId);
  },

  updateCheck: async (id, updates) => {
    return dbHelper.update(CHECK_COLLECTION, id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  },

  deleteCheck: async (id) => {
    return dbHelper.delete(CHECK_COLLECTION, id, true);
  },

  // 3. Cross-Module Maintenance Aggregator
  loadAllMaintenanceStreams: async () => {
    const [vouchers, checks, serviceLogs, garageJobs, spareSales, workOrders] = await Promise.all([
      dailyMaintenanceService.listVouchers(),
      dailyMaintenanceService.listChecks(),
      loadingService.listMaintenanceLogs({}).catch(() => []),
      garageService.listRepairJobs({}).catch(() => []),
      spareService.listSpareSales({}).catch(() => []),
      workAllocationService.listWorkOrders({}).catch(() => [])
    ]);

    return {
      vouchers: vouchers || [],
      checks: checks || [],
      serviceLogs: serviceLogs || [],
      garageJobs: garageJobs || [],
      spareSales: spareSales || [],
      workOrders: workOrders || []
    };
  }
};
