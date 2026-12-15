import { dbHelper, generateId } from './dbHelper.js';
import { ledgerService } from './ledgerService.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';

export const VENDOR_CATEGORIES = [
  'HSD/Pump Vendor',
  'Maintenance Vendor',
  'Tyre Vendor',
  'BATTERY Vendor',
  'Toll/Other Vendor',
  'General Vendor'
];

export const VENDOR_CATEGORY_DESCRIPTIONS = {
  'HSD/Pump Vendor': 'Diesel pumps (Fuel, Urea & PPU tracking)',
  'Maintenance Vendor': 'Garage / SPARE parts workshops',
  'Tyre Vendor': 'Tyre suppliers & retreading partners',
  'BATTERY Vendor': 'Battery suppliers & replacement hubs',
  'Toll/Other Vendor': 'Other service providers (Fastag, permits)',
  'General Vendor': 'General suppliers & office logistics'
};

export const normalizeVendorCategory = (raw = '') => {
  const s = String(raw).trim().toUpperCase();
  if (s.includes('PUMP') || s.includes('HSD') || s.includes('DIESEL') || s.includes('PETROL')) return 'HSD/Pump Vendor';
  if (s.includes('GARAGE') || s.includes('SPARE') || s.includes('MAINT')) return 'Maintenance Vendor';
  if (s.includes('TYRE')) return 'Tyre Vendor';
  if (s.includes('BATTERY')) return 'BATTERY Vendor';
  if (s.includes('TOLL')) return 'Toll/Other Vendor';
  if (s.includes('OTHER')) return 'Toll/Other Vendor';
  return 'General Vendor';
};

