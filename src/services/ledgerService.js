import { dbHelper, generateId } from './dbHelper.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';
import { vendorService } from './vendorService.js';
import { garageService } from './garageService.js';
import { spareService } from './spareService.js';
import { pumpService } from './pumpService.js';
import { loadingService } from './loadingService.js';
import { tollService } from './tollService.js';
import { mobilService } from './mobilService.js';

// Helper for loose matching of vendor names
const vendorMatches = (str1, str2) => {
  if (!str1 || !str2) return false;
  const s1 = String(str1).toLowerCase().replace(/[^a-z0-9]/g, '');
  const s2 = String(str2).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (s1 === s2) return true;
  if (s1.length > 5 && s2.length > 5 && (s1.includes(s2) || s2.includes(s1))) return true;
  return false;
};

// Helper for matching vehicle TT numbers
const ttMatches = (tt1, tt2) => {
  if (!tt1 || !tt2) return false;
  const c1 = String(tt1).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const c2 = String(tt2).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c1 === c2 || c1.includes(c2) || c2.includes(c1);
};

// Default Seeded Customer Payments Received (Section 4.1)
export const DEFAULT_PAYMENTS_RECEIVED = [];

// Default Seeded Credit Ledger Bills (Section 4.2)
export const DEFAULT_CREDIT_BILLS = [];

// Default Seeded Petrol Pump Transactions (Section 4.3)
export const DEFAULT_PUMP_TRANSACTIONS = [];

// Default Company Bank Accounts for Disbursement (Section 4.3)
export const DEFAULT_COMPANY_ACCOUNTS = [];

// Default Vendor Disbursements / Payments made (Section 4.3)
export const DEFAULT_VENDOR_DISBURSEMENTS = [];

// Seeded Vehicle Individual Ledger Base Entries (Section 8.2 By "TO" Method)
export const DEFAULT_VEHICLE_LEDGER_DATA = {};

