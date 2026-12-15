import { dbHelper } from './dbHelper.js';
import { plantService } from './plantService.js';
import { RO_MASTER_SEED_DATA } from '../data/roSeedData.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';

export const roService = {
  isRelianceRO: (r) => {
    if (!r) return false;
    if (r.isRelianceRO === true) return true;
    const comp = String(r.companyName || r.company || '').toUpperCase();
    const sub = String(r.subCompanyName || r.subCompany || '').toUpperCase();
    return comp.includes('RELIANCE') || sub.includes('RELIANCE');
  },

  listROs: async (filters = {}, includeInactive = false) => {
    const list = (await dbHelper.list('ros', filters)) || [];
    if (includeInactive) return list;
    return list.filter(r => r.isActive !== false);
  },

  listRelianceROs: async (filters = {}, includeInactive = false) => {
    const all = await roService.listROs(filters, includeInactive);
    return all.filter(r => roService.isRelianceRO(r));
  },

  listNonRelianceROs: async (filters = {}, includeInactive = false) => {
    const all = await roService.listROs(filters, includeInactive);
    return all.filter(r => !roService.isRelianceRO(r));
  },

  getRO: async (id) => {
    return dbHelper.get('ros', id);
  },

  createRO: async (roData) => {
    const {
      roCode,
      roName,
      address = '',
      mobile = '',
      rtkm = 0,
      plantId = '',
      depoId = '',
      plantName = '',
      depoName = ''
    } = roData;

    if (!roCode || !roCode.trim()) throw new Error('RO Code is required');
    if (!roName || !roName.trim()) throw new Error('RO Name is required');

    const cleanCode = roCode.trim().toUpperCase();

    // Duplicate check on active RO Code
    const existing = await roService.listROs({}, false);
    const dup = existing.find(r => (r.roCode || '').toUpperCase() === cleanCode);
    if (dup) throw new Error(`Retail Outlet with RO Code "${cleanCode}" already exists.`);

    let resolvedPlantName = plantName || '';
    if (plantId && !resolvedPlantName) {
      const plant = await plantService.getPlant(plantId);
      if (plant) resolvedPlantName = plant.plantCode ? `${plant.plantCode}${plant.location ? ' - ' + plant.location : ''}` : (plant.location || plant.plantName || '');
    }

    const created = await dbHelper.create('ros', {
      roCode: cleanCode,
      roName: roName.trim(),
      address: address.trim(),
      mobile: mobile.trim(),
      rtkm: Number(rtkm) || 0,
      plantId: plantId || '',
      depoId: depoId || '',
      plantName: resolvedPlantName,
      depoName: depoName || '',
      isActive: true
    }, cleanCode);
    whatsappApiMasterService.syncROToWaMaster(created).catch(() => {});
    return created;
  },

  updateRO: async (id, updates) => {
    if (!id) throw new Error('RO ID is required');
    if (updates.plantId) {
      const plant = await plantService.getPlant(updates.plantId);
      if (plant) updates.plantName = plant.plantCode ? `${plant.plantCode}${plant.location ? ' - ' + plant.location : ''}` : (plant.location || plant.plantName || '');
    }
    const updated = await dbHelper.update('ros', id, updates);
    whatsappApiMasterService.syncROToWaMaster(updated).catch(() => {});
    return updated;
  },

  deleteRO: async (id, soft = true) => {
    return dbHelper.delete('ros', id, soft);
  },

  // Bulk Excel import for RO Master
  bulkImportROs: async (parsedRows = [], fileName = 'ro_import.xlsx') => {
    const existing = await roService.listROs({}, false);
    const existingCodes = new Set(existing.map(r => (r.roCode || '').toUpperCase()));
    const allPlants = await plantService.listPlants();
    const allDepos = ((await dbHelper.list('depos')) || []).filter(d => d.isActive !== false);

    const summary = {
      totalRows: parsedRows.length,
      imported: 0,
      skipped: 0,
      errors: [],
      duplicateRows: 0
    };

    for (let i = 0; i < parsedRows.length; i++) {
      const row = parsedRows[i];
      const rowNum = i + 2; // header is row 1

      // Normalize headers from Excel variations
      const roCode = (row['RO Code'] || row['roCode'] || row['RO_CODE'] || row['Code'] || '').toString().trim();
      const roName = (row['RO Name'] || row['roName'] || row['RO_NAME'] || row['Name'] || '').toString().trim();
      const address = (row['Location'] || row['Address'] || row['address'] || '').toString().trim();
      const mobile = (row['Contact No'] || row['Contact'] || row['Mobile'] || row['Phone'] || '').toString().trim();
      const rtkm = Number(row['Distance (RTKM)'] || row['RTKM'] || row['Rtkm'] || row['Distance'] || 0);
      const plantNameOrCode = (row['Plant / Depo'] || row['Plant'] || row['Depo'] || row['plantName'] || row['Plant Code'] || '').toString().trim();

      if (!roCode || !roName) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, name: roName || roCode, error: 'Missing required RO Code or RO Name' });
        continue;
      }

      if (existingCodes.has(roCode.toUpperCase())) {
        summary.duplicateRows++;
        summary.skipped++;
        summary.errors.push({ row: rowNum, name: `${roCode} - ${roName}`, error: `Duplicate RO Code: "${roCode}" already exists` });
        continue;
      }

      // Match plant or depo if specified
      let matchedPlant = null;
      let matchedDepo = null;
      if (plantNameOrCode) {
        const needle = plantNameOrCode.toLowerCase();
        matchedPlant = allPlants.find(p =>
          (p.plantName || '').toLowerCase() === needle ||
          (p.plantCode || '').toLowerCase() === needle ||
          (p.location || '').toLowerCase() === needle
        );
        if (!matchedPlant) {
          matchedDepo = allDepos.find(d =>
            (d.toDepo || '').toLowerCase() === needle ||
            `${d.fromDepo} -> ${d.toDepo}`.toLowerCase() === needle ||
            `${d.fromDepo} → ${d.toDepo}`.toLowerCase() === needle
          );
        }
      }

      try {
        await dbHelper.create('ros', {
          roCode: roCode.toUpperCase(),
          roName,
          address,
          mobile,
          rtkm: isNaN(rtkm) ? 0 : rtkm,
          plantId: matchedPlant ? matchedPlant.id : '',
          depoId: matchedDepo ? matchedDepo.id : '',
          plantName: matchedPlant ? (matchedPlant.location || matchedPlant.plantName || plantNameOrCode) : (matchedDepo ? '' : plantNameOrCode),
          depoName: matchedDepo ? `${matchedDepo.fromDepo} → ${matchedDepo.toDepo}` : '',
          isActive: true
        }, roCode.toUpperCase());

        existingCodes.add(roCode.toUpperCase());
        summary.imported++;
      } catch (err) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, name: `${roCode} - ${roName}`, error: err.message });
      }
    }

    // Save audit record in imports collection
    await dbHelper.create('imports', {
      module: 'RO',
      fileName,
      totalRows: summary.totalRows,
      successRows: summary.imported,
      errorRows: summary.errors.length,
      duplicateRows: summary.duplicateRows,
      uploadedAt: new Date().toISOString()
    });

    return summary;
  },

  // Dedicated Reliance RO Master helpers (RO NAME, DEPO, LOCATION, DISTANCE(RTKM))
  createRelianceRO: async (roData) => {
    const {
      roName,
      depoId = '',
      depoName = '',
      address = '',
      location = '',
      rtkm = 0
    } = roData;

    if (!roName || !roName.trim()) throw new Error('RO Name is required');

    const cleanName = roName.trim();
    const cleanLocation = String(location || address || '').trim();

    let resolvedDepoName = String(depoName || '').trim();
    if (depoId && !resolvedDepoName) {
      const depo = await dbHelper.get('depos', depoId);
      if (depo) resolvedDepoName = `${depo.fromDepo} → ${depo.toDepo}`;
    }

    const existingReliance = await roService.listRelianceROs({}, false);
    const dup = existingReliance.find(r =>
      (r.roName || '').trim().toLowerCase() === cleanName.toLowerCase() &&
      (r.depoName || '').trim().toLowerCase() === (resolvedDepoName || depoId || '').trim().toLowerCase()
    );
    if (dup) throw new Error(`Reliance RO "${cleanName}" already exists for this Depo.`);

    const docId = `REL_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    return dbHelper.create('ros', {
      roName: cleanName,
      depoId: depoId || '',
      depoName: resolvedDepoName || depoId || '',
      address: cleanLocation,
      location: cleanLocation,
      rtkm: Number(rtkm) || 0,
      company: 'RELIANCE',
      companyName: 'RELIANCE',
      subCompany: 'Reliance',
      subCompanyName: 'Reliance',
      isRelianceRO: true,
      isActive: true
    }, docId);
  },

  bulkImportRelianceROs: async (parsedRows = [], fileName = 'reliance_ro_import.xlsx') => {
    const existing = await roService.listRelianceROs({}, false);
    const existingKeys = new Set(
      existing.map(r => `${(r.roName || '').trim().toLowerCase()}__${(r.depoName || '').trim().toLowerCase()}`)
    );
    const allDepos = ((await dbHelper.list('depos')) || []).filter(d => d.isActive !== false);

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

      const roName = (row['RO Name'] || row['RO NAME'] || row['roName'] || row['Name'] || '').toString().trim();
      const depoInput = (row['Depo'] || row['DEPO'] || row['Plant / Depo'] || row['depoName'] || '').toString().trim();
      const location = (row['Location'] || row['LOCATION'] || row['Address'] || row['address'] || '').toString().trim();
      const rtkm = Number(row['Distance (RTKM)'] || row['DISTANCE(RTKM)'] || row['Distance(RTKM)'] || row['RTKM'] || row['rtkm'] || 0);

      if (!roName) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, name: depoInput || 'Row ' + rowNum, error: 'Missing required RO Name' });
        continue;
      }

      let matchedDepo = null;
      if (depoInput) {
        const needle = depoInput.toLowerCase();
        matchedDepo = allDepos.find(d =>
          (d.toDepo || '').toLowerCase() === needle ||
          (d.fromDepo || '').toLowerCase() === needle ||
          `${d.fromDepo} -> ${d.toDepo}`.toLowerCase() === needle ||
          `${d.fromDepo} → ${d.toDepo}`.toLowerCase() === needle
        );
      }

      const resolvedDepoName = matchedDepo ? `${matchedDepo.fromDepo} → ${matchedDepo.toDepo}` : depoInput;
      const dupKey = `${roName.toLowerCase()}__${resolvedDepoName.toLowerCase()}`;

      if (existingKeys.has(dupKey)) {
        summary.duplicateRows++;
        summary.skipped++;
        summary.errors.push({ row: rowNum, name: roName, error: `Duplicate Reliance RO "${roName}" for Depo "${resolvedDepoName}"` });
        continue;
      }

      const docId = `REL_${Date.now()}_${i}_${Math.floor(Math.random() * 1000)}`;
      try {
        await dbHelper.create('ros', {
          roName,
          depoId: matchedDepo ? matchedDepo.id : '',
          depoName: resolvedDepoName,
          address: location,
          location,
          rtkm: isNaN(rtkm) ? 0 : rtkm,
          company: 'RELIANCE',
          companyName: 'RELIANCE',
          subCompany: 'Reliance',
          subCompanyName: 'Reliance',
          isRelianceRO: true,
          isActive: true
        }, docId);

        existingKeys.add(dupKey);
        summary.imported++;
      } catch (err) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, name: roName, error: err.message });
      }
    }

    await dbHelper.create('imports', {
      module: 'RO_RELIANCE',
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
