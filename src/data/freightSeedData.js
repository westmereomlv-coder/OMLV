// Seed data containing verified handwritten/Excel freight rates
export const INITIAL_COMPANIES_SEED = [
  {
    name: 'BPCL',
    code: 'BPCL',
    description: 'Bharat Petroleum Corporation Limited',
    subCompanies: ['PARADEEP', 'COASTAL DIVISION', 'SOLAPUR', 'BHUBANESWAR']
  },
  {
    name: 'KCCL',
    code: 'KCCL',
    description: 'Kashvi Mining & Logistics Consortium',
    subCompanies: ['KASHVI MINING', 'MINING LOGISTICS', 'BARBIL', 'JHARSUGUDA']
  },
  {
    name: 'RELIANCE',
    code: 'RELIANCE',
    description: 'Reliance Petroleum Logistics',
    subCompanies: ['PETRO SUPPLY', 'JAMNAGAR DEPOT', 'JAIPUR DIVISION', 'GUJARAT LOGISTICS']
  },
  {
    name: 'OMLV',
    code: 'OMLV',
    description: 'OMM MAA LOGIVENTURES PVT LTD',
    subCompanies: ['Pradeep', 'HCCL', 'Manyebari', 'KCCL']
  },
  {
    name: 'OMT',
    code: 'OMT',
    description: 'OMM MAA TRANSPORT',
    subCompanies: ['Reliance', 'Pradeep']
  },
  {
    name: 'ML',
    code: 'ML',
    description: 'MAA LOGISTICS',
    subCompanies: ['Pradeep', 'Manyebari', 'MAUGALSARAI']
  },
  {
    name: 'BG',
    code: 'BG',
    description: 'BABA GORAKHNATH LOGISTICS',
    subCompanies: ['Pradeep', 'Manyebari']
  },
  {
    name: 'IOCL',
    code: 'IOCL',
    description: 'Indian Oil Corporation Ltd',
    subCompanies: ['PARADEEP REFINERY', 'JATNI DEPOT', 'BALASORE TERMINAL']
  }
];

// Helper to generate Pradeep rates for any of the 4 companies
const generatePradeepRates = (companyName) => {
  const capacities = [
    { kl: 12, aboveRate: 3.1338, belowRate: 141.83 },
    { kl: 14, aboveRate: 2.9662, belowRate: 134.14 },
    { kl: 20, aboveRate: 2.7749, belowRate: 117.31 },
    { kl: 24, aboveRate: 2.6308, belowRate: 110.75 },
    { kl: 25, aboveRate: 2.6308, belowRate: 110.75 },
    { kl: 28, aboveRate: 2.6308, belowRate: 110.75 },
    { kl: 29, aboveRate: 2.7708, belowRate: 110.75 }
  ];

  const rates = [];
  for (const item of capacities) {
    // ABOVE 30KM: RATE * KL * RTKM
    rates.push({
      companyName,
      subCompanyName: 'Pradeep',
      routeFrom: 'Terminal',
      routeTo: 'Anywhere',
      capacityKL: item.kl,
      distanceSlab: 'ABOVE 30KM',
      minDistance: 31,
      maxDistance: 99999,
      rate: item.aboveRate,
      rtkm: 100, // reference default
      formulaType: 'RATE_X_KL_X_RTKM',
      freightAmount: Number((item.aboveRate * item.kl * 100).toFixed(2))
    });

    // BELOW 30KM: RATE * KL
    rates.push({
      companyName,
      subCompanyName: 'Pradeep',
      routeFrom: 'Terminal',
      routeTo: 'Local (<30km)',
      capacityKL: item.kl,
      distanceSlab: 'BELOW 30KM',
      minDistance: 0,
      maxDistance: 30,
      rate: item.belowRate,
      rtkm: 1,
      formulaType: 'RATE_X_KL',
      freightAmount: Number((item.belowRate * item.kl).toFixed(2))
    });
  }
  return rates;
};

