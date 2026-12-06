import { dbHelper } from './dbHelper.js';
import { companyService } from './companyService.js';

export const plantService = {
  listPlants: async (filters = {}, includeInactive = false) => {
    let list = (await dbHelper.list('plants', filters)) || [];
    // Normalize each plant so plantCode and name always exist
    list = list.map(p => {
      const code = p.plantCode || p.code || p.id || '';
      const name = p.name || p.plantName || (p.location ? `${p.location}` : `Plant ${code}`);
      return {
        ...p,
        plantCode: code,
        code: code,
        name: name,
        plantName: name
      };
    });
    if (includeInactive) return list;
    return list.filter(p => p.isActive !== false);
  },

  getPlant: async (id) => {
    return dbHelper.get('plants', id);
  },

  createPlant: async ({ companyId, subCompanyId, plantCode, location = '' }) => {
    if (!companyId) throw new Error('Company is required');
    if (!subCompanyId) throw new Error('Sub-company is required');
    if (!plantCode || !plantCode.trim()) throw new Error('Plant Code is required');

    const company = await companyService.getCompany(companyId);
    const subCompany = await companyService.getSubCompany(subCompanyId);

    const cleanCode = plantCode.trim().toUpperCase();

    // Check duplicates
    const existing = await plantService.listPlants({ companyId, subCompanyId }, true);
    const duplicate = existing.find(
      p => (p.plantCode || '').toUpperCase() === cleanCode
    );
    if (duplicate) {
      throw new Error(`Plant Code "${cleanCode}" already exists under this company/sub-company.`);
    }

    return dbHelper.create('plants', {
      companyId,
      companyName: company ? company.name : '',
      subCompanyId,
      subCompanyName: subCompany ? subCompany.name : '',
      plantCode: cleanCode,
      location: (location || '').trim(),
      isActive: true
    });
  },

  updatePlant: async (id, updates) => {
    if (!id) throw new Error('Plant ID required');
    return dbHelper.update('plants', id, updates);
  },

  deletePlant: async (id, soft = true) => {
    return dbHelper.delete('plants', id, soft);
  },

  // Bulk import plants
  bulkCreatePlants: async (rows = []) => {
    const results = { totalRows: rows.length, imported: 0, skipped: 0, duplicateRows: 0, errors: [] };
    const existing = await plantService.listPlants({}, true);
    const existingCodes = new Set(existing.map(p => (p.plantCode || '').toUpperCase()).filter(Boolean));

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      try {
        const plantCode = (r.plantCode || r['Plant Code'] || r.code || r['Code'] || '').toString().trim();
        const location = (r.location || r['Terminal Location'] || r['Location'] || r['Address'] || r.address || '').toString().trim();

        if (!plantCode) {
          results.skipped++;
          results.errors.push({ row: i + 2, error: 'Missing Plant Code' });
          continue;
        }

        const cleanCode = plantCode.toUpperCase();

        if (existingCodes.has(cleanCode)) {
          results.duplicateRows++;
          results.skipped++;
          results.errors.push({ row: i + 2, error: `Plant Code "${cleanCode}" already exists` });
          continue;
        }

        await plantService.createPlant({
          companyId: r.companyId || 'comp_omlv',
          subCompanyId: r.subCompanyId || 'sub_default',
          plantCode: cleanCode,
          location
        });
        existingCodes.add(cleanCode);
        results.imported++;
      } catch (err) {
        results.errors.push({ row: i + 2, error: err.message });
        results.skipped++;
      }
    }
    return results;
  }
};
