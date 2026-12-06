import { dbHelper, generateId } from './dbHelper.js';
import { ttService } from './ttService.js';

export const tollService = {
  listTransactions: async (filters = {}) => {
    const list = (await dbHelper.list('tollTransactions', filters, 'dateTime', 'desc')) || [];
    return list.map(tx => ({
      ...tx,
      ttNumber: tx.ttNumber || tx.ttId || 'Unknown TT',
      description: tx.description || tx.plaza || tx.plazaName || 'Toll Plaza',
      plaza: tx.description || tx.plaza || tx.plazaName || 'Toll Plaza',
      debitAmount: Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0)),
      amount: Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0)),
      status: tx.status || (tx.isDuplicate ? 'Flagged Duplicate' : 'Debited')
    }));
  },

  createTransaction: async (data) => {
    const ttNumber = (data.ttNumber || data.ttNo || data.ttId || '').toString().trim();
    const dateTime = (data.dateTime || data.date || data.tollDateTime || '').toString().trim();
    const description = (data.description || data.plaza || data.plazaName || data.tollPlaza || '').toString().trim();
    const rawDebit = data.debitAmount !== undefined ? data.debitAmount : (data.amount !== undefined ? data.amount : data.amt);
    const debitAmount = Number(rawDebit);

    if (!ttNumber) throw new Error('TT plate / vehicle identification is required');
    if (!dateTime) throw new Error('Toll Date & Time is required');
    if (isNaN(debitAmount)) throw new Error('Valid Toll Amount is required');

    // Duplicate detection check: same TT, same plaza within 30 minutes
    let isPotentialDuplicate = false;
    let duplicateNote = '';
    try {
      const existingTx = await dbHelper.list('tollTransactions');
      const currentEpoch = new Date(dateTime).getTime();
      const matchDup = existingTx.find(tx => {
        if ((tx.ttNumber || '').toUpperCase() !== ttNumber.toUpperCase()) return false;
        const plazaMatch = (tx.description || tx.plaza || '').toLowerCase().trim() === description.toLowerCase().trim();
        if (!plazaMatch) return false;
        const txEpoch = new Date(tx.dateTime || tx.date).getTime();
        const diffMinutes = Math.abs(currentEpoch - txEpoch) / (1000 * 60);
        return diffMinutes <= 30;
      });
      if (matchDup) {
        isPotentialDuplicate = true;
        duplicateNote = `Duplicate deduction detected within 30 mins of #${matchDup.id}`;
      }
    } catch (e) {
      console.warn('[tollService] Duplicate check warning:', e);
    }

    return dbHelper.create('tollTransactions', {
      ttId: data.ttId || '',
      ttNumber,
      dateTime,
      date: dateTime,
      description: description || 'Toll Plaza',
      plaza: description || 'Toll Plaza',
      debitAmount,
      amount: debitAmount,
      company: data.company || 'OMM MAA LOGIVENTURES PVT LTD',
      sourceFileId: data.sourceFileId || '',
      fromDate: data.fromDate || '',
      toDate: data.toDate || '',
      isDuplicate: isPotentialDuplicate,
      duplicateReason: duplicateNote,
      status: isPotentialDuplicate ? 'Flagged Duplicate' : (data.status || 'Debited'),
      createdAt: new Date().toISOString()
    });
  },

  updateTransaction: async (id, updates) => {
    if (!id) throw new Error('Transaction ID is required');
    const payload = { ...updates };
    if (payload.amount !== undefined && payload.debitAmount === undefined) {
      payload.debitAmount = Number(payload.amount);
    }
    if (payload.plaza !== undefined && payload.description === undefined) {
      payload.description = payload.plaza;
    }
    return dbHelper.update('tollTransactions', id, payload);
  },

  deleteTransaction: async (id, soft = true) => {
    return dbHelper.delete('tollTransactions', id, soft);
  },

  claimFASTagRefund: async (id, claimRef = '') => {
    return dbHelper.update('tollTransactions', id, {
      refundClaimed: true,
      claimRef: claimRef || `REFUND-NHAI-${Date.now().toString().slice(-6)}`,
      status: 'Refund Claimed',
      claimedAt: new Date().toISOString()
    });
  },

  // Bulk import toll transactions from Excel for a selected TT
  importTollExcel: async (ttId, parsedRows = [], fileName = 'toll_sheet.xlsx', dateOptions = {}) => {
    if (!ttId) throw new Error('Please select a Tanker Truck (TT No) before importing toll sheet.');

    const tt = await ttService.getTT(ttId);
    const ttNumber = tt ? tt.ttNumber : ttId;

    const summary = {
      ttNumber,
      fromDate: dateOptions.fromDate || '',
      toDate: dateOptions.toDate || '',
      totalRows: parsedRows.length,
      imported: 0,
      skipped: 0,
      totalDebit: 0,
      errors: []
    };

    for (let i = 0; i < parsedRows.length; i++) {
      const row = parsedRows[i];
      const rowNum = i + 2;

      const dateTime = row['Date & Time'] || row['Date and Time'] || row['DateTime'] || row['Date'] || '';
      const description = row['Description'] || row['Toll Plaza'] || row['Particulars'] || row['Plaza'] || '';
      const rawDebit = row['Debit Amt'] || row['Debit Amount'] || row['Amount'] || row['Debit'] || 0;
      const debitAmount = Number(rawDebit);

      if (!dateTime) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, error: 'Missing Date & Time' });
        continue;
      }

      if (isNaN(debitAmount) || debitAmount < 0) {
        summary.skipped++;
        summary.errors.push({ row: rowNum, error: `Invalid Debit Amount "${rawDebit}"` });
        continue;
      }

      try {
        await tollService.createTransaction({
          ttId: tt ? tt.id : ttId,
          ttNumber,
          dateTime: String(dateTime),
          description: String(description),
          debitAmount,
          sourceFileId: fileName,
          fromDate: dateOptions.fromDate || '',
          toDate: dateOptions.toDate || ''
        });
        summary.imported++;
        summary.totalDebit += debitAmount;
      } catch (err) {
        summary.errors.push({ row: rowNum, error: err.message });
      }
    }

    await dbHelper.create('imports', {
      module: 'TOLL',
      ttNumber,
      fileName,
      fromDate: dateOptions.fromDate || '',
      toDate: dateOptions.toDate || '',
      totalRows: summary.totalRows,
      successRows: summary.imported,
      errorRows: summary.errors.length,
      totalDebitAmount: summary.totalDebit,
      uploadedAt: new Date().toISOString()
    });

    return summary;
  },

  // ========================================================
  // 6 STATUTORY TOLL REPORTS GENERATOR (AS PER DOCUMENT SPEC)
  // ========================================================
  getTollReports: async (filters = {}) => {
    const [allTxs, allTTs] = await Promise.all([
      dbHelper.list('tollTransactions'),
      dbHelper.list('tts')
    ]);

    // Build TT lookup map
    const ttMap = new Map();
    allTTs.forEach(t => {
      const key = (t.ttNumber || t.id || '').toUpperCase().trim();
      ttMap.set(key, t);
    });

    // Date range filtering if requested
    const filteredTxs = allTxs.filter(tx => {
      const dtStr = (tx.dateTime || tx.date || '').slice(0, 10);
      if (filters.fromDate && dtStr && dtStr < filters.fromDate) return false;
      if (filters.toDate && dtStr && dtStr > filters.toDate) return false;
      if (filters.ttNumber && filters.ttNumber !== 'ALL') {
        const target = filters.ttNumber.toUpperCase().trim();
        const curTT = (tx.ttNumber || tx.ttId || '').toUpperCase().trim();
        if (curTT !== target) return false;
      }
      return true;
    });

    // 1. TT-WISE TOLL REPORT
    const ttAgg = new Map();
    filteredTxs.forEach(tx => {
      const ttKey = (tx.ttNumber || tx.ttId || 'UNALLOCATED').toUpperCase().trim();
      const existing = ttAgg.get(ttKey) || {
        ttNo: ttKey,
        companyName: ttMap.get(ttKey)?.companyName || tx.company || 'OMM MAA LOGIVENTURES PVT LTD',
        subCompanyName: ttMap.get(ttKey)?.subCompanyName || 'OMLV - BPCL-PARADEEP',
        totalTransactions: 0,
        totalAmount: 0,
        minAmount: Infinity,
        maxAmount: 0,
        lastDate: '',
        lastPlaza: '',
        duplicateCount: 0
      };

      const amt = Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0));
      existing.totalTransactions += 1;
      existing.totalAmount += amt;
      if (amt < existing.minAmount) existing.minAmount = amt;
      if (amt > existing.maxAmount) existing.maxAmount = amt;
      if (!existing.lastDate || new Date(tx.dateTime || tx.date) > new Date(existing.lastDate)) {
        existing.lastDate = tx.dateTime || tx.date || '—';
        existing.lastPlaza = tx.description || tx.plaza || '—';
      }
      if (tx.isDuplicate) existing.duplicateCount += 1;

      ttAgg.set(ttKey, existing);
    });

    const ttWiseReport = Array.from(ttAgg.values()).map(r => ({
      ...r,
      minAmount: r.minAmount === Infinity ? 0 : r.minAmount,
      avgPerPass: r.totalTransactions > 0 ? Math.round(r.totalAmount / r.totalTransactions) : 0
    })).sort((a, b) => b.totalAmount - a.totalAmount);

    // 2. MONTHLY TOLL REPORT
    const monthAgg = new Map();
    filteredTxs.forEach(tx => {
      const dt = tx.dateTime || tx.date || '';
      const mKey = dt.slice(0, 7) || '2026-10'; // YYYY-MM
      const existing = monthAgg.get(mKey) || {
        monthKey: mKey,
        monthLabel: new Date(`${mKey}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        totalTransactions: 0,
        totalAmount: 0,
        uniqueTTs: new Set(),
        plazaHits: new Map()
      };

      const amt = Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0));
      existing.totalTransactions += 1;
      existing.totalAmount += amt;
      existing.uniqueTTs.add((tx.ttNumber || tx.ttId || '').toUpperCase());

      const plName = tx.description || tx.plaza || 'Standard Plaza';
      existing.plazaHits.set(plName, (existing.plazaHits.get(plName) || 0) + amt);

      monthAgg.set(mKey, existing);
    });

    const monthlyReport = Array.from(monthAgg.values()).map(m => {
      let topPlaza = '—';
      let topAmt = 0;
      m.plazaHits.forEach((amt, name) => {
        if (amt > topAmt) {
          topAmt = amt;
          topPlaza = `${name} (₹${amt.toLocaleString('en-IN')})`;
        }
      });
      return {
        monthKey: m.monthKey,
        monthLabel: m.monthLabel,
        totalTransactions: m.totalTransactions,
        activeVehicles: m.uniqueTTs.size,
        totalAmount: m.totalAmount,
        dailyAverage: Math.round(m.totalAmount / 30),
        topPlaza
      };
    }).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    // 3. COMPANY-WISE TOLL REPORT
    const companyAgg = new Map();
    const totalFleetToll = filteredTxs.reduce((sum, tx) => sum + Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0)), 0);

    filteredTxs.forEach(tx => {
      const ttKey = (tx.ttNumber || tx.ttId || '').toUpperCase().trim();
      const compInfo = ttMap.get(ttKey);
      const company = compInfo?.companyName || tx.company || 'OMM MAA LOGIVENTURES PVT LTD';
      const subCompany = compInfo?.subCompanyName || 'OMLV - BPCL-PARADEEP';
      const groupKey = `${company}__${subCompany}`;

      const existing = companyAgg.get(groupKey) || {
        companyName: company,
        subCompanyName: subCompany,
        uniqueVehicles: new Set(),
        totalTransactions: 0,
        totalAmount: 0
      };

      const amt = Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0));
      existing.totalTransactions += 1;
      existing.totalAmount += amt;
      if (ttKey) existing.uniqueVehicles.add(ttKey);

      companyAgg.set(groupKey, existing);
    });

    const companyWiseReport = Array.from(companyAgg.values()).map(c => ({
      companyName: c.companyName,
      subCompanyName: c.subCompanyName,
      vehicleCount: c.uniqueVehicles.size,
      totalTransactions: c.totalTransactions,
      totalAmount: c.totalAmount,
      percentageOfTotal: totalFleetToll > 0 ? Number(((c.totalAmount / totalFleetToll) * 100).toFixed(1)) : 0
    })).sort((a, b) => b.totalAmount - a.totalAmount);

    // 4. TOLL AMOUNT BY VEHICLE (RANKING / VEHICLE BREAKDOWN)
    const tollByVehicleReport = ttWiseReport.map((v, idx) => ({
      rank: idx + 1,
      ttNumber: v.ttNo,
      company: v.subCompanyName || v.companyName,
      totalAmount: v.totalAmount,
      transactionsCount: v.totalTransactions,
      avgPerTransaction: v.avgPerPass,
      percentageShare: totalFleetToll > 0 ? Number(((v.totalAmount / totalFleetToll) * 100).toFixed(1)) : 0,
      lastPlazaCrossed: v.lastPlaza,
      lastDate: v.lastDate
    }));

    // 5. TOLL PLAZA-WISE REPORT
    const plazaAgg = new Map();
    filteredTxs.forEach(tx => {
      const plName = (tx.description || tx.plaza || tx.plazaName || 'Panikoili Toll Plaza').trim();
      const existing = plazaAgg.get(plName) || {
        plazaName: plName,
        totalHits: 0,
        totalAmount: 0,
        uniqueTTs: new Set(),
        lastCrossedAt: ''
      };

      const amt = Number(tx.debitAmount !== undefined ? tx.debitAmount : (tx.amount || 0));
      existing.totalHits += 1;
      existing.totalAmount += amt;
      if (tx.ttNumber) existing.uniqueTTs.add(tx.ttNumber.toUpperCase());
      if (!existing.lastCrossedAt || new Date(tx.dateTime || tx.date) > new Date(existing.lastCrossedAt)) {
        existing.lastCrossedAt = tx.dateTime || tx.date;
      }

      plazaAgg.set(plName, existing);
    });

    const plazaWiseReport = Array.from(plazaAgg.values()).map(p => ({
      plazaName: p.plazaName,
      location: p.plazaName.includes('NH') ? p.plazaName.slice(p.plazaName.indexOf('NH')) : 'NH-16 / NH-53 Corridor',
      totalHits: p.totalHits,
      totalAmount: p.totalAmount,
      averageTollFee: p.totalHits > 0 ? Math.round(p.totalAmount / p.totalHits) : 0,
      uniqueTTsCount: p.uniqueTTs.size,
      lastCrossedAt: p.lastCrossedAt || '—'
    })).sort((a, b) => b.totalHits - a.totalHits);

    // 6. DUPLICATE / INVALID TRANSACTIONS REPORT
    // Group transactions by TT and detect double debits within 30 minutes
    const duplicateList = [];
    const sortedTxsByTT = [...filteredTxs].sort((a, b) => {
      const ttCompare = (a.ttNumber || '').localeCompare(b.ttNumber || '');
      if (ttCompare !== 0) return ttCompare;
      return new Date(a.dateTime || a.date) - new Date(b.dateTime || b.date);
    });

    for (let i = 0; i < sortedTxsByTT.length; i++) {
      const cur = sortedTxsByTT[i];
      const curAmt = Number(cur.debitAmount !== undefined ? cur.debitAmount : (cur.amount || 0));
      const curDate = new Date(cur.dateTime || cur.date);

      // Check abnormal or zero amount
      if (curAmt <= 0) {
        duplicateList.push({
          id: cur.id,
          ttNumber: cur.ttNumber || 'N/A',
          plazaName: cur.description || cur.plaza || 'N/A',
          transactionDate: cur.dateTime || cur.date || 'N/A',
          secondaryDate: '—',
          timeDiffMins: 'N/A',
          amount: curAmt,
          issueType: 'Zero / Invalid Debit Amount',
          disputeEligible: true,
          status: cur.status === 'Refund Claimed' ? 'Refund Claimed' : 'Action Required'
        });
        continue;
      }

      if (curAmt > 1500) {
        duplicateList.push({
          id: cur.id,
          ttNumber: cur.ttNumber || 'N/A',
          plazaName: cur.description || cur.plaza || 'N/A',
          transactionDate: cur.dateTime || cur.date || 'N/A',
          secondaryDate: '—',
          timeDiffMins: 'N/A',
          amount: curAmt,
          issueType: 'Abnormal Toll Fee (> ₹1,500)',
          disputeEligible: true,
          status: cur.status === 'Refund Claimed' ? 'Refund Claimed' : 'Needs Verification'
        });
      }

      // Check duplicate deduction with previous transaction of same TT
      if (i > 0) {
        const prev = sortedTxsByTT[i - 1];
        if (
          (prev.ttNumber || '').toUpperCase().trim() === (cur.ttNumber || '').toUpperCase().trim() &&
          (prev.description || prev.plaza || '').toLowerCase().trim() === (cur.description || cur.plaza || '').toLowerCase().trim()
        ) {
          const prevDate = new Date(prev.dateTime || prev.date);
          const diffMins = Math.round(Math.abs(curDate.getTime() - prevDate.getTime()) / (1000 * 60));
          if (diffMins <= 30 && !isNaN(diffMins)) {
            duplicateList.push({
              id: cur.id,
              ttNumber: cur.ttNumber,
              plazaName: cur.description || cur.plaza,
              transactionDate: cur.dateTime || cur.date,
              secondaryDate: prev.dateTime || prev.date,
              timeDiffMins: `${diffMins} mins`,
              amount: curAmt,
              issueType: `Double RFID FASTag Deduction (${diffMins} min interval)`,
              disputeEligible: true,
              status: cur.status === 'Refund Claimed' ? 'Refund Claimed' : 'Eligible for NHAI Refund Claim'
            });
          }
        }
      }
    }

    const summary = {
      totalOutflow: totalFleetToll,
      totalTransactions: filteredTxs.length,
      activePlazas: plazaAgg.size,
      activeTTs: ttAgg.size,
      duplicateCount: duplicateList.length,
      duplicateAmount: duplicateList.reduce((sum, d) => sum + Number(d.amount || 0), 0)
    };

    return {
      summary,
      ttWiseReport,
      monthlyReport,
      companyWiseReport,
      tollByVehicleReport,
      plazaWiseReport,
      duplicateInvalidReport: duplicateList
    };
  },

  seedDefaultTollData: async () => {
    const defaultTxList = [
      { ttNumber: 'OD05Y4777', dateTime: '2026-10-18 09:14', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05Y4777', dateTime: '2026-10-18 09:26', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', isDuplicate: true, duplicateReason: 'Double RFID deduction within 12 mins', status: 'Flagged Duplicate' },
      { ttNumber: 'OD05Y4777', dateTime: '2026-10-17 14:05', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05T1477', dateTime: '2026-10-18 11:20', description: 'Sergarh Toll Plaza (NH-16)', debitAmount: 410, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05T1477', dateTime: '2026-10-16 08:45', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05L5677', dateTime: '2026-10-18 07:30', description: 'Pipili Toll Plaza (NH-316)', debitAmount: 175, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05L5677', dateTime: '2026-10-17 18:12', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05L5677', dateTime: '2026-10-15 13:50', description: 'Chandikhole Toll Plaza (NH-53)', debitAmount: 320, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05M2977', dateTime: '2026-10-18 15:40', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 1850, company: 'OMM MAA LOGIVENTURES PVT LTD', isDuplicate: true, duplicateReason: 'Abnormal Toll Fee (> ₹1,500)', status: 'Needs Verification' },
      { ttNumber: 'OD05M2977', dateTime: '2026-10-16 19:22', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AM5677', dateTime: '2026-10-18 06:10', description: 'Sergarh Toll Plaza (NH-16)', debitAmount: 410, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AM5677', dateTime: '2026-10-16 21:05', description: 'Chandikhole Toll Plaza (NH-53)', debitAmount: 320, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05M6577', dateTime: '2026-10-18 10:15', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05M6577', dateTime: '2026-10-17 12:40', description: 'Pipili Toll Plaza (NH-316)', debitAmount: 175, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AM6577', dateTime: '2026-10-18 16:55', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AM6577', dateTime: '2026-10-15 08:30', description: 'Sergarh Toll Plaza (NH-16)', debitAmount: 410, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05T1377', dateTime: '2026-10-17 11:25', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05BK4077', dateTime: '2026-10-18 13:00', description: 'Chandikhole Toll Plaza (NH-53)', debitAmount: 320, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05BK4077', dateTime: '2026-10-16 16:45', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05BK3477', dateTime: '2026-10-17 07:15', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AV2977', dateTime: '2026-10-18 14:10', description: 'Sergarh Toll Plaza (NH-16)', debitAmount: 410, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AV2977', dateTime: '2026-10-17 22:30', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AV9277', dateTime: '2026-10-18 08:50', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05S1177', dateTime: '2026-10-18 12:15', description: 'Pipili Toll Plaza (NH-316)', debitAmount: 175, company: 'OMM MAA TRANSPORT', status: 'Debited' },
      { ttNumber: 'OD05S1177', dateTime: '2026-10-16 15:35', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA TRANSPORT', status: 'Debited' },
      { ttNumber: 'OD05Y4777', dateTime: '2026-09-24 10:15', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05L5677', dateTime: '2026-09-22 17:30', description: 'Manguli Toll Plaza (NH-16)', debitAmount: 260, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05AV2977', dateTime: '2026-09-28 11:45', description: 'Sergarh Toll Plaza (NH-16)', debitAmount: 410, company: 'OMM MAA LOGIVENTURES PVT LTD', status: 'Debited' },
      { ttNumber: 'OD05S1177', dateTime: '2026-09-20 09:00', description: 'Panikoili Toll Plaza (NH-16)', debitAmount: 385, company: 'OMM MAA TRANSPORT', status: 'Debited' }
    ];

    for (const tx of defaultTxList) {
      await dbHelper.create('tollTransactions', {
        ...tx,
        date: tx.dateTime,
        plaza: tx.description,
        amount: tx.debitAmount,
        createdAt: new Date(tx.dateTime.replace(' ', 'T')).toISOString()
      }, undefined, { silent: true });
    }
  }
};
