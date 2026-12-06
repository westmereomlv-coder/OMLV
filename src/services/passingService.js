import { dbHelper } from './dbHelper.js';

const COLLECTION = 'assetPassingRequests';

export const passingService = {
  listPassingRequests: async (filters = {}) => {
    let list = (await dbHelper.list(COLLECTION)) || [];
    list = list.filter((item) => item.isActive !== false);

    if (filters.moduleType && filters.moduleType !== 'All') {
      list = list.filter((item) => item.moduleType === filters.moduleType);
    }
    if (filters.status && filters.status !== 'All') {
      list = list.filter((item) => (item.status || 'Pending Passing') === filters.status);
    }

    return list.sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
  },

  createPassingRequest: async ({
    moduleType,
    actionType,
    itemId = '',
    srNo = '',
    brandModel = '',
    ttNumber = '',
    axlePosition = '',
    partyName = '',
    amount = 0,
    date = new Date().toISOString().slice(0, 10),
    details = ''
  }) => {
    const id = `PASS-${moduleType.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const record = {
      id,
      moduleType, // 'Tyre' | 'Battery'
      actionType,
      itemId,
      srNo: String(srNo || '').toUpperCase(),
      brandModel,
      ttNumber: String(ttNumber || '').toUpperCase(),
      axlePosition,
      partyName,
      amount: Number(amount || 0),
      date,
      details,
      status: 'Pending Passing',
      passedBy: null,
      passedAt: null,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: '',
      createdAt: new Date().toISOString()
    };
    await dbHelper.create(COLLECTION, record, id, { silent: true });
    return record;
  },

  approvePassingRequest: async (id, passedBy = 'Super Administrator') => {
    const req = await dbHelper.get(COLLECTION, id);
    if (!req) throw new Error('Passing request not found');

    const now = new Date().toISOString();
    const updated = await dbHelper.update(COLLECTION, id, {
      status: 'Passed',
      passedBy,
      passedAt: now,
      updatedAt: now
    });

    // Post financial impact to Ledger / Credit Bills if amount > 0
    if (Number(req.amount || 0) > 0) {
      const creditBillId = `CRD-${id}`;
      await dbHelper.create(
        'creditBills',
        {
          id: creditBillId,
          srNo: ((await dbHelper.list('creditBills')) || []).length + 1,
          billNo: id,
          date: req.date || now.slice(0, 10),
          description: `${req.moduleType} ${req.actionType}: ${req.srNo} (${req.brandModel}) ${req.details ? `- ${req.details}` : ''}`.trim(),
          ttNo: req.ttNumber || '',
          manager: passedBy,
          amount: Number(req.amount || 0),
          vendor: req.partyName || `${req.moduleType} Vendor`,
          category: req.moduleType,
          ledgerSync: 'Synced',
          createdAt: now
        },
        creditBillId,
        { silent: true }
      );
    }

    return { ...req, ...updated };
  },

  rejectPassingRequest: async (id, reason = 'Rejected by Client', rejectedBy = 'Super Administrator') => {
    const now = new Date().toISOString();
    return dbHelper.update(COLLECTION, id, {
      status: 'Rejected',
      rejectionReason: reason,
      rejectedBy,
      rejectedAt: now,
      updatedAt: now
    });
  }
};
