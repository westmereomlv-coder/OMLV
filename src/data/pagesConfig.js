export const PAGES_CONFIG = {
  'dashboard': {
    title: 'Executive Fleet & Logistics Dashboard',
    subtitle: 'Real-time overview of tanker trucks, trip loadings, compliance expirations, and financial settlements',
    category: 'Dashboard',
    isDashboard: true
  },
  'staff-dashboard': {
    title: 'Staff Operations & Managing Dashboard (Section 3.2)',
    subtitle: 'Daily trip logging, paperwork tracking, ongoing driver details, and live vendor credit settlement',
    category: 'Dashboard',
    isDashboard: true
  },
  'fleet-supervisor-hub': {
    title: 'Fleet Supervisor Allocation Hub & Shift TT',
    subtitle: 'Allocate TT maintenance jobs to garages, issue spare requisitions, track real-time workshop status, and execute TT shift routing',
    category: 'Fleet Supervisor',
    isDashboard: true
  },
  'tt-loading-suite': {
    title: 'TT Loading & Logistics Suite (Section 6)',
    subtitle: 'BPCL, KCCL, and Reliance Petroleum multi-mode loading, partload supply, decantation shortage, and toll checks',
    category: 'TT Loading',
    isDashboard: true
  },
  'tt-loading-bpcl': {
    title: 'TT Loading — BPCL Terminal Dispatch',
    subtitle: 'BPCL loading dispatches and supply management',
    category: 'TT Loading',
    isDashboard: true
  },
  'tt-loading-kccl': {
    title: 'TT Loading — KCCL Mining & Freight',
    subtitle: 'KCCL loading dispatches and haulage tracking',
    category: 'TT Loading',
    isDashboard: true
  },
  'tt-loading-reliance': {
    title: 'TT Loading — Reliance Petroleum Supply',
    subtitle: 'Reliance supply & depot dispatch logs',
    category: 'TT Loading',
    isDashboard: true
  },
  'toll-check': {
    title: 'Monthly Toll Check & Reconciliation',
    subtitle: 'FASTag & toll plaza verification linked to TT trips',
    category: 'TT Loading',
    isDashboard: true
  },
  'freight-check': {
    title: 'Freight Check & Audit',
    subtitle: 'Verify trip distance, RTKM, capacity KL, and freight payout',
    category: 'TT Loading',
    isDashboard: true
  },
  'driver-ledger': {
    title: 'Driver Personal Ledger & Khata',
    subtitle: 'Driver balance, trip allowances, and settlements',
    category: 'Driver Expense',
    isDashboard: true
  },
  'account-admin-suite': {
    title: 'Accounts & Administration Hub (Section 4)',
    subtitle: 'Payment received, pump payouts, EMI management, and Vendor/Vehicle Ledgers (8.1 & 8.2)',
    category: 'Accounts Setting',
    isDashboard: true
  },
  'payment-received': {
    title: '4.1 Payment Received (Client Credits)',
    subtitle: 'Customer freight receipts and invoice reconciliation',
    category: 'Accounts Setting',
    isDashboard: true
  },
  'vendor-payments': {
    title: '4.3 / 4.4 Vendor & Petrol Pump Payments',
    subtitle: 'Settle vendor credit bills and manage pump rate sheets',
    category: 'Accounts Setting',
    isDashboard: true
  },
  'reliance-tt-loading': {
    title: 'Reliance TT Loading & Supply Logistics',
    subtitle: 'Dedicated Reliance Petroleum dispatches, Depo Master routing, chained Partload Supply trips, shortages, and freight checks',
    category: 'TT Loading',
    isDashboard: true
  },
  'hsd-balance-master': {
    title: 'TT Fuel Balance Master (Litres)',
    subtitle: 'Manage TT opening diesel (HSD) balance & track automatic deduction/carry-forward across TT Loading dispatches',
    category: 'TT Loading',
    isDashboard: true
  },
  'allot-hsd': {
    title: 'Allot Extra HSD (Supplemental Fuel)',
    subtitle: 'Click any TT to allot extra diesel (HSD) post-loading and update its live Balance Master reserve',
    category: 'TT Loading',
    isDashboard: true
  },
  'otp-card-master': {
    title: 'OTP Card Master (Fuel Wallets)',
    subtitle: 'Manage fleet fuel cards, recharge from Company Bank Accounts & track recharge/fuel history',
    category: 'OTP',
    isDashboard: true
  },
  'otp-fuel': {
    title: 'OTP Fuel Dispatch & Card Ledger',
    subtitle: 'Log OTP card diesel fills with Company/TT lookup, auto Litre/PPU math & live card balance deduction',
    category: 'OTP',
    isDashboard: true
  },
  'driver-expense-suite': {
    title: 'Driver Expense & Advance Ledger (Section 8.1)',
    subtitle: 'Driver transaction logging, UTR numbers, trip fooding bhatta, salary disbursements, and P&L sync',
    category: 'Driver Expense',
    isDashboard: true
  },
  'daily-maintenance-dashboard': {
    title: 'Daily Maintenance Admin Dashboard',
    subtitle: 'Dedicated portal for daily maintenance vouchers, QR receipt passing, daily TT inspection checklists & fleet repair cost tracking',
    category: 'Daily Maintenance Portal',
    isDashboard: true
  },
  'daily-maintenance-chat': {
    title: 'Daily Maintenance Team Chat',
    subtitle: 'Live team group chat for Daily Maintenance Admin, Super Admin (PUPU) & Fleet Staff (excludes external Garage/Spare/Pump portals)',
    category: 'Daily Maintenance Chat',
    isDashboard: true
  },
  'software-whatsapp-chat': {
    title: 'Software Message Chat (WhatsApp Logs)',
    subtitle: 'WhatsApp-style live log of all automatic messages sent by the software to drivers, pumps, vendors & ROs',
    category: 'Communication',
    isDashboard: true
  },
  'maintenance-suite': {
    title: 'Vehicle Maintenance & Garage Dispatch Hub',
    subtitle: 'Garage dispatch routing, Shift TT handoff, GST slabs, and ongoing workshop repair tracking',
    category: 'Maintenance',
    isDashboard: true
  },
  'mobil-oil-hub': {
    title: 'Mobil / Engine Oil Stock & Consumption Hub',
    subtitle: 'Real-time barrel inventory monitoring, PPU tracking, vehicle-wise top-up dispensing, and 20L low-stock radar',
    category: 'Fleet Consumables & Assets',
    isDashboard: true
  },
  'tyre-management': {
    title: 'Heavy Truck Radial Tyre & Retread Management',
    subtitle: 'Track serial numbers, axle position layouts, resoling histories, scrap realizations, and operational tyre life',
    category: 'Fleet Consumables & Assets',
    isDashboard: true
  },
  'battery-management': {
    title: 'Heavy Commercial Battery Management',
    subtitle: 'Track battery serial numbers, warranty expiry radars, vehicle shift logs, and warranty replacement claims',
    category: 'Fleet Consumables & Assets',
    isDashboard: true
  },
  'vehicle-khata': {
    title: 'Vehicle Operational & Financial Ledger',
    subtitle: 'Trip-by-trip freight billing, HSD fuel deductions, toll charges, driver advances, and freight reconciliation',
    category: 'Accounts & Finance',
    isDashboard: true
  },
  'central-passing': {
    title: 'Central Passing & Audit Payout Approvals',
    subtitle: 'Audit uploaded bills from Garage Workshops, Spare Parts Stores, and Petrol Pump Indents to authorize payout',
    category: 'Passing & Approvals',
    isDashboard: true
  },
  'salary-master': {
    title: 'Salary Master (Item 11)',
    subtitle: 'TT No, Freight report link (BPCL/KCCL: Fixed + Per Trip, Reliance: Per KM driver + helper fixed amt valid only for OMMA Transport Reliance, Consolidated Monthly: 10% of Freight)',
    category: 'Masters',
    stats: [
      { label: 'Configured Rate Rules', value: '0', color: 'primary' },
      { label: 'Active Drivers Covered', value: '0', color: 'success' },
      { label: 'OMMA Transport Reliance', value: '0', color: 'info' }
    ],
    columns: ['Rule Code', 'TT No', 'Freight Report Link', 'Calculation Type', 'Rate / %', 'Base Fixed Amt', 'Helper Allowance', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'TT No (Select Vehicle or ALL)', type: 'text' },
      { name: 'freightLink', label: 'Freight Select (Freight Report)', type: 'select', options: ['BPCL', 'KCCL', 'RELIANCE'] },
      { name: 'method', label: 'Calculation Type', type: 'select', options: ['Fixed + Per Trip (BPCL/KCCL)', 'KM Rate (Driver + Helper Fixed Amt) [Reliance]', 'Consolidated Monthly (10% of Freight Received)'] },
      { name: 'rate', label: 'Trip Rate or KM Rate (₹)', type: 'number', placeholder: 'e.g. 1200' },
      { name: 'fixedAmt', label: 'Base Fixed Amount (₹)', type: 'number', placeholder: 'e.g. 8500' },
      { name: 'helperAmt', label: 'Helper Fixed Amt (₹) [Valid only for OMMA Transport Reliance]', type: 'number', placeholder: 'e.g. 3500' }
    ]
  },
  'garage-dashboard': {
    title: 'Garage & Workshop Maintenance Portal',
    subtitle: 'Vehicle repair logging, technician job cards, replacement parts, and repair billing',
    category: 'Portals',
    isDashboard: true
  },
  'garage-profile': {
    title: 'Workshop Profile & Verification KYC',
    subtitle: 'Manage garage profile, physical workshop coordinates, bank details, and compliance documents',
    category: 'Portals',
    isDashboard: true
  },
  'spare-dashboard': {
    title: 'Spare Parts Supply & Inventory Depot',
    subtitle: 'Tanker truck spare part requisitions, delivery slips, warranty tracking, and ledger bills',
    category: 'Portals',
    isDashboard: true
  },
  'spare-profile': {
    title: 'Spare Store Profile & Verification KYC',
    subtitle: 'Manage spare store profile, trading licenses, bank coordinates, and compliance documents',
    category: 'Portals',
    isDashboard: true
  },
  'pump-dashboard': {
    title: 'Petrol Pump Fuel Dispensing Portal',
    subtitle: 'Live TT loading fuel indent reception, HSD dispensing confirmation, slips & unit rate verification',
    category: 'Portals',
    isDashboard: true
  },
  'vendor-management': {
    title: 'Vendor Management Command Center',
    subtitle: 'Unified operational monitoring for Garages, Spare Parts Shops, and Petrol Pump Outlets',
    category: 'Vendor Management',
    isDashboard: true
  },
  'garage-users': {
    title: 'Garage Workshop User Logins',
    subtitle: 'Manage authorized garage workshop user accounts, ID passwords, and inspect live dashboards',
    category: "User Setting",
    columns: ['#', 'Garage Name', 'Contact & Mobile', 'Location', 'User ID', 'Password', 'Jobs Done', 'Total Billed', 'Status', 'Live Dashboard', 'Actions']
  },
  'spare-users': {
    title: 'Spare Parts Vendor User Logins',
    subtitle: 'Manage authorized spare parts supplier accounts, ID passwords, and inspect live dashboards',
    category: "User Setting",
    columns: ['#', 'Supplier Name', 'Contact & Mobile', 'Location', 'User ID', 'Password', 'Parts Issued', 'Total Value', 'Status', 'Live Dashboard', 'Actions']
  },
  'pump-users': {
    title: 'Petrol Pump Outlets & PPU Rate Management',
    subtitle: 'Manage authorized petrol pump outlet accounts, PPU unit prices, login ID passwords, and inspect live portals',
    category: "User Setting",
    columns: ['#', 'Pump Name', 'Contact & Mobile', 'Location', 'PPU Diesel (₹/L)', 'PPU Petrol (₹/L)', 'User ID', 'Password', 'Indents Processed', 'Status', 'Actions']
  },

  // 1. MASTERS
  'tt-group': {
    title: 'Tanker Truck (TT) Groups',
    subtitle: 'Organize tanker fleet into operational divisions, zones, and clusters',
    category: 'Masters',
    stats: [
      { label: 'Total Groups', value: '0', color: 'primary' },
      { label: 'Active Clusters', value: '0', color: 'success' },
      { label: 'Vehicles Assigned', value: '0', color: 'info' }
    ],
    columns: ['Group ID', 'Group Name', 'Assigned Vehicles', 'Created Date', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'groupName', label: 'Group Name', type: 'text', placeholder: 'e.g. Eastern Region Fleet' },
      { name: 'description', label: 'Operational Notes', type: 'text', placeholder: 'Assigned terminal & region' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
    ]
  },

  'tt-master': {
    title: 'Tanker Truck (TT) Master (Item 1 & 2)',
    subtitle: 'TT registry with Company, Sub-Company, Driver, Manager, Capacity, Engine/Chassis, and HSD Mileage Link',
    category: 'Masters',
    stats: [
      { label: 'Total Fleet (TTs)', value: '0', color: 'primary' },
      { label: 'Active on Road', value: '0', color: 'success' },
      { label: 'Under Maintenance', value: '0', color: 'warning' },
      { label: 'Capacity (KL)', value: '0', color: 'info' }
    ],
    columns: ['TT No', 'Company', 'Company Code', 'Sub Company', 'Driver Name', 'Manage by Manager', 'Capacity (KL)', 'No. of Wheels', 'Engine No', 'Chassis No', 'Manufacture / Model', 'Status', 'Mileage (km/l)', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: '02. TT No', type: 'text', placeholder: 'e.g. OD-05-AW-4821' },
      { name: 'company', label: '03. Company', type: 'select', options: ['BPCL', 'KCCL', 'RELIANCE', 'OMLV', 'OMT', 'IOCL'] },
      { name: 'subCompany', label: '04. Sub Company', type: 'text', placeholder: 'e.g. Omma Transport Reliance, Coastal Logistics' },
      { name: 'driverName', label: '05. Driver Name', type: 'text', placeholder: 'e.g. Ramesh Chandra Sahu' },
      { name: 'managerName', label: '06. Manage by Manager', type: 'text', placeholder: 'e.g. Lata Behera / Rajesh Sharma' },
      { name: 'capacity', label: '07. Capacity (KL)', type: 'number', placeholder: 'e.g. 24' },
      { name: 'wheels', label: '08. No. of Wheels', type: 'number', placeholder: 'e.g. 10' },
      { name: 'engineNo', label: '09. Engine No', type: 'text', placeholder: 'e.g. ENG-992148' },
      { name: 'chassisNo', label: '10. Chassis No', type: 'text', placeholder: 'e.g. MAT448012E4A9811' },
      { name: 'manufacturer', label: '11. Manufacture / Model', type: 'text', placeholder: 'e.g. Tata Signa 2823.K / Ashok Leyland' },
      { name: 'status', label: '12. Status', type: 'select', options: ['Active', 'Sold', 'Scrap', 'Under Maintenance'] },
      { name: 'mileage', label: '13. Mileage (km/l) [*HSD req = total RTKM / mileage]', type: 'number', placeholder: 'e.g. 3.8' }
    ]
  },

  'ro-master': {
    title: 'Retail Outlet (RO) Master (Item 4)',
    subtitle: 'RO destinations registry: RO Code, RO Name, Plant / Depo, Location, Distance (RTKM), and Contact No',
    category: 'Masters',
    stats: [
      { label: 'Total Retail Outlets', value: '0', color: 'primary' },
      { label: 'Avg RTKM Distance', value: '0', color: 'info' },
      { label: 'Connected Supply Points', value: '0', color: 'success' }
    ],
    columns: ['RO Code', 'RO Name', 'Plant / Depo', 'Location', 'Distance (RTKM)', 'Contact No', 'Actions'],
    data: [],
    formFields: [
      { name: 'roCode', label: 'RO Code', type: 'text', placeholder: 'e.g. 1302' },
      { name: 'roName', label: 'RO Name', type: 'text', placeholder: 'e.g. SHEKHAR PETROLEUM' },
      { name: 'plantOrDepo', label: 'Plant / Depo', type: 'text', placeholder: 'e.g. Paradip Coastal Terminal' },
      { name: 'address', label: 'Location', type: 'text', placeholder: 'Town / Highway / City' },
      { name: 'rtkm', label: 'Distance (RTKM)', type: 'number', placeholder: 'Round Trip KM distance' },
      { name: 'mobile', label: 'Contact No', type: 'text', placeholder: 'Phone Number' }
    ]
  },

  'depo-master': {
    title: 'Depo Master (Reliance)',
    subtitle: 'From Depo, To Depo, and approved RTKM distances for Reliance Petroleum routes',
    category: 'Masters',
    stats: [
      { label: 'Total Depot Routes', value: '0', color: 'primary' },
      { label: 'Active Terminals', value: '0', color: 'success' },
      { label: 'Avg RTKM', value: '0', color: 'info' }
    ],
    columns: ['SL', 'From Depo', 'To Depo', 'RTKM (km)', 'Company', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'fromDepo', label: 'FROM DEPO (Dropdown / Add Depo)', type: 'text', placeholder: 'Select or type e.g. Jamnagar Depot / Jatni Terminal' },
      { name: 'toDepo', label: 'TO DEPO (Dropdown)', type: 'text', placeholder: 'Select or type e.g. Solapur RO Depot / Chasola' },
      { name: 'rtkm', label: 'Distance (RTKM) *', type: 'number', placeholder: 'e.g. 962' }
    ]
  },

  'reliance-ro-master': {
    title: 'RO Master (Reliance)',
    subtitle: 'Reliance Retail Outlet registry: RO Name, Depo, Location, and Distance (RTKM)',
    category: 'Masters',
    stats: [
      { label: 'Total Reliance ROs', value: '0', color: 'primary' },
      { label: 'Active Status', value: 'Live', color: 'success' },
      { label: 'Company Division', value: 'Reliance', color: 'info' }
    ],
    columns: ['SL', 'RO Name', 'Depo', 'Location', 'Distance (RTKM)', 'Actions'],
    data: [],
    formFields: [
      { name: 'roName', label: 'RO Name *', type: 'text', placeholder: 'e.g. Reliance Petroleum Outlet' },
      { name: 'depoName', label: 'Depo *', type: 'select', options: [] },
      { name: 'address', label: 'Location *', type: 'text', placeholder: 'e.g. Solapur / Chasola' },
      { name: 'rtkm', label: 'Distance (RTKM) *', type: 'number', placeholder: 'e.g. 240' }
    ]
  },

  'reliance-freight-master': {
    title: 'Reliance Freight Master',
    subtitle: 'Dedicated Reliance freight rate rules (ABOVE 60KM & BELOW 60KM): Route From → Route To (or ANYWHERE), Capacity (KL), and Rate Formula',
    category: 'Masters',
    stats: [
      { label: 'Active Reliance Rules', value: '0', color: 'primary' },
      { label: 'Above 60KM Rules', value: '0', color: 'info' },
      { label: 'Below 60KM Rules', value: '0', color: 'success' }
    ],
    columns: ['SL', 'Company / Sub-Company', 'Distance Slab', 'Route (From → To)', 'Capacity (KL)', 'Rate (₹)', 'Formula', 'Actions'],
    data: [],
    formFields: [
      { name: 'company', label: 'Company', type: 'text', placeholder: 'e.g. OMT' },
      { name: 'subCompany', label: 'Sub-Company', type: 'text', placeholder: 'e.g. Reliance' },
      { name: 'distanceSlab', label: 'Distance Slab', type: 'select', options: ['ABOVE 60KM', 'BELOW 60KM'] },
      { name: 'routeFrom', label: 'Route From', type: 'text', placeholder: 'e.g. KAKINADA / VIZAK / GIRISOLA' },
      { name: 'routeTo', label: 'Route To', type: 'text', placeholder: 'e.g. GIRISOLA / ABANIPUR / ANYWHERE' },
      { name: 'capacity', label: 'Capacity (KL)', type: 'select', options: ['12', '14', '20', '24', '25', '28', '29', '35'] },
      { name: 'rate', label: 'Rate (₹)', type: 'number', placeholder: 'e.g. 2.1433 or 140' }
    ]
  },

  'employee-master': {
    title: 'Employee Master (Item 6)',
    subtitle: 'Personnel registry: Designation, Bank details, Contact, Address, Pincode, Photo, UPI Scanner, and Outstanding',
    category: 'Masters',
    stats: [
      { label: 'Total Drivers & Staff', value: '0', color: 'primary' },
      { label: 'UPI Scanners Linked', value: '0', color: 'success' },
      { label: 'Outstanding Tracked', value: '0', color: 'warning' }
    ],
    columns: ['Profile Photo', '01. Designation', '02. Name', '03. Bank A/C & IFSC', '04. Contact No', '05. Address', '06. Pincode', '08. Scanner (UPI)', '09. Outstanding (Remain)', 'Actions'],
    data: [],
    formFields: [
      { name: 'designation', label: '01. Designation', type: 'select', options: ['Driver', 'Helper', 'Manager', 'Supervisor', 'Accounts Staff'] },
      { name: 'name', label: '02. Name', type: 'text', placeholder: 'Full Name' },
      { name: 'bankName', label: '03. Bank Name', type: 'text', placeholder: 'e.g. State Bank of India' },
      { name: 'accountNumber', label: '03. Bank A/C Number', type: 'text', placeholder: 'Account Number' },
      { name: 'ifscCode', label: '03. IFSC Code', type: 'text', placeholder: 'e.g. SBIN0001824' },
      { name: 'mobile', label: '04. Contact No', type: 'text', placeholder: '10-digit Mobile Number' },
      { name: 'address', label: '05. Address', type: 'text', placeholder: 'Residential / Base Address' },
      { name: 'pinCode', label: '06. Pincode', type: 'text', placeholder: '6-digit PIN' },
      { name: 'scannerUPI', label: '08. Scanner for Payment (UPI QR / ID)', type: 'text', placeholder: 'UPI ID or Upload QR image link' },
      { name: 'outstanding', label: '09. Outstanding Amount (Remain till date ₹)', type: 'number', placeholder: 'Outstanding balance' }
    ]
  },

  'customer-master': {
    title: 'Customer Master (Item 5)',
    subtitle: 'The companies we work for (CRUD): Customer Name and Contact No. (All other details removed per spec). Connected with Ledger Master for incoming revenue.',
    category: 'Masters',
    stats: [
      { label: 'Active Customers', value: '0', color: 'primary' },
      { label: 'Ledger Connected', value: '0', color: 'success' }
    ],
    columns: ['Customer Name', 'Contact No', 'Ledger Link (Incoming / Revenue)', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'name', label: 'Customer Name', type: 'text', placeholder: 'e.g. Bharat Petroleum Corporation Ltd' },
      { name: 'mobile', label: 'Contact No', type: 'text', placeholder: 'Official Contact Number' }
    ]
  },

  'vendor-master': {
    title: 'Vendor Master (Item 7)',
    subtitle: 'Vendor directory (HSD/Pump, Maintenance Garage/Spare, Tyre, Battery, Toll/Other, General). Automatic Ledger Master integration.',
    category: 'Masters',
    stats: [
      { label: 'Total Enrolled Vendors', value: '0', color: 'primary' },
      { label: 'HSD / Pump Vendors', value: '0', color: 'info' },
      { label: 'Maintenance & Spares', value: '0', color: 'warning' },
      { label: 'Total Outstanding (₹)', value: '₹ 0', color: 'danger' }
    ],
    columns: ['Vendor ID', 'Vendor Code', 'Vendor Name', 'Category', 'Contact Number', 'Address / Location', 'Opening Bal', 'Payment Terms', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'vendorId', label: 'Vendor ID (Auto-generated)', type: 'text', placeholder: 'e.g. VND-001' },
      { name: 'code', label: 'Vendor Code', type: 'text', placeholder: 'e.g. VND-PMP-001, VND-MNT-001' },
      { name: 'name', label: 'Vendor Name *', type: 'text', placeholder: 'e.g. Maa Tarini Highway Pump' },
      { name: 'nickname', label: 'Trade Name / Nickname', type: 'text', placeholder: 'e.g. Tarini Pump Paradip' },
      {
        name: 'vendorCategory',
        label: 'Vendor Category *',
        type: 'select',
        options: [
          'HSD/Pump Vendor',
          'Maintenance Vendor',
          'Tyre Vendor',
          'BATTERY Vendor',
          'Toll/Other Vendor',
          'General Vendor'
        ]
      },
      { name: 'mobile', label: 'Contact Number *', type: 'text', placeholder: '10-digit Phone Number' },
      { name: 'address', label: 'Address / Location', type: 'text', placeholder: 'Location or Physical Address' },
      { name: 'openingBalance', label: 'Opening Balance (₹)', type: 'number', placeholder: '0' },
      {
        name: 'paymentTerms',
        label: 'Payment Terms',
        type: 'select',
        options: ['30 Days Credit', '15 Days Credit', '7 Days Credit', 'Cash / Immediate', 'Weekly Payment', 'Advance Only']
      },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        options: ['Active', 'Inactive']
      },
      { name: 'pumpName', label: 'Pump Name (HSD/Pump only)', type: 'text', placeholder: 'e.g. IOCL Paradip Terminal Pump' },
      { name: 'pumpLocation', label: 'Pump Location (HSD/Pump only)', type: 'text', placeholder: 'e.g. NH-53 Paradip Port' },
      { name: 'dieselRate', label: 'Diesel Rate (₹/Ltr)', type: 'number', placeholder: 'e.g. 89.50' },
      { name: 'gstn', label: 'GSTN (Optional)', type: 'text', placeholder: '15-digit GSTIN' },
      { name: 'bankName', label: 'Bank Name', type: 'text', placeholder: 'e.g. State Bank of India' },
      { name: 'accountNumber', label: 'Bank Account Number', type: 'text', placeholder: 'A/c No' },
      { name: 'ifscCode', label: 'IFSC Code', type: 'text', placeholder: 'e.g. SBIN0001234' }
    ]
  },

  'account-ledger': {
    title: 'Accounts Ledger Master',
    subtitle: 'Categorized ledgers for Garage, Spare, Battery, Tyre, Driver, TT, Salary, Customer, Company, Bank/Cash, Other (Formula: Closing Balance = Opening Balance + Debit - Credit)',
    category: 'Accounts Setting',
    stats: [
      { label: 'Total Ledgers', value: '0', color: 'primary' },
      { label: 'Active Vendors', value: '0', color: 'success' },
      { label: 'Net Closing Bal', value: '0', color: 'info' }
    ],
    columns: ['Vendor / Ledger Name', 'Category', 'Opening Balance', 'Purchase', 'Payment', 'Debit', 'Credit', 'Closing Balance', 'Actions'],
    data: [],
    formFields: [
      { name: 'name', label: 'Ledger Name', type: 'text' },
      { name: 'category', label: 'Category', type: 'select', options: ['GARAGE', 'SPARE', 'BATTERY', 'TYRE', 'DRIVER', 'TT', 'SALARY', 'CUSTOMER', 'COMPANY', 'BANK / CASH', 'OTHER'] },
      { name: 'openingBalance', label: 'Opening Balance (Previous Balance)', type: 'number' },
      { name: 'purchase', label: 'Purchase (Diesel / Maintenance / Other)', type: 'number' },
      { name: 'payment', label: 'Payment (Amount Paid)', type: 'number' },
      { name: 'debit', label: 'Debit (Amount Debited)', type: 'number' },
      { name: 'credit', label: 'Credit (Amount Credited)', type: 'number' },
      { name: 'accountGroup', label: 'Account Group', type: 'select', options: ['Sundry Creditors / Vendors', 'Sundry Debtors / Clients', 'Bank Accounts', 'Cash Accounts', 'Direct Expenses', 'Indirect Expenses'] },
      { name: 'address', label: 'Address', type: 'text' },
      { name: 'mobile', label: 'Mobile Number', type: 'text' },
      { name: 'gstn', label: 'GSTN', type: 'text' },
      { name: 'bankName', label: 'Bank Name', type: 'text' },
      { name: 'accountNumber', label: 'Bank A/C Number', type: 'text' }
    ]
  },

  'company-master': {
    title: 'Company Master (Item 1)',
    subtitle: 'Company Name, Company Code, linked Sub-Companies. Manage & Shift TTs between companies with reason.',
    category: 'Masters',
    stats: [
      { label: 'Working Companies', value: '0', color: 'primary' },
      { label: 'Active Sub-Companies', value: '0', color: 'info' },
      { label: 'Assigned Fleet', value: '0', color: 'success' }
    ],
    columns: ['Company Code', 'Company Name', 'Type of Company', 'Linked Sub-Companies', 'Status', 'Shift / Reassign TT', 'Actions'],
    data: [],
    formFields: [
      { name: 'name', label: 'Company Name', type: 'text', placeholder: 'e.g. OMM MAA LOGIVENTURES PVT LTD' },
      { name: 'code', label: 'Company Code', type: 'text', placeholder: 'e.g. OMLV' },
      { name: 'companyType', label: 'Type of Company', type: 'select', options: ['Proprietorship', 'Partnership', 'Private Limited (Pvt Ltd)', 'LLP', 'Public Limited', 'OPC'] },
      { name: 'subCompanies', label: 'Our Sub-Companies (Comma separated)', type: 'text', placeholder: 'e.g. Reliance, Pradeep, HCCL, KCCL' },
      { name: 'description', label: 'Description & Operational Hub', type: 'text', placeholder: 'Registered office / Hub' }
    ]
  },

  'plant-master': {
    title: 'Plant Master (Item 3)',
    subtitle: 'Company Select, Sub Company Select, Plant Code, Plant Location. In TT loading, FROM data is taken from Plant Master.',
    category: 'Masters',
    stats: [
      { label: 'Loading Depots', value: '0', color: 'primary' },
      { label: 'High Volume Depots', value: '0', color: 'info' }
    ],
    columns: ['Company', 'Sub Company', 'Plant Code', 'Plant Location (FROM Terminal)', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'company', label: 'Company Select', type: 'select', options: ['BPCL', 'KCCL', 'RELIANCE', 'OMLV', 'OMT', 'ML', 'BG', 'IOCL'] },
      { name: 'subCompany', label: 'Sub Company Select', type: 'text', placeholder: 'e.g. HCCL, Reliance, Pradeep, Mining' },
      { name: 'plantCode', label: 'Plant Code', type: 'text', placeholder: 'e.g. 1202 or PLT-PRD-01' },
      { name: 'location', label: 'Plant Location', type: 'text', placeholder: 'e.g. Solapur Terminal' }
    ]
  },

  'toll-master': {
    title: 'Toll Master & Reports Hub',
    subtitle: 'Electronic FASTag deductions, plaza rates, double debit detection & 6 statutory fleet reports',
    category: 'Toll & FASTag',
    stats: [
      { label: 'Total Toll Outflow', value: '₹ 0', color: 'primary' },
      { label: 'Toll Deductions', value: '0', color: 'info' },
      { label: 'Active Toll Plazas', value: '0', color: 'success' },
      { label: 'Duplicate / Issues', value: '0', color: 'danger' }
    ],
    columns: ['Date & Time', 'TT No (Vehicle Plate)', 'Toll Plaza Name', 'Toll Amount (₹)', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNumber', label: 'TT No (Vehicle Plate) *', type: 'text', placeholder: 'e.g. OD05AD3877' },
      { name: 'dateTime', label: 'Toll Date & Time *', type: 'text', placeholder: 'YYYY-MM-DD HH:MM' },
      { name: 'amount', label: 'Toll Amount (₹) *', type: 'number', placeholder: 'e.g. 385.00' },
      { name: 'plaza', label: 'Toll Plaza Name *', type: 'text', placeholder: 'e.g. Panikoili Toll Plaza (NH-16)' }
    ]
  },

  'client-monthly-freight': {
    title: 'Client Monthly Freight & P&L',
    subtitle: 'Vehicle-wise monthly freight, diesel, cash advance, trip expense & net P&L sheet',
    category: 'Operations & Billing',
    stats: [
      { label: 'Monthly Fleet Profit', value: '₹ 0', color: 'success' },
      { label: 'Fleet Vehicles Monitored', value: '0', color: 'primary' }
    ],
    columns: ['SL', 'TT No', 'Engaged In', 'Trips', 'Freight', 'Profit / Loss'],
    data: []
  },

  'freight-master': {
    title: 'Freight Master',
    subtitle: 'Freight rate matrix schedules',
    category: 'Masters',
    stats: [
      { label: 'Monthly Fleet Profit', value: '₹ 0', color: 'success' },
      { label: 'Fleet Vehicles Monitored', value: '0', color: 'primary' },
      { label: 'Remuneration Engines', value: '4 Modes', color: 'warning' },
      { label: 'Rate Schedules', value: '0', color: 'info' }
    ],
    columns: ['SL', 'Company', 'Sub-Company / Client', 'Route / Slab', 'Capacity (KL)', 'Freight Rate', 'Freight Amount (₹)', 'Actions'],
    data: [],
    formFields: [
      { name: 'company', label: 'Select Company', type: 'select', options: ['OMLV', 'OMT', 'ML', 'BG'] },
      { name: 'subCompany', label: 'Sub-Company / Client', type: 'select', options: ['Pradeep', 'HCCL', 'Manyebari', 'KCCL', 'Reliance', 'MAUGALSARAI'] },
      { name: 'distanceSlab', label: 'Distance Slab', type: 'select', options: ['ABOVE 30KM', 'WITHIN 30KM (LOCAL)', 'SLAB 0-100KM', 'SLAB 101-250KM', 'SLAB 250+ KM'] },
      { name: 'capacityKL', label: 'Capacity (KL)', type: 'select', options: ['12', '14', '20', '24', '25', '28', '29', '35'] },
      { name: 'rate', label: 'Freight Rate (₹ / KL / KM)', type: 'number' },
      { name: 'rtkm', label: 'RTKM Distance (Reference)', type: 'number' }
    ]
  },

  // HIGH-PRIORITY ADDITIONAL MASTERS (Section 3.12, Page 6 & 26)
  'fuel-master': {
    title: 'Fuel Master & Dispensing Rate Settings',
    subtitle: 'Manage fuel products (HSD, MS, Petrol, AdBlue Urea), daily base rates (₹/Ltr), density calibration, pump dispensing settings and automatic tank full defaults',
    category: 'Masters',
    stats: [
      { label: 'Active Fuel Types', value: '0', color: 'primary' },
      { label: 'HSD Base Rate', value: '₹ 0 / L', color: 'info' },
      { label: 'AdBlue Urea Rate', value: '₹ 0 / Bkt', color: 'warning' },
      { label: 'Enrolled Pumps', value: '0', color: 'success' }
    ],
    columns: ['Fuel Code', 'Product Name', 'Fuel Category', 'Base Rate (₹/Ltr)', 'Density (kg/m³)', 'Dispensing Mode', 'Tank Full Default (Ltr)', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'code', label: 'Fuel / Product Code *', type: 'text', placeholder: 'e.g. FUEL-HSD-01' },
      { name: 'productName', label: 'Product Name *', type: 'text', placeholder: 'e.g. High Speed Diesel (HSD)' },
      { name: 'category', label: 'Fuel Category *', type: 'select', options: ['Diesel HSD', 'Motor Spirit MS', 'AdBlue Urea', 'Bio-Diesel'] },
      { name: 'baseRate', label: 'Base Rate per Litre / Unit (₹) *', type: 'number', placeholder: 'e.g. 89.50' },
      { name: 'density', label: 'Standard Density (kg/m³ @ 15°C)', type: 'text', placeholder: 'e.g. 830 kg/m³' },
      { name: 'dispensingMode', label: 'Dispensing Mode', type: 'select', options: ['Auto Tank Full (420 L)', 'Metered Litres', 'Standard Bucket (20L)'] },
      { name: 'tankFullDefault', label: 'Tank Full Default (Ltr)', type: 'number', placeholder: 'e.g. 420' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
    ]
  },

  'maintenance-category-master': {
    title: 'Maintenance Category Master',
    subtitle: 'Standardized vehicle maintenance heads (Engine, Tyre, Battery, Service/Lubrication, Brakes, Transmission, Electricals, Suspension, Cabin) with scheduled intervals & passing approval rules',
    category: 'Masters',
    stats: [
      { label: 'Standard Heads', value: '0', color: 'primary' },
      { label: 'Approval Workflows', value: 'Admin Verification', color: 'info' },
      { label: 'Fleet Systems', value: '0', color: 'success' }
    ],
    columns: ['Category Code', 'Category Name', 'System Classification', 'Default Vendor Type', 'Inspection Interval', 'Approval Workflow', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'code', label: 'Category Code *', type: 'text', placeholder: 'e.g. MAINT-ENG' },
      { name: 'categoryName', label: 'Maintenance Head Name *', type: 'text', placeholder: 'e.g. Engine Overhaul & Calibration' },
      { name: 'classification', label: 'System Classification *', type: 'select', options: ['Powertrain', 'Running Gear', 'Electrical', 'Preventive Service', 'Chassis & Body'] },
      { name: 'vendorType', label: 'Default Vendor Type *', type: 'select', options: ['Garage Workshop', 'Spare Parts Supplier', 'Tyre Vendor', 'Battery Vendor', 'In-House / Garage'] },
      { name: 'intervalKm', label: 'Inspection Interval (KM / Days)', type: 'text', placeholder: 'e.g. 15,000 KM or 180 Days' },
      { name: 'approvalWorkflow', label: 'Passing Approval Workflow', type: 'select', options: ['Mandatory Admin Approval', 'Auto-Verified (< ₹5,000)'] },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
    ]
  },

  'expense-category-master': {
    title: 'Expense Category Master (11 Statutory Heads)',
    subtitle: 'Standardization of the 11 statutory fleet operational expense heads (Fuel, Driver, Garage/Maintenance, Toll, Finance/EMI, Vehicle/Tyre, Administration, Fines, Tax, Paperwork, Personal)',
    category: 'Masters',
    stats: [
      { label: 'Statutory Heads', value: '0', color: 'primary' },
      { label: 'Direct Operating', value: '0', color: 'info' },
      { label: 'Financial & Admin', value: '0', color: 'warning' }
    ],
    columns: ['Head Code', 'Expense Head', 'Sub-Description & Scope', 'Ledger Classification', 'Statutory Group', 'Monthly Budget (₹)', 'Debit Impact', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'code', label: 'Head Code *', type: 'text', placeholder: 'e.g. EXP-01' },
      { name: 'expenseHead', label: 'Expense Head Name *', type: 'text', placeholder: 'e.g. Fuel (HSD & Urea)' },
      { name: 'subDescription', label: 'Sub-Description & Scope *', type: 'text', placeholder: 'Scope and details of expense' },
      { name: 'ledgerGroup', label: 'Accounting Ledger Group', type: 'select', options: ['Direct Transport Expenses', 'Direct Personnel Expenses', 'Fleet Maintenance', 'Financial Outflow', 'Administrative Overheads', 'Statutory Dues'] },
      { name: 'statutoryType', label: 'Statutory Type', type: 'select', options: ['Operational', 'Personnel', 'Financial', 'Administrative', 'Statutory'] },
      { name: 'budgetThreshold', label: 'Monthly Fleet Budget (₹)', type: 'number', placeholder: 'e.g. 150000' },
      { name: 'debitImpact', label: 'Debit Impact Destination', type: 'text', placeholder: 'e.g. Vendor Ledger / Bank Account' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
    ]
  },

  'bank-master': {
    title: 'Company Bank Account Master',
    subtitle: 'Manage corporate bank accounts, branch IFSC, account numbers, active book balances, multi-vendor disbursement authorization, and UPI QR links',
    category: 'Masters',
    stats: [
      { label: 'Total Bank Accounts', value: '0', color: 'primary' },
      { label: 'Liquid Book Balance', value: '₹ 0', color: 'success' },
      { label: 'Disbursement Mandates', value: '0', color: 'info' }
    ],
    columns: ['Account Code', 'Bank Name', 'Account Number', 'IFSC Code', 'Branch & City', 'Account Type', 'Available Balance (₹)', 'UPI ID', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'code', label: 'Account Code *', type: 'text', placeholder: 'e.g. BANK-SBI-01' },
      { name: 'companyName', label: 'Company Name', type: 'text', placeholder: 'e.g. LogiVenture / Bal Gopal' },
      { name: 'bankName', label: 'Bank Name *', type: 'text', placeholder: 'e.g. State Bank of India' },
      { name: 'accountHolder', label: 'Account Holder Name *', type: 'text', placeholder: 'e.g. OMM MAA LOGIVENTURES PVT LTD' },
      { name: 'accountNumber', label: 'Bank Account Number *', type: 'text', placeholder: 'e.g. 30291823901' },
      { name: 'ifscCode', label: 'IFSC Code *', type: 'text', placeholder: 'e.g. SBIN0000154' },
      { name: 'branch', label: 'Branch & City *', type: 'text', placeholder: 'e.g. Paradip Port Commercial Branch' },
      { name: 'accountType', label: 'Account Type *', type: 'select', options: ['Current Account', 'Cash Credit (CC)', 'Overdraft (OD)', 'Saving Account'] },
      { name: 'currentBalance', label: 'Current Available Balance (₹) *', type: 'number', placeholder: 'e.g. 4820000' },
      { name: 'openingBalanceDate', label: 'Opening Balance Date', type: 'date' },
      { name: 'upiId', label: 'UPI ID / VPA', type: 'text', placeholder: 'e.g. omlv@sbi' },
      { name: 'upiScannerImage', label: 'UPI Scanner Photo (QR)', type: 'image' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
    ]
  },

  // 2. USER SETTINGS
  'create-user': {
    title: 'User Management & Software Permissions',
    subtitle: 'Create operators, managers, supervisors & vendor accounts and configure module-by-module access permissions',
    category: "User Setting",
    stats: [
      { label: 'Total Users', value: '0', color: 'primary' },
      { label: 'Super Admins', value: '0', color: 'warning' },
      { label: 'Active Sessions', value: '0', color: 'success' }
    ],
    columns: ['SL', 'Staff Name', 'Login User ID', 'System Role', 'Software Modules Access', 'Last Login', 'Status', 'Actions'],
    data: []
  },

  'user-screen-access': {
    title: 'Manage Software Screen Access',
    subtitle: 'Granular access control matrix (Read, Create, Edit, Delete) across every module & portal in the software',
    category: "User Setting",
    stats: [
      { label: 'Configured Profiles', value: '0', color: 'primary' },
      { label: 'Modules Controlled', value: '0', color: 'info' }
    ],
    columns: ['SL', 'Staff Name', 'Login User ID', 'System Role', 'Software Modules Access', 'Last Login', 'Status', 'Actions'],
    data: []
  },

  'monthly-report': {
    title: 'Monthly Fleet & Financial Report',
    category: 'Accounts',
    columns: [],
    data: []
  },

  'bank-reconciliation': {
    title: 'Two-Excel Bank Reconciliation',
    category: 'Accounts',
    columns: [],
    data: []
  },

  'bank-flow-diagram': {
    title: 'Bank Flow & ER Diagram Builder',
    category: 'Accounts',
    columns: [],
    data: []
  },

  'petrol-pump-management': {
    title: 'Petrol Pump Management',
    category: 'Accounts',
    columns: [],
    data: []
  },

  'icon-dashboard': {
    title: 'Icon Dashboard (OS App Launcher)',
    category: 'Dashboard',
    columns: [],
    data: []
  },

  'software-flow-map': {
    title: 'Software Flow & Connection Map',
    category: 'Dashboard',
    columns: [],
    data: []
  },

  'whatsapp-api-master': {
    title: 'WhatsApp API Master',
    category: 'User Setting',
    columns: [],
    data: []
  },

  'minaki-agro': {
    title: 'Minaki Agro Agency',
    category: 'Separate Module',
    columns: [],
    data: []
  },

  // 4. EMI PAYMENTS (Image 1 Specification)
  'emi-payment-index': {
    title: 'EMI Management & Vehicle Loans',
    subtitle: 'Each TT has its own EMI record linked to financer, company hierarchy, loan reference and payment bank account',
    category: 'EMI Payments',
    stats: [
      { label: 'Monthly EMI Outflow', value: '0', color: 'primary' },
      { label: 'Active Loan Accounts', value: '0', color: 'info' },
      { label: 'Due in Next 7 Days', value: '0', color: 'success' }
    ],
    columns: ['EMI ID', 'TT Number', 'Company', 'Sub-company', 'Financer Name', 'Loan Account Number', 'Loan Amount (₹)', 'Total EMI', 'EMI Amount (₹)', 'EMI Due Date', 'Bank Account', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'emiId', label: 'EMI ID (Auto-generated)', type: 'text', readOnly: true },
      { name: 'ttNumber', label: 'TT Number (Select TT Master)', type: 'select', options: ['OD-05-AW-4821', 'OD-05-BX-9024', 'OD-14-K-7712', 'OD-02-CM-3301'] },
      { name: 'company', label: 'Company (Auto-fetch)', type: 'text' },
      { name: 'subCompany', label: 'Sub-company (Auto-fetch)', type: 'text' },
      { name: 'financerName', label: 'Financer Name (Select Financer/Vendor)', type: 'select', options: ['Tata Motors Finance Ltd', 'HDFC Bank Transport Finance', 'Sundaram Finance Ltd', 'Kotak Mahindra Commercial Vehicles', 'ICICI Bank Commercial', 'Cholamandalam Finance', 'SBI Auto Finance'] },
      { name: 'loanAccountNumber', label: 'Loan Account Number (Loan reference)', type: 'text' },
      { name: 'loanAmount', label: 'Loan Amount (Original loan amount ₹)', type: 'number' },
      { name: 'loanStartDate', label: 'Loan Start Date (Starting date)', type: 'date' },
      { name: 'totalEmi', label: 'Total EMI (Total installments)', type: 'number' },
      { name: 'emiAmount', label: 'EMI Amount (Monthly installment ₹)', type: 'number' },
      { name: 'emiDueDate', label: 'EMI Due Date (Monthly due date)', type: 'number' },
      { name: 'loanEndDate', label: 'Loan End Date (Final installment date)', type: 'date' },
      { name: 'bankAccount', label: 'Bank Account (Payment account)', type: 'select', options: ['State Bank of India (A/C: 30291823901)', 'HDFC Corporate (A/C: 502000881921)', 'Canara Commercial (A/C: 21900021008)', 'Axis Bank Corporate (A/C: 91402001182)'] },
      { name: 'status', label: 'Status (Active / Closed)', type: 'select', options: ['Active', 'Closed'] }
    ]
  },

  // 5. TT DOCUMENT (Section 8, Page 9 & 32-33)
  'tt-document-index': {
    title: 'Tanker Truck (TT) Document Compliance Vault',
    subtitle: 'Comprehensive tracking of all 9 statutory certificates: Insurance, PUCC, Fitness, State Permit, National Permit, Explosive, Calibration, Safety, and Quarter Tax',
    category: 'TT Document',
    stats: [
      { label: 'Monitored Fleet', value: '0', color: 'primary' },
      { label: 'Expired Documents', value: '0', color: 'danger' },
      { label: 'Expiring Soon (30d)', value: '0', color: 'warning' },
      { label: 'Fully Compliant', value: '0', color: 'success' }
    ],
    columns: ['TT No', 'Insurance Due', 'PUCC Due', 'Fitness Due', 'State Permit', 'National Permit', 'Explosive Due', 'Calibration Due', 'Safety Cert', 'Quarter Tax Due', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'Tanker Truck (TT No) *', type: 'text', placeholder: 'e.g. OD05Y4777' },
      { name: 'certType', label: 'Document Type *', type: 'select', options: ['Insurance', 'Fitness', 'PUCC', 'State Permit', 'National Permit', 'Explosive License', 'Calibration', 'Safety Cert', 'Quarter Tax'] },
      { name: 'dueDate', label: 'New Expiry / Due Date *', type: 'date' },
      { name: 'amount', label: 'Renewal Fee Amount (₹)', type: 'number', placeholder: 'e.g. 12500' }
    ]
  },

  'tt-document-create': {
    title: 'Create & Renew TT Document',
    subtitle: 'Configure statutory expiry dates, renew certificates with payment account details, and sync files in TT Vault',
    category: 'TT Document',
    isDashboard: true,
    stats: [
      { label: 'Active Alerts Active', value: '0', color: 'info' }
    ],
    columns: ['TT No', 'Document Type', 'Valid Period', 'Renewal Amount', 'Account', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttno', label: 'Select Tanker (TT No) *', type: 'select', options: [] },
      { name: 'InsuranceDueDate', label: 'Insurance Expiry Date', type: 'date' },
      { name: 'FitnessDueDate', label: 'Fitness Expiry Date', type: 'date' },
      { name: 'PucDueDate', label: 'PUCC Expiry Date', type: 'date' },
      { name: 'StatePermitDueDate', label: 'State Permit Expiry Date', type: 'date' },
      { name: 'NationalPermitDueDate', label: 'National Permit Expiry Date', type: 'date' },
      { name: 'ExplosiveDueDate', label: 'PESO Explosive Expiry Date', type: 'date' },
      { name: 'CaliberationDueDate', label: 'Calibration Expiry Date', type: 'date' },
      { name: 'SafetyCertDueDate', label: 'Safety Certificate Expiry Date', type: 'date' },
      { name: 'QuarterTaxDueDate', label: 'Quarter Tax Due Date', type: 'date' }
    ]
  },

  'tt-vault': {
    title: 'TT Vault — Haddi File Binders & Document Papers',
    subtitle: 'Numbered physical binder files per Tanker Truck holding uploaded PDFs and scanned certificates',
    category: 'TT Document',
    isDashboard: true
  },
  'tyre-master': {
    title: 'Tyre Master — Stock & Pricing Catalog',
    subtitle: 'Add and manage fleet tyre inventory stock, sizes, unit prices, vendors, and warranties',
    category: 'Tyres, Battery & Oil',
    isDashboard: true
  },

  'tt-document-warnings': {
    title: 'Document Expiry Warning Reports',
    subtitle: 'Filter and export vehicles with statutory documents expiring within critical deadlines',
    category: 'TT Document',
    stats: [
      { label: 'Total Due Alerts', value: '3', color: 'danger' },
      { label: 'Insurance Due', value: '1', color: 'warning' },
      { label: 'Quarter Tax Due', value: '1', color: 'warning' },
      { label: 'Calibration Due', value: '1', color: 'info' }
    ],
    columns: ['TT No', 'Certificate Type', 'Days Remaining', 'Current Expiry Date', 'Est Renewal Fee', 'Actions'],
    data: [],
    formFields: [
      { name: 'filterCert', label: 'Filter By Certificate', type: 'select', options: ['All Certificates', 'Insurance (64)', 'Fitness (43)', 'PUCC (71)', 'State Permit (8)', 'National Permit (28)', 'Explosive (32)', 'Calibration (70)', 'Safety (71)', 'Quarter Tax (14)'] }
    ]
  },

  // 6. TT LOADING & LOGISTICS
  'tt-loading-index': {
    title: 'Tanker Truck (TT) Loading & Dispatches',
    subtitle: 'Active dispatches, terminal gate exit, destination retail outlets, driver allocations, and invoice bills',
    category: 'TT Loading',
    stats: [
      { label: 'Today Dispatches', value: '0', color: 'primary' },
      { label: 'In Transit', value: '0', color: 'info' },
      { label: 'Delivered Today', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'TT No', 'From (Plant)', 'To (RO Code & Name)', 'Assigned Driver', 'Loading Date', 'Invoice No', 'Shipping Bill No', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'Tanker Truck (TT No)', type: 'select', options: ['OD-05-AW-4821', 'OD-05-BX-9024', 'OD-02-CM-3301'] },
      { name: 'fromPlant', label: 'From (Plant)', type: 'select', options: ['Paradip Terminal', 'Jatni Depot', 'Balasore Depot'] },
      { name: 'toRo', label: 'To (RO Outlet)', type: 'select', options: ['RO-10291 (Maa Tarini Fuel)', 'RO-10344 (Jagannath Petroleum)', 'RO-10499 (Utkal Highway)'] },
      { name: 'driver', label: 'Assigned Driver', type: 'text' },
      { name: 'invoiceNo', label: 'OMC Invoice No', type: 'text' },
      { name: 'shippingNo', label: 'Shipping Bill No', type: 'text' }
    ]
  },

  'tt-loading-report': {
    title: 'TT Loading Operational Audit Report',
    subtitle: 'Detailed reconciliation: HSD required vs issued, unit rate, decantation loss, and transit loss claim',
    category: 'TT Loading',
    stats: [
      { label: 'Audit Trips Processed', value: '0', color: 'primary' },
      { label: 'Avg Decantation Loss', value: '0', color: 'success' },
      { label: 'Total Transit Loss (₹)', value: '0', color: 'warning' }
    ],
    columns: ['Loading Date', 'Invoice No', 'From Plant', 'To RO', 'RTKM', 'TT No', 'Driver', 'HSD Req (L)', 'HSD Given (L)', 'Rate (₹)', 'HSD Loss (L)', 'Loss Amount (₹)', 'Actions'],
    data: [],
    formFields: [
      { name: 'fromDate', label: 'From Date', type: 'date' },
      { name: 'toDate', label: 'To Date', type: 'date' }
    ]
  },

  'vehicle-profit-loss': {
    title: 'Vehicle Profit & Loss Report',
    subtitle: 'Trip earnings vs operational overheads: freight revenue, fuel burned, tolls, driver bhatta, and net margin',
    category: 'TT Loading',
    stats: [
      { label: 'Net Fleet Profit (MTD)', value: '0', color: 'success' },
      { label: 'Total Freight Earned', value: '0', color: 'primary' },
      { label: 'Fuel & Maintenance Outflow', value: '0', color: 'warning' }
    ],
    columns: ['TT No', 'Total Trips', 'Freight Revenue', 'Fuel Cost', 'Maintenance', 'Driver Bhatta', 'Toll & Taxes', 'Net Profit (₹)', 'Margin %', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttno', label: 'Select TT No', type: 'select', options: ['All Vehicles', 'OD-05-AW-4821', 'OD-05-BX-9024', 'OD-02-CM-3301'] },
      { name: 'FromDate', label: 'From Date', type: 'date' },
      { name: 'ToDate', label: 'To Date', type: 'date' }
    ]
  },

  'tt-loading-about': {
    title: 'Bills Passing & Overview',
    subtitle: 'Consolidated summary of spare parts bills and labour bills passed through internal auditing',
    category: 'TT Loading',
    stats: [
      { label: 'Passed Bills Total', value: '0', color: 'primary' },
      { label: 'Audited Deductions', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'Job Code', 'TT No', 'Bill Type', 'Supplier / Garage Name', 'Bill No', 'Total Claimed', 'Passed Amount', 'Auditor Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'fromDate', label: 'From Date', type: 'date' },
      { name: 'toDate', label: 'To Date', type: 'date' }
    ]
  },

  'garage-bill-report': {
    title: 'Garage-Wise Bill Report',
    subtitle: 'Summary of workshop repairs, overhaul expenses, and monthly garage vendor payments',
    category: 'TT Loading',
    stats: [
      { label: 'Enrolled Garages', value: '0', color: 'primary' },
      { label: 'Monthly Repair Bills', value: '0', color: 'warning' }
    ],
    columns: ['Garage Name', 'Total Jobs Done', 'Spare Parts Total', 'Labour Charges', 'Deductions', 'Net Payable', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'GarageName', label: 'Select Garage', type: 'select', options: ['All Garages', 'Maa Hingula Heavy Workshop', 'Radha Krishna Body Builders', 'Star Diesel Injection Service'] },
      { name: 'FromDate', label: 'From Date', type: 'date' },
      { name: 'ToDate', label: 'To Date', type: 'date' }
    ]
  },

  'tt-wise-report': {
    title: 'TT-Wise Performance Report',
    subtitle: 'Consolidated lifetime and financial year performance breakdown per vehicle',
    category: 'TT Loading',
    stats: [
      { label: 'Fleet Trips Tracked', value: '0', color: 'primary' },
      { label: 'Fuel Consumed', value: '0', color: 'info' }
    ],
    columns: ['TT No', 'Total Trips Completed', 'Total Fuel Litres', 'Total Freight Earned (₹)', 'Net Transit Loss (₹)', 'Operating Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'search', label: 'Search TT No', type: 'text' }
    ]
  },

  'fuel-report': {
    title: 'Fuel Dispensing Report',
    subtitle: 'Petrol pump fuel logs, quantity in litres, price per unit (PPU), and monthly fuel spend',
    category: 'TT Loading',
    stats: [
      { label: 'Monthly Fuel Dispensed', value: '0', color: 'primary' },
      { label: 'Avg Fuel Price', value: '0', color: 'info' },
      { label: 'Total Fuel Expense', value: '0', color: 'warning' }
    ],
    columns: ['Date', 'TT No', 'Fuel Station / Pump Name', 'Fuel Qty (Litres)', 'Price Per Unit (PPU)', 'Total Amount (₹)', 'Driver Ack', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttno', label: 'Select TT No', type: 'select', options: ['OD-05-AW-4821', 'OD-05-BX-9024', 'OD-02-CM-3301'] },
      { name: 'fromDate', label: 'From Date', type: 'date' },
      { name: 'toDate', label: 'To Date', type: 'date' }
    ]
  },

  // 7. DRIVER EXPENSE (Image 2: DRIVER PAYMENT Specification)
  'driver-expense-index': {
    title: 'Driver Payment & Expense Registry',
    subtitle: 'Track driver disbursements: Salary, Advance, Trip Fooding [Debit], and Shortage Deduction [Credit] with UTR reference',
    category: 'Driver Expense',
    stats: [
      { label: 'Trip Advances Issued', value: '0', color: 'primary' },
      { label: 'Pending Settlements', value: '0', color: 'warning' },
      { label: 'Cleared This Month', value: '0', color: 'success' }
    ],
    columns: ['Transaction ID', 'TT No.', 'Driver Name', 'Transaction Date', 'Transaction Mode', 'UTR / Reference No.', 'Transaction Type', 'Disbursed Amount (₹)', 'Pending Balance', 'Actions'],
    data: [],
    formFields: [
      { name: 'transactionId', label: 'Transaction ID (Auto-generated)', type: 'text', readOnly: true },
      { name: 'ttNo', label: 'TT No. (Dropdown - Select vehicle/truck)', type: 'select', options: ['OD-05-AW-4821', 'OD-05-BX-9024', 'OD-14-K-7712', 'OD-02-CM-3301'] },
      { name: 'driver', label: 'Driver Name (Auto-fetch assigned to TT)', type: 'text' },
      { name: 'date', label: 'Transaction Date (Date picker)', type: 'date' },
      { name: 'mode', label: 'Transaction Mode (Dropdown)', type: 'select', options: ['Cash', 'Bank', 'UPI', 'NEFT', 'RTGS'] },
      { name: 'utr', label: 'UTR / Reference No. (Bank or UPI reference)', type: 'text' },
      { name: 'type', label: 'Transaction Type (Dropdown)', type: 'select', options: ['Salary [DEBIT]', 'Advance [DEBIT]', 'Trip / Fooding [DEBIT]', 'Shortage [CREDIT]'] },
      { name: 'amount', label: 'Amount (₹)', type: 'number' }
    ]
  },

  // 8. SCRAP ENTRY
  'scrap-master-index': {
    title: 'Scrap & Salvage Master',
    subtitle: 'Track replaced vehicle parts, worn tyres, battery salvages, and disposal records with photo proofs',
    category: 'Scrap Entry',
    stats: [
      { label: 'Salvaged Tyres', value: '0', color: 'primary' },
      { label: 'Battery Cores', value: '0', color: 'info' },
      { label: 'Recovered Scrap Value', value: '0', color: 'success' }
    ],
    columns: ['Sl', 'Date', 'TT No', 'Scrap Item Description', 'Quantity', 'Inspection Photo 1', 'Inspection Photo 2', 'Salvage Value', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'TT No', type: 'text' },
      { name: 'item', label: 'Scrapped Item Name', type: 'text' },
      { name: 'qty', label: 'Quantity', type: 'number' },
      { name: 'val', label: 'Estimated Scrap Value (₹)', type: 'number' }
    ]
  },

  // 9. DAILY MAINTENANCE
  'daily-maintenance-index': {
    title: 'Daily Maintenance Register',
    subtitle: 'Daily workshop part replacements, consumables, supplier invoices, GST calculation, and office vouchers',
    category: 'Daily Maintenance',
    stats: [
      { label: 'Parts Replaced (MTD)', value: '0', color: 'primary' },
      { label: 'Daily Workshop Spend', value: '0', color: 'warning' }
    ],
    columns: ['SL', 'TT NO', 'Supplier Name', 'Part Name', 'Date', 'Sub Total (₹)', 'Discount (₹)', 'GST (18%)', 'Grand Total (₹)', 'Invoice Image', 'Status', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'Vehicle (TT No)', type: 'text' },
      { name: 'supplier', label: 'Supplier Name', type: 'text' },
      { name: 'partName', label: 'Spare Part Description', type: 'text' },
      { name: 'subTotal', label: 'Taxable Subtotal (₹)', type: 'number' },
      { name: 'gst', label: 'GST Amount (₹)', type: 'number' }
    ]
  },

  // 10. UREA ENTRY
  'urea-index': {
    title: 'Urea / DEF (Diesel Exhaust Fluid) Master',
    subtitle: 'BS6 emission compliance DEF replenishment records, dispensing stations, and total cost',
    category: 'Urea Entry',
    stats: [
      { label: 'Urea Dispensed (MTD)', value: '0', color: 'primary' },
      { label: 'Avg Rate per Litre', value: '0', color: 'info' }
    ],
    columns: ['Sl', 'Oil Company', 'TT No', 'Dispensed Date', 'DEF Bucket/Dispenser', 'Total Qty (Litres)', 'Rate (₹/L)', 'Total Amount (₹)', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'TT No', type: 'text' },
      { name: 'qty', label: 'Quantity (Litres)', type: 'number' },
      { name: 'rate', label: 'Rate per Litre (₹)', type: 'number' }
    ]
  },

  // 11. VOUCHER MASTER
  'voucher-master-index': {
    title: 'Financial Voucher Master',
    subtitle: 'Cash and bank transaction vouchers, receipts, expense journal vouchers, and scanned proofs',
    category: 'Voucher Master',
    stats: [
      { label: 'Vouchers Processed', value: '0', color: 'primary' },
      { label: 'Total Value', value: '0', color: 'success' }
    ],
    columns: ['Sl', 'Voucher No', 'Date', 'OMC Company', 'TT No', 'Voucher Head / Purpose', 'Scanned Bill', 'Total Amount (₹)', 'Remark / Notes', 'Actions'],
    data: [],
    formFields: [
      { name: 'voucherNo', label: 'Voucher Number', type: 'text' },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'ttNo', label: 'Vehicle (TT No)', type: 'text' },
      { name: 'head', label: 'Expense Head', type: 'text' },
      { name: 'amount', label: 'Total Amount (₹)', type: 'number' },
      { name: 'remark', label: 'Remark', type: 'text' }
    ]
  },

  // 12. MAINTENANCE & JOB CARDS
  'reported-problem-index': {
    title: 'Driver Reported Breakdown Problems',
    subtitle: 'Driver breakdown incident logs, symptom description, current vehicle odometer, and priority dispatch',
    category: 'Maintenance',
    stats: [
      { label: 'Open Issues', value: '0', color: 'danger' },
      { label: 'Assigned to Garage', value: '0', color: 'warning' },
      { label: 'Resolved This Week', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'Reported Date', 'Report Code', 'TT No', 'Driver Name', 'Current ODO KM', 'Reported Symptom', 'Priority', 'Actions'],
    data: [],
    formFields: [
      { name: 'ttNo', label: 'Vehicle TT No', type: 'text' },
      { name: 'driver', label: 'Reporting Driver', type: 'text' },
      { name: 'km', label: 'Current Odometer KM', type: 'number' },
      { name: 'symptom', label: 'Problem Description', type: 'text' },
      { name: 'priority', label: 'Priority Level', type: 'select', options: ['High Urgent', 'Medium', 'Normal'] }
    ]
  },

  'job-card-index': {
    title: 'Workshop Job Card Workflow',
    subtitle: 'Work orders issued to internal and authorized third-party garages with diagnosis and mechanic assignment',
    category: 'Maintenance',
    stats: [
      { label: 'Active Job Cards', value: '0', color: 'primary' },
      { label: 'Completed Today', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'Job Code', 'Job Date', 'Report Code', 'TT No', 'Assigned Garage', 'Mechanic', 'Diagnosis & Work', 'Status', 'Completed Date', 'Actions'],
    data: [],
    formFields: [
      { name: 'jobCode', label: 'Job Code', type: 'text' },
      { name: 'ttNo', label: 'TT No', type: 'text' },
      { name: 'garage', label: 'Garage Name', type: 'text' },
      { name: 'mechanic', label: 'Assigned Mechanic', type: 'text' },
      { name: 'diag', label: 'Work Order Details', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['In Progress', 'Completed', 'Awaiting Spares'] }
    ]
  },

  'spare-parts-bill-index': {
    title: 'Spare Parts Invoices',
    subtitle: 'Supplier invoices for spare parts fitted during vehicle repairs, submitted for audit passing',
    category: 'Maintenance',
    stats: [
      { label: 'Pending Parts Bills', value: '0', color: 'warning' },
      { label: 'Passed This Month', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'Job Code', 'TT No', 'Bill Date', 'Supplier Name', 'Supplier Bill No', 'Total Claimed (₹)', 'Approved Passing (₹)', 'Scanned Bill', 'Actions'],
    data: [],
    formFields: [
      { name: 'jobCode', label: 'Job Code', type: 'text' },
      { name: 'ttNo', label: 'Vehicle TT No', type: 'text' },
      { name: 'supplier', label: 'Supplier Name', type: 'text' },
      { name: 'billNo', label: 'Supplier Bill No', type: 'text' },
      { name: 'amount', label: 'Total Invoiced Amount (₹)', type: 'number' }
    ]
  },

  'labour-bill-index': {
    title: 'Labour & Workshop Repair Bills',
    subtitle: 'Invoices for garage labour, mechanical service charges, welding, and overhaul work',
    category: 'Maintenance',
    stats: [
      { label: 'Pending Labour Bills', value: '0', color: 'warning' },
      { label: 'Passed This Month', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'TT No', 'Job Code', 'Bill Date', 'Garage Name', 'Labour Bill No', 'Total Claimed (₹)', 'Approved Passing (₹)', 'Bill Slip', 'Actions'],
    data: [],
    formFields: [
      { name: 'jobCode', label: 'Job Code', type: 'text' },
      { name: 'ttNo', label: 'Vehicle TT No', type: 'text' },
      { name: 'garage', label: 'Garage Name', type: 'text' },
      { name: 'amount', label: 'Labour Amount (₹)', type: 'number' }
    ]
  },

  // 13. PASSING & APPROVAL SCREENS
  'passing-spare-parts': {
    title: 'Passing Screen - Spare Parts Bill Approval',
    subtitle: 'Senior auditor verification screen: inspect itemized spare parts, discounts, GST, and authorize passing payout',
    category: 'Passing & Approvals',
    isPassingScreen: true,
    stats: [
      { label: 'Bills Awaiting Passing', value: '0', color: 'warning' },
      { label: 'Claimed Value', value: '0', color: 'primary' },
      { label: 'Auditor Savings MTD', value: '0', color: 'success' }
    ],
    columns: ['Sl No', 'Job Code', 'TT No', 'Bill Date', 'Supplier Name', 'Part Item Name', 'Taxable (₹)', 'Disc (₹)', 'GST %', 'Total (₹)', 'Passing Amount (₹)', 'Decision', 'Actions'],
    data: [],
    formFields: [
      { name: 'passedAmount', label: 'Approved Passing Amount (₹)', type: 'number' },
      { name: 'auditNote', label: 'Auditor Approval Remark / Reason', type: 'text' }
    ]
  },

  'passing-labour-bill': {
    title: 'Passing Screen - Labour Bill Approval',
    subtitle: 'Review workshop service hours, standard labour rates, and authorize final passing disbursement',
    category: 'Passing & Approvals',
    isPassingScreen: true,
    stats: [
      { label: 'Labour Bills in Queue', value: '0', color: 'warning' },
      { label: 'Pending Claim Value', value: '0', color: 'primary' }
    ],
    columns: ['Sl No', 'Job Code', 'Bill Date', 'Garage Name', 'Labour Bill No', 'Vehicle TT No', 'Claimed Amount (₹)', 'Approved Passing (₹)', 'Audit Decision', 'Actions'],
    data: [],
    formFields: [
      { name: 'passedAmount', label: 'Approved Passing Amount (₹)', type: 'number' },
      { name: 'auditNote', label: 'Auditor Decision Remarks', type: 'text' }
    ]
  },

  'passing-trip-expense': {
    title: 'Passing Screen - Driver Trip Expenses',
    subtitle: 'Verify driver road toll receipts, police/check-post incident expenses, and finalize passing amount',
    category: 'Passing & Approvals',
    isPassingScreen: true,
    stats: [
      { label: 'Trip Vouchers Pending', value: '0', color: 'warning' },
      { label: 'Claimed Trip Expenses', value: '0', color: 'primary' }
    ],
    columns: ['Sl No', 'Voucher No', 'Trip Date', 'TT No', 'Driver Name', 'Loading Plant', 'Destination RO', 'Claimed Amount (₹)', 'Approved Passing (₹)', 'Decision', 'Actions'],
    data: [],
    formFields: [
      { name: 'passedAmount', label: 'Approved Trip Passing Amount (₹)', type: 'number' },
      { name: 'auditNote', label: 'Audit Deduction Note', type: 'text' }
    ]
  },

  'menu-adjustment': {
    title: 'Menu Adjustment',
    subtitle: 'Drag & drop to arrange your personal sidebar menu & submenu order',
    category: "User's Setting",
    data: []
  }
};
