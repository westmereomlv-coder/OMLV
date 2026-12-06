import { excelHelper } from './excelHelper';

export const SAMPLE_EXCEL_TEMPLATES = {
  'tt-master': {
    fileName: '01_TT_Master_Sample.xlsx',
    sheetName: 'TT_Master',
    data: [
      {
        'TT No': 'OD-05-AW-4821',
        'Company': 'BPCL',
        'Company Code': 'BPCL',
        'Sub Company': 'BPCL Paradip',
        'Driver Name': 'Amit Kumar',
        'Manage by Manager': 'Lata Behera',
        'Capacity (KL)': 24,
        'No. of Wheels': 10,
        'Engine No': 'ENG-992148',
        'Chassis No': 'MAT448012E4A9811',
        'Manufacture / Model': 'Tata Motors LPT 3518',
        'Status': 'Active',
        'Mileage (km/l)': 3.8
      },
      {
        'TT No': 'OD-05-BX-9024',
        'Company': 'RELIANCE',
        'Company Code': 'RELIANCE',
        'Sub Company': 'Omma Transport Reliance',
        'Driver Name': 'Sunil Mohanty',
        'Manage by Manager': 'Rajesh Sharma',
        'Capacity (KL)': 20,
        'No. of Wheels': 10,
        'Engine No': 'ENG-881204',
        'Chassis No': 'MB134812A2B7719',
        'Manufacture / Model': 'Ashok Leyland 2820',
        'Status': 'Active',
        'Mileage (km/l)': 4.1
      }
    ]
  },

  'company-master': {
    fileName: '02_Company_Master_Sample.xlsx',
    sheetName: 'Company_Master',
    data: [
      {
        'Company Name': 'Bharat Petroleum (BPCL)',
        'Company Code': 'BPCL',
        'Description': 'BPCL Terminal & Retail Outlet Haulage'
      },
      {
        'Company Name': 'Kashvi Consortium (KCCL)',
        'Company Code': 'KCCL',
        'Description': 'KCCL Mining & Regional Depot Logistics'
      },
      {
        'Company Name': 'Reliance Petroleum',
        'Company Code': 'RELIANCE',
        'Description': 'Reliance Interstate Long-Haul Operations'
      }
    ]
  },

  'plant-master': {
    fileName: '03_Plant_Master_Sample.xlsx',
    sheetName: 'Plant_Master',
    data: [
      {
        'Company': 'BPCL',
        'Sub Company': 'Pradeep',
        'Plant Code': 'PLT-PRD-01',
        'Plant Location': 'Paradip Coastal Terminal'
      },
      {
        'Company': 'KCCL',
        'Sub Company': 'HCCL',
        'Plant Code': '1202',
        'Plant Location': 'Solapur Terminal'
      },
      {
        'Company': 'RELIANCE',
        'Sub Company': 'Reliance',
        'Plant Code': 'PLT-JTN-02',
        'Plant Location': 'Jatni, Khordha Dist'
      }
    ]
  },

  'depo-master': {
    fileName: '03B_Depo_Master_Reliance_Sample.xlsx',
    sheetName: 'Depo_Master',
    data: [
      {
        'From Depo': 'Jamnagar Depot',
        'To Depo': 'Solapur RO Depot',
        'RTKM (km)': 962,
        'Company': 'RELIANCE'
      },
      {
        'From Depo': 'Jatni Terminal',
        'To Depo': 'Chasola Depot',
        'RTKM (km)': 180,
        'Company': 'RELIANCE'
      }
    ]
  },

  'ro-master': {
    fileName: '04_RO_Master_Sample.xlsx',
    sheetName: 'RO_Master',
    data: [
      {
        'RO Code': '1302',
        'RO Name': 'SHEKHAR PETROLEUM',
        'Plant / Depo': 'Paradip Coastal Terminal',
        'Location': 'NH-52, Solapur Bypass',
        'Distance (RTKM)': 942,
        'Contact No': '9876543210'
      },
      {
        'RO Code': '1144',
        'RO Name': 'JANATA SERVICE STATION',
        'Plant / Depo': 'Chasola Depot',
        'Location': 'State Highway 10, Chasola',
        'Distance (RTKM)': 1062,
        'Contact No': '9554321000'
      },
      {
        'RO Code': '1408',
        'RO Name': 'BEHERA FILLING CENTRE',
        'Plant / Depo': 'Solapur Terminal',
        'Location': 'Station Road, Balasore',
        'Distance (RTKM)': 960,
        'Contact No': '9437088192'
      }
    ]
  },

  'reliance-ro-master': {
    fileName: '04B_RO_Master_Reliance_Sample.xlsx',
    sheetName: 'Reliance_RO_Master',
    data: [
      {
        'RO Name': 'SHREE RELIANCE FUEL POINT',
        'Depo': 'Jamnagar Depot → Solapur RO Depot',
        'Location': 'NH-65, Solapur',
        'Distance (RTKM)': 962
      },
      {
        'RO Name': 'JATNI RELIANCE PUMP',
        'Depo': 'Jatni Terminal → Chasola Depot',
        'Location': 'Chasola Main Road',
        'Distance (RTKM)': 180
      }
    ]
  },

  'customer-master': {
    fileName: '05_Customer_Master_Sample.xlsx',
    sheetName: 'Customer_Master',
    data: [
      {
        'Customer Name': 'Bharat Petroleum Corporation Ltd',
        'Contact No': '9820041760'
      },
      {
        'Customer Name': 'Reliance Industries Petroleum Division',
        'Contact No': '9825012345'
      },
      {
        'Customer Name': 'Kashvi Consortium (KCCL)',
        'Contact No': '9437022001'
      }
    ]
  },

  'employee-master': {
    fileName: '06_Employee_Master_Sample.xlsx',
    sheetName: 'Employee_Master',
    data: [
      {
        'Designation': 'Driver',
        'Name': 'Amit Kumar',
        'DL No': 'OD052014008912',
        'PL No': '',
        'Assigned TT No': '',
        'Contact No': '9861088291',
        'Bank Name': 'State Bank of India',
        'Bank A/C Number': '30291823901',
        'IFSC Code': 'SBIN0001824',
        'Address': 'Solapur Road, Solapur',
        'Pincode': '413001',
        'Scanner (UPI)': 'amitkumar@sbi',
        'Outstanding (₹)': 0
      },
      {
        'Designation': 'Manager',
        'Name': 'Lata Behera',
        'DL No': '',
        'PL No': 'PL-102',
        'Assigned TT No': '',
        'Contact No': '9437055122',
        'Bank Name': 'HDFC Bank',
        'Bank A/C Number': '50100291823',
        'IFSC Code': 'HDFC0000122',
        'Address': 'Unit 4, Bhubaneswar',
        'Pincode': '751001',
        'Scanner (UPI)': 'latabehera@hdfcbank',
        'Outstanding (₹)': 0
      },
      {
        'Designation': 'Helper',
        'Name': 'Sunil Mohanty',
        'DL No': '',
        'PL No': '',
        'Assigned TT No': '',
        'Contact No': '9437188210',
        'Bank Name': 'Punjab National Bank',
        'Bank A/C Number': '19200021008',
        'IFSC Code': 'PUNB0192000',
        'Address': 'Cuttack Road, Cuttack',
        'Pincode': '753001',
        'Scanner (UPI)': 'sunil@pnb',
        'Outstanding (₹)': 0
      }
    ]
  },

  'vendor-master': {
    fileName: '07_Vendor_Master_Sample.xlsx',
    sheetName: 'Vendor_Master',
    data: [
      {
        'Vendor Code': 'VND-PMP-001',
        'Vendor Name': 'IOCL Paradip Terminal Pump',
        'Vendor Category': 'HSD/Pump Vendor',
        'Contact Number': '9437012345',
        'Address': 'NH-53, Near Gate No 2, Paradip Port',
        'Opening Balance': 0,
        'Payment Terms': '30 Days Credit',
        'Pump Name': 'IOCL Paradip Terminal Pump',
        'Pump Location': 'Paradip Port',
        'Diesel Rate': 89.50,
        'Status': 'Active'
      },
      {
        'Vendor Code': 'VND-GAR-001',
        'Vendor Name': 'Maa Tarini Auto Garage',
        'Vendor Category': 'Maintenance Vendor',
        'Contact Number': '9861088291',
        'Address': 'Cuttack Road, Bhubaneswar',
        'Opening Balance': 0,
        'Payment Terms': '15 Days Credit',
        'Pump Name': '',
        'Pump Location': '',
        'Diesel Rate': '',
        'Status': 'Active'
      },
      {
        'Vendor Code': 'VND-TYR-001',
        'Vendor Name': 'Kalinga Radial Tyre Hub',
        'Vendor Category': 'Tyre Vendor',
        'Contact Number': '9937144102',
        'Address': 'Industrial Estate, Jagatsinghpur',
        'Opening Balance': 0,
        'Payment Terms': '30 Days Credit',
        'Pump Name': '',
        'Pump Location': '',
        'Diesel Rate': '',
        'Status': 'Active'
      }
    ]
  },

  'account-ledger': {
    fileName: '08_Ledger_Master_Sample.xlsx',
    sheetName: 'Ledger_Master',
    data: [
      {
        'Ledger Name': 'High Speed Diesel (HSD) Fuel Account',
        'Ledger Category': 'TT',
        'Nickname': 'HSD Fuel Paradip',
        'Opening Balance (₹)': 0,
        'Balance Type': 'Debit',
        'Address': 'Gate 2, Paradip Port Road',
        'Contact No': '9437055122',
        'Bank Name': 'State Bank of India',
        'Account Number': '30291823901',
        'IFSC Code': 'SBIN0001824',
        'Account Group': 'Direct Fleet Operating Expenses'
      },
      {
        'Ledger Name': 'Maa Tarini Auto Garage Ledger',
        'Ledger Category': 'Garage',
        'Nickname': 'Garage Bhubaneswar',
        'Opening Balance (₹)': 0,
        'Balance Type': 'Credit',
        'Address': 'Cuttack Road, Bhubaneswar',
        'Contact No': '9861088291',
        'Bank Name': 'Canara Bank',
        'Account Number': '21900021008',
        'IFSC Code': 'CNRB0002190',
        'Account Group': 'Sundry Creditors / Vendors'
      }
    ]
  },

  'toll-master': {
    fileName: '09_Toll_Master_Sample.xlsx',
    sheetName: 'Toll_Fastag',
    data: [
      {
        'TT NO': 'OD-05-AW-4821',
        'TOLL DATE & TIME': '18-09-2026 14:22:10',
        'AMT.': 385.00,
        'TOLL PLAZA': 'Panikoili Toll Plaza (NH-16)'
      },
      {
        'TT NO': 'OD-05-AW-4821',
        'TOLL DATE & TIME': '18-09-2026 11:05:40',
        'AMT.': 260.00,
        'TOLL PLAZA': 'Manguli Toll Plaza (NH-16)'
      },
      {
        'TT NO': 'OD-05-BX-9024',
        'TOLL DATE & TIME': '17-09-2026 19:40:15',
        'AMT.': 190.00,
        'TOLL PLAZA': 'Pipili Toll Plaza (SH-60)'
      }
    ]
  },

  'freight-master': {
    fileName: '10_Freight_Master_Sample.xlsx',
    sheetName: 'Freight_Rates',
    data: [
      {
        'Company': 'OMLV',
        'Sub-Company': 'Pradeep',
        'Distance Slab': 'ABOVE 30KM',
        'Capacity (KL)': 20,
        'Freight Rate (₹/KL/KM)': 2.7749
      },
      {
        'Company': 'OMLV',
        'Sub-Company': 'HCCL',
        'Distance Slab': 'ABOVE 30KM',
        'Capacity (KL)': 24,
        'Freight Rate (₹/KL/KM)': 2.6308
      }
    ]
  },

  'reliance-freight-master': {
    fileName: '10B_Reliance_Freight_Master_Sample.xlsx',
    sheetName: 'Reliance_Freight_Rates',
    data: [
      {
        'Company': 'OMT',
        'Sub-Company': 'Reliance',
        'Distance Slab': 'ABOVE 60KM',
        'Route From': 'KAKINADA',
        'Route To': 'GIRISOLA',
        'Capacity (KL)': 20,
        'Rate (₹)': 2.1433,
        'Formula': 'RATE_X_KL_X_RTKM'
      },
      {
        'Company': 'OMT',
        'Sub-Company': 'Reliance',
        'Distance Slab': 'ABOVE 60KM',
        'Route From': 'GIRISOLA',
        'Route To': 'ANYWHERE',
        'Capacity (KL)': 20,
        'Rate (₹)': 2.1776,
        'Formula': 'RATE_X_KL_X_RTKM'
      },
      {
        'Company': 'OMT',
        'Sub-Company': 'Reliance',
        'Distance Slab': 'BELOW 60KM',
        'Route From': 'GIRISOLA',
        'Route To': 'ANYWHERE',
        'Capacity (KL)': 20,
        'Rate (₹)': 140,
        'Formula': 'RATE_X_KL'
      }
    ]
  },

  'fuel-master': {
    fileName: '11_Fuel_Master_Sample.xlsx',
    sheetName: 'Fuel_Master',
    data: [
      {
        'Fuel Code': 'FUEL-HSD-01',
        'Product Name': 'High Speed Diesel (HSD)',
        'Fuel Category': 'Diesel HSD',
        'Base Rate (₹/Ltr)': 89.50,
        'Density (kg/m³)': '830 kg/m³',
        'Dispensing Mode': 'Auto Tank Full (420 L)',
        'Tank Full Default (Ltr)': 420,
        'Status': 'Active'
      },
      {
        'Fuel Code': 'FUEL-UREA-01',
        'Product Name': 'AdBlue / DEF Urea Solution',
        'Fuel Category': 'AdBlue Urea',
        'Base Rate (₹/Ltr)': 62.00,
        'Density (kg/m³)': '1090 kg/m³',
        'Dispensing Mode': 'Standard Bucket (20L)',
        'Tank Full Default (Ltr)': 40,
        'Status': 'Active'
      }
    ]
  },

  'maintenance-category-master': {
    fileName: '12_Maintenance_Category_Sample.xlsx',
    sheetName: 'Maintenance_Categories',
    data: [
      {
        'Category Code': 'MAINT-ENG',
        'Category Name': 'Engine Overhaul & Calibration',
        'System Classification': 'Powertrain',
        'Default Vendor Type': 'Garage Workshop',
        'Inspection Interval': '15,000 KM',
        'Approval Workflow': 'Mandatory Admin Approval',
        'Status': 'Active'
      },
      {
        'Category Code': 'MAINT-TYRE',
        'Category Name': 'Tyre Servicing & Replacement',
        'System Classification': 'Running Gear',
        'Default Vendor Type': 'Tyre Vendor',
        'Inspection Interval': '40,000 KM',
        'Approval Workflow': 'Mandatory Admin Approval',
        'Status': 'Active'
      }
    ]
  },

  'expense-category-master': {
    fileName: '13_Expense_Category_Sample.xlsx',
    sheetName: 'Expense_Categories',
    data: [
      {
        'Head Code': 'EXP-01',
        'Expense Head': 'Fuel (HSD & Urea)',
        'Sub-Description & Scope': 'Diesel (HSD) & AdBlue Urea Fuel Outflow',
        'Ledger Classification': 'Direct Transport Expenses',
        'Statutory Group': 'Operational',
        'Monthly Budget (₹)': 1200000,
        'Debit Impact': 'Vendor Ledger / Petrol Pump',
        'Status': 'Active'
      },
      {
        'Head Code': 'EXP-02',
        'Expense Head': 'Driver Remuneration',
        'Sub-Description & Scope': 'Driver Salary, Advance & Trip Bhatta',
        'Ledger Classification': 'Direct Personnel Expenses',
        'Statutory Group': 'Personnel',
        'Monthly Budget (₹)': 350000,
        'Debit Impact': 'Driver Ledger',
        'Status': 'Active'
      }
    ]
  },

  'bank-master': {
    fileName: '14_Bank_Master_Sample.xlsx',
    sheetName: 'Bank_Accounts',
    data: [
      {
        'Account Code': 'BANK-SBI-01',
        'Bank Name': 'State Bank of India',
        'Account Holder': 'OMM MAA LOGIVENTURES PVT LTD',
        'Account Number': '30291823901',
        'IFSC Code': 'SBIN0000154',
        'Branch & City': 'Paradip Port Commercial Branch',
        'Account Type': 'Current Account',
        'Available Balance (₹)': 4820000,
        'UPI ID': 'omlv@sbi',
        'Status': 'Active'
      }
    ]
  },

  'salary-master': {
    fileName: '15_Salary_Master_Sample.xlsx',
    sheetName: 'Salary_Master',
    data: [
      {
        'Rule Code': 'SAL-BPCL-01',
        'TT No': 'ALL VEHICLES',
        'Freight Report Link': 'BPCL',
        'Calculation Type': 'Fixed + Per Trip (BPCL/KCCL)',
        'Trip Rate / KM Rate': 1200,
        'Base Fixed Amount (₹)': 8500,
        'Helper Allowance': 0
      },
      {
        'Rule Code': 'SAL-REL-01',
        'TT No': 'ALL VEHICLES',
        'Freight Report Link': 'RELIANCE',
        'Calculation Type': 'KM Rate (Driver + Helper Fixed Amt) [Reliance]',
        'Trip Rate / KM Rate': 6,
        'Base Fixed Amount (₹)': 0,
        'Helper Allowance': 3500
      }
    ]
  },

  'tt-document-index': {
    fileName: '16_TT_Documents_Sample.xlsx',
    sheetName: 'TT_Documents',
    data: [
      {
        'TT No': 'OD-05-AW-4821',
        'Insurance Due': '2027-03-15',
        'PUCC Due': '2026-12-30',
        'Fitness Due': '2027-06-20',
        'State Permit': '2027-01-10',
        'National Permit': '2027-08-05',
        'Explosive Due': '2027-09-12',
        'Calibration Due': '2027-04-18',
        'Safety Cert': '2027-05-22',
        'Quarter Tax Due': '2026-12-31'
      }
    ]
  },

  'tt-loading-report': {
    fileName: '17_TT_Loading_Report_Sample.xlsx',
    sheetName: 'Loading_Report',
    data: [
      {
        'TT NO': 'OD-05-AW-4821',
        'TOLL DATE & TIME': '20-09-2026 14:20:00',
        'AMT.': 385.00,
        'TOLL PLAZA': 'Panikoili Toll Plaza (NH-16)'
      }
    ]
  },

  'create-user': {
    fileName: '18_User_Setting_Sample.xlsx',
    sheetName: 'Users',
    data: [
      {
        'Staff Name': 'Sunil Kumar Behera',
        'Login User ID': 'sunil_ops',
        'Password': 'fleet@2026',
        'System Role': 'Fleet Manager'
      },
      {
        'Staff Name': 'Pradeep Nayak',
        'Login User ID': 'pradeep_sup',
        'Password': 'sup@2026',
        'System Role': 'Fleet Supervisor'
      }
    ]
  }
};

