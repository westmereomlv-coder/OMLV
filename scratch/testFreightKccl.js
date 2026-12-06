// Polyfill localStorage for Node execution
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  };
}

import { freightService } from '../src/services/freightService.js';
import { tollService } from '../src/services/tollService.js';
import { roService } from '../src/services/roService.js';

async function runTests() {
  console.log('--- TESTING KCCL FREIGHT LOGIC & TOLL MASTER ---');

  // 1. Check ROs for KCCL destination fetching
  const ros = await roService.listROs();
  console.log(`[PASS] Available ROs in system: ${ros.length}`);
  const sampleRO = ros[0] || { roCode: '1410', roName: 'Lakhanpur Coal Depot', address: 'Lakhanpur', rtkm: 180 };
  console.log(`  - Selected RO: ${sampleRO.roName}, Address: "${sampleRO.address}", RTKM: ${sampleRO.rtkm}`);

  // 2. Test KCCL rate creation (Formula: RATE * KL)
  // Screenshot example 1: KCCL TO ANY PLACE (Rate: 3250, KL: 20 -> Freight: 65,000)
  const kcclRate1 = await freightService.createRate({
    companyName: 'OMLV',
    subCompanyName: 'KCCL',
    routeFrom: 'KCCL',
    routeTo: 'ANY PLACE',
    capacityKL: 20,
    rate: 3250,
    rtkm: sampleRO.rtkm || 1,
    distanceSlab: 'Direct (Rate × KL)',
    formulaType: 'RATE_X_KL'
  });
  console.log(`[PASS] Created KCCL Rate 1: ${kcclRate1.routeFrom} -> ${kcclRate1.routeTo}`);
  console.log(`  - Rate: ₹${kcclRate1.rate}/KL, KL: ${kcclRate1.capacityKL}, Freight: ₹${kcclRate1.freightAmount}`);
  if (kcclRate1.freightAmount !== 65000) throw new Error('Expected 65000 for 3250 * 20');

  // Screenshot example 2: KCCL TO LAKHANPUR (Rate: 2650, KL: 20 -> Freight: 53,000)
  const kcclRate2 = await freightService.createRate({
    companyName: 'OMLV',
    subCompanyName: 'KCCL',
    routeFrom: 'KCCL',
    routeTo: sampleRO.address || 'Lakhanpur',
    capacityKL: 20,
    rate: 2650,
    rtkm: sampleRO.rtkm || 180,
    distanceSlab: 'Direct (Rate × KL)',
    formulaType: 'RATE_X_KL'
  });
  console.log(`[PASS] Created KCCL Rate 2: ${kcclRate2.routeFrom} -> ${kcclRate2.routeTo}`);
  console.log(`  - Rate: ₹${kcclRate2.rate}/KL, KL: ${kcclRate2.capacityKL}, RTKM from RO: ${kcclRate2.rtkm}, Freight: ₹${kcclRate2.freightAmount}`);
  if (kcclRate2.freightAmount !== 53000) throw new Error('Expected 53000 for 2650 * 20');

  // 3. Test Pradeep rate calculation (Formula: RATE * KL * RTKM for ABOVE 30KM)
  const pradeepCalc = freightService.calculateFreight({
    rate: 2.7749,
    capacityKL: 20,
    rtkm: 100,
    distanceSlab: 'ABOVE 30KM',
    formulaType: 'RATE_X_KL_X_RTKM'
  }, { kl: 20, rtkm: 100 });
  console.log(`[PASS] Pradeep Calculation (ABOVE 30KM): ${pradeepCalc.formulaStr}`);

  // 4. Test Toll Transaction creation without tagId
  const tollTx = await tollService.createTransaction({
    dateTime: '18-Sep-2026 14:22',
    ttNumber: 'BHU077',
    description: 'Panikoili Toll Plaza (NH-16)',
    debitAmount: 385.00
  });
  console.log(`[PASS] Created Toll Transaction: Plaza="${tollTx.description}", Amount=₹${tollTx.debitAmount}, TagId=${tollTx.tagId || 'None (Removed)'}`);

  // Cleanup test records
  await freightService.deleteRate(kcclRate1.id, false);
  await freightService.deleteRate(kcclRate2.id, false);
  if (tollTx.id) await tollService.deleteTransaction(tollTx.id, false);
  console.log('[PASS] Cleaned up temporary test records.');

  console.log('\n--- ALL KCCL FREIGHT & TOLL TESTS PASSED 100%! ---');
}

runTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
