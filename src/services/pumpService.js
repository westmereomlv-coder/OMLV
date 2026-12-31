import { dbHelper, generateId } from './dbHelper.js';
import { userService } from './userService.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';

export const DEFAULT_PETROL_PUMPS = [];

export const pumpService = {
  // 1. PETROL PUMP VENDOR PROFILES (STEP 1 SPECIFICATION)
  initSeeds: async () => {
    try {
      const existing = await dbHelper.list('petrolPumps');
      if (existing.length === 0) {
        for (const pump of DEFAULT_PETROL_PUMPS) {
          await dbHelper.create('petrolPumps', pump, pump.id, { silent: true });
        }
      } else {
        for (const pump of DEFAULT_PETROL_PUMPS) {
          const found = existing.find(p => p.id === pump.id);
          if (found && (found.ureaAvailable === undefined || found.ureaPrice === undefined)) {
            await dbHelper.update('petrolPumps', found.id, {
              ureaAvailable: found.ureaAvailable !== undefined ? found.ureaAvailable : pump.ureaAvailable,
              ureaPrice: found.ureaPrice !== undefined ? found.ureaPrice : pump.ureaPrice
            });
          }
        }
      }

      // Sync petrol pump users into users collection for portal login
      const allUsers = await dbHelper.list('users');
      for (const pump of DEFAULT_PETROL_PUMPS) {
        const found = allUsers.find(
          u => u.id === pump.id || (u.userId && u.userId.toLowerCase() === pump.userId.toLowerCase())
        );
        if (!found) {
          await dbHelper.create('users', {
            id: pump.id,
            name: pump.name,
            userId: pump.userId,
            password: pump.password,
            role: 'Petrol Pump',
            portalType: 'pump',
            pumpId: pump.id,
            status: pump.status || 'Active',
            isActive: pump.status !== 'Inactive',
            permissions: userService.getDefaultPermissionsForRole('Petrol Pump'),
            createdAt: pump.createdAt || new Date().toISOString()
          }, pump.id, { silent: true });
        }
      }
    } catch (e) {
      console.warn('[pumpService] initSeeds note:', e);
    }
  },

  listPumps: async (includeInactive = false) => {
    const [pumpList, vendorList] = await Promise.all([
      dbHelper.list('petrolPumps').catch(() => []),
      dbHelper.list('vendors').catch(() => [])
    ]);

    const realPumps = (pumpList || []).map((p) => ({
      ...p,
      name: p.name || p.pumpName || 'Petrol Pump',
      ppuDiesel: Number(p.ppuDiesel ?? p.dieselPrice ?? p.rateDiesel ?? p.dieselRate ?? 0),
      ureaPrice: Number(p.ureaPrice ?? p.ureaRate ?? 0)
    }));

    const vendorPumps = (vendorList || [])
      .filter((v) => {
        const cat = String(v.vendorCategory || v.category || v.type || '').toLowerCase();
        return cat.includes('pump') || cat.includes('petrol') || cat.includes('fuel') || cat.includes('diesel');
      })
      .map((v) => ({
        ...v,
        name: v.name || v.vendorName || v.pumpName || 'Petrol Pump',
        city: v.city || v.address || v.location || '',
        mobile: v.mobile || v.phone || v.contactNumber || '',
        ppuDiesel: Number(v.dieselRate ?? v.dieselPrice ?? v.rateDiesel ?? v.ppuDiesel ?? 0),
        ureaPrice: Number(v.ureaPrice ?? v.ureaRate ?? 0),
        status: v.status || (v.isActive === false ? 'Inactive' : 'Active')
      }));

    // Merge deduplicated by id or normalized name — Vendor Master's live dieselRate always wins!
    const vendorByName = new Map(vendorPumps.map((vp) => [String(vp.name || '').trim().toLowerCase(), vp]));
    const merged = realPumps.map((rp) => {
      const nameKey = String(rp.name || '').trim().toLowerCase();
      const matchedVendor = vendorByName.get(nameKey);
      if (matchedVendor && matchedVendor.ppuDiesel > 0) {
        return {
          ...rp,
          dieselRate: matchedVendor.ppuDiesel,
          ppuDiesel: matchedVendor.ppuDiesel,
          ureaPrice: matchedVendor.ureaPrice || rp.ureaPrice
        };
      }
      return rp;
    });
    const seenIds = new Set(merged.map((p) => p.id));
    const seenNames = new Set(merged.map((p) => String(p.name || '').trim().toLowerCase()).filter(Boolean));
    for (const vp of vendorPumps) {
      const nameKey = String(vp.name || '').trim().toLowerCase();
      if (!seenIds.has(vp.id) && (!nameKey || !seenNames.has(nameKey))) {
        merged.push(vp);
        seenIds.add(vp.id);
        if (nameKey) seenNames.add(nameKey);
      }
    }

    if (includeInactive) return merged;
    return merged.filter((p) => p.status !== 'Inactive' && p.isActive !== false);
  },

  getPump: async (id) => {
    await pumpService.initSeeds();
    return dbHelper.get('petrolPumps', id);
  },

  createPump: async (data) => {
    if (!data.name || !data.name.trim()) throw new Error('Petrol Pump Name is required');
    if (!data.userId || !data.userId.trim()) throw new Error('Login User ID is required');
    if (!data.password || !data.password.trim()) throw new Error('Password is required');

    const cleanUserId = data.userId.trim();
    const cleanName = data.name.trim();

    // Check duplicate in pumps
    const existing = await pumpService.listPumps(true);
    const dupPump = existing.find(p => p.userId && p.userId.toLowerCase() === cleanUserId.toLowerCase());
    if (dupPump) {
      throw new Error(`Petrol Pump with Login ID "${cleanUserId}" already exists.`);
    }

    const docId = `usr_pump_${cleanUserId.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const newPump = {
      ...data,
      id: docId,
      code: data.code || `PMP-${String(existing.length + 1).padStart(3, '0')}`,
      vendorId: data.vendorId || `VND-PMP-${String(existing.length + 1).padStart(3, '0')}`,
      name: cleanName,
      userId: cleanUserId,
      password: data.password.trim(),
      address: data.address || data.location || '',
      city: data.city || '',
      state: data.state || 'Odisha',
      mobile: data.mobile || data.contactNumber || '',
      ppuDiesel: Number(data.ppuDiesel || 89.50),
      ppuPetrol: Number(data.ppuPetrol || 95.20),
      ureaAvailable: data.ureaAvailable !== undefined ? Boolean(data.ureaAvailable) : true,
      ureaPrice: Number(data.ureaPrice !== undefined ? data.ureaPrice : 700),
      creditFacility: data.creditFacility || 'Yes (30 Days)',
      role: 'Petrol Pump',
      portalType: 'pump',
      status: data.status || 'Active',
      isActive: data.status !== 'Inactive',
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('petrolPumps', newPump, docId);

    // Sync into users table for portal authentication
    try {
      const allUsers = await dbHelper.list('users');
      const foundUser = allUsers.find(
        u => u.id === docId || (u.userId && u.userId.toLowerCase() === cleanUserId.toLowerCase())
      );
      if (!foundUser) {
        await dbHelper.create('users', {
          id: docId,
          name: cleanName,
          userId: cleanUserId,
          password: data.password.trim(),
          role: 'Petrol Pump',
          portalType: 'pump',
          pumpId: docId,
          status: data.status || 'Active',
          isActive: data.status !== 'Inactive',
          permissions: userService.getDefaultPermissionsForRole('Petrol Pump'),
          createdAt: new Date().toISOString()
        }, docId);
      }
    } catch (e) {
      console.warn('[pumpService] User sync error:', e);
    }

    whatsappApiMasterService.syncPumpToWaMaster(newPump).catch(() => {});

    return newPump;
  },

  updatePump: async (id, updates) => {
    const updated = await dbHelper.update('petrolPumps', id, {
      ...updates,
      ppuDiesel: updates.ppuDiesel !== undefined ? Number(updates.ppuDiesel) : undefined,
      ppuPetrol: updates.ppuPetrol !== undefined ? Number(updates.ppuPetrol) : undefined,
      ureaAvailable: updates.ureaAvailable !== undefined ? Boolean(updates.ureaAvailable) : undefined,
      ureaPrice: updates.ureaPrice !== undefined ? Number(updates.ureaPrice) : undefined,
      updatedAt: new Date().toISOString()
    });

    // Sync updates to users table
    try {
      const allUsers = await dbHelper.list('users');
      const foundUser = allUsers.find(
        u => u.id === id || (u.userId && updates.userId && u.userId.toLowerCase() === updates.userId.toLowerCase())
      );
      if (foundUser) {
        await dbHelper.update('users', foundUser.id, {
          name: updates.name || foundUser.name,
          password: updates.password || foundUser.password,
          status: updates.status || foundUser.status,
          isActive: updates.status !== undefined ? updates.status !== 'Inactive' : foundUser.isActive
        });
      }
    } catch (e) {
      console.warn('[pumpService] User update sync error:', e);
    }

    whatsappApiMasterService.syncPumpToWaMaster(updated).catch(() => {});

    return updated;
  },

  deletePump: async (id) => {
    await dbHelper.delete('petrolPumps', id);
    try {
      await dbHelper.delete('users', id);
    } catch (e) {
      console.warn('[pumpService] User deletion error:', e);
    }
  },

  // ----------------------------------------------------
  // 2. THREE-PARTY FUEL REQUEST LIFECYCLE (IMAGES 1 & 2)
  // Step A: Manager/Driver - Requests fuel
  // Step B: Petrol Pump Vendor - Confirms fuel supply
  // Step C: Admin - Approves & records the transaction
  // ----------------------------------------------------
  listFuelRequests: async (filters = {}) => {
    await pumpService.initSeeds();
    const list = await dbHelper.list('fuelRequests');

    return list.filter(item => {
      if (filters.pumpId && item.pumpId !== filters.pumpId) return false;
      if (filters.status && filters.status !== 'All') {
        if (item.status !== filters.status) return false;
      }
      if (filters.ttNumber) {
        const cleanTT = filters.ttNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const itemTT = (item.ttNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!itemTT.includes(cleanTT)) return false;
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
  },

  getFuelRequest: async (id) => {
    return dbHelper.get('fuelRequests', id);
  },

  createFuelRequest: async (data) => {
    await pumpService.initSeeds();
    if (!data.ttNumber || !data.ttNumber.trim()) throw new Error('TT Vehicle Number is required');
    if (!data.pumpId && !data.pumpName) throw new Error('Petrol Pump selection is required');

    // Find pump details to snapshot current active rates
    const pumps = await pumpService.listPumps(true);
    const matchedPump = pumps.find(p => p.id === data.pumpId || p.name === data.pumpName || p.userId === data.pumpId) || pumps[0];

    const isTankFull = Boolean(data.isTankFull || data.requestedHsd === 'Tank Full' || data.ltrType === 'tank_full');
    const reqHsd = isTankFull ? 'Tank Full' : Number(data.requestedHsd || data.ltr || 200);
    const ureaBuckets = Number(data.ureaBuckets || data.requestedUreaBuckets || 0);
    const ppuDiesel = Number(matchedPump?.ppuDiesel || 89.50);
    const ureaPrice = Number(matchedPump?.ureaPrice || 700);

    const docId = `REQ-${Date.now().toString().slice(-6)}`;
    const newRequest = {
      id: docId,
      requestNo: `FL-REQ-${Date.now().toString().slice(-5)}`,
      date: data.date || new Date().toISOString().slice(0, 10),
      time: data.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ttNumber: data.ttNumber.trim().toUpperCase(),
      pumpId: matchedPump?.id || data.pumpId || '',
      pumpName: matchedPump?.name || data.pumpName || 'Partner Petrol Pump',
      vendorId: matchedPump?.vendorId || '',
      requestedHsd: reqHsd,
      isTankFull,
      requestedUreaBuckets: ureaBuckets,
      requestedByRole: data.requestedByRole || 'Manager',
      managerName: data.managerName || 'Manager 01',
      driverName: data.driverName || '',
      driverMobile: data.driverMobile || '',
      notes: data.notes || '',
      // Status lifecycle: 'Awaiting confirmation' -> 'Awaiting Admin Approval' -> 'Passed'
      status: 'Awaiting confirmation',
      // Pump confirmation state
      confirmedBy: null,
      confirmedAt: null,
      vendorConfirmed: false,
      actualLitres: isTankFull ? 0 : Number(reqHsd),
      ppuDiesel,
      hsdAmount: isTankFull ? 0 : Math.round(Number(reqHsd) * ppuDiesel),
      actualUreaBuckets: ureaBuckets,
      ureaPrice,
      ureaAmount: Math.round(ureaBuckets * ureaPrice),
      totalBill: isTankFull ? Math.round(ureaBuckets * ureaPrice) : Math.round(Number(reqHsd) * ppuDiesel + ureaBuckets * ureaPrice),
      // Admin passing state
      adminPassed: false,
      passedBy: null,
      passedAt: null,
      createdAt: new Date().toISOString()
    };

    const created = await dbHelper.create('fuelRequests', newRequest, docId);

    // Dual-Sender WhatsApp Notification (Sender 1: +91 97775 12555 -> hsd-pump)
    try {
      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      const pumpDashboardLink = origin ? `${origin}/?page=petrol-pump-management` : 'Open OMLV Pump Dashboard';
      const hsdLabel = newRequest.isTankFull ? 'Full Tank' : `${newRequest.requestedHsd} L`;
      const waMsg = [
        `⛽ *HSD Fuel Request*`,
        `Pump: *${newRequest.pumpName}*`,
        `TT No: *${newRequest.ttNumber}*`,
        `HSD Requested: *${hsdLabel}*`,
        newRequest.requestedUreaBuckets > 0 ? `Urea Buckets: ${newRequest.requestedUreaBuckets}` : null,
        `Request No: ${newRequest.requestNo}`,
        `After fueling, please fill the litres in our software:`,
        `🔗 ${pumpDashboardLink}`
      ].filter(Boolean).join('\n');
      const extraReceivers = matchedPump?.mobile || matchedPump?.phone ? [matchedPump.mobile || matchedPump.phone] : [];
      whatsappApiMasterService.sendModuleNotification('hsd-pump', waMsg, extraReceivers, {
        variables: {
          pumpName: newRequest.pumpName,
          ttNumber: newRequest.ttNumber,
          hsdLitres: hsdLabel,
          ureaBuckets: String(newRequest.requestedUreaBuckets || 0),
          requestNo: newRequest.requestNo,
          dashboardLink,
          paidAmount: '-',
          previousDue: '-',
          remainingBalance: '-'
        }
      }).catch((e) => {
        console.warn('[pumpService] WA notification skipped:', e?.message || e);
      });
    } catch (waErr) {
      console.warn('[pumpService] WA notification error:', waErr);
    }

    return created;
  },

  // Step 2: Pump Vendor Confirmation Card (Image 2)
  // [x] I confirm the fuel/urea supply details are correct.
  // Formula: HSD Amount = Actual Litres x Price/Litre; Total Bill = HSD Amount + Urea Amount
  confirmFuelSupply: async (requestId, confirmationData) => {
    const req = await dbHelper.get('fuelRequests', requestId);
    if (!req) throw new Error(`Fuel request #${requestId} not found`);

    const pumps = await pumpService.listPumps(true);
    const pump = pumps.find(p => p.id === req.pumpId || p.name === req.pumpName) || {};

    const actualLitres = Number(confirmationData.actualLitres !== undefined ? confirmationData.actualLitres : (req.actualLitres || req.requestedHsd || 200));
    const ppuDiesel = Number(confirmationData.ppuDiesel || pump.ppuDiesel || req.ppuDiesel || 89.50);
    const actualUreaBuckets = Number(confirmationData.actualUreaBuckets !== undefined ? confirmationData.actualUreaBuckets : (req.actualUreaBuckets || req.requestedUreaBuckets || 0));
    const ureaPrice = Number(confirmationData.ureaPrice || pump.ureaPrice || req.ureaPrice || 700);

    // Image 2 Mandatory Formulas:
    const hsdAmount = Math.round(actualLitres * ppuDiesel);
    const ureaAmount = Math.round(actualUreaBuckets * ureaPrice);
    const totalBill = hsdAmount + ureaAmount;

    const confirmedAt = new Date().toISOString();
    const confirmedBy = confirmationData.confirmedBy || pump.name || 'Petrol Pump Vendor';

    const updates = {
      actualLitres,
      ppuDiesel,
      hsdAmount,
      actualUreaBuckets,
      ureaPrice,
      ureaAmount,
      totalBill,
      confirmedBy,
      confirmedAt,
      vendorConfirmed: true,
      status: 'Awaiting Admin Approval',
      vendorConfirmationDate: new Date().toLocaleDateString(),
      vendorConfirmationTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      vendorConfirmationChecked: true,
      updatedAt: confirmedAt
    };

    return dbHelper.update('fuelRequests', requestId, updates);
  },

  // Step 3: Admin Passing & Ledger Sync (Image 2 & Section 4.4)
  // Pass by admin automatically adds this amount into pump vendor ledger and TT expense
  passFuelSupply: async (requestId, adminUser = 'Super Administrator') => {
    const req = await dbHelper.get('fuelRequests', requestId);
    if (!req) throw new Error(`Fuel request #${requestId} not found`);

    const passedAt = new Date().toISOString();
    const passedAtDisplay = new Date().toLocaleString();

    // 1. Mark request as Passed
    const updatedReq = await dbHelper.update('fuelRequests', requestId, {
      status: 'Passed',
      adminPassed: true,
      passedBy: adminUser,
      passedAt,
      updatedAt: passedAt
    });

    // 2. Automatically record in pumpFuelDispatches (Section 4.3 / 4.4 logs)
    const dispatchId = `PMP-${requestId}`;
    const dispatchRecord = {
      id: dispatchId,
      srNo: (await dbHelper.list('pumpFuelDispatches')).length + 1,
      date: req.date || passedAt.slice(0, 10),
      time: req.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ttNo: req.ttNumber,
      ltrType: req.isTankFull ? 'tank_full' : 'by_ltr',
      ltr: req.actualLitres,
      ppu: req.ppuDiesel,
      amount: req.totalBill,
      hsdAmount: req.hsdAmount,
      ureaBuckets: req.actualUreaBuckets,
      ureaPrice: req.ureaPrice,
      ureaAmount: req.ureaAmount,
      manager: req.managerName,
      driverName: req.driverName || '',
      pumpId: req.pumpId,
      pumpVendor: req.pumpName,
      forwardedToAdmin: true,
      adminPassed: true,
      passedAt: passedAtDisplay,
      confirmedBy: req.confirmedBy,
      confirmedAt: req.confirmedAt,
      fuelRequestId: req.id,
      createdAt: passedAt
    };
    await dbHelper.create('pumpFuelDispatches', dispatchRecord, dispatchId, { silent: true });

    // 3. Automatically sync to creditBills (Section 4.2 & Vendor Master Ledger)
    const creditBillId = `CRD-PMP-${requestId}`;
    const creditBill = {
      id: creditBillId,
      srNo: (await dbHelper.list('creditBills')).length + 1,
      billNo: `FUEL-${req.ttNumber}-${(req.date || '').replace(/-/g, '')}`,
      date: req.date || passedAt.slice(0, 10),
      description: `HSD Fuel ${req.actualLitres} L @ ₹${req.ppuDiesel}/L + ${req.actualUreaBuckets} Urea Buckets`,
      ttNo: req.ttNumber,
      manager: req.managerName,
      amount: req.totalBill,
      billPhoto: 'pump_verified_slip.jpg',
      vendorId: req.pumpId,
      vendor: req.pumpName,
      category: 'Pump Vendor (Fuel & Urea)',
      ledgerSync: 'Synced',
      fuelRequestId: req.id,
      createdAt: passedAt
    };
    await dbHelper.create('creditBills', creditBill, creditBillId, { silent: true });

    return updatedReq;
  },

  rejectFuelSupply: async (requestId, rejectionReason = '', user = 'Super Administrator') => {
    return dbHelper.update('fuelRequests', requestId, {
      status: 'Rejected',
      adminPassed: false,
      rejectionReason: rejectionReason || 'Rejected by Admin Desk',
      rejectedBy: user,
      rejectedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  },

  // ----------------------------------------------------
  // 3. PETROL PUMP PRICE CHANGE ALERT & APPROVAL DESK (IMAGES 3 & 4)
  // Rules:
  // - Pump vendor submits new price in pump portal.
  // - Admin receives notification/alert.
  // - Old price remains in history; new price marked Pending.
  // - Admin approves new price.
  // - Approved price becomes effective from specified date/time.
  // - Historical transactions retain actual price at time of supply.
  // ----------------------------------------------------
  listPriceRevisions: async () => {
    await pumpService.initSeeds();
    const list = await dbHelper.list('pumpPriceRevisions');
    return list.sort((a, b) => new Date(b.createdAt || b.changeDate) - new Date(a.createdAt || a.changeDate));
  },

  submitPriceRevision: async (data) => {
    await pumpService.initSeeds();
    if (!data.pumpId && !data.vendorName) throw new Error('Petrol Pump selection is required');
    if (!data.newDiesel || Number(data.newDiesel) <= 0) throw new Error('Valid New Diesel Price is required');

    const pumps = await pumpService.listPumps(true);
    const pump = pumps.find(p => p.id === data.pumpId || p.name === data.vendorName) || pumps[0];

    const prevDiesel = Number(pump?.ppuDiesel || data.prevDiesel || 89.50);
    const prevUrea = Number(pump?.ureaPrice || data.prevUrea || 700);
    const newDiesel = Number(data.newDiesel);
    const newUrea = Number(data.newUrea !== undefined ? data.newUrea : prevUrea);

    const docId = `REV-${Date.now().toString().slice(-6)}`;
    const revision = {
      id: docId,
      pumpId: pump?.id || data.pumpId,
      vendor: pump?.name || data.vendorName,
      prevDiesel,
      newDiesel,
      prevUrea,
      newUrea,
      changedBy: data.changedBy || `${pump?.contactPerson || pump?.name} (Pump Vendor)`,
      changeDate: data.changeDate || new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
      status: 'Pending Admin Approval',
      effectiveDate: data.effectiveDate || new Date().toISOString().slice(0, 10),
      adminNotification: `Price change alert: ${pump?.name} updated Diesel: ₹${prevDiesel} → ₹${newDiesel}/L`,
      createdAt: new Date().toISOString()
    };

    return dbHelper.create('pumpPriceRevisions', revision, docId);
  },

  approvePriceRevision: async (revisionId, adminUser = 'Super Administrator') => {
    const rev = await dbHelper.get('pumpPriceRevisions', revisionId);
    if (!rev) throw new Error(`Price revision #${revisionId} not found`);

    const approvedAt = new Date().toISOString();

    // 1. Update revision status to Approved
    const updatedRev = await dbHelper.update('pumpPriceRevisions', revisionId, {
      status: 'Approved',
      approvedBy: adminUser,
      approvedAt,
      effectiveTimestamp: approvedAt,
      updatedAt: approvedAt
    });

    // 2. Update active pump profile rates for future supplies
    // Historical transactions retain their original supply price!
    if (rev.pumpId) {
      await pumpService.updatePump(rev.pumpId, {
        ppuDiesel: Number(rev.newDiesel),
        ureaPrice: Number(rev.newUrea)
      });
    }

    return updatedRev;
  },

  rejectPriceRevision: async (revisionId, reason = '', adminUser = 'Super Administrator') => {
    return dbHelper.update('pumpPriceRevisions', revisionId, {
      status: 'Rejected',
      rejectionReason: reason || 'Rejected by Super Admin',
      rejectedBy: adminUser,
      rejectedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  },

  // ----------------------------------------------------
  // 4. THE 6 PETROL PUMP DAILY REPORTS (IMAGE 4 SPECIFICATION)
  // 1. Pump-wise daily supply
  // 2. TT-wise HSD consumption
  // 3. Pump-wise outstanding
  // 4. Month-wise diesel purchase
  // 5. Price comparison between pumps
  // 6. Manager-wise fuel requests
  // ----------------------------------------------------
  getDailyReportsData: async () => {
    await pumpService.initSeeds();
    const [pumps, fuelRequests, dispatches, creditBills, disbursements, tts, loadings] = await Promise.all([
      dbHelper.list('petrolPumps'),
      dbHelper.list('fuelRequests'),
      dbHelper.list('pumpFuelDispatches'),
      dbHelper.list('creditBills'),
      dbHelper.list('vendorDisbursements'),
      dbHelper.list('tts'),
      dbHelper.list('ttLoadings')
    ]);

    // Combined passed supply events (from fuelRequests and pumpFuelDispatches)
    const passedRequests = fuelRequests.filter(r => r.status === 'Passed' || r.adminPassed);
    const allSupplies = [...dispatches];
    passedRequests.forEach(pr => {
      if (!allSupplies.some(d => d.fuelRequestId === pr.id || d.id === `PMP-${pr.id}`)) {
        allSupplies.push({
          id: `PMP-${pr.id}`,
          date: pr.date || (pr.createdAt || '').slice(0, 10),
          ttNo: pr.ttNumber,
          ltr: pr.actualLitres,
          ppu: pr.ppuDiesel,
          amount: pr.totalBill,
          ureaBuckets: pr.actualUreaBuckets,
          pumpId: pr.pumpId,
          pumpVendor: pr.pumpName,
          manager: pr.managerName
        });
      }
    });

    // 1. Pump-wise daily supply
    const pumpDailyMap = new Map();
    allSupplies.forEach(s => {
      const pName = s.pumpVendor || s.pumpName || 'Other Pump';
      const dDate = s.date || 'Recent';
      const key = `${pName}___${dDate}`;
      if (!pumpDailyMap.has(key)) {
        pumpDailyMap.set(key, {
          pumpName: pName,
          date: dDate,
          dispatchesCount: 0,
          totalLitres: 0,
          totalAmount: 0,
          totalUreaBuckets: 0
        });
      }
      const entry = pumpDailyMap.get(key);
      entry.dispatchesCount += 1;
      entry.totalLitres += Number(s.ltr || 0);
      entry.totalAmount += Number(s.amount || 0);
      entry.totalUreaBuckets += Number(s.ureaBuckets || 0);
    });
    const pumpWiseDailySupply = Array.from(pumpDailyMap.values()).sort((a, b) => new Date(b.date) - new Date(a.date));

    // 2. TT-wise HSD consumption
    const ttConsumptionMap = new Map();
    allSupplies.forEach(s => {
      const ttNo = (s.ttNo || '').toUpperCase();
      if (!ttNo) return;
      if (!ttConsumptionMap.has(ttNo)) {
        const matchedTT = tts.find(t => (t.ttNumber || t.id || '').toUpperCase() === ttNo);
        ttConsumptionMap.set(ttNo, {
          ttNumber: ttNo,
          company: matchedTT?.companyName || 'BPCL',
          dispatchesCount: 0,
          totalLitres: 0,
          totalAmount: 0,
          rtkm: 0
        });
      }
      const entry = ttConsumptionMap.get(ttNo);
      entry.dispatchesCount += 1;
      entry.totalLitres += Number(s.ltr || 0);
      entry.totalAmount += Number(s.amount || 0);
    });

    // Sum RTKM from loadings
    loadings.forEach(l => {
      const ttNo = (l.ttNumber || '').toUpperCase();
      if (ttConsumptionMap.has(ttNo)) {
        ttConsumptionMap.get(ttNo).rtkm += Number(l.rtkm || 0);
      }
    });

    const ttWiseHsdConsumption = Array.from(ttConsumptionMap.values()).map(item => {
      const mileage = item.totalLitres > 0 && item.rtkm > 0
        ? (item.rtkm / item.totalLitres).toFixed(2)
        : (item.totalLitres > 0 ? (3.8).toFixed(1) : '-');
      return {
        ...item,
        avgMileage: mileage
      };
    });

    // 3. Pump-wise outstanding (Billed vs Paid)
    const pumpOutstandingMap = new Map();
    pumps.forEach(p => {
      pumpOutstandingMap.set(p.name, {
        pumpId: p.id,
        pumpName: p.name,
        location: p.address || p.city || 'Odisha',
        creditFacility: p.creditFacility || 'Yes (30 Days)',
        totalBilled: 0,
        totalPaid: 0,
        balance: 0
      });
    });

    // Add bills from creditBills and dispatches
    creditBills.filter(c => (c.category || '').toLowerCase().includes('pump')).forEach(b => {
      const pName = b.vendor || '';
      if (pumpOutstandingMap.has(pName)) {
        pumpOutstandingMap.get(pName).totalBilled += Number(b.amount || 0);
      }
    });

    // Add vendor disbursements
    disbursements.filter(d => (d.vendorCategory || '').toLowerCase().includes('pump')).forEach(d => {
      const pName = d.vendorName || '';
      if (pumpOutstandingMap.has(pName)) {
        pumpOutstandingMap.get(pName).totalPaid += Number(d.amount || 0);
      }
    });

    const pumpWiseOutstanding = Array.from(pumpOutstandingMap.values()).map(item => ({
      ...item,
      balance: Math.max(0, item.totalBilled - item.totalPaid),
      status: (item.totalBilled - item.totalPaid) > 0 ? 'Pending Payment' : 'Settled'
    }));

    // 4. Month-wise diesel purchase
    const monthPurchaseMap = new Map();
    allSupplies.forEach(s => {
      const rawDate = s.date || new Date().toISOString().slice(0, 10);
      const monthKey = rawDate.slice(0, 7); // e.g. '2026-11'
      if (!monthPurchaseMap.has(monthKey)) {
        monthPurchaseMap.set(monthKey, {
          month: monthKey,
          totalLitres: 0,
          totalAmount: 0,
          totalUreaBuckets: 0,
          transactionCount: 0
        });
      }
      const m = monthPurchaseMap.get(monthKey);
      m.totalLitres += Number(s.ltr || 0);
      m.totalAmount += Number(s.amount || 0);
      m.totalUreaBuckets += Number(s.ureaBuckets || 0);
      m.transactionCount += 1;
    });

    const monthWiseDieselPurchase = Array.from(monthPurchaseMap.values()).map(m => ({
      ...m,
      avgPpu: m.totalLitres > 0 ? (m.totalAmount / m.totalLitres).toFixed(2) : '89.50'
    })).sort((a, b) => b.month.localeCompare(a.month));

    // 5. Price comparison between pumps
    const activePumpsList = pumps.filter(p => p.status !== 'Inactive' && p.isActive !== false);
    const minDiesel = activePumpsList.length > 0 ? Math.min(...activePumpsList.map(p => Number(p.ppuDiesel || 999))) : 89.50;
    const minUrea = activePumpsList.length > 0 ? Math.min(...activePumpsList.map(p => Number(p.ureaPrice || 9999))) : 700;

    const priceComparison = activePumpsList.map(p => ({
      pumpId: p.id,
      pumpName: p.name,
      location: p.address || p.city || 'Odisha',
      contactNumber: p.mobile || '-',
      ppuDiesel: Number(p.ppuDiesel || 89.50),
      ureaPrice: Number(p.ureaPrice || 700),
      ureaAvailable: p.ureaAvailable !== false,
      creditFacility: p.creditFacility || 'Yes (30 Days)',
      isLowestDiesel: Number(p.ppuDiesel) === minDiesel,
      isLowestUrea: Number(p.ureaPrice) === minUrea
    }));

    // 6. Manager-wise fuel requests
    const managerMap = new Map();
    fuelRequests.forEach(r => {
      const mgr = r.managerName || 'Manager 01';
      if (!managerMap.has(mgr)) {
        managerMap.set(mgr, {
          managerName: mgr,
          totalRequests: 0,
          awaitingConfirmation: 0,
          awaitingAdmin: 0,
          passed: 0,
          totalLitres: 0,
          totalBill: 0
        });
      }
      const entry = managerMap.get(mgr);
      entry.totalRequests += 1;
      if (r.status === 'Awaiting confirmation') entry.awaitingConfirmation += 1;
      else if (r.status === 'Awaiting Admin Approval') entry.awaitingAdmin += 1;
      else if (r.status === 'Passed') entry.passed += 1;

      entry.totalLitres += Number(r.actualLitres || r.requestedHsd || 0);
      entry.totalBill += Number(r.totalBill || 0);
    });

    const managerWiseRequests = Array.from(managerMap.values()).sort((a, b) => b.totalRequests - a.totalRequests);

    return {
      pumpWiseDailySupply,
      ttWiseHsdConsumption,
      pumpWiseOutstanding,
      monthWiseDieselPurchase,
      priceComparison,
      managerWiseRequests,
      summary: {
        totalLitresDispensed: allSupplies.reduce((sum, s) => sum + Number(s.ltr || 0), 0),
        totalFuelExpenditure: allSupplies.reduce((sum, s) => sum + Number(s.amount || 0), 0),
        pendingRequestsCount: fuelRequests.filter(r => r.status === 'Awaiting Admin Approval').length,
        activePumpsCount: activePumpsList.length
      }
    };
  },

  // ----------------------------------------------------
  // 5. EXISTING FUEL INDENTS (TT LOADING LINKAGE)
  // ----------------------------------------------------
  listIndents: async (pumpId, pumpName) => {
    const allLoadings = await dbHelper.list('ttLoadings');
    const cleanId = (pumpId || '').toLowerCase();
    const cleanName = (pumpName || '').toLowerCase();

    return allLoadings
      .filter(load => {
        const lPumpId = (load.fuelPumpId || '').toLowerCase();
        const lPumpName = (load.fuelPumpName || '').toLowerCase();
        return (
          (cleanId && lPumpId === cleanId) ||
          (cleanName && (lPumpName === cleanName || lPumpName.includes(cleanName) || cleanName.includes(lPumpName)))
        );
      })
      .sort((a, b) => new Date(b.loadingDate || b.createdAt) - new Date(a.loadingDate || a.createdAt));
  },

  updateIndentStatus: async (loadingId, status, rejectionReason = '', updatedBy = 'Petrol Pump Operator') => {
    const normalizedStatus = status === 'Approved & Filled' ? 'Accepted' : status;

    const updates = {
      fuelIndentStatus: normalizedStatus,
      rejectionReason: normalizedStatus === 'Rejected' ? (rejectionReason || 'Rejected by Petrol Pump') : '',
      statusUpdatedAt: new Date().toISOString(),
      statusUpdatedBy: updatedBy
    };

    return dbHelper.update('ttLoadings', loadingId, updates);
  },

  getPumpMetrics: async (pumpId, pumpName) => {
    const indents = await pumpService.listIndents(pumpId, pumpName);
    const fuelRequests = await pumpService.listFuelRequests({ pumpId });
    const today = new Date().toISOString().slice(0, 10);

    const pendingRequests = fuelRequests.filter(r => r.status === 'Awaiting confirmation');
    const awaitingAdminRequests = fuelRequests.filter(r => r.status === 'Awaiting Admin Approval');
    const passedRequests = fuelRequests.filter(r => r.status === 'Passed');

    const totalLitresDispensed = passedRequests.reduce((sum, r) => sum + Number(r.actualLitres || 0), 0);
    const totalAmount = passedRequests.reduce((sum, r) => sum + Number(r.totalBill || 0), 0);

    return {
      totalIndents: indents.length + fuelRequests.length,
      pendingCount: pendingRequests.length,
      awaitingAdminCount: awaitingAdminRequests.length,
      acceptedCount: passedRequests.length,
      rejectedCount: fuelRequests.filter(r => r.status === 'Rejected').length,
      todayCount: fuelRequests.filter(r => (r.date || '').slice(0, 10) === today).length,
      totalLitresDispensed,
      totalAmount,
      recentPendingRequests: pendingRequests
    };
  }
};