/**
 * Downloads a pre-configured sample Excel file for the specified page.
 * If not specifically defined, dynamically generates a template from pageConfig columns/formFields.
 */
export const downloadSampleExcelForPage = (pageId, config = {}) => {
  const template = SAMPLE_EXCEL_TEMPLATES[pageId];

  if (template) {
    excelHelper.exportToExcel(template.data, template.fileName, template.sheetName);
    return;
  }

  // Dynamic fallback for any other page: build template from config.columns
  const cleanCols = (config.columns || [])
    .filter(col => !['Actions', 'Action', 'SL', 'Sl', 'Sl No', 'Sl. No', '#'].includes(col));

  const sampleRows = [];
  if (config.data && config.data.length > 0) {
    config.data.slice(0, 3).forEach(item => {
      const row = {};
      cleanCols.forEach(col => {
        const normCol = col.toLowerCase().replace(/[^a-z0-9]/g, '');
        const key = Object.keys(item).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normCol) ||
                    Object.keys(item).find(k => col.toLowerCase().includes(k.toLowerCase())) ||
                    col;
        row[col] = item[key] !== undefined ? item[key] : '';
      });
      sampleRows.push(row);
    });
  }

  if (sampleRows.length === 0) {
    const blankRow = {};
    cleanCols.forEach(col => { blankRow[col] = ''; });
    sampleRows.push(blankRow);
  }

  const fileName = `${pageId.replace(/-/g, '_')}_sample.xlsx`;
  const sheetName = config.title ? config.title.slice(0, 28).replace(/[^a-zA-Z0-9]/g, '_') : 'Sample';

  excelHelper.exportToExcel(sampleRows, fileName, sheetName);
};
