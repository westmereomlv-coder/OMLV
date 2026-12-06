import { dbHelper, generateId } from './dbHelper.js';
import { garageService } from './garageService.js';
import { spareService } from './spareService.js';
import { ttService } from './ttService.js';

export const DEFAULT_WORK_ORDERS = [];

export const workAllocationService = {
  // Initialize default seeded orders idempotently
  initSeeds: async () => {
    try {
      const existing = await dbHelper.list('workAllocations');
      if (existing.length === 0) {
        for (const order of DEFAULT_WORK_ORDERS) {
          await dbHelper.create('workAllocations', order, order.id);
        }
      } else {
        // Migration / sync: make sure existing seeded items have spareItems & user IDs
        for (const def of DEFAULT_WORK_ORDERS) {
          const matched = existing.find(e => e.id === def.id);
          if (matched && (!matched.spareItems || !matched.currentGarageUserId)) {
            await dbHelper.update('workAllocations', matched.id, {
              currentGarageUserId: def.currentGarageUserId,
              spareVendorUserId: def.spareVendorUserId,
              spareItems: def.spareItems,
              sparePartRequired: def.sparePartRequired
            });
          }
        }
      }
    } catch (e) {
      console.warn('[workAllocationService] initSeeds note:', e);
    }
  },

  listWorkOrders: async (filters = {}) => {
    await workAllocationService.initSeeds();
    let list = await dbHelper.list('workAllocations');

    if (filters.ttNumber) {
      const q = filters.ttNumber.toLowerCase();
      list = list.filter(w => (w.ttNumber || '').toLowerCase().includes(q));
    }
    if (filters.garageId) {
      list = list.filter(w => w.currentGarageId === filters.garageId);
    }
    if (filters.spareVendorId) {
      list = list.filter(w => w.spareVendorId === filters.spareVendorId);
    }
    if (filters.status && filters.status !== 'All') {
      list = list.filter(w => w.overallStatus === filters.status);
    }

    return list.sort((a, b) => new Date(b.createdAt || b.entryDate) - new Date(a.createdAt || a.entryDate));
  },

  getWorkOrder: async (id) => {
    await workAllocationService.initSeeds();
    return dbHelper.get('workAllocations', id);
  },

  // 1. Create a New Work Allocation Order (Dispatches TT to Garage & Spare Store)
  createWorkOrder: async (data) => {
    if (!data.ttNumber || !data.ttNumber.trim()) throw new Error('Vehicle (TT No.) is required');
    if (!data.problemDescription || !data.problemDescription.trim()) throw new Error('Problem / Work Description is required');
    if (!data.currentGarageId) throw new Error('Please select an authorized Garage Workshop');

    const cleanTT = data.ttNumber.trim().toUpperCase();
    const allTTs = await ttService.listTTs({}, true);
    const matchedTT = allTTs.find(t => (t.ttNumber || t.id).toUpperCase() === cleanTT);

    const allGarages = await garageService.listGarages(true);
    const matchedGarage = allGarages.find(g => g.id === data.currentGarageId || g.userId === data.currentGarageId);

    let matchedSpare = null;
    if (data.spareVendorId) {
      const allSpares = await spareService.listSpareVendors(true);
      matchedSpare = allSpares.find(s => s.id === data.spareVendorId || s.userId === data.spareVendorId);
    }

    // Process dynamic multi-job garage list
    const rawJobs = Array.isArray(data.garageJobs) ? data.garageJobs : [];
    const cleanJobs = rawJobs
      .filter(j => j && (j.jobTitle || j.title || j.description) && (j.jobTitle || j.title || j.description).trim())
      .map((j, idx) => ({
        id: idx + 1,
        jobTitle: (j.jobTitle || j.title || j.description).trim(),
        price: j.price !== '' && j.price !== undefined ? Number(j.price) : 0,
        remarks: j.remarks || ''
      }));

    if (cleanJobs.length === 0 && data.problemDescription) {
      cleanJobs.push({
        id: 1,
        jobTitle: data.problemDescription.trim(),
        price: Number(data.garageCost || 0),
        remarks: ''
      });
    }

    const calculatedGarageCost = cleanJobs.reduce((sum, j) => sum + Number(j.price || 0), 0);
    const finalGarageCost = Number(data.garageCost || 0) || calculatedGarageCost;

    // Process dynamic multi-item spares
    const rawItems = Array.isArray(data.spareItems) ? data.spareItems : [];
    const cleanItems = rawItems
      .filter(it => it && it.partName && it.partName.trim())
      .map((it, idx) => ({
        id: idx + 1,
        partName: it.partName.trim(),
        qty: Number(it.qty || 1),
        unit: it.unit || 'Nos'
      }));

    if (cleanItems.length === 0 && data.sparePartRequired) {
      cleanItems.push({
        id: 1,
        partName: data.sparePartRequired.trim(),
        qty: Number(data.spareQty || 1),
        unit: data.spareUnit || 'Nos'
      });
    }

    const spareSummary = cleanItems.map(it => `${it.partName} (${it.qty} ${it.unit || 'Nos'})`).join(', ');
    const totalSpareQty = cleanItems.reduce((sum, it) => sum + Number(it.qty || 0), 0);
    const hasSpare = Boolean(data.hasSpareAllocated || data.spareVendorId || cleanItems.length > 0);

    const orderId = `WF-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const garageGstn = matchedGarage?.gstn || '';
    const garageHasGst = Boolean(garageGstn && garageGstn.trim());

    const spareGstn = matchedSpare?.gstn || '';
    const spareHasGst = Boolean(spareGstn && spareGstn.trim());

    const newOrder = {
      id: orderId,
      orderNo: orderId,
      ttNumber: cleanTT,
      company: data.company || matchedTT?.companyName || 'BPCL',
      capacityKL: Number(data.capacityKL || matchedTT?.capacityKL || 20),
      driverName: data.driverName || matchedTT?.driverName || 'Assigned Driver',
      driverMobile: data.driverMobile || matchedTT?.driverMobile || '',
      supervisorName: data.supervisorName || 'Pradeep Nayak (Fleet Supervisor)',
      entryDate: data.entryDate || new Date().toISOString().slice(0, 10),
      priority: data.priority || 'Normal',
      problemDescription: data.problemDescription.trim(),
      overallStatus: 'In Progress',
      // Garage allocation
      currentGarageId: matchedGarage?.id || data.currentGarageId,
      currentGarageUserId: matchedGarage?.userId || (data.currentGarageId || '').replace(/^usr_/, ''),
      currentGarageName: matchedGarage?.name || data.currentGarageName || 'Assigned Garage',
      garageGstn: garageGstn,
      garageHasGst: garageHasGst,
      garageGstApplied: garageHasGst,
      garageStatus: 'Work In Progress',
      garageJobs: cleanJobs,
      garageCost: finalGarageCost,
      garageBillNo: '',
      garageRemarks: data.garageRemarks || 'Dispatched by Fleet Supervisor for repair',
      garageAssignedAt: new Date().toISOString(),
      garageCompletedAt: null,
      shiftHistory: [],
      canShiftTT: false,
      // Spare allocation
      hasSpareAllocated: hasSpare,
      spareVendorId: matchedSpare?.id || data.spareVendorId || '',
      spareVendorUserId: matchedSpare?.userId || (data.spareVendorId || '').replace(/^usr_/, ''),
      spareVendorName: matchedSpare?.name || data.spareVendorName || '',
      spareGstn: spareGstn,
      spareHasGst: spareHasGst,
      spareGstApplied: spareHasGst,
      spareItems: cleanItems,
      sparePartRequired: spareSummary || data.sparePartRequired || '',
      spareQty: totalSpareQty || Number(data.spareQty || 1),
      spareUnit: cleanItems[0]?.unit || data.spareUnit || 'Nos',
      spareStatus: hasSpare ? 'Requisition Sent (Pending Store Pickup)' : 'Not Required',
      spareCost: Number(data.spareCost || 0),
      spareBillNo: '',
      spareRemarks: data.spareRemarks || '',
      spareAllocatedAt: hasSpare ? new Date().toISOString() : null,
      spareIssuedAt: null,
      totalEstimatedCost: finalGarageCost + Number(data.spareCost || 0),
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('workAllocations', newOrder, orderId);

    // Also link initial job into garageRepairJobs so Garage operator sees it in their portal
    try {
      await garageService.createRepairJob({
        id: `job_${orderId}`,
        jobCardNo: orderId,
        billNo: '',
        garageId: newOrder.currentGarageId,
        garageName: newOrder.currentGarageName,
        ttNumber: newOrder.ttNumber,
        date: newOrder.entryDate,
        description: newOrder.problemDescription,
        manager: newOrder.supervisorName,
        amount: newOrder.garageCost || 0,
        totalAmount: newOrder.garageCost || 0,
        jobs: cleanJobs.map(j => ({ id: j.id, jobTitle: j.jobTitle, amount: j.price || '' })),
        status: 'In Progress',
        paymentStatus: 'Pending Passing',
        remarks: `Allocated by Fleet Supervisor (Folder #${orderId})`,
        workOrderId: orderId
      });
    } catch (err) {
      console.warn('[workAllocationService] Garage job link note:', err);
    }

    return newOrder;
  },

  // Allocate or Add Spare Parts Requisition to an existing work order anytime
  addSpareRequisition: async (orderId, spareVendorId, spareItems = [], spareRemarks = '') => {
    const order = await workAllocationService.getWorkOrder(orderId);
    if (!order) throw new Error(`Work order ${orderId} not found`);

    const allSpares = await spareService.listSpareVendors(true);
    const matchedSpare = allSpares.find(s => s.id === spareVendorId || s.userId === spareVendorId);

    const cleanItems = (Array.isArray(spareItems) ? spareItems : [])
      .filter(it => it && it.partName && it.partName.trim())
      .map((it, idx) => ({
        id: (order.spareItems?.length || 0) + idx + 1,
        partName: it.partName.trim(),
        qty: Number(it.qty || 1),
        unit: it.unit || 'Nos'
      }));

    const existingItems = Array.isArray(order.spareItems) ? order.spareItems : [];
    const mergedItems = [...existingItems, ...cleanItems];
    const spareSummary = mergedItems.map(it => `${it.partName} (${it.qty} ${it.unit || 'Nos'})`).join(', ');
    const totalQty = mergedItems.reduce((sum, it) => sum + Number(it.qty || 0), 0);

    const spareGstn = matchedSpare?.gstn || '';
    const spareHasGst = Boolean(spareGstn && spareGstn.trim());

    const updates = {
      hasSpareAllocated: true,
      spareVendorId: matchedSpare?.id || spareVendorId,
      spareVendorUserId: matchedSpare?.userId || (spareVendorId || '').replace(/^usr_/, ''),
      spareVendorName: matchedSpare?.name || order.spareVendorName || 'Partner Spare Store',
      spareGstn: spareGstn,
      spareHasGst: spareHasGst,
      spareGstApplied: spareHasGst,
      spareItems: mergedItems,
      sparePartRequired: spareSummary,
      spareQty: totalQty,
      spareUnit: mergedItems[0]?.unit || 'Nos',
      spareStatus: 'Requisition Sent (Pending Store Pickup)',
      spareRemarks: spareRemarks || order.spareRemarks || 'Spare requisition dispatched by Fleet Supervisor',
      spareAllocatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return dbHelper.update('workAllocations', orderId, updates);
  },

  // 2. Garage Status Update (Called by Garage Operator from their dashboard)
  updateGarageStatus: async (orderId, status, cost, billNo, remarks, updatedJobs = null) => {
    const order = await workAllocationService.getWorkOrder(orderId);
    if (!order) throw new Error(`Work order ${orderId} not found`);

    const isDone = status === 'Work Done (OK)';
    const updatedGarageCost = cost !== undefined ? Number(cost) : order.garageCost;

    const updates = {
      garageStatus: status,
      garageCost: updatedGarageCost,
      garageBillNo: billNo || order.garageBillNo,
      garageRemarks: remarks || order.garageRemarks,
      garageCompletedAt: isDone ? new Date().toISOString() : order.garageCompletedAt,
      canShiftTT: isDone, // Shift TT button unlocks when Garage finishes!
      overallStatus: isDone ? 'Ready for Shift' : order.overallStatus,
      totalEstimatedCost: updatedGarageCost + Number(order.spareCost || 0),
      updatedAt: new Date().toISOString()
    };

    if (updatedJobs && Array.isArray(updatedJobs)) {
      updates.garageJobs = updatedJobs;
    }

    // Also sync the corresponding repair job in garageService
    try {
      const allJobs = await garageService.listRepairJobs();
      const linked = allJobs.find(j => j.workOrderId === orderId || j.jobCardNo === orderId);
      if (linked) {
        await garageService.updateRepairJob(linked.id, {
          billNo: billNo || linked.billNo,
          amount: updatedGarageCost,
          totalAmount: updatedGarageCost,
          status: isDone ? 'Vendor Accepted - Pending Client Passing' : linked.status,
          paymentStatus: isDone ? 'Pending Client Passing' : linked.paymentStatus,
          vendorAccepted: isDone,
          remarks: remarks || linked.remarks,
          jobs: updatedJobs || linked.jobs
        });
      }
    } catch (e) {
      console.warn('[workAllocationService] sync repair job note:', e);
    }

    return dbHelper.update('workAllocations', orderId, updates);
  },

  // 3. Spare Store Status Update (Called by Spare Parts Shopkeeper from their dashboard)
  updateSpareStatus: async (orderId, status, cost, billNo, remarks, updatedItems = null) => {
    const order = await workAllocationService.getWorkOrder(orderId);
    if (!order) throw new Error(`Work order ${orderId} not found`);

    const isCollected = status === 'Parts Collected & Billed';
    const updatedSpareCost = cost !== undefined ? Number(cost) : order.spareCost;

    const updates = {
      spareStatus: status,
      spareCost: updatedSpareCost,
      spareBillNo: billNo || order.spareBillNo,
      spareRemarks: remarks || order.spareRemarks,
      spareIssuedAt: isCollected ? new Date().toISOString() : order.spareIssuedAt,
      totalEstimatedCost: Number(order.garageCost || 0) + updatedSpareCost,
      updatedAt: new Date().toISOString()
    };

    if (updatedItems && Array.isArray(updatedItems)) {
      updates.spareItems = updatedItems;
    }

    return dbHelper.update('workAllocations', orderId, updates);
  },

  // 4. SHIFT TT: Shift vehicle to a 2nd Garage after current garage has completed work
  shiftTT: async (orderId, destinationGarageId, destinationGarageName, shiftReason, instructions, supervisorName = 'Pradeep Nayak (Fleet Supervisor)') => {
    const order = await workAllocationService.getWorkOrder(orderId);
    if (!order) throw new Error(`Work order ${orderId} not found`);

    if (!order.canShiftTT && order.garageStatus !== 'Work Done (OK)') {
      throw new Error(`Cannot shift TT yet! Current garage (${order.currentGarageName}) has not finished work.`);
    }

    const shiftLog = {
      fromGarageId: order.currentGarageId,
      fromGarageName: order.currentGarageName,
      toGarageId: destinationGarageId,
      toGarageName: destinationGarageName,
      shiftedAt: new Date().toISOString(),
      shiftedBy: supervisorName,
      reason: shiftReason || 'Shifted for additional specialized overhaul',
      workDoneAtFirstGarage: order.problemDescription,
      firstGarageCost: order.garageCost,
      firstGarageBillNo: order.garageBillNo
    };

    const newHistory = [...(order.shiftHistory || []), shiftLog];

    const allGarages = await garageService.listGarages(true);
    const destGarage = allGarages.find(g => g.id === destinationGarageId || g.userId === destinationGarageId);
    const destGstn = destGarage?.gstn || '';
    const destHasGst = Boolean(destGstn && destGstn.trim());

    const updates = {
      currentGarageId: destinationGarageId,
      currentGarageUserId: (destinationGarageId || '').replace(/^usr_/, ''),
      currentGarageName: destinationGarageName,
      garageGstn: destGstn,
      garageHasGst: destHasGst,
      garageGstApplied: destHasGst,
      garageStatus: 'Work In Progress', // New garage starts fresh work
      garageCost: 0, // Fresh cost for second garage
      garageBillNo: '',
      garageRemarks: instructions || `Shifted from ${order.currentGarageName}: ${shiftReason}`,
      garageAssignedAt: new Date().toISOString(),
      garageCompletedAt: null,
      canShiftTT: false, // Reset until 2nd garage completes
      overallStatus: 'Shifted TT',
      shiftHistory: newHistory,
      updatedAt: new Date().toISOString()
    };

    // Also link new repair job for 2nd garage
    try {
      await garageService.createRepairJob({
        id: `job_shift_${orderId}_${Date.now()}`,
        jobCardNo: `${orderId}-SHIFT`,
        billNo: '',
        garageId: destinationGarageId,
        garageName: destinationGarageName,
        ttNumber: order.ttNumber,
        date: new Date().toISOString().slice(0, 10),
        description: `(Shifted TT from ${order.currentGarageName}) ${instructions || shiftReason}`,
        manager: supervisorName,
        amount: 0,
        totalAmount: 0,
        status: 'In Progress',
        paymentStatus: 'Pending Passing',
        remarks: `Shifted TT dispatch (Folder #${orderId})`,
        workOrderId: orderId
      });
    } catch (err) {
      console.warn('[workAllocationService] Shift job creation note:', err);
    }

    return dbHelper.update('workAllocations', orderId, updates);
  },

  // 5. Complete and Release Vehicle
  completeWorkOrder: async (orderId) => {
    return dbHelper.update('workAllocations', orderId, {
      overallStatus: 'Completed & Released',
      completedAt: new Date().toISOString(),
      canShiftTT: false
    });
  },

  // Query jobs assigned to a specific garage (for Garage portal view)
  // Handles string ID, userId, name, or object with full fallback matching
  getWorkAllocationsForGarage: async (garageIdentifier) => {
    const list = await workAllocationService.listWorkOrders();
    if (!garageIdentifier) return [];

    const idStr = typeof garageIdentifier === 'object' ? (garageIdentifier.id || garageIdentifier.userId || '') : garageIdentifier;
    const userIdStr = typeof garageIdentifier === 'object' ? (garageIdentifier.userId || '') : '';
    const nameStr = typeof garageIdentifier === 'object' ? (garageIdentifier.name || '') : '';

    const cleanId = (idStr || '').toLowerCase();
    const cleanUserId = (userIdStr || '').toLowerCase();
    const cleanName = (nameStr || '').toLowerCase();
    const bareId = cleanId.replace(/^usr_/, '');

    return list.filter(w => {
      const wId = (w.currentGarageId || '').toLowerCase();
      const wUserId = (w.currentGarageUserId || '').toLowerCase();
      const wName = (w.currentGarageName || '').toLowerCase();
      const wBareId = wId.replace(/^usr_/, '');

      return (
        (cleanId && (wId === cleanId || wBareId === cleanId || wId === bareId || wBareId === bareId)) ||
        (cleanUserId && (wId === cleanUserId || wUserId === cleanUserId || wBareId === cleanUserId)) ||
        (cleanName && (wName.includes(cleanName) || cleanName.includes(wName))) ||
        (bareId && wName.includes(bareId))
      );
    });
  },

  // Query parts assigned to a specific spare store (for Spare portal view)
  // Handles string ID, userId, name, or object with full fallback matching
  getWorkAllocationsForSpare: async (vendorIdentifier) => {
    const list = await workAllocationService.listWorkOrders();
    if (!vendorIdentifier) return [];

    const idStr = typeof vendorIdentifier === 'object' ? (vendorIdentifier.id || vendorIdentifier.userId || '') : vendorIdentifier;
    const userIdStr = typeof vendorIdentifier === 'object' ? (vendorIdentifier.userId || '') : '';
    const nameStr = typeof vendorIdentifier === 'object' ? (vendorIdentifier.name || '') : '';

    const cleanId = (idStr || '').toLowerCase();
    const cleanUserId = (userIdStr || '').toLowerCase();
    const cleanName = (nameStr || '').toLowerCase();
    const bareId = cleanId.replace(/^usr_/, '');

    return list.filter(w => {
      if (!w.hasSpareAllocated) return false;
      const wId = (w.spareVendorId || '').toLowerCase();
      const wUserId = (w.spareVendorUserId || '').toLowerCase();
      const wName = (w.spareVendorName || '').toLowerCase();
      const wBareId = wId.replace(/^usr_/, '');

      return (
        (cleanId && (wId === cleanId || wBareId === cleanId || wId === bareId || wBareId === bareId)) ||
        (cleanUserId && (wId === cleanUserId || wUserId === cleanUserId || wBareId === cleanUserId)) ||
        (cleanName && (wName.includes(cleanName) || cleanName.includes(wName))) ||
        (bareId && wName.includes(bareId))
      );
    });
  },

  // High level metrics for the Fleet Supervisor dashboard
  getSupervisorMetrics: async () => {
    const list = await workAllocationService.listWorkOrders();
    const activeOrders = list.filter(w => w.overallStatus !== 'Completed & Released');
    const readyForShift = list.filter(w => w.canShiftTT || w.overallStatus === 'Ready for Shift');
    const inProgress = list.filter(w => w.overallStatus === 'In Progress' || w.overallStatus === 'Shifted TT');
    const completed = list.filter(w => w.overallStatus === 'Completed & Released');

    const totalGarageExpenditure = list.reduce((sum, w) => {
      const currentG = Number(w.garageCost || 0);
      const pastG = (w.shiftHistory || []).reduce((pSum, s) => pSum + Number(s.firstGarageCost || 0), 0);
      return sum + currentG + pastG;
    }, 0);

    const totalSpareExpenditure = list.reduce((sum, w) => sum + Number(w.spareCost || 0), 0);
    const totalExpenditure = totalGarageExpenditure + totalSpareExpenditure;

    return {
      totalOrders: list.length,
      activeOrdersCount: activeOrders.length,
      readyForShiftCount: readyForShift.length,
      inProgressCount: inProgress.length,
      completedCount: completed.length,
      totalGarageExpenditure,
      totalSpareExpenditure,
      totalExpenditure,
      recentActive: activeOrders
    };
  }
};


