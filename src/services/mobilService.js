import { dbHelper } from './dbHelper.js';

const DEFAULT_MOBIL_DRUMS = [];

const DEFAULT_STOCK_IN = [];

const DEFAULT_STOCK_OUT = [];

export const EMPTY_DRUM_FALLBACK = {
  id: '',
  drumName: 'No Drum Available',
  oilGrade: '15W-40 CI-4 Heavy Duty',
  brand: 'Engine Oil',
  capacityLtr: 0,
  currentStockLtr: 0,
  currentPpu: 0,
  status: 'Empty',
  lowStockThreshold: 0,
  location: 'Depot'
};

export const mobilService = {
  initSeeds: async () => {
    try {
      const drums = await dbHelper.list('mobilDrums');
      if (drums.length === 0) {
        for (const d of DEFAULT_MOBIL_DRUMS) {
          await dbHelper.create('mobilDrums', d, d.id);
        }
      } else if (drums.length === 1 && drums[0].id === 'drum_001') {
        // Expand to multiple drums if previously only seeded with a single drum
        for (const d of DEFAULT_MOBIL_DRUMS.slice(1)) {
          await dbHelper.create('mobilDrums', d, d.id).catch(() => {});
        }
      }

      const inRecords = await dbHelper.list('mobilStockIn');
      if (inRecords.length === 0) {
        for (const item of DEFAULT_STOCK_IN) {
          await dbHelper.create('mobilStockIn', item, item.id);
        }
      }

      const outRecords = await dbHelper.list('mobilStockOut');
      if (outRecords.length === 0) {
        for (const item of DEFAULT_STOCK_OUT) {
          await dbHelper.create('mobilStockOut', item, item.id);
        }
      }
    } catch (e) {
      console.warn('mobilService initSeeds note:', e);
    }
  },

  listDrums: async () => {
    await mobilService.initSeeds();
    let drums = await dbHelper.list('mobilDrums');
    if (!drums || drums.length === 0) {
      drums = [];
    }
    return drums.sort((a, b) => (a.drumName || '').localeCompare(b.drumName || ''));
  },

  getDrum: async (drumId) => {
    await mobilService.initSeeds();
    if (!drumId || drumId === 'ALL') {
      const list = await mobilService.listDrums();
      return list[0] || EMPTY_DRUM_FALLBACK;
    }
    const d = await dbHelper.get('mobilDrums', drumId);
    return d || EMPTY_DRUM_FALLBACK;
  },

  createDrum: async (drumData) => {
    await mobilService.initSeeds();
    const capacityLtr = Number(drumData.capacityLtr) || 210;
    const initialStock = Number(drumData.currentStockLtr !== undefined ? drumData.currentStockLtr : capacityLtr);
    const ppu = Number(drumData.currentPpu) || 285;
    const id = drumData.id || `drum_${Date.now().toString().slice(-6)}`;

    const newDrum = {
      id,
      drumName: drumData.drumName?.trim() || `210L Engine Oil Drum #${Date.now().toString().slice(-4)}`,
      oilGrade: drumData.oilGrade || '15W-40 CI-4 Heavy Duty',
      brand: drumData.brand || 'Servo Pride / Castrol',
      capacityLtr,
      currentStockLtr: initialStock,
      currentPpu: ppu,
      status: initialStock <= 0 ? 'Empty' : initialStock <= 20 ? 'Low Stock' : initialStock >= capacityLtr ? 'Full (Sealed)' : 'Active',
      lowStockThreshold: Number(drumData.lowStockThreshold) || 20,
      location: drumData.location || 'Depot Bay',
      lastRefillDate: drumData.lastRefillDate || new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('mobilDrums', newDrum, id);

    // If initial stock is greater than 0, also create a stock-in record for purchase tracking
    if (initialStock > 0 && drumData.createStockInRecord !== false) {
      const invoiceNo = drumData.invoiceNo || `INIT-${id.toUpperCase()}`;
      await dbHelper.create('mobilStockIn', {
        id: `stk_in_${Date.now()}`,
        date: newDrum.lastRefillDate,
        invoiceNo,
        supplierName: drumData.supplierName || 'Depot Initial Stock Registration',
        litresPurchased: initialStock,
        totalPricePaid: Math.round(initialStock * ppu),
        calculatedPpu: ppu,
        drumId: id,
        drumName: newDrum.drumName,
        notes: `Initial stock for ${newDrum.drumName}`,
        createdAt: new Date().toISOString()
      });
    }

    return newDrum;
  },

  updateDrum: async (drumId, updates) => {
    if (!drumId) throw new Error('Drum ID is required');
    const existing = await mobilService.getDrum(drumId);
    if (!existing) throw new Error('Drum not found');

    const cleanUpdates = { ...updates };
    if (cleanUpdates.currentStockLtr !== undefined) {
      cleanUpdates.currentStockLtr = Math.max(0, Number(cleanUpdates.currentStockLtr));
      const cap = cleanUpdates.capacityLtr || existing.capacityLtr || 210;
      const th = cleanUpdates.lowStockThreshold || existing.lowStockThreshold || 20;
      if (cleanUpdates.currentStockLtr === 0) {
        cleanUpdates.status = 'Empty';
      } else if (cleanUpdates.currentStockLtr <= th) {
        cleanUpdates.status = 'Low Stock';
      } else if (cleanUpdates.currentStockLtr >= cap) {
        cleanUpdates.status = 'Full (Sealed)';
      } else {
        cleanUpdates.status = 'Active';
      }
    }

    return dbHelper.update('mobilDrums', drumId, cleanUpdates);
  },

  deleteDrum: async (drumId) => {
    if (!drumId) throw new Error('Drum ID is required');
    return dbHelper.delete('mobilDrums', drumId);
  },

  listStockIn: async (drumId = null) => {
    await mobilService.initSeeds();
    let list = await dbHelper.list('mobilStockIn');
    if (drumId && drumId !== 'ALL') {
      list = list.filter(item => item.drumId === drumId);
    }
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  },

  listStockOut: async (filters = {}) => {
    await mobilService.initSeeds();
    let list = await dbHelper.list('mobilStockOut');
    if (filters.drumId && filters.drumId !== 'ALL') {
      list = list.filter(item => item.drumId === filters.drumId);
    }
    if (filters.ttNumber && filters.ttNumber !== 'ALL') {
      const q = filters.ttNumber.toLowerCase();
      list = list.filter(item => (item.ttNumber || '').toLowerCase().includes(q));
    }
    if (filters.month) {
      list = list.filter(item => (item.date || '').startsWith(filters.month));
    }
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  },

  getKpiMetrics: async (selectedDrumId = 'ALL') => {
    await mobilService.initSeeds();
    const drums = await mobilService.listDrums();
    const stockOut = await dbHelper.list('mobilStockOut');

    if (drums.length === 0) {
      const totalLitresConsumed = stockOut.reduce((sum, item) => sum + (Number(item.litresDispensed) || 0), 0);
      const totalSpentConsumed = stockOut.reduce((sum, item) => sum + (Number(item.totalPrice) || 0), 0);
      return {
        isAllDrums: true,
        selectedDrumId: 'ALL',
        drum: EMPTY_DRUM_FALLBACK,
        drums: [],
        remainingValue: 0,
        remainingLtr: 0,
        capacityLtr: 0,
        totalSpentConsumed,
        totalLitresConsumed,
        fillPercentage: 0,
        isLowStock: false,
        currentDrumPpu: 0,
        lowStockDrums: [],
        lowStockThreshold: 0
      };
    }

    if (selectedDrumId && selectedDrumId !== 'ALL') {
      const drum = drums.find(d => d.id === selectedDrumId) || drums[0] || EMPTY_DRUM_FALLBACK;
      const drumOut = stockOut.filter(item => item.drumId === drum.id);

      const remainingLtr = Number(drum.currentStockLtr || 0);
      const capacityLtr = Number(drum.capacityLtr || 210);
      const currentPpu = Number(drum.currentPpu || 0);
      const remainingValue = Math.round(remainingLtr * currentPpu);

      const totalLitresConsumed = drumOut.reduce((sum, item) => sum + (Number(item.litresDispensed) || 0), 0);
      const totalSpentConsumed = drumOut.reduce((sum, item) => sum + (Number(item.totalPrice) || 0), 0);

      const fillPercentage = Math.min(100, Math.max(0, Math.round((remainingLtr / (capacityLtr || 1)) * 100)));
      const isLowStock = remainingLtr <= (drum.lowStockThreshold || 20);

      return {
        isAllDrums: false,
        selectedDrumId: drum.id,
        drum,
        drums,
        remainingValue,
        remainingLtr,
        capacityLtr,
        totalSpentConsumed,
        totalLitresConsumed,
        fillPercentage,
        isLowStock,
        currentDrumPpu: currentPpu,
        lowStockDrums: isLowStock ? [drum] : [],
        lowStockThreshold: drum.lowStockThreshold || 20
      };
    }

    // Consolidated metrics across ALL drums
    const totalRemainingLtr = drums.reduce((sum, d) => sum + (Number(d.currentStockLtr) || 0), 0);
    const totalCapacityLtr = drums.reduce((sum, d) => sum + (Number(d.capacityLtr) || 210), 0);
    const totalRemainingValue = drums.reduce((sum, d) => sum + Math.round((Number(d.currentStockLtr) || 0) * (Number(d.currentPpu) || 0)), 0);

    const totalLitresConsumed = stockOut.reduce((sum, item) => sum + (Number(item.litresDispensed) || 0), 0);
    const totalSpentConsumed = stockOut.reduce((sum, item) => sum + (Number(item.totalPrice) || 0), 0);

    const fillPercentage = Math.min(100, Math.max(0, Math.round((totalRemainingLtr / (totalCapacityLtr || 1)) * 100)));
    const lowStockDrums = drums.filter(d => (Number(d.currentStockLtr) || 0) <= (d.lowStockThreshold || 20));
    const isLowStock = lowStockDrums.length > 0;

    const weightedAvgPpu = totalRemainingLtr > 0
      ? Number((totalRemainingValue / totalRemainingLtr).toFixed(2))
      : (drums[0]?.currentPpu || 0);

    return {
      isAllDrums: true,
      selectedDrumId: 'ALL',
      drum: drums[0] || EMPTY_DRUM_FALLBACK,
      drums,
      remainingValue: totalRemainingValue,
      remainingLtr: totalRemainingLtr,
      capacityLtr: totalCapacityLtr,
      totalSpentConsumed,
      totalLitresConsumed,
      fillPercentage,
      isLowStock,
      currentDrumPpu: weightedAvgPpu,
      lowStockDrums,
      lowStockThreshold: 20
    };
  },

  recordStockIn: async (data) => {
    await mobilService.initSeeds();
    const litres = Number(data.litresPurchased || 0);
    const pricePaid = Number(data.totalPricePaid || 0);
    if (litres <= 0) throw new Error('Litres purchased must be greater than 0');
    if (pricePaid <= 0) throw new Error('Total price paid must be greater than 0');

    const calculatedPpu = Number((pricePaid / litres).toFixed(2));

    let targetDrumId = data.drumId;
    let targetDrumName = data.drumName || '';

    // If creating a brand new drum during stock-in
    if (data.isNewDrum || targetDrumId === 'NEW_DRUM') {
      const createdDrum = await mobilService.createDrum({
        drumName: data.newDrumName || `210L Engine Oil Drum #${Date.now().toString().slice(-4)}`,
        oilGrade: data.newOilGrade || '15W-40 CI-4 Heavy Duty',
        brand: data.newBrand || data.supplierName || 'Servo / Castrol',
        capacityLtr: Number(data.newCapacityLtr) || (litres >= 200 ? litres : 210),
        currentStockLtr: litres,
        currentPpu: calculatedPpu,
        supplierName: data.supplierName,
        invoiceNo: data.invoiceNo,
        createStockInRecord: false // We will create the record below
      });
      targetDrumId = createdDrum.id;
      targetDrumName = createdDrum.drumName;
    } else {
      if (!targetDrumId) {
        const drums = await mobilService.listDrums();
        targetDrumId = drums[0]?.id || 'drum_001';
      }
      const drum = await mobilService.getDrum(targetDrumId);
      targetDrumName = drum?.drumName || 'Main Depot Drum #1';

      // Update existing drum stock and recalculate PPU
      const existingStock = Number(drum.currentStockLtr || 0);
      const newStock = existingStock + litres;
      await dbHelper.update('mobilDrums', targetDrumId, {
        currentStockLtr: newStock,
        currentPpu: calculatedPpu,
        lastRefillDate: data.date || new Date().toISOString().slice(0, 10),
        status: newStock >= (drum.capacityLtr || 210) ? 'Full (Sealed)' : 'Active'
      });
    }

    const newRecord = {
      id: `stk_in_${Date.now()}`,
      date: data.date || new Date().toISOString().slice(0, 10),
      invoiceNo: data.invoiceNo || `OIL-REF-${Date.now().toString().slice(-5)}`,
      supplierName: data.supplierName || 'IOCL Lubricants Depot',
      litresPurchased: litres,
      totalPricePaid: pricePaid,
      calculatedPpu,
      drumId: targetDrumId,
      drumName: targetDrumName,
      notes: data.notes || '',
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('mobilStockIn', newRecord, newRecord.id);

    // Direct Ledger Posting (No passing required for Mobil Oil)
    try {
      const creditBillId = `CRD-${newRecord.id}`;
      await dbHelper.create(
        'creditBills',
        {
          id: creditBillId,
          billNo: newRecord.invoiceNo || newRecord.id,
          date: newRecord.date,
          description: `Mobil Oil Stock-In: ${newRecord.litresPurchased}L (${newRecord.drumName})`,
          ttNo: '',
          manager: 'Depot Manager',
          amount: newRecord.totalPricePaid,
          vendor: newRecord.supplierName,
          category: 'Mobil / Engine Oil',
          ledgerSync: 'Direct Posted',
          createdAt: new Date().toISOString()
        },
        creditBillId,
        { silent: true }
      );
    } catch (err) {
      console.warn('[mobilService] Direct ledger sync note:', err);
    }

    return newRecord;
  },

  recordStockOut: async (data) => {
    await mobilService.initSeeds();
    const litres = Number(data.litresDispensed || 0);
    if (!data.ttNumber) throw new Error('Vehicle TT Number is required');
    if (litres <= 0) throw new Error('Dispensed litres must be greater than 0');

    let drumId = data.drumId;
    if (!drumId || drumId === 'ALL') {
      const drums = await mobilService.listDrums();
      // Pick first drum that has enough stock
      const availableDrum = drums.find(d => Number(d.currentStockLtr || 0) >= litres) || drums[0];
      drumId = availableDrum?.id || 'drum_001';
    }

    const drum = await mobilService.getDrum(drumId);
    const currentStock = Number(drum.currentStockLtr || 0);

    if (litres > currentStock) {
      throw new Error(`Insufficient stock in ${drum.drumName}! Available: ${currentStock} Ltr, Requested: ${litres} Ltr. Please select another drum or record a stock-in.`);
    }

    const ppu = Number(drum.currentPpu || 285.00);
    const totalPrice = Math.round(litres * ppu);

    const newRecord = {
      id: `stk_out_${Date.now()}`,
      date: data.date || new Date().toISOString().slice(0, 10),
      ttNumber: data.ttNumber.toUpperCase(),
      company: data.company || 'BPCL',
      litresDispensed: litres,
      userRole: data.userRole || 'Fleet Manager',
      recipientName: data.recipientName || 'Assigned Driver',
      drumId: drum.id,
      drumName: drum.drumName || 'Depot Drum',
      ppu,
      totalPrice,
      purpose: data.purpose || 'Routine Engine Oil Top-up',
      meterReading: Number(data.meterReading || 0),
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('mobilStockOut', newRecord, newRecord.id);

    // Decrement drum stock & update status
    const updatedStock = currentStock - litres;
    const lowTh = drum.lowStockThreshold || 20;
    await dbHelper.update('mobilDrums', drum.id, {
      currentStockLtr: updatedStock,
      status: updatedStock === 0 ? 'Empty' : updatedStock <= lowTh ? 'Low Stock' : 'Active'
    });

    return newRecord;
  }
};
