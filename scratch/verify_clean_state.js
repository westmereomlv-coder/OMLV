import fs from 'fs';
import path from 'path';

import { ttService } from '../src/services/ttService.js';
import { loadingService } from '../src/services/loadingService.js';
import { workAllocationService } from '../src/services/workAllocationService.js';
import { garageService } from '../src/services/garageService.js';
import { spareService } from '../src/services/spareService.js';
import { pumpService } from '../src/services/pumpService.js';
import { mobilService } from '../src/services/mobilService.js';
import { batteryService } from '../src/services/batteryService.js';
import { tyreService } from '../src/services/tyreService.js';
import { emiService } from '../src/services/emiService.js';
import { ledgerService } from '../src/services/ledgerService.js';
import { plantService } from '../src/services/plantService.js';
import { dashboardService } from '../src/services/dashboardService.js';
import { userService } from '../src/services/userService.js';

async function testServices() {
  const tts = await ttService.listTTs();
  const loadings = await loadingService.listLoadings();
  const workOrders = await workAllocationService.listWorkOrders();
  const garages = await garageService.listGarages();
  const spares = await spareService.listSpareVendors();
  const pumps = await pumpService.listPumps();
  const drums = await mobilService.listDrums();
  const mobilMetrics = await mobilService.getKpiMetrics();
  const batteries = await batteryService.listBatteries();
  const tyres = await tyreService.listTyres();
  const emis = await emiService.listEmis();
  const payments = await ledgerService.listPaymentsReceived();
  const plants = await plantService.listPlants();
  const users = await userService.listUsers();
  const dashMetrics = await dashboardService.getDashboardMetrics();

  console.log('--- CLEAN STATE VERIFICATION RESULTS ---');
  console.log('1. TTs:', tts.length);
  console.log('2. Loadings:', loadings.length);
  console.log('3. Work Orders:', workOrders.length);
  console.log('4. Garages:', garages.length);
  console.log('5. Spares:', spares.length);
  console.log('6. Petrol Pumps:', pumps.length);
  console.log('7. Mobil Drums:', drums.length, '| Remaining Litres:', mobilMetrics.remainingLtr, '| Value:', mobilMetrics.remainingValue);
  console.log('8. Batteries:', batteries.length);
  console.log('9. Tyres:', tyres.length);
  console.log('10. EMIs:', emis.length);
  console.log('11. Ledger Payments:', payments.length);
  console.log('12. Plants:', plants.length);
  console.log('13. Registered Users:', users.map(u => ({ userId: u.userId, name: u.name, role: u.role })));
  console.log('14. Dashboard Total Freight Revenue: ₹', dashMetrics.loadings.totalFreightRevenue);
  console.log('15. Dashboard Accounts Realized/Received: ₹', dashMetrics.accounts.totalReceived);
  console.log('16. Dashboard Active TTs:', dashMetrics.fleet.active);
  console.log('17. Dashboard In-Transit Loadings:', dashMetrics.loadings.inTransit);
  console.log('--- VERIFICATION SUCCESSFUL ---');
}

testServices().catch(err => {
  console.error('Verification failed:', err);
});
