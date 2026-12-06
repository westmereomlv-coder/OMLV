import { dbHelper } from './dbHelper.js';

export const customerService = {
  listCustomers: async (filters = {}, includeInactive = false) => {
    const list = await dbHelper.list('customers', filters);
    if (includeInactive) return list;
    return list.filter(c => c.isActive !== false);
  },

  getCustomer: async (id) => {
    return dbHelper.get('customers', id);
  },

  createCustomer: async (customerData) => {
    const {
      name,
      address = '',
      gstn = '',
      mobile = '',
      bankName = '',
      accountNo = '',
      openBal = 0
    } = customerData;

    if (!name || !name.trim()) throw new Error('Customer / Client Name is required');

    // Duplicate check on name or GSTN
    const existing = await customerService.listCustomers({}, true);
    const trimmedName = name.trim();
    const dupName = existing.find(c => c.name.toLowerCase() === trimmedName.toLowerCase());
    if (dupName) throw new Error(`Customer with name "${trimmedName}" already exists.`);

    if (gstn && gstn.trim()) {
      const dupGstn = existing.find(c => c.gstn && c.gstn.trim().toUpperCase() === gstn.trim().toUpperCase());
      if (dupGstn) throw new Error(`Customer with GSTN "${gstn.trim().toUpperCase()}" already exists.`);
    }

    return dbHelper.create('customers', {
      name: trimmedName,
      address: address.trim(),
      gstn: gstn.trim().toUpperCase(),
      mobile: mobile.trim(),
      bankName: bankName.trim(),
      accountNo: accountNo.trim(),
      openBal: Number(openBal) || 0,
      isActive: true
    });
  },

  updateCustomer: async (id, updates) => {
    if (!id) throw new Error('Customer ID is required');
    return dbHelper.update('customers', id, updates);
  },

  deleteCustomer: async (id, soft = true) => {
    return dbHelper.delete('customers', id, soft);
  },

  // Bulk Excel import for Customer Master
  bulkImportCustomers: async (parsedRows = [], fileName = 'customer_import.xlsx') => {
    const existing = await customerService.listCustomers({}, true);
    const existingNames = new Set(existing.map(c => c.name.toLowerCase()));

    const summary = {
      totalRows: parsedRows.length,
      imported: 0,
      skipped: 0,
      errors: [],
      duplicateRows: 0
    };

    for (let i = 0; i < parsedRows.length; i++) {
      const row = parsedRows[i];
      const rowNum = i + 2;

      const name = (row['Customer Name'] || row['Name'] || row['name'] || '').toString().trim();
      const address = (row['Address'] || row['Location'] || '').toString().trim();
      const gstn = (row['GSTN'] || row['gstn'] || row['GSTIN'] || '').toString().trim();
      const mobile = (row['Contact No'] || row['Contact'] || row['Mobile'] || row['Phone'] || '').toString().trim();

      if (!name) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, error: 'Missing Customer Name' });
        continue;
      }

      if (existingNames.has(name.toLowerCase())) {
        summary.duplicateRows++;
        summary.skipped++;
        summary.errors.push({ row: rowNum, name, error: `Duplicate customer: "${name}" already exists` });
        continue;
      }

      try {
        await dbHelper.create('customers', {
          name,
          address,
          gstn: gstn.toUpperCase(),
          mobile,
          isActive: true
        });
        existingNames.add(name.toLowerCase());
        summary.imported++;
      } catch (err) {
        summary.errors.push({ row: rowNum, name, error: err.message });
      }
    }

    await dbHelper.create('imports', {
      module: 'CUSTOMER',
      fileName,
      totalRows: summary.totalRows,
      successRows: summary.imported,
      errorRows: summary.errors.length,
      duplicateRows: summary.duplicateRows,
      uploadedAt: new Date().toISOString()
    });

    return summary;
  }
};
