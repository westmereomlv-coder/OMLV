import {
  LayoutDashboard,
  Layers,
  Truck,
  MapPin,
  Users,
  Building,
  Store,
  Factory,
  Scale,
  ShieldCheck,
  BookOpen,
  CreditCard,
  FileText,
  Compass,
  DollarSign,
  Trash2,
  Wrench,
  Fuel,
  Receipt,
  AlertTriangle,
  ClipboardList,
  CheckCircle2,
  Droplet,
  CircleDot,
  BatteryCharging,
  MessageSquare,
  KeyRound,
  FolderOpen,
  GitBranch,
  Send
} from 'lucide-react';

export const NAVIGATION_ITEMS = [
  {
    id: 'icon-dashboard',
    label: 'Icon Dashboard (OS View)',
    icon: LayoutDashboard,
    path: '/IconDashboard',
    badge: 'Apps'
  },
  {
    id: 'software-flow-map',
    label: 'Software Flow Map (ER Tree)',
    icon: GitBranch,
    path: '/SoftwareFlowMap',
    badge: 'Flow'
  },
  {
    id: 'daily-maintenance-dashboard',
    label: 'Daily Maintenance Dashboard',
    icon: Wrench,
    badge: 'Live',
    isCategory: false,
    rolesOnly: ['Daily Maintenance Admin']
  },
  {
    id: 'daily-maintenance-chat',
    label: 'Daily Maintenance Chat',
    icon: MessageSquare,
    badge: 'Live',
    isCategory: false,
    rolesExclude: ['Garage', 'Spare', 'Petrol Pump']
  },
  {
    id: 'software-whatsapp-chat',
    label: 'Software Message Chat',
    icon: MessageSquare,
    badge: 'WA',
    isCategory: false,
    rolesExclude: ['Garage', 'Spare', 'Petrol Pump']
  },
  {
    id: 'dashboard',
    label: 'Dashboard (Super Admin)',
    icon: LayoutDashboard,
    badge: null,
    isCategory: false
  },
  {
    id: 'staff-dashboard',
    label: 'Staff Dashboard (Daily)',
    icon: LayoutDashboard,
    badge: '3.2',
    isCategory: false
  },
  {
    id: 'fleet-supervisor-hub',
    label: 'Fleet Supervisor (Allocations & Shift)',
    icon: Wrench,
    badge: 'Live',
    isCategory: false
  },
  {
    id: 'masters',
    label: 'Masters',
    icon: Layers,
    isCategory: true,
    children: [
      // { id: 'tt-group', label: 'TT Group', icon: Layers, path: '/TTGroup/Index' }, // Hidden as per request
      { id: 'company-master', label: 'Company Master', icon: Factory, path: '/CompanyMaster/Index' },
      { id: 'employee-master', label: 'Employee Master', icon: Users, path: '/EmployeeMaster/Index' },
      { id: 'tt-master', label: 'TT Master', icon: Truck, path: '/TTMaster/Index' },
      { id: 'plant-master', label: 'Plant Master', icon: MapPin, path: '/PlantMaster/Index' },
      { id: 'depo-master', label: 'Depo Master (Reliance)', icon: MapPin, path: '/DepoMaster/Index' },
      { id: 'ro-master', label: 'RO Master', icon: MapPin, path: '/ROMaster/Index' },
      { id: 'reliance-ro-master', label: 'Reliance RO Master', icon: MapPin, path: '/RelianceROMaster/Index' },
      { id: 'customer-master', label: 'Customer Master', icon: Store, path: '/CustomerMaster/Index' },
      { id: 'vendor-master', label: 'Vendor Master', icon: Building, path: '/VendorMaster/Index' },
      { id: 'account-ledger', label: 'Ledger Master', icon: BookOpen, path: '/AccountLedger/Index' },
      { id: 'freight-master', label: 'Freight Master', icon: Scale, path: '/FreightMaster/Index' },
      { id: 'reliance-freight-master', label: 'Reliance Freight Master', icon: Scale, path: '/RelianceFreightMaster/Index' },
      { id: 'bank-master', label: 'Bank Master', icon: Building, path: '/BankMaster/Index' },
      { id: 'salary-master', label: 'Salary Master', icon: DollarSign, path: '/SalaryMaster/Index' }
    ]
  },
  {
    id: 'toll-management',
    label: 'Toll & FASTag Hub',
    icon: Receipt,
    isCategory: true,
    badge: '6 Reports',
    children: [
      { id: 'toll-master', label: 'Toll Master & Reports', icon: Receipt, path: '/TollMaster/Index', badge: 'Active' }
    ]
  },
  {
    id: 'client-monthly-freight',
    label: 'Client Monthly Freight & P&L',
    icon: FileText,
    path: '/Freight/MonthlySheet',
    badge: 'P&L',
    isCategory: false
  },
  {
    id: 'vendor-hub',
    label: 'Vendor Management',
    icon: Building,
    isCategory: true,
    badge: '3 Pillars',
    children: [
      { id: 'vendor-management', label: 'Vendor Command Center', icon: Building, path: '/Vendors/Management', badge: 'Active' },
      { id: 'garage-users', label: '1. Garage Workshops', icon: Wrench, path: '/Admin/GarageUsers' },
      { id: 'spare-users', label: '2. Spare Parts Stores', icon: Store, path: '/Admin/SpareUsers' },
      { id: 'pump-users', label: '3. Petrol Pump Outlets', icon: Fuel, path: '/Admin/PetrolPumps' }
    ]
  },
  {
    id: 'user-settings',
    label: "User Setting",
    icon: ShieldCheck,
    isCategory: true,
    children: [
      { id: 'create-user', label: "User Setting", icon: Users, path: '/Admin/CreateUser' },
      { id: 'user-screen-access', label: 'Manage Software', icon: ShieldCheck, path: '/UserScreenAccess/Index' },
      { id: 'whatsapp-api-master', label: 'WhatsApp API Master', icon: MessageSquare, path: '/Admin/WhatsAppApiMaster', badge: '2-Num' },
      { id: 'garage-users', label: 'Garage Logins & Portals', icon: Wrench, path: '/Admin/GarageUsers' },
      { id: 'spare-users', label: 'Spare Store Logins', icon: Store, path: '/Admin/SpareUsers' },
      { id: 'pump-users', label: 'Petrol Pump Logins & PPU', icon: Fuel, path: '/Admin/PetrolPumps' }
    ]
  },
  {
    id: 'portals',
    label: 'Branch Portals',
    icon: Wrench,
    isCategory: true,
    children: [
      { id: 'garage-dashboard', label: 'Garage Dashboard', icon: Wrench, path: '/Garage/Dashboard' },
      { id: 'garage-profile', label: 'Workshop Profile & KYC', icon: ShieldCheck, path: '/Garage/Profile' },
      { id: 'spare-dashboard', label: 'Spare Parts Dashboard', icon: Store, path: '/Spare/Dashboard' },
      { id: 'spare-profile', label: 'Store Profile & KYC', icon: ShieldCheck, path: '/Spare/Profile' },
      { id: 'pump-dashboard', label: 'Petrol Pump Dashboard', icon: Fuel, path: '/Pump/Dashboard' }
    ]
  },
  {
    id: 'accounts-setting',
    label: 'Accounts',
    icon: BookOpen,
    isCategory: true,
    children: [
      { id: 'account-admin-suite', label: '1. Accounts Hub', icon: DollarSign, path: '/Account/AdminSuite', badge: 'Active' },
      { id: 'payment-received', label: '2. Payment Received', icon: CreditCard, path: '/Account/PaymentReceived' },
      { id: 'vendor-payments', label: '3. Vendor Payments', icon: Send, path: '/Account/VendorPayments' },
      { id: 'petrol-pump-management', label: '4. Petrol Pump Management', icon: Fuel, path: '/Account/PetrolPump' },
      { id: 'vehicle-khata', label: '5. Vehicle Ledger', icon: BookOpen, path: '/Account/VehicleKhata' },
      { id: 'emi-payment-index', label: '6. EMI Payment', icon: CreditCard, path: '/Emipayment/Index', badge: 'Active' },
      { id: 'account-ledger', label: '7. Ledger Master', icon: BookOpen, path: '/AccountLedger/Index' },
      { id: 'monthly-report', label: '8. Monthly Report', icon: FileText, path: '/Reports/Monthly', badge: 'Verify' },
      { id: 'bank-reconciliation', label: '9. Bank Reconciliation', icon: Scale, path: '/Accounts/BankReconciliation', badge: '2-Excel' },
      { id: 'bank-flow-diagram', label: '10. Bank Flow (ER Diagram)', icon: GitBranch, path: '/Accounts/BankFlow', badge: 'Flow' },
      { id: 'minaki-agro', label: '11. Minaki Agro Agency', icon: Store, path: '/Agro/Minaki', badge: 'Separate' }
    ]
  },
  {
    id: 'tyres-menu',
    label: 'Tyres',
    icon: CircleDot,
    isCategory: true,
    badge: '6 Reports',
    children: [
      { id: 'tyre-master', label: 'Tyre Master (Stock)', icon: CircleDot, path: '/Assets/TyreMaster', badge: 'Stock' },
      { id: 'tyre-management', label: 'Tyre & Retread Hub', icon: CircleDot, path: '/Assets/Tyres', badge: '6 Reports' }
    ]
  },
  {
    id: 'battery-management',
    label: 'Battery',
    icon: BatteryCharging,
    path: '/Assets/Battery',
    badge: 'Warranty',
    isCategory: false
  },
  {
    id: 'mobil-oil-hub',
    label: 'Oil & Lubricants',
    icon: Droplet,
    path: '/Assets/MobilOil',
    badge: 'Drum',
    isCategory: false
  },
  {
    id: 'tt-document',
    label: 'TT Document (Item 5)',
    icon: FileText,
    isCategory: true,
    badge: '9 Expiries',
    children: [
      { id: 'tt-document-index', label: 'TT Document List (8 Expiries)', icon: FileText, path: '/TTDocument/Index' },
      { id: 'tt-document-create', label: 'Create / Renew Document', icon: FileText, path: '/TTDocument/Create' },
      { id: 'tt-vault', label: 'TT Vault (Haddi Files)', icon: FolderOpen, path: '/TTDocument/Vault', badge: 'Files' },
      { id: 'tt-document-warnings', label: 'Warning Reports (1mo/5d)', icon: AlertTriangle, path: '/TTDocument/WarningReports', badge: 'Alert' }
    ]
  },
  {
    id: 'tt-loading',
    label: 'TT Loading (Section 6)',
    icon: Compass,
    isCategory: true,
    badge: 'Live',
    children: [
      { id: 'tt-loading-suite', label: 'TT Loading Suite', icon: Truck, path: '/Ttloading/Suite', badge: 'Active' },
      { id: 'reliance-tt-loading', label: 'Reliance TT Loading & Supply', icon: Compass, path: '/Ttloading/Reliance', badge: 'Reliance' },
      { id: 'hsd-balance-master', label: 'Balance Master (Fuel L)', icon: Scale, path: '/Ttloading/BalanceMaster' },
      { id: 'allot-hsd', label: 'Allot Extra HSD', icon: Fuel, path: '/Ttloading/AllotHSD', badge: 'Extra Fuel' }
    ]
  },
  {
    id: 'otp-fuel-menu',
    label: 'OTP',
    icon: KeyRound,
    isCategory: true,
    badge: 'Cards & Fuel',
    children: [
      { id: 'otp-card-master', label: 'Card Master', icon: CreditCard, path: '/Otp/CardMaster', badge: 'Wallet' },
      { id: 'otp-fuel', label: 'OTP Fuel', icon: Fuel, path: '/Otp/Fuel', badge: 'Live' }
    ]
  },
  /* Temporarily hidden from UI navigation (covered by top Daily Maintenance)
  {
    id: 'driver-expense',
    label: 'Driver Expense (8.1)',
    icon: DollarSign,
    isCategory: true,
    children: [
      { id: 'driver-expense-suite', label: 'Driver Expense Ledger (8.1)', icon: DollarSign, path: '/DriverExpense/Suite', badge: 'Active' },
      { id: 'driver-expense-index', label: 'Driver Transaction Master', icon: DollarSign, path: '/DriverExpense/Index' }
    ]
  },
  {
    id: 'maintenance',
    label: 'Maintenance (Item 8)',
    icon: Wrench,
    isCategory: true,
    children: [
      { id: 'maintenance-suite', label: 'Maintenance & Garage Dispatch', icon: Wrench, path: '/Maintenance/Suite', badge: 'Active' },
      { id: 'reported-problem-index', label: 'Reported Problem', icon: AlertTriangle, path: '/ReportedProblem/Index' },
      { id: 'job-card-index', label: 'Job Card', icon: ClipboardList, path: '/JobCard/Index' },
      { id: 'spare-parts-bill-index', label: 'Spare Parts Bill', icon: Receipt, path: '/SparePartsBill/Index' },
      { id: 'labour-bill-index', label: 'Labour Bill', icon: Wrench, path: '/LabourBill/Index' }
    ]
  },
  */
  {
    id: 'passing',
    label: 'Passing & Approvals',
    icon: CheckCircle2,
    isCategory: true,
    badge: 'Audit',
    children: [
      { id: 'central-passing', label: 'Central Passing Hub', icon: CheckCircle2, path: '/Passing/CentralHub', badge: 'Audit' }
    ]
  }
];
