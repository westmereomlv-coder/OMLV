import { dbHelper } from './dbHelper.js';
import { freightService } from './freightService.js';

export const dashboardService = {
  getDashboardMetrics: async () => {
    try {
      const [
        allTTs,
        allCompanies,
        allPlants,
        allROs,
        allVendors,
        allLedgers,
        allRates,
        tollTxns,
        ttLoadings,
        payments,
        driverExps,
        pumpDisps,
        emis,
        tyreExps,
        batteryExps,
        officeExps,
        rtoFines,
        taxes,
        paperwork,
        mdDrawings,
        disbs,
        freightSheet
      ] = await Promise.all([
        dbHelper.list('tts'),
        dbHelper.list('companies'),
        dbHelper.list('plants'),
        dbHelper.list('ros'),
        dbHelper.list('vendors'),
        dbHelper.list('ledgers'),
        dbHelper.list('freightRates'),
        dbHelper.list('tollTransactions'),
        dbHelper.list('ttLoadings'),
        dbHelper.list('paymentsReceived'),
        dbHelper.list('driverExpenses'),
        dbHelper.list('pumpFuelDispatches'),
        dbHelper.list('emis'),
        dbHelper.list('tyreExpenses'),
        dbHelper.list('batteryExpenses'),
        dbHelper.list('page_office_expenses'),
        dbHelper.list('page_rto_fines'),
        dbHelper.list('page_commercial_taxes'),
        dbHelper.list('page_statutory_paperwork'),
        dbHelper.list('page_managing_director_drawings'),
        dbHelper.list('vendorDisbursements'),
        freightService.listMonthlyFreightSheet().catch(() => [])
      ]);

      const activeTTs = (allTTs || []).filter(t => t.status === 'Active' && t.isActive !== false);
      const soldTTs = (allTTs || []).filter(t => t.status === 'Sold');
      const scrapTTs = (allTTs || []).filter(t => t.status === 'Scrap');

      // Calculate total capacity
      const totalCapacityKL = activeTTs.reduce((sum, t) => sum + (Number(t.capacityKL) || 0), 0);

      // Toll expenses sum
      const totalTollAmount = (tollTxns || []).reduce((sum, t) => sum + (Number(t.debitAmount || t.amount) || 0), 0);

      // TT Loading & Shortage Metrics
      const inTransitLoadings = (ttLoadings || []).filter(l => l.status === 'In Transit' || !l.shortageBooked);
      const completedLoadings = (ttLoadings || []).filter(l => l.shortageBooked || l.status === 'Delivered' || l.status?.includes('Trip Ended') || l.status?.includes('Completed'));
      const totalFreightRevenue = (ttLoadings || []).reduce((sum, l) => sum + (Number(l.estimatedFreight) || 0) + (Number(l.supplyTrip?.supplyEstimatedFreight) || 0), 0);
      const totalShortageLoss = (ttLoadings || []).reduce((sum, l) => sum + (Number(l.shortageDetails?.totalLossAmt) || 0), 0);

      // Financial calculations from real database entries & Freight Master
      const freightMasterTotal = (freightSheet || []).reduce((sum, r) => sum + (Number(r.freight) || 0), 0);
      const paymentsTotal = (payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const totalReceived = freightMasterTotal > 0 ? freightMasterTotal : paymentsTotal;
      const fuelExpense = (pumpDisps || []).reduce((sum, p) => sum + (Number(p.totalAmount || p.amount) || 0), 0);
      const driverExpense = (driverExps || []).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const emiExpense = (emis || []).reduce((sum, e) => sum + (Number(e.emiAmount || e.amount) || 0), 0);
      const vehicleExpense = (tyreExps || []).reduce((sum, t) => sum + (Number(t.amount) || 0), 0) + (batteryExps || []).reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
      const adminExpense = (officeExps || []).reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
      const finesExpense = (rtoFines || []).reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
      const taxExpense = (taxes || []).reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
      const paperworkExpense = (paperwork || []).reduce((sum, pw) => sum + (Number(pw.amount) || 0), 0);
      const personalExpense = (mdDrawings || []).reduce((sum, md) => sum + (Number(md.amount) || 0), 0);

      const roCount = (allROs || []).length;

      return {
        fleet: {
          total: (allTTs || []).length,
          active: activeTTs.length,
          sold: soldTTs.length,
          scrap: scrapTTs.length,
          totalCapacityKL
        },
        masters: {
          companies: (allCompanies || []).length,
          plants: (allPlants || []).length,
          retailOutlets: roCount,
          vendors: (allVendors || []).length,
          ledgers: (allLedgers || []).length,
          freightRates: (allRates || []).length
        },
        tolls: {
          count: (tollTxns || []).length,
          totalAmount: totalTollAmount
        },
        loadings: {
          total: (ttLoadings || []).length,
          inTransit: inTransitLoadings.length,
          completed: completedLoadings.length,
          totalFreightRevenue,
          totalShortageLoss
        },
        loadingsList: ttLoadings || [],
        accounts: {
          totalReceived,
          paymentsList: payments || [],
          freightSheetList: freightSheet || [],
          netPayableOutstanding: 0
        },
        expenses: {
          fuel: fuelExpense,
          driver: driverExpense,
          toll: totalTollAmount,
          finance: emiExpense,
          vehicle: vehicleExpense,
          admin: adminExpense,
          fines: finesExpense,
          tax: taxExpense,
          paperwork: paperworkExpense,
          personal: personalExpense
        },
        recentTTs: (allTTs || []).slice(0, 5)
      };
    } catch (err) {
      console.warn('[dashboardService] Error aggregating metrics:', err);
      return {
        fleet: { total: 0, active: 0, sold: 0, scrap: 0, totalCapacityKL: 0 },
        masters: { companies: 0, plants: 0, retailOutlets: 0, vendors: 0, ledgers: 0, freightRates: 0 },
        tolls: { count: 0, totalAmount: 0 },
        loadings: { total: 0, inTransit: 0, completed: 0, totalFreightRevenue: 0, totalShortageLoss: 0 },
        loadingsList: [],
        accounts: { totalReceived: 0, netPayableOutstanding: 0 },
        expenses: { fuel: 0, driver: 0, toll: 0, finance: 0, vehicle: 0, admin: 0, fines: 0, tax: 0, paperwork: 0, personal: 0 },
        recentTTs: []
      };
    }
  }
};
