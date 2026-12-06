# OMLV Fleet & Logistics Management — Excel Import Templates & Schema Guide

This document defines the exact specifications, column header schemas, accepted data formats, validation rules, and sample data rows for importing Excel spreadsheets (`.xlsx`, `.xls`, `.csv`) into every module of the OMLV Fleet Management Application.

> **Purpose for AI Generators**:  
> You can pass this entire document to ChatGPT, Claude, or any Python/Node.js script to automatically generate realistic, pre-populated Excel sample files (`.xlsx`) for clients.

---

## 🛠️ Universal Import Engine Features

1. **Flexible Header Recognition**: The import engine uses case-insensitive matching and automatically recognizes common column name variations (e.g., `TT Number`, `TT No`, `Tanker No`, `Vehicle No`).
2. **Inline Spreadsheet Editing**: After uploading an Excel file, admins can preview all rows and columns in an interactive grid, edit cell values directly, add new rows, or delete erroneous rows before committing to the database.
3. **Live Upload Loader**: A real-time spinner and upload progress indicator prevents duplicate submissions during bulk Firestore synchronization.
4. **Duplicate Prevention**: Core entities (RO Codes, TT Numbers, Company Codes, GSTNs, Employee Names, Vendor Names) are checked against existing database records to prevent duplicate entries.
5. **Instant Reactive Refresh**: Once import is confirmed, the page table immediately reloads and displays the newly saved records.

---

## 📋 Module Specifications & Sample Data

---

### 1. TT Master (Tanker Truck Fleet Registry)
- **Page Name**: TT Master
- **Page ID**: `tt-master`
- **Route**: `/TTMaster/Index`
- **Collection**: `tts`
- **Duplicate Check**: Unique on `TT Number`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `TT Number` | `TT No`, `Tanker No`, `Vehicle No` | **YES** | String (Uppercase) | `OD-05-AW-4821` |
| `Capacity (KL)` | `Capacity`, `Tank Capacity`, `Capacity KL` | No (Default: 20) | Number | `24` |
| `Mileage (km/l)` | `Mileage`, `Milage`, `Mileage km/l` | No (Default: null) | Number / Float | `3.8` |
| `Manufacturer` | `Make`, `Model`, `Manufacturer & Model` | No | String | `Tata Motors LPT 3518` |
| `Chassis No` | `Chassis`, `Engine No`, `Chassis / Engine Number` | No | String | `MAT448012E4A9811` |
| `Company` | `Company Name`, `Owner Company` | No | String | `OMLV` |
| `Driver` | `Driver Name`, `Assigned Driver` | No | String | `Amit Kumar` |

#### Sample Data Rows
| TT Number | Capacity (KL) | Mileage (km/l) | Manufacturer | Chassis No | Company | Driver |
|:---|:---:|:---:|:---|:---|:---|:---|
| `OD-05-AW-4821` | 24 | 3.8 | Tata Motors LPT 3518 | MAT448012E4A9811 | OMM MAA LOGIVENTURES PVT LTD | Amit Kumar |
| `OD-05-BX-9024` | 20 | 4.1 | Ashok Leyland 2820 | MB134812A2B7719 | OMM MAA TRANSPORT | Sunil Mohanty |
| `OD-14-K-7712` | 24 | 3.5 | BharatBenz 3523R | BBNZ892110C5542 | MAA LOGISTICS | Rajesh Sharma |
| `OD-02-CM-3301` | 22 | 3.9 | Tata Signa 2823.K | MAT448991F9A1024 | BABA GORAKHNATH LOGISTICS | Ramesh Nayak |

---

