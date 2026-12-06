import { dbHelper } from './dbHelper.js';
import { storageHelper } from './storageHelper.js';

async function syncDriverTTAssignment(empId, empName, designation, newTTId = '', newTTNumber = '') {
  if (designation !== 'Driver' || !empId) return;
  const allTTs = ((await dbHelper.list('tts')) || []).filter(t => t.isActive !== false);
  const currentlyAssigned = allTTs.filter(t => t.driverId === empId);

  if (newTTNumber || newTTId) {
    const targetTT = allTTs.find(t => t.id === newTTId || (t.ttNumber && t.ttNumber.toUpperCase() === String(newTTNumber).trim().toUpperCase()));
    if (targetTT) {
      if (targetTT.driverId && targetTT.driverId !== empId) {
        throw new Error(`TT ${targetTT.ttNumber} is already assigned to driver "${targetTT.driverName}". Unassign or shift that driver first.`);
      }
      for (const oldTT of currentlyAssigned) {
        if (oldTT.id !== targetTT.id) {
          await dbHelper.update('tts', oldTT.id, { driverId: '', driverName: '' });
        }
      }
      await dbHelper.update('tts', targetTT.id, { driverId: empId, driverName: empName });
    }
  } else {
    for (const oldTT of currentlyAssigned) {
      await dbHelper.update('tts', oldTT.id, { driverId: '', driverName: '' });
    }
  }
}