// Helper to generate KCCL rates for all capacities (Screenshot 4)
const generateKcclRates = () => {
  const capacities = [12, 14, 20, 24, 25, 28, 29, 35];
  const rates = [];

  for (const kl of capacities) {
    // 1. KCCL TO ANY PLACE (Rate: 3250/KL -> 20 KL = 65000)
    rates.push({
      companyName: 'OMLV',
      subCompanyName: 'KCCL',
      routeFrom: 'KCCL',
      routeTo: 'ANY PLACE',
      capacityKL: kl,
      distanceSlab: 'ANY PLACE (FLAT)',
      minDistance: 0,
      maxDistance: 99999,
      rate: 3250,
      rtkm: 1,
      formulaType: 'RATE_X_KL',
      freightAmount: 3250 * kl
    });

    // 2. KCCL TO LAKHANPUR (Rate: 2650/KL -> 20 KL = 53000)
    rates.push({
      companyName: 'OMLV',
      subCompanyName: 'KCCL',
      routeFrom: 'KCCL',
      routeTo: 'LAKHANPUR',
      capacityKL: kl,
      distanceSlab: 'LAKHANPUR (FLAT)',
      minDistance: 0,
      maxDistance: 99999,
      rate: 2650,
      rtkm: 1,
      formulaType: 'RATE_X_KL',
      freightAmount: 2650 * kl
    });
  }
  return rates;
};