### 2. Company Master (Working Companies & Sub-Companies)
- **Page Name**: Company Master
- **Page ID**: `company-master`
- **Route**: `/CompanyMaster/Index`
- **Collection**: `companies`
- **Duplicate Check**: Unique on `Company Name` or `Company Code`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Company Name` | `Company`, `Name`, `Firm Name` | **YES** | String | `OMM MAA LOGIVENTURES PVT LTD` |
| `Company Code` | `Code`, `Short Code` | No (Auto-generated) | String (Uppercase) | `OMLV` |
| `Description` | `Remarks`, `State`, `Notes` | No | String | `Primary Logistics Operating Entity` |

#### Sample Data Rows
| Company Name | Company Code | Description |
|:---|:---|:---|
| `OMM MAA LOGIVENTURES PVT LTD` | `OMLV` | Head Fleet & Terminal Haulage Division |
| `OMM MAA TRANSPORT` | `OMT` | Coastal Fuel Distribution Network |
| `MAA LOGISTICS` | `ML` | Interstate Petroleum & Mining Logistics |
| `BABA GORAKHNATH LOGISTICS` | `BG` | Heavy Fuel Haulage & Industrial Bulk |

---

### 3. Plant Master (Oil Depots & Terminals)
- **Page Name**: Plant Master
- **Page ID**: `plant-master`
- **Route**: `/PlantMaster/Index`
- **Collection**: `plants`
- **Duplicate Check**: Unique on `Plant Code`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Plant Code` | `Code`, `Terminal Code`, `Depot Code` | **YES** | String | `PLT-PRD-01` |
| `Terminal Location` | `Location`, `City`, `Address` | No | String | `Paradip Coastal Zone, Odisha` |
| `Company` | `Company Name`, `Company Code` | No | String | `OMM MAA LOGIVENTURES PVT LTD` |
| `Sub Company` | `Sub-Company`, `SubCompany` | No | String | `Pradeep` |

#### Sample Data Rows
| Plant Code | Terminal Location | Company | Sub Company |
|:---|:---|:---|:---|
| `PLT-PRD-01` | Paradip Coastal Zone | OMM MAA LOGIVENTURES PVT LTD | Pradeep |
| `1202` | Solapur Terminal | OMM MAA LOGIVENTURES PVT LTD | HCCL |
| `1144` | Chasola Depot | OMM MAA LOGIVENTURES PVT LTD | HCCL |
| `PLT-JTN-02` | Jatni, Khordha Dist | OMM MAA TRANSPORT | Reliance |

---

### 4. Retail Outlet (RO) Master (Fuel Pumps & Destinations)
- **Page Name**: RO Master
- **Page ID**: `ro-master`
- **Route**: `/ROMaster/Index`
- **Collection**: `ros`
- **Duplicate Check**: Unique on `RO Code`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `RO Code` | `Code`, `roCode`, `RO_CODE` | **YES** | String / Numeric | `1302` |
| `RO Name` | `Name`, `roName`, `Station Name`, `RO_NAME` | **YES** | String | `Solapur Highway Station` |
| `Address` | `Location`, `City` | No | String | `NH-52, Solapur, Maharashtra` |
| `Mobile` | `Phone`, `Contact` | No | String (10 Digits) | `9876543210` |
| `RTKM` | `Rtkm`, `Distance`, `Round Trip KM` | No (Default: 0) | Number | `970` |
| `Plant` | `plantName`, `Plant Code`, `Supply Depot` | No | String | `Solapur Oil Depot` |

#### Sample Data Rows
| RO Code | RO Name | Address | Mobile | RTKM | Plant |
|:---|:---|:---|:---|:---:|:---|
| `1302` | `Solapur Highway Station` | NH-52, Solapur Bypass | `9876543210` | 970 | Solapur Oil Depot |
| `1301` | `Udhnada Energy Hub` | Udhnada Main Chowk | `9665432100` | 1080 | Solapur Oil Depot |
| `1144` | `Chasola Highway Express` | State Highway 10, Chasola | `9554321000` | 80 | Chasola Supply Terminal |
| `1408` | `Balasore Port Fuel Center` | Station Road, Balasore | `9437088192` | 240 | Paradip Coastal Refinery |

---