export const vendorService = {
  listVendors: async (filters = {}, includeInactive = false) => {
    const list = await dbHelper.list('vendors', filters);
    const normalized = list.map(v => ({
      ...v,
      vendorCategory: v.vendorCategory || normalizeVendorCategory(v.vendorType || v.category || 'Maintenance Vendor'),
      vendorId: v.vendorId || v.code || `VND-${(v.id || '').slice(-3) || '001'}`,
      code: v.code || v.vendorCode || v.vendorId || 'VND-001',
      status: v.status || (v.isActive === false ? 'Inactive' : 'Active'),
      paymentTerms: v.paymentTerms || '30 Days Credit',
      openingBalance: Number(v.openingBalance || 0)
    }));
    if (includeInactive) return normalized;
    return normalized.filter(v => v.isActive !== false && v.status !== 'Inactive');
  },

  getVendor: async (id) => {
    const v = await dbHelper.get('vendors', id);
    if (!v) return null;
    return {
      ...v,
      vendorCategory: v.vendorCategory || normalizeVendorCategory(v.vendorType || v.category || 'Maintenance Vendor'),
      vendorId: v.vendorId || v.code || `VND-${(v.id || '').slice(-3) || '001'}`,
      code: v.code || v.vendorCode || v.vendorId || 'VND-001',
      status: v.status || (v.isActive === false ? 'Inactive' : 'Active'),
      paymentTerms: v.paymentTerms || '30 Days Credit',
      openingBalance: Number(v.openingBalance || 0)
    };
  },

  createVendor: async (vendorData) => {
    const {
      name,
      nickname = '',
      vendorCategory = '',
      vendorType = '',
      category = '',
      vendorId = '',
      code = '',
      vendorCode = '',
      address = '',
      mobile = '',
      contactNumber = '',
      openingBalance = 0,
      openingBalanceDate = '',
      beneficiaryName = '',
      ureaAvailable = false,
      ureaPrice = '',
      paymentTerms = '30 Days Credit',
      status = 'Active',
      // Pump-specific fields
      pumpName = '',
      pumpLocation = '',
      dieselRate = 89.50,
      // Statutory & banking
      gstn = '',
      bankName = '',
      accountNumber = '',
      ifscCode = ''
    } = vendorData;

    if (!name || !name.trim()) throw new Error('Vendor Name is required');
    const trimmedName = name.trim();
    const finalCategory = normalizeVendorCategory(vendorCategory || vendorType || category || 'Maintenance Vendor');

    // Duplicate check on name within category
    const existing = await dbHelper.list('vendors');
    const dup = existing.find(v => (v.name || '').toLowerCase() === trimmedName.toLowerCase());
    if (dup) {
      throw new Error(`Vendor "${trimmedName}" already exists in Vendor Master.`);
    }

    const count = existing.length + 1;
    const finalVendorId = vendorId && vendorId.trim() ? vendorId.trim() : `VND-${String(count).padStart(3, '0')}`;
    const finalCode = (code || vendorCode || '').trim() || `${finalCategory.slice(0, 3).toUpperCase()}-${String(count).padStart(3, '0')}`;
    const finalMobile = (mobile || contactNumber || '').trim();

    // 1. Create the Vendor record
    const newVendor = await dbHelper.create('vendors', {
      vendorId: finalVendorId,
      code: finalCode,
      vendorCode: finalCode,
      name: trimmedName,
      nickname: nickname.trim(),
      vendorCategory: finalCategory,
      vendorType: finalCategory,
      category: finalCategory,
      address: address.trim(),
      mobile: finalMobile,
      contactNumber: finalMobile,
      openingBalance: Number(openingBalance || 0),
      openingBalanceDate: openingBalanceDate || new Date().toISOString().split('T')[0],
      beneficiaryName: (beneficiaryName || trimmedName).trim(),
      ureaAvailable: Boolean(ureaAvailable),
      ureaPrice: ureaPrice !== '' && ureaPrice !== null && ureaPrice !== undefined ? Number(ureaPrice) : '',
      paymentTerms: paymentTerms.trim(),
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      isActive: status !== 'Inactive',
      // Pump specifics
      pumpName: pumpName.trim() || trimmedName,
      pumpLocation: pumpLocation.trim() || address.trim(),
      dieselRate: Number(dieselRate || 89.50),
      // Statutory & banking
      gstn: gstn.trim().toUpperCase(),
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      createdAt: new Date().toISOString()
    });

    // 2. If it's a pump vendor, register into petrolPumps if not already present
    if (finalCategory === 'HSD/Pump Vendor') {
      try {
        const pumps = await dbHelper.list('petrolPumps');
        const pumpExists = pumps.some(p => (p.name || '').toLowerCase() === trimmedName.toLowerCase() || p.vendorId === finalVendorId);
        if (!pumpExists) {
          const pumpUserId = `pump_${trimmedName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 15)}`;
          await dbHelper.create('petrolPumps', {
            id: `usr_${pumpUserId}`,
            userId: pumpUserId,
            code: finalCode,
            vendorId: finalVendorId,
            name: trimmedName,
            address: address.trim(),
            mobile: finalMobile,
            ppuDiesel: Number(dieselRate || 89.50),
            ppuPetrol: 95.50,
            ureaAvailable: true,
            ureaPrice: 700,
            creditFacility: paymentTerms,
            status: status === 'Inactive' ? 'Inactive' : 'Active',
            isActive: status !== 'Inactive',
            role: 'Petrol Pump',
            portalType: 'pump',
            createdAt: new Date().toISOString()
          }, `usr_${pumpUserId}`);
        }
      } catch (err) {
        console.warn('[vendorService] Failed to sync to petrolPumps:', err);
      }
    }

    // 3. AUTOMATICALLY TRANSFER TO LEDGER MASTER
    let ledgerResult = null;
    try {
      ledgerResult = await ledgerService.createFromVendor(newVendor);
      if (ledgerResult && ledgerResult.ledger) {
        newVendor.ledgerId = ledgerResult.ledger.id;
        await dbHelper.update('vendors', newVendor.id, {
          ledgerId: ledgerResult.ledger.id
        });
      }
    } catch (err) {
      console.error('[vendorService] Failed to auto-create ledger for vendor:', err);
    }

    whatsappApiMasterService.syncVendorToWaMaster(newVendor).catch(() => {});

    return {
      vendor: newVendor,
      ledger: ledgerResult ? ledgerResult.ledger : null,
      ledgerAlreadyExisted: ledgerResult ? ledgerResult.alreadyExisted : false
    };
  },

  updateVendor: async (id, updates) => {
    if (!id) throw new Error('Vendor ID required');
    const existing = await dbHelper.get('vendors', id);
    if (!existing) throw new Error(`Vendor ${id} not found`);

    const finalCategory = updates.vendorCategory || updates.vendorType || updates.category
      ? normalizeVendorCategory(updates.vendorCategory || updates.vendorType || updates.category)
      : existing.vendorCategory;

    const payload = {
      ...updates,
      vendorCategory: finalCategory,
      vendorType: finalCategory,
      category: finalCategory,
      openingBalance: updates.openingBalance !== undefined ? Number(updates.openingBalance) : existing.openingBalance,
      dieselRate: updates.dieselRate !== undefined ? Number(updates.dieselRate) : existing.dieselRate,
      isActive: updates.status ? updates.status !== 'Inactive' : existing.isActive
    };

    const updated = await dbHelper.update('vendors', id, payload);

    // Sync updates to linked ledger if it exists
    if (updated.ledgerId) {
      try {
        await ledgerService.updateLedger(updated.ledgerId, {
          name: updated.name,
          nickname: updated.nickname,
          category: finalCategory,
          address: updated.address,
          mobile: updated.mobile || updated.contactNumber,
          gstn: updated.gstn,
          bankName: updated.bankName,
          accountNumber: updated.accountNumber,
          ifscCode: updated.ifscCode,
          beneficiaryName: updated.beneficiaryName,
          openingBalance: updated.openingBalance,
          openingBalanceDate: updated.openingBalanceDate
        });
      } catch (err) {
        console.warn('[vendorService] Ledger sync failed:', err);
      }
    }

    whatsappApiMasterService.syncVendorToWaMaster(updated).catch(() => {});

    return updated;
  },

  deleteVendor: async (id, soft = true) => {
    const vendor = await vendorService.getVendor(id);
    if (vendor && vendor.ledgerId) {
      await ledgerService.deleteLedger(vendor.ledgerId, soft);
    }
    return dbHelper.delete('vendors', id, soft);
  },

  // Important functionality: For pump vendors, query HSD history, TT-wise purchase & pending payments
  getPumpVendorAnalytics: async (vendorIdentifier) => {
    const vendors = await vendorService.listVendors({}, true);
    const vendor = vendors.find(v =>
      v.id === vendorIdentifier ||
      v.vendorId === vendorIdentifier ||
      (v.name || '').toLowerCase() === String(vendorIdentifier).toLowerCase()
    );

    const vendorName = vendor ? vendor.name : vendorIdentifier;
    const cleanName = (vendorName || '').toLowerCase().trim();

    const [fuelRequests, pumpDispatches, creditBills, disbursements] = await Promise.all([
      dbHelper.list('fuelRequests'),
      dbHelper.list('pumpFuelDispatches'),
      dbHelper.list('creditBills'),
      dbHelper.list('vendorDisbursements')
    ]);

    // Match all supplies & requests for this pump vendor
    const isVendorMatch = (item) => {
      const pName = (item.pumpName || item.vendorName || '').toLowerCase().trim();
      const pId = (item.pumpId || item.vendorId || '').toLowerCase().trim();
      return pName === cleanName || (vendor?.vendorId && pId === vendor.vendorId.toLowerCase());
    };

    const matchedRequests = fuelRequests.filter(isVendorMatch);
    const matchedDispatches = pumpDispatches.filter(isVendorMatch);

    // Consolidated HSD purchase history
    const historyMap = new Map();
    matchedDispatches.forEach(d => {
      historyMap.set(d.id, {
        id: d.id,
        date: d.date || d.createdAt?.slice(0, 10) || 'N/A',
        time: d.time || '10:00 AM',
        ttNo: d.ttNo || d.vehicleNo || 'N/A',
        requestedLitres: Number(d.ltr || 0),
        actualLitres: Number(d.ltr || 0),
        ppu: Number(d.ppu || vendor?.dieselRate || 89.50),
        amount: Number(d.totalAmount || d.amount || 0),
        ureaBucket: Number(d.ureaBucket || 0),
        status: d.adminPassed ? 'Passed & Settled' : 'Confirmed by Pump',
        adminPassed: Boolean(d.adminPassed)
      });
    });

    matchedRequests.forEach(r => {
      if (!historyMap.has(r.id) && !historyMap.has(`PMP-${r.id}`)) {
        historyMap.set(r.id, {
          id: r.id,
          date: r.date || r.createdAt?.slice(0, 10) || 'N/A',
          time: r.time || '10:00 AM',
          ttNo: r.ttNo || r.vehicleNo || 'N/A',
          requestedLitres: Number(r.requestedLitres || r.litres || 0),
          actualLitres: Number(r.actualLitres || r.requestedLitres || 0),
          ppu: Number(r.ppu || vendor?.dieselRate || 89.50),
          amount: Number(r.amount || ((r.actualLitres || r.requestedLitres || 0) * (r.ppu || 89.50))),
          ureaBucket: Number(r.ureaBuckets || 0),
          status: r.status || (r.adminPassed ? 'Passed' : 'Pending Confirmation'),
          adminPassed: Boolean(r.adminPassed)
        });
      }
    });

    const hsdHistory = Array.from(historyMap.values()).sort((a, b) => new Date(b.date) - new Date(a.date));

    // TT-wise Diesel Purchase summary
    const ttAgg = new Map();
    hsdHistory.forEach(h => {
      const key = h.ttNo || 'Unknown TT';
      const existing = ttAgg.get(key) || {
        ttNo: key,
        fuelingCount: 0,
        totalLitres: 0,
        totalAmount: 0,
        lastDate: h.date
      };
      existing.fuelingCount += 1;
      existing.totalLitres += Number(h.actualLitres || 0);
      existing.totalAmount += Number(h.amount || 0);
      if (new Date(h.date) > new Date(existing.lastDate)) {
        existing.lastDate = h.date;
      }
      ttAgg.set(key, existing);
    });

    const ttWisePurchase = Array.from(ttAgg.values()).sort((a, b) => b.totalAmount - a.totalAmount);

    // Pending Vendor Payments
    const matchedBills = creditBills.filter(b => isVendorMatch(b) && b.status !== 'PAID');
    const matchedDisbs = disbursements.filter(d => isVendorMatch(d));
    const totalBilled = hsdHistory.reduce((s, h) => s + Number(h.amount || 0), 0);
    const totalPaid = matchedDisbs.reduce((s, d) => s + Number(d.amount || 0), 0);
    const pendingBalance = Math.max(0, totalBilled - totalPaid);

    return {
      vendor: vendor || { name: vendorName, vendorCategory: 'HSD/Pump Vendor', dieselRate: 89.50 },
      hsdHistory,
      ttWisePurchase,
      summary: {
        totalFuelings: hsdHistory.length,
        totalLitresDispensed: hsdHistory.reduce((s, h) => s + Number(h.actualLitres || 0), 0),
        totalExpenditure: totalBilled,
        totalPaid,
        pendingBalance,
        activeTTCount: ttAgg.size
      },
      pendingBills: matchedBills
    };
  }
};
