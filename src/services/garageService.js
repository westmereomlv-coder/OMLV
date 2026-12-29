import { dbHelper, generateId } from './dbHelper.js';
import { vendorService } from './vendorService.js';

const DEFAULT_GARAGE_USERS = [];

const DEFAULT_SAMPLE_JOBS = [];

export const garageService = {
  // Ensure default garage users & initial sample jobs exist
  initSeeds: async () => {
    try {
      const allUsers = await dbHelper.list('users');
      for (const def of DEFAULT_GARAGE_USERS) {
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

      const allJobs = await dbHelper.list('garageRepairJobs');
      if (allJobs.length === 0) {
        for (const job of DEFAULT_SAMPLE_JOBS) {
          await dbHelper.create('garageRepairJobs', job, job.id);
        }
      }
    } catch (e) {
      console.warn('[garageService] initSeeds note:', e);
    }
  },

  // 1. Garage Users Management (merges Portal Login Users + Vendor Master Garage Workshops)
  listGarages: async (includeInactive = false) => {
    await garageService.initSeeds();
    const [users, vendors] = await Promise.all([
      dbHelper.list('users').catch(() => []),
      vendorService.listVendors({}, true).catch(() => [])
    ]);
    const userGarages = (users || []).filter(u => u.role === 'Garage' || u.portalType === 'garage');
    const vendorGarages = (vendors || [])
      .filter(v => {
        const cat = String(v.vendorCategory || v.category || v.type || '').toLowerCase();
        return cat.includes('garage') || cat.includes('workshop') || cat.includes('repair') || cat.includes('maintenance');
      })
      .map(v => ({
        ...v,
        role: v.role || 'Garage',
        portalType: 'garage',
        name: v.name || v.vendorName || 'Garage Workshop',
        city: v.city || v.address || '',
        contactPerson: v.contactPerson || v.ownerName || '',
        mobile: v.mobile || v.phone || '',
        gstn: v.gstn || v.gstNo || ''
      }));

    // Merge deduplicated by normalized id or name
    const merged = [...userGarages];
    const seenIds = new Set(userGarages.map(g => g.id));
    const seenNames = new Set(userGarages.map(g => String(g.name || '').trim().toLowerCase()).filter(Boolean));
    for (const vg of vendorGarages) {
      const nameKey = String(vg.name || '').trim().toLowerCase();
      if (!seenIds.has(vg.id) && (!nameKey || !seenNames.has(nameKey))) {
        merged.push(vg);
        seenIds.add(vg.id);
        if (nameKey) seenNames.add(nameKey);
      }
    }

    if (includeInactive) return merged;
    return merged.filter(g => g.isActive !== false && g.status !== 'Inactive');
  },

  getGarage: async (id) => {
    return dbHelper.get('users', id);
  },

  createGarageUser: async (data) => {
    if (!data.name || !data.name.trim()) throw new Error('Garage / Workshop Name is required');
    if (!data.userId || !data.userId.trim()) throw new Error('Login User ID is required');
    if (!data.password || !data.password.trim()) throw new Error('Password is required');

    const cleanUserId = data.userId.trim();
    const allUsers = await dbHelper.list('users');
    const dup = allUsers.find(u => u.userId && u.userId.toLowerCase() === cleanUserId.toLowerCase());
    if (dup) {
      throw new Error(`User ID "${cleanUserId}" already exists. Please choose a different User ID.`);
    }

    const garageId = `usr_garage_${Date.now()}`;
    const newGarageUser = {
      id: garageId,
      userId: cleanUserId,
      name: data.name.trim(),
      contactPerson: (data.contactPerson || '').trim(),
      mobile: (data.mobile || '').trim(),
      address: (data.address || '').trim(),
      specialization: (data.specialization || 'General Heavy Vehicle Repair').trim(),
      role: 'Garage',
      portalType: 'garage',
      password: data.password.trim(),
      status: data.status || 'Active',
      isActive: data.status !== 'Inactive',
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('users', newGarageUser, garageId);

    // Also auto-sync into Vendor Master (Vendor Category: GARAGE)
    try {
      await vendorService.createVendor({
        name: newGarageUser.name,
        nickname: newGarageUser.contactPerson || newGarageUser.userId,
        vendorType: 'GARAGE',
        address: newGarageUser.address,
        mobile: newGarageUser.mobile,
        gstn: (data.gstn || '').trim()
      });
    } catch (ve) {
      console.info('[garageService] Vendor sync note:', ve.message);
    }

    return newGarageUser;
  },

  updateGarageUser: async (id, updates) => {
    const updated = await dbHelper.update('users', id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    return updated;
  },

  deleteGarageUser: async (id, soft = true) => {
    if (soft) {
      return dbHelper.update('users', id, {
        status: 'Inactive',
        isActive: false,
        updatedAt: new Date().toISOString()
      });
    }
    return dbHelper.delete('users', id);
  },

  updateGarageProfile: async (id, profileData) => {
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

  verifyGarageProfile: async (id, { status, adminSuggestions = '', verifiedBy = 'Super Administrator' }) => {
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
        size: fileMeta.size || '1.2 MB',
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

  // 2. Repair Jobs / Job Cards Management
  listRepairJobs: async (filters = {}) => {
    await garageService.initSeeds();
    let jobs = await dbHelper.list('garageRepairJobs');

    if (filters.garageId) {
      jobs = jobs.filter(j => j.garageId === filters.garageId);
    }
    if (filters.status && filters.status !== 'All') {
      jobs = jobs.filter(j => j.status === filters.status);
    }
    if (filters.ttNumber) {
      jobs = jobs.filter(j => (j.ttNumber || '').toLowerCase().includes(filters.ttNumber.toLowerCase()));
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      jobs = jobs.filter(j =>
        (j.jobCardNo || '').toLowerCase().includes(q) ||
        (j.ttNumber || '').toLowerCase().includes(q) ||
        (j.driverName || '').toLowerCase().includes(q) ||
        (j.jobCategory || '').toLowerCase().includes(q) ||
        (j.workDone || '').toLowerCase().includes(q)
      );
    }

    return jobs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  },

  getRepairJob: async (id) => {
    return dbHelper.get('garageRepairJobs', id);
  },

  createRepairJob: async (jobData) => {
    if (!jobData.ttNumber || !jobData.ttNumber.trim()) {
      throw new Error('Vehicle / Tanker Truck (TT) Number is required.');
    }
    if (!jobData.billNo && !jobData.jobCardNo) {
      throw new Error('Bill No. is mandatory.');
    }

    const allJobs = await dbHelper.list('garageRepairJobs');
    const srNo = allJobs.length + 1;
    const billNo = (jobData.billNo || jobData.jobCardNo || `GRG-${new Date().getFullYear()}-${String(srNo).padStart(3, '0')}`).trim();

    const amt = Number(jobData.amount !== undefined ? jobData.amount : jobData.totalAmount) || 0;

    const newJob = {
      ...jobData,
      id: `job_${Date.now()}`,
      srNo,
      billNo,
      jobCardNo: billNo,
      ttNumber: jobData.ttNumber.trim().toUpperCase(),
      description: (jobData.description || jobData.workDone || jobData.problemReported || 'Vehicle repair and maintenance work').trim(),
      manager: jobData.manager || 'Sunil Kumar Behera (Fleet Manager)',
      amount: amt,
      totalAmount: amt,
      billPhoto: jobData.billPhoto || null,
      status: jobData.status || 'Pending Passing',
      paymentStatus: jobData.paymentStatus || 'Pending Passing',
      date: jobData.date || jobData.entryDate || new Date().toISOString().split('T')[0],
      entryDate: jobData.entryDate || jobData.date || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('garageRepairJobs', newJob, newJob.id);
    return newJob;
  },

  updateRepairJob: async (id, updates) => {
    const payload = { ...updates };
    if (updates.amount !== undefined) {
      payload.amount = Number(updates.amount);
      payload.totalAmount = Number(updates.amount);
    } else if (updates.totalAmount !== undefined) {
      payload.amount = Number(updates.totalAmount);
      payload.totalAmount = Number(updates.totalAmount);
    }
    if (updates.billNo) {
      payload.jobCardNo = updates.billNo;
    }
    payload.updatedAt = new Date().toISOString();
    return dbHelper.update('garageRepairJobs', id, payload);
  },

  deleteRepairJob: async (id) => {
    return dbHelper.delete('garageRepairJobs', id);
  },

  // 3. Metrics Aggregator
  getGarageMetrics: async (garageId = null) => {
    await garageService.initSeeds();
    let jobs = await dbHelper.list('garageRepairJobs');
    if (garageId) {
      jobs = jobs.filter(j => j.garageId === garageId);
    }

    const totalJobs = jobs.length;
    const totalBilling = jobs.reduce((sum, j) => sum + (Number(j.amount || j.totalAmount) || 0), 0);
    const pendingPayment = jobs
      .filter(j => j.status === 'Pending Passing' || j.paymentStatus === 'Pending Passing' || j.status === 'In Progress')
      .reduce((sum, j) => sum + (Number(j.amount || j.totalAmount) || 0), 0);
    const passedBilling = jobs
      .filter(j => j.status === 'Passed by Admin' || j.paymentStatus === 'Approved' || j.status === 'Paid')
      .reduce((sum, j) => sum + (Number(j.amount || j.totalAmount) || 0), 0);
    const inProgressJobs = jobs.filter(j => j.status === 'Pending Passing' || j.status === 'In Progress').length;
    const completedJobs = jobs.filter(j => j.status === 'Passed by Admin' || j.status === 'Paid' || j.status === 'Completed').length;

    return {
      totalJobs,
      inProgressJobs,
      completedJobs,
      totalBilling,
      pendingPayment,
      passedBilling,
      recentJobs: jobs.slice(0, 5)
    };
  }
};
