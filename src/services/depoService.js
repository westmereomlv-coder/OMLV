import { dbHelper } from './dbHelper.js';

export const depoService = {
  listDepos: async (filters = {}, includeInactive = false) => {
    let list = (await dbHelper.list('depos', filters)) || [];
    list = list.map(d => ({
      ...d,
      fromDepo: d.fromDepo || d.fromLocation || '',
      toDepo: d.toDepo || d.toLocation || '',
      rtkm: Number(d.rtkm || 0),
      company: d.company || 'RELIANCE'
    }));
    if (includeInactive) return list;
    return list.filter(d => d.isActive !== false);
  },

  getDepo: async (id) => {
    return dbHelper.get('depos', id);
  },

  createDepo: async (depoData) => {
    const {
      fromDepo,
      toDepo,
      rtkm,
      company = 'RELIANCE',
      notes = ''
    } = depoData;

    if (!fromDepo || !fromDepo.trim()) throw new Error('FROM DEPO is required');
    if (!toDepo || !toDepo.trim()) throw new Error('TO DEPO is required');
    if (!rtkm || Number(rtkm) <= 0) throw new Error('Valid RTKM distance is mandatory');

    const cleanFrom = fromDepo.trim();
    const cleanTo = toDepo.trim();

    return dbHelper.create('depos', {
      fromDepo: cleanFrom,
      toDepo: cleanTo,
      rtkm: Number(rtkm),
      company: company || 'RELIANCE',
      notes: notes.trim(),
      isActive: true,
      createdAt: new Date().toISOString()
    });
  },

  updateDepo: async (id, updates) => {
    if (!id) throw new Error('Depo ID is required');
    if (updates.rtkm !== undefined) {
      updates.rtkm = Number(updates.rtkm) || 0;
    }
    return dbHelper.update('depos', id, updates);
  },

  deleteDepo: async (id, soft = true) => {
    return dbHelper.delete('depos', id, soft);
  },

  // Helper to get distinct list of depot names for dropdowns
  getUniqueDepotNames: async () => {
    const list = await depoService.listDepos();
    const set = new Set();
    list.forEach(d => {
      if (d.fromDepo) set.add(d.fromDepo);
      if (d.toDepo) set.add(d.toDepo);
    });
    return Array.from(set).sort();
  }
};