### 5. Customer Master (B2B Fuel Consignees & Clients)
- **Page Name**: Customer Master
- **Page ID**: `customer-master`
- **Route**: `/CustomerMaster/Index`
- **Collection**: `customers`
- **Duplicate Check**: Unique on `Customer Name`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Customer Name` | `Customer`, `Name`, `Client Name` | **YES** | String | `Reliance Petroleum Logistics` |
| `Address` | `Billing Address`, `Location` | No | String | `Motikhavdi, Jamnagar, Gujarat` |
| `GSTN` | `GSTIN`, `Tax ID` | No | String (15 Alphanumeric) | `24AAACR1234F1Z9` |
| `Mobile` | `Phone`, `Official Contact` | No | String | `9825012345` |
| `Bank Name` | `Bank` | No | String | `HDFC Corporate Bank` |
| `Account Number` | `A/C No`, `Account No` | No | String | `502000881921` |
| `Opening Balance` | `Open Bal`, `Opening Amount` | No (Default: 0) | Number | `1820000` |

#### Sample Data Rows
| Customer Name | Address | GSTN | Mobile | Bank Name | Account Number | Opening Balance |
|:---|:---|:---|:---|:---|:---|:---:|
| `Reliance Petroleum Logistics` | Motikhavdi, Jamnagar, Gujarat | `24AAACR1234F1Z9` | `9825012345` | HDFC Bank | `502000881921` | 1820000 |
| `Jindal Steel & Power Ltd` | Angul Industrial Complex, Odisha | `21AAACJ1294F1Z8` | `9437022001` | State Bank of India | `38190021481` | 1245000 |
| `BPCL Distribution Hub` | Currey Road, Mumbai, Maharashtra | `27AAACB0001P1Z2` | `9820041760` | Punjab National Bank | `11029384756` | 890000 |

---

### 6. Employee & Driver Master (Personnel & Drivers)
- **Page Name**: Employee Master
- **Page ID**: `employee-master`
- **Route**: `/EmployeeMaster/Index`
- **Collection**: `employees`
- **Duplicate Check**: Unique on `Employee Name` or `PL No`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Employee Name` | `Name`, `Driver Name`, `Staff Name` | **YES** | String | `Amit Kumar` |
| `Designation` | `Role`, `Job Title` | No (Default: Employee) | Enum (`Driver`, `Helper`, `Manager`, `Employee`) | `Driver` |
| `PL No` | `PL Number`, `Personnel No` | No | String | `123` |
| `Bank Name` | `Bank` | No | String | `State Bank of India` |
| `Account Number` | `Account No`, `Bank No`, `A/C No` | No | String | `30291823901` |
| `IFSC Code` | `IFSC` | No | String (11 Alphanumeric) | `SBIN0001824` |
| `Address` | `Home Address`, `City` | No | String | `Solapur Road, Solapur` |
| `PIN Code` | `Pincode`, `Postal Code` | No | String (6 Digits) | `413001` |
| `Mobile` | `Phone`, `Contact No` | No | String (10 Digits) | `9861088291` |
| `DL No` | `Driving License`, `License No` | No | String | `OD-05201900219` |

#### Sample Data Rows
| Employee Name | Designation | PL No | Bank Name | Account Number | IFSC Code | Address | PIN Code | Mobile | DL No |
|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| `Amit Kumar` | Driver | `123` | State Bank of India | `30291823901` | `SBIN0001824` | Solapur Road, Solapur | `413001` | `9861088291` | `OD-05201900219` |
| `Lata Behera` | Manager | `456` | HDFC Bank | `50100291823` | `HDFC0000122` | Unit 4, Bhubaneswar | `751001` | `9437055122` | — |
| `Rajesh Sharma` | Manager | `789` | ICICI Bank | `00192837119` | `ICIC0000019` | Link Road, Cuttack | `753012` | `9937144102` | — |
| `Sunil Mohanty` | Helper | `321` | Punjab National Bank | `19200021008` | `PUNB0192000` | Paradeep Port Colony | `754142` | `9437188210` | — |

---

