import { dbHelper, generateId } from './dbHelper.js';
import { passingService } from './passingService.js';

const DEFAULT_BATTERIES = [];

export const batteryService = {
  initSeeds: async () => {
    try {
      const existing = await dbHelper.list('batteries');
      if (existing.length === 0) {
        for (const b of DEFAULT_BATTERIES) {
          await dbHelper.create('batteries', b, b.id);
        }
      }
    } catch (e) {
      console.warn('batteryService initSeeds note:', e);
    }
  },

  listBatteries: async (filters = {}) => {
    await batteryService.initSeeds();
    let list = await dbHelper.list('batteries');
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(b =>
        (b.srNo || '').toLowerCase().includes(q) ||
        (b.ttNumber || '').toLowerCase().includes(q) ||
        (b.brand || '').toLowerCase().includes(q) ||
        (b.modelName || '').toLowerCase().includes(q)
      );
    }
    if (filters.status && filters.status !== 'All') {
      list = list.filter(b => b.status === filters.status);
    }
    if (filters.ttNumber && filters.ttNumber !== 'ALL') {
      list = list.filter(b => b.ttNumber === filters.ttNumber);
    }
    return list.sort((a, b) => new Date(b.purchaseDate || b.createdAt) - new Date(a.purchaseDate || a.createdAt));
  },

  getBatteryBySrNo: async (srNo) => {
    await batteryService.initSeeds();
    const list = await dbHelper.list('batteries');
    return list.find(b => (b.srNo || '').trim().toLowerCase() === srNo.trim().toLowerCase());
  },

  createBattery: async (data) => {
    await batteryService.initSeeds();
    if (!data.srNo || !data.srNo.trim()) throw new Error('Battery Serial Number is mandatory');
    if (!data.brand) throw new Error('Battery Brand is required');
    if (!data.purchaseDate) throw new Error('Purchase Date is required');

    const months = Number(data.warrantyPeriod || 18);
    const pDate = new Date(data.purchaseDate);
    const expDate = new Date(pDate);
    expDate.setMonth(expDate.getMonth() + months);
    const warrantyExpire = expDate.toISOString().slice(0, 10);

    const newBattery = {
      id: `bat_${Date.now()}`,
      brand: data.brand,
      modelName: data.modelName || `${data.brand} Commercial 12V`,
      srNo: data.srNo.trim().toUpperCase(),
      purchaseDate: data.purchaseDate,
      purchaseAmt: Number(data.purchaseAmt || 0),
      supplierName: data.supplierName || 'Vendor Master Supplier',
      warrantyPeriod: months,
      warrantyExpire,
      ttNumber: (data.ttNumber || '').toUpperCase(),
      company: data.company || 'BPCL',
      status: 'Active',
      shiftHistory: [],
      claimHistory: [],
      scrapDetails: null,
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('batteries', newBattery, newBattery.id);

    await passingService
      .createPassingRequest({
        moduleType: 'Battery',
        actionType: 'Assign to Vehicle',
        itemId: newBattery.id,
        srNo: newBattery.srNo,
        brandModel: `${newBattery.brand} ${newBattery.modelName}`,
        ttNumber: newBattery.ttNumber,
        partyName: newBattery.supplierName,
        amount: newBattery.purchaseAmt,
        date: newBattery.purchaseDate,
        details: `Assigned to ${newBattery.ttNumber || 'Stock'}`
      })
      .catch(() => {});

    return newBattery;
  },

  shiftBattery: async (batteryId, { targetTT, reason, approvedBy = 'Fleet Supervisor' }) => {
    if (!targetTT) throw new Error('Target TT Number is mandatory for shift');
    if (!reason) throw new Error('Reason for battery shift is required');

    const battery = await dbHelper.get('batteries', batteryId);
    if (!battery) throw new Error('Battery record not found');

    const shiftEntry = {
      previousTT: battery.ttNumber,
      newTT: targetTT.toUpperCase(),
      shiftDate: new Date().toISOString().slice(0, 10),
      reason,
      approvedBy
    };

    const updatedHistory = [...(battery.shiftHistory || []), shiftEntry];
    await dbHelper.update('batteries', batteryId, {
      ttNumber: targetTT.toUpperCase(),
      shiftHistory: updatedHistory
    });

    await passingService
      .createPassingRequest({
        moduleType: 'Battery',
        actionType: 'Shift Vehicle',
        itemId: batteryId,
        srNo: battery.srNo,
        brandModel: `${battery.brand} ${battery.modelName}`,
        ttNumber: targetTT.toUpperCase(),
        amount: 0,
        date: shiftEntry.shiftDate,
        details: `Shifted from ${battery.ttNumber || '-'} to ${targetTT.toUpperCase()} (${reason})`
      })
      .catch(() => {});

    return { ...battery, ttNumber: targetTT.toUpperCase(), shiftHistory: updatedHistory };
  },

  claimWarranty: async (batteryId, { replacementSrNo, replacementBrand, replacementModel, claimNotes }) => {
    if (!replacementSrNo) throw new Error('Replacement battery serial number is required');

    const battery = await dbHelper.get('batteries', batteryId);
    if (!battery) throw new Error('Battery not found');

    const claimEntry = {
      claimDate: new Date().toISOString().slice(0, 10),
      originalSrNo: battery.srNo,
      replacementSrNo: replacementSrNo.toUpperCase(),
      replacementBrand: replacementBrand || battery.brand,
      replacementModel: replacementModel || battery.modelName,
      claimNotes: claimNotes || 'Replaced under supplier warranty'
    };

    // Mark current battery as Replaced under claim
    await dbHelper.update('batteries', batteryId, {
      status: 'Claim Replaced',
      claimHistory: [...(battery.claimHistory || []), claimEntry]
    });

    // Create the replacement battery entry linked to same vehicle
    const newBattery = await batteryService.createBattery({
      brand: replacementBrand || battery.brand,
      modelName: replacementModel || battery.modelName,
      srNo: replacementSrNo,
      purchaseDate: new Date().toISOString().slice(0, 10),
      purchaseAmt: 0, // Claim replacement zero cost
      supplierName: battery.supplierName,
      warrantyPeriod: battery.warrantyPeriod,
      ttNumber: battery.ttNumber,
      company: battery.company
    });

    return { oldBattery: battery, newBattery };
  },

  scrapBattery: async (batteryId, { scrapAmt, buyer, reason }) => {
    const battery = await dbHelper.get('batteries', batteryId);
    if (!battery) throw new Error('Battery not found');

    const scrapDetails = {
      scrapDate: new Date().toISOString().slice(0, 10),
      scrapAmt: Number(scrapAmt || 0),
      buyer: buyer || 'Scrap Merchant',
      reason: reason || 'End of battery operational life'
    };

    await dbHelper.update('batteries', batteryId, {
      status: 'Scrapped',
      scrapDetails
    });

    await passingService
      .createPassingRequest({
        moduleType: 'Battery',
        actionType: 'Scrap / Sold',
        itemId: batteryId,
        srNo: battery.srNo,
        brandModel: `${battery.brand} ${battery.modelName}`,
        ttNumber: battery.ttNumber,
        partyName: scrapDetails.buyer,
        amount: scrapDetails.scrapAmt,
        date: scrapDetails.scrapDate,
        details: scrapDetails.reason
      })
      .catch(() => {});

    return { ...battery, status: 'Scrapped', scrapDetails };
  }
};

