import { dbHelper } from './dbHelper.js';
import { companyService } from './companyService.js';
import { employeeService } from './employeeService.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';

export const ttService = {
  listTTs: async (filters = {}, includeInactive = false) => {
    const list = await dbHelper.list('tts', filters);
    if (includeInactive) return list;
    return list.filter(t => t.isActive !== false);
  },

  getTT: async (id) => {
    return dbHelper.get('tts', id);
  },

  createTT: async (ttData) => {
    const {
      ttNumber,
      companyId = '',
      companyCode = '',
      subCompanyId = '',
      driverId = '',
      managerId = '',
      plantId = '',
      plantName = '',
      capacityKL = 20,
      wheels = null,
      manufacturer = '',
      engineNo = '',
      chassisNo = '',
      mileage = null,
      status = 'Active'
    } = ttData;

    if (!ttNumber || !ttNumber.trim()) throw new Error('TT / IT Number is required');
    const cleanTTNo = ttNumber.trim().toUpperCase();

    // Duplicate check (only block active TTs; allow re-creating over soft-deleted TTs)
    const existing = await ttService.listTTs({}, true);
    const dup = existing.find(t => (t.ttNumber || '').toUpperCase() === cleanTTNo && t.isActive !== false);
    if (dup) throw new Error(`Tanker Truck ${cleanTTNo} already exists in TT Master.`);

    // Fetch display names
    let companyName = ttData.companyName || '';
    let resolvedCompanyCode = (companyCode || '').trim().toUpperCase();
    let subCompanyName = ttData.subCompanyName || '';
    let driverName = ttData.driverName || '';
    let managerName = ttData.managerName || '';

    if (companyId) {
      const comp = await companyService.getCompany(companyId);
      if (comp) {
        companyName = comp.name;
        if (!resolvedCompanyCode) resolvedCompanyCode = (comp.code || '').toUpperCase();
      }
    }
    if (subCompanyId) {
      const sub = await companyService.getSubCompany(subCompanyId);
      if (sub) subCompanyName = sub.name;
    }
    if (driverId) {
      const driver = await employeeService.getEmployee(driverId);
      if (driver) driverName = driver.name;
      const activeTTs = await ttService.listTTs({}, false);
      const assignedOther = activeTTs.find(t =>
        (t.driverId && t.driverId === driverId) ||
        (driverName && t.driverName && t.driverName.trim().toLowerCase() === driverName.trim().toLowerCase())
      );
      if (assignedOther) {
        throw new Error(`Driver "${driverName || driverId}" is already assigned to TT ${assignedOther.ttNumber}. Shift or unassign the driver first.`);
      }
    }
    if (managerId) {
      const manager = await employeeService.getEmployee(managerId);
      if (manager) managerName = manager.name;
    }

    const newTT = await dbHelper.create('tts', {
      ttNumber: cleanTTNo,
      companyId,
      companyName,
      companyCode: resolvedCompanyCode,
      subCompanyId,
      subCompanyName,
      driverId,
      driverName,
      managerId,
      managerName,
      plantId,
      plantName,
      capacityKL: Number(capacityKL) || 20,
      wheels: wheels !== null && wheels !== undefined && wheels !== '' ? (isNaN(Number(wheels)) ? wheels : Number(wheels)) : null,
      manufacturer,
      engineNo,
      chassisNo,
      mileage: mileage !== null && mileage !== undefined && mileage !== '' ? Number(mileage) : null,
      status,
      isActive: true
    }, cleanTTNo);

    // Sync driver's employee record so Employee Master shows Assigned + TT Number
    if (driverId) {
      await dbHelper.update('employees', driverId, {
        ttId: newTT.id,
        ttNumber: cleanTTNo
      });
    }

    // Initial assignment history
    if (companyId && subCompanyId) {
      await dbHelper.create('ttHistory', {
        ttId: newTT.id,
        ttNumber: cleanTTNo,
        action: 'ASSIGNED',
        actionDate: new Date().toISOString().slice(0, 10),
        newCompanyId: companyId,
        newCompanyName: companyName,
        newSubCompanyId: subCompanyId,
        newSubCompanyName: subCompanyName,
        notes: 'Initial assignment upon TT creation'
      });
    }

    whatsappApiMasterService.syncTTToWaMaster(newTT).catch(() => {});

    return newTT;
  },

  updateTT: async (id, updates) => {
    if (!id) throw new Error('TT ID is required');

    const prevTT = await ttService.getTT(id);
    const cleanUpdates = { ...updates };
    if (cleanUpdates.ttNumber) {
      cleanUpdates.ttNumber = String(cleanUpdates.ttNumber).trim().toUpperCase();
    }
    if (cleanUpdates.companyId) {
      const comp = await companyService.getCompany(cleanUpdates.companyId);
      if (comp) {
        cleanUpdates.companyName = comp.name;
        if (!cleanUpdates.companyCode) cleanUpdates.companyCode = (comp.code || '').toUpperCase();
      }
    }
    if (cleanUpdates.companyCode) {
      cleanUpdates.companyCode = String(cleanUpdates.companyCode).trim().toUpperCase();
    }

    // If driverId changed, validate uniqueness & update driverName
    if (cleanUpdates.driverId) {
      const driver = await employeeService.getEmployee(cleanUpdates.driverId);
      if (driver) cleanUpdates.driverName = driver.name;
      const activeTTs = await ttService.listTTs({}, false);
      const assignedOther = activeTTs.find(t =>
        t.id !== id && (
          (t.driverId && t.driverId === cleanUpdates.driverId) ||
          (cleanUpdates.driverName && t.driverName && t.driverName.trim().toLowerCase() === cleanUpdates.driverName.trim().toLowerCase())
        )
      );
      if (assignedOther) {
        throw new Error(`Driver "${cleanUpdates.driverName || cleanUpdates.driverId}" is already assigned to TT ${assignedOther.ttNumber}. Shift or unassign the driver first.`);
      }
    } else if (cleanUpdates.driverId === '') {
      cleanUpdates.driverName = '';
    }
    // If managerId changed, update managerName
    if (cleanUpdates.managerId) {
      const manager = await employeeService.getEmployee(cleanUpdates.managerId);
      if (manager) cleanUpdates.managerName = manager.name;
    } else if (cleanUpdates.managerId === '') {
      cleanUpdates.managerName = '';
    }

    const updated = await dbHelper.update('tts', id, cleanUpdates);

    // Two-way sync with Employee Master when driver assignment changes
    const targetTTNo = cleanUpdates.ttNumber || prevTT?.ttNumber || '';
    if (cleanUpdates.driverId !== undefined) {
      if (prevTT?.driverId && prevTT.driverId !== cleanUpdates.driverId) {
        await dbHelper.update('employees', prevTT.driverId, { ttId: '', ttNumber: '' }).catch(() => {});
      }
      if (cleanUpdates.driverId) {
        await dbHelper.update('employees', cleanUpdates.driverId, { ttId: id, ttNumber: targetTTNo }).catch(() => {});
      }
    }

    whatsappApiMasterService.syncTTToWaMaster(updated).catch(() => {});

    return updated;
  },

  deleteTT: async (id, soft = true) => {
    const prevTT = await ttService.getTT(id);
    if (prevTT?.driverId) {
      await dbHelper.update('employees', prevTT.driverId, { ttId: '', ttNumber: '' }).catch(() => {});
    }
    return dbHelper.delete('tts', id, soft);
  },

  // --- Assign TT to Company / Sub-Company ---
  assignTT: async (ttId, companyId, subCompanyId, date = new Date().toISOString().slice(0, 10)) => {
    const tt = await ttService.getTT(ttId);
    if (!tt) throw new Error('Vehicle record not found');

    const comp = await companyService.getCompany(companyId);
    const sub = await companyService.getSubCompany(subCompanyId);
    if (!comp || !sub) throw new Error('Valid Company and Sub-Company required for assignment');

    await dbHelper.update('tts', ttId, {
      companyId,
      companyName: comp.name,
      subCompanyId,
      subCompanyName: sub.name,
      status: 'Active'
    });

    await dbHelper.create('ttHistory', {
      ttId: tt.id,
      ttNumber: tt.ttNumber,
      action: 'ASSIGNED',
      actionDate: date,
      previousCompanyId: tt.companyId || '',
      previousCompanyName: tt.companyName || '',
      previousSubCompanyId: tt.subCompanyId || '',
      previousSubCompanyName: tt.subCompanyName || '',
      newCompanyId: companyId,
      newCompanyName: comp.name,
      newSubCompanyId: subCompanyId,
      newSubCompanyName: sub.name,
      notes: `Assigned to ${comp.name} / ${sub.name}`
    });

    return { success: true };
  },

  // --- Shift TT to another Company / Sub-Company ---
  shiftTT: async ({ ttId, date, newCompanyId, newSubCompanyId, notes = '' }) => {
    if (!ttId) throw new Error('TT selection required');
    if (!date) throw new Error('Shift Date is required');
    if (!newCompanyId || !newSubCompanyId) throw new Error('New Company and Sub-Company required');

    const tt = await ttService.getTT(ttId);
    if (!tt) throw new Error('Vehicle record not found');

    const newComp = await companyService.getCompany(newCompanyId);
    const newSub = await companyService.getSubCompany(newSubCompanyId);
    if (!newComp || !newSub) throw new Error('Target Company or Sub-company not found');

    // Update TT current state
    await dbHelper.update('tts', ttId, {
      companyId: newCompanyId,
      companyName: newComp.name,
      subCompanyId: newSubCompanyId,
      subCompanyName: newSub.name,
      status: 'Active'
    });

    // Record immutable shift history
    const historyRecord = await dbHelper.create('ttHistory', {
      ttId: tt.id,
      ttNumber: tt.ttNumber,
      action: 'SHIFTED',
      actionDate: date,
      previousCompanyId: tt.companyId || '',
      previousCompanyName: tt.companyName || '',
      previousSubCompanyId: tt.subCompanyId || '',
      previousSubCompanyName: tt.subCompanyName || '',
      newCompanyId,
      newCompanyName: newComp.name,
      newSubCompanyId,
      newSubCompanyName: newSub.name,
      notes: notes || `Shifted from ${tt.companyName || 'None'} to ${newComp.name} / ${newSub.name}`
    });

    return historyRecord;
  },

  // --- Mark Sold ---
  markSold: async ({ ttId, soldDate, amount = 0, notes = '' }) => {
    if (!ttId) throw new Error('TT selection required');
    if (!soldDate) throw new Error('Sold Date is required');

    const tt = await ttService.getTT(ttId);
    if (!tt) throw new Error('Vehicle record not found');

    const cleanAmount = amount !== '' && amount !== null && amount !== undefined ? Number(amount) : 0;

    await dbHelper.update('tts', ttId, {
      status: 'Sold',
      soldDate,
      soldAmount: cleanAmount,
      driverId: '',
      driverName: '',
      isActive: false
    });
    if (tt.driverId) {
      await dbHelper.update('employees', tt.driverId, { ttId: '', ttNumber: '' }).catch(() => {});
    }

    return dbHelper.create('ttHistory', {
      ttId: tt.id,
      ttNumber: tt.ttNumber,
      action: 'SOLD',
      actionDate: soldDate,
      amount: cleanAmount,
      previousCompanyId: tt.companyId || '',
      previousCompanyName: tt.companyName || '',
      notes: notes || (cleanAmount > 0 ? `Vehicle sold for ₹${cleanAmount.toLocaleString('en-IN')}` : 'Vehicle sold out of fleet')
    });
  },

  // --- Mark Scrap ---
  markScrap: async ({ ttId, scrapDate, amount = 0, notes = '' }) => {
    if (!ttId) throw new Error('TT selection required');
    if (!scrapDate) throw new Error('Scrap Date is required');

    const tt = await ttService.getTT(ttId);
    if (!tt) throw new Error('Vehicle record not found');

    const cleanAmount = amount !== '' && amount !== null && amount !== undefined ? Number(amount) : 0;

    await dbHelper.update('tts', ttId, {
      status: 'Scrap',
      scrapDate,
      scrapAmount: cleanAmount,
      driverId: '',
      driverName: '',
      isActive: false
    });
    if (tt.driverId) {
      await dbHelper.update('employees', tt.driverId, { ttId: '', ttNumber: '' }).catch(() => {});
    }

    return dbHelper.create('ttHistory', {
      ttId: tt.id,
      ttNumber: tt.ttNumber,
      action: 'SCRAP',
      actionDate: scrapDate,
      amount: cleanAmount,
      previousCompanyId: tt.companyId || '',
      previousCompanyName: tt.companyName || '',
      notes: notes || (cleanAmount > 0 ? `Vehicle scrapped for ₹${cleanAmount.toLocaleString('en-IN')}` : 'Vehicle marked as scrap')
    });
  },

  // --- History Log for a TT / Fleet-wide TT Transfer History ---
  listTTHistory: async (ttId = null) => {
    const list = ttId
      ? await dbHelper.list('ttHistory', { ttId }, 'actionDate', 'desc')
      : await dbHelper.list('ttHistory', {}, 'actionDate', 'desc');
    return list || [];
  }
};