### 7. Vendor Master (Garages, Spare Parts & Vendors)
- **Page Name**: Vendor Master
- **Page ID**: `vendor-master`
- **Route**: `/VendorMaster/Index`
- **Collection**: `vendors` (auto-syncs to `ledgers`)
- **Duplicate Check**: Unique on `Firm Name`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Firm Name` | `Vendor Name`, `Name`, `Firm` | **YES** | String | `Kalinga Auto Spare Mart` |
| `Category` | `Vendor Type`, `Type` | No (Default: GARAGE) | Enum (`GARAGE`, `SPARE`, `OTHER`) | `SPARE` |
| `Contact Person` | `Contact`, `Owner` | No | String | `Pravat Behera` |
| `Mobile` | `Phone`, `Mobile No` | No | String (10 Digits) | `9861088291` |
| `Address` | `Location`, `Shop Address` | No | String | `Cuttack Road, Bhubaneswar` |
| `GSTN` | `GSTIN`, `Tax No` | No | String (15 Alphanumeric) | `21AABCK9901M1ZQ` |
| `Bank Name` | `Bank` | No | String | `Canara Bank` |
| `Account Number` | `Account No`, `A/C No` | No | String | `21900021008` |
| `IFSC Code` | `IFSC` | No | String (11 Alphanumeric) | `CNRB0002190` |

#### Sample Data Rows
| Firm Name | Category | Contact Person | Mobile | Address | GSTN | Bank Name | Account Number | IFSC Code |
|:---|:---:|:---|:---|:---|:---|:---|:---|:---|
| `Indian Oil Retail Outlet - Paradip` | `GARAGE` | Subhash Mohapatra | `9437055122` | Gate 2, Paradip Port Road | `21AAACI1681G1ZM` | State Bank of India | `30291823901` | `SBIN0001824` |
| `Kalinga Auto Spare Mart` | `SPARE` | Pravat Behera | `9861088291` | Cuttack Road, Bhubaneswar | `21AABCK9901M1ZQ` | Canara Bank | `21900021008` | `CNRB0002190` |
| `Maa Hingula Heavy Workshop` | `OTHER` | Bikram Samal | `9937144102` | Industrial Estate, Jagatsinghpur | `21AAGFH4410R1Z1` | Punjab National Bank | `19200021008` | `PUNB0192000` |

---

### 8. Ledger Master (Accounts Ledger)
- **Page Name**: Ledger Master
- **Page ID**: `account-ledger`
- **Route**: `/AccountLedger/Index`
- **Collection**: `ledgers`
- **Duplicate Check**: Unique on `Ledger Name`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Ledger Name` | `Name`, `Account Name` | **YES** | String | `High Speed Diesel (HSD) Fuel Account` |
| `Nickname` | `Alias`, `Short Name` | No (Defaults to Name) | String | `HSD Fuel Paradip` |
| `Address` | `Location` | No | String | `Terminal Complex, Paradip` |
| `Mobile` | `Phone` | No | String | `9437055122` |
| `GSTN` | `GSTIN` | No | String | `21AAACI1681G1ZM` |
| `Bank Name` | `Bank` | No | String | `State Bank of India` |
| `Account Number` | `A/C No`, `Account No` | No | String | `30291823901` |
| `IFSC Code` | `IFSC` | No | String | `SBIN0001824` |
| `Account Group` | `Group`, `Parent Group` | No (Default: Sundry Creditors) | String | `Direct Fleet Operating Expenses` |

#### Sample Data Rows
| Ledger Name | Nickname | Address | Mobile | GSTN | Bank Name | Account Number | IFSC Code | Account Group |
|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| `High Speed Diesel (HSD) Fuel Account` | HSD Fuel | Gate 2, Paradip | `9437055122` | `21AAACI1681G1ZM` | SBI Paradip | `30291823901` | `SBIN0001824` | Direct Fleet Operating Expenses |
| `Vehicle Spare Parts & Tyres Account` | Spares & Tyres | Cuttack Road | `9861088291` | `21AABCK9901M1ZQ` | Canara Bank | `21900021008` | `CNRB0002190` | Direct Fleet Operating Expenses |
| `Driver Trip Bhatta & Allowances` | Driver Bhatta | Head Office | `9937144102` | — | Axis Bank | `91802001928` | `UTIB0000045` | Crew & Welfare Expenses |

---

### 9. Toll Master (Fastag Toll Deduction Statements)
- **Page Name**: Toll Master
- **Page ID**: `toll-master`
- **Route**: `/TollMaster/Index`
- **Collection**: `tollTransactions`
- **Special Requirement**: Select TT No in the UI dropdown before import (or specify TT Number in sheet).

#### Column Headers & Mappings (Per Handwritten Note 9)
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Date & Time` | `Date and Time`, `DateTime`, `Date` | **YES** | String / Date | `18-09-2026 14:22` |
| `Description` | `Toll Plaza`, `Particulars`, `Plaza Name` | **YES** | String | `Panikoili Toll Plaza (NH-16)` |
| `Debit Amt` | `Debit Amount`, `Amount`, `Debit` | **YES** | Number | `385.00` |

#### Sample Data Rows
| Date & Time | Description | Debit Amt |
|:---|:---|:---:|
| `18-09-2026 14:22:10` | Panikoili Toll Plaza (NH-16) | 385.00 |
| `18-09-2026 11:05:40` | Manguli Toll Plaza (NH-16) | 260.00 |
| `17-09-2026 19:40:15` | Pipili Toll Plaza (SH-60) | 190.00 |
| `17-09-2026 08:12:00` | Sergarh Toll Plaza (NH-16) | 315.00 |

---

### 10. Freight Master (Freight Schedule Matrix)
- **Page Name**: Freight Rate Master
- **Page ID**: `freight-master`
- **Route**: `/FreightMaster/Index`
- **Collection**: `freightRates`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Customer` | `Customer Name`, `Company` | **YES** | String | `BPCL` |
| `From Plant` | `Plant`, `Origin`, `Loading Plant` | No (Default: Paradip) | String | `Paradip Terminal` |
| `To Station` | `Destination`, `To`, `RO Destination` | **YES** | String | `Balasore Depot` |
| `Distance (KM)` | `Distance`, `RTKM` | No (Default: 0) | Number | `240` |
| `Rate per KL` | `Rate`, `Rate (₹ / KL)` | No (Default: 0) | Number | `890.00` |
| `Minimum Charge` | `Min Charge`, `Base Charge` | No (Default: 0) | Number | `1500.00` |