// Compile full freight seed data
export const INITIAL_FREIGHT_RATES_SEED = [
  // 1. OMLV / Pradeep (Screenshot 3)
  ...generatePradeepRates('OMLV'),

  // 1b. OMLV / KCCL (Screenshot 4)
  ...generateKcclRates(),

  // 2. OMT / Pradeep
  ...generatePradeepRates('OMT'),

  // 3. ML / Pradeep
  ...generatePradeepRates('ML'),

  // 4. BG / Pradeep
  ...generatePradeepRates('BG'),

  // 5. ML -> MAUGALSARAI
  // 12 KL
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Local (<49km)',
    capacityKL: 12,
    distanceSlab: 'BELOW 49',
    minDistance: 0,
    maxDistance: 49,
    rate: 160.2044,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: Number((160.2044 * 12).toFixed(2))
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Mid-haul (50-224km)',
    capacityKL: 12,
    distanceSlab: '50-224',
    minDistance: 50,
    maxDistance: 224,
    rate: 3.2291,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: Number((3.2291 * 12 * 100).toFixed(2))
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Long-haul (225-349km)',
    capacityKL: 12,
    distanceSlab: '225-349',
    minDistance: 225,
    maxDistance: 349,
    rate: 3.0618,
    rtkm: 250,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: Number((3.0618 * 12 * 250).toFixed(2))
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Interstate (>350km)',
    capacityKL: 12,
    distanceSlab: 'ABOVE 350',
    minDistance: 350,
    maxDistance: 99999,
    rate: 3.057,
    rtkm: 400,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: Number((3.057 * 12 * 400).toFixed(2))
  },
  // 14 KL Maugalsarai
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Local (<49km)',
    capacityKL: 14,
    distanceSlab: 'BELOW 49',
    minDistance: 0,
    maxDistance: 49,
    rate: 160.2044,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: Number((160.2044 * 14).toFixed(2))
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Mid-haul (50-224km)',
    capacityKL: 14,
    distanceSlab: '50-224',
    minDistance: 50,
    maxDistance: 224,
    rate: 3.2291,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: Number((3.2291 * 14 * 100).toFixed(2))
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Long-haul (225-349km)',
    capacityKL: 14,
    distanceSlab: '225-349',
    minDistance: 225,
    maxDistance: 349,
    rate: 3.0618,
    rtkm: 250,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: Number((3.0618 * 14 * 250).toFixed(2))
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Interstate (>350km)',
    capacityKL: 14,
    distanceSlab: 'ABOVE 350',
    minDistance: 350,
    maxDistance: 99999,
    rate: 3.057,
    rtkm: 400,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: Number((3.057 * 14 * 400).toFixed(2))
  },
  // 20 KL Maugalsarai (Pending rate in Image 3, mapped with exact formulas)
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Local (<49km)',
    capacityKL: 20,
    distanceSlab: 'BELOW 49',
    minDistance: 0,
    maxDistance: 49,
    rate: null,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: null
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Mid-haul (50-224km)',
    capacityKL: 20,
    distanceSlab: '50-224',
    minDistance: 50,
    maxDistance: 224,
    rate: null,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Long-haul (225-349km)',
    capacityKL: 20,
    distanceSlab: '225-349',
    minDistance: 225,
    maxDistance: 349,
    rate: null,
    rtkm: 250,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'ML',
    subCompanyName: 'MAUGALSARAI',
    routeFrom: 'Maugalsarai Depot',
    routeTo: 'Interstate (>350km)',
    capacityKL: 20,
    distanceSlab: 'ABOVE 350',
    minDistance: 350,
    maxDistance: 99999,
    rate: null,
    rtkm: 400,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },

  // 6. OMLV -> KCCL
  {
    companyName: 'OMLV',
    subCompanyName: 'KCCL',
    routeFrom: 'KCCL',
    routeTo: 'ANY PLACE',
    capacityKL: 20,
    distanceSlab: 'CUSTOM',
    minDistance: 0,
    maxDistance: 99999,
    rate: 3250,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: 65000 // 3250 * 20
  },
  {
    companyName: 'OMLV',
    subCompanyName: 'KCCL',
    routeFrom: 'KCCL',
    routeTo: 'LAKHANPUR',
    capacityKL: 20,
    distanceSlab: 'CUSTOM',
    minDistance: 0,
    maxDistance: 99999,
    rate: 2650,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: 53000 // 2650 * 20
  },

  // 7. OMT -> RELIANCE (Image 5)
  // ABOVE 60KM: All distance-based RATE X KL X RTKM
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'KAKINADA',
    routeTo: 'GIRISOLA',
    capacityKL: null,
    distanceSlab: 'ABOVE 60KM',
    minDistance: 61,
    maxDistance: 99999,
    rate: 2.1433,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'GIRISOLA',
    routeTo: 'ANYWHERE',
    capacityKL: null,
    distanceSlab: 'ABOVE 60KM',
    minDistance: 61,
    maxDistance: 99999,
    rate: 2.1776,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'VIZAK',
    routeTo: 'GIRISOLA',
    capacityKL: null,
    distanceSlab: 'ABOVE 60KM',
    minDistance: 61,
    maxDistance: 99999,
    rate: 2.1776,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'VIZAK',
    routeTo: 'ABANIPUR',
    capacityKL: null,
    distanceSlab: 'ABOVE 60KM',
    minDistance: 61,
    maxDistance: 99999,
    rate: 2.1776,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'ABANIPUR',
    routeTo: 'ANYWHERE',
    capacityKL: null,
    distanceSlab: 'ABOVE 60KM',
    minDistance: 61,
    maxDistance: 99999,
    rate: 2.1776,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  // BELOW 60KM: Local/fixed rate of 140 for ANYWHERE, and RTKM rates for terminal lines
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'KAKINADA',
    routeTo: 'GIRISOLA',
    capacityKL: null,
    distanceSlab: 'BELOW 60KM',
    minDistance: 0,
    maxDistance: 60,
    rate: 2.1433,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'GIRISOLA',
    routeTo: 'ANYWHERE',
    capacityKL: null,
    distanceSlab: 'BELOW 60KM',
    minDistance: 0,
    maxDistance: 60,
    rate: 140,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'VIZAK',
    routeTo: 'GIRISOLA',
    capacityKL: null,
    distanceSlab: 'BELOW 60KM',
    minDistance: 0,
    maxDistance: 60,
    rate: 2.1776,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'VIZAK',
    routeTo: 'ABANIPUR',
    capacityKL: null,
    distanceSlab: 'BELOW 60KM',
    minDistance: 0,
    maxDistance: 60,
    rate: 2.1776,
    rtkm: 100,
    formulaType: 'RATE_X_KL_X_RTKM',
    freightAmount: null
  },
  {
    companyName: 'OMT',
    subCompanyName: 'Reliance',
    routeFrom: 'ABANIPUR',
    routeTo: 'ANYWHERE',
    capacityKL: null,
    distanceSlab: 'BELOW 60KM',
    minDistance: 0,
    maxDistance: 60,
    rate: 140,
    rtkm: 1,
    formulaType: 'RATE_X_KL',
    freightAmount: null
  }
];
