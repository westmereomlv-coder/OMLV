import { dbHelper, generateId } from './dbHelper.js';
import { passingService } from './passingService.js';

const DEFAULT_TYRES = [];
const CATALOG_COLLECTION = 'tyreMasterCatalog';

export const tyreService = {
  // ==========================================
  // TYRE MASTER (STOCK & CATALOG)
  // ==========================================
  listCatalog: async () => {
    const list = (await dbHelper.list(CATALOG_COLLECTION)) || [];
    return list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  },

  createCatalogItem: async (data) => {
    if (!data.tyreBrand || !data.tyreBrand.trim()) throw new Error('Tyre Brand is required');
    if (!data.tyreModel || !data.tyreModel.trim()) throw new Error('Tyre Model / Pattern is required');
    if (!data.tyreSize || !data.tyreSize.trim()) throw new Error('Tyre Size is required');

    const now = new Date().toISOString();
    let normalizedSerials = [];
    let avgPrice = Number(data.purchasePrice || 0);
    let stockQty = Number(data.stockQty ?? 0);

    if (Array.isArray(data.serialItems) && data.serialItems.length > 0) {
      const seen = new Set();
      normalizedSerials = data.serialItems.map((item, idx) => {
        const srNo = String(item.srNo || '').trim().toUpperCase();
        const itemPrice = Number(item.price || 0);
        if (!srNo) throw new Error(`Serial Number is required for Tyre #${idx + 1}`);
        if (seen.has(srNo)) throw new Error(`Duplicate Serial Number "${srNo}" in entry list`);
        if (!Number.isFinite(itemPrice) || itemPrice <= 0) {
          throw new Error(`Valid Price (₹) is required for Tyre #${idx + 1} (${srNo})`);
        }
        seen.add(srNo);
        return {
          srNo,
          price: Number(itemPrice.toFixed(2)),
          status: 'Available',
          addedAt: now
        };
      });

      stockQty = normalizedSerials.length;
      const sumPrice = normalizedSerials.reduce((s, it) => s + Number(it.price || 0), 0);
      avgPrice = Number((sumPrice / normalizedSerials.length).toFixed(2));
    } else {
      if (!Number.isFinite(avgPrice) || avgPrice <= 0) throw new Error('Valid Unit Price (₹) is required');
      if (!Number.isFinite(stockQty) || stockQty < 0) throw new Error('Stock Qty cannot be negative');
    }

    const docId = `tyrecat_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const record = {
      id: docId,
      tyreBrand: data.tyreBrand.trim(),
      tyreModel: data.tyreModel.trim(),
      tyreSize: data.tyreSize.trim(),
      tyreType: data.tyreType || 'New',
      purchasePrice: Number(avgPrice.toFixed(2)),
      stockQty: Math.round(stockQty),
      totalPurchasedQty: Math.round(stockQty),
      mountedCount: 0,
      serialItems: normalizedSerials,
      supplierName: String(data.supplierName || 'National Tyres & Tubes').trim(),
      warrantyMonths: Number(data.warrantyMonths || 12),
      purchaseDate: data.purchaseDate || new Date().toISOString().slice(0, 10),
      invoiceNo: String(data.invoiceNo || '').trim(),
      notes: String(data.notes || '').trim(),
      createdAt: now,
      updatedAt: now
    };

    await dbHelper.create(CATALOG_COLLECTION, record, docId);
    return record;
  },

  updateCatalogItem: async (id, updates) => {
    const existing = await dbHelper.get(CATALOG_COLLECTION, id);
    if (!existing) throw new Error('Tyre Master item not found');

    const now = new Date().toISOString();
    let payload = {
      ...updates,
      updatedAt: now
    };

    if (Array.isArray(updates.serialItems)) {
      const seen = new Set();
      const cleaned = updates.serialItems.map((item, idx) => {
        const srNo = String(item.srNo || '').trim().toUpperCase();
        const itemPrice = Number(item.price || 0);
        if (!srNo) throw new Error(`Serial Number is required for Tyre #${idx + 1}`);
        if (seen.has(srNo)) throw new Error(`Duplicate Serial Number "${srNo}" in entry list`);
        if (!Number.isFinite(itemPrice) || itemPrice <= 0) {
          throw new Error(`Valid Price (₹) is required for Tyre #${idx + 1} (${srNo})`);
        }
        seen.add(srNo);
        return {
          ...item,
          srNo,
          price: Number(itemPrice.toFixed(2)),
          status: item.status || 'Available',
          addedAt: item.addedAt || now
        };
      });

      const availableItems = cleaned.filter(it => it.status !== 'Mounted');
      const mountedItems = cleaned.filter(it => it.status === 'Mounted');
      const priceBase = availableItems.length > 0 ? availableItems : cleaned;
      const avgPrice = priceBase.length > 0
        ? Number((priceBase.reduce((s, it) => s + Number(it.price || 0), 0) / priceBase.length).toFixed(2))
        : Number(existing.purchasePrice || 0);

      payload = {
        ...payload,
        serialItems: cleaned,
        stockQty: availableItems.length,
        mountedCount: Math.max(Number(existing.mountedCount || 0), mountedItems.length),
        totalPurchasedQty: cleaned.length,
        purchasePrice: avgPrice
      };
    } else {
      payload.purchasePrice = updates.purchasePrice !== undefined ? Number(updates.purchasePrice) : existing.purchasePrice;
      payload.stockQty = updates.stockQty !== undefined ? Math.max(0, Math.round(Number(updates.stockQty))) : existing.stockQty;
      payload.totalPurchasedQty = updates.totalPurchasedQty !== undefined ? Math.round(Number(updates.totalPurchasedQty)) : existing.totalPurchasedQty;
    }

    payload.warrantyMonths = updates.warrantyMonths !== undefined ? Number(updates.warrantyMonths) : existing.warrantyMonths;

    await dbHelper.update(CATALOG_COLLECTION, id, payload);
    return { ...existing, ...payload };
  },

  addCatalogStock: async (id, addItemsOrQty, newPrice = null) => {
    const existing = await dbHelper.get(CATALOG_COLLECTION, id);
    if (!existing) throw new Error('Tyre Master item not found');
    const now = new Date().toISOString();

    if (Array.isArray(addItemsOrQty)) {
      if (addItemsOrQty.length === 0) throw new Error('Please add at least one tyre with Serial No & Price');
      const prevSerials = Array.isArray(existing.serialItems) ? existing.serialItems : [];
      const existingSet = new Set(prevSerials.map(it => String(it.srNo || '').toUpperCase()));

      const newItems = addItemsOrQty.map((item, idx) => {
        const srNo = String(item.srNo || '').trim().toUpperCase();
        const itemPrice = Number(item.price || 0);
        if (!srNo) throw new Error(`Serial Number is required for Tyre #${idx + 1}`);
        if (existingSet.has(srNo)) throw new Error(`Serial Number "${srNo}" already exists in this Tyre Master SKU`);
        if (!Number.isFinite(itemPrice) || itemPrice <= 0) throw new Error(`Valid Price (₹) is required for Tyre #${idx + 1}`);
        existingSet.add(srNo);
        return {
          srNo,
          price: Number(itemPrice.toFixed(2)),
          status: 'Available',
          addedAt: now
        };
      });

      const merged = [...prevSerials, ...newItems];
      const availableMerged = merged.filter(it => it.status !== 'Mounted');
      const nextStock = prevSerials.length > 0
        ? availableMerged.length
        : Number(existing.stockQty || 0) + newItems.length;
      const avgPrice = Number(
        (availableMerged.reduce((s, it) => s + Number(it.price || 0), 0) / availableMerged.length).toFixed(2)
      );

      const payload = {
        serialItems: merged,
        stockQty: nextStock,
        totalPurchasedQty: Number(existing.totalPurchasedQty || existing.stockQty || 0) + newItems.length,
        purchasePrice: avgPrice || existing.purchasePrice,
        updatedAt: now
      };
      await dbHelper.update(CATALOG_COLLECTION, id, payload);
      return { ...existing, ...payload };
    }

    const qtyNum = Math.round(Number(addItemsOrQty || 0));
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) throw new Error('Quantity to add must be greater than 0');

    const nextStock = Number(existing.stockQty || 0) + qtyNum;
    const nextPurchased = Number(existing.totalPurchasedQty || existing.stockQty || 0) + qtyNum;
    const payload = {
      stockQty: nextStock,
      totalPurchasedQty: nextPurchased,
      purchasePrice: newPrice !== null && Number(newPrice) > 0 ? Number(newPrice) : existing.purchasePrice,
      updatedAt: now
    };
    await dbHelper.update(CATALOG_COLLECTION, id, payload);
    return { ...existing, ...payload };
  },

  createBatchCatalogEntries: async (entries = []) => {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new Error('Please add at least one tyre entry to save');
    }

    const existingCatalog = await tyreService.listCatalog();
    const groups = new Map();

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const brand = String(e.tyreBrand || '').trim();
      const model = String(e.tyreModel || '').trim();
      const size = String(e.tyreSize || '').trim();
      const type = String(e.tyreType || 'New').trim() || 'New';
      const srNo = String(e.srNo || '').trim().toUpperCase();
      const price = Number(e.purchasePrice || 0);
      const invoiceNo = String(e.invoiceNo || '').trim();
      const supplierName = String(e.supplierName || 'National Tyres & Tubes').trim();
      const warrantyMonths = Number(e.warrantyMonths || 12);
      const purchaseDate = e.purchaseDate || new Date().toISOString().slice(0, 10);
      const notes = String(e.notes || '').trim();

      if (!brand || !model || !size) {
        throw new Error(`Entry #${i + 1}: Brand, Model, and Size are required`);
      }
      if (!srNo) {
        throw new Error(`Entry #${i + 1}: Serial Number is required`);
      }
      if (!Number.isFinite(price) || price <= 0) {
        throw new Error(`Entry #${i + 1} (${srNo}): Valid Price (₹) is required`);
      }

      const groupKey = [
        brand.toLowerCase(),
        model.toLowerCase(),
        size.toLowerCase(),
        type.toLowerCase(),
        invoiceNo.toLowerCase(),
        supplierName.toLowerCase()
      ].join('||');

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          tyreBrand: brand,
          tyreModel: model,
          tyreSize: size,
          tyreType: type,
          supplierName,
          warrantyMonths,
          purchaseDate,
          invoiceNo,
          notes,
          serialItems: []
        });
      }
      groups.get(groupKey).serialItems.push({ srNo, price });
    }

    const results = [];
    for (const grp of groups.values()) {
      const matchingExisting = existingCatalog.find((c) =>
        String(c.tyreBrand || '').trim().toLowerCase() === grp.tyreBrand.toLowerCase() &&
        String(c.tyreModel || '').trim().toLowerCase() === grp.tyreModel.toLowerCase() &&
        String(c.tyreSize || '').trim().toLowerCase() === grp.tyreSize.toLowerCase() &&
        String(c.tyreType || 'New').trim().toLowerCase() === grp.tyreType.toLowerCase() &&
        String(c.invoiceNo || '').trim().toLowerCase() === grp.invoiceNo.toLowerCase()
      );

      if (matchingExisting) {
        const updated = await tyreService.addCatalogStock(matchingExisting.id, grp.serialItems);
        results.push(updated);
      } else {
        const created = await tyreService.createCatalogItem(grp);
        results.push(created);
      }
    }

    return results;
  },

  deleteCatalogItem: async (id) => {
    return dbHelper.delete(CATALOG_COLLECTION, id);
  },

  initSeeds: async () => {
    try {
      const existing = await dbHelper.list('tyres');
      if (existing.length === 0) {
        for (const t of DEFAULT_TYRES) {
          await dbHelper.create('tyres', t, t.id);
        }
      }
    } catch (e) {
      console.warn('tyreService initSeeds note:', e);
    }
  },

  listTyres: async (filters = {}) => {
    await tyreService.initSeeds();
    let list = await dbHelper.list('tyres');
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(t =>
        (t.srNo || '').toLowerCase().includes(q) ||
        (t.ttNumber || '').toLowerCase().includes(q) ||
        (t.tyreBrand || '').toLowerCase().includes(q) ||
        (t.tyreModel || '').toLowerCase().includes(q) ||
        (t.axlePosition || '').toLowerCase().includes(q)
      );
    }
    if (filters.status && filters.status !== 'All') {
      list = list.filter(t => t.status === filters.status);
    }
    if (filters.ttNumber && filters.ttNumber !== 'ALL') {
      list = list.filter(t => t.ttNumber === filters.ttNumber);
    }
    return list.sort((a, b) => new Date(b.purchaseDate || b.createdAt) - new Date(a.purchaseDate || a.createdAt));
  },

  registerTyre: async (data) => {
    await tyreService.initSeeds();
    if (!data.srNo || !data.srNo.trim()) throw new Error('Tyre Serial Number is mandatory');

    let catalogItem = null;
    if (data.catalogId) {
      catalogItem = await dbHelper.get(CATALOG_COLLECTION, data.catalogId);
      if (!catalogItem) throw new Error('Selected Tyre Master SKU not found');
      if (Number(catalogItem.stockQty || 0) <= 0) {
        throw new Error(`"${catalogItem.tyreBrand} ${catalogItem.tyreModel}" is Out of Stock (0 Qty left in Tyre Master). Please add stock in Tyre Master first.`);
      }
    }

    const brand = catalogItem?.tyreBrand || data.tyreBrand;
    if (!brand) throw new Error('Please select a Tyre from Tyre Master');
    const mountDate = data.purchaseDate || new Date().toISOString().slice(0, 10);
    const months = Number(catalogItem?.warrantyMonths ?? data.warrantyMonths ?? 12);
    const pDate = new Date(mountDate);
    const expDate = new Date(pDate);
    expDate.setMonth(expDate.getMonth() + months);
    const warrantyExpire = expDate.toISOString().slice(0, 10);

    const cleanSrNo = data.srNo.trim().toUpperCase();
    const serialList = Array.isArray(catalogItem?.serialItems) ? catalogItem.serialItems : [];
    const matchedSerial = serialList.find(
      (it) => String(it.srNo || '').toUpperCase() === cleanSrNo && it.status !== 'Mounted'
    );

    const newTyre = {
      id: `tyre_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      catalogId: catalogItem?.id || data.catalogId || '',
      tyreBrand: brand,
      tyreModel: catalogItem?.tyreModel || data.tyreModel || 'Commercial Radial',
      srNo: cleanSrNo,
      tyreSize: catalogItem?.tyreSize || data.tyreSize || '295/80 R22.5',
      tyreType: catalogItem?.tyreType || data.tyreType || 'New',
      purchaseDate: mountDate,
      purchasePrice: Number(matchedSerial?.price ?? catalogItem?.purchasePrice ?? data.purchasePrice ?? 0),
      supplierName: catalogItem?.supplierName || data.supplierName || 'National Tyres & Tubes',
      warrantyMonths: months,
      warrantyExpire,
      ttNumber: (data.ttNumber || '').toUpperCase(),
      axlePosition: data.axlePosition || 'Drive Axle',
      status: 'Active',
      resolingHistory: [],
      removalHistory: [],
      createdAt: new Date().toISOString()
    };

    await dbHelper.create('tyres', newTyre, newTyre.id);

    if (catalogItem) {
      const updatedSerials = serialList.length > 0
        ? serialList.map((it) =>
            String(it.srNo || '').toUpperCase() === cleanSrNo && it.status !== 'Mounted'
              ? { ...it, status: 'Mounted', mountedTT: (data.ttNumber || '').toUpperCase(), mountedAt: new Date().toISOString() }
              : it
          )
        : undefined;

      await dbHelper.update(
        CATALOG_COLLECTION,
        catalogItem.id,
        {
          ...(updatedSerials ? { serialItems: updatedSerials } : {}),
          stockQty: Math.max(0, Number(catalogItem.stockQty || 0) - 1),
          mountedCount: Number(catalogItem.mountedCount || 0) + 1,
          updatedAt: new Date().toISOString()
        },
        { silent: true }
      );
    }

    await passingService
      .createPassingRequest({
        moduleType: 'Tyre',
        actionType: 'Mount on Vehicle',
        itemId: newTyre.id,
        srNo: newTyre.srNo,
        brandModel: `${newTyre.tyreBrand} ${newTyre.tyreModel}`,
        ttNumber: newTyre.ttNumber,
        axlePosition: newTyre.axlePosition,
        partyName: newTyre.supplierName,
        amount: newTyre.purchasePrice,
        date: mountDate,
        details: `Mounted on ${newTyre.ttNumber} (${newTyre.axlePosition})`
      })
      .catch(() => {});

    return newTyre;
  },

  removeOrChangeTyre: async (
    tyreId,
    {
      actionType,
      soldPrice,
      soldBuyer,
      resolingPrice,
      resolingVendor,
      vendorId,
      vendorName,
      repairCost,
      claimVendor,
      shiftTargetTT,
      shiftTargetAxle,
      shiftReason,
      scrapPrice,
      scrapBuyer,
      notes
    }
  ) => {
    const tyre = await dbHelper.get('tyres', tyreId);
    if (!tyre) throw new Error('Tyre not found');

    const actionDate = new Date().toISOString().slice(0, 10);
    const resolvedVendor = (vendorName || resolingVendor || claimVendor || '').trim();
    const removalEntry = {
      date: actionDate,
      actionType,
      previousTT: tyre.ttNumber,
      previousAxle: tyre.axlePosition,
      vendorId: vendorId || '',
      vendorName: resolvedVendor,
      notes: notes || ''
    };

    const updates = {
      removalHistory: [...(tyre.removalHistory || []), removalEntry],
      updatedAt: new Date().toISOString()
    };

    if (actionType === 'In Stock') {
      updates.status = 'In Stock';
      updates.ttNumber = 'IN STOCK';
      updates.axlePosition = 'Warehouse Stock';
      updates.currentLocation = 'Company Warehouse / Stock';
      updates.currentVendorId = '';
      updates.currentVendorName = '';
    } else if (actionType === 'Sent for Repair') {
      if (!resolvedVendor) throw new Error('Please select or enter the Repair Vendor / Workshop');
      const estCost = Number(repairCost || 0);
      removalEntry.repairCost = estCost;
      updates.status = 'In Repair (Vendor)';
      updates.ttNumber = 'AT VENDOR';
      updates.axlePosition = 'Repair Queue';
      updates.currentLocation = `Vendor: ${resolvedVendor}`;
      updates.currentVendorId = vendorId || '';
      updates.currentVendorName = resolvedVendor;
      updates.sentToVendorDate = actionDate;
      updates.pendingVendorCost = estCost;
    } else if (actionType === 'Resoled' || actionType === 'Sent for Retreading') {
      if (!resolvedVendor) throw new Error('Please select or enter the Retreading Vendor');
      const rPrice = Number(resolingPrice || repairCost || 0);
      const resolingEntry = {
        date: actionDate,
        resolingPrice: rPrice,
        vendorId: vendorId || '',
        vendor: resolvedVendor,
        notes: notes || 'Sent to vendor for tread resoling / retreading'
      };
      removalEntry.resolingPrice = rPrice;
      updates.tyreType = 'Resole';
      updates.status = 'In Retreading (Vendor)';
      updates.ttNumber = 'AT VENDOR';
      updates.axlePosition = 'Retreading';
      updates.currentLocation = `Retread Vendor: ${resolvedVendor}`;
      updates.currentVendorId = vendorId || '';
      updates.currentVendorName = resolvedVendor;
      updates.sentToVendorDate = actionDate;
      updates.pendingVendorCost = rPrice;
      updates.resolingHistory = [...(tyre.resolingHistory || []), resolingEntry];
    } else if (actionType === 'Warranty Claim') {
      if (!resolvedVendor) throw new Error('Please select or enter the Dealer / OEM Vendor');
      updates.status = 'Warranty Claim (Vendor)';
      updates.ttNumber = 'WARRANTY CLAIM';
      updates.axlePosition = 'Vendor Claim';
      updates.currentLocation = `Warranty: ${resolvedVendor}`;
      updates.currentVendorId = vendorId || '';
      updates.currentVendorName = resolvedVendor;
      updates.sentToVendorDate = actionDate;
    } else if (actionType === 'Sold') {
      removalEntry.soldPrice = Number(soldPrice || 0);
      removalEntry.buyer = soldBuyer || 'Buyer';
      updates.status = 'Sold';
      updates.ttNumber = 'SOLD';
      updates.currentLocation = `Sold (${soldBuyer || 'Buyer'})`;
      updates.currentVendorId = '';
      updates.currentVendorName = '';
    } else if (actionType === 'Shift') {
      if (!shiftTargetTT) throw new Error('Target vehicle is required for tyre shift');
      removalEntry.newTT = shiftTargetTT.toUpperCase();
      removalEntry.newAxle = shiftTargetAxle || tyre.axlePosition;
      removalEntry.shiftReason = shiftReason || 'Axle balancing / rotation';
      updates.status = 'Active';
      updates.ttNumber = shiftTargetTT.toUpperCase();
      updates.axlePosition = shiftTargetAxle || tyre.axlePosition;
      updates.currentLocation = `Mounted on ${shiftTargetTT.toUpperCase()}`;
    } else if (actionType === 'Scrap') {
      removalEntry.scrapPrice = Number(scrapPrice || 0);
      removalEntry.buyer = scrapBuyer || 'Scrap Yard';
      updates.status = 'Scrapped';
      updates.ttNumber = 'SCRAPPED';
      updates.currentLocation = `Scrapped (${scrapBuyer || 'Scrap Yard'})`;
      updates.currentVendorId = '';
      updates.currentVendorName = '';
    }

    await dbHelper.update('tyres', tyreId, updates);

    const passAmount =
      actionType === 'Sold'
        ? Number(soldPrice || 0)
        : actionType === 'Scrap'
          ? Number(scrapPrice || 0)
          : actionType === 'Resoled' || actionType === 'Sent for Retreading'
            ? Number(resolingPrice || repairCost || 0)
            : Number(repairCost || 0);

    await passingService
      .createPassingRequest({
        moduleType: 'Tyre',
        actionType,
        itemId: tyreId,
        srNo: tyre.srNo,
        brandModel: `${tyre.tyreBrand} ${tyre.tyreModel}`,
        ttNumber: updates.ttNumber || tyre.ttNumber,
        axlePosition: updates.axlePosition || tyre.axlePosition,
        partyName: soldBuyer || scrapBuyer || resolvedVendor || '',
        amount: passAmount,
        date: actionDate,
        details: notes || shiftReason || `Previous TT: ${tyre.ttNumber || '-'}`
      })
      .catch(() => {});

    return { ...tyre, ...updates };
  },

  receiveFromVendorToStock: async (tyreId, { finalCost = 0, returnDate, notes = '' } = {}) => {
    const tyre = await dbHelper.get('tyres', tyreId);
    if (!tyre) throw new Error('Tyre not found');

    const dateStr = returnDate || new Date().toISOString().slice(0, 10);
    const costNum = Number(finalCost || tyre.pendingVendorCost || 0);
    const returnEntry = {
      date: dateStr,
      actionType: 'Returned from Vendor -> In Stock',
      previousTT: tyre.currentLocation || 'At Vendor',
      vendorName: tyre.currentVendorName || '',
      finalCost: costNum,
      notes: notes || `Received back from ${tyre.currentVendorName || 'Vendor'} into Warehouse Stock`
    };

    const updates = {
      status: 'In Stock',
      ttNumber: 'IN STOCK',
      axlePosition: 'Warehouse Stock',
      currentLocation: 'Company Warehouse / Stock',
      lastVendorName: tyre.currentVendorName || '',
      lastVendorCost: costNum,
      currentVendorId: '',
      currentVendorName: '',
      pendingVendorCost: 0,
      returnedFromVendorDate: dateStr,
      removalHistory: [...(tyre.removalHistory || []), returnEntry],
      updatedAt: new Date().toISOString()
    };

    await dbHelper.update('tyres', tyreId, updates);
    return { ...tyre, ...updates };
  },

  remountStockTyre: async (tyreId, { ttNumber, axlePosition, mountDate, notes = '' }) => {
    const tyre = await dbHelper.get('tyres', tyreId);
    if (!tyre) throw new Error('Tyre not found');
    if (!ttNumber) throw new Error('Target TT No. is required');
    if (!axlePosition) throw new Error('Target Axle Position is required');

    const dateStr = mountDate || new Date().toISOString().slice(0, 10);
    const remountEntry = {
      date: dateStr,
      actionType: 'Remounted from Stock',
      previousTT: tyre.ttNumber || 'IN STOCK',
      newTT: ttNumber.toUpperCase(),
      newAxle: axlePosition,
      notes: notes || `Remounted onto ${ttNumber.toUpperCase()} (${axlePosition})`
    };

    const updates = {
      status: 'Active',
      ttNumber: ttNumber.toUpperCase(),
      axlePosition,
      currentLocation: `Mounted on ${ttNumber.toUpperCase()}`,
      lastRemountDate: dateStr,
      removalHistory: [...(tyre.removalHistory || []), remountEntry],
      updatedAt: new Date().toISOString()
    };

    await dbHelper.update('tyres', tyreId, updates);

    await passingService
      .createPassingRequest({
        moduleType: 'Tyre',
        actionType: 'Remount from Stock',
        itemId: tyreId,
        srNo: tyre.srNo,
        brandModel: `${tyre.tyreBrand} ${tyre.tyreModel}`,
        ttNumber: ttNumber.toUpperCase(),
        axlePosition,
        amount: 0,
        date: dateStr,
        details: notes || `Remounted onto ${ttNumber.toUpperCase()} (${axlePosition})`
      })
      .catch(() => {});

    return { ...tyre, ...updates };
  }
};