#### Sample Data Rows
| Customer | From Plant | To Station | Distance (KM) | Rate per KL | Minimum Charge |
|:---|:---|:---|:---:|:---:|:---:|
| `BPCL` | Paradip Terminal | Cuttack Highway Hub | 95 | 420.00 | 1200.00 |
| `BPCL` | Paradip Terminal | Balasore Depot | 240 | 890.00 | 2500.00 |
| `IOCL` | Jatni Petroleum Depot | Berhampur Terminal | 175 | 740.00 | 2000.00 |
| `Reliance` | Kakinada Terminal | Girisola Supply Station | 280 | 2.1433 | 2800.00 |

---

### 11. TT Group Master
- **Page Name**: TT Group
- **Page ID**: `tt-group`
- **Route**: `/TTGroup/Index`
- **Collection**: `tt_groups`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Group Name` | `Name`, `TT Group`, `Cluster Name` | **YES** | String | `BPCL Paradip Coastal Group` |
| `Description` | `Operational Notes`, `Notes` | No | String | `24 Tanker Trucks assigned to coastal delivery` |

#### Sample Data Rows
| Group Name | Description |
|:---|:---|
| `BPCL Paradip Coastal Group` | 24 Tanker Trucks assigned to coastal delivery |
| `IOCL Balasore Heavy Haul` | 32 Heavy Multi-axle tankers for northern corridor |
| `HPCL Jharsuguda Mining Line` | 18 Tankers dedicated to western mining belt |

---

### 12. TT Loading Report (Loading & Unloading Transactions)
- **Page Name**: TT Loading Report
- **Page ID**: `tt-loading-report`
- **Route**: `/TTLoadingReport/Index`
- **Collection**: `loading_reports`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Loading Date` | `Date`, `Invoice Date` | **YES** | Date | `20-09-2026` |
| `TT Number` | `TT No`, `Vehicle No` | **YES** | String | `OD-05-AW-4821` |
| `Invoice No` | `Challan No`, `Bill No` | **YES** | String | `INV-BPCL-9821` |
| `Product` | `Fuel Type`, `Item` | No | String | `MS (Petrol) / HSD (Diesel)` |
| `Quantity (KL)` | `KL Loaded`, `Capacity KL` | No | Number | `24.0` |
| `Loading Plant` | `Origin Depot`, `Plant` | No | String | `Paradip Coastal Terminal` |
| `Destination RO` | `Retail Outlet`, `Customer` | No | String | `Solapur Highway Station` |

#### Sample Data Rows
| Loading Date | TT Number | Invoice No | Product | Quantity (KL) | Loading Plant | Destination RO |
|:---|:---|:---|:---|:---:|:---|:---|
| `20-09-2026` | `OD-05-AW-4821` | `INV-BPCL-9821` | HSD (Diesel) | 24.0 | Paradip Coastal Terminal | Solapur Highway Station |
| `21-09-2026` | `OD-05-BX-9024` | `INV-IOCL-4412` | MS (Petrol) | 20.0 | Jatni Petroleum Depot | Udhnada Energy Hub |
| `22-09-2026` | `OD-14-K-7712` | `INV-HPCL-7781` | HSD (Diesel) | 24.0 | Jharsuguda Depot | Balasore Port Center |

---

