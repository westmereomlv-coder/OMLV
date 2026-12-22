import { dbHelper } from './dbHelper.js';

const USAGE_COLLECTIONS = [
  { key: 'tts', label: 'TT Master' },
  { key: 'plants', label: 'Plant Master' },
  { key: 'depos', label: 'Depo Master' },
  { key: 'ros', label: 'RO Master' },
  { key: 'freightRates', label: 'Freight Master' },
  { key: 'ttLoadings', label: 'TT Loading' },
  { key: 'emis', label: 'EMI Payments' },
  { key: 'employees', label: 'Employee Master' },
  { key: 'users', label: 'User Management' }
];

const norm = (val) => String(val || '').trim().toLowerCase();

export function inferDefaultSubCompanyConfig(subName = '') {
  const s = norm(subName);
  if (s.includes('maugalsarai') || s.includes('mugalsarai') || s.includes('mughalsarai')) {
    return {
      rateLogicType: 'SLAB_DROPDOWN',
      slabs: [
        { label: 'BELOW 49', formulaType: 'RATE_X_KL' },
        { label: '50-224', formulaType: 'RATE_X_KL_X_RTKM' },
        { label: '225-349', formulaType: 'RATE_X_KL_X_RTKM' },
        { label: 'ABOVE 350', formulaType: 'RATE_X_KL_X_RTKM' }
      ],
      fromSource: 'PLANT_MASTER',
      toMode: 'ANYWHERE_DISABLED',
      fixedFrom: '',
      toOptions: [],
      defaultFormulaType: 'RATE_X_KL_X_RTKM',
      enableDistanceSlabs: false
    };
  }
  if (s.includes('kccl')) {
    return {
      rateLogicType: 'FROM_TO',
      slabs: [],
      fromSource: 'MANUAL',
      toMode: 'MANUAL',
      fixedFrom: 'KCCL',
      toOptions: ['ANY PLACE', 'LAKHANPUR'],
      defaultFormulaType: 'RATE_X_KL',
      enableDistanceSlabs: false
    };
  }
  if (s.includes('reliance')) {
    return {
      rateLogicType: 'FROM_TO',
      slabs: [
        { label: 'ABOVE 60KM', formulaType: 'RATE_X_KL_X_RTKM' },
        { label: 'BELOW 60KM', formulaType: 'RATE_X_KL' }
      ],
      fromSource: 'MANUAL',
      toMode: 'MANUAL',
      fixedFrom: '',
      toOptions: [],
      defaultFormulaType: 'RATE_X_KL_X_RTKM',
      enableDistanceSlabs: true
    };
  }
  // Default (Paradeep / BPCL / standard Slab Dropdown)
  return {
    rateLogicType: 'SLAB_DROPDOWN',
    slabs: [
      { label: 'ABOVE 30KM', formulaType: 'RATE_X_KL_X_RTKM' },
      { label: 'BELOW 30KM', formulaType: 'RATE_X_KL' }
    ],
    fromSource: 'PLANT_MASTER',
    toMode: 'ANYWHERE_DISABLED',
    fixedFrom: '',
    toOptions: [],
    defaultFormulaType: 'RATE_X_KL_X_RTKM',
    enableDistanceSlabs: false
  };
}

export function normalizeRateConfig(raw, fallbackSubName = '') {
  const def = inferDefaultSubCompanyConfig(fallbackSubName);
  if (!raw || typeof raw !== 'object') return def;
  const rateLogicType = raw.rateLogicType === 'FROM_TO' ? 'FROM_TO' : 'SLAB_DROPDOWN';
  const slabs = Array.isArray(raw.slabs)
    ? raw.slabs
        .map(sl => ({
          label: String(sl?.label || '').trim(),
          formulaType: sl?.formulaType === 'RATE_X_KL' ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM'
        }))
        .filter(sl => sl.label)
    : def.slabs;
  const toOptions = Array.isArray(raw.toOptions)
    ? raw.toOptions.map(t => String(t).trim()).filter(Boolean)
    : String(raw.toOptions || '')
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);
  return {
    rateLogicType,
    slabs: rateLogicType === 'SLAB_DROPDOWN' && slabs.length === 0 ? def.slabs : slabs,
    fromSource: raw.fromSource || (rateLogicType === 'SLAB_DROPDOWN' ? 'PLANT_MASTER' : 'MANUAL'),
    toMode: raw.toMode || (rateLogicType === 'SLAB_DROPDOWN' ? 'ANYWHERE_DISABLED' : 'MANUAL'),
    fixedFrom: String(raw.fixedFrom || '').trim(),
    toOptions,
    defaultFormulaType: raw.defaultFormulaType === 'RATE_X_KL' ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM',
    enableDistanceSlabs: Boolean(raw.enableDistanceSlabs)
  };
}

