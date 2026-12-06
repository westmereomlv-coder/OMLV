import { dbHelper } from './dbHelper.js';
import * as XLSX from 'xlsx';

export const DRIVER_REMUNERATION_MODES = {
  TEN_PERCENT_FREIGHT: '10_PERCENT_FREIGHT',
  TRIP_WISE: 'TRIP_WISE',
  TRIP_PLUS_FIXED: 'TRIP_PLUS_FIXED',
  CUSTOM: 'CUSTOM'
};

export const DEFAULT_MONTHLY_FREIGHT_SHEET = [];

export const freightService = {
  listRates: async (filters = {}, includeInactive = false) => {
    const list = await dbHelper.list('freightRates', filters);
    if (includeInactive) return list;
    return list.filter(r => r.isActive !== false);
  },

  getRate: async (id) => {
    return dbHelper.get('freightRates', id);
  },

  createRate: async (rateData) => {
    const {
      companyName,
      subCompanyName,
      routeFrom = 'Terminal',
      routeTo = 'Anywhere',
      capacityKL = 20,
      distanceSlab = 'ABOVE 30KM',
      minDistance = 31,
      maxDistance = 99999,
      rate = null,
      rtkm = 100,
      formulaType = 'RATE_X_KL_X_RTKM',
      effectiveFrom = '',
      effectiveTo = ''
    } = rateData;

    if (!companyName) throw new Error('Company is required for freight rate');
    if (!subCompanyName) throw new Error('Sub-company is required for freight rate');

    const cleanRate = rate !== null && rate !== '' && !isNaN(Number(rate)) ? Number(rate) : null;
    const cleanKL = capacityKL ? Number(capacityKL) : null;
    const cleanRTKM = Number(rtkm) || 0;

    // Calculate freight amount if rate and inputs exist
    let freightAmount = null;
    if (cleanRate !== null) {
      if (formulaType === 'RATE_X_KL_X_RTKM' && cleanKL) {
        freightAmount = Number((cleanRate * cleanKL * cleanRTKM).toFixed(2));
      } else if (formulaType === 'RATE_X_KL' && cleanKL) {
        freightAmount = Number((cleanRate * cleanKL).toFixed(2));
      } else if (formulaType === 'RATE_X_RTKM') {
        freightAmount = Number((cleanRate * cleanRTKM).toFixed(2));
      }
    }

    return dbHelper.create('freightRates', {
      companyName,
      subCompanyName,
      routeFrom,
      routeTo,
      capacityKL: cleanKL,
      distanceSlab,
      minDistance: Number(minDistance) || 0,
      maxDistance: Number(maxDistance) || 99999,
      rate: cleanRate,
      rtkm: cleanRTKM,
      formulaType,
      freightAmount,
      effectiveFrom,
      effectiveTo,
      isActive: true
    });
  },

  updateRate: async (id, updates) => {
    if (!id) throw new Error('Rate ID required');

    // Recalculate freight amount if rate or parameters updated
    if (updates.rate !== undefined || updates.capacityKL !== undefined || updates.rtkm !== undefined) {
      const existing = await freightService.getRate(id);
      const merged = { ...existing, ...updates };
      const rate = merged.rate !== null && !isNaN(Number(merged.rate)) ? Number(merged.rate) : null;
      const kl = merged.capacityKL ? Number(merged.capacityKL) : null;
      const rtkm = Number(merged.rtkm) || 0;
      let freightAmount = null;

      if (rate !== null) {
        if (merged.formulaType === 'RATE_X_KL_X_RTKM' && kl) {
          freightAmount = Number((rate * kl * rtkm).toFixed(2));
        } else if (merged.formulaType === 'RATE_X_KL' && kl) {
          freightAmount = Number((rate * kl).toFixed(2));
        } else if (merged.formulaType === 'RATE_X_RTKM') {
          freightAmount = Number((rate * rtkm).toFixed(2));
        }
      }
      updates.freightAmount = freightAmount;
    }

    return dbHelper.update('freightRates', id, updates);
  },

  deleteRate: async (id, soft = true) => {
    return dbHelper.delete('freightRates', id, soft);
  },

  // Reliance Freight Master helpers
  listRelianceRates: async (filters = {}, includeInactive = false) => {
    const all = await freightService.listRates(filters, includeInactive);
    return all.filter(r =>
      r.isRelianceRate === true ||
      (r.companyName || r.company || '').toUpperCase().includes('RELIANCE') ||
      (r.subCompanyName || r.subCompany || '').toUpperCase().includes('RELIANCE')
    );
  },

  listNonRelianceRates: async (filters = {}, includeInactive = false) => {
    const all = await freightService.listRates(filters, includeInactive);
    return all.filter(r =>
      r.isRelianceRate !== true &&
      !(r.companyName || r.company || '').toUpperCase().includes('RELIANCE') &&
      !(r.subCompanyName || r.subCompany || '').toUpperCase().includes('RELIANCE')
    );
  },

  createRelianceRate: async (data) => {
    const {
      company = 'OMT',
      subCompany = 'Reliance',
      distanceSlab = 'ABOVE 60KM',
      routeFrom = '',
      routeTo = '',
      capacity = 20,
      capacityKL = null,
      rate = 0,
      formulaType = '',
      notes = ''
    } = data;

    const kl = Number(capacityKL || capacity) || 20;
    const r = Number(rate) || 0;
    const cleanFrom = String(routeFrom || '').trim().toUpperCase();
    const cleanTo = String(routeTo || '').trim().toUpperCase();
    const isBelow60Anywhere = distanceSlab.toUpperCase().includes('BELOW') && cleanTo === 'ANYWHERE';
    const resolvedFormula = formulaType || (isBelow60Anywhere ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM');
    const freightAmount = Number((r * kl).toFixed(2));

    return dbHelper.create('freightRates', {
      isRelianceRate: true,
      companyName: company,
      company: company,
      subCompanyName: subCompany,
      subCompany: subCompany,
      distanceSlab,
      routeFrom: cleanFrom,
      routeTo: cleanTo,
      capacityKL: kl,
      capacity: kl,
      rate: r,
      freightAmount,
      formulaType: resolvedFormula,
      notes,
      isActive: true,
      createdAt: new Date().toISOString()
    });
  },

  // --- REUSABLE PRECISION FREIGHT CALCULATION ENGINE ---
  calculateFreight: (rateConfig, input = {}) => {
    if (!rateConfig) {
      return { error: 'No rate configuration provided', isCalculated: false };
    }

    const { rate, formulaType, distanceSlab } = rateConfig;

    if (rate === null || rate === undefined || isNaN(Number(rate))) {
      return {
        isCalculated: false,
        status: 'Not configured',
        message: 'Rate value is blank or unconfigured in master data.'
      };
    }

    const kl = Number(input.kl !== undefined ? input.kl : rateConfig.capacityKL) || 0;
    const rtkm = Number(input.rtkm !== undefined ? input.rtkm : rateConfig.rtkm) || 0;
    const cleanRate = Number(rate);

    let freightAmount = 0;
    let formulaStr = '';

    if (formulaType === 'RATE_X_KL_X_RTKM') {
      freightAmount = cleanRate * kl * rtkm;
      formulaStr = `${cleanRate} × ${kl} KL × ${rtkm} RTKM = ₹${freightAmount.toFixed(2)}`;
    } else if (formulaType === 'RATE_X_KL') {
      freightAmount = cleanRate * kl;
      formulaStr = `${cleanRate} × ${kl} KL = ₹${freightAmount.toFixed(2)}`;
    } else if (formulaType === 'RATE_X_RTKM') {
      freightAmount = cleanRate * rtkm;
      formulaStr = `${cleanRate} × ${rtkm} RTKM = ₹${freightAmount.toFixed(2)}`;
    } else {
      freightAmount = cleanRate * kl * (rtkm || 1);
      formulaStr = `Custom: ${cleanRate} × ${kl} = ₹${freightAmount.toFixed(2)}`;
    }

    return {
      isCalculated: true,
      rate: cleanRate,
      capacityKL: kl,
      rtkm,
      distanceSlab,
      formulaType,
      formulaStr,
      rawAmount: freightAmount,
      formattedAmount: `₹${freightAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      numericAmount: Number(freightAmount.toFixed(2))
    };
  },

  // --- DRIVER REMUNERATION ENGINE (4 MODES) ---
  calculateDriverRemuneration: ({
    mode = DRIVER_REMUNERATION_MODES.TEN_PERCENT_FREIGHT,
    freight = 0,
    percentage = 10,
    noOfTrips = 0,
    tripRate = 1000,
    tripsList = [],
    kmRate = 3.5,
    fixedBase = 8000,
    customAmount = 0
  } = {}) => {
    const cleanFreight = Number(freight) || 0;
    const cleanTrips = Number(noOfTrips) || 0;
    const cleanPercent = Number(percentage) || 10;

    let salary = 0;
    let formula = '';
    let breakdown = [];

    switch (mode) {
      case DRIVER_REMUNERATION_MODES.TEN_PERCENT_FREIGHT: {
        salary = Number((cleanFreight * (cleanPercent / 100)).toFixed(2));
        formula = `${cleanPercent}% of Freight ₹${cleanFreight.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
        breakdown = [
          { label: 'Gross Freight Invoiced', value: `₹ ${cleanFreight.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
          { label: 'Driver Remuneration Share', value: `${cleanPercent}%` },
          { label: 'Payable Salary', value: `₹ ${salary.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` }
        ];
        break;
      }

      case DRIVER_REMUNERATION_MODES.TRIP_WISE: {
        if (Array.isArray(tripsList) && tripsList.length > 0) {
          let totalTripPay = 0;
          breakdown = tripsList.map((t, idx) => {
            const km = Number(t.km || t.rtkm || 0);
            let payout = 0;
            let tier = '';
            if (km <= 100) {
              payout = 500;
              tier = 'Short (≤ 100 KM)';
            } else if (km <= 250) {
              payout = 800;
              tier = 'Medium (101 - 250 KM)';
            } else if (km <= 500) {
              payout = 1400;
              tier = 'Long (251 - 500 KM)';
            } else {
              payout = Math.round(km * kmRate);
              tier = `Extended (> 500 KM @ ₹${kmRate}/km)`;
            }
            totalTripPay += payout;
            return {
              tripIndex: idx + 1,
              destination: t.destination || `Route Trip #${idx + 1}`,
              km,
              tier,
              payout
            };
          });
          salary = totalTripPay;
          formula = `${tripsList.length} varied-km trips = ₹${salary.toLocaleString('en-IN')}`;
        } else {
          const ratePerTrip = Number(tripRate) || 1000;
          salary = cleanTrips * ratePerTrip;
          formula = `${cleanTrips} Trips × ₹${ratePerTrip.toLocaleString('en-IN')} / trip`;
          breakdown = [
            { label: 'Completed Trips', value: cleanTrips },
            { label: 'Rate Per Trip', value: `₹ ${ratePerTrip}` },
            { label: 'Total Trip Earning', value: `₹ ${salary.toLocaleString('en-IN')}` }
          ];
        }
        break;
      }

      case DRIVER_REMUNERATION_MODES.TRIP_PLUS_FIXED: {
        const base = Number(fixedBase) || 8000;
        const ratePerTrip = Number(tripRate) || 600;
        const tripComponent = cleanTrips * ratePerTrip;
        salary = base + tripComponent;
        formula = `Fixed Base ₹${base.toLocaleString('en-IN')} + (${cleanTrips} Trips × ₹${ratePerTrip})`;
        breakdown = [
          { label: 'Fixed Monthly Retainer', value: `₹ ${base.toLocaleString('en-IN')}` },
          { label: `Trip Incentive (${cleanTrips} @ ₹${ratePerTrip})`, value: `₹ ${tripComponent.toLocaleString('en-IN')}` },
          { label: 'Total Compensation', value: `₹ ${salary.toLocaleString('en-IN')}` }
        ];
        break;
      }

      case DRIVER_REMUNERATION_MODES.CUSTOM:
      default: {
        salary = Number(customAmount) || 0;
        formula = `Admin Set Custom Amount: ₹${salary.toLocaleString('en-IN')}`;
        breakdown = [
          { label: 'Admin Discretionary Remuneration', value: `₹ ${salary.toLocaleString('en-IN')}` }
        ];
        break;
      }
    }

    return {
      mode,
      modeLabel: mode === DRIVER_REMUNERATION_MODES.TEN_PERCENT_FREIGHT ? '10% of Freight'
        : mode === DRIVER_REMUNERATION_MODES.TRIP_WISE ? 'Trip-wise'
        : mode === DRIVER_REMUNERATION_MODES.TRIP_PLUS_FIXED ? 'Trip + Fixed Base'
        : 'Custom Admin Rule',
      salary: Number(salary.toFixed(2)),
      formula,
      breakdown
    };
  },

  // --- CLIENT MONTHLY FREIGHT & VEHICLE P&L SHEET ---
  listMonthlyFreightSheet: async (filters = {}) => {
    const list = await dbHelper.list('monthlyFreightSheets', filters);
    return list || [];
  },

  saveMonthlyFreightSheetRow: async (row) => {
    const freight = Number(row.freight) || 0;
    const shortage = Number(row.shortage) || 0;
    const hsd = Number(row.hsd) || 0;
    const cashAdvance = Number(row.cashAdvance) || 0;
    const fooding = Number(row.fooding) || 0;
    const tripExp = Number(row.tripExp) || 0;
    const credit = Number(row.credit) || 0;
    const noOfTrips = Number(row.noOfTrips) || 0;

    // Auto HSD ratio %
    const hsdRatio = freight > 0 ? Number(((hsd / freight) * 100).toFixed(2)) : 0;

    // Recalculate salary if remunerationMode is present
    let driverSalary = Number(row.driverSalary);
    if (isNaN(driverSalary) || row.recalculateSalary) {
      const remResult = freightService.calculateDriverRemuneration({
        mode: row.remunerationMode || DRIVER_REMUNERATION_MODES.TEN_PERCENT_FREIGHT,
        freight,
        noOfTrips,
        tripRate: row.tripRate || 1000,
        fixedBase: row.fixedBase || 8000,
        customAmount: row.customAmount || 0
      });
      driverSalary = remResult.salary;
    }

    // Profit = Freight - Total Expenditures
    const totalExp = shortage + hsd + cashAdvance + fooding + tripExp + driverSalary;
    const profit = Number((freight - totalExp).toFixed(2));

    const payload = {
      ...row,
      freight,
      shortage,
      hsd,
      hsdRatio,
      cashAdvance,
      fooding,
      tripExp,
      driverSalary,
      credit,
      profit
    };

    if (row.id) {
      return dbHelper.update('monthlyFreightSheets', row.id, payload);
    }
    return dbHelper.create('monthlyFreightSheets', payload);
  },

  resetMonthlyFreightSheet: async () => {
    const existing = await dbHelper.list('monthlyFreightSheets');
    for (const item of existing) {
      await dbHelper.delete('monthlyFreightSheets', item.id, false);
    }
    for (const item of DEFAULT_MONTHLY_FREIGHT_SHEET) {
      await dbHelper.create('monthlyFreightSheets', item);
    }
    return dbHelper.list('monthlyFreightSheets');
  },

  // Export exact grouped 2-tier header Excel matching Image 1
  exportMonthlyFreightSheetExcel: (rows = [], fileName = 'OMLV_Monthly_Freight_Expenditure_Sheet.xlsx') => {
    if (!rows || rows.length === 0) {
      alert('No freight sheet data available to export.');
      return;
    }

    // Two-tier header matching client spreadsheet:
    // Row 0: INCOME (cols B to G: idx 1 to 6) | EXPENDITURE (cols H to P: idx 7 to 15)
    const headerRow1 = [
      '',
      'INCOME', '', '', '', '', '',
      'EXPENDITURE', '', '', '', '', '', '', '', ''
    ];

    const headerRow2 = [
      'SL NO',
      'TT NO',
      'ENGAGED IN',
      'NO OF TRIP',
      'RTKM',
      'FREIGHT (₹)',
      'KL',
      'SHORTAGE (₹)',
      'HSD (₹)',
      'HSD RATIO (%)',
      'CASH ADVANCE (₹)',
      'FOODING (₹)',
      'TRIP EXP (₹)',
      'DRIVER SALARY (₹)',
      'CREDIT (₹)',
      'PROFIT (₹)'
    ];

    let totalTrips = 0;
    let totalRTKM = 0;
    let totalFreight = 0;
    let totalShortage = 0;
    let totalHSD = 0;
    let totalCashAdv = 0;
    let totalFooding = 0;
    let totalTripExp = 0;
    let totalSalary = 0;
    let totalCredit = 0;
    let totalProfit = 0;

    const dataRows = rows.map((r, i) => {
      const trips = Number(r.noOfTrips) || 0;
      const rtkm = Number(r.rtkm) || 0;
      const freight = Number(r.freight) || 0;
      const shortage = Number(r.shortage) || 0;
      const hsd = Number(r.hsd) || 0;
      const cashAdv = Number(r.cashAdvance) || 0;
      const fooding = Number(r.fooding) || 0;
      const tripExp = Number(r.tripExp) || 0;
      const salary = Number(r.driverSalary) || 0;
      const credit = Number(r.credit) || 0;
      const profit = Number(r.profit) || 0;

      totalTrips += trips;
      totalRTKM += rtkm;
      totalFreight += freight;
      totalShortage += shortage;
      totalHSD += hsd;
      totalCashAdv += cashAdv;
      totalFooding += fooding;
      totalTripExp += tripExp;
      totalSalary += salary;
      totalCredit += credit;
      totalProfit += profit;

      return [
        r.slNo || i + 1,
        r.ttNo || '',
        r.engagedIn || 'OMLV',
        trips,
        rtkm,
        freight,
        r.kl || '',
        shortage,
        hsd,
        r.hsdRatio || (freight > 0 ? Number(((hsd / freight) * 100).toFixed(2)) : 0),
        cashAdv,
        fooding,
        tripExp,
        salary,
        credit,
        profit
      ];
    });

    const avgHsdRatio = totalFreight > 0 ? Number(((totalHSD / totalFreight) * 100).toFixed(2)) : 0;

    const summaryRow = [
      'TOTAL FLEET',
      `${rows.length} Vehicles`,
      '',
      totalTrips,
      totalRTKM,
      Number(totalFreight.toFixed(2)),
      '',
      Number(totalShortage.toFixed(2)),
      Number(totalHSD.toFixed(2)),
      avgHsdRatio,
      Number(totalCashAdv.toFixed(2)),
      Number(totalFooding.toFixed(2)),
      Number(totalTripExp.toFixed(2)),
      Number(totalSalary.toFixed(2)),
      Number(totalCredit.toFixed(2)),
      Number(totalProfit.toFixed(2))
    ];

    const profitHighlightRow = [
      'GRAND PROFIT',
      `₹ ${Number(totalProfit.toFixed(2)).toLocaleString('en-IN')}`,
      '', '', '', '', '', '', '', '', '', '', '', '', '', ''
    ];

    const worksheetData = [
      headerRow1,
      headerRow2,
      ...dataRows,
      summaryRow,
      profitHighlightRow
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

    // Merge ranges for INCOME (col 1 to 6) and EXPENDITURE (col 7 to 15)
    worksheet['!merges'] = [
      { s: { r: 0, c: 1 }, e: { r: 0, c: 6 } },
      { s: { r: 0, c: 7 }, e: { r: 0, c: 15 } },
      { s: { r: worksheetData.length - 1, c: 1 }, e: { r: worksheetData.length - 1, c: 15 } }
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Freight Master P&L');
    XLSX.writeFile(workbook, fileName);
  }
};
