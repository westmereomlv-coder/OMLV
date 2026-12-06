import { dbHelper, generateId } from './dbHelper.js';
import { vendorService } from './vendorService.js';

const DEFAULT_SPARE_USERS = [];

const DEFAULT_SAMPLE_SALES = [];

export const spareService = {
  // Initialize default seeds
  initSeeds: async () => {
    try {
      const allUsers = await dbHelper.list('users');
      for (const def of DEFAULT_SPARE_USERS) {
        const found = allUsers.find(u => u.id === def.id || (u.userId && u.userId.toLowerCase() === def.userId.toLowerCase()));
        if (!found) {
          await dbHelper.create('users', def, def.id);
        } else if (!found.documents || !found.verificationStatus) {
          // Merge enriched profile and document fields
          await dbHelper.update('users', found.id, {
            ...def,
            ...found,
            documents: found.documents || def.documents,
            verificationStatus: found.verificationStatus || def.verificationStatus,
            bankName: found.bankName || def.bankName,
            accountNo: found.accountNo || def.accountNo,
            accountHolder: found.accountHolder || def.accountHolder,
            ifscCode: found.ifscCode || def.ifscCode,
            upiId: found.upiId || def.upiId,
            gstn: found.gstn || def.gstn,
            pan: found.pan || def.pan,
            tradeLicense: found.tradeLicense || def.tradeLicense,
            altPhone: found.altPhone || def.altPhone,
            email: found.email || def.email,
            city: found.city || def.city,
            state: found.state || def.state,
            pincode: found.pincode || def.pincode,
            landmark: found.landmark || def.landmark,
            operatingHours: found.operatingHours || def.operatingHours,
            adminSuggestions: found.adminSuggestions !== undefined ? found.adminSuggestions : def.adminSuggestions,
            verifiedAt: found.verifiedAt || def.verifiedAt,
            verifiedBy: found.verifiedBy || def.verifiedBy
          });
        }
      }

      const allSales = await dbHelper.list('sparePartsSales');
      if (allSales.length === 0) {
        for (const sale of DEFAULT_SAMPLE_SALES) {
          await dbHelper.create('sparePartsSales', sale, sale.id);
        }
      }
    } catch (e) {
      console.warn('[spareService] initSeeds note:', e);
    }
  },

  // 1. Spare Vendor User Accounts
  listSpareVendors: async (includeInactive = false) => {
    await spareService.initSeeds();
    const users = await dbHelper.list('users');
    const spares = users.filter(u => u.role === 'Spare' || u.portalType === 'spare');
    if (includeInactive) return spares;
    return spares.filter(s => s.isActive !== false && s.status !== 'Inactive');
  },

  getSpareVendor: async (id) => {
    return dbHelper.get('users', id);
  },

  createSpareUser: async (data) => {
    if (!data.name || !data.name.trim()) throw new Error('Spare Store / Vendor Name is required');
    if (!data.userId || !data.userId.trim()) throw new Error('Login User ID is required');
    if (!data.password || !data.password.trim()) throw new Error('Password is required');

    const cleanUserId = data.userId.trim();
    const allUsers = await dbHelper.list('users');
    const dup = allUsers.find(u => u.userId && u.userId.toLowerCase() === cleanUserId.toLowerCase());
    if (dup) {
      throw new Error(`User ID "${cleanUserId}" already exists. Please choose a different User ID.`);
    }

    const spareId = `usr_spare_${Date.now()}`;
    const newSpareUser = {
      id: spareId,
      userId: cleanUserId,
      name: data.name.trim(),
      contactPerson: (data.contactPerson || '').trim(),
      mobile: (data.mobile || '').trim(),
      address: (data.address || '').trim(),
      category: (data.category || 'Filters, Bearings & Consumables').trim(),
      role: 'Spare',
      portalType: 'spare',
      password: data.password.trim(),
      status: data.status || 'Active',
      isActive: data.status !== 'Inactive',
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('users', newSpareUser, spareId);

    // Also auto-sync to Vendor Master (Vendor Category: SPARE)
    try {
      await vendorService.createVendor({
        name: newSpareUser.name,
        nickname: newSpareUser.contactPerson || newSpareUser.userId,
        vendorType: 'SPARE',
        address: newSpareUser.address,
        mobile: newSpareUser.mobile,
        gstn: (data.gstn || '').trim()
      });
    } catch (ve) {
      console.info('[spareService] Vendor sync note:', ve.message);
    }

    return newSpareUser;
  },

  updateSpareUser: async (id, updates) => {
    return dbHelper.update('users', id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  },

  deleteSpareUser: async (id, soft = true) => {
    if (soft) {
      return dbHelper.update('users', id, {
        status: 'Inactive',
        isActive: false,
        updatedAt: new Date().toISOString()
      });
    }
    return dbHelper.delete('users', id);
  },

  updateSpareProfile: async (id, profileData) => {
    const existing = await dbHelper.get('users', id);
    const updated = await dbHelper.update('users', id, {
      ...profileData,
      verificationStatus: existing?.verificationStatus === 'Changes Suggested' ? 'Pending Verification' : (profileData.verificationStatus || existing?.verificationStatus || 'Pending Verification'),
      profileUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // Update current session user in local storage if applicable
    try {
      const stored = localStorage.getItem('omlv_session_user');
      if (stored) {
        const session = JSON.parse(stored);
        if (session.id === id || session.uid === id) {
          localStorage.setItem('omlv_session_user', JSON.stringify({ ...session, ...updated }));
        }
      }
    } catch (e) {
      console.warn('Storage sync note:', e);
    }

    return updated;
  },

  verifySpareProfile: async (id, { status, adminSuggestions = '', verifiedBy = 'Super Administrator' }) => {
    const updates = {
      verificationStatus: status, // 'Verified' | 'Changes Suggested' | 'Pending Verification'
      adminSuggestions: adminSuggestions || '',
      verifiedAt: status === 'Verified' ? new Date().toISOString() : '',
      verifiedBy: status === 'Verified' ? verifiedBy : '',
      suggestionDate: status === 'Changes Suggested' ? new Date().toISOString() : '',
      updatedAt: new Date().toISOString()
    };
    return dbHelper.update('users', id, updates);
  },

  uploadStaticDocument: async (id, docKey, fileMeta) => {
    const user = await dbHelper.get('users', id);
    const existingDocs = user?.documents || {};
    const updatedDocs = {
      ...existingDocs,
      [docKey]: {
        name: fileMeta.name,
        size: fileMeta.size || '1.1 MB',
        type: fileMeta.type || 'application/pdf',
        uploadDate: new Date().toISOString().split('T')[0],
        status: 'Uploaded',
        cloudinaryStatus: 'Pending Cloudinary Upload (Ready)'
      }
    };
    return dbHelper.update('users', id, {
      documents: updatedDocs,
      profileUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  },

  // 2. Spare Parts Issues / Sales Slips
  listSpareSales: async (filters = {}) => {
    await spareService.initSeeds();
    let sales = await dbHelper.list('sparePartsSales');

    if (filters.vendorId) {
      sales = sales.filter(s => s.vendorId === filters.vendorId);
    }
    if (filters.ttNumber) {
      sales = sales.filter(s => (s.ttNumber || '').toLowerCase().includes(filters.ttNumber.toLowerCase()));
    }
    if (filters.partCategory && filters.partCategory !== 'All') {
      sales = sales.filter(s => s.partCategory === filters.partCategory);
    }
    if (filters.billingStatus && filters.billingStatus !== 'All') {
      sales = sales.filter(s => s.billingStatus === filters.billingStatus);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      sales = sales.filter(s =>
        (s.slipNo || '').toLowerCase().includes(q) ||
        (s.partName || '').toLowerCase().includes(q) ||
        (s.partNo || '').toLowerCase().includes(q) ||
        (s.ttNumber || '').toLowerCase().includes(q) ||
        (s.issuedTo || '').toLowerCase().includes(q)
      );
    }

    return sales.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  },

  getSpareSale: async (id) => {
    return dbHelper.get('sparePartsSales', id);
  },

  createSpareSale: async (saleData) => {
    if (!saleData.ttNumber || !saleData.ttNumber.trim()) {
      throw new Error('Vehicle / Tanker Truck (TT) Number is required.');
    }
    if (!saleData.billNo && !saleData.slipNo) {
      throw new Error('Bill No. is mandatory.');
    }
    if (!saleData.description && !saleData.partName) {
      throw new Error('Description of spare parts is required.');
    }

    const allSales = await dbHelper.list('sparePartsSales');
    const srNo = allSales.length + 1;
    const billNo = (saleData.billNo || saleData.slipNo || `SPR-${new Date().getFullYear()}-${String(srNo).padStart(3, '0')}`).trim();
    const desc = (saleData.description || saleData.partName || 'Spare Parts Supply').trim();
    const amt = Number(saleData.amount !== undefined && saleData.amount !== '' ? saleData.amount : saleData.totalAmount) || 0;

    const newSale = {
      ...saleData,
      id: `sale_${Date.now()}`,
      srNo,
      billNo,
      slipNo: billNo,
      ttNumber: saleData.ttNumber.trim().toUpperCase(),
      description: desc,
      partName: desc,
      manager: saleData.manager || 'Sunil Kumar Behera (Fleet Manager)',
      amount: amt,
      totalAmount: amt,
      billPhoto: saleData.billPhoto || null,
      status: saleData.status || 'Pending Passing',
      billingStatus: saleData.billingStatus || (saleData.status === 'Paid' ? 'Paid' : (saleData.status === 'Passed by Admin' ? 'Billed' : 'Pending Approval')),
      date: saleData.date || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('sparePartsSales', newSale, newSale.id);
    return newSale;
  },

  updateSpareSale: async (id, updates) => {
    const payload = { ...updates };
    if (updates.amount !== undefined) {
      payload.amount = Number(updates.amount);
      payload.totalAmount = Number(updates.amount);
    } else if (updates.totalAmount !== undefined) {
      payload.amount = Number(updates.totalAmount);
      payload.totalAmount = Number(updates.totalAmount);
    }
    if (updates.billNo) {
      payload.slipNo = updates.billNo;
    }
    if (updates.description) {
      payload.partName = updates.description;
    }
    if (updates.status) {
      payload.billingStatus = updates.status === 'Paid' ? 'Paid' : (updates.status === 'Passed by Admin' ? 'Billed' : 'Pending Approval');
    }

    payload.updatedAt = new Date().toISOString();
    return dbHelper.update('sparePartsSales', id, payload);
  },

  deleteSpareSale: async (id) => {
    return dbHelper.delete('sparePartsSales', id);
  },

  // 3. Metrics Aggregator
  getSpareMetrics: async (vendorId = null) => {
    await spareService.initSeeds();
    let sales = await dbHelper.list('sparePartsSales');
    if (vendorId) {
      sales = sales.filter(s => s.vendorId === vendorId);
    }

    const totalBills = sales.length;
    const totalBilling = sales.reduce((sum, s) => sum + (Number(s.amount || s.totalAmount) || 0), 0);
    const pendingPayment = sales
      .filter(s => s.status === 'Pending Passing' || s.billingStatus === 'Pending Approval' || s.billingStatus === 'Pending')
      .reduce((sum, s) => sum + (Number(s.amount || s.totalAmount) || 0), 0);
    const passedBilling = sales
      .filter(s => s.status === 'Passed by Admin' || s.billingStatus === 'Billed' || s.status === 'Paid')
      .reduce((sum, s) => sum + (Number(s.amount || s.totalAmount) || 0), 0);
    const paidBilling = sales
      .filter(s => s.status === 'Paid' || s.billingStatus === 'Paid')
      .reduce((sum, s) => sum + (Number(s.amount || s.totalAmount) || 0), 0);

    return {
      totalBills,
      totalInvoices: totalBills,
      totalBilling,
      totalSalesAmount: totalBilling,
      pendingPayment,
      pendingSettlement: pendingPayment,
      passedBilling,
      paidBilling,
      recentSales: sales.slice(0, 5)
    };
  }
};
