import { vendorService, VENDOR_CATEGORIES } from '../src/services/vendorService.js';
import { dbHelper } from '../src/services/dbHelper.js';

async function runTest() {
  console.log('--- 1. Testing Vendor Categories ---');
  console.log('Categories:', VENDOR_CATEGORIES);
  if (VENDOR_CATEGORIES.length !== 6) throw new Error('Expected 6 categories');

  console.log('\n--- 2. Testing Vendor Creation across categories ---');
  // Clear any existing test vendors
  const allV = await vendorService.listVendors({}, true);
  for (const v of allV) {
    if (v.name.startsWith('Test_')) {
      await dbHelper.delete('vendors', v.id);
    }
  }

  const v1 = await vendorService.createVendor({
    name: 'Test_Maa Tarini Fuel Station',
    vendorCategory: 'HSD/Pump Vendor',
    mobile: '9876543210',
    address: 'NH-53 Paradip',
    openingBalance: 50000,
    paymentTerms: '30 Days Credit',
    status: 'Active',
    pumpName: 'Test Maa Tarini Fuel Station',
    pumpLocation: 'NH-53 Paradip',
    dieselRate: 89.60,
    bankName: 'SBI',
    accountNumber: '30291823901',
    ifscCode: 'SBIN0001234'
  });
  console.log('Created Pump Vendor:', v1.vendor.name, v1.vendor.vendorId, v1.vendor.vendorCategory, 'Ledger linked:', Boolean(v1.vendor.ledgerId));

  const v2 = await vendorService.createVendor({
    name: 'Test_Kalinga Workshop',
    vendorCategory: 'Maintenance Vendor',
    mobile: '9876543211',
    address: 'Cuttack Ring Road',
    openingBalance: 15000,
    paymentTerms: '15 Days Credit',
    status: 'Active'
  });
  console.log('Created Maintenance Vendor:', v2.vendor.name, v2.vendor.vendorId, v2.vendor.vendorCategory);

  console.log('\n--- 3. Testing Pump Analytics Query ---');
  const analytics = await vendorService.getPumpVendorAnalytics(v1.vendor.name);
  console.log('Pump Analytics Summary:', analytics.summary);
  console.log('Pump Rate:', analytics.vendor.dieselRate);
  console.log('HSD History length:', analytics.hsdHistory.length);
  console.log('TT-wise length:', analytics.ttWisePurchase.length);

  // Clean up test records
  await dbHelper.delete('vendors', v1.vendor.id);
  await dbHelper.delete('vendors', v2.vendor.id);

  console.log('\nALL TESTS PASSED SUCCESSFULLY! ✓');
}

runTest().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