export const ledgerService = {
  // Idempotent initialization of accounts & ledger tables
  initSeeds: async () => {
    try {
      // 1. Payments Received
      const existingPayments = await dbHelper.list('paymentsReceived');
      if (existingPayments.length === 0) {
        for (const item of DEFAULT_PAYMENTS_RECEIVED) {
          await dbHelper.create('paymentsReceived', item, item.id);
        }
      }

      // 2. Credit Bills
      const existingCreditBills = await dbHelper.list('creditBills');
      if (existingCreditBills.length === 0) {
        for (const item of DEFAULT_CREDIT_BILLS) {
          await dbHelper.create('creditBills', item, item.id);
        }
      }

      // 3. Pump Fuel Transactions
      const existingPumpTx = await dbHelper.list('pumpFuelDispatches');
      if (existingPumpTx.length === 0) {
        for (const item of DEFAULT_PUMP_TRANSACTIONS) {
          await dbHelper.create('pumpFuelDispatches', item, item.id);
        }
      }

      // 4. Company Accounts
      const existingAccounts = await dbHelper.list('companyAccounts');
      if (existingAccounts.length === 0) {
        for (const item of DEFAULT_COMPANY_ACCOUNTS) {
          await dbHelper.create('companyAccounts', item, item.id);
        }
      }

      // 5. Vendor Disbursements
      const existingDisb = await dbHelper.list('vendorDisbursements');
      if (existingDisb.length === 0) {
        for (const item of DEFAULT_VENDOR_DISBURSEMENTS) {
          await dbHelper.create('vendorDisbursements', item, item.id);
        }
      }
    } catch (e) {
      console.warn('[ledgerService] initSeeds note:', e);
    }
  },

  // ----------------------------------------------------
  // SECTION 4.1: PAYMENT RECEIVED (CUSTOMER REVENUE)
  // ----------------------------------------------------
  listPaymentsReceived: async (filters = {}) => {
    await ledgerService.initSeeds();
    let list = await dbHelper.list('paymentsReceived');
    if (filters.customerId) {
      list = list.filter(p => p.customerId === filters.customerId || p.customer === filters.customerId);
    }
    if (filters.companyReceived) {
      list = list.filter(p => p.companyReceived === filters.companyReceived);
    }
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  },

  recordPaymentReceived: async (data) => {
    await ledgerService.initSeeds();
    if (!data.amount || Number(data.amount) <= 0) throw new Error('Valid Payment Amount is required');
    if (!data.utr || !data.utr.trim()) throw new Error('UTR / Transaction reference is required');

    const newPayment = {
      id: `REC-${Date.now().toString().slice(-6)}`,
      srNo: (await dbHelper.list('paymentsReceived')).length + 1,
      date: data.date || new Date().toISOString().slice(0, 10),
      customerId: data.customerId || '',
      customer: data.customer || 'Direct Customer',
      companyReceived: data.companyReceived || 'OMM MAA LOGIVENTURES PVT LTD',
      bankAccount: data.bankAccount || 'State Bank of India (A/C: 30291823901)',
      amount: Number(data.amount),
      utr: data.utr.trim(),
      invoiceNo: data.invoiceNo || `INV-${Date.now().toString().slice(-4)}`,
      status: 'Credited',
      remarks: data.remarks || 'Customer freight payment recorded by Admin',
      createdAt: new Date().toISOString()
    };

    const created = await dbHelper.create('paymentsReceived', newPayment, newPayment.id);

    // Sync to khataTransactions ledger & credit the receiving bank account balance
    await dbHelper.create('khataTransactions', {
      id: `KH-${newPayment.id}`,
      date: newPayment.date,
      type: 'CREDIT',
      amount: newPayment.amount,
      particulars: `Payment Received from ${newPayment.customer} (UTR: ${newPayment.utr})`,
      customer: newPayment.customer,
      bankAccount: newPayment.bankAccount,
      utr: newPayment.utr,
      invoiceNo: newPayment.invoiceNo,
      source: 'Payment Received',
      createdAt: new Date().toISOString()
    }, `KH-${newPayment.id}`).catch(() => {});

    await ledgerService.adjustBankAccountBalance(newPayment.bankAccount, newPayment.amount);
    return created;
  },

  // ----------------------------------------------------
  // SECTION 4.2: CREDIT LEDGER (LINK WITH VENDOR & LEDGER)
  // ----------------------------------------------------
  listCreditBills: async (filters = {}) => {
    await ledgerService.initSeeds();
    let list = await dbHelper.list('creditBills');
    if (filters.vendorId) {
      list = list.filter(b => b.vendorId === filters.vendorId);
    }
    if (filters.category) {
      list = list.filter(b => b.category === filters.category);
    }
    if (filters.ttNo) {
      list = list.filter(b => (b.ttNo || '').toUpperCase().includes(filters.ttNo.toUpperCase()));
    }
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  },

  recordCreditBill: async (data) => {
    await ledgerService.initSeeds();
    if (!data.billNo || !data.billNo.trim()) throw new Error('Mandatory Bill No is required');
    if (!data.amount || Number(data.amount) <= 0) throw new Error('Valid Bill Amount is required');
    if (!data.description || !data.description.trim()) throw new Error('Bill Description is required');

    const newBill = {
      id: `CRD-${Date.now().toString().slice(-6)}`,
      srNo: (await dbHelper.list('creditBills')).length + 1,
      billNo: data.billNo.trim(),
      date: data.date || new Date().toISOString().slice(0, 10),
      description: data.description.trim(),
      ttNo: (data.ttNo || '').toUpperCase(),
      manager: data.manager || 'Admin Desk',
      amount: Number(data.amount),
      billPhoto: data.billPhoto || 'uploaded_voucher_receipt.jpg',
      vendorId: data.vendorId || '',
      vendor: data.vendor || 'Authorized Partner Vendor',
      category: data.category || 'Spare', // 'Spare' | 'Garage' | 'Pump'
      ledgerSync: 'Synced',
      createdAt: new Date().toISOString()
    };

    return dbHelper.create('creditBills', newBill, newBill.id);
  },

  // ----------------------------------------------------
  // SECTION 4.3: PETROL PUMP TRANSACTIONS & ADMIN PASSING
  // ----------------------------------------------------
  listPumpTransactions: async () => {
    await ledgerService.initSeeds();
    const list = await dbHelper.list('pumpFuelDispatches');
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  },

  recordPumpTransaction: async (data) => {
    await ledgerService.initSeeds();
    const isTankFull = data.ltrType === 'tank_full';
    const ltrVal = isTankFull ? '-' : Number(data.ltr || 0);
    const ppuVal = Number(data.ppu || 89.50);
    const totalAmt = isTankFull ? 0 : Math.round(Number(data.ltr || 0) * ppuVal);

    const newTx = {
      id: `PMP-${Date.now().toString().slice(-6)}`,
      srNo: (await dbHelper.list('pumpFuelDispatches')).length + 1,
      date: data.date || new Date().toISOString().slice(0, 10),
      time: data.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ttNo: (data.ttNo || '').toUpperCase(),
      ltrType: data.ltrType || 'by_ltr',
      ltr: ltrVal,
      ppu: ppuVal,
      amount: totalAmt,
      ureaBuckets: Number(data.ureaBuckets || 0),
      manager: data.manager || 'Admin Desk',
      pumpId: data.pumpId || '',
      pumpVendor: data.pumpVendor || 'Partner Highway Petrol Pump',
      forwardedToAdmin: true,
      forwardedAt: new Date().toLocaleString(),
      adminPassed: false,
      passedAt: null,
      ureaDriverPassed: Boolean(data.ureaDriverPass !== false),
      createdAt: new Date().toISOString()
    };

    return dbHelper.create('pumpFuelDispatches', newTx, newTx.id);
  },

  passPumpTransaction: async (id) => {
    const tx = await dbHelper.get('pumpFuelDispatches', id);
    if (!tx) throw new Error(`Pump transaction ${id} not found`);

    const updated = await dbHelper.update('pumpFuelDispatches', id, {
      adminPassed: true,
      passedAt: new Date().toLocaleString()
    });

    // Also auto-record a credit bill for this pump vendor into credit bills
    try {
      await dbHelper.create('creditBills', {
        id: `CRD-PMP-${id}`,
        srNo: (await dbHelper.list('creditBills')).length + 1,
        billNo: `FUEL-${tx.ttNo}-${tx.date.replace(/-/g, '')}`,
        date: tx.date,
        description: `HSD Fuel ${tx.ltr} L @ ₹${tx.ppu}/L (${tx.ltrType}) + ${tx.ureaBuckets} Urea Buckets`,
        ttNo: tx.ttNo,
        manager: tx.manager,
        amount: tx.amount,
        billPhoto: 'pump_slip_passed_by_admin.jpg',
        vendorId: tx.pumpId,
        vendor: tx.pumpVendor,
        category: 'Pump',
        ledgerSync: 'Synced',
        createdAt: new Date().toISOString()
      }, `CRD-PMP-${id}`);
    } catch (e) {
      console.warn('[ledgerService] passPumpTransaction credit bill note:', e);
    }

    return updated;
  },

  // ----------------------------------------------------
  // SECTION 4.3: COMPANY ACCOUNTS & VENDOR DISBURSEMENTS
  // ----------------------------------------------------
  adjustBankAccountBalance: async (accountIdentifier, deltaAmount) => {
    if (!accountIdentifier || !deltaAmount) return;
    const target = String(accountIdentifier).trim().toLowerCase();
    const updateInCollection = async (collectionName) => {
      const list = await dbHelper.list(collectionName).catch(() => []);
      const match = (list || []).find((acc) => {
        const acNo = String(acc.accountNumber || acc.accountNo || '').trim().toLowerCase();
        const label = `${acc.bankName || acc.name || ''} (a/c: ${acNo})`.toLowerCase();
        return (
          String(acc.id || '').toLowerCase() === target ||
          (acNo && target.includes(acNo)) ||
          label === target
        );
      });
      if (!match) return false;
      const current = Number(match.currentBalance !== undefined ? match.currentBalance : (match.balance || 0));
      const next = current + Number(deltaAmount);
      await dbHelper.update(collectionName, match.id, {
        currentBalance: next,
        balance: next,
        updatedAt: new Date().toISOString()
      });
      return true;
    };
    const updatedBankMaster = await updateInCollection('companyBankAccounts');
    if (!updatedBankMaster) {
      await updateInCollection('companyAccounts');
    }
  },

  listCompanyAccounts: async () => {
    await ledgerService.initSeeds();
    const [bankMasterList, acctList] = await Promise.all([
      dbHelper.list('companyBankAccounts').catch(() => []),
      dbHelper.list('companyAccounts').catch(() => [])
    ]);
    const activeBanks = (bankMasterList || []).filter(b => b.isActive !== false);
    const activeAccts = (acctList || []).filter(a => a.isActive !== false);
    const mergedMap = new Map();
    activeBanks.forEach(b => {
      const acNo = String(b.accountNumber || b.accountNo || '').trim();
      const key = acNo || b.id;
      mergedMap.set(key, {
        ...b,
        bankName: b.bankName || b.name || '',
        accountNumber: acNo,
        accountType: b.accountType || 'Current Account',
        balance: Number(b.currentBalance !== undefined ? b.currentBalance : (b.balance || 0))
      });
    });
    activeAccts.forEach(a => {
      const acNo = String(a.accountNumber || a.accountNo || '').trim();
      const key = acNo || a.id;
      if (!mergedMap.has(key)) mergedMap.set(key, a);
    });
    return Array.from(mergedMap.values());
  },

  listVendorDisbursements: async () => {
    await ledgerService.initSeeds();
    const list = await dbHelper.list('vendorDisbursements');
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  },

  recordVendorDisbursement: async (data) => {
    await ledgerService.initSeeds();
    if (!data.amount || Number(data.amount) <= 0) throw new Error('Valid Disbursement Amount is required');
    if (!data.vendorName) throw new Error('Vendor Name is required');

    const disb = {
      id: `DISB-${Date.now().toString().slice(-6)}`,
      date: data.date || new Date().toISOString().slice(0, 10),
      vendorId: data.vendorId || '',
      vendorName: data.vendorName,
      vendorCategory: data.vendorCategory || 'Vendor',
      amount: Number(data.amount),
      paymentMode: data.paymentMode || 'NEFT',
      fromAccount: data.fromAccount || '',
      utr: data.utr || `UTR-${Date.now().toString().slice(-6)}`,
      remarks: data.remarks || 'Vendor payment clearance from Super Admin account',
      createdAt: new Date().toISOString()
    };

    const created = await dbHelper.create('vendorDisbursements', disb, disb.id);
    if (disb.fromAccount) {
      await ledgerService.adjustBankAccountBalance(disb.fromAccount, -disb.amount);
    }

    // Sync payment & closingBalance to Ledger Master ('ledgers' collection)
    try {
      const ledgers = await dbHelper.list('ledgers').catch(() => []);
      const targetName = String(disb.vendorName || '').trim().toLowerCase();
      const matchedLedger = (ledgers || []).find((l) => {
        const lName = String(l.vendorName || l.ledgerName || l.name || '').trim().toLowerCase();
        return (disb.vendorId && l.vendorId === disb.vendorId) || (lName && lName === targetName);
      });
      if (matchedLedger) {
        const opening = Number(matchedLedger.openingBalance || 0);
        const purchase = Number(matchedLedger.purchase || 0);
        const nextPayment = Number(matchedLedger.payment || 0) + disb.amount;
        const nextDebit = Number(matchedLedger.debit || 0) + disb.amount;
        const nextClosing = opening + purchase - nextPayment;
        await dbHelper.update('ledgers', matchedLedger.id, {
          payment: nextPayment,
          debit: nextDebit,
          closingBalance: nextClosing,
          updatedAt: new Date().toISOString()
        });

        const catLower = String(disb.vendorCategory || '').toLowerCase();
        const waMod = catLower.includes('spare') ? 'spare' : catLower.includes('garage') ? 'garage' : 'hsd-pump';
        const prevDue = Math.max(0, opening + purchase - Number(matchedLedger.payment || 0));
        const remBal = Math.max(0, nextClosing);
        whatsappApiMasterService.sendModuleNotification(
          waMod,
          `💳 *Payment Processed*\nDear *${disb.vendorName}*,\nWe have processed a payment of *₹${disb.amount.toLocaleString('en-IN')}* from our end against your previous due of *₹${prevDue.toLocaleString('en-IN')}*.\nPaid Amount: *₹${disb.amount.toLocaleString('en-IN')}*\nRemaining Balance: *₹${remBal.toLocaleString('en-IN')}*\n\nPlease confirm receipt (Reply: *Received* / *Not Received*). — *OMM MAA Logiventures*`,
          [],
          {
            variables: {
              vendorName: disb.vendorName,
              pumpName: disb.vendorName,
              billNo: disb.referenceNo || disb.id || '-',
              previousDue: `₹${prevDue.toLocaleString('en-IN')}`,
              paidAmount: `₹${disb.amount.toLocaleString('en-IN')}`,
              remainingBalance: `₹${remBal.toLocaleString('en-IN')}`,
              companyName: 'OMM MAA Logiventures'
            }
          }
        ).catch(() => {});
      }
    } catch (err) {
      console.warn('Ledger Master sync failed on disbursement:', err);
    }

    return created;
  },

  // ----------------------------------------------------
  // SECTION 8.1: SHOW EXISTING VENDOR DETAILS & LEDGER MASTER
  // ----------------------------------------------------
  listVendorLedgers: async () => {
    await ledgerService.initSeeds();
    const [
      allCreditBills,
      allDisbursements,
      allPumps,
      allGarages,
      allSpares,
      allMasterVendors,
      allLoadings,
      allPumpDispatches,
      allGarageJobs,
      allSpareSales
    ] = await Promise.all([
      dbHelper.list('creditBills'),
      dbHelper.list('vendorDisbursements'),
      pumpService.listPumps ? pumpService.listPumps() : [],
      garageService.listGarages ? garageService.listGarages(true) : [],
      spareService.listSpareVendors ? spareService.listSpareVendors(true) : [],
      vendorService.listVendors ? vendorService.listVendors({}, true) : [],
      loadingService.listLoadings ? loadingService.listLoadings().catch(() => []) : [],
      dbHelper.list('pumpFuelDispatches'),
      dbHelper.list('garageRepairJobs'),
      dbHelper.list('sparePartsSales')
    ]);

    // Build consolidated list of all partner vendors
    const vendorMap = new Map();

    // 1. Add Petrol Pumps
    allPumps.forEach(p => {
      vendorMap.set(p.id || p.name, {
        id: p.id || p.userId,
        code: p.code || 'PUMP-VND',
        name: p.name,
        category: 'Pump Vendor (Fuel & Urea)',
        bank: p.bankName ? `${p.bankName}${p.accountNo || p.accountNumber ? ` (A/C: ${p.accountNo || p.accountNumber})` : ''}` : '—',
        gstn: p.gstn || '',
        mobile: p.mobile || '',
        status: p.status || 'Active'
      });
    });

    // 2. Add Garages
    allGarages.forEach(g => {
      vendorMap.set(g.id || g.name, {
        id: g.id || g.userId,
        code: g.code || 'GAR-VND',
        name: g.name,
        category: 'Garage Workshop',
        bank: g.bankName ? `${g.bankName}${g.accountNo || g.accountNumber ? ` (A/C: ${g.accountNo || g.accountNumber})` : ''}` : '—',
        gstn: g.gstn || '',
        mobile: g.mobile || '',
        status: g.status || 'Active'
      });
    });

    // 3. Add Spare Stores
    allSpares.forEach(s => {
      vendorMap.set(s.id || s.name, {
        id: s.id || s.userId,
        code: s.code || 'SPR-VND',
        name: s.name,
        category: 'Spare Parts Depot',
        bank: s.bankName ? `${s.bankName}${s.accountNumber || s.accountNo ? ` (A/C: ${s.accountNumber || s.accountNo})` : ''}` : '—',
        gstn: s.gstn || '',
        mobile: s.mobile || '',
        status: s.status || 'Active'
      });
    });

    // 4. Add all registered Vendors from Vendor Master
    allMasterVendors.forEach(v => {
      const existingKey = Array.from(vendorMap.keys()).find(k => {
        const item = vendorMap.get(k);
        return item.id === v.id || vendorMatches(item.name, v.name);
      });
      const catUpper = String(v.vendorCategory || v.vendorType || v.category || '').toUpperCase();
      const mappedCategory = catUpper.includes('PUMP') || catUpper.includes('FUEL') || catUpper.includes('HSD') ? 'HSD/Pump Vendor'
        : catUpper.includes('GARAGE') || catUpper.includes('WORKSHOP') || catUpper.includes('SPARE') || catUpper.includes('MAINT') ? 'Maintenance Vendor'
        : catUpper.includes('TYRE') ? 'Tyre Vendor'
        : catUpper.includes('BATTERY') ? 'BATTERY Vendor'
        : catUpper.includes('TOLL') ? 'Toll/Other Vendor'
        : catUpper.includes('DRIVER') ? 'Driver Ledger'
        : catUpper.includes('SALARY') ? 'Salary Account'
        : catUpper.includes('CUSTOMER') ? 'Customer Ledger'
        : catUpper.includes('COMPANY') ? 'Company Ledger'
        : (v.vendorCategory || v.category || v.vendorType || 'General Vendor');

      const masterOpenBal = Number(v.openingBalance || v.openBal || 0);
      if (!existingKey) {
        vendorMap.set(v.id || v.name, {
          id: v.id,
          code: v.vendorCode || v.code || (mappedCategory.includes('Pump') ? 'PUMP-VND' : mappedCategory.includes('Garage') ? 'GAR-VND' : 'VND-01'),
          name: v.name,
          category: mappedCategory,
          bank: v.bankName ? `${v.bankName}${v.accountNumber || v.accountNo ? ` (A/C: ${v.accountNumber || v.accountNo})` : ''}` : '—',
          bankName: v.bankName || '',
          accountNumber: v.accountNumber || v.accountNo || '',
          ifscCode: v.ifscCode || '',
          beneficiaryName: v.beneficiaryName || v.name || '',
          gstn: v.gstn || '',
          mobile: v.mobile || v.contactNumber || '',
          openingBalance: masterOpenBal,
          openingBalanceDate: v.openingBalanceDate || '',
          status: v.status || 'Active'
        });
      } else {
        const existingItem = vendorMap.get(existingKey);
        vendorMap.set(existingKey, {
          ...existingItem,
          openingBalance: masterOpenBal || Number(existingItem.openingBalance || 0),
          openingBalanceDate: v.openingBalanceDate || existingItem.openingBalanceDate || '',
          beneficiaryName: v.beneficiaryName || existingItem.beneficiaryName || v.name || '',
          bankName: v.bankName || existingItem.bankName || '',
          accountNumber: v.accountNumber || v.accountNo || existingItem.accountNumber || '',
          ifscCode: v.ifscCode || existingItem.ifscCode || '',
          gstn: v.gstn || existingItem.gstn || '',
          mobile: v.mobile || v.contactNumber || existingItem.mobile || ''
        });
      }
    });

    // Now calculate Total Passed Bills, Total Paid, and Outstanding Balance for each vendor
    const result = Array.from(vendorMap.values()).map(v => {
      const vendorId = v.id;
      const vendorName = v.name;
      const isPump = v.category.includes('Pump');
      const isGarage = v.category.includes('Garage');
      const isSpare = v.category.includes('Spare');

      const billEntries = [];
      const billKeySet = new Set();

      // 1. Match from creditBills
      allCreditBills.forEach(b => {
        const matches = (b.vendorId && b.vendorId === vendorId) || vendorMatches(b.vendor, vendorName);
        if (matches) {
          const key = b.billNo || b.id;
          if (!billKeySet.has(key)) {
            billKeySet.add(key);
            billEntries.push({
              id: b.id,
              billNo: b.billNo || `BILL-${b.id}`,
              date: b.date || b.createdAt?.slice(0, 10),
              description: b.description || 'Credit Bill Entry',
              ttNo: b.ttNo || '—',
              amount: Number(b.amount || 0),
              source: 'creditBill'
            });
          }
        }
      });

      // 2. If Pump Vendor, match pumpFuelDispatches & loadings
      if (isPump) {
        allPumpDispatches.forEach(p => {
          const matches = (p.pumpId && p.pumpId === vendorId) || vendorMatches(p.pumpVendor, vendorName);
          if (matches) {
            const key = p.id;
            if (!billKeySet.has(key)) {
              billKeySet.add(key);
              billEntries.push({
                id: p.id,
                billNo: `FUEL-${p.ttNo}-${p.date?.replace(/-/g, '')}`,
                date: p.date,
                description: `HSD Fuel ${p.ltr}L @ ₹${p.ppu}/L (${p.ltrType || 'by_ltr'}) + ${p.ureaBuckets || 0} Urea Buckets`,
                ttNo: p.ttNo,
                amount: Number(p.amount || 0),
                source: 'pumpDispatch'
              });
            }
          }
        });

        allLoadings.forEach(load => {
          const matches = (load.fuelPumpId && load.fuelPumpId === vendorId) || vendorMatches(load.fuelPumpName, vendorName);
          if (matches && (Number(load.hsdGiven || 0) > 0 || Number(load.hsdAmt || 0) > 0)) {
            const key = `LOAD-${load.id}`;
            if (!billKeySet.has(key)) {
              billKeySet.add(key);
              const fuelCost = Number(load.hsdAmt) || (Number(load.hsdGiven || 0) * Number(load.ppu || 89.5));
              const ureaCost = Number(load.ureaAmount) || (Number(load.ureaBuckets || 0) * 700);
              billEntries.push({
                id: `LOAD-${load.id}`,
                billNo: `DISP-${load.ttNumber}-${String(load.id || '').slice(-6)}`,
                date: load.loadingDate || load.dispatchDate || load.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
                description: `TT Loading Indent: ${load.hsdGiven || 0}L HSD @ ₹${load.ppu || 89.5}/L + ${load.ureaBuckets || 0} Urea Buckets (${load.company || 'Fleet'})`,
                ttNo: load.ttNumber,
                amount: Math.round(fuelCost + ureaCost),
                source: 'loadingIndent'
              });
            }
          }
        });
      }

      // 3. If Garage Vendor, match garageRepairJobs
      if (isGarage) {
        allGarageJobs.forEach(j => {
          const matches = (j.garageId && j.garageId === vendorId) || vendorMatches(j.garageName, vendorName);
          if (matches) {
            const key = j.billNo || j.jobCardNo || j.id;
            if (!billKeySet.has(key)) {
              billKeySet.add(key);
              billEntries.push({
                id: j.id,
                billNo: j.billNo || j.jobCardNo || `GRG-${j.id}`,
                date: j.date || j.createdAt?.slice(0, 10),
                description: j.description || j.workDone || j.problemReported || 'Vehicle Repair & Maintenance',
                ttNo: j.ttNumber || '—',
                amount: Number(j.amount !== undefined ? j.amount : j.totalAmount) || 0,
                source: 'garageJob'
              });
            }
          }
        });
      }

      // 4. If Spare Vendor, match sparePartsSales
      if (isSpare) {
        allSpareSales.forEach(s => {
          const matches = (s.vendorId && s.vendorId === vendorId) || vendorMatches(s.vendorName, vendorName);
          if (matches) {
            const key = s.billNo || s.slipNo || s.id;
            if (!billKeySet.has(key)) {
              billKeySet.add(key);
              billEntries.push({
                id: s.id,
                billNo: s.billNo || s.slipNo || `SPR-${s.id}`,
                date: s.date || s.saleDate || s.createdAt?.slice(0, 10),
                description: `${s.partName || s.description || 'Spare Parts'} (Qty: ${s.quantity || 1})`,
                ttNo: s.ttNumber || '—',
                amount: Number(s.amount !== undefined ? s.amount : s.totalAmount) || 0,
                source: 'spareSale'
              });
            }
          }
        });
      }

      // Match payments disbursed
      const disbs = allDisbursements.filter(d => {
        return (d.vendorId && d.vendorId === vendorId) || vendorMatches(d.vendorName, vendorName);
      });

      const totalBillsAmount = billEntries.reduce((sum, b) => sum + Number(b.amount || 0), 0);
      const totalPaidAmount = disbs.reduce((sum, d) => sum + Number(d.amount || 0), 0);
      const openBal = Number(v.openingBalance || v.openBal || 0);
      const debitVal = Number(v.debit !== undefined ? v.debit : totalBillsAmount);
      const creditVal = Number(v.credit !== undefined ? v.credit : totalPaidAmount);
      const closingBalance = openBal + debitVal - creditVal;
      const balance = Math.max(0, closingBalance);

      return {
        ...v,
        billsCount: billEntries.length,
        openingBalance: openBal,
        purchase: totalBillsAmount,
        payment: totalPaidAmount,
        debit: debitVal,
        credit: creditVal,
        closingBalance,
        totalBillsPassed: totalBillsAmount,
        totalPaid: totalPaidAmount,
        balance,
        bills: billEntries,
        disbursements: disbs
      };
    });

    return result;
  },

  getVendorStatement: async (vendorIdentifier) => {
    const list = await ledgerService.listVendorLedgers();
    const matched = list.find(v => v.id === vendorIdentifier || v.name === vendorIdentifier || vendorMatches(v.name, vendorIdentifier));
    if (!matched) return null;

    // Merge bills (credit/payable) and disbursements (debit/paid) chronologically
    const ledgerRows = [];

    (matched.bills || []).forEach(b => {
      ledgerRows.push({
        id: b.id,
        date: b.date || new Date().toISOString().slice(0, 10),
        type: 'Bill Entry (Payable)',
        refNo: b.billNo || b.id,
        description: b.description || 'Verified Bill Entry',
        ttNo: b.ttNo || '—',
        credit: Number(b.amount || 0),
        debit: 0
      });
    });

    (matched.disbursements || []).forEach(d => {
      ledgerRows.push({
        id: d.id,
        date: d.date || new Date().toISOString().slice(0, 10),
        type: 'Payment Disbursed',
        refNo: d.utr || d.id,
        description: `${d.paymentMode || 'NEFT'} via ${d.fromAccount || 'Bank A/C'} (${d.remarks || 'Cleared'})`,
        ttNo: '—',
        credit: 0,
        debit: Number(d.amount || 0)
      });
    });

    // Sort by date ascending to compute running balance
    ledgerRows.sort((a, b) => new Date(a.date) - new Date(b.date));

    let running = 0;
    const computedRows = ledgerRows.map(row => {
      running = running + row.credit - row.debit;
      return {
        ...row,
        balance: running
      };
    });

    return {
      vendor: matched,
      statement: computedRows,
      finalBalance: running
    };
  },

  // ----------------------------------------------------
  // SECTION 8.2: ALL VEHICLE INDIVIDUAL LEDGER BY "TO" METHOD
  // ----------------------------------------------------
  getVehicleIndividualLedger: async (ttNo) => {
    await ledgerService.initSeeds();
    const cleanTT = (ttNo || 'OD-05-AW-4821').trim().toUpperCase();

    const [
      allLoadings,
      allPumps,
      allTolls,
      allGarages,
      allSpares,
      allMobils,
      allExpenses,
      allCreditBills
    ] = await Promise.all([
      loadingService.listLoadings ? loadingService.listLoadings().catch(() => []) : [],
      dbHelper.list('pumpFuelDispatches'),
      tollService.listTransactions ? tollService.listTransactions().catch(() => []) : [],
      dbHelper.list('garageRepairJobs'),
      dbHelper.list('sparePartsSales'),
      mobilService.listStockOut ? mobilService.listStockOut().catch(() => []) : [],
      dbHelper.list('driverExpenses'),
      dbHelper.list('creditBills')
    ]);

    const entries = [];
    const entryKeys = new Set();

    // 1. Freight Revenue Credits FROM TT Loading
    allLoadings.forEach(load => {
      if (ttMatches(load.ttNumber, cleanTT)) {
        const estFreight = Number(load.estimatedFreight || 0);
        if (estFreight > 0) {
          const key = `REV-LOAD-${load.id}`;
          if (!entryKeys.has(key)) {
            entryKeys.add(key);
            entries.push({
              id: key,
              date: load.loadingDate || load.dispatchDate || load.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
              method: 'FROM Freight Revenue',
              desc: `Freight trip: ${load.company || 'OMC'} ${load.fromPlantLocation || 'Terminal'} to ${load.toRoName || load.toRoCode || 'RO Destination'} (${load.capacityKL || 20} KL, RTKM: ${load.rtkm || 0} km)`,
              refNo: `FRT-${load.id || load.ttNumber}`,
              debit: 0,
              credit: estFreight
            });
          }
        }

        // HSD Fuel debited in this loading
        const fuelAmt = Number(load.hsdAmt) || (Number(load.hsdGiven || 0) * Number(load.ppu || 89.5));
        if (fuelAmt > 0) {
          const key = `FUEL-LOAD-${load.id}`;
          if (!entryKeys.has(key)) {
            entryKeys.add(key);
            entries.push({
              id: key,
              date: load.loadingDate || load.dispatchDate || load.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
              method: 'TO Fuel Pump',
              desc: `Diesel HSD ${load.hsdGiven || 0} L @ ₹${load.ppu || 89.5}/L (${load.fuelPumpName || 'Highway Outlet'})`,
              refNo: `FUEL-${load.id}`,
              debit: Math.round(fuelAmt),
              credit: 0
            });
          }
        }

        // DEF Urea in this loading
        const ureaAmt = Number(load.ureaAmount) || (Number(load.ureaBuckets || 0) * 700);
        if (ureaAmt > 0) {
          const key = `UREA-LOAD-${load.id}`;
          if (!entryKeys.has(key)) {
            entryKeys.add(key);
            entries.push({
              id: key,
              date: load.loadingDate || load.dispatchDate || load.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
              method: 'TO Fuel Pump (DEF Urea)',
              desc: `DEF Urea fluid refill (${load.ureaBuckets} buckets)`,
              refNo: `UREA-${load.id}`,
              debit: Math.round(ureaAmt),
              credit: 0
            });
          }
        }

        // Toll amount in this loading
        const tollAmt = Number(load.totalTollAmount || 0);
        if (tollAmt > 0) {
          const key = `TOLL-LOAD-${load.id}`;
          if (!entryKeys.has(key)) {
            entryKeys.add(key);
            entries.push({
              id: key,
              date: load.loadingDate || load.dispatchDate || load.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
              method: 'TO FASTag Toll',
              desc: `Route toll deductions (${load.tollsAllocated || 0} Plazas automated)`,
              refNo: `TOLL-${load.id}`,
              debit: Math.round(tollAmt),
              credit: 0
            });
          }
        }
      }
    });

    // 2. Additional Pump Fuel Dispatches
    allPumps.forEach(p => {
      if (ttMatches(p.ttNo, cleanTT)) {
        const key = `PMP-${p.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          entries.push({
            id: key,
            date: p.date,
            method: 'TO Fuel Pump',
            desc: `Diesel HSD ${p.ltr} L @ ₹${p.ppu}/L (${p.pumpVendor || 'Partner Pump'})`,
            refNo: p.id,
            debit: Number(p.amount || 0),
            credit: 0
          });
        }
      }
    });

    // 3. Toll Transactions from FASTag Toll Master
    allTolls.forEach(t => {
      if (ttMatches(t.ttNumber, cleanTT) || ttMatches(t.ttId, cleanTT)) {
        const key = `TOLL-${t.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          entries.push({
            id: key,
            date: t.dateTime ? String(t.dateTime).slice(0, 10) : (t.date || new Date().toISOString().slice(0, 10)),
            method: 'TO FASTag Toll',
            desc: `${t.description || 'Highway Toll Plaza'} (Fastag Electronic Deduction)`,
            refNo: `TOLL-${t.id}`,
            debit: Number(t.debitAmount || t.amount || 0),
            credit: 0
          });
        }
      }
    });

    // 4. Garage Overhaul / Repairs
    allGarages.forEach(g => {
      if (ttMatches(g.ttNumber, cleanTT)) {
        const key = `GRG-${g.billNo || g.jobCardNo || g.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          entries.push({
            id: key,
            date: g.date || g.createdAt?.slice(0, 10),
            method: 'TO Garage Overhaul',
            desc: `${g.description || g.workDone || 'Chassis/Suspension Repair'} (${g.garageName || 'Garage'})`,
            refNo: g.billNo || g.jobCardNo || g.id,
            debit: Number(g.amount !== undefined ? g.amount : g.totalAmount) || 0,
            credit: 0
          });
        }
      }
    });

    // 5. Spare Parts
    allSpares.forEach(s => {
      if (ttMatches(s.ttNumber, cleanTT)) {
        const key = `SPR-${s.billNo || s.slipNo || s.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          entries.push({
            id: key,
            date: s.date || s.saleDate || s.createdAt?.slice(0, 10),
            method: 'TO Spare Store',
            desc: `${s.partName || s.description || 'Spare Parts'} (Qty: ${s.quantity || 1}) - ${s.vendorName || 'Depot'}`,
            refNo: s.billNo || s.slipNo || s.id,
            debit: Number(s.amount !== undefined ? s.amount : s.totalAmount) || 0,
            credit: 0
          });
        }
      }
    });

    // 6. Mobil Engine Oil Dispenses
    allMobils.forEach(m => {
      if (ttMatches(m.ttNumber, cleanTT)) {
        const key = `MOBIL-${m.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          const cost = Number(m.totalCost || m.price || (Number(m.litresDispensed || 0) * 250));
          entries.push({
            id: key,
            date: m.date,
            method: 'TO Mobil Oil',
            desc: `Engine oil refill: ${m.litresDispensed}L Mobil Delvac (${m.purpose || 'Engine Oil Change'})`,
            refNo: `OIL-${m.id}`,
            debit: Math.round(cost),
            credit: 0
          });
        }
      }
    });

    // 7. Driver Expenses
    allExpenses.forEach(e => {
      if (ttMatches(e.ttNumber, cleanTT)) {
        const key = `DRV-${e.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          entries.push({
            id: key,
            date: e.transactionDate || e.createdAt?.slice(0, 10),
            method: 'TO Driver Expense',
            desc: `${e.purpose || e.category || 'Trip fooding & highway advance'} to ${e.driverName || 'Driver'}`,
            refNo: `EXP-${e.id}`,
            debit: Number(e.amount || 0),
            credit: 0
          });
        }
      }
    });

    // 8. Credit Bills
    allCreditBills.forEach(c => {
      if (ttMatches(c.ttNo, cleanTT)) {
        const key = `CRD-${c.billNo || c.id}`;
        if (!entryKeys.has(key)) {
          entryKeys.add(key);
          entries.push({
            id: key,
            date: c.date,
            method: c.category === 'Garage' ? 'TO Garage Overhaul' : c.category === 'Spare' ? 'TO Spare Store' : 'TO Operational Expense',
            desc: `${c.description} (Bill: ${c.billNo})`,
            refNo: c.billNo,
            debit: Number(c.amount || 0),
            credit: 0
          });
        }
      }
    });

    // Sort chronologically
    entries.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate running balance: Credits (Revenue) minus Debits (Expenses)
    let running = 0;
    let totalDebit = 0;
    let totalCredit = 0;

    const computed = entries.map(row => {
      totalDebit += row.debit;
      totalCredit += row.credit;
      running = running + (row.credit - row.debit);
      return {
        ...row,
        balance: running
      };
    });

    return {
      ttNo: cleanTT,
      entries: computed,
      totalExpenses: totalDebit,
      totalRevenue: totalCredit,
      netProfit: totalCredit - totalDebit,
      netContribution: totalCredit - totalDebit,
      pendingAmount: Math.max(0, totalCredit - totalDebit)
    };
  },

  // High-level accounts metrics for Super Admin dashboard
  getAccountsMetrics: async () => {
    await ledgerService.initSeeds();
    const [payments, vLedgers, pumpTx, disbs] = await Promise.all([
      dbHelper.list('paymentsReceived'),
      ledgerService.listVendorLedgers(),
      dbHelper.list('pumpFuelDispatches'),
      dbHelper.list('vendorDisbursements')
    ]);

    const totalReceived = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalCreditPayable = vLedgers.reduce((sum, v) => sum + Number(v.totalBillsPassed || 0), 0);
    const totalDisbursed = disbs.reduce((sum, d) => sum + Number(d.amount || 0), 0);
    const netPayableOutstanding = vLedgers.reduce((sum, v) => sum + Number(v.balance || 0), 0);
    const pendingPumpTx = pumpTx.filter(p => !p.adminPassed);
    const pendingPumpPassing = pendingPumpTx.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    return {
      totalReceived,
      totalCreditPayable,
      totalDisbursed,
      netPayableOutstanding,
      pendingPumpPassing,
      pendingPumpCount: pendingPumpTx.length,
      recentPaymentsCount: payments.length
    };
  },

  // ----------------------------------------------------
  // SECTION: GENERAL LEDGER MASTER CRUD (dbHelper: 'ledgers')
  // Categorized into: GARAGE, SPARE, BATTERY, TYRE, DRIVER, TT, SALARY, CUSTOMER, COMPANY, BANK / CASH, OTHER
  // ----------------------------------------------------
  listLedgers: async (filters = {}) => {
    await ledgerService.initSeeds();
    let list = (await dbHelper.list('ledgers', filters)) || [];
    list = list.filter(l => l.isActive !== false);
    // If empty, auto-sync from Vendor Master so each vendor automatically has an individual ledger
    if (list.length === 0) {
      const vLedgers = await ledgerService.listVendorLedgers();
      for (const v of vLedgers) {
        const cat = (v.category || '').toUpperCase().includes('GARAGE') ? 'GARAGE'
          : (v.category || '').toUpperCase().includes('SPARE') ? 'SPARE'
          : (v.category || '').toUpperCase().includes('BATTERY') ? 'BATTERY'
          : (v.category || '').toUpperCase().includes('TYRE') ? 'TYRE'
          : (v.category || '').toUpperCase().includes('PUMP') ? 'PUMP'
          : (v.category || '').toUpperCase().includes('DRIVER') ? 'DRIVER'
          : (v.category || '').toUpperCase().includes('SALARY') ? 'SALARY'
          : (v.category || '').toUpperCase().includes('CUSTOMER') ? 'CUSTOMER'
          : (v.category || '').toUpperCase().includes('COMPANY') ? 'COMPANY'
          : 'OTHER';

        const openBal = Number(v.openingBalance || v.openBal || 0);
        const debitVal = Number(v.debit !== undefined ? v.debit : (v.totalBillsPassed || 0));
        const creditVal = Number(v.credit !== undefined ? v.credit : (v.totalPaid || 0));
        const closingBal = openBal + debitVal - creditVal;

        const newL = {
          id: `LEDGER-${v.id || generateId()}`,
          name: v.name,
          category: cat,
          openingBalance: openBal,
          purchase: Number(v.purchase || v.totalBillsPassed || 0),
          payment: Number(v.payment || v.totalPaid || 0),
          debit: debitVal,
          credit: creditVal,
          closingBalance: closingBal,
          accountGroup: v.accountGroup || 'Sundry Creditors / Vendors',
          bankName: v.bank || '',
          accountNumber: v.accountNumber || '',
          gstn: v.gstn || '',
          mobile: v.mobile || '',
          address: v.address || '',
          createdAt: new Date().toISOString()
        };
        await dbHelper.create('ledgers', newL, newL.id);
      }
      list = await dbHelper.list('ledgers', filters);
    }
    const [allBills, allDisbs] = await Promise.all([
      dbHelper.list('creditBills').catch(() => []),
      dbHelper.list('vendorDisbursements').catch(() => [])
    ]);

    return list.map((l) => {
      const lName = String(l.vendorName || l.ledgerName || l.name || '').trim().toLowerCase();
      const lVendorId = l.vendorId || '';
      const matchedBills = (allBills || []).filter((b) => {
        const bVendor = String(b.vendor || '').trim().toLowerCase();
        return (lVendorId && b.vendorId === lVendorId) || (lName && bVendor === lName);
      });
      const matchedDisbs = (allDisbs || []).filter((d) => {
        const dVendor = String(d.vendorName || '').trim().toLowerCase();
        return (lVendorId && d.vendorId === lVendorId) || (lName && dVendor === lName);
      });

      const livePurchase = matchedBills.reduce((s, b) => s + Number(b.amount || 0), 0);
      const livePayment = matchedDisbs.reduce((s, d) => s + Number(d.amount || 0), 0);
      const opening = Number(l.openingBalance || 0);
      const purchase = livePurchase > 0 ? livePurchase : Number(l.purchase || 0);
      const payment = livePayment > 0 ? livePayment : Number(l.payment || 0);
      const closingBalance = opening + purchase - payment;

      return {
        ...l,
        purchase,
        payment,
        debit: payment,
        credit: purchase,
        closingBalance
      };
    });
  },

  getLedger: async (id) => {
    return dbHelper.get('ledgers', id);
  },

  createLedger: async (data) => {
    if (!data.name || !data.name.trim()) throw new Error('Ledger Name is required');
    const openBal = Number(data.openingBalance || data.openBal || 0);
    const debit = Number(data.debit !== undefined ? data.debit : (data.purchase || 0));
    const credit = Number(data.credit !== undefined ? data.credit : (data.payment || 0));
    const closingBalance = openBal + debit - credit;

    const newLedger = {
      ...data,
      id: data.id || `LED-${Date.now().toString().slice(-6)}`,
      name: data.name.trim(),
      category: (data.category || 'OTHER').toUpperCase(),
      openingBalance: openBal,
      purchase: Number(data.purchase || 0),
      payment: Number(data.payment || 0),
      debit,
      credit,
      closingBalance,
      accountGroup: data.accountGroup || 'Sundry Creditors / Vendors',
      createdAt: new Date().toISOString()
    };
    await dbHelper.create('ledgers', newLedger, newLedger.id);
    return newLedger;
  },

  updateLedger: async (id, data) => {
    const cleanData = Object.fromEntries(
      Object.entries(data || {}).filter(([, val]) => val !== undefined)
    );
    const openBal = Number(cleanData.openingBalance !== undefined ? cleanData.openingBalance : (cleanData.openBal || 0));
    const debit = Number(cleanData.debit !== undefined ? cleanData.debit : (cleanData.purchase || 0));
    const credit = Number(cleanData.credit !== undefined ? cleanData.credit : (cleanData.payment || 0));
    const closingBalance = openBal + debit - credit;

    const updates = {
      ...cleanData,
      id,
      category: (cleanData.category || 'OTHER').toUpperCase(),
      openingBalance: openBal,
      purchase: Number(cleanData.purchase || 0),
      payment: Number(cleanData.payment || 0),
      debit,
      credit,
      closingBalance,
      isActive: true,
      updatedAt: new Date().toISOString()
    };

    const existing = await dbHelper.get('ledgers', id, { silent: true });
    if (!existing) {
      return dbHelper.create('ledgers', updates, id);
    }
    await dbHelper.update('ledgers', id, updates);
    return { ...existing, ...updates };
  },

  createFromVendor: async (vendor) => {
    if (!vendor || !vendor.name) return null;
    const existingLedgers = await dbHelper.list('ledgers');
    const dup = existingLedgers.find(l => (l.name || '').toLowerCase() === vendor.name.toLowerCase());
    if (dup) {
      return { ledger: dup, alreadyExisted: true };
    }

    const catUpper = String(vendor.vendorCategory || vendor.vendorType || vendor.category || '').toUpperCase();
    const ledgerCategory = catUpper.includes('PUMP') ? 'HSD/PUMP'
      : (catUpper.includes('GARAGE') || catUpper.includes('SPARE') || catUpper.includes('MAINT')) ? 'MAINTENANCE'
      : catUpper.includes('TYRE') ? 'TYRE'
      : catUpper.includes('BATTERY') ? 'BATTERY'
      : catUpper.includes('TOLL') ? 'TOLL/OTHER'
      : 'GENERAL';

    const openBal = Number(vendor.openingBalance || 0);
    const newL = {
      id: `LED-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900)}`,
      name: vendor.name,
      nickname: vendor.nickname || '',
      category: ledgerCategory,
      vendorCategory: vendor.vendorCategory,
      openingBalance: openBal,
      purchase: 0,
      payment: 0,
      debit: 0,
      credit: 0,
      closingBalance: openBal,
      accountGroup: 'Sundry Creditors / Vendors',
      bankName: vendor.bankName || '',
      accountNumber: vendor.accountNumber || '',
      ifscCode: vendor.ifscCode || '',
      gstn: vendor.gstn || '',
      mobile: vendor.mobile || vendor.contactNumber || '',
      address: vendor.address || '',
      createdAt: new Date().toISOString()
    };
    await dbHelper.create('ledgers', newL, newL.id);
    return { ledger: newL, alreadyExisted: false };
  },

  deleteLedger: async (id) => {
    return dbHelper.delete('ledgers', id, true);
  }
};