async function findCompanyUsage(company, subCompanies = []) {
  if (!company) return [];
  const compId = company.id;
  const compName = norm(company.name);
  const compCode = norm(company.code);
  const subIds = new Set(subCompanies.map(s => s.id).filter(Boolean));
  const subNames = new Set(subCompanies.map(s => norm(s.name)).filter(Boolean));

  const results = await Promise.all(
    USAGE_COLLECTIONS.map(async (col) => {
      const rows = (await dbHelper.list(col.key)) || [];
      const activeMatches = rows.filter((r) => {
        if (r.isActive === false) return false;
        const rCompName = norm(r.companyName || r.company);
        const rSubName = norm(r.subCompanyName || r.subCompany);
        if (compId && r.companyId === compId) return true;
        if (compName && rCompName === compName) return true;
        if (compCode && rCompName === compCode) return true;
        if (r.subCompanyId && subIds.has(r.subCompanyId)) return true;
        if (rSubName && subNames.has(rSubName) && (!rCompName || rCompName === compName || rCompName === compCode)) return true;
        return false;
      });
      return activeMatches.length > 0 ? `${col.label} (${activeMatches.length})` : null;
    })
  );
  return results.filter(Boolean);
}

async function findSubCompanyUsage(subCompany, parentCompany = null) {
  if (!subCompany) return [];
  const subId = subCompany.id;
  const subName = norm(subCompany.name);
  const compId = parentCompany?.id || subCompany.companyId || '';
  const compName = norm(parentCompany?.name || subCompany.companyName);
  const compCode = norm(parentCompany?.code);

  const results = await Promise.all(
    USAGE_COLLECTIONS.map(async (col) => {
      const rows = (await dbHelper.list(col.key)) || [];
      const activeMatches = rows.filter((r) => {
        if (r.isActive === false) return false;
        if (subId && r.subCompanyId === subId) return true;
        const rSubName = norm(r.subCompanyName || r.subCompany);
        if (!subName || rSubName !== subName) return false;
        const rCompName = norm(r.companyName || r.company);
        if (r.companyId && compId && r.companyId !== compId) return false;
        if (rCompName && compName && rCompName !== compName && rCompName !== compCode) return false;
        return true;
      });
      return activeMatches.length > 0 ? `${col.label} (${activeMatches.length})` : null;
    })
  );
  return results.filter(Boolean);
}