### 13. Account Group Master
- **Page Name**: Account Group
- **Page ID**: `account-group`
- **Route**: `/AccountGroup/Index`
- **Collection**: `account_groups`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Group Name` | `grpName`, `Name`, `Account Group` | **YES** | String | `Direct Fleet Operating Expenses` |
| `Classification` | `Head Type`, `Type` | No | Enum (`Assets`, `Liabilities`, `Expenses`, `Income`) | `Expenses` |
| `Opening Balance` | `opngblnc`, `Balance` | No (Default: 0) | Number | `0.00` |
| `Balance Type` | `balType`, `Type` | No | Enum (`Debit`, `Credit`) | `Debit` |

#### Sample Data Rows
| Group Name | Classification | Opening Balance | Balance Type |
|:---|:---:|:---:|:---:|
| `Direct Fleet Operating Expenses` | Expenses | 0.00 | Debit |
| `Freight Logistics Revenue` | Income | 0.00 | Credit |
| `Vehicle Loan & EMI Liabilities` | Liabilities | 14820000.00 | Credit |
| `Current Assets & Bank Accounts` | Assets | 6450000.00 | Debit |

---

### 14. Accounts Sub Ledger
- **Page Name**: Accounts Sub Ledger
- **Page ID**: `account-sub-ledger`
- **Route**: `/AccountSubLedger/Index`
- **Collection**: `account_sub_ledgers`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Parent Ledger` | `ledger`, `Parent Account` | **YES** | String | `HSD Fuel Account` |
| `Sub Ledger Description` | `desc`, `Description`, `Name` | **YES** | String | `IOCL Paradip Pump Dispensing` |
| `Opening Balance` | `balance`, `Amount` | No (Default: 0) | Number | `450000.00` |
| `Balance Type` | `balType` | No | Enum (`Debit`, `Credit`) | `Debit` |

#### Sample Data Rows
| Parent Ledger | Sub Ledger Description | Opening Balance | Balance Type |
|:---|:---|:---:|:---:|
| `HSD Fuel Account` | IOCL Paradip Pump Dispensing | 450000.00 | Debit |
| `Vehicle Spare Parts` | Tubeless Radial Tyres (Apollo/MRF) | 320000.00 | Debit |
| `Driver Allowances` | Interstate Long-Trip Overnight Fooding | 85000.00 | Debit |

---

### 15. User Management Master
- **Page Name**: User's Setting
- **Page ID**: `create-user`
- **Route**: `/Admin/CreateUser`
- **Collection**: `users`

#### Column Headers & Mappings
| Excel Column Name | Recognized Aliases | Required | Data Type | Example / Format |
|:---|:---|:---:|:---|:---|
| `Full Name` | `name`, `Staff Name` | **YES** | String | `Sunil Kumar Behera` |
| `Login User ID` | `userId`, `User Name` | **YES** | String | `sunil_ops` |
| `Password` | `pass`, `Default Password` | No (Default: 123456) | String | `fleet@2026` |
| `Role` | `role`, `Access Tier` | No | String | `Fleet Dispatcher` |
| `Linked Employee` | `employee`, `EMP ID` | No | String | `EMP-051` |

#### Sample Data Rows
| Full Name | Login User ID | Password | Role | Linked Employee |
|:---|:---|:---|:---|:---|
| `Sunil Kumar Behera` | `sunil_ops` | `fleet@2026` | Fleet Dispatcher | `EMP-051` |
| `Manas Ranjan Jena` | `manas_accts` | `accts@2026` | Accounts Manager | `EMP-062` |
| `Pradeep Nayak` | `pradeep_auditor` | `audit@2026` | Passing & Auditor | `EMP-079` |

---

## 🤖 Prompt for Generating `.xlsx` Sample Files

To generate practical `.xlsx` test files using an AI assistant or script, paste the prompt below:

```text
Please generate realistic Excel sample files (.xlsx) for the OMLV Fleet Management system based on the specifications in EXCEL_IMPORT_TEMPLATES_GUIDE.md.

For each module:
1. Use the exact column names specified in the guide.
2. Include at least 5 realistic data rows using Indian logistics context (Odisha / Maharashtra locations, realistic vehicle numbers like OD-05-XX-XXXX, valid 15-character GST numbers, 10-digit mobile numbers, and standard bank IFSC codes).
3. Format headers with a clean dark blue header background (#1E3A8A) and white bold text.
4. Name the files clearly:
   - 01_TT_Master_Sample.xlsx
   - 02_Company_Master_Sample.xlsx
   - 03_Plant_Master_Sample.xlsx
   - 04_RO_Master_Sample.xlsx
   - 05_Customer_Master_Sample.xlsx
   - 06_Employee_Master_Sample.xlsx
   - 07_Vendor_Master_Sample.xlsx
   - 08_Ledger_Master_Sample.xlsx
   - 09_Toll_Master_Sample.xlsx
   - 10_Freight_Master_Sample.xlsx
   - 11_TT_Loading_Report_Sample.xlsx
```

---
*Created for OMLV Logistics Suite — All import engines dynamically support inline spreadsheet editing, sticky headers, horizontal/vertical scrolling, and live Firestore uploading.*