export const employeeService = {
  listEmployees: async (filters = {}, includeInactive = false) => {
    const list = await dbHelper.list('employees', filters);
    if (includeInactive) return list;
    return list.filter(e => e.isActive !== false);
  },

  getEmployee: async (id) => {
    return dbHelper.get('employees', id);
  },

  createEmployee: async (employeeData, photoFile = null) => {
    const {
      name,
      designation = 'Employee',
      plNo = '',
      ttId = '',
      ttNumber = '',
      bankName = '',
      accountNumber = '',
      ifscCode = '',
      address = '',
      pinCode = '',
      dlNo = '',
      mobile = ''
    } = employeeData;

    if (!name || !name.trim()) throw new Error('Employee / Driver Name is required');

    // Duplicate check on PL No, DL No, or Bank A/C Number if provided
    const existing = await employeeService.listEmployees({}, false);
    if (plNo && plNo.trim()) {
      const dupPl = existing.find(e => e.plNo && e.plNo.trim().toLowerCase() === plNo.trim().toLowerCase());
      if (dupPl) throw new Error(`Employee with PL No "${plNo}" already exists.`);
    }
    if (dlNo && dlNo.trim()) {
      const dupDl = existing.find(e => e.dlNo && e.dlNo.trim().toLowerCase() === dlNo.trim().toLowerCase());
      if (dupDl) throw new Error(`Driver with DL No "${dlNo}" already registered.`);
    }
    if (accountNumber && accountNumber.trim()) {
      const cleanAcc = accountNumber.trim().toLowerCase();
      const dupAcc = existing.find(e => e.accountNumber && e.accountNumber.trim().toLowerCase() === cleanAcc);
      if (dupAcc) throw new Error(`Bank A/C Number "${accountNumber.trim()}" is already registered to "${dupAcc.name}". Bank Account Number must be unique.`);
    }

    let photoUrl = employeeData.photoUrl || '';
    let photoStoragePath = employeeData.photoStoragePath || '';

    // Handle photo file upload
    if (photoFile) {
      const uploadResult = await storageHelper.uploadFile(photoFile, 'employeePhotos');
      photoUrl = uploadResult.downloadUrl;
      photoStoragePath = uploadResult.storagePath;
    }

    const created = await dbHelper.create('employees', {
      name: name.trim(),
      designation,
      plNo: plNo.trim(),
      ttId: ttId || '',
      ttNumber: ttNumber || '',
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      address: address.trim(),
      pinCode: pinCode.trim(),
      dlNo: dlNo.trim().toUpperCase(),
      mobile: mobile.trim(),
      scannerUPI: (employeeData.scannerUPI || '').trim(),
      outstanding: Number(employeeData.outstanding) || 0,
      photoUrl,
      photoStoragePath,
      isActive: true
    });

    if (designation === 'Driver' && (ttId || ttNumber)) {
      await syncDriverTTAssignment(created.id, created.name, designation, ttId, ttNumber);
    }

    return created;
  },

  updateEmployee: async (id, updates, newPhotoFile = null) => {
    if (!id) throw new Error('Employee ID required');

    const prevEmp = await employeeService.getEmployee(id);
    if (updates.accountNumber && updates.accountNumber.trim()) {
      const cleanAcc = updates.accountNumber.trim().toLowerCase();
      const activeEmployees = await employeeService.listEmployees({}, false);
      const dupAcc = activeEmployees.find(e => e.id !== id && e.accountNumber && e.accountNumber.trim().toLowerCase() === cleanAcc);
      if (dupAcc) {
        throw new Error(`Bank A/C Number "${updates.accountNumber.trim()}" is already registered to "${dupAcc.name}". Bank Account Number must be unique.`);
      }
    }
    if (newPhotoFile) {
      const uploadResult = await storageHelper.uploadFile(newPhotoFile, 'employeePhotos');
      updates.photoUrl = uploadResult.downloadUrl;
      updates.photoStoragePath = uploadResult.storagePath;
    }

    const effDesignation = updates.designation || prevEmp?.designation || 'Employee';
    const effName = updates.name ? updates.name.trim() : (prevEmp?.name || '');
    if (effDesignation === 'Driver' && (updates.ttNumber !== undefined || updates.ttId !== undefined)) {
      await syncDriverTTAssignment(id, effName, effDesignation, updates.ttId || '', updates.ttNumber || '');
    }

    return dbHelper.update('employees', id, updates);
  },

  deleteEmployee: async (id, soft = true) => {
    const allTTs = ((await dbHelper.list('tts')) || []).filter(t => t.isActive !== false && t.driverId === id);
    for (const t of allTTs) {
      await dbHelper.update('tts', t.id, { driverId: '', driverName: '' });
    }
    return dbHelper.delete('employees', id, soft);
  },

  // Bulk import employees
  bulkCreateEmployees: async (rows = [], defaultDesignation = 'Employee') => {
    const results = { totalRows: rows.length, imported: 0, skipped: 0, duplicateRows: 0, errors: [] };
    const existing = await employeeService.listEmployees({}, false);
    const existingNames = new Set(existing.map(e => (e.name || '').toLowerCase()));
    const existingPLs = new Set(existing.map(e => (e.plNo || '').toLowerCase()).filter(Boolean));
    const existingAccounts = new Set(existing.map(e => (e.accountNumber || '').trim().toLowerCase()).filter(Boolean));

    const pickVal = (row, keys) => {
      const normMap = new Map(
        Object.keys(row || {}).map(k => [k.toLowerCase().replace(/[^a-z0-9]/g, ''), row[k]])
      );
      for (const k of keys) {
        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') return String(row[k]).trim();
        const nk = k.toLowerCase().replace(/[^a-z0-9]/g, '');
        const found = normMap.get(nk);
        if (found !== undefined && found !== null && String(found).trim() !== '') return String(found).trim();
      }
      return '';
    };

    const normalizeDesignation = (raw) => {
      const val = (raw || defaultDesignation || 'Employee').trim();
      const low = val.toLowerCase();
      if (low === 'driver' || low === 'drivers') return 'Driver';
      if (low === 'manager' || low === 'managers') return 'Manager';
      if (low === 'helper' || low === 'helpers') return 'Helper';
      if (low === 'employee' || low === 'employees' || low === 'staff') return 'Employee';
      return val;
    };

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      let name = '';
      try {
        name = pickVal(r, ['name', 'Name', '02. Name', 'Driver Name', 'Manager Name', 'Helper Name', 'Employee Name', 'Full Name']);
        const rawDesig = pickVal(r, ['designation', 'Designation', '01. Designation', 'Role', 'Category']);
        const designation = normalizeDesignation(rawDesig);
        const plNo = pickVal(r, ['plNo', 'PL No', 'PL Number', 'PL / Role']);
        const dlNo = pickVal(r, ['dlNo', 'DL No', 'Driving License', 'Driving License No']);
        const ttNumber = pickVal(r, ['ttNumber', 'Assigned TT No', 'TT No', 'TT Number', 'Vehicle No']).toUpperCase();
        const bankName = pickVal(r, ['bankName', 'Bank Name', '03. Bank Name', 'Bank']);
        const accountNumber = pickVal(r, ['accountNumber', 'Bank A/C Number', '03. Bank A/C Number', 'Account No', 'Bank No', 'Account Number', 'A/C Number']);
        const ifscCode = pickVal(r, ['ifscCode', 'IFSC Code', '03. IFSC Code', 'IFSC']);
        const address = pickVal(r, ['address', 'Address', '05. Address']);
        const pinCode = pickVal(r, ['pinCode', 'Pincode', '06. Pincode', 'PIN Code']);
        const mobile = pickVal(r, ['mobile', 'Contact No', '04. Contact No', 'Mobile', 'Phone']);
        const scannerUPI = pickVal(r, ['scannerUPI', 'Scanner (UPI)', '08. Scanner (UPI)', 'UPI / Scanner', 'UPI']);
        const outstanding = Number(pickVal(r, ['outstanding', 'Outstanding (₹)', '09. Outstanding (Remain)', 'Outstanding']) || 0);

        if (!name) {
          results.skipped++;
          results.errors.push({ row: i + 2, error: 'Missing Employee Name' });
          continue;
        }

        if (existingNames.has(name.toLowerCase())) {
          results.duplicateRows++;
          results.skipped++;
          results.errors.push({ row: i + 2, name, error: `Duplicate Employee Name "${name}" already exists` });
          continue;
        }

        if (plNo && existingPLs.has(plNo.toLowerCase())) {
          results.duplicateRows++;
          results.skipped++;
          results.errors.push({ row: i + 2, name, error: `Duplicate PL No "${plNo}" already exists` });
          continue;
        }

        if (accountNumber && existingAccounts.has(accountNumber.trim().toLowerCase())) {
          results.duplicateRows++;
          results.skipped++;
          results.errors.push({ row: i + 2, name, error: `Duplicate Bank A/C Number "${accountNumber}"` });
          continue;
        }

        await employeeService.createEmployee({
          name,
          designation,
          plNo,
          ttNumber,
          bankName,
          accountNumber,
          ifscCode,
          address,
          pinCode,
          mobile,
          dlNo,
          scannerUPI,
          outstanding: isNaN(outstanding) ? 0 : outstanding
        });
        existingNames.add(name.toLowerCase());
        if (plNo) existingPLs.add(plNo.toLowerCase());
        if (accountNumber) existingAccounts.add(accountNumber.trim().toLowerCase());
        results.imported++;
      } catch (err) {
        results.errors.push({ row: i + 2, name: name || r.name || r['Name'], error: err.message });
        results.skipped++;
      }
    }
    return results;
  }
};