export const companyService = {
  // --- Companies ---
  listCompanies: async (includeInactive = false) => {
    const list = (await dbHelper.list('companies')) || [];
    if (includeInactive) return list;
    return list.filter(c => c.isActive !== false);
  },

  getCompany: async (id) => {
    return dbHelper.get('companies', id);
  },

  createCompany: async ({ name, code, companyType = '', description = '', subCompanies = '', subCompanyConfigs = [] }) => {
    if (!name || !name.trim()) throw new Error('Company Name is required');
    const trimmedName = name.trim();
    const cleanCode = (code || trimmedName.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)).trim();

    // Duplicate check (ignore & clean up any stale soft-deleted records)
    const existing = await companyService.listCompanies(true);
    const matching = existing.filter(
      c => (c.name || '').toLowerCase() === trimmedName.toLowerCase() ||
           (c.code || '').toLowerCase() === cleanCode.toLowerCase()
    );
    const activeDuplicate = matching.find(c => c.isActive !== false);
    if (activeDuplicate) {
      throw new Error(`Company with name "${trimmedName}" or code "${cleanCode}" already exists.`);
    }
    for (const stale of matching) {
      const staleSubs = await companyService.listSubCompanies(stale.id, true);
      for (const s of staleSubs) {
        await dbHelper.delete('subCompanies', s.id, false);
      }
      await dbHelper.delete('companies', stale.id, false);
    }

    const parsedSubs = Array.isArray(subCompanies)
      ? subCompanies.map(s => String(s).trim()).filter(Boolean)
      : String(subCompanies || '').split(',').map(s => s.trim()).filter(Boolean);

    const configMap = new Map();
    if (Array.isArray(subCompanyConfigs)) {
      subCompanyConfigs.forEach(cfg => {
        if (cfg?.name) configMap.set(norm(cfg.name), normalizeRateConfig(cfg.rateConfig || cfg, cfg.name));
      });
    }

    const finalSubConfigs = parsedSubs.map(subName => ({
      name: subName,
      rateConfig: configMap.get(norm(subName)) || inferDefaultSubCompanyConfig(subName)
    }));

    const createdCompany = await dbHelper.create('companies', {
      name: trimmedName,
      code: cleanCode,
      companyType: String(companyType || '').trim(),
      description,
      subCompanies: parsedSubs.join(', '),
      subCompanyConfigs: finalSubConfigs,
      isActive: true
    });

    // Also create linked subCompanies records in subCompanies collection
    for (const subItem of finalSubConfigs) {
      try {
        await companyService.createSubCompany({
          companyId: createdCompany.id,
          name: subItem.name,
          description: `Sub-company under ${trimmedName}`,
          rateConfig: subItem.rateConfig
        });
      } catch (e) {
        console.warn('[companyService] Sub-company sync note:', e.message);
      }
    }

    return createdCompany;
  },

  updateCompany: async (id, updates) => {
    if (!id) throw new Error('Company ID required');
    const cleanUpdates = { ...updates };
    delete cleanUpdates._subCompanyRows;
    delete cleanUpdates._subCompanyItems;
    if (updates.subCompanies !== undefined || updates.subCompanyConfigs !== undefined) {
      const parsedSubs = Array.isArray(updates.subCompanies)
        ? updates.subCompanies.map(s => String(s).trim()).filter(Boolean)
        : String(updates.subCompanies || '').split(',').map(s => s.trim()).filter(Boolean);
      cleanUpdates.subCompanies = parsedSubs.join(', ');

      const configMap = new Map();
      if (Array.isArray(updates.subCompanyConfigs)) {
        updates.subCompanyConfigs.forEach(cfg => {
          if (cfg?.name) configMap.set(norm(cfg.name), normalizeRateConfig(cfg.rateConfig || cfg, cfg.name));
        });
      }

      const finalSubConfigs = parsedSubs.map(subName => ({
        name: subName,
        rateConfig: configMap.get(norm(subName)) || inferDefaultSubCompanyConfig(subName)
      }));
      cleanUpdates.subCompanyConfigs = finalSubConfigs;

      // Sync subCompanies collection: block removing used ones, remove unused ones, update existing, and add new ones
      const parentCompany = await companyService.getCompany(id);
      const existingSubs = await companyService.listSubCompanies(id, true);
      const parsedSet = new Set(parsedSubs.map(s => s.toLowerCase()));
      for (const sub of existingSubs) {
        if (!parsedSet.has((sub.name || '').toLowerCase())) {
          const subUsage = await findSubCompanyUsage(sub, parentCompany);
          if (subUsage.length > 0) {
            throw new Error(`Cannot remove sub-company "${sub.name}" because it is currently used in: ${subUsage.join(', ')}.`);
          }
          await dbHelper.delete('subCompanies', sub.id, false);
        }
      }
      const existingByName = new Map(
        existingSubs
          .filter(s => parsedSet.has((s.name || '').toLowerCase()))
          .map(s => [(s.name || '').toLowerCase(), s])
      );
      for (const subItem of finalSubConfigs) {
        const key = subItem.name.toLowerCase();
        const existingSub = existingByName.get(key);
        if (existingSub) {
          await dbHelper.update('subCompanies', existingSub.id, {
            rateConfig: subItem.rateConfig
          });
        } else {
          try {
            await companyService.createSubCompany({
              companyId: id,
              name: subItem.name,
              description: `Sub-company under ${updates.name || id}`,
              rateConfig: subItem.rateConfig
            });
            existingByName.set(key, { name: subItem.name });
          } catch (e) {
            console.warn('[companyService] Sub-company update sync note:', e.message);
          }
        }
      }
    }
    return dbHelper.update('companies', id, cleanUpdates);
  },

  deleteCompany: async (id, soft = false) => {
    const company = await companyService.getCompany(id);
    const subCompanies = await companyService.listSubCompanies(id, true);
    if (company) {
      const usage = await findCompanyUsage(company, subCompanies);
      if (usage.length > 0) {
        throw new Error(`Cannot delete company "${company.name}" because it is currently assigned/used in: ${usage.join(', ')}.`);
      }
    }
    if (soft) {
      const activeSubs = subCompanies.filter(s => s.isActive !== false);
      if (activeSubs.length > 0) {
        throw new Error(`Cannot deactivate company: it has ${activeSubs.length} active sub-companies.`);
      }
      return dbHelper.delete('companies', id, true);
    }
    // Hard delete cascade: delete all linked sub-companies first, then the company
    for (const sub of subCompanies) {
      await dbHelper.delete('subCompanies', sub.id, false);
    }
    return dbHelper.delete('companies', id, false);
  },

  // --- Sub-Companies ---
  listSubCompanies: async (companyId = null, includeInactive = false) => {
    const filters = companyId ? { companyId } : {};
    const list = (await dbHelper.list('subCompanies', filters)) || [];
    if (includeInactive) return list;
    return list.filter(s => s.isActive !== false);
  },

  getSubCompany: async (id) => {
    const fromDb = await dbHelper.get('subCompanies', id);
    if (fromDb) return fromDb;
    const allSubs = await companyService.listSubCompanies(null, true);
    return allSubs.find(s =>
      s.id === id ||
      (s.name && s.name.toLowerCase() === String(id).toLowerCase()) ||
      (s.code && s.code.toLowerCase() === String(id).toLowerCase())
    ) || null;
  },

  createSubCompany: async ({ companyId, name, code, description = '', rateConfig = null }) => {
    if (!companyId) throw new Error('Company selection is required');
    if (!name || !name.trim()) throw new Error('Sub-Company Name is required');

    const company = await companyService.getCompany(companyId);
    if (!company) throw new Error('Selected parent Company does not exist');

    const trimmedName = name.trim();
    const cleanCode = (code || trimmedName.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)).trim();

    // Duplicate check within this company (ignore & clean up any stale soft-deleted records)
    const existing = await companyService.listSubCompanies(companyId, true);
    const matching = existing.filter(
      s => (s.name || '').toLowerCase() === trimmedName.toLowerCase() ||
           (s.code || '').toLowerCase() === cleanCode.toLowerCase()
    );
    const activeDuplicate = matching.find(s => s.isActive !== false);
    if (activeDuplicate) {
      throw new Error(`Sub-company "${trimmedName}" already exists under ${company.name}.`);
    }
    for (const stale of matching) {
      await dbHelper.delete('subCompanies', stale.id, false);
    }

    return dbHelper.create('subCompanies', {
      companyId,
      companyName: company.name,
      name: trimmedName,
      code: cleanCode,
      description,
      rateConfig: normalizeRateConfig(rateConfig, trimmedName),
      isActive: true
    });
  },

  updateSubCompany: async (id, updates) => {
    if (!id) throw new Error('Sub-Company ID required');
    return dbHelper.update('subCompanies', id, updates);
  },

  deleteSubCompany: async (id, soft = false) => {
    const sub = await companyService.getSubCompany(id);
    if (sub) {
      const parentCompany = sub.companyId ? await companyService.getCompany(sub.companyId) : null;
      const usage = await findSubCompanyUsage(sub, parentCompany);
      if (usage.length > 0) {
        throw new Error(`Cannot delete sub-company "${sub.name}" because it is currently used in: ${usage.join(', ')}.`);
      }
    }
    return dbHelper.delete('subCompanies', id, soft);
  }
};
