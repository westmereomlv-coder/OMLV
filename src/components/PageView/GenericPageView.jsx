import React, { useState, useEffect } from 'react';
import styles from './GenericPageView.module.css';
import {
  Plus,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Search,
  Edit2,
  Trash2,
  Eye,
  CheckCircle,
  X,
  Check,
  Upload,
  Calculator,
  Truck,
  Image as ImageIcon,
  ShieldCheck,
  ShieldAlert,
  FileDown,
  LayoutGrid,
  List,
  Fuel,
  Receipt,
  AlertTriangle,
  Repeat,
  FolderOpen,
  ArrowLeft
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';
import { authService } from '../../services/authService';
import { activityLogService } from '../../services/activityLogService';
import { excelHelper } from '../Excel/excelHelper';
import { ExcelImportModal } from '../Excel/ExcelImportModal';
import { downloadSampleExcelForPage } from '../Excel/sampleExcelData';
import { TTActionModal } from '../Modals/TTActionModal';
import { FreightCalcModal } from '../Modals/FreightCalcModal';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import { sanitizeNumericInput } from '../../utils/numberInput';

// Services
import { companyService, inferDefaultSubCompanyConfig, normalizeRateConfig } from '../../services/companyService';
import { plantService } from '../../services/plantService';
import { depoService } from '../../services/depoService';
import { ttService } from '../../services/ttService';
import { employeeService } from '../../services/employeeService';
import { roService } from '../../services/roService';
import { customerService } from '../../services/customerService';
import { vendorService } from '../../services/vendorService';
import { ledgerService } from '../../services/ledgerService';
import { freightService, DRIVER_REMUNERATION_MODES, DEFAULT_MONTHLY_FREIGHT_SHEET } from '../../services/freightService';
import { tollService } from '../../services/tollService';
import { dbHelper } from '../../services/dbHelper';
import { INITIAL_COMPANIES_SEED } from '../../data/freightSeedData';
import { userService, SYSTEM_ROLES, MASTER_SCREENS, SOFTWARE_SCREENS, SCREEN_CATEGORIES } from '../../services/userService';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';

// Map pageId to Firestore collection
const getCollectionNameForPage = (pageId) => {
  const customMap = {
    'company-master': 'companies',
    'tt-master': 'tts',
    'plant-master': 'plants',
    'depo-master': 'depos',
    'employee-master': 'employees',
    'ro-master': 'ros',
    'reliance-ro-master': 'ros',
    'customer-master': 'customers',
    'vendor-master': 'vendors',
    'account-ledger': 'ledgers',
    'freight-master': 'freightRates',
    'reliance-freight-master': 'freightRates',
    'fuel-master': 'fuelProducts',
    'maintenance-category-master': 'maintenanceCategories',
    'expense-category-master': 'expenseCategories',
    'bank-master': 'companyBankAccounts',
    'toll-master': 'tollTransactions',
    'tt-loading-report': 'tollTransactions',
    'salary-master': 'salaryRates',
    'create-user': 'users',
    'user-screen-access': 'users'
  };
  if (customMap[pageId]) return customMap[pageId];
  return `page_${pageId.replace(/-/g, '_')}`;
};

// Universal column cell resolver to avoid column shift
const resolveCellForColumn = (columnHeader, row, colIdx, allColumns) => {
  if (!row) return '-';
  const col = (columnHeader || '').toLowerCase().trim();
  const normCol = col.replace(/[^a-z0-9]/g, '');

  // 1. Direct key match (case-insensitive & symbol-normalized)
  for (const [k, v] of Object.entries(row)) {
    if (['isactive', 'createdat', 'updatedat', '__v'].includes(k.toLowerCase())) continue;
    const normKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (normKey === normCol) return v;
  }

  // 2. Specific header heuristics
  if (normCol.includes('groupid') || normCol.includes('grid') || normCol === 'id' || col.includes('group code')) {
    return row.id || row.groupId || row.code || '-';
  }

  if (normCol.includes('groupname') || (col.includes('name') && !col.includes('user') && !col.includes('staff'))) {
    return row.groupName || row.name || row.title || row.grpName || row.ledgerName || '-';
  }

  if (col.includes('user') || col.includes('staff') || col.includes('login')) {
    if (col.includes('id')) return row.userId || row.id || '-';
    if (col.includes('name')) return row.name || row.userName || row.staffName || '-';
    if (col.includes('last') || col.includes('login')) return row.login || row.lastLogin || '-';
  }

  if (col.includes('vehicle') || col.includes('assigned') || col.includes('cluster') || col.includes('tt')) {
    return row.vehicles || row.assignedVehicles || row.tt || row.ttNo || row.clusters || '-';
  }

  if (col.includes('date') || col.includes('time') || col.includes('created') || col.includes('reg')) {
    return row.date || row.createdDate || row.createdAt || row.regDate || row.dateTime || '-';
  }

  if (col.includes('status')) {
    return row.status !== undefined ? row.status : (row.isActive !== false ? 'Active' : 'Inactive');
  }

  if (col.includes('role') || col.includes('designation') || col.includes('access') || col.includes('tier') || col.includes('type') || col.includes('class') || col.includes('head')) {
    return row.role || row.designation || row.access || row.accessTier || row.type || row.classification || row.head || '-';
  }

  if (col.includes('balance') || col.includes('amount') || col.includes('amt') || col.includes('debit') || col.includes('credit') || col.includes('profit') || col.includes('margin') || col.includes('cost')) {
    return row.balance || row.amount || row.opngblnc || row.balType || row.total || row.profit || row.margin || row.fuel || '-';
  }

  if (col.includes('mobile') || col.includes('phone')) return row.mobile || row.phone || '-';
  if (col.includes('wheel')) {
    return row.wheels !== undefined && row.wheels !== null && row.wheels !== ''
      ? (String(row.wheels).toLowerCase().includes('wheel') ? row.wheels : `${row.wheels} Wheels`)
      : (row.noOfWheels ? (String(row.noOfWheels).toLowerCase().includes('wheel') ? row.noOfWheels : `${row.noOfWheels} Wheels`) : '-');
  }
  if (col.includes('address') || col.includes('location')) return row.address || row.location || '-';
  if (col.includes('employee')) return row.employee || '-';
  if (col.includes('chassis') || col.includes('engine')) return row.chassis || row.chassisNo || row.engineNo || '-';
  if (col.includes('manufacturer') || col.includes('model')) return row.manufacturer || '-';
  if (col.includes('permit') || col.includes('doc') || col.includes('license') || col.includes('dl')) return row.dl || row.docNo || row.permitNo || '-';
  if (col.includes('sl') || col === '#' || col.includes('sr')) return row.sl || row.sNo || colIdx + 1;

  // 3. Fallback: map by position among visible keys
  const visibleEntries = Object.entries(row).filter(([k]) => !['isActive', 'createdAt', 'updatedAt', '__v'].includes(k));
  if (colIdx < visibleEntries.length) {
    return visibleEntries[colIdx][1];
  }

  return '-';
};

// Safe formatter to prevent Firestore Timestamp objects from crashing React child rendering
const formatCellValue = (val, fallback = '-') => {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val;
  }
  if (typeof val === 'object') {
    if (val.seconds !== undefined) {
      return new Date(val.seconds * 1000).toLocaleString('en-IN');
    }
    if (val instanceof Date) {
      return val.toLocaleString('en-IN');
    }
    try {
      return JSON.stringify(val);
    } catch {
      return fallback;
    }
  }
  return String(val);
};

export const GenericPageView = ({ pageId, config, currentUser, onUserUpdated }) => {
  const isUserPage = pageId === 'create-user' || pageId === 'user-screen-access';
  const effectiveUser = currentUser || authService.getCurrentUser();
  const isSuperAdmin = effectiveUser?.role === 'Super Administrator' || effectiveUser?.isSuperAdmin;
  const canRead = isSuperAdmin || userService.hasPermission(effectiveUser, pageId, 'read');
  const canCreate = isSuperAdmin || userService.hasPermission(effectiveUser, pageId, 'create');
  const canUpdate = isSuperAdmin || userService.hasPermission(effectiveUser, pageId, 'update');
  const canDelete = isSuperAdmin || userService.hasPermission(effectiveUser, pageId, 'delete');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCalcModalOpen, setIsCalcModalOpen] = useState(false);
  const [selectedTTForAction, setSelectedTTForAction] = useState(null);
  const [ttCompanyFilter, setTtCompanyFilter] = useState('ALL');
  const [permCategoryFilter, setPermCategoryFilter] = useState('All');
  const [permSearch, setPermSearch] = useState('');
  const [mobileViewMode, setMobileViewMode] = useState('cards'); // 'cards' | 'table' for mobile PWA view
  const [selectedRowIds, setSelectedRowIds] = useState([]);

  const [formData, setFormData] = useState({});
  const [tableData, setTableData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');

  // Dropdown reference data
  const [companies, setCompanies] = useState([]);
  const [subCompanies, setSubCompanies] = useState([]);
  const [allSubCompanies, setAllSubCompanies] = useState([]);
  const [plants, setPlants] = useState([]);
  const [depos, setDepos] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tts, setTts] = useState([]);
  const [ros, setRos] = useState([]);

  // Company Master Allocation Panel State
  const [allocCompanyId, setAllocCompanyId] = useState('');
  const [allocSubCompanyId, setAllocSubCompanyId] = useState('');
  const [isChooseTTModalOpen, setIsChooseTTModalOpen] = useState(false);
  const [isSalaryTTModalOpen, setIsSalaryTTModalOpen] = useState(false);
  const [salaryTTSearch, setSalaryTTSearch] = useState('');
  const [isNewSubModalOpen, setIsNewSubModalOpen] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState(null);

  // Vendor category tab & pump intelligence modal
  const [selectedVendorType, setSelectedVendorType] = useState('ALL');
  const [pumpModalVendor, setPumpModalVendor] = useState(null);
  const [pumpAnalyticsData, setPumpAnalyticsData] = useState(null);
  const [loadingPumpAnalytics, setLoadingPumpAnalytics] = useState(false);
  const [pumpModalTab, setPumpModalTab] = useState('hsd-history'); // 'hsd-history' | 'tt-wise' | 'pending-bills'

  const handleOpenPumpModal = async (vendor) => {
    setPumpModalVendor(vendor);
    setLoadingPumpAnalytics(true);
    setPumpModalTab('hsd-history');
    try {
      if (vendorService.getPumpVendorAnalytics) {
        const data = await vendorService.getPumpVendorAnalytics(vendor.id || vendor.vendorId || vendor.name);
        setPumpAnalyticsData(data);
      }
    } catch (e) {
      console.error('Failed to load pump analytics:', e);
      setPumpAnalyticsData(null);
    } finally {
      setLoadingPumpAnalytics(false);
    }
  };

  // RO Master Company Filter Tab
  const [roCompanyTab, setRoCompanyTab] = useState('ALL');

  // Employee Master Role Tabs ('Driver' | 'Manager' | 'Helper' | 'Employee')
  const [employeeTab, setEmployeeTab] = useState('Driver');

  const getEmployeeCategory = (emp) => {
    const d = (emp?.designation || 'Employee').trim().toLowerCase();
    if (d === 'driver') return 'Driver';
    if (d === 'manager') return 'Manager';
    if (d === 'helper') return 'Helper';
    return 'Employee';
  };

  const getEmployeeTableColumns = (tab) => {
    if (tab === 'Driver') {
      return ['Profile', 'Driver Name', 'DL No', 'TT Status', 'Assigned TT No', 'Contact No', 'Bank A/C & IFSC', 'Address & Pincode', 'UPI / Scanner', 'Outstanding (₹)', 'Actions'];
    }
    if (tab === 'Manager') {
      return ['Profile', 'Manager Name', 'PL No', 'Managed TTs', 'Contact No', 'Bank A/C & IFSC', 'Address & Pincode', 'UPI / Scanner', 'Outstanding (₹)', 'Actions'];
    }
    if (tab === 'Helper') {
      return ['Profile', 'Helper Name', 'Assigned TT No', 'Contact No', 'Bank A/C & IFSC', 'Address & Pincode', 'UPI / Scanner', 'Outstanding (₹)', 'Actions'];
    }
    return ['Profile', 'Employee Name', 'PL No', 'Contact No', 'Bank A/C & IFSC', 'Address & Pincode', 'UPI / Scanner', 'Outstanding (₹)', 'Actions'];
  };

  // TT Master 2-Tab Bar & Fleet Transfer History Desk (Section 3.2, PDF Page 4, 18-19)
  const [ttMasterTab, setTtMasterTab] = useState('registry'); // 'registry' | 'transfer-history'
  const [ttTransferHistoryList, setTtTransferHistoryList] = useState([]);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferSearch, setTransferSearch] = useState('');
  const [transferFormData, setTransferFormData] = useState({
    ttId: '',
    ttNumber: '',
    previousCompanyId: '',
    previousCompanyName: '',
    previousSubCompanyId: '',
    previousSubCompanyName: '',
    newCompanyId: 'comp_bpcl',
    newCompanyName: 'Bharat Petroleum (BPCL)',
    newSubCompanyId: 'sub_bpcl_paradip',
    newSubCompanyName: 'BPCL Paradip Terminal',
    transferDate: new Date().toISOString().split('T')[0],
    reason: '',
    approvedBy: 'PUPU (Admin Master)'
  });
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);

  // Toll Master & 6 Statutory Reports Tab Architecture
  const [tollMasterTab, setTollMasterTab] = useState('ledger'); // 'ledger' | 'reports' | 'claims'
  const [tollClaims, setTollClaims] = useState([]);
  const [tollClaimForm, setTollClaimForm] = useState({
    company: '',
    month: new Date().toISOString().slice(0, 7),
    actualSpend: '',
    actualReceived: '',
    remarks: ''
  });
  const [isSavingTollClaim, setIsSavingTollClaim] = useState(false);
  const [selectedTollReport, setSelectedTollReport] = useState('tt-wise'); // 'tt-wise' | 'monthly' | 'company-wise' | 'by-vehicle' | 'plaza-wise' | 'duplicate-invalid'
  const [tollReportsData, setTollReportsData] = useState(null);
  const [loadingTollReports, setLoadingTollReports] = useState(false);
  const [tollReportSearch, setTollReportSearch] = useState('');

  // Freight Master 3-Tab Architecture & Remuneration Simulator
  const [freightMasterTab, setFreightMasterTab] = useState('rates'); // 'rates' (monthly-sheet & driver-rules moved/hidden)
  const [selectedFreightFolderKey, setSelectedFreightFolderKey] = useState(null);
  const [monthlyFreightRows, setMonthlyFreightRows] = useState([]);
  const [freightEntityFilter, setFreightEntityFilter] = useState('ALL'); // 'ALL' | 'OMLV' | 'OMT'
  const [isSheetRowModalOpen, setIsSheetRowModalOpen] = useState(false);
  const [editingSheetRow, setEditingSheetRow] = useState(null);
  const [sheetRowForm, setSheetRowForm] = useState({
    ttNo: '',
    engagedIn: 'OMLV',
    noOfTrips: 0,
    rtkm: 0,
    freight: 0,
    kl: 20,
    shortage: 0,
    hsd: 0,
    cashAdvance: 0,
    fooding: 0,
    tripExp: 0,
    remunerationMode: '10_PERCENT_FREIGHT',
    driverSalary: 0,
    credit: 0
  });

  // 5 Varied-KM Trips Simulator State (as user specifically requested: "suppose there is 5 trip of different kilometer")
  const [fiveTripsSimulation, setFiveTripsSimulation] = useState([
    { id: 1, route: 'Trip 1: Paradeep to Cuttack (Local)', km: 90 },
    { id: 2, route: 'Trip 2: Paradeep to Bhubaneswar', km: 180 },
    { id: 3, route: 'Trip 3: Paradeep to Balasore', km: 310 },
    { id: 4, route: 'Trip 4: Paradeep to Sambalpur', km: 520 },
    { id: 5, route: 'Trip 5: Paradeep to Jharsuguda', km: 680 }
  ]);
  const [simFreightAmount, setSimFreightAmount] = useState(250000);
  const [simPercent, setSimPercent] = useState(10);
  const [simFlatTripRate, setSimFlatTripRate] = useState(1000);
  const [simFixedBase, setSimFixedBase] = useState(8000);
  const [simTripIncentive, setSimTripIncentive] = useState(600);
  const [simCustomAmount, setSimCustomAmount] = useState(22000);

  // Professional Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [pageId, searchTerm, selectedVendorType, roCompanyTab, filterFromDate, filterToDate]);

  useEffect(() => {
    setFilterFromDate('');
    setFilterToDate('');
    setSelectedFreightFolderKey(null);
    loadData();
    loadDropdowns();
  }, [pageId]);

  const loadDropdowns = async () => {
    try {
      const [comps, plts, emps, vehicleList, allSubs, roList, depoList] = await Promise.all([
        companyService.listCompanies(),
        plantService.listPlants(),
        employeeService.listEmployees(),
        ttService.listTTs(),
        companyService.listSubCompanies(),
        roService.listROs(),
        depoService.listDepos()
      ]);
      setCompanies(comps);
      setPlants(plts);
      setDepos(depoList || []);
      setEmployees(emps);
      setTts(vehicleList);
      setAllSubCompanies(allSubs);
      if (roList && roList.length > 0) {
        setRos(roList);
      } else {
        setRos([]);
      }

      // Set initial allocation company and sub-company
      if (comps.length > 0) {
        setAllocCompanyId(prev => {
          const compId = prev && comps.some(c => c.id === prev) ? prev : comps[0].id;
          const subs = allSubs.filter(s => s.companyId === compId);
          setAllocSubCompanyId(subPrev => {
            return subPrev && subs.some(s => s.id === subPrev) ? subPrev : (subs[0]?.id || '');
          });
          return compId;
        });
      }
    } catch (e) {
      console.warn('Error loading dropdown references:', e);
    }
  };

  const handleSelectAllocCompany = (compId) => {
    setAllocCompanyId(compId);
    const subs = allSubCompanies.filter(s => s.companyId === compId);
    if (subs.length > 0) {
      setAllocSubCompanyId(subs[0].id);
    } else {
      setAllocSubCompanyId('');
    }
  };

  const handleAssignIT = async (tt) => {
    const comp = companies.find(c => c.id === allocCompanyId);
    const sub = allSubCompanies.find(s => s.id === allocSubCompanyId);
    if (!comp || !sub) {
      alert('Please select both a Company and a Sub-Company first.');
      return;
    }
    try {
      setIsLoading(true);
      await ttService.updateTT(tt.id, {
        companyId: comp.id,
        companyName: comp.name,
        subCompanyId: sub.id,
        subCompanyName: sub.name
      });
      await loadDropdowns();
      await loadData();
      alert(`Tanker Truck ${tt.ttNumber || tt.id} successfully assigned to ${comp.name} / ${sub.name}!`);
    } catch (err) {
      alert(`Assignment failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSubCompanySubmit = async (e) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    try {
      setIsLoading(true);
      await companyService.createSubCompany({
        companyId: allocCompanyId,
        name: newSubName.trim()
      });
      setNewSubName('');
      setIsNewSubModalOpen(false);
      await loadDropdowns();
      alert('Sub-company created successfully!');
    } catch (err) {
      alert(`Creation failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to dynamically resolve sub-companies for any company (ID, name, or code)
  const getSubCompaniesForCompany = (compIdentifier) => {
    if (!compIdentifier) return [];

    const normId = String(compIdentifier).trim().toLowerCase();

    // 1. Locate company in state or seeds
    const comp = companies.find(c =>
      (c.id && String(c.id).toLowerCase() === normId) ||
      (c.name && String(c.name).toLowerCase() === normId) ||
      (c.code && String(c.code).toLowerCase() === normId)
    );

    const compId = comp ? comp.id : compIdentifier;
    const compName = comp ? comp.name : compIdentifier;
    const compCode = comp ? comp.code : '';

    const list = [];
    const seen = new Set();

    const addSub = (id, name, code) => {
      const cleanName = (name || id || '').toString().trim();
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({
          id: id || cleanName,
          name: cleanName,
          code: code || cleanName
        });
      }
    };

    // 2. From allSubCompanies state (loaded from Firestore subCompanies collection)
    allSubCompanies.forEach(s => {
      const matches =
        (s.companyId && String(s.companyId).toLowerCase() === String(compId).toLowerCase()) ||
        (comp && s.companyId === comp.id) ||
        (s.companyName && String(s.companyName).toLowerCase() === String(compName).toLowerCase()) ||
        (compCode && s.companyId && String(s.companyId).toLowerCase() === compCode.toLowerCase());
      if (matches) {
        addSub(s.id, s.name, s.code);
      }
    });

    // 3. From company's own subCompanies field (if string or array)
    if (comp && comp.subCompanies) {
      if (Array.isArray(comp.subCompanies)) {
        comp.subCompanies.forEach(sub => {
          if (typeof sub === 'string') addSub(sub, sub);
          else if (sub && sub.name) addSub(sub.id, sub.name, sub.code);
        });
      } else if (typeof comp.subCompanies === 'string') {
        comp.subCompanies.split(',').forEach(s => addSub(s.trim(), s.trim()));
      }
    }

    // 4. From INITIAL_COMPANIES_SEED fallback
    const seedComp = INITIAL_COMPANIES_SEED.find(sc =>
      sc.name.toLowerCase() === normId ||
      sc.code.toLowerCase() === normId ||
      (compName && sc.name.toLowerCase() === String(compName).toLowerCase())
    );
    if (seedComp && seedComp.subCompanies) {
      seedComp.subCompanies.forEach(s => addSub(s, s));
    }

    return list;
  };

  const handleCompanySelect = async (compVal) => {
    if (!compVal) {
      setFormData(prev => ({
        ...prev,
        companyId: '',
        companyName: '',
        companyCode: '',
        company: '',
        subCompanyId: '',
        subCompanyName: '',
        subCompany: ''
      }));
      setSubCompanies([]);
      return;
    }

    const matchedComp = companies.find(c =>
      c.id === compVal ||
      (c.name && c.name.toLowerCase() === compVal.toLowerCase()) ||
      (c.code && c.code.toLowerCase() === compVal.toLowerCase())
    );

    const compId = matchedComp ? matchedComp.id : compVal;
    const compName = matchedComp ? matchedComp.name : compVal;
    const compCode = matchedComp ? (matchedComp.code || '') : '';

    setFormData(prev => ({
      ...prev,
      companyId: compId,
      companyName: compName,
      companyCode: compCode,
      company: compName,
      subCompanyId: '',
      subCompanyName: '',
      subCompany: ''
    }));

    try {
      let subs = [];
      if (compId) {
        subs = await companyService.listSubCompanies(compId);
      }
      if (!subs || subs.length === 0) {
        subs = getSubCompaniesForCompany(compName || compId);
      }
      setSubCompanies(subs);
    } catch (e) {
      console.error(e);
      setSubCompanies(getSubCompaniesForCompany(compName || compId));
    }
  };

  const resolveSubCompanyRateConfig = (compVal, subName) => {
    if (!subName) return inferDefaultSubCompanyConfig('');
    const cNorm = String(compVal || '').trim().toLowerCase();
    const sNorm = String(subName || '').trim().toLowerCase();
    const matchedComp = companies.find(c =>
      c.id === compVal ||
      (c.name || '').toLowerCase() === cNorm ||
      (c.code || '').toLowerCase() === cNorm
    );
    const subDoc = allSubCompanies.find(s =>
      (s.name || '').toLowerCase() === sNorm &&
      (!matchedComp || s.companyId === matchedComp.id || (s.companyName || '').toLowerCase() === (matchedComp.name || '').toLowerCase())
    );
    if (subDoc?.rateConfig) return normalizeRateConfig(subDoc.rateConfig, subName);
    const compCfg = (matchedComp?.subCompanyConfigs || []).find(cfg => (cfg?.name || '').toLowerCase() === sNorm);
    if (compCfg?.rateConfig) return normalizeRateConfig(compCfg.rateConfig, subName);
    return inferDefaultSubCompanyConfig(subName);
  };

  const getSalaryMethodKind = (methodVal = '') => {
    const m = String(methodVal || '').toLowerCase();
    if (m.includes('consolidated')) return 'consolidated';
    if (m.includes('km')) return 'km';
    return 'fixed_trip';
  };

  const buildSalaryMasterPayload = () => {
    const selectedTTs = Array.isArray(formData.ttNos) && formData.ttNos.length > 0
      ? formData.ttNos
      : String(formData.ttNo || '').split(',').map(s => s.trim()).filter(Boolean);
    if (selectedTTs.length === 0) {
      throw new Error('Please select at least one TT No (or ALL VEHICLES).');
    }
    const ttDisplay = selectedTTs.includes('ALL VEHICLES') ? 'ALL VEHICLES' : selectedTTs.join(', ');
    const kind = getSalaryMethodKind(formData.method);
    const rateVal = Number(formData.rate) || 0;
    const fixedVal = Number(formData.fixedAmt) || 0;
    const helperVal = Number(formData.helperAmt) || 0;
    const freightPct = Number(formData.freightPercent) || 10;

    return {
      ...formData,
      ttNos: selectedTTs.includes('ALL VEHICLES') ? ['ALL VEHICLES'] : selectedTTs,
      ttNo: ttDisplay,
      name: ttDisplay,
      freightLink: formData.freightLink || '',
      method: formData.method || 'Fixed + Per Trip (BPCL/KCCL)',
      rate: kind === 'consolidated' ? 0 : rateVal,
      fixedAmt: kind === 'fixed_trip' ? fixedVal : 0,
      helperAmt: kind === 'km' ? helperVal : 0,
      freightPercent: kind === 'consolidated' ? freightPct : 0,
      rateUnit: kind === 'km' ? '/ km' : (kind === 'fixed_trip' ? '/ trip' : '% of Freight Received')
    };
  };

  const loadData = async () => {
    setIsLoading(true);
    setErrorMsg('');
    setSelectedRowIds([]);
    try {
      let data = [];
      if (pageId === 'company-master') {
        data = await companyService.listCompanies();
      } else if (pageId === 'plant-master') {
        data = await plantService.listPlants();
      } else if (pageId === 'depo-master') {
        data = await depoService.listDepos();
      } else if (pageId === 'tt-master') {
        data = await ttService.listTTs();
        ttService.listTTHistory().then(hist => setTtTransferHistoryList(hist || [])).catch(e => console.warn('[ttService] history load warning:', e));
      } else if (pageId === 'employee-master') {
        data = await employeeService.listEmployees();
      } else if (pageId === 'ro-master') {
        data = await roService.listNonRelianceROs();
      } else if (pageId === 'reliance-ro-master') {
        data = await roService.listRelianceROs();
      } else if (pageId === 'customer-master') {
        data = await customerService.listCustomers();
      } else if (pageId === 'vendor-master') {
        data = await vendorService.listVendors();
      } else if (pageId === 'account-ledger') {
        data = await ledgerService.listLedgers();
      } else if (pageId === 'freight-master') {
        data = await freightService.listNonRelianceRates();
      } else if (pageId === 'client-monthly-freight') {
        const sheetRows = await freightService.listMonthlyFreightSheet();
        setMonthlyFreightRows(sheetRows);
        data = sheetRows;
      } else if (pageId === 'reliance-freight-master') {
        data = await freightService.listRelianceRates();
      } else if (pageId === 'toll-master' || pageId === 'tt-loading-report') {
        data = await tollService.listTransactions();
        tollService.getTollReports().then(rep => setTollReportsData(rep)).catch(e => console.warn('[tollService] reports load warning:', e));
      } else if (isUserPage) {
        data = await userService.listUsers(true);
      } else {
        // Universal dynamic loader from Firestore for all other pages!
        const colName = getCollectionNameForPage(pageId);
        const existingDocs = await dbHelper.list(colName);
        if (existingDocs.length === 0 && config.data && config.data.length > 0) {
          // Auto-seed this page's data to Firestore on the fly (silently)
          for (const item of config.data) {
            const docId = item.id || item.code || item.sl || item.no || undefined;
            await dbHelper.create(colName, {
              ...item,
              isActive: true
            }, docId ? `doc_${String(docId).replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}` : undefined, { silent: true });
          }
          data = await dbHelper.list(colName);
        } else {
          data = existingDocs;
        }
      }
      setTableData(data);
    } catch (err) {
      console.error(`Error loading data for ${pageId}:`, err);
      setErrorMsg(err.message || 'Failed to load records from backend.');
      setTableData(config.data || []);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter rows based on search term & TT Master company filter
  const filteredData = tableData.filter(row => {
    if (pageId === 'vendor-master' && selectedVendorType && selectedVendorType !== 'ALL') {
      const rowCat = (row.vendorCategory || row.vendorType || row.category || '').toUpperCase();
      const selCat = selectedVendorType.toUpperCase();
      if (selCat.includes('PUMP') && (rowCat.includes('PUMP') || rowCat.includes('HSD') || rowCat.includes('DIESEL'))) {
        // match
      } else if (selCat.includes('MAINT') && (rowCat.includes('MAINT') || rowCat.includes('GARAGE') || rowCat.includes('SPARE'))) {
        // match
      } else if (selCat.includes('TYRE') && rowCat.includes('TYRE')) {
        // match
      } else if (selCat.includes('BATTERY') && rowCat.includes('BATTERY')) {
        // match
      } else if (selCat.includes('TOLL') && (rowCat.includes('TOLL') || rowCat.includes('OTHER'))) {
        // match
      } else if (selCat.includes('GENERAL') && rowCat.includes('GENERAL')) {
        // match
      } else if (rowCat === selCat) {
        // match
      } else {
        return false;
      }
    }
    if (pageId === 'tt-master' && ttCompanyFilter !== 'ALL') {
      const targetComp = companies.find(
        (c) => (c.code || c.name || '').toUpperCase() === ttCompanyFilter || c.id === ttCompanyFilter
      );
      const rCode = String(row.companyCode || '').trim().toUpperCase();
      const rName = String(row.companyName || '').trim().toUpperCase();
      const rId = String(row.companyId || '').trim();
      const tCode = String(targetComp?.code || ttCompanyFilter).trim().toUpperCase();
      const tName = String(targetComp?.name || '').trim().toUpperCase();
      const tId = String(targetComp?.id || '').trim();
      const matched =
        (tId && rId && rId === tId) ||
        (tCode && rCode && rCode === tCode) ||
        (tName && rName && rName === tName) ||
        (!rCode && tCode && rName === tCode);
      if (!matched) {
        return false;
      }
    }
    if (pageId === 'employee-master') {
      if (getEmployeeCategory(row) !== employeeTab) {
        return false;
      }
    }
    if (filterFromDate || filterToDate) {
      const rowDateVal = row.dateTime || row.date || row.createdAt || row.loadingDate || row.transactionDate || row.saleDate || row.purchaseDate;
      if (rowDateVal && !isDateInRange(rowDateVal, filterFromDate, filterToDate)) {
        return false;
      }
    }
    if (!searchTerm) return true;
    return Object.values(row).some(val =>
      String(val || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const hasDateFields = Boolean(
    config.columns?.some(c => c.toLowerCase().includes('date') || c.toLowerCase().includes('time')) ||
    tableData.some(r => r.date || r.dateTime || r.createdAt || r.loadingDate || r.transactionDate || r.saleDate || r.purchaseDate)
  );

  const getFreightFolderKey = (row) => {
    const company = String(row?.companyName || row?.company || 'OMLV').trim();
    const subCompany = String(row?.subCompanyName || row?.subCompany || 'General').trim();
    const slab = String(row?.distanceSlab || 'ABOVE 30KM').trim();
    const routeFrom = String(row?.routeFrom || '').trim();
    const routeTo = String(row?.routeTo || 'Anywhere').trim();
    return `${company}__${subCompany}__${slab}__${routeFrom}__${routeTo}`;
  };

  const freightFolders = React.useMemo(() => {
    if (pageId !== 'freight-master') return [];
    const map = new Map();
    filteredData.forEach((row) => {
      const key = getFreightFolderKey(row);
      const company = String(row?.companyName || row?.company || 'OMLV').trim();
      const subCompany = String(row?.subCompanyName || row?.subCompany || 'General').trim();
      const slab = String(row?.distanceSlab || 'ABOVE 30KM').trim();
      const routeFrom = String(row?.routeFrom || '').trim();
      const routeTo = String(row?.routeTo || 'Anywhere').trim();
      if (!map.has(key)) {
        map.set(key, {
          key,
          company,
          subCompany,
          slab,
          routeFrom,
          routeTo,
          routeLabel: routeFrom ? `${routeFrom} → ${routeTo}` : routeTo,
          formulaType: row?.formulaType || 'RATE_X_KL_X_RTKM',
          rows: []
        });
      }
      map.get(key).rows.push(row);
    });
    return Array.from(map.values());
  }, [pageId, filteredData]);

  const activeFreightFolder = pageId === 'freight-master' && selectedFreightFolderKey
    ? freightFolders.find((f) => f.key === selectedFreightFolderKey) || null
    : null;

  const effectiveTableRows = activeFreightFolder ? activeFreightFolder.rows : filteredData;

  const handleOpenCreateInFolder = (folder) => {
    setEditingRecord(null);
    setFormData({
      companyName: folder.company,
      company: folder.company,
      subCompanyName: folder.subCompany,
      subCompany: folder.subCompany,
      capacityKL: 20,
      kl: 20,
      distanceSlab: folder.slab,
      rate: '',
      capacityRates: [{ capacityKL: 20, rate: '' }],
      routeFrom: folder.routeFrom || '',
      routeTo: folder.routeTo || 'Anywhere',
      rtkm: '',
      formulaType: folder.formulaType || 'RATE_X_KL_X_RTKM'
    });
    setIsModalOpen(true);
  };

  // --- Professional Pagination Engine ---
  const totalEntries = effectiveTableRows.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalEntries);
  const paginatedData = effectiveTableRows.slice(startIndex, endIndex);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      const tableWrapper = document.getElementById('mainTableWrapper');
      if (tableWrapper) {
        tableWrapper.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handlePageSizeChange = (newSize) => {
    setPageSize(Number(newSize));
    setCurrentPage(1);
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [];
    if (validCurrentPage <= 4) {
      pages.push(1, 2, 3, 4, 5, '...', totalPages);
    } else if (validCurrentPage >= totalPages - 3) {
      pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '...', validCurrentPage - 1, validCurrentPage, validCurrentPage + 1, '...', totalPages);
    }
    return pages;
  };

  const handleExport = () => {
    if (pageId === 'employee-master') {
      const exportRows = filteredData.map(row => {
        const matchedTT = (tts || []).find(t =>
          t.isActive !== false && (
            (t.driverId && t.driverId === row.id) ||
            (t.driverName && row.name && t.driverName.trim().toLowerCase() === row.name.trim().toLowerCase())
          )
        );
        const assignedTTNo = matchedTT?.ttNumber || row.ttNumber || '';
        return {
          'Designation': row.designation || employeeTab,
          'Name': row.name || '',
          'DL No': row.dlNo || '',
          'PL No': row.plNo || '',
          ...(employeeTab === 'Driver' ? { 'TT Status': assignedTTNo ? 'Assigned' : 'Unassigned' } : {}),
          'Assigned TT No': assignedTTNo,
          'Contact No': row.mobile || '',
          'Bank Name': row.bankName || '',
          'Bank A/C Number': row.accountNumber || '',
          'IFSC Code': row.ifscCode || '',
          'Address': row.address || '',
          'Pincode': row.pinCode || '',
          'Scanner (UPI)': row.scannerUPI || '',
          'Outstanding (₹)': Number(row.outstanding || 0)
        };
      });
      const exportName = `Employee_Master_${employeeTab}s_${Date.now()}.xlsx`;
      excelHelper.exportToExcel(exportRows, exportName, `${employeeTab}s`);
      return;
    }
    if (pageId === 'tt-master') {
      const exportRows = filteredData.map(row => {
        const matchedComp = companies.find(c =>
          c.id === row.companyId ||
          (row.companyName && c.name?.toLowerCase() === row.companyName.toLowerCase())
        );
        return {
          'TT No': row.ttNumber || row.ttNo || row.id || '',
          'Company': row.companyName || row.company || '',
          'Company Code': row.companyCode || matchedComp?.code || '',
          'Sub Company': row.subCompanyName || row.subCompany || '',
          'Driver Name': row.driverName || row.driver || '',
          'Manage by Manager': row.managerName || row.manager || '',
          'Capacity (KL)': row.capacityKL ?? row.capacity ?? 20,
          'No. of Wheels': row.wheels ?? row.noOfWheels ?? '',
          'Engine No': row.engineNo || '',
          'Chassis No': row.chassisNo || row.chassis || '',
          'Manufacture / Model': row.manufacturer || '',
          'Status': row.status || 'Active',
          'Mileage (km/l)': row.mileage ?? ''
        };
      });
      const exportName = `TT_Master_${Date.now()}.xlsx`;
      excelHelper.exportToExcel(exportRows, exportName, 'TT_Master');
      return;
    }
    if (pageId === 'ro-master') {
      const exportRows = filteredData.map(row => ({
        'RO Code': row.roCode || '',
        'RO Name': row.roName || '',
        'Plant / Depo': row.depoName || row.plantName || row.plantOrDepo || row.plantId || '',
        'Location': row.address || row.location || '',
        'Distance (RTKM)': row.rtkm !== undefined && row.rtkm !== null ? Number(row.rtkm) : 0,
        'Contact No': row.mobile || ''
      }));
      const exportName = `RO_Master_${Date.now()}.xlsx`;
      excelHelper.exportToExcel(exportRows, exportName, 'RO_Master');
      return;
    }
    if (pageId === 'reliance-ro-master') {
      const exportRows = filteredData.map(row => ({
        'RO Name': row.roName || '',
        'Depo': row.depoName || row.depo || '',
        'Location': row.address || row.location || '',
        'Distance (RTKM)': row.rtkm !== undefined && row.rtkm !== null ? Number(row.rtkm) : 0
      }));
      const exportName = `Reliance_RO_Master_${Date.now()}.xlsx`;
      excelHelper.exportToExcel(exportRows, exportName, 'Reliance_RO_Master');
      return;
    }
    if (pageId === 'reliance-freight-master') {
      const exportRows = filteredData.map(row => ({
        'Company': row.company || row.companyName || 'OMT',
        'Sub-Company': row.subCompany || row.subCompanyName || 'Reliance',
        'Distance Slab': row.distanceSlab || 'ABOVE 60KM',
        'Route From': row.routeFrom || '',
        'Route To': row.routeTo || '',
        'Capacity (KL)': row.capacityKL || row.capacity || 20,
        'Rate (₹)': row.rate ?? 0,
        'Formula': row.formulaType || 'RATE_X_KL_X_RTKM'
      }));
      const exportName = `Reliance_Freight_Master_${Date.now()}.xlsx`;
      excelHelper.exportToExcel(exportRows, exportName, 'Reliance_Freight');
      return;
    }
    const exportName = `${config.title.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.xlsx`;
    excelHelper.exportToExcel(filteredData, exportName, config.category || 'Data');
  };

  const handleDownloadSample = () => {
    downloadSampleExcelForPage(pageId, config);
  };

  const handlePrint = () => {
    window.print();
  };

  // --- FREIGHT MASTER SHEET & SIMULATOR HANDLERS ---
  const handleSwitchTTMode = async (row, newMode) => {
    try {
      const freight = Number(row.freight) || 0;
      const noOfTrips = Number(row.noOfTrips) || 0;
      const rem = freightService.calculateDriverRemuneration({
        mode: newMode,
        freight,
        noOfTrips,
        tripRate: 1000,
        fixedBase: 8000,
        customAmount: row.driverSalary || 0
      });
      const updatedRow = {
        ...row,
        remunerationMode: newMode,
        driverSalary: rem.salary
      };
      await freightService.saveMonthlyFreightSheetRow(updatedRow);
      const refreshed = await freightService.listMonthlyFreightSheet();
      setMonthlyFreightRows(refreshed);
    } catch (err) {
      console.error('Error switching TT remuneration mode:', err);
      alert('Failed to update mode: ' + err.message);
    }
  };

  const handleOpenCreateSheetRow = () => {
    setEditingSheetRow(null);
    setSheetRowForm({
      ttNo: '',
      engagedIn: 'OMLV',
      noOfTrips: 10,
      rtkm: 4000,
      freight: 200000,
      kl: 20,
      shortage: 0,
      hsd: 90000,
      cashAdvance: 0,
      fooding: 0,
      tripExp: 0,
      remunerationMode: '10_PERCENT_FREIGHT',
      driverSalary: 20000,
      credit: 0
    });
    setIsSheetRowModalOpen(true);
  };

  const handleOpenEditSheetRow = (row) => {
    setEditingSheetRow(row);
    setSheetRowForm({ ...row });
    setIsSheetRowModalOpen(true);
  };

  const handleSaveSheetRow = async (e) => {
    e.preventDefault();
    try {
      await freightService.saveMonthlyFreightSheetRow(sheetRowForm);
      setIsSheetRowModalOpen(false);
      const refreshed = await freightService.listMonthlyFreightSheet();
      setMonthlyFreightRows(refreshed);
    } catch (err) {
      console.error('Error saving freight sheet row:', err);
      alert('Failed to save record: ' + err.message);
    }
  };

  const handleDeleteSheetRow = async (row) => {
    if (!window.confirm(`Delete monthly freight record for TT ${row.ttNo}?`)) return;
    try {
      await dbHelper.delete('monthlyFreightSheets', row.id, false);
      const refreshed = await freightService.listMonthlyFreightSheet();
      setMonthlyFreightRows(refreshed);
    } catch (err) {
      alert('Failed to delete: ' + err.message);
    }
  };

  // --- Handlers for TT Transfer History Desk (Section 3.2, PDF Page 4, 18-19) ---
  const handleOpenTransferModal = (preselectedTT = null) => {
    let initialTT = preselectedTT;
    if (!initialTT && tableData.length > 0) {
      initialTT = tableData[0];
    }
    const currentComp = initialTT?.companyName || initialTT?.company || 'OMM MAA LOGIVENTURES';
    const currentSub = initialTT?.subCompanyName || initialTT?.subCompany || 'OMLV - BPCL-PARADEEP';

    setTransferFormData({
      ttId: initialTT?.id || initialTT?.ttNumber || '',
      ttNumber: initialTT?.ttNumber || initialTT?.id || '',
      previousCompanyId: initialTT?.companyId || 'comp_omlv',
      previousCompanyName: currentComp,
      previousSubCompanyId: initialTT?.subCompanyId || 'sub_bpcl',
      previousSubCompanyName: currentSub,
      newCompanyId: 'comp_omt',
      newCompanyName: 'OMM MAA TRANSPORT',
      newSubCompanyId: 'sub_reliance',
      newSubCompanyName: 'OMT - RELIANCE',
      transferDate: new Date().toISOString().split('T')[0],
      reason: '',
      approvedBy: 'PUPU (Admin Master)'
    });
    setIsTransferModalOpen(true);
  };

  const handleSelectTransferTT = (selectedVal) => {
    const found = tableData.find(t => (t.id === selectedVal || t.ttNumber === selectedVal));
    if (found) {
      setTransferFormData(prev => ({
        ...prev,
        ttId: found.id || found.ttNumber,
        ttNumber: found.ttNumber || found.id,
        previousCompanyId: found.companyId || 'comp_omlv',
        previousCompanyName: found.companyName || found.company || 'OMM MAA LOGIVENTURES',
        previousSubCompanyId: found.subCompanyId || 'sub_bpcl',
        previousSubCompanyName: found.subCompanyName || found.subCompany || 'OMLV - BPCL-PARADEEP'
      }));
    }
  };

  const handleExecuteTTTransfer = async (e) => {
    e.preventDefault();
    if (!transferFormData.reason || transferFormData.reason.trim().length < 5) {
      alert('Mandatory Reason for Transfer is required (minimum 5 characters as per Section 3.2).');
      return;
    }
    setIsSubmittingTransfer(true);
    try {
      await ttService.shiftTT({
        ttId: transferFormData.ttId,
        date: transferFormData.transferDate,
        newCompanyId: transferFormData.newCompanyId,
        newSubCompanyId: transferFormData.newSubCompanyId,
        notes: transferFormData.reason,
        reason: transferFormData.reason,
        approvedBy: transferFormData.approvedBy
      });

      const updatedHist = await ttService.listTTHistory();
      setTtTransferHistoryList(updatedHist);
      const updatedTTs = await ttService.listTTs();
      setTableData(updatedTTs);
      setIsTransferModalOpen(false);
      alert(`TT ${transferFormData.ttNumber} successfully shifted to ${transferFormData.newCompanyName}!`);
    } catch (err) {
      console.error('Error shifting TT:', err);
      alert('Transfer failed: ' + err.message);
    } finally {
      setIsSubmittingTransfer(false);
    }
  };

  // --- TOLL MASTER & 6 STATUTORY REPORTS HANDLERS ---
  const loadTollReports = async () => {
    try {
      setLoadingTollReports(true);
      const res = await tollService.getTollReports();
      setTollReportsData(res);
    } catch (err) {
      console.error('Failed to load toll reports:', err);
    } finally {
      setLoadingTollReports(false);
    }
  };

  const handleClaimTollRefund = async (txId) => {
    try {
      const claimRef = `NHAI-DISPUTE-${Date.now().toString().slice(-6)}`;
      await tollService.claimFASTagRefund(txId, claimRef);
      alert(`FASTag Dispute filed successfully!\nClaim Reference: ${claimRef}\nStatus updated to "Refund Claimed".`);
      await loadTollReports();
      await fetchData();
    } catch (err) {
      console.error('Failed to claim refund:', err);
      alert('Error filing refund claim: ' + err.message);
    }
  };

  const handleExportCurrentTollReport = () => {
    if (!tollReportsData) {
      alert('Toll reports are still loading. Please wait a moment.');
      return;
    }

    let exportData = [];
    let fileName = `Toll_Report_${selectedTollReport}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    let sheetName = 'Toll Report';

    if (selectedTollReport === 'tt-wise') {
      fileName = `TT_Wise_Toll_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      sheetName = 'TT-Wise Toll';
      exportData = (tollReportsData.ttWiseReport || []).map((r, i) => ({
        'SL': i + 1,
        'TT No': r.ttNo,
        'Company': r.companyName,
        'Sub-Company': r.subCompanyName,
        'Total Deductions': r.totalTransactions,
        'Min Fare (₹)': r.minAmount,
        'Max Fare (₹)': r.maxAmount,
        'Avg Per Pass (₹)': r.avgPerPass,
        'Total Outflow (₹)': r.totalAmount,
        'Last Plaza': r.lastPlaza,
        'Last Crossing Date': r.lastDate,
        'Duplicate Issues': r.duplicateCount
      }));
    } else if (selectedTollReport === 'monthly') {
      fileName = `Monthly_Toll_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      sheetName = 'Monthly Toll';
      exportData = (tollReportsData.monthlyReport || []).map((r, i) => ({
        'SL': i + 1,
        'Month': r.monthLabel,
        'Active Vehicles': r.activeVehicles,
        'Total Deductions': r.totalTransactions,
        'Daily Average (₹)': r.dailyAverage,
        'Top Plaza by Expense': r.topPlaza,
        'Total Monthly Toll (₹)': r.totalAmount
      }));
    } else if (selectedTollReport === 'company-wise') {
      fileName = `Company_Wise_Toll_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      sheetName = 'Company Toll';
      exportData = (tollReportsData.companyWiseReport || []).map((r, i) => ({
        'SL': i + 1,
        'Company Name': r.companyName,
        'Sub-Company': r.subCompanyName,
        'Vehicle Count': r.vehicleCount,
        'Total Deductions': r.totalTransactions,
        'Total Outflow (₹)': r.totalAmount,
        'Share of Fleet Toll (%)': `${r.percentageOfTotal}%`
      }));
    } else if (selectedTollReport === 'by-vehicle') {
      fileName = `Toll_Amount_By_Vehicle_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      sheetName = 'Toll By Vehicle';
      exportData = (tollReportsData.tollByVehicleReport || []).map(r => ({
        'Rank': r.rank,
        'TT No': r.ttNumber,
        'Division': r.company,
        'Total Passes': r.transactionsCount,
        'Avg Per Pass (₹)': r.avgPerTransaction,
        'Total Toll Outflow (₹)': r.totalAmount,
        'Fleet Share (%)': `${r.percentageShare}%`,
        'Last Plaza': r.lastPlazaCrossed,
        'Last Date': r.lastDate
      }));
    } else if (selectedTollReport === 'plaza-wise') {
      fileName = `Toll_Plaza_Wise_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      sheetName = 'Plaza-Wise Toll';
      exportData = (tollReportsData.plazaWiseReport || []).map((r, i) => ({
        'SL': i + 1,
        'Toll Plaza': r.plazaName,
        'Corridor / Highway': r.location,
        'Unique TTs Crossed': r.uniqueTTsCount,
        'Total Passes': r.totalHits,
        'Average Fee (₹)': r.averageTollFee,
        'Total Collected (₹)': r.totalAmount,
        'Last Crossing Date': r.lastCrossedAt
      }));
    } else if (selectedTollReport === 'duplicate-invalid') {
      fileName = `Duplicate_Invalid_FASTag_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      sheetName = 'Dispute Report';
      exportData = (tollReportsData.duplicateInvalidReport || []).map((r, i) => ({
        'SL': i + 1,
        'Record ID': r.id,
        'TT No': r.ttNumber,
        'Toll Plaza': r.plazaName,
        'Transaction Timestamp': r.transactionDate,
        'Comparison Timestamp': r.secondaryDate,
        'Time Interval': r.timeDiffMins,
        'Debited Amount (₹)': r.amount,
        'Anomaly Type': r.issueType,
        'Dispute Eligibility': r.disputeEligible ? 'Eligible for Refund' : 'Reviewed',
        'Status': r.status
      }));
    }

    excelHelper.exportToExcel(exportData, fileName, sheetName);
  };

  const handleTripKmChange = (id, newKm) => {
    setFiveTripsSimulation(prev =>
      prev.map(t => t.id === id ? { ...t, km: Number(newKm) || 0 } : t)
    );
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenCreate = () => {
    if (!canCreate) {
      alert('Permission Denied: You do not have permission to add new records on this page.');
      return;
    }
    setEditingRecord(null);
    let init = {};
    if (isUserPage) {
      setPermCategoryFilter('All');
      setPermSearch('');
      init = {
        name: '',
        userId: '',
        password: '',
        role: 'Fleet Manager',
        status: 'Active',
        permissions: userService.getDefaultPermissionsForRole('Fleet Manager')
      };
    } else if (pageId === 'freight-master') {
      const defaultComp = companies[0]?.name || '';
      const availableSubs = defaultComp ? getSubCompaniesForCompany(defaultComp) : [];
      const defaultSub = availableSubs[0]?.name || '';
      const cfg = defaultSub ? resolveSubCompanyRateConfig(defaultComp, defaultSub) : inferDefaultSubCompanyConfig('');
      const firstSlab = (cfg.slabs || [])[0];
      init = {
        companyName: defaultComp,
        company: defaultComp,
        subCompanyName: defaultSub,
        subCompany: defaultSub,
        capacityKL: 20,
        kl: 20,
        distanceSlab: cfg.rateLogicType === 'SLAB_DROPDOWN'
          ? (firstSlab?.label || 'ABOVE 30KM')
          : (cfg.enableDistanceSlabs ? (firstSlab?.label || 'ABOVE 60KM') : 'FLAT'),
        rate: '',
        capacityRates: [{ capacityKL: 20, rate: '' }],
        routeFrom: cfg.rateLogicType === 'FROM_TO' ? (cfg.fixedFrom || '') : '',
        routeTo: cfg.rateLogicType === 'FROM_TO' ? (cfg.toOptions?.[0] || '') : 'Anywhere',
        rtkm: '',
        formulaType: firstSlab?.formulaType || cfg.defaultFormulaType || 'RATE_X_KL_X_RTKM'
      };
    } else if (pageId === 'ro-master') {
      init = {
        roCode: '',
        roName: '',
        plantId: '',
        depoId: '',
        plantName: '',
        depoName: '',
        address: '',
        rtkm: '',
        mobile: ''
      };
    } else if (pageId === 'reliance-ro-master') {
      init = {
        roName: '',
        depoId: '',
        depoName: '',
        address: '',
        location: '',
        rtkm: '',
        company: 'RELIANCE'
      };
    } else if (pageId === 'depo-master') {
      init = {
        fromDepo: '',
        toDepo: '',
        rtkm: '',
        company: 'RELIANCE',
        notes: ''
      };
    } else if (pageId === 'reliance-freight-master') {
      const relComp = companies.find(c =>
        (c.name || '').toUpperCase().includes('OMT') ||
        (c.code || '').toUpperCase() === 'OMT' ||
        (c.subCompanies || '').toUpperCase().includes('RELIANCE')
      );
      init = {
        company: relComp?.name || 'OMT',
        subCompany: 'Reliance',
        distanceSlab: 'ABOVE 60KM',
        routeFrom: '',
        routeTo: '',
        capacity: '20',
        rate: '',
        formulaType: 'RATE_X_KL_X_RTKM'
      };
    } else if (pageId === 'employee-master') {
      init = {
        designation: employeeTab
      };
    } else if (pageId === 'salary-master') {
      init = {
        ttNos: [],
        ttNo: '',
        freightLink: '',
        method: 'Fixed + Per Trip (BPCL/KCCL)',
        rate: '',
        fixedAmt: '',
        helperAmt: '',
        freightPercent: 10
      };
    }
    setFormData(init);
    setPhotoFile(null);
    setPhotoPreview('');
    setIsCreateModalOpen(true);
  };

  const handleOpenEdit = (row) => {
    if (!canUpdate) {
      alert('Permission Denied: You do not have permission to edit records on this page.');
      return;
    }
    setEditingRecord(row);
    const initialData = { ...row };

    // Synchronize aliases so form fields always bind seamlessly
    if (initialData.name && !initialData.groupName) initialData.groupName = initialData.name;
    if (initialData.groupName && !initialData.name) initialData.name = initialData.groupName;
    if (initialData.id && !initialData.code) initialData.code = initialData.id;
    if (initialData.code && !initialData.id) initialData.id = initialData.code;
    if (initialData.company && !initialData.companyName) initialData.companyName = initialData.company;
    if (initialData.companyName && !initialData.company) initialData.company = initialData.companyName;
    if (initialData.subCompany && !initialData.subCompanyName) initialData.subCompanyName = initialData.subCompany;
    if (initialData.subCompanyName && !initialData.subCompany) initialData.subCompany = initialData.subCompanyName;
    if (initialData.tt && !initialData.ttNo) initialData.ttNo = initialData.tt;
    if (initialData.ttNo && !initialData.tt) initialData.tt = initialData.ttNo;
    if (initialData.ttNumber && !initialData.ttNo) initialData.ttNo = initialData.ttNumber;
    if (initialData.ttNumber && !initialData.tt) initialData.tt = initialData.ttNumber;
    if (initialData.tt && !initialData.ttNumber) initialData.ttNumber = initialData.tt;
    if (initialData.ttNo && !initialData.ttNumber) initialData.ttNumber = initialData.ttNo;
    if (initialData.plaza && !initialData.description) initialData.description = initialData.plaza;
    if (initialData.description && !initialData.plaza) initialData.plaza = initialData.description;
    if (initialData.amount !== undefined && initialData.debitAmount === undefined) initialData.debitAmount = initialData.amount;
    if (initialData.debitAmount !== undefined && initialData.amount === undefined) initialData.amount = initialData.debitAmount;
    if (initialData.date && !initialData.dateTime) initialData.dateTime = initialData.date;
    if (initialData.dateTime && !initialData.date) initialData.date = initialData.dateTime;
    if (initialData.accountNo && !initialData.accountNumber) initialData.accountNumber = initialData.accountNo;
    if (initialData.accountNumber && !initialData.accountNo) initialData.accountNo = initialData.accountNumber;
    if (initialData.balance !== undefined && initialData.currentBalance === undefined) initialData.currentBalance = initialData.balance;
    if (initialData.currentBalance !== undefined && initialData.balance === undefined) initialData.balance = initialData.currentBalance;
    if (initialData.ifsc && !initialData.ifscCode) initialData.ifscCode = initialData.ifsc;
    if (initialData.ifscCode && !initialData.ifsc) initialData.ifsc = initialData.ifscCode;
    if (initialData.accountCode && !initialData.code) initialData.code = initialData.accountCode;
    if (pageId === 'bank-master' && initialData.name && !initialData.bankName) initialData.bankName = initialData.name;
    if (initialData.kl && !initialData.capacityKL) initialData.capacityKL = initialData.kl;
    if (initialData.capacityKL && !initialData.kl) initialData.kl = initialData.capacityKL;
    if (initialData.noOfWheels && !initialData.wheels) initialData.wheels = initialData.noOfWheels;
    if (initialData.wheels && !initialData.noOfWheels) initialData.noOfWheels = initialData.wheels;

    if (pageId === 'tt-master' && !initialData.companyCode && (initialData.companyId || initialData.companyName)) {
      const matchedComp = companies.find(c =>
        c.id === initialData.companyId ||
        (initialData.companyName && c.name?.toLowerCase() === initialData.companyName.toLowerCase())
      );
      if (matchedComp?.code) initialData.companyCode = matchedComp.code;
    }

    if (pageId === 'employee-master') {
      const matchedTT = (tts || []).find(t =>
        t.isActive !== false && (
          (t.driverId && t.driverId === row.id) ||
          (t.driverName && row.name && t.driverName.trim().toLowerCase() === row.name.trim().toLowerCase())
        )
      );
      if (matchedTT) {
        initialData.ttId = matchedTT.id;
        initialData.ttNumber = matchedTT.ttNumber;
      } else if (initialData.designation === 'Driver') {
        initialData.ttId = '';
        initialData.ttNumber = '';
      }
    }

    if (pageId === 'company-master') {
      const matchedSubsDocs = allSubCompanies.filter(
        s => s.companyId === row.id || (row.name && s.companyName === row.name)
      );
      const rawNames = matchedSubsDocs.length > 0
        ? matchedSubsDocs.map(s => s.name).filter(Boolean)
        : (Array.isArray(initialData.subCompanies)
          ? initialData.subCompanies
          : String(initialData.subCompanies || '').split(',').map(s => s.trim()).filter(Boolean));
      const uniqueNames = Array.from(new Set(rawNames));
      const subItems = uniqueNames.map(subName => {
        const subDoc = matchedSubsDocs.find(s => (s.name || '').toLowerCase() === subName.toLowerCase());
        const compCfg = (row.subCompanyConfigs || []).find(c => (c?.name || '').toLowerCase() === subName.toLowerCase());
        return {
          name: subName,
          rateConfig: normalizeRateConfig(subDoc?.rateConfig || compCfg?.rateConfig, subName)
        };
      });
      initialData._subCompanyItems = subItems;
      initialData.subCompanies = uniqueNames.join(', ');
      initialData.subCompanyConfigs = subItems;
    }

    if (pageId === 'freight-master') {
      const subName = initialData.subCompanyName || initialData.subCompany || '';
      const cfg = resolveSubCompanyRateConfig(initialData.companyName || initialData.company, subName);
      if (cfg.rateLogicType === 'SLAB_DROPDOWN') {
        initialData.routeTo = 'Anywhere';
        const matchedSlab = (cfg.slabs || []).find(sl => sl.label.toLowerCase() === String(initialData.distanceSlab || '').toLowerCase()) || (cfg.slabs || [])[0];
        if (matchedSlab) {
          initialData.distanceSlab = initialData.distanceSlab || matchedSlab.label;
          initialData.formulaType = initialData.formulaType || matchedSlab.formulaType;
        }
      } else {
        if (cfg.fixedFrom) initialData.routeFrom = cfg.fixedFrom;
        initialData.formulaType = initialData.formulaType || cfg.defaultFormulaType || 'RATE_X_KL';
      }
    }

    if (pageId === 'salary-master') {
      const rawTTs = Array.isArray(initialData.ttNos) && initialData.ttNos.length > 0
        ? initialData.ttNos
        : String(initialData.ttNo || '').split(',').map(s => s.trim()).filter(Boolean);
      initialData.ttNos = rawTTs;
      initialData.ttNo = rawTTs.includes('ALL VEHICLES') ? 'ALL VEHICLES' : rawTTs.join(', ');
      const mLower = String(initialData.method || '').toLowerCase();
      if (mLower.includes('consolidated')) {
        initialData.method = 'Consolidated Monthly (10% of Freight Received)';
        initialData.freightPercent = initialData.freightPercent ?? 10;
      } else if (mLower.includes('km')) {
        initialData.method = 'KM Rate (Driver + Helper Fixed Amt) [Reliance]';
      } else {
        initialData.method = 'Fixed + Per Trip (BPCL/KCCL)';
      }
    }

    if (isUserPage) {
      setPermCategoryFilter('All');
      setPermSearch('');
      initialData.permissions = userService.normalizeUserPermissions(initialData.permissions, initialData.role);
    }

    setFormData(initialData);
    setPhotoPreview(row.photoUrl || '');
    const compVal = row.companyId || row.companyName || row.company;
    if (compVal) {
      const matchedComp = companies.find(c =>
        c.id === compVal ||
        (c.name && c.name.toLowerCase() === String(compVal).toLowerCase()) ||
        (c.code && c.code.toLowerCase() === String(compVal).toLowerCase())
      );
      const cId = matchedComp ? matchedComp.id : compVal;
      if (cId) {
        companyService.listSubCompanies(cId).then(subs => {
          if (subs && subs.length > 0) {
            setSubCompanies(subs);
          } else {
            setSubCompanies(getSubCompaniesForCompany(compVal));
          }
        }).catch(() => {
          setSubCompanies(getSubCompaniesForCompany(compVal));
        });
      } else {
        setSubCompanies(getSubCompaniesForCompany(compVal));
      }
    } else {
      setSubCompanies([]);
    }
    if (row.vendorType) {
      setSelectedVendorType(row.vendorType);
    }
    setIsCreateModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsCreateModalOpen(false);
    setEditingRecord(null);
    setFormData({});
    setPhotoFile(null);
    setPhotoPreview('');
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const isEditing = Boolean(editingRecord);
    if (isEditing ? !canUpdate : !canCreate) {
      alert(`Permission Denied: You do not have permission to ${isEditing ? 'edit' : 'create'} records on this page.`);
      return;
    }
    setIsLoading(true);
    setErrorMsg('');

    try {
      const colName = getCollectionNameForPage(pageId);
      const isEditing = Boolean(editingRecord);

      if (isEditing) {
        const recordId = editingRecord.id || editingRecord.code || editingRecord.sl || editingRecord.no;
        if (!recordId) throw new Error('Missing record ID for update');

        if (pageId === 'company-master') {
          await companyService.updateCompany(recordId, formData);
        } else if (pageId === 'plant-master') {
          const updates = { ...formData };
          if (formData.companyId) {
            const comp = companies.find(c => c.id === formData.companyId);
            if (comp) updates.companyName = comp.name;
          }
          if (formData.subCompanyId) {
            const sub = (subCompanies.length > 0 ? subCompanies : allSubCompanies).find(s => s.id === formData.subCompanyId);
            if (sub) updates.subCompanyName = sub.name;
          }
          await plantService.updatePlant(recordId, updates);
        } else if (pageId === 'tt-master') {
          const updates = { ...formData };
          if (formData.capacityKL !== undefined && formData.capacityKL !== '') {
            updates.capacityKL = Number(formData.capacityKL);
          }
          if (formData.wheels !== undefined && formData.wheels !== '') {
            updates.wheels = Number(formData.wheels);
          } else if (formData.wheels === '') {
            updates.wheels = null;
          }
          if (formData.mileage !== undefined && formData.mileage !== '') {
            updates.mileage = Number(formData.mileage);
          } else if (formData.mileage === '') {
            updates.mileage = null;
          }
          if (formData.companyId) {
            const comp = companies.find(c => c.id === formData.companyId);
            if (comp) updates.companyName = comp.name;
          }
          if (formData.subCompanyId) {
            const sub = (subCompanies.length > 0 ? subCompanies : allSubCompanies).find(s => s.id === formData.subCompanyId);
            if (sub) updates.subCompanyName = sub.name;
          }
          if (formData.driverId) {
            const driver = employees.find(e => e.id === formData.driverId);
            if (driver) updates.driverName = driver.name;
          }
          if (formData.managerId) {
            const manager = employees.find(e => e.id === formData.managerId);
            if (manager) updates.managerName = manager.name;
          }
          await ttService.updateTT(recordId, updates);
        } else if (pageId === 'employee-master') {
          await employeeService.updateEmployee(recordId, formData, photoFile);
        } else if (pageId === 'ro-master') {
          const updates = { ...formData };
          if (formData.depoId) {
            const depo = depos.find(d => d.id === formData.depoId || d.toDepo === formData.depoId);
            if (depo) updates.depoName = `${depo.fromDepo} → ${depo.toDepo}`;
          }
          if (formData.plantId) {
            const plant = plants.find(p => p.id === formData.plantId);
            if (plant) updates.plantName = plant.plantCode ? `${plant.plantCode}${plant.location ? ' - ' + plant.location : ''}` : (plant.location || plant.plantName || '');
          }
          if (formData.rtkm !== undefined) updates.rtkm = Number(formData.rtkm) || 0;
          await roService.updateRO(recordId, updates);
        } else if (pageId === 'reliance-ro-master') {
          const cleanLoc = String(formData.location || formData.address || '').trim();
          const updates = {
            ...formData,
            roName: String(formData.roName || '').trim(),
            address: cleanLoc,
            location: cleanLoc,
            rtkm: Number(formData.rtkm) || 0,
            company: 'RELIANCE',
            companyName: 'RELIANCE',
            subCompany: 'Reliance',
            subCompanyName: 'Reliance',
            isRelianceRO: true
          };
          if (formData.depoId) {
            const depo = depos.find(d => d.id === formData.depoId || d.toDepo === formData.depoId);
            if (depo) updates.depoName = `${depo.fromDepo} → ${depo.toDepo}`;
          }
          await roService.updateRO(recordId, updates);
        } else if (pageId === 'depo-master') {
          await depoService.updateDepo(recordId, formData);
        } else if (pageId === 'reliance-freight-master') {
          const cleanFrom = String(formData.routeFrom || '').trim().toUpperCase();
          const cleanTo = String(formData.routeTo || '').trim().toUpperCase();
          const slab = formData.distanceSlab || 'ABOVE 60KM';
          const isBelow60Anywhere = slab.toUpperCase().includes('BELOW') && cleanTo === 'ANYWHERE';
          const resolvedFormula = formData.formulaType || (isBelow60Anywhere ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM');
          const kl = Number(formData.capacity || formData.capacityKL || 20);
          const rt = Number(formData.rate) || 0;
          await freightService.updateRate(recordId, {
            ...formData,
            isRelianceRate: true,
            company: formData.company || 'OMT',
            companyName: formData.company || 'OMT',
            subCompany: formData.subCompany || 'Reliance',
            subCompanyName: formData.subCompany || 'Reliance',
            distanceSlab: slab,
            routeFrom: cleanFrom,
            routeTo: cleanTo,
            capacity: kl,
            capacityKL: kl,
            rate: rt,
            formulaType: resolvedFormula,
            freightAmount: Number((rt * kl).toFixed(2))
          });
        } else if (pageId === 'customer-master') {
          await customerService.updateCustomer(recordId, formData);
        } else if (pageId === 'vendor-master') {
          const payload = {
            ...formData,
            vendorCategory: formData.vendorCategory || (selectedVendorType !== 'ALL' ? selectedVendorType : 'Maintenance Vendor')
          };
          await vendorService.updateVendor(recordId, payload);
        } else if (pageId === 'account-ledger') {
          await ledgerService.updateLedger(recordId, formData);
        } else if (pageId === 'freight-master') {
          const subName = formData.subCompanyName || formData.subCompany || '';
          const compName = formData.companyName || formData.company || '';
          const cfg = resolveSubCompanyRateConfig(compName, subName);
          const klVal = Number(formData.capacityKL || formData.kl || 20);
          const rateVal = Number(formData.rate) || 0;
          const distanceSlab = formData.distanceSlab || (cfg.slabs?.[0]?.label) || 'FLAT';
          const matchedSlab = (cfg.slabs || []).find(sl => sl.label.toLowerCase() === String(distanceSlab).toLowerCase());
          const formulaType = matchedSlab?.formulaType || formData.formulaType || cfg.defaultFormulaType || 'RATE_X_KL_X_RTKM';
          const rtkmVal = 1;
          const routeFrom = cfg.rateLogicType === 'FROM_TO' && cfg.fixedFrom ? cfg.fixedFrom : (formData.routeFrom || '');
          const routeTo = cfg.rateLogicType === 'SLAB_DROPDOWN' ? 'Anywhere' : (formData.routeTo || 'Anywhere');
          const calculatedFreight = Number((rateVal * klVal).toFixed(2));

          const freightPayload = {
            ...formData,
            companyName: compName,
            company: compName,
            subCompanyName: subName,
            subCompany: subName,
            routeFrom,
            routeTo,
            rtkm: rtkmVal,
            capacityKL: klVal,
            kl: klVal,
            rate: rateVal,
            distanceSlab,
            formulaType,
            freightAmount: calculatedFreight
          };
          delete freightPayload.selectedRoId;
          delete freightPayload.roCode;
          delete freightPayload.roName;
          await freightService.updateRate(recordId, freightPayload);
        } else if (pageId === 'toll-master' || pageId === 'tt-loading-report') {
          const tollPayload = {
            ...formData,
            debitAmount: formData.debitAmount !== undefined && formData.debitAmount !== '' ? Number(formData.debitAmount) : (formData.amount !== undefined && formData.amount !== '' ? Number(formData.amount) : 0),
            description: formData.description || formData.plaza || '',
            dateTime: formData.dateTime || formData.date || '',
            ttNumber: formData.ttNumber || formData.tt || ''
          };
          delete tollPayload.tagId;
          await tollService.updateTransaction(recordId, tollPayload);
        } else if (pageId === 'salary-master') {
          const salaryPayload = buildSalaryMasterPayload();
          await dbHelper.update(colName, recordId, {
            ...editingRecord,
            ...salaryPayload,
            updatedAt: new Date().toISOString()
          });
        } else if (isUserPage) {
          await userService.updateUser(recordId, formData);
          if (effectiveUser && (recordId === effectiveUser.id || formData.userId === effectiveUser.userId)) {
            const refreshedUser = {
              ...effectiveUser,
              ...formData,
              permissions: userService.normalizeUserPermissions(formData.permissions, formData.role),
              isSuperAdmin: formData.role === 'Super Administrator'
            };
            localStorage.setItem('omlv_session_user', JSON.stringify(refreshedUser));
            if (onUserUpdated) onUserUpdated(refreshedUser);
          }
        } else {
          // Universal dynamic update for all other pages
          const extraBankFields = pageId === 'bank-master' ? {
            name: formData.bankName || formData.name || editingRecord.name,
            accountNo: formData.accountNumber || formData.accountNo || '',
            ifsc: formData.ifscCode || formData.ifsc || '',
            currentBalance: Number(formData.currentBalance !== undefined && formData.currentBalance !== '' ? formData.currentBalance : (formData.balance || 0)),
            balance: Number(formData.currentBalance !== undefined && formData.currentBalance !== '' ? formData.currentBalance : (formData.balance || 0))
          } : {};
          await dbHelper.update(colName, recordId, {
            ...editingRecord,
            ...formData,
            name: formData.bankName || formData.groupName || formData.name || formData.title || formData.ledgerName || formData.ttNo || editingRecord.name,
            ...extraBankFields,
            updatedAt: new Date().toISOString()
          });
        }

        activityLogService.logActivity({
          action: 'UPDATE',
          module: config.title,
          title: `Updated "${formData.name || formData.ttNumber || formData.roName || formData.code || 'Record'}"`,
          details: `Updated record in ${config.title}`
        });
        alert('Record updated successfully in database!');
      } else {
        // --- CREATE NEW RECORD ---
        if (pageId === 'company-master') {
          await companyService.createCompany(formData);
        } else if (pageId === 'plant-master') {
          await plantService.createPlant(formData);
        } else if (pageId === 'tt-master') {
          const payload = {
            ...formData,
            capacityKL: formData.capacityKL !== undefined && formData.capacityKL !== '' ? Number(formData.capacityKL) : 20,
            wheels: formData.wheels !== undefined && formData.wheels !== '' ? Number(formData.wheels) : null,
            mileage: formData.mileage !== undefined && formData.mileage !== '' ? Number(formData.mileage) : null
          };
          await ttService.createTT(payload);
        } else if (pageId === 'employee-master') {
          await employeeService.createEmployee(formData, photoFile);
        } else if (pageId === 'ro-master') {
          const payload = { ...formData };
          if (formData.depoId) {
            const depo = depos.find(d => d.id === formData.depoId || d.toDepo === formData.depoId);
            if (depo) payload.depoName = `${depo.fromDepo} → ${depo.toDepo}`;
            else payload.depoName = formData.depoId;
          }
          if (formData.plantId) {
            const plant = plants.find(p => p.id === formData.plantId);
            if (plant) payload.plantName = plant.plantCode ? `${plant.plantCode}${plant.location ? ' - ' + plant.location : ''}` : (plant.location || plant.plantName || '');
          }
          payload.rtkm = Number(formData.rtkm) || 0;
          await roService.createRO(payload);
        } else if (pageId === 'reliance-ro-master') {
          const payload = { ...formData };
          if (formData.depoId) {
            const depo = depos.find(d => d.id === formData.depoId || d.toDepo === formData.depoId);
            if (depo) payload.depoName = `${depo.fromDepo} → ${depo.toDepo}`;
            else if (!payload.depoName) payload.depoName = formData.depoId;
          }
          payload.rtkm = Number(formData.rtkm) || 0;
          await roService.createRelianceRO(payload);
        } else if (pageId === 'depo-master') {
          await depoService.createDepo(formData);
        } else if (pageId === 'reliance-freight-master') {
          const rateRows =
            Array.isArray(formData.capacityRates) && formData.capacityRates.length > 0
              ? formData.capacityRates
              : [{ capacityKL: Number(formData.capacity || formData.capacityKL || 20), rate: formData.rate }];
          for (const rowItem of rateRows) {
            const klVal = Number(rowItem.capacityKL || 20);
            const rVal = Number(rowItem.rate || 0);
            if (!rVal && rateRows.length > 1) continue;
            await freightService.createRelianceRate({
              ...formData,
              capacity: String(klVal),
              capacityKL: klVal,
              rate: rVal
            });
          }
        } else if (pageId === 'customer-master') {
          await customerService.createCustomer(formData);
        } else if (pageId === 'vendor-master') {
          const payload = {
            ...formData,
            vendorCategory: formData.vendorCategory || (selectedVendorType !== 'ALL' ? selectedVendorType : 'Maintenance Vendor')
          };
          await vendorService.createVendor(payload);
          alert(`Vendor created successfully! A corresponding Ledger record "${payload.name}" was automatically added to Ledger Master.`);
        } else if (pageId === 'freight-master') {
          const subName = formData.subCompanyName || formData.subCompany || '';
          const compName = formData.companyName || formData.company || '';
          const cfg = resolveSubCompanyRateConfig(compName, subName);
          const distanceSlab = formData.distanceSlab || (cfg.slabs?.[0]?.label) || 'FLAT';
          const matchedSlab = (cfg.slabs || []).find(sl => sl.label.toLowerCase() === String(distanceSlab).toLowerCase());
          const formulaType = matchedSlab?.formulaType || formData.formulaType || cfg.defaultFormulaType || 'RATE_X_KL_X_RTKM';
          const rtkmVal = 1;
          const routeFrom = cfg.rateLogicType === 'FROM_TO' && cfg.fixedFrom ? cfg.fixedFrom : (formData.routeFrom || '');
          const routeTo = cfg.rateLogicType === 'SLAB_DROPDOWN' ? 'Anywhere' : (formData.routeTo || 'Anywhere');

          const rateRows =
            Array.isArray(formData.capacityRates) && formData.capacityRates.length > 0
              ? formData.capacityRates
              : [{ capacityKL: formData.capacityKL || formData.kl || 20, rate: formData.rate }];

          for (let rIdx = 0; rIdx < rateRows.length; rIdx += 1) {
            const entry = rateRows[rIdx];
            const klVal = Number(entry.capacityKL || 20);
            const rateVal = Number(entry.rate);
            if (!Number.isFinite(rateVal) || rateVal <= 0) {
              throw new Error(`Valid Freight Rate is required for row #${rIdx + 1} (${klVal} KL)`);
            }
            const calculatedFreight = Number((rateVal * klVal).toFixed(2));
            const freightPayload = {
              ...formData,
              companyName: compName,
              company: compName,
              subCompanyName: subName,
              subCompany: subName,
              routeFrom,
              routeTo,
              rtkm: rtkmVal,
              capacityKL: klVal,
              kl: klVal,
              rate: rateVal,
              distanceSlab,
              formulaType,
              freightAmount: calculatedFreight
            };
            delete freightPayload.capacityRates;
            delete freightPayload.selectedRoId;
            delete freightPayload.roCode;
            delete freightPayload.roName;
            await freightService.createRate(freightPayload);
          }
        } else if (pageId === 'toll-master' || pageId === 'tt-loading-report') {
          const tollPayload = {
            ...formData,
            debitAmount: formData.debitAmount !== undefined && formData.debitAmount !== '' ? Number(formData.debitAmount) : (formData.amount !== undefined && formData.amount !== '' ? Number(formData.amount) : 0),
            description: formData.description || formData.plaza || '',
            dateTime: formData.dateTime || formData.date || '',
            ttNumber: formData.ttNumber || formData.tt || ''
          };
          delete tollPayload.tagId;
          await tollService.createTransaction(tollPayload);
        } else if (pageId === 'salary-master') {
          const randId = Math.floor(100 + Math.random() * 900);
          const generatedId = `SAL-${randId}`;
          const salaryPayload = buildSalaryMasterPayload();
          await dbHelper.create(colName, {
            id: generatedId,
            ruleCode: generatedId,
            ...salaryPayload,
            date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
            status: 'Active',
            isActive: true,
            createdAt: new Date().toISOString()
          }, generatedId);
        } else if (isUserPage) {
          await userService.createUser(formData);
        } else {
          // Universal dynamic creation into Firestore for all other pages!
          const docPrefix = pageId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
          const randId = Math.floor(100 + Math.random() * 900);
          const generatedId = `${docPrefix}-${randId}`;

          const newRecord = {
            id: generatedId,
            ...formData,
            name: formData.groupName || formData.name || formData.title || formData.ledgerName || formData.ttNo || `Entry ${randId}`,
            vehicles: formData.vehicles || formData.assignedVehicles || '0 TTs',
            date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
            status: formData.status || 'Active',
            isActive: true,
            createdAt: new Date().toISOString()
          };
          await dbHelper.create(colName, newRecord, generatedId);
        }

        activityLogService.logActivity({
          action: 'CREATE',
          module: config.title,
          title: `Created "${formData.name || formData.ttNumber || formData.roName || formData.code || 'Record'}"`,
          details: `Added new record in ${config.title}`
        });
        alert('Record saved successfully to database!');
      }

      handleCloseModal();
      await loadData();
      await loadDropdowns();
    } catch (err) {
      console.error('Operation failed:', err);
      alert(`Operation failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteSingleRecord = async (row) => {
    const colName = getCollectionNameForPage(pageId);

    if (pageId === 'company-master') {
      await companyService.deleteCompany(row.id, false);
    } else if (pageId === 'plant-master') {
      await plantService.deletePlant(row.id, true);
    } else if (pageId === 'tt-master') {
      await ttService.deleteTT(row.id, true);
    } else if (pageId === 'employee-master') {
      await employeeService.deleteEmployee(row.id, true);
    } else if (pageId === 'ro-master' || pageId === 'reliance-ro-master') {
      await roService.deleteRO(row.id, true);
    } else if (pageId === 'customer-master') {
      await customerService.deleteCustomer(row.id, true);
    } else if (pageId === 'vendor-master') {
      await vendorService.deleteVendor(row.id, true);
    } else if (pageId === 'freight-master') {
      await freightService.deleteRate(row.id, true);
    } else if (pageId === 'toll-master' || pageId === 'tt-loading-report') {
      await dbHelper.delete('tollTransactions', row.id, true);
    } else if (isUserPage) {
      if (row.id === 'usr_pupu' || row.id === 'usr_daily_maint') {
        throw new Error('Super Admin and Daily Maintenance Admin are fixed system accounts and cannot be deleted.');
      }
      await userService.deleteUser(row.id, false);
    } else {
      const docId = row.id || (row.id ? `doc_${String(row.id).replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}` : undefined);
      if (docId) {
        await dbHelper.delete(colName, docId, true);
      } else {
        const all = await dbHelper.list(colName, {}, false);
        const match = all.find(item => item.id === row.id || item.name === row.name);
        if (match && match.id) {
          await dbHelper.delete(colName, match.id, true);
        }
      }
    }
  };

  const handleDeactivate = async (row) => {
    if (!canDelete) {
      alert('Permission Denied: You do not have permission to delete / deactivate records on this page.');
      return;
    }
    if (!window.confirm(`Are you sure you want to deactivate / delete this record?`)) return;
    setIsLoading(true);
    try {
      await deleteSingleRecord(row);
      setSelectedRowIds(prev => prev.filter(id => id !== (row.id || row.code || row.sl || row.no)));
      activityLogService.logActivity({
        action: 'DELETE',
        module: config.title,
        title: `Deleted "${row.name || row.ttNumber || row.roName || row.code || 'Record'}"`,
        details: `Deleted record from ${config.title}`
      });
      await loadData();
      await loadDropdowns();
      alert('Record deleted / deactivated successfully!');
    } catch (err) {
      console.error('Delete failed:', err);
      alert(`Deactivation failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!canDelete) {
      alert('Permission Denied: You do not have permission to delete records on this page.');
      return;
    }
    if (selectedRowIds.length === 0) return;
    if (!window.confirm(`Are you sure you want to delete ${selectedRowIds.length} selected record(s)?`)) return;

    setIsLoading(true);
    let deletedCount = 0;
    const errors = [];
    try {
      const idSet = new Set(selectedRowIds);
      const targetRows = filteredData.filter((r, i) => {
        const rid = r?.id || r?.code || r?.sl || r?.no || `__idx_${i}`;
        return idSet.has(rid);
      });

      for (const row of targetRows) {
        try {
          await deleteSingleRecord(row);
          deletedCount++;
        } catch (err) {
          errors.push(`${row.name || row.ttNumber || row.code || row.id || 'Record'}: ${err.message}`);
        }
      }

      setSelectedRowIds([]);
      if (deletedCount > 0) {
        activityLogService.logActivity({
          action: 'BULK_DELETE',
          module: config.title,
          count: deletedCount,
          title: `Bulk Deleted ${deletedCount} record(s) in ${config.title}`,
          details: `${deletedCount} record(s) deleted via bulk selection`
        });
      }
      await loadData();
      await loadDropdowns();
      if (errors.length > 0) {
        alert(`Deleted ${deletedCount} record(s). ${errors.length} failed: ${errors[0]}`);
      } else {
        alert(`${deletedCount} selected record(s) deleted successfully!`);
      }
    } catch (err) {
      alert(`Bulk delete failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExcelImportConfirm = async (rows, fileName, selectedTTId, dateOptions = {}) => {
    if (!canCreate) {
      alert('Permission Denied: You do not have permission to import records on this page.');
      return;
    }
    let summary = { totalRows: rows.length, imported: 0, skipped: 0, duplicateRows: 0, errors: [] };

    try {
      if (pageId === 'ro-master') {
        summary = await roService.bulkImportROs(rows, fileName);
      } else if (pageId === 'reliance-ro-master') {
        summary = await roService.bulkImportRelianceROs(rows, fileName);
      } else if (pageId === 'plant-master') {
        summary = await plantService.bulkCreatePlants(rows);
      } else if (pageId === 'customer-master') {
        summary = await customerService.bulkImportCustomers(rows, fileName);
      } else if (pageId === 'employee-master') {
        summary = await employeeService.bulkCreateEmployees(rows, employeeTab);
      } else if (pageId === 'toll-master' || pageId === 'tt-loading-report') {
        const ttId = selectedTTId || (tts.length > 0 ? tts[0].id : 'default_tt');
        summary = await tollService.importTollExcel(ttId, rows, fileName, dateOptions);
      } else if (pageId === 'company-master') {
        const existing = await companyService.listCompanies(false);
        const existingNames = new Set(existing.map(c => (c.name || '').toLowerCase()));
        const existingCodes = new Set(existing.map(c => (c.code || '').toLowerCase()));

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const name = (r['Company Name'] || r['Company'] || r.name || r['Name'] || '').toString().trim();
          const code = (r['Company Code'] || r['Code'] || r.code || '').toString().trim().toUpperCase();
          const subCompanies = (r['Sub-Companies'] || r['Sub Companies'] || r['Sub-Company'] || r['Sub Company'] || r.subCompanies || '').toString().trim();
          const description = (r['Description'] || r['Operational Notes / State'] || r.description || '').toString().trim();

          if (!name) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: 'Missing Company Name' });
            continue;
          }

          if (existingNames.has(name.toLowerCase())) {
            summary.duplicateRows++;
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: `Duplicate Company Name "${name}" already exists` });
            continue;
          }

          if (code && existingCodes.has(code.toLowerCase())) {
            summary.duplicateRows++;
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: `Duplicate Company Code "${code}" already exists` });
            continue;
          }

          try {
            await companyService.createCompany({ name, code, subCompanies, description });
            existingNames.add(name.toLowerCase());
            if (code) existingCodes.add(code.toLowerCase());
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: err.message });
          }
        }
      } else if (pageId === 'depo-master') {
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const fromDepo = (r['From Depo'] || r['FROM DEPO'] || r.fromDepo || '').toString().trim();
          const toDepo = (r['To Depo'] || r['TO DEPO'] || r.toDepo || '').toString().trim();
          const rtkm = Number(r['RTKM (km)'] || r['RTKM'] || r['Distance (RTKM)'] || r.rtkm || 0);
          const company = (r['Company'] || r.company || 'RELIANCE').toString().trim();

          if (!fromDepo || !toDepo) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: 'Missing From Depo or To Depo' });
            continue;
          }
          try {
            await depoService.createDepo({ fromDepo, toDepo, rtkm: isNaN(rtkm) ? 0 : rtkm, company });
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: err.message });
          }
        }
      } else if (pageId === 'tt-master') {
        const existing = await ttService.listTTs({}, false);
        const existingNos = new Set(existing.map(t => (t.ttNumber || '').toUpperCase()));

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const ttNumber = (r['TT No'] || r['TT Number'] || r['Tanker No'] || r['Vehicle No'] || r.ttNumber || '').toString().trim();
          const capacityKL = Number(r['Capacity (KL)'] || r['Capacity'] || r.capacityKL || 20);
          const wheelsVal = r['No. of Wheels'] || r['No of Wheels'] || r['Wheels'] || r.wheels || r.noOfWheels;
          const wheels = wheelsVal !== undefined && wheelsVal !== null && wheelsVal !== '' && !isNaN(Number(String(wheelsVal).replace(/[^0-9]/g, ''))) ? Number(String(wheelsVal).replace(/[^0-9]/g, '')) : null;
          const mileageVal = r['Mileage (km/l)'] || r['Mileage'] || r['Milage'] || r.mileage;
          const mileage = mileageVal !== undefined && mileageVal !== null && mileageVal !== '' && !isNaN(Number(mileageVal)) ? Number(mileageVal) : null;
          const manufacturer = (r['Manufacture / Model'] || r['Manufacturer'] || r['Make'] || r.manufacturer || '').toString().trim();
          const engineNo = (r['Engine No'] || r['Engine'] || r.engineNo || '').toString().trim();
          const chassisNo = (r['Chassis No'] || r['Chassis'] || r.chassisNo || '').toString().trim();
          const compName = (r['Company'] || r['Company Name'] || r.companyName || dateOptions.defaultCompanyName || '').toString().trim();
          const rowCompCode = (r['Company Code'] || r['Code'] || r.companyCode || '').toString().trim().toUpperCase();
          const compCode = (rowCompCode || dateOptions.defaultCompanyCode || '').toString().trim().toUpperCase();
          const subCompanyName = (r['Sub Company'] || r['Sub-Company'] || r.subCompanyName || r.subCompany || dateOptions.defaultSubCompanyName || '').toString().trim();
          const driverName = (r['Driver Name'] || r['Driver'] || r.driverName || '').toString().trim();
          const managerName = (r['Manage by Manager'] || r['Manager'] || r['Manager Name'] || r.managerName || '').toString().trim();
          const status = (r['Status'] || r.status || 'Active').toString().trim();

          if (!ttNumber) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: 'Missing TT Number' });
            continue;
          }

          if (existingNos.has(ttNumber.toUpperCase())) {
            summary.duplicateRows++;
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: `TT Number "${ttNumber}" already exists` });
            continue;
          }

          if (rowCompCode && !companies.some(c => (c.code || '').toUpperCase() === rowCompCode)) {
            summary.skipped++;
            summary.errors.push({
              row: i + 2,
              error: `Company Code "${rowCompCode}" not found in Company Master`
            });
            continue;
          }

          const matchedComp = rowCompCode
            ? companies.find(c => (c.code || '').toUpperCase() === rowCompCode)
            : companies.find(c =>
                (compCode && (c.code || '').toUpperCase() === compCode) ||
                (compName && ((c.name || '').toLowerCase() === compName.toLowerCase() || (c.code || '').toLowerCase() === compName.toLowerCase()))
              );
          if (!matchedComp) {
            summary.skipped++;
            summary.errors.push({
              row: i + 2,
              error: `Company "${compName || compCode || '(blank)'}" not found in Company Master`
            });
            continue;
          }
          if (subCompanyName) {
            const compSubs = allSubCompanies.filter((s) => s.companyId === matchedComp.id);
            const matchedSub = compSubs.find(
              (s) => (s.name || '').toLowerCase() === subCompanyName.toLowerCase()
            );
            if (!matchedSub && compSubs.length > 0) {
              summary.skipped++;
              summary.errors.push({
                row: i + 2,
                error: `Sub-Company "${subCompanyName}" not found under ${matchedComp.name} in Company Master`
              });
              continue;
            }
          }
          const matchedDriver = driverName ? employees.find(e => (e.name || '').toLowerCase() === driverName.toLowerCase()) : null;
          const matchedManager = managerName ? employees.find(e => (e.name || '').toLowerCase() === managerName.toLowerCase()) : null;

          try {
            await ttService.createTT({
              ttNumber,
              capacityKL: isNaN(capacityKL) ? 20 : capacityKL,
              wheels,
              mileage,
              manufacturer,
              engineNo,
              chassisNo,
              companyId: matchedComp ? matchedComp.id : '',
              companyName: matchedComp ? matchedComp.name : compName,
              companyCode: matchedComp ? (matchedComp.code || compCode) : compCode,
              subCompanyName,
              driverId: matchedDriver ? matchedDriver.id : '',
              driverName,
              managerId: matchedManager ? matchedManager.id : '',
              managerName,
              status: String(status || '').trim() || 'Active'
            });
            existingNos.add(ttNumber.toUpperCase());
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: err.message });
          }
        }
      } else if (pageId === 'vendor-master') {
        const existing = await vendorService.listVendors({}, false);
        const existingNames = new Set(existing.map(v => (v.name || '').toLowerCase()));

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const vendorCode = (r['Vendor Code'] || r['Code'] || r.vendorCode || '').toString().trim();
          const name = (r['Vendor Name'] || r['Firm Name'] || r['Name'] || r.name || '').toString().trim();
          const rawCat = (r['Vendor Category'] || r['Category'] || r['Vendor Type'] || r['Type'] || r.vendorCategory || r.vendorType || selectedVendorType || 'General Vendor').toString().trim();
          const contactPerson = (r['Contact Person'] || r['Contact'] || r.contactPerson || '').toString().trim();
          const mobile = (r['Contact Number'] || r['Mobile'] || r['Phone'] || r.mobile || '').toString().trim();
          const address = (r['Address'] || r['Location'] || r.address || '').toString().trim();
          const openingBalance = Number(r['Opening Balance'] || r.openingBalance || 0);
          const paymentTerms = (r['Payment Terms'] || r.paymentTerms || '30 Days Credit').toString().trim();
          const pumpName = (r['Pump Name'] || r.pumpName || '').toString().trim();
          const pumpLocation = (r['Pump Location'] || r.pumpLocation || '').toString().trim();
          const dieselRate = r['Diesel Rate'] !== undefined && r['Diesel Rate'] !== '' ? Number(r['Diesel Rate']) : null;
          const gstn = (r['GSTN'] || r['GSTIN'] || r.gstn || '').toString().trim();
          const bankName = (r['Bank Name'] || r['Bank'] || r.bankName || '').toString().trim();
          const accountNumber = (r['Account Number'] || r['Account No'] || r['A/C No'] || r.accountNumber || '').toString().trim();
          const ifsc = (r['IFSC Code'] || r['IFSC'] || r.ifsc || '').toString().trim();
          const status = (r['Status'] || r.status || 'Active').toString().trim();

          if (!name) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: 'Missing Vendor Name' });
            continue;
          }

          if (existingNames.has(name.toLowerCase())) {
            summary.duplicateRows++;
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: `Duplicate Vendor Name "${name}" already exists` });
            continue;
          }

          try {
            await vendorService.createVendor({
              vendorCode,
              name,
              vendorCategory: rawCat,
              vendorType: rawCat,
              contactPerson,
              mobile,
              address,
              openingBalance: isNaN(openingBalance) ? 0 : openingBalance,
              paymentTerms,
              pumpName,
              pumpLocation,
              dieselRate: dieselRate && !isNaN(dieselRate) ? dieselRate : undefined,
              gstn,
              bankName,
              accountNumber,
              ifsc,
              status
            });
            existingNames.add(name.toLowerCase());
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: err.message });
          }
        }
      } else if (pageId === 'account-ledger') {
        const existing = await ledgerService.listLedgers();
        const existingNames = new Set(existing.map(l => (l.name || '').toLowerCase()));

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const name = (r['Ledger Name'] || r['Name'] || r.name || '').toString().trim();
          const nickname = (r['Nickname'] || r['Alias'] || r.nickname || '').toString().trim();
          const address = (r['Address'] || r.address || '').toString().trim();
          const mobile = (r['Mobile'] || r['Phone'] || r.mobile || '').toString().trim();
          const gstn = (r['GSTN'] || r['GSTIN'] || r.gstn || '').toString().trim();
          const bankName = (r['Bank Name'] || r['Bank'] || r.bankName || '').toString().trim();
          const accountNumber = (r['Account Number'] || r['Account No'] || r['A/C No'] || r.accountNumber || '').toString().trim();
          const ifsc = (r['IFSC Code'] || r['IFSC'] || r.ifsc || '').toString().trim();
          const group = (r['Account Group'] || r['Group'] || r.group || 'Sundry Creditors / Vendors').toString().trim();

          if (!name) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: 'Missing Ledger Name' });
            continue;
          }

          if (existingNames.has(name.toLowerCase())) {
            summary.duplicateRows++;
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: `Duplicate Ledger "${name}" already exists` });
            continue;
          }

          try {
            await ledgerService.createLedger({
              name,
              nickname: nickname || name,
              address,
              mobile,
              gstn,
              bankName,
              accountNumber,
              ifsc,
              group
            });
            existingNames.add(name.toLowerCase());
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, name, error: err.message });
          }
        }
      } else if (pageId === 'reliance-freight-master') {
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const company = (r['Company'] || r['Company Name'] || r.company || r.companyName || 'OMT').toString().trim();
          const subCompany = (r['Sub-Company'] || r['Sub Company'] || r.subCompany || r.subCompanyName || 'Reliance').toString().trim();
          const distanceSlab = (r['Distance Slab'] || r['Slab'] || r.distanceSlab || 'ABOVE 60KM').toString().trim().toUpperCase();
          const routeFrom = (r['Route From'] || r['From'] || r.routeFrom || '').toString().trim().toUpperCase();
          const routeTo = (r['Route To'] || r['To'] || r.routeTo || '').toString().trim().toUpperCase();
          const capacity = Number(r['Capacity (KL)'] || r['Capacity'] || r.capacityKL || r.capacity || 20);
          const rate = Number(r['Rate (₹)'] || r['Rate'] || r['Freight Rate'] || r.rate || 0);
          const formulaType = (r['Formula'] || r.formulaType || '').toString().trim();

          if (!routeFrom || !routeTo) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, name: `${routeFrom || '?'} → ${routeTo || '?'}`, error: 'Missing Route From or Route To' });
            continue;
          }

          try {
            await freightService.createRelianceRate({
              company,
              subCompany,
              distanceSlab,
              routeFrom,
              routeTo,
              capacity: isNaN(capacity) ? 20 : capacity,
              rate: isNaN(rate) ? 0 : rate,
              formulaType
            });
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, name: `${routeFrom} → ${routeTo}`, error: err.message });
          }
        }
      } else if (pageId === 'freight-master') {
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const companyName = (r['Company'] || r['Company Name'] || r.companyName || r['Customer'] || r['Customer Name'] || (pageId === 'reliance-freight-master' ? 'RELIANCE' : 'OMLV')).toString().trim();
          const subCompanyName = (r['Sub-Company'] || r['Sub Company'] || r['Sub-Company / Client'] || r.subCompanyName || r['To Station'] || r['Destination'] || '').toString().trim();
          const distanceSlab = (r['Distance Slab'] || r['Slab'] || r.distanceSlab || 'ABOVE 30KM').toString().trim();
          const capacityKL = Number(r['Capacity (KL)'] || r['Capacity'] || r.capacityKL || 20);
          const rate = Number(r['Freight Rate (₹/KL/KM)'] || r['Rate (₹)'] || r['Freight Rate'] || r['Rate'] || r['Rate per KL'] || r.rate || 0);
          const rtkm = Number(r['RTKM Distance'] || r['RTKM'] || r['Distance (KM)'] || r.rtkm || 100);

          if (!companyName || !subCompanyName) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: 'Missing Company or Sub-Company' });
            continue;
          }

          try {
            await freightService.createRate({
              companyName,
              subCompanyName,
              distanceSlab,
              capacityKL: isNaN(capacityKL) ? 20 : capacityKL,
              rate: isNaN(rate) ? 0 : rate,
              rtkm: isNaN(rtkm) ? 100 : rtkm
            });
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: err.message });
          }
        }
      } else {
        // Universal fallback for any other page/module (maps Excel headers to config.formFields when available)
        const colName = getCollectionNameForPage(pageId);
        const formFieldMap = (config.formFields || []).map(f => ({
          name: f.name,
          normLabel: (f.label || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
          normName: (f.name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
        }));

        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const cleanRow = {};
          Object.keys(r).forEach(k => {
            if (!k.startsWith('__EMPTY')) {
              const normKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
              const matchedField = formFieldMap.find(
                f => f.normName === normKey || (f.normLabel && (f.normLabel.includes(normKey) || normKey.includes(f.normLabel)))
              );
              if (matchedField) {
                cleanRow[matchedField.name] = r[k];
              }
              cleanRow[k] = r[k];
            }
          });

          if (Object.keys(cleanRow).length === 0) {
            summary.skipped++;
            continue;
          }

          cleanRow.isActive = true;
          cleanRow.createdAt = new Date().toISOString();
          cleanRow.importedFrom = fileName || 'excel_import';

          try {
            await dbHelper.create(colName, cleanRow);
            summary.imported++;
          } catch (err) {
            summary.skipped++;
            summary.errors.push({ row: i + 2, error: err.message });
          }
        }
      }
    } finally {
      if (summary?.imported > 0) {
        activityLogService.logActivity({
          action: 'BULK_IMPORT',
          module: config.title,
          count: summary.imported,
          title: `Bulk Imported ${summary.imported} record(s) in ${config.title}`,
          details: `File: ${fileName || 'Excel Sheet'} (${summary.skipped || 0} skipped)`
        });
      }
      // Automatically refresh active page table & dropdown cross-references so imported records appear immediately
      await loadData();
      await loadDropdowns();
    }

    return summary;
  };

  const supportsExcelImport = !config.isDashboard;

  // Compute sub-companies for active company in Fleet Allocation panel
  const selectedAllocComp = companies.find(c => c.id === allocCompanyId);
  let allocSubCompanies = allSubCompanies.filter(s =>
    s.companyId === allocCompanyId ||
    (selectedAllocComp && (s.companyName === selectedAllocComp.name || s.companyId === selectedAllocComp.code))
  );

  if (allocSubCompanies.length === 0 && selectedAllocComp) {
    const rawSubs = Array.isArray(selectedAllocComp.subCompanies)
      ? selectedAllocComp.subCompanies
      : (typeof selectedAllocComp.subCompanies === 'string'
        ? selectedAllocComp.subCompanies.split(',').map(s => s.trim())
        : ['Pradeep', 'HCCL', 'Manyebari']);
    allocSubCompanies = rawSubs.filter(Boolean).map(subName => ({
      id: subName,
      name: subName,
      companyId: selectedAllocComp.id
    }));
  }

  // Dedicated Mobile Card View (Android Native App Experience)
  const renderMobileRecordCard = (row, idx) => {
    let title = row.ttNumber || row.ttNo || row.code || row.name || row.title || row.billNo || row.id || `Record #${idx + 1}`;
    let subtitle = row.subCompanyName || row.companyName || row.company || row.location || row.category || '';
    let status = row.status || (row.isActive !== false ? 'Active' : 'Inactive');

    const metrics = [];
    if (pageId === 'tt-master') {
      metrics.push({ label: 'Capacity', value: `${row.capacityKL || row.capacity || 20} KL` });
      metrics.push({ label: 'Wheels', value: row.wheels ? `${row.wheels} Wheels` : (row.noOfWheels ? `${row.noOfWheels} Wheels` : '-') });
      metrics.push({ label: 'Driver', value: row.driverName || row.driver || '-' });
      metrics.push({ label: 'Mileage', value: row.mileage ? `${row.mileage} km/l` : '-' });
    } else if (pageId === 'ro-master') {
      metrics.push({ label: 'RTKM', value: row.rtkm ? `${row.rtkm} km` : '-' });
      metrics.push({ label: 'Plant', value: row.plantName || '-' });
      metrics.push({ label: 'Mobile', value: row.mobile || '-' });
      metrics.push({ label: 'Location', value: row.address || '-' });
    } else if (pageId === 'reliance-ro-master') {
      title = row.roName || title;
      metrics.push({ label: 'Depo', value: row.depoName || '-' });
      metrics.push({ label: 'Location', value: row.address || row.location || '-' });
      metrics.push({ label: 'RTKM', value: row.rtkm ? `${row.rtkm} km` : '-' });
    } else if (pageId === 'employee-master') {
      metrics.push({ label: 'Designation', value: row.designation || 'Staff' });
      metrics.push({ label: 'Mobile', value: row.mobile || '-' });
      metrics.push({ label: 'Salary', value: row.salary ? `₹ ${row.salary}` : '-' });
      metrics.push({ label: 'Company', value: row.companyName || '-' });
    } else if (pageId === 'customer-master') {
      metrics.push({ label: 'Code', value: row.code || '-' });
      metrics.push({ label: 'GST', value: row.gstin || '-' });
      metrics.push({ label: 'State', value: row.state || '-' });
      metrics.push({ label: 'Terms', value: row.paymentTerms || '-' });
    } else if (pageId === 'vendor-master') {
      metrics.push({ label: 'Category', value: row.category || 'Vendor' });
      metrics.push({ label: 'Mobile', value: row.mobile || '-' });
      metrics.push({ label: 'Credit', value: row.creditLimit ? `₹ ${row.creditLimit}` : '-' });
      metrics.push({ label: 'GST', value: row.gstin || '-' });
    } else if (pageId === 'company-master') {
      const subs = allSubCompanies.filter(s => s.companyId === row.id).map(s => s.name);
      metrics.push({ label: 'Code', value: row.code || '-' });
      metrics.push({ label: 'Sub-Companies', value: subs.length > 0 ? subs.join(', ') : (row.subCompanies || '-') });
    } else if (pageId === 'plant-master') {
      metrics.push({ label: 'Plant Code', value: row.plantCode || '-' });
      metrics.push({ label: 'Location', value: row.location || '-' });
      metrics.push({ label: 'Company', value: row.companyName || 'OMLV' });
    } else if (pageId === 'toll-master') {
      metrics.push({ label: 'TT No', value: row.ttNumber || row.ttNo || '-' });
      metrics.push({ label: 'Date', value: row.dateTime || row.date || '-' });
      metrics.push({ label: 'Debit', value: `₹ ${row.debitAmt || row.amount || 0}` });
      metrics.push({ label: 'Balance', value: row.balance ? `₹ ${row.balance}` : '-' });
    } else {
      const keys = Object.keys(row).filter(k => !['id', 'createdAt', 'updatedAt', 'status', 'isActive', 'name', 'title'].includes(k)).slice(0, 4);
      keys.forEach(k => {
        metrics.push({ label: k.replace(/([A-Z])/g, ' $1').toUpperCase(), value: String(row[k] || '-') });
      });
    }

    return (
      <div key={row.id || idx} className={styles.mobileCard}>
        <div className={styles.mobileCardHeader}>
          <div className={styles.mobileCardTitleGroup}>
            <div className={styles.mobileCardPrimaryId}>{title}</div>
            {subtitle && <div className={styles.mobileCardSubText}>{subtitle}</div>}
          </div>
          <span className={`${styles.statusBadge} ${status === 'Active' ? styles.badgeActive : status === 'Sold' ? styles.badgeWarning : styles.badgeDanger}`}>
            {status}
          </span>
        </div>

        {metrics.length > 0 && (
          <div className={styles.mobileCardGrid}>
            {metrics.map((m, mIdx) => (
              <div key={mIdx} className={styles.mobileMetricItem}>
                <span className={styles.mobileMetricLabel}>{m.label}</span>
                <span className={styles.mobileMetricValue} title={m.value}>{m.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className={styles.mobileCardActions}>
          {pageId === 'tt-master' && (
            <button
              type="button"
              className={styles.mobileActionBtn}
              onClick={() => setSelectedTTForAction(row)}
            >
              <Truck size={12} />
              <span>Lifecycle</span>
            </button>
          )}
          {canUpdate && (
            <button
              type="button"
              className={`${styles.mobileActionBtn} ${styles.mobileActionBtnPrimary}`}
              onClick={() => handleOpenEdit(row)}
            >
              <Edit2 size={12} />
              <span>Edit</span>
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className={`${styles.mobileActionBtn} ${styles.mobileActionBtnDanger}`}
              onClick={() => handleDeactivate(row)}
            >
              <Trash2 size={12} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  // Helper to render row actions with granular update/delete permission enforcement + Universal Eye View Details
  const renderRowActions = (row, editTitle = 'Edit', deleteTitle = 'Deactivate', extraButtons = null) => (
    <div className={styles.rowActions}>
      <button
        type="button"
        className={styles.actionIconBtn}
        onClick={() => setViewingRecord(row)}
        title="View All Details"
        style={{ color: 'var(--primary)', borderColor: 'var(--primary-border)', background: 'var(--primary-light)' }}
      >
        <Eye size={15} />
      </button>
      {canUpdate && (
        <button type="button" className={styles.actionIconBtn} onClick={() => handleOpenEdit(row)} title={editTitle}>
          <Edit2 size={15} />
        </button>
      )}
      {extraButtons}
      {canDelete && (
        <button
          type="button"
          className={`${styles.actionIconBtn} ${styles.actionIconBtnDanger}`}
          onClick={() => handleDeactivate(row)}
          title={deleteTitle}
        >
          <Trash2 size={15} />
        </button>
      )}
    </div>
  );

  if (!canRead) {
    return (
      <div className={styles.pageContainer}>
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: 'var(--bg-surface, #ffffff)',
          borderRadius: 'var(--radius-lg, 12px)',
          border: '1px solid var(--border-color, #e2e8f0)',
          maxWidth: '520px',
          margin: '50px auto',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'var(--warning-light, #fef3c7)',
            color: 'var(--warning, #d97706)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px'
          }}>
            <ShieldAlert size={32} />
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px', color: 'var(--text-primary)' }}>
            Access Restricted
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginBottom: '16px', lineHeight: 1.5 }}>
            Your account does not have <strong>View / Read</strong> permission for <strong>{config.title || pageId}</strong>.
          </p>
        </div>
      </div>
    );
  }

  // --- FREIGHT MASTER VIEW RENDERERS ---
  const renderFreightMonthlySheetView = () => {
    const filteredRows = monthlyFreightRows.filter(r => {
      if (freightEntityFilter === 'OMLV') return (r.engagedIn || '').toUpperCase().includes('OMLV');
      if (freightEntityFilter === 'OMT') return (r.engagedIn || '').toUpperCase().includes('OMT');
      return true;
    });

    let sumTrips = 0, sumRTKM = 0, sumFreight = 0, sumShortage = 0, sumHSD = 0;
    let sumCashAdv = 0, sumFooding = 0, sumTripExp = 0, sumSalary = 0, sumCredit = 0, sumProfit = 0;

    filteredRows.forEach(r => {
      sumTrips += Number(r.noOfTrips) || 0;
      sumRTKM += Number(r.rtkm) || 0;
      sumFreight += Number(r.freight) || 0;
      sumShortage += Number(r.shortage) || 0;
      sumHSD += Number(r.hsd) || 0;
      sumCashAdv += Number(r.cashAdvance) || 0;
      sumFooding += Number(r.fooding) || 0;
      sumTripExp += Number(r.tripExp) || 0;
      sumSalary += Number(r.driverSalary) || 0;
      sumCredit += Number(r.credit) || 0;
      sumProfit += Number(r.profit) || 0;
    });

    const overallHsdRatio = sumFreight > 0 ? ((sumHSD / sumFreight) * 100).toFixed(2) : '0.00';

    return (
      <div className={styles.tableCard} style={{ overflow: 'visible', padding: '16px' }}>
        {/* Top Controls Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-secondary)' }}>OPERATING DIVISION:</span>
            {[
              { id: 'ALL', label: `All Fleet (${monthlyFreightRows.length} TTs)`, color: '#2563eb' },
              ...companies.map((c, idx) => {
                const palette = ['#059669', '#d97706', '#ec4899', '#06b6d4', '#7c3aed'];
                const key = (c.code || c.name || '').toUpperCase();
                const cnt = monthlyFreightRows.filter(r => (r.engagedIn || '').toUpperCase().includes(key)).length;
                return { id: key, label: `${c.name || c.code} (${cnt} TTs)`, color: palette[idx % palette.length] };
              })
            ].map(ent => (
              <button
                key={ent.id}
                type="button"
                onClick={() => setFreightEntityFilter(ent.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  border: freightEntityFilter === ent.id ? `1.5px solid ${ent.color}` : '1px solid var(--border-color)',
                  background: freightEntityFilter === ent.id ? ent.color : 'var(--bg-app)',
                  color: freightEntityFilter === ent.id ? '#ffffff' : 'var(--text-primary)',
                  transition: 'all 0.15s'
                }}
              >
                {ent.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleOpenCreateSheetRow}
              className={styles.btnPrimary}
              style={{ padding: '6px 14px', fontSize: '12px' }}
            >
              <Plus size={14} />
              <span>Add Vehicle Record</span>
            </button>
            <button
              type="button"
              onClick={() => freightService.exportMonthlyFreightSheetExcel(filteredRows)}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '12px',
                background: '#047857',
                color: '#ffffff',
                border: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer'
              }}
              title="Download genuine Excel sheet formatted with Income & Expenditure groups matching Image 1"
            >
              <FileSpreadsheet size={14} />
              <span>Export to Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Mobile View Cards */}
        <div className={`${styles.mobileCardsContainer} ${mobileViewMode === 'table' ? styles.hideOnMobile : ''}`}>
          {filteredRows.map((r, i) => (
            <div key={r.id || i} className={styles.mobileCard}>
              <div className={styles.mobileCardHeader}>
                <div>
                  <span style={{ fontSize: '10px', color: '#64748b', fontWeight: '700' }}>#{r.slNo || i + 1}</span>
                  <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)' }}>{r.ttNo}</div>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{r.engagedIn} • {r.kl || 20} KL</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Net Profit</span>
                  <div style={{ fontSize: '15px', fontWeight: '900', color: Number(r.profit || 0) >= 0 ? '#15803d' : '#dc2626' }}>
                    ₹ {Number(r.profit || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', margin: '10px 0', fontSize: '12px' }}>
                <div><span style={{ color: '#64748b' }}>Trips:</span> <strong>{r.noOfTrips}</strong> ({r.rtkm} km)</div>
                <div><span style={{ color: '#64748b' }}>Freight:</span> <strong style={{ color: '#047857' }}>₹ {Number(r.freight || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style={{ color: '#64748b' }}>HSD Diesel:</span> <strong style={{ color: '#b91c1c' }}>₹ {Number(r.hsd || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style={{ color: '#64748b' }}>Shortage:</span> <strong>₹ {Number(r.shortage || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style={{ color: '#64748b' }}>Driver Salary:</span> <strong style={{ color: '#2563eb' }}>₹ {Number(r.driverSalary || 0).toLocaleString('en-IN')}</strong></div>
                <div><span style={{ color: '#64748b' }}>Credit Bal:</span> <strong style={{ color: '#d97706' }}>₹ {Number(r.credit || 0).toLocaleString('en-IN')}</strong></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                <select
                  value={r.remunerationMode || '10_PERCENT_FREIGHT'}
                  onChange={(e) => handleSwitchTTMode(r, e.target.value)}
                  style={{ fontSize: '11px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                >
                  <option value="10_PERCENT_FREIGHT">10% Freight</option>
                  <option value="TRIP_WISE">Trip-Wise</option>
                  <option value="TRIP_PLUS_FIXED">Trip+Fixed</option>
                  <option value="CUSTOM">Custom</option>
                </select>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" onClick={() => handleOpenEditSheetRow(r)} className={styles.btnSecondary} style={{ padding: '4px 8px', fontSize: '11px' }}>
                    <Edit2 size={12} /> Edit
                  </button>
                  <button type="button" onClick={() => handleDeleteSheetRow(r)} className={styles.btnSecondary} style={{ padding: '4px 8px', fontSize: '11px', color: '#dc2626' }}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className={mobileViewMode === 'cards' ? styles.hideOnMobile : ''} style={{ overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left', minWidth: '1250px' }}>
            <thead>
              {/* Grouped Header Row 1 */}
              <tr style={{ borderBottom: '1px solid #cbd5e1' }}>
                <th rowSpan={2} style={{ background: '#f1f5f9', color: '#1e293b', fontWeight: '800', textAlign: 'center', padding: '8px 10px', width: '50px', borderRight: '1px solid #cbd5e1' }}>
                  SL NO
                </th>
                <th colSpan={6} style={{ background: '#fef3c7', color: '#92400e', fontWeight: '800', textAlign: 'center', padding: '8px 12px', fontSize: '13px', letterSpacing: '1px', borderRight: '2px solid #b45309' }}>
                  INCOME
                </th>
                <th colSpan={9} style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: '800', textAlign: 'center', padding: '8px 12px', fontSize: '13px', letterSpacing: '1px', borderRight: '1px solid #cbd5e1' }}>
                  EXPENDITURE
                </th>
                <th rowSpan={2} style={{ background: '#f1f5f9', color: '#1e293b', fontWeight: '800', textAlign: 'center', padding: '8px 10px', width: '70px' }}>
                  ACTIONS
                </th>
              </tr>
              {/* Grouped Header Row 2 */}
              <tr style={{ background: '#f8fafc', color: '#475569', fontWeight: '700', borderBottom: '2px solid #94a3b8' }}>
                {/* INCOME columns */}
                <th style={{ padding: '8px 10px', borderRight: '1px solid #e2e8f0' }}>TT NO</th>
                <th style={{ padding: '8px 10px', borderRight: '1px solid #e2e8f0' }}>ENGAGED IN</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>NO OF TRIP</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>RTKM</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', color: '#047857' }}>FREIGHT (₹)</th>
                <th style={{ padding: '8px 10px', textAlign: 'center', background: '#fef9c3', borderRight: '2px solid #b45309' }}>KL</th>
                {/* EXPENDITURE columns */}
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>SHORTAGE (₹)</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', color: '#b91c1c' }}>HSD (₹)</th>
                <th style={{ padding: '8px 10px', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>HSD RATIO</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>CASH ADV</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>FOODING</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>TRIP EXP</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', color: '#2563eb' }}>DRIVER SALARY</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', color: '#d97706' }}>CREDIT (₹)</th>
                <th style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #cbd5e1', color: '#15803d', fontWeight: '800' }}>PROFIT (₹)</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, idx) => {
                const isYellowHighlight = ['OD05T1477', 'OD05L5677', 'OD05AM6577', 'OD05BK4077', 'OD05BK3477'].includes(row.ttNo);
                const hsdRatioNum = Number(row.hsdRatio) || 0;

                return (
                  <tr
                    key={row.id || idx}
                    style={{
                      borderBottom: '1px solid #e2e8f0',
                      background: idx % 2 === 0 ? '#ffffff' : '#fcfcfd'
                    }}
                  >
                    <td style={{ textAlign: 'center', fontWeight: '700', padding: '8px 10px', borderRight: '1px solid #e2e8f0' }}>
                      {row.slNo || idx + 1}
                    </td>
                    <td style={{
                      padding: '8px 10px',
                      fontWeight: '800',
                      background: isYellowHighlight ? '#fef08a' : 'inherit',
                      color: isYellowHighlight ? '#713f12' : 'inherit',
                      borderRight: '1px solid #e2e8f0'
                    }}>
                      {row.ttNo}
                    </td>
                    <td style={{ padding: '8px 10px', fontWeight: '600', color: 'var(--text-secondary)', borderRight: '1px solid #e2e8f0' }}>
                      {row.engagedIn || 'OMLV'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '700', borderRight: '1px solid #e2e8f0' }}>
                      {row.noOfTrips}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>
                      {Number(row.rtkm || 0).toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '800', color: '#047857', borderRight: '1px solid #e2e8f0' }}>
                      ₹ {Number(row.freight || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '800', background: '#fef9c3', borderRight: '2px solid #b45309' }}>
                      {row.kl || '-'}
                    </td>
                    {/* Expenditures */}
                    <td style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0', color: Number(row.shortage || 0) > 0 ? '#dc2626' : '#64748b' }}>
                      {Number(row.shortage || 0) > 0 ? `₹ ${Number(row.shortage).toLocaleString('en-IN')}` : '0'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '700', color: '#b91c1c', borderRight: '1px solid #e2e8f0' }}>
                      ₹ {Number(row.hsd || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                      <span style={{
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '700',
                        background: hsdRatioNum > 50 ? '#fee2e2' : hsdRatioNum > 35 ? '#fef3c7' : '#dcfce7',
                        color: hsdRatioNum > 50 ? '#991b1b' : hsdRatioNum > 35 ? '#92400e' : '#166534'
                      }}>
                        {hsdRatioNum.toFixed(2)}%
                      </span>
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>
                      {Number(row.cashAdvance || 0) > 0 ? `₹ ${Number(row.cashAdvance).toLocaleString('en-IN')}` : '0'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>
                      {Number(row.fooding || 0) > 0 ? `₹ ${Number(row.fooding).toLocaleString('en-IN')}` : '0'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>
                      {Number(row.tripExp || 0) > 0 ? `₹ ${Number(row.tripExp).toLocaleString('en-IN')}` : '0'}
                    </td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', borderRight: '1px solid #e2e8f0' }}>
                      <div style={{ fontWeight: '800', color: '#2563eb' }}>
                        ₹ {Number(row.driverSalary || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <select
                        value={row.remunerationMode || '10_PERCENT_FREIGHT'}
                        onChange={(e) => handleSwitchTTMode(row, e.target.value)}
                        title="Switch driver remuneration calculation mode for this vehicle"
                        style={{
                          marginTop: '2px',
                          fontSize: '10px',
                          padding: '1px 4px',
                          borderRadius: '4px',
                          border: '1px solid #94a3b8',
                          background: '#f8fafc',
                          color: '#334155',
                          cursor: 'pointer'
                        }}
                      >
                        <option value="10_PERCENT_FREIGHT">10% Freight</option>
                        <option value="TRIP_WISE">Trip-Wise</option>
                        <option value="TRIP_PLUS_FIXED">Trip+Fixed</option>
                        <option value="CUSTOM">Custom</option>
                      </select>
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '600', color: '#d97706', borderRight: '1px solid #e2e8f0' }}>
                      {Number(row.credit || 0) > 0 ? `₹ ${Number(row.credit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '0'}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '800', color: Number(row.profit || 0) >= 0 ? '#15803d' : '#dc2626', borderRight: '1px solid #cbd5e1' }}>
                      ₹ {Number(row.profit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ textAlign: 'center', padding: '6px' }}>
                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditSheetRow(row)}
                          title="Edit vehicle data"
                          style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '4px', borderRadius: '4px', cursor: 'pointer' }}
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSheetRow(row)}
                          title="Delete row"
                          style={{ border: 'none', background: '#fee2e2', color: '#dc2626', padding: '4px', borderRadius: '4px', cursor: 'pointer' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {/* Summary Totals Row */}
            <tfoot>
              <tr style={{ background: '#f1f5f9', fontWeight: '800', borderTop: '2px solid #64748b', borderBottom: '2px solid #64748b' }}>
                <td colSpan={2} style={{ padding: '10px', textAlign: 'center', color: '#1e293b' }}>
                  TOTAL FLEET ({filteredRows.length} TTs)
                </td>
                <td></td>
                <td style={{ padding: '10px', textAlign: 'right' }}>{sumTrips}</td>
                <td style={{ padding: '10px', textAlign: 'right' }}>{sumRTKM.toLocaleString('en-IN')}</td>
                <td style={{ padding: '10px', textAlign: 'right', color: '#047857' }}>
                  ₹ {sumFreight.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td></td>
                <td style={{ padding: '10px', textAlign: 'right', color: '#dc2626' }}>
                  ₹ {sumShortage.toLocaleString('en-IN')}
                </td>
                <td style={{ padding: '10px', textAlign: 'right', color: '#b91c1c' }}>
                  ₹ {sumHSD.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ padding: '2px 6px', background: '#e2e8f0', borderRadius: '4px' }}>
                    {overallHsdRatio}%
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'right' }}>₹ {sumCashAdv.toLocaleString('en-IN')}</td>
                <td style={{ padding: '10px', textAlign: 'right' }}>₹ {sumFooding.toLocaleString('en-IN')}</td>
                <td style={{ padding: '10px', textAlign: 'right' }}>₹ {sumTripExp.toLocaleString('en-IN')}</td>
                <td style={{ padding: '10px', textAlign: 'right', color: '#2563eb' }}>
                  ₹ {sumSalary.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td style={{ padding: '10px', textAlign: 'right', color: '#d97706' }}>
                  ₹ {sumCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                <td style={{ padding: '10px', textAlign: 'right', color: '#15803d', fontSize: '13px' }}>
                  ₹ {sumProfit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Big Emerald Green Profit Summary Banner matching Image 1 */}
        <div style={{
          marginTop: '16px',
          padding: '16px 24px',
          borderRadius: '12px',
          background: '#dcfce7',
          border: '2px solid #86efac',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 4px 14px rgba(22,163,74,0.15)',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: '800', color: '#166534', textTransform: 'uppercase', letterSpacing: '1px' }}>
              FLEET GRAND OPERATING PROFIT
            </span>
            <div style={{ fontSize: '28px', fontWeight: '900', color: '#14532d', marginTop: '2px' }}>
              ₹ {monthlyFreightRows.reduce((s, r) => s + (Number(r.profit) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ borderLeft: '2px solid #86efac', paddingLeft: '14px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#15803d' }}>Filter View Profit</div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#166534' }}>
                ₹ {sumProfit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ borderLeft: '2px solid #86efac', paddingLeft: '14px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#15803d' }}>Gross Invoiced Freight</div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#166534' }}>
                ₹ {sumFreight.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ borderLeft: '2px solid #86efac', paddingLeft: '14px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#15803d' }}>Total HSD Diesel</div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#166534' }}>
                ₹ {sumHSD.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ borderLeft: '2px solid #86efac', paddingLeft: '14px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#15803d' }}>Driver Remuneration</div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#166534' }}>
                ₹ {sumSalary.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderFreightDriverRulesView = () => {
    const totalSimKm = fiveTripsSimulation.reduce((acc, t) => acc + (Number(t.km) || 0), 0);
    const mode1Salary = (Number(simFreightAmount) * (Number(simPercent) / 100));

    const mode2Breakdown = fiveTripsSimulation.map((t, i) => {
      const km = Number(t.km) || 0;
      let payout = 0;
      let slabLabel = '';
      if (km <= 100) {
        payout = 500;
        slabLabel = 'Short haul (≤ 100 km): Flat ₹500';
      } else if (km <= 250) {
        payout = 800;
        slabLabel = 'Medium haul (101-250 km): Flat ₹800';
      } else if (km <= 500) {
        payout = 1400;
        slabLabel = 'Long haul (251-500 km): Flat ₹1,400';
      } else {
        payout = Math.round(km * 3.5);
        slabLabel = `Extended haul (> 500 km @ ₹3.50/km): ₹${payout}`;
      }
      return { ...t, index: i + 1, payout, slabLabel };
    });
    const mode2VariedTotal = mode2Breakdown.reduce((acc, t) => acc + t.payout, 0);
    const mode2FlatTotal = fiveTripsSimulation.length * simFlatTripRate;

    const mode3TripComponent = fiveTripsSimulation.length * simTripIncentive;
    const mode3Total = simFixedBase + mode3TripComponent;
    const mode4Total = Number(simCustomAmount) || 0;

    return (
      <div className={styles.tableCard} style={{ padding: '20px' }}>
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '4px' }}>
            Driver Remuneration Architecture: 4 Operational Modes
          </h3>
        </div>

        {/* 4 Mode Architectural Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '24px' }}>
          {/* Mode 1 */}
          <div style={{ border: '2px solid #10b981', borderRadius: '10px', padding: '16px', background: 'rgba(16,185,129,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: '800', color: '#059669', textTransform: 'uppercase' }}>Mode 01</span>
              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', background: '#d1fae5', color: '#065f46' }}>
                11/13 Fleet TTs
              </span>
            </div>
            <h4 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '6px' }}>
              10% of Freight Received
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: '1.4' }}>
              Driver salary is computed strictly as 10% of gross invoiced freight revenue generated by the TT.
            </p>
            <div style={{ padding: '8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '11px' }}>
              <strong>Formula:</strong> <code>Freight × 10%</code>
              <div style={{ color: '#059669', fontWeight: '700', marginTop: '4px' }}>
                e.g. ₹ 7,08,806.07 ➔ ₹ 70,880.61
              </div>
            </div>
          </div>

          {/* Mode 2 */}
          <div style={{ border: '2px solid #2563eb', borderRadius: '10px', padding: '16px', background: 'rgba(37,99,235,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: '800', color: '#1d4ed8', textTransform: 'uppercase' }}>Mode 02</span>
              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', background: '#dbeafe', color: '#1e40af' }}>
                Row 3 Spec
              </span>
            </div>
            <h4 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '6px' }}>
              Trip-Wise (Flat or Distance Slabs)
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: '1.4' }}>
              Per-trip payout. Either flat (e.g. 14 trips × ₹1,000 = ₹14,000 for OD05L5677) or tiered distance slabs for varied kilometers.
            </p>
            <div style={{ padding: '8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '11px' }}>
              <strong>Formula:</strong> <code>Trips × Rate / Slabs</code>
              <div style={{ color: '#2563eb', fontWeight: '700', marginTop: '4px' }}>
                Slabs: ≤100km (₹500), 101-250km (₹800), Above 500km (₹3.5/km)
              </div>
            </div>
          </div>

          {/* Mode 3 */}
          <div style={{ border: '2px solid #8b5cf6', borderRadius: '10px', padding: '16px', background: 'rgba(139,92,246,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: '800', color: '#6d28d9', textTransform: 'uppercase' }}>Mode 03</span>
              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', background: '#ede9fe', color: '#5b21b6' }}>
                Hybrid Base
              </span>
            </div>
            <h4 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '6px' }}>
              Trip + Fixed Retainer
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: '1.4' }}>
              Guaranteed monthly retainer base + per-trip incentive to ensure driver income security plus turnaround bonus.
            </p>
            <div style={{ padding: '8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '11px' }}>
              <strong>Formula:</strong> <code>Base + (Trips × ₹600)</code>
              <div style={{ color: '#6d28d9', fontWeight: '700', marginTop: '4px' }}>
                e.g. ₹ 8,000 + (10 trips × ₹600) = ₹ 14,000
              </div>
            </div>
          </div>

          {/* Mode 4 */}
          <div style={{ border: '2px solid #f59e0b', borderRadius: '10px', padding: '16px', background: 'rgba(245,158,11,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: '800', color: '#b45309', textTransform: 'uppercase' }}>Mode 04</span>
              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', background: '#fef3c7', color: '#92400e' }}>
                Admin Set
              </span>
            </div>
            <h4 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '6px' }}>
              Custom Admin Discretionary
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: '1.4' }}>
              Management directly inputs custom monthly salary, specialized overtime rates, fooding allowances, or difficult terrain stipend.
            </p>
            <div style={{ padding: '8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '11px' }}>
              <strong>Formula:</strong> <code>Admin Stipulated Amount</code>
              <div style={{ color: '#b45309', fontWeight: '700', marginTop: '4px' }}>
                Direct manual override per TT/Driver
              </div>
            </div>
          </div>
        </div>

        {/* LIVE SIMULATOR: 5 TRIPS OF DIFFERENT KILOMETER */}
        <div style={{ border: '2px solid #cbd5e1', borderRadius: '12px', padding: '18px', background: '#f8fafc' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h4 style={{ fontSize: '16px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calculator size={18} color="#2563eb" />
                <span>Interactive Simulator: 5 Trips of Varied Kilometers</span>
              </h4>
            </div>
            <div style={{ background: '#e0f2fe', padding: '6px 14px', borderRadius: '8px', border: '1px solid #bae6fd' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#0369a1' }}>Total RTKM: </span>
              <strong style={{ fontSize: '14px', color: '#0c4a6e' }}>{totalSimKm.toLocaleString('en-IN')} KM</strong>
            </div>
          </div>

          {/* 5 Trips Input Table */}
          <div style={{ overflowX: 'auto', marginBottom: '16px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#334155', fontWeight: '700' }}>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Trip #</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Route Description</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center', width: '150px' }}>Distance (RTKM)</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Distance Slab Classification</th>
                  <th style={{ padding: '8px 12px', textAlign: 'right' }}>Calculated Slab Remuneration (₹)</th>
                </tr>
              </thead>
              <tbody>
                {mode2Breakdown.map(t => (
                  <tr key={t.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '8px 12px', fontWeight: '700', color: '#2563eb' }}>Trip 0{t.id}</td>
                    <td style={{ padding: '8px 12px', fontWeight: '600' }}>{t.route}</td>
                    <td style={{ padding: '6px 12px', textAlign: 'center' }}>
                      <input
                        type="number"
                        value={t.km}
                        onChange={(e) => handleTripKmChange(t.id, e.target.value)}
                        style={{
                          width: '90px',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          border: '1.5px solid #cbd5e1',
                          textAlign: 'center',
                          fontWeight: '700',
                          fontSize: '12px'
                        }}
                      />
                    </td>
                    <td style={{ padding: '8px 12px', color: '#475569' }}>
                      <span style={{ padding: '2px 8px', borderRadius: '4px', background: '#f1f5f9', fontSize: '11px', fontWeight: '600' }}>
                        {t.slabLabel}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '800', color: '#059669' }}>
                      ₹ {t.payout.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: '#f8fafc', fontWeight: '800', borderTop: '2px solid #cbd5e1' }}>
                  <td colSpan={2} style={{ padding: '10px 12px' }}>Total for 5 Varied Trips</td>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>{totalSimKm} KM</td>
                  <td></td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', color: '#059669', fontSize: '13px' }}>
                    ₹ {mode2VariedTotal.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Side-by-side Comparative Result Cards for all 4 Modes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
            {/* Result Mode 1 */}
            <div style={{ background: '#ffffff', padding: '14px', borderRadius: '8px', border: '1.5px solid #10b981' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#059669', textTransform: 'uppercase' }}>Mode 1: 10% Freight</div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#065f46', margin: '6px 0' }}>
                ₹ {mode1Salary.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                Assuming ₹ {Number(simFreightAmount).toLocaleString('en-IN')} gross freight billed for these 5 trips.
              </div>
              <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '10px', color: '#64748b' }}>Sim. Freight (₹):</span>
                <input
                  type="number"
                  value={simFreightAmount}
                  onChange={(e) => setSimFreightAmount(Number(e.target.value) || 0)}
                  style={{ width: '90px', padding: '2px 6px', fontSize: '11px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            {/* Result Mode 2 */}
            <div style={{ background: '#ffffff', padding: '14px', borderRadius: '8px', border: '1.5px solid #2563eb' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#1d4ed8', textTransform: 'uppercase' }}>Mode 2: Trip-Wise</div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#1e40af', margin: '6px 0' }}>
                ₹ {mode2VariedTotal.toLocaleString('en-IN')} <span style={{ fontSize: '12px', fontWeight: '600' }}>(Slabs)</span>
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                Or flat rate: 5 trips × ₹{simFlatTripRate} = <strong>₹ {mode2FlatTotal.toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '10px', color: '#64748b' }}>Flat Rate / Trip:</span>
                <input
                  type="number"
                  value={simFlatTripRate}
                  onChange={(e) => setSimFlatTripRate(Number(e.target.value) || 0)}
                  style={{ width: '70px', padding: '2px 6px', fontSize: '11px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            {/* Result Mode 3 */}
            <div style={{ background: '#ffffff', padding: '14px', borderRadius: '8px', border: '1.5px solid #8b5cf6' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#6d28d9', textTransform: 'uppercase' }}>Mode 3: Trip + Fixed Base</div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#5b21b6', margin: '6px 0' }}>
                ₹ {mode3Total.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                Base ₹{simFixedBase.toLocaleString('en-IN')} + (5 trips × ₹{simTripIncentive})
              </div>
              <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '10px', color: '#64748b' }}>Fixed Base:</span>
                <input
                  type="number"
                  value={simFixedBase}
                  onChange={(e) => setSimFixedBase(Number(e.target.value) || 0)}
                  style={{ width: '70px', padding: '2px 6px', fontSize: '11px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            {/* Result Mode 4 */}
            <div style={{ background: '#ffffff', padding: '14px', borderRadius: '8px', border: '1.5px solid #f59e0b' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#b45309', textTransform: 'uppercase' }}>Mode 4: Custom Set</div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#92400e', margin: '6px 0' }}>
                ₹ {mode4Total.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                Direct admin stipulated compensation.
              </div>
              <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '10px', color: '#64748b' }}>Custom Amount:</span>
                <input
                  type="number"
                  value={simCustomAmount}
                  onChange={(e) => setSimCustomAmount(Number(e.target.value) || 0)}
                  style={{ width: '80px', padding: '2px 6px', fontSize: '11px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // --- 6 STATUTORY TOLL REPORTS DESK RENDERER ---
  const renderTollReportsView = () => {
    if (!tollReportsData) {
      return (
        <div className={styles.tableCard} style={{ padding: '40px', textAlign: 'center' }}>
          <RefreshCw size={24} className="animate-spin" style={{ color: 'var(--primary)', marginBottom: '12px' }} />
          <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-primary)' }}>Computing 6 Statutory Toll Reports...</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Aggregating FASTag deductions, vehicle cross-corridors, and NHAI dispute radaring.
          </div>
        </div>
      );
    }

    const { summary, ttWiseReport, monthlyReport, companyWiseReport, tollByVehicleReport, plazaWiseReport, duplicateInvalidReport } = tollReportsData;

    // Filter active report data by search term
    const sTerm = tollReportSearch.toLowerCase().trim();

    const filteredTTWise = (ttWiseReport || []).filter(r =>
      !sTerm || (r.ttNo && r.ttNo.toLowerCase().includes(sTerm)) ||
      (r.companyName && r.companyName.toLowerCase().includes(sTerm)) ||
      (r.subCompanyName && r.subCompanyName.toLowerCase().includes(sTerm)) ||
      (r.lastPlaza && r.lastPlaza.toLowerCase().includes(sTerm))
    );

    const filteredMonthly = (monthlyReport || []).filter(r =>
      !sTerm || (r.monthLabel && r.monthLabel.toLowerCase().includes(sTerm)) ||
      (r.monthKey && r.monthKey.toLowerCase().includes(sTerm)) ||
      (r.topPlaza && r.topPlaza.toLowerCase().includes(sTerm))
    );

    const filteredCompanyWise = (companyWiseReport || []).filter(r =>
      !sTerm || (r.companyName && r.companyName.toLowerCase().includes(sTerm)) ||
      (r.subCompanyName && r.subCompanyName.toLowerCase().includes(sTerm))
    );

    const filteredByVehicle = (tollByVehicleReport || []).filter(r =>
      !sTerm || (r.ttNumber && r.ttNumber.toLowerCase().includes(sTerm)) ||
      (r.company && r.company.toLowerCase().includes(sTerm)) ||
      (r.lastPlazaCrossed && r.lastPlazaCrossed.toLowerCase().includes(sTerm))
    );

    const filteredPlazaWise = (plazaWiseReport || []).filter(r =>
      !sTerm || (r.plazaName && r.plazaName.toLowerCase().includes(sTerm)) ||
      (r.location && r.location.toLowerCase().includes(sTerm))
    );

    const filteredDuplicates = (duplicateInvalidReport || []).filter(r =>
      !sTerm || (r.ttNumber && r.ttNumber.toLowerCase().includes(sTerm)) ||
      (r.plazaName && r.plazaName.toLowerCase().includes(sTerm)) ||
      (r.issueType && r.issueType.toLowerCase().includes(sTerm)) ||
      (r.status && r.status.toLowerCase().includes(sTerm))
    );

    return (
      <div className={styles.tableCard} style={{ overflow: 'visible', padding: '16px' }}>
        {/* Top 4 KPI Metrics Strip */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '12px',
          marginBottom: '16px'
        }}>
          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Total Fleet Toll Outflow
            </div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#2563eb', margin: '4px 0' }}>
              ₹ {(summary?.totalOutflow || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Total debited across all RFID toll plazas
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Plaza Deductions (Passes)
            </div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#059669', margin: '4px 0' }}>
              {summary?.totalTransactions || 0} <span style={{ fontSize: '12px', fontWeight: '600' }}>Passes</span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Across {summary?.activeTTs || 0} active TTs in fleet
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Active Toll Plazas
            </div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#7c3aed', margin: '4px 0' }}>
              {summary?.activePlazas || 0} <span style={{ fontSize: '12px', fontWeight: '600' }}>Corridors</span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              NH-16, NH-53 & Coastal Highway
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', border: (summary?.duplicateCount || 0) > 0 ? '1.5px solid #f87171' : '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: (summary?.duplicateCount || 0) > 0 ? '#b91c1c' : 'var(--text-secondary)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {(summary?.duplicateCount || 0) > 0 && <AlertTriangle size={13} style={{ color: '#ef4444' }} />}
              <span>Double / Abnormal Debits</span>
            </div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: (summary?.duplicateCount || 0) > 0 ? '#dc2626' : '#64748b', margin: '4px 0' }}>
              {summary?.duplicateCount || 0} <span style={{ fontSize: '12px', fontWeight: '600' }}>Flagged</span>
            </div>
            <div style={{ fontSize: '11px', color: (summary?.duplicateCount || 0) > 0 ? '#b91c1c' : 'var(--text-muted)' }}>
              ₹ {(summary?.duplicateAmount || 0).toLocaleString('en-IN')} disputable with NHAI
            </div>
          </div>
        </div>

        {/* 6 Statutory Report Sub-Tabs Navigation */}
        <div style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          flexWrap: 'wrap',
          padding: '8px 10px',
          background: 'var(--bg-app)',
          borderRadius: '8px',
          border: '1px solid var(--border-color)',
          marginBottom: '14px'
        }}>
          {[
            { id: 'tt-wise', label: '1. TT-Wise Toll Report', count: ttWiseReport?.length || 0, color: '#2563eb' },
            { id: 'monthly', label: '2. Monthly Toll Report', count: monthlyReport?.length || 0, color: '#059669' },
            { id: 'company-wise', label: '3. Company-Wise Toll Report', count: companyWiseReport?.length || 0, color: '#7c3aed' },
            { id: 'by-vehicle', label: '4. Toll Amount by Vehicle', count: tollByVehicleReport?.length || 0, color: '#d97706' },
            { id: 'plaza-wise', label: '5. Toll Plaza-Wise Report', count: plazaWiseReport?.length || 0, color: '#0284c7' },
            { id: 'duplicate-invalid', label: '6. Duplicate / Invalid Transactions', count: duplicateInvalidReport?.length || 0, color: '#dc2626', isAlert: true }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTollReport(tab.id)}
              style={{
                padding: '6px 13px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                border: selectedTollReport === tab.id ? `1.5px solid ${tab.color}` : '1px solid var(--border-color)',
                background: selectedTollReport === tab.id ? tab.color : 'var(--bg-surface)',
                color: selectedTollReport === tab.id ? '#ffffff' : 'var(--text-primary)',
                transition: 'all 0.15s ease',
                boxShadow: selectedTollReport === tab.id ? `0 2px 6px ${tab.color}40` : 'none'
              }}
            >
              <span>{tab.label}</span>
              <span style={{
                background: selectedTollReport === tab.id ? 'rgba(255,255,255,0.25)' : (tab.isAlert && tab.count > 0 ? '#fee2e2' : 'var(--bg-app)'),
                color: selectedTollReport === tab.id ? '#ffffff' : (tab.isAlert && tab.count > 0 ? '#b91c1c' : 'var(--text-secondary)'),
                padding: '1px 6px',
                borderRadius: '999px',
                fontSize: '10.5px',
                fontWeight: '800'
              }}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Report Search & Quick Action Toolbar */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'var(--bg-app)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              padding: '5px 10px',
              width: '280px'
            }}>
              <Search size={14} style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder={`Search in ${selectedTollReport.replace('-', ' ')}...`}
                value={tollReportSearch}
                onChange={(e) => setTollReportSearch(e.target.value)}
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontSize: '12px',
                  width: '100%',
                  color: 'var(--text-primary)'
                }}
              />
              {tollReportSearch && (
                <button
                  type="button"
                  onClick={() => setTollReportSearch('')}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                >
                  <X size={13} style={{ color: 'var(--text-muted)' }} />
                </button>
              )}
            </div>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Showing {
                selectedTollReport === 'tt-wise' ? filteredTTWise.length :
                  selectedTollReport === 'monthly' ? filteredMonthly.length :
                    selectedTollReport === 'company-wise' ? filteredCompanyWise.length :
                      selectedTollReport === 'by-vehicle' ? filteredByVehicle.length :
                        selectedTollReport === 'plaza-wise' ? filteredPlazaWise.length :
                          filteredDuplicates.length
              } records
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleExportCurrentTollReport}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '700',
                background: '#059669',
                color: '#ffffff',
                border: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer'
              }}
            >
              <FileSpreadsheet size={14} />
              <span>Export {selectedTollReport.toUpperCase()} (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* 1. TT-WISE TOLL REPORT */}
        {selectedTollReport === 'tt-wise' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>SL</th>
                  <th>TT NO (Plate)</th>
                  <th>Operating Entity</th>
                  <th>Sub-Division</th>
                  <th style={{ textAlign: 'center' }}>Total Passes</th>
                  <th style={{ textAlign: 'right' }}>Min Fare</th>
                  <th style={{ textAlign: 'right' }}>Max Fare</th>
                  <th style={{ textAlign: 'right' }}>Avg / Pass</th>
                  <th style={{ textAlign: 'right' }}>Total Toll Outflow (₹)</th>
                  <th>Last Plaza Crossed</th>
                  <th>Last Date</th>
                  <th>Audit Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredTTWise.length > 0 ? (
                  filteredTTWise.map((r, i) => (
                    <tr key={r.ttNo}>
                      <td>{i + 1}</td>
                      <td>
                        <span style={{
                          background: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontWeight: '800',
                          fontSize: '12px',
                          color: '#0f172a',
                          letterSpacing: '0.5px'
                        }}>
                          {r.ttNo}
                        </span>
                      </td>
                      <td style={{ fontWeight: '600' }}>{r.companyName}</td>
                      <td>{r.subCompanyName}</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{r.totalTransactions}</td>
                      <td style={{ textAlign: 'right' }}>₹ {r.minAmount}</td>
                      <td style={{ textAlign: 'right' }}>₹ {r.maxAmount}</td>
                      <td style={{ textAlign: 'right', fontWeight: '600' }}>₹ {r.avgPerPass}</td>
                      <td style={{ textAlign: 'right', fontWeight: '800', color: '#2563eb' }}>
                        ₹ {r.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td style={{ fontSize: '12px' }}>{r.lastPlaza}</td>
                      <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.lastDate}</td>
                      <td>
                        {r.duplicateCount > 0 ? (
                          <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                            {r.duplicateCount} Flagged
                          </span>
                        ) : (
                          <span style={{ background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                            Verified Clean
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="12" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No TT-wise toll records match the search filter.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredTTWise.length > 0 && (
                <tfoot>
                  <tr style={{ fontWeight: '800', background: 'var(--bg-app)', borderTop: '2px solid var(--border-color)' }}>
                    <td colSpan="4">FLEET TOTAL ({filteredTTWise.length} TTs):</td>
                    <td style={{ textAlign: 'center' }}>
                      {filteredTTWise.reduce((sum, r) => sum + r.totalTransactions, 0)} Passes
                    </td>
                    <td colSpan="3"></td>
                    <td style={{ textAlign: 'right', color: '#2563eb', fontSize: '14px' }}>
                      ₹ {filteredTTWise.reduce((sum, r) => sum + r.totalAmount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td colSpan="3"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* 2. MONTHLY TOLL REPORT */}
        {selectedTollReport === 'monthly' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>SL</th>
                  <th>Month & Year</th>
                  <th style={{ textAlign: 'center' }}>Active Fleet TTs</th>
                  <th style={{ textAlign: 'center' }}>Total FASTag Passes</th>
                  <th style={{ textAlign: 'right' }}>Daily Average Outflow</th>
                  <th>Top Toll Plaza by Expense</th>
                  <th style={{ textAlign: 'right' }}>Total Monthly Outflow (₹)</th>
                </tr>
              </thead>
              <tbody>
                {filteredMonthly.length > 0 ? (
                  filteredMonthly.map((m, i) => (
                    <tr key={m.monthKey}>
                      <td>{i + 1}</td>
                      <td style={{ fontWeight: '700' }}>{m.monthLabel}</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{m.activeVehicles} TTs</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{m.totalTransactions}</td>
                      <td style={{ textAlign: 'right', fontWeight: '600' }}>
                        ₹ {m.dailyAverage.toLocaleString('en-IN')} / day
                      </td>
                      <td style={{ fontSize: '12px' }}>{m.topPlaza}</td>
                      <td style={{ textAlign: 'right', fontWeight: '800', color: '#059669', fontSize: '14px' }}>
                        ₹ {m.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No monthly records found.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredMonthly.length > 0 && (
                <tfoot>
                  <tr style={{ fontWeight: '800', background: 'var(--bg-app)', borderTop: '2px solid var(--border-color)' }}>
                    <td colSpan="3">CUMULATIVE TOLL OUTFLOW:</td>
                    <td style={{ textAlign: 'center' }}>
                      {filteredMonthly.reduce((s, m) => s + m.totalTransactions, 0)} Passes
                    </td>
                    <td colSpan="2"></td>
                    <td style={{ textAlign: 'right', color: '#059669', fontSize: '14px' }}>
                      ₹ {filteredMonthly.reduce((s, m) => s + m.totalAmount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* 3. COMPANY-WISE TOLL REPORT */}
        {selectedTollReport === 'company-wise' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>SL</th>
                  <th>Operating Carrier / Company</th>
                  <th>Sub-Company / Base</th>
                  <th style={{ textAlign: 'center' }}>Vehicles Engaged</th>
                  <th style={{ textAlign: 'center' }}>Total FASTag Passes</th>
                  <th style={{ textAlign: 'right' }}>Total Toll Outflow (₹)</th>
                  <th style={{ width: '220px' }}>% Share of Fleet Toll</th>
                </tr>
              </thead>
              <tbody>
                {filteredCompanyWise.length > 0 ? (
                  filteredCompanyWise.map((c, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td style={{ fontWeight: '800', color: '#1e40af' }}>{c.companyName}</td>
                      <td style={{ fontWeight: '600' }}>{c.subCompanyName}</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{c.vehicleCount} TTs</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{c.totalTransactions}</td>
                      <td style={{ textAlign: 'right', fontWeight: '800', color: '#2563eb' }}>
                        ₹ {c.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ flex: 1, background: '#e2e8f0', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, c.percentageOfTotal)}%`, background: '#2563eb', height: '100%', borderRadius: '999px' }} />
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: '800', minWidth: '42px', textAlign: 'right' }}>
                            {c.percentageOfTotal}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No company records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. TOLL AMOUNT BY VEHICLE (RANKING / LEADERBOARD) */}
        {selectedTollReport === 'by-vehicle' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '60px' }}>Rank</th>
                  <th>TT NO (Vehicle Plate)</th>
                  <th>Operating Division</th>
                  <th style={{ textAlign: 'center' }}>Total Passes</th>
                  <th style={{ textAlign: 'right' }}>Average / Pass</th>
                  <th style={{ textAlign: 'right' }}>Total Toll Outflow (₹)</th>
                  <th style={{ width: '180px' }}>Fleet Share (%)</th>
                  <th>Last Plaza Crossed</th>
                  <th>Last Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredByVehicle.length > 0 ? (
                  filteredByVehicle.map((v) => (
                    <tr key={v.ttNumber}>
                      <td>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontWeight: '800',
                          fontSize: '11px',
                          background: v.rank === 1 ? '#fef3c7' : (v.rank === 2 ? '#e2e8f0' : (v.rank === 3 ? '#ffedd5' : 'var(--bg-app)')),
                          color: v.rank === 1 ? '#b45309' : (v.rank === 2 ? '#475569' : (v.rank === 3 ? '#c2410c' : 'var(--text-secondary)')),
                          border: '1px solid var(--border-color)'
                        }}>
                          #{v.rank}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          background: '#f8fafc',
                          border: '1px solid #cbd5e1',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontWeight: '800',
                          fontSize: '12px',
                          letterSpacing: '0.5px'
                        }}>
                          {v.ttNumber}
                        </span>
                      </td>
                      <td style={{ fontWeight: '600' }}>{v.company}</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{v.transactionsCount}</td>
                      <td style={{ textAlign: 'right' }}>₹ {v.avgPerTransaction}</td>
                      <td style={{ textAlign: 'right', fontWeight: '800', color: '#d97706', fontSize: '13.5px' }}>
                        ₹ {v.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ flex: 1, background: '#e2e8f0', borderRadius: '999px', height: '6px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, v.percentageShare)}%`, background: '#d97706', height: '100%', borderRadius: '999px' }} />
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: '700' }}>{v.percentageShare}%</span>
                        </div>
                      </td>
                      <td style={{ fontSize: '12px' }}>{v.lastPlazaCrossed}</td>
                      <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.lastDate}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No vehicle toll records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. TOLL PLAZA-WISE REPORT */}
        {selectedTollReport === 'plaza-wise' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>SL</th>
                  <th>Toll Plaza Name</th>
                  <th>Highway / Corridor</th>
                  <th style={{ textAlign: 'center' }}>Unique TTs Crossed</th>
                  <th style={{ textAlign: 'center' }}>Total Fleet Passes</th>
                  <th style={{ textAlign: 'right' }}>Average Fare (₹)</th>
                  <th style={{ textAlign: 'right' }}>Total Toll Collected (₹)</th>
                  <th>Last Crossed At</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlazaWise.length > 0 ? (
                  filteredPlazaWise.map((p, i) => (
                    <tr key={p.plazaName}>
                      <td>{i + 1}</td>
                      <td style={{ fontWeight: '700', color: '#0369a1' }}>{p.plazaName}</td>
                      <td>
                        <span style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '600' }}>
                          {p.location}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{p.uniqueTTsCount} TTs</td>
                      <td style={{ textAlign: 'center', fontWeight: '700' }}>{p.totalHits} Passes</td>
                      <td style={{ textAlign: 'right', fontWeight: '600' }}>₹ {p.averageTollFee}</td>
                      <td style={{ textAlign: 'right', fontWeight: '800', color: '#0284c7', fontSize: '13.5px' }}>
                        ₹ {p.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{p.lastCrossedAt}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No plaza records found.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredPlazaWise.length > 0 && (
                <tfoot>
                  <tr style={{ fontWeight: '800', background: 'var(--bg-app)', borderTop: '2px solid var(--border-color)' }}>
                    <td colSpan="4">ALL PLAZAS FLEET VOLUME:</td>
                    <td style={{ textAlign: 'center' }}>
                      {filteredPlazaWise.reduce((s, p) => s + p.totalHits, 0)} Passes
                    </td>
                    <td></td>
                    <td style={{ textAlign: 'right', color: '#0284c7', fontSize: '14px' }}>
                      ₹ {filteredPlazaWise.reduce((s, p) => s + p.totalAmount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* 6. DUPLICATE / INVALID TRANSACTIONS REPORT */}
        {selectedTollReport === 'duplicate-invalid' && (
          <div>
            <div style={{
              background: '#fff1f2',
              border: '1.5px solid #fecdd3',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <AlertTriangle size={20} style={{ color: '#e11d48', flexShrink: 0 }} />
              <div style={{ fontSize: '12px', color: '#9f1239' }}>
                <strong>FASTag Double Debit & Discrepancy Radar:</strong> The engine automatically flags consecutive RFID deductions at the same toll plaza occurring within 30 minutes, or debits exceeding ₹1,500. Click <strong>"Raise NHAI FASTag Claim"</strong> to log statutory dispute references for bank reimbursement.
              </div>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>SL</th>
                    <th>TT NO</th>
                    <th>Toll Plaza Name</th>
                    <th>Primary Deduction</th>
                    <th>Secondary Timestamp</th>
                    <th>Interval</th>
                    <th style={{ textAlign: 'right' }}>Debited Amt (₹)</th>
                    <th>Detected Anomaly</th>
                    <th>Dispute Eligibility</th>
                    <th style={{ textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDuplicates.length > 0 ? (
                    filteredDuplicates.map((d, i) => (
                      <tr key={d.id || i} style={{ background: d.status === 'Refund Claimed' ? '#f8fafc' : '#fffbeb' }}>
                        <td>{i + 1}</td>
                        <td>
                          <span style={{
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: '800',
                            fontSize: '12px'
                          }}>
                            {d.ttNumber}
                          </span>
                        </td>
                        <td style={{ fontWeight: '700' }}>{d.plazaName}</td>
                        <td style={{ fontSize: '12px' }}>{d.transactionDate}</td>
                        <td style={{ fontSize: '12px' }}>{d.secondaryDate}</td>
                        <td>
                          <span style={{ background: '#fee2e2', color: '#991b1b', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                            {d.timeDiffMins}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: '800', color: '#dc2626' }}>
                          ₹ {Number(d.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ fontSize: '12px', fontWeight: '600', color: '#991b1b' }}>
                          {d.issueType}
                        </td>
                        <td>
                          {d.status === 'Refund Claimed' ? (
                            <span style={{ background: '#e0e7ff', color: '#3730a3', border: '1px solid #c7d2fe', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                              Refund Claimed
                            </span>
                          ) : (
                            <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                              Eligible for NHAI Claim
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {d.status === 'Refund Claimed' ? (
                            <span style={{ fontSize: '11px', color: '#4338ca', fontWeight: '600' }}>
                              Claim Filed ✓
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleClaimTollRefund(d.id)}
                              style={{
                                padding: '5px 10px',
                                borderRadius: '5px',
                                fontSize: '11px',
                                fontWeight: '700',
                                background: '#dc2626',
                                color: '#ffffff',
                                border: 'none',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                              title="File formal FASTag double-debit refund dispute with NHAI / issuing bank"
                            >
                              Raise FASTag Dispute
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="10" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                        No double debits or invalid FASTag transactions detected. Fleet is clean!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- TT TRANSFER HISTORY WORKSPACE (Section 3.2, PDF Page 4, 18-19) ---
  const renderTTTransferHistoryView = () => {
    const filteredHistory = ttTransferHistoryList.filter(h => {
      if (!transferSearch) return true;
      const term = transferSearch.toLowerCase();
      return (
        (h.ttNumber || '').toLowerCase().includes(term) ||
        (h.previousCompanyName || '').toLowerCase().includes(term) ||
        (h.newCompanyName || '').toLowerCase().includes(term) ||
        (h.reason || '').toLowerCase().includes(term) ||
        (h.approvedBy || '').toLowerCase().includes(term)
      );
    });

    return (
      <div className={styles.tableCard} style={{ padding: '20px' }}>
        {/* Header with KPI & Action Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(124, 58, 237, 0.12)',
                color: '#7c3aed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Repeat size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)', margin: 0 }}>
                  Fleet Vehicle Transfer History &amp; Inter-Company Reassignments
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Permanent audit log of Tanker Trucks shifted between Operating Companies (BPCL, KCCL, Reliance, OMLV, OMT) with mandatory reasons and manager authorization (Section 3.2)
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <button
              type="button"
              className={styles.btnPrimary}
              style={{ background: '#7c3aed', borderColor: '#7c3aed', display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={() => handleOpenTransferModal()}
            >
              <Repeat size={14} />
              <span>+ Shift / Transfer TT</span>
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards for Transfer Desk */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 16px', borderLeft: '4px solid #7c3aed' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#7c3aed', textTransform: 'uppercase' }}>Fleet Transfer Records</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)', marginTop: '4px' }}>
              {ttTransferHistoryList.length} <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>Transfers Logged</span>
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 16px', borderLeft: '4px solid #2563eb' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#2563eb', textTransform: 'uppercase' }}>Reassigned Vehicles</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)', marginTop: '4px' }}>
              {new Set(ttTransferHistoryList.map(h => h.ttNumber || h.ttId)).size} <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>Unique TTs</span>
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 16px', borderLeft: '4px solid #10b981' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#10b981', textTransform: 'uppercase' }}>Operating Divisions</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)', marginTop: '4px' }}>
              4 Entities <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>BPCL / KCCL / Reliance / OMLV</span>
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 16px', borderLeft: '4px solid #f59e0b' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#f59e0b', textTransform: 'uppercase' }}>Audit Governance</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)', marginTop: '4px' }}>
              100% Verified <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>Reason &amp; Manager Mandated</span>
            </div>
          </div>
        </div>

        {/* Filter Search */}
        <div style={{ marginBottom: '14px', display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '380px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search by TT Number, Company, Approver, or Reason..."
              className={styles.formInput}
              style={{ paddingLeft: '32px', height: '34px', fontSize: '12px' }}
              value={transferSearch}
              onChange={(e) => setTransferSearch(e.target.value)}
            />
          </div>
          {transferSearch && (
            <button
              type="button"
              className={styles.btnSecondary}
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={() => setTransferSearch('')}
            >
              Clear Filter
            </button>
          )}
        </div>

        {/* Transfer History Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: '40px' }}>SL</th>
                <th>TT Number</th>
                <th>Previous Company &amp; Sub-Company</th>
                <th>New Target Company &amp; Sub-Company</th>
                <th>Transfer Date</th>
                <th>Reason for Switching (Mandatory)</th>
                <th>Approved By</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.length > 0 ? (
                filteredHistory.map((h, idx) => (
                  <tr key={h.id || idx}>
                    <td style={{ fontWeight: '700' }}>{idx + 1}</td>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontWeight: '800', color: 'var(--primary)', fontSize: '13px' }}>
                        {h.ttNumber || h.ttId}
                      </span>
                    </td>
                    <td>
                      <div>
                        <strong>{h.previousCompanyName || 'Unassigned'}</strong>
                        {h.previousSubCompanyName && (
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {h.previousSubCompanyName}
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong style={{ color: '#059669' }}>{h.newCompanyName || 'New Carrier'}</strong>
                        {h.newSubCompanyName && (
                          <div style={{ fontSize: '11px', color: '#10b981' }}>
                            {h.newSubCompanyName}
                          </div>
                        )}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ fontSize: '12px', fontWeight: '600' }}>
                        {h.actionDate || h.transferDate || '2026-10-01'}
                      </span>
                    </td>
                    <td style={{ maxWidth: '280px' }}>
                      <div style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--text-primary)' }}>
                        {h.reason || h.notes || 'Operational redeployment'}
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', background: 'var(--bg-app)', border: '1px solid var(--border-color)' }}>
                        {h.approvedBy || 'Admin Master'}
                      </span>
                    </td>
                    <td>
                      <span style={{
                        padding: '3px 9px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: '700',
                        background: 'rgba(16, 185, 129, 0.12)',
                        color: '#059669',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}>
                        <CheckCircle size={11} />
                        {h.status || 'Approved & Active'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        style={{ padding: '4px 10px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        onClick={() => {
                          const targetTT = tableData.find(t => t.ttNumber === h.ttNumber || t.id === h.ttId);
                          handleOpenTransferModal(targetTT || { id: h.ttId, ttNumber: h.ttNumber, companyName: h.newCompanyName, subCompanyName: h.newSubCompanyName });
                        }}
                        title="Shift this TT to another Company"
                      >
                        <Repeat size={12} />
                        <span>Shift Again</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                    No TT transfer history matches your search. Click &quot;+ Shift / Transfer TT&quot; to initiate a vehicle reassignment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.pageContainer}>
      {/* Unified Action Toolbar (Breadcrumb already shows Category & Page Title) */}
      <div className="omlv-toolbar">
        {selectedRowIds.length > 0 && canDelete && (
          <button
            type="button"
            className="omlv-btn omlv-btn-danger"
            onClick={handleBulkDelete}
            disabled={isLoading}
            title="Delete all selected records"
          >
            <Trash2 size={15} />
            <span>Delete Selected ({selectedRowIds.length})</span>
          </button>
        )}

        {pageId === 'freight-master' && (
          <button
            type="button"
            className="omlv-btn omlv-btn-accent"
            onClick={() => setIsCalcModalOpen(true)}
            title="Test Freight Engine Breakdown"
          >
            <Calculator size={15} />
            <span>Calculator</span>
          </button>
        )}

        {pageId !== 'client-monthly-freight' && (
          <>
            {supportsExcelImport && canCreate && (
              <>
                <button
                  type="button"
                  className="omlv-btn omlv-btn-accent"
                  onClick={handleDownloadSample}
                  title="Download Excel format template / sample for this page"
                >
                  <FileDown size={15} />
                  <span>Sample Excel</span>
                </button>

                <button
                  type="button"
                  className="omlv-btn"
                  onClick={() => setIsImportModalOpen(true)}
                  title="Upload & Parse Excel Sheet"
                >
                  <Upload size={15} />
                  <span>Import Sheet</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="omlv-btn"
              onClick={handleExport}
              title="Download formatted Excel report"
            >
              <FileSpreadsheet size={15} />
              <span>Export</span>
            </button>

            <button
              type="button"
              className="omlv-btn"
              onClick={handlePrint}
              title="Print this screen"
            >
              <Printer size={15} />
              <span>Print</span>
            </button>

            {canCreate && (
              <button
                type="button"
                className="omlv-btn omlv-btn-primary"
                onClick={handleOpenCreate}
              >
                <Plus size={15} />
                <span>New Entry</span>
              </button>
            )}
            {((config.stats && config.stats.length > 0) || pageId === 'company-master') && (
              <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
            )}
            {pageId === 'tt-master' && (
              <button
                type="button"
                className="omlv-btn"
                style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                onClick={async () => {
                  const allTTs = await ttService.listTTs({}, false);
                  const invalidTTs = (allTTs || []).filter((t) => {
                    const tComp = String(t.companyName || t.company || '').trim().toLowerCase();
                    const tCode = String(t.companyCode || '').trim().toUpperCase();
                    return !companies.some(
                      (c) =>
                        (t.companyId && c.id === t.companyId) ||
                        (tCode && String(c.code || '').toUpperCase() === tCode) ||
                        (tComp && (String(c.name || '').toLowerCase() === tComp || String(c.code || '').toLowerCase() === tComp))
                    );
                  });
                  if (invalidTTs.length === 0) {
                    alert('All TTs match valid Companies in Company Master!');
                    return;
                  }
                  if (!window.confirm(`Found ${invalidTTs.length} TT(s) whose Company is NOT in Company Master (e.g. ${invalidTTs[0].ttNumber}). Delete them permanently?`)) return;
                  for (const t of invalidTTs) {
                    await ttService.deleteTT(t.id, false).catch(() => {});
                  }
                  await fetchData();
                  alert(`Deleted ${invalidTTs.length} invalid TT(s)!`);
                }}
                title="Delete TTs whose Company does not exist in Company Master"
              >
                <Trash2 size={14} />
                <span>Clean Invalid Company TTs</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Vendor Master Category Tabs */}
      {pageId === 'vendor-master' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', background: 'var(--bg-surface)', padding: '10px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', alignItems: 'center' }}>
          {[
            { id: 'ALL', label: 'All Vendors', desc: 'Complete Vendor Directory' },
            { id: 'HSD/Pump Vendor', label: '⛽ HSD / Pump Vendor', desc: 'Diesel pumps' },
            { id: 'Maintenance Vendor', label: '🔧 Maintenance Vendor', desc: 'Garage / SPARE' },
            { id: 'Tyre Vendor', label: '🛞 Tyre Vendor', desc: 'Tyre suppliers' },
            { id: 'BATTERY Vendor', label: '🔋 BATTERY Vendor', desc: 'Battery suppliers' },
            { id: 'Toll/Other Vendor', label: '🛣️ Toll / Other Vendor', desc: 'Other service providers' },
            { id: 'General Vendor', label: '📦 General Vendor', desc: 'Other suppliers' }
          ].map(cat => {
            const isSel = selectedVendorType === cat.id;
            const count = cat.id === 'ALL'
              ? tableData.length
              : tableData.filter(r => {
                const rCat = (r.vendorCategory || r.vendorType || r.category || '').toUpperCase();
                const cId = cat.id.toUpperCase();
                if (cId.includes('PUMP')) return rCat.includes('PUMP') || rCat.includes('HSD') || rCat.includes('DIESEL');
                if (cId.includes('MAINT')) return rCat.includes('MAINT') || rCat.includes('GARAGE') || rCat.includes('SPARE');
                if (cId.includes('TYRE')) return rCat.includes('TYRE');
                if (cId.includes('BATTERY')) return rCat.includes('BATTERY');
                if (cId.includes('TOLL')) return rCat.includes('TOLL') || rCat.includes('OTHER');
                return rCat.includes('GENERAL') || (!rCat.includes('PUMP') && !rCat.includes('MAINT') && !rCat.includes('TYRE') && !rCat.includes('BATTERY') && !rCat.includes('TOLL'));
              }).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedVendorType(cat.id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: isSel ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                  cursor: 'pointer',
                  fontWeight: '700',
                  fontSize: '12px',
                  background: isSel ? 'var(--primary)' : 'var(--bg-app)',
                  color: isSel ? '#ffffff' : 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s'
                }}
              >
                <span>{cat.label}</span>
                <span style={{
                  padding: '1px 6px',
                  borderRadius: '10px',
                  fontSize: '10.5px',
                  background: isSel ? 'rgba(255,255,255,0.25)' : 'var(--bg-surface)',
                  color: isSel ? '#ffffff' : 'var(--text-muted)'
                }}>
                  {count}
                </span>
              </button>
            );
          })}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--success)', fontWeight: '600' }}>
            <ShieldCheck size={16} />
            <span>Auto-transfers to Ledger Master</span>
          </div>
        </div>
      )}


      {/* Employee Master 4-Role Tab Bar (Drivers, Managers, Helpers, Employees) */}
      {pageId === 'employee-master' && (
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', flexWrap: 'wrap' }}>
          {[
            { id: 'Driver', label: 'Drivers', color: '#2563eb' },
            { id: 'Manager', label: 'Managers', color: '#d97706' },
            { id: 'Helper', label: 'Helpers', color: '#059669' },
            { id: 'Employee', label: 'Employees', color: '#6366f1' }
          ].map(tab => {
            const count = tableData.filter(r => getEmployeeCategory(r) === tab.id).length;
            const isActive = employeeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEmployeeTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: isActive ? `1px solid ${tab.color}` : '1px solid var(--border-color)',
                  background: isActive ? tab.color : 'var(--bg-surface)',
                  color: isActive ? '#ffffff' : 'var(--text-primary)',
                  transition: 'all 0.2s ease',
                  boxShadow: isActive ? `0 2px 8px ${tab.color}33` : 'none'
                }}
              >
                <span>{tab.label}</span>
                <span style={{
                  background: isActive ? 'rgba(255,255,255,0.25)' : `${tab.color}1a`,
                  color: isActive ? '#ffffff' : tab.color,
                  padding: '1px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 800
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* TT Master 2-Tab Bar (Section 3.2, PDF Page 4, 18-19) */}
      {pageId === 'tt-master' && (
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setTtMasterTab('registry')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 18px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
              border: ttMasterTab === 'registry' ? '1px solid #2563eb' : '1px solid var(--border-color)',
              background: ttMasterTab === 'registry' ? '#2563eb' : 'var(--bg-surface)',
              color: ttMasterTab === 'registry' ? '#ffffff' : 'var(--text-primary)',
              transition: 'all 0.2s ease',
              boxShadow: ttMasterTab === 'registry' ? '0 2px 8px rgba(37,99,235,0.25)' : 'none'
            }}
          >
            <Truck size={16} />
            <span>Fleet Vehicle Registry ({tableData.length} TTs)</span>
          </button>

          <button
            type="button"
            onClick={() => setTtMasterTab('transfer-history')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 18px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
              border: ttMasterTab === 'transfer-history' ? '1px solid #7c3aed' : '1px solid var(--border-color)',
              background: ttMasterTab === 'transfer-history' ? '#7c3aed' : 'var(--bg-surface)',
              color: ttMasterTab === 'transfer-history' ? '#ffffff' : 'var(--text-primary)',
              transition: 'all 0.2s ease',
              boxShadow: ttMasterTab === 'transfer-history' ? '0 2px 8px rgba(124,58,237,0.25)' : 'none'
            }}
          >
            <Repeat size={16} />
            <span>TT Transfer History (Company &amp; Sub-Company Switching)</span>
            <span style={{
              background: ttMasterTab === 'transfer-history' ? 'rgba(255,255,255,0.25)' : 'rgba(124,58,237,0.12)',
              color: ttMasterTab === 'transfer-history' ? '#ffffff' : '#7c3aed',
              padding: '1px 7px',
              borderRadius: '12px',
              fontSize: '11px',
              fontWeight: 800
            }}>
              {ttTransferHistoryList.length}
            </span>
          </button>
        </div>
      )}


      {/* TT Master Dynamic Company Filter Boxes (Populated from Company Master) */}
      {pageId === 'tt-master' && ttMasterTab === 'registry' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '16px' }}>
          {[
            { id: 'ALL', name: 'All Companies (Complete Fleet)', count: tableData.length, color: '#0284c7', sub: 'Complete fleet inventory' },
            ...companies.map((comp, idx) => {
              const palette = ['#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
              const key = (comp.code || comp.name || '').toUpperCase();
              const tCode = String(comp.code || '').trim().toUpperCase();
              const tName = String(comp.name || '').trim().toUpperCase();
              const tId = String(comp.id || '').trim();
              const matchCount = tableData.filter((t) => {
                const rCode = String(t.companyCode || '').trim().toUpperCase();
                const rName = String(t.companyName || '').trim().toUpperCase();
                const rId = String(t.companyId || '').trim();
                return (
                  (tId && rId && rId === tId) ||
                  (tCode && rCode && rCode === tCode) ||
                  (tName && rName && rName === tName) ||
                  (!rCode && tCode && rName === tCode)
                );
              }).length;
              return {
                id: key,
                name: comp.name || comp.code,
                count: matchCount,
                color: palette[idx % palette.length],
                sub: comp.description || `${comp.code || comp.name} assigned fleet`
              };
            })
          ].map(c => {
            const isActive = ttCompanyFilter === c.id;
            return (
              <div
                key={c.id}
                onClick={() => setTtCompanyFilter(c.id)}
                style={{
                  background: isActive ? `${c.color}12` : 'var(--bg-surface)',
                  border: `2px solid ${isActive ? c.color : 'var(--border-color)'}`,
                  borderRadius: 'var(--radius-lg, 12px)',
                  padding: '14px 18px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: isActive ? `0 4px 14px ${c.color}25` : 'var(--shadow-sm)',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '800', color: isActive ? c.color : 'var(--text-primary)' }}>
                    {c.name}
                  </span>
                  {isActive && (
                    <span style={{ background: c.color, color: '#ffffff', fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', textTransform: 'uppercase' }}>
                      Active
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '24px', fontWeight: '800', color: c.color, margin: '4px 0' }}>
                  {c.count} <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)' }}>Vehicles</span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  {c.sub}
                </div>
              </div>
            );
          })}
        </div>
      )}


      {/* Dedicated Client Monthly Freight & P&L Quick Actions */}
      {pageId === 'client-monthly-freight' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '16px', background: 'var(--bg-surface)', padding: '10px 14px', borderRadius: 'var(--radius-lg, 12px)', border: '1px solid var(--border-color)', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '700', color: 'var(--text-primary)' }}>
            <FileSpreadsheet size={16} color="#10b981" />
            <span>Client Monthly Freight &amp; P&amp;L Sheet</span>
            <span style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981', padding: '2px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: '800' }}>
              {monthlyFreightRows.length} TTs
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => freightService.exportMonthlyFreightSheetExcel(monthlyFreightRows)}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '12px',
                background: '#047857',
                color: '#ffffff',
                border: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer'
              }}
              title="Download genuine Excel sheet formatted exactly like Client Excel"
            >
              <FileSpreadsheet size={15} />
              <span>Export Client Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                if (window.confirm('Reset client monthly freight sheet to default master values?')) {
                  const res = await freightService.resetMonthlyFreightSheet();
                  setMonthlyFreightRows(res);
                }
              }}
              style={{
                padding: '7px 12px',
                borderRadius: '6px',
                fontWeight: '600',
                fontSize: '12px',
                background: 'var(--bg-app)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-color)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer'
              }}
              title="Reset to default values"
            >
              <RefreshCw size={13} />
              <span>Reset</span>
            </button>
          </div>
        </div>
      )}


      {/* Dedicated Toll Master & FASTag Workspace Tabs */}
      {pageId === 'toll-master' && (
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          padding: '12px 18px',
          background: 'var(--bg-card)',
          borderRadius: '10px',
          border: '1px solid var(--border-color)',
          marginBottom: '16px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              FASTAG & TOLL WORKSPACE:
            </span>
            <button
              type="button"
              onClick={() => setTollMasterTab('ledger')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '13px',
                border: tollMasterTab === 'ledger' ? '1.5px solid #2563eb' : '1px solid var(--border-color)',
                background: tollMasterTab === 'ledger' ? '#2563eb' : 'var(--bg-app)',
                color: tollMasterTab === 'ledger' ? '#ffffff' : 'var(--text-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: tollMasterTab === 'ledger' ? '0 2px 8px rgba(37,99,235,0.3)' : 'none'
              }}
            >
              <Receipt size={15} />
              <span>FASTag Transactions Ledger</span>
              <span style={{
                background: tollMasterTab === 'ledger' ? 'rgba(255,255,255,0.25)' : 'var(--bg-surface)',
                color: tollMasterTab === 'ledger' ? '#ffffff' : 'var(--text-secondary)',
                padding: '1px 7px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: '800'
              }}>
                {tableData.length}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setTollMasterTab('reports');
                if (!tollReportsData) {
                  await loadTollReports();
                }
              }}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '13px',
                border: tollMasterTab === 'reports' ? '1.5px solid #059669' : '1px solid var(--border-color)',
                background: tollMasterTab === 'reports' ? '#059669' : 'var(--bg-app)',
                color: tollMasterTab === 'reports' ? '#ffffff' : 'var(--text-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: tollMasterTab === 'reports' ? '0 2px 8px rgba(5,150,105,0.3)' : 'none'
              }}
            >
              <FileSpreadsheet size={15} />
              <span>Toll Statutory Reports (6 Reports Desk)</span>
              <span style={{
                background: tollMasterTab === 'reports' ? 'rgba(255,255,255,0.25)' : '#10b981',
                color: '#ffffff',
                padding: '1px 7px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: '800'
              }}>
                6 Reports
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setTollMasterTab('claims');
                const list = await dbHelper.list('tollCompanyClaims', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
                setTollClaims(list || []);
              }}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '13px',
                border: tollMasterTab === 'claims' ? '1.5px solid #ea580c' : '1px solid var(--border-color)',
                background: tollMasterTab === 'claims' ? '#ea580c' : 'var(--bg-app)',
                color: tollMasterTab === 'claims' ? '#ffffff' : 'var(--text-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: tollMasterTab === 'claims' ? '0 2px 8px rgba(234,88,12,0.3)' : 'none'
              }}
            >
              <Calculator size={15} />
              <span>Actual Toll Spend vs Received (Claim)</span>
              {tollClaims.length > 0 && (
                <span style={{
                  background: tollMasterTab === 'claims' ? 'rgba(255,255,255,0.25)' : '#ea580c',
                  color: '#ffffff',
                  padding: '1px 7px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: '800'
                }}>
                  {tollClaims.length}
                </span>
              )}
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {tollMasterTab === 'reports' && (
              <button
                type="button"
                onClick={handleExportCurrentTollReport}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  fontWeight: '700',
                  fontSize: '12px',
                  background: '#047857',
                  color: '#ffffff',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer'
                }}
                title="Export active statutory toll report to Excel"
              >
                <FileSpreadsheet size={15} />
                <span>Export Active Report (.xlsx)</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await loadTollReports();
                await fetchData();
              }}
              style={{
                padding: '7px 12px',
                borderRadius: '6px',
                fontWeight: '600',
                fontSize: '12px',
                background: 'var(--bg-app)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-color)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer'
              }}
              title="Refresh toll transactions and reports"
            >
              <RefreshCw size={13} className={loadingTollReports ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}


      {/* Right-Side Record View Details Drawer (Eye Button) */}
      <RightDetailsDrawer
        open={Boolean(viewingRecord)}
        onClose={() => setViewingRecord(null)}
        title={`${config.title} — Details`}
        subtitle="Clean summary of record fields"
      >
        {viewingRecord && (() => {
          const hiddenKeys = new Set([
            'id', 'companyId', 'subCompanyId', 'driverId', 'managerId', 'helperId',
            'plantId', 'roId', 'vendorId', 'customerId', 'employeeId',
            'createdById', 'createdByUserId', 'createdByRole', 'updatedById',
            'isActive', 'updatedAt', 'deletedAt', '__v', 'password', 'upiScannerPhoto'
          ]);
          const formatLabel = (key) => {
            const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
            return spaced
              .replace(/\bTt\b/gi, 'TT')
              .replace(/\bRo\b/gi, 'RO')
              .replace(/\bKl\b/gi, 'KL')
              .replace(/\bDl\b/gi, 'DL')
              .replace(/\bGst\b/gi, 'GST')
              .replace(/\bPan\b/gi, 'PAN')
              .replace(/\bUpi\b/gi, 'UPI')
              .replace(/\bIfsc\b/gi, 'IFSC')
              .replace(/\bRtkm\b/gi, 'RTKM')
              .replace(/\bHsd\b/gi, 'HSD')
              .replace(/\bId\b/gi, 'ID')
              .replace(/\bNo\b/gi, 'No.')
              .replace(/^./, (c) => c.toUpperCase());
          };
          const primaryTitle =
            viewingRecord.ttNumber ||
            viewingRecord.name ||
            viewingRecord.companyName ||
            viewingRecord.code ||
            viewingRecord.id ||
            'Record';
          const primarySub =
            viewingRecord.companyName && viewingRecord.companyName !== primaryTitle
              ? viewingRecord.companyName
              : viewingRecord.subCompanyName || viewingRecord.role || viewingRecord.designation || '';
          const statusVal = viewingRecord.status || (viewingRecord.isActive === false ? 'Inactive' : viewingRecord.isActive === true ? 'Active' : '');
          const isPositiveStatus = /^(active|approved|passed|completed|paid|verified)$/i.test(String(statusVal));
          const entries = Object.entries(viewingRecord).filter(
            ([k, v]) => !hiddenKeys.has(k) && v !== null && v !== undefined && v !== '' && typeof v !== 'object'
          );

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Clean Summary Header */}
              <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
                paddingBottom: '14px',
                borderBottom: '1px solid var(--border-color)'
              }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                    {String(primaryTitle)}
                  </div>
                  {primarySub && (
                    <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '3px', fontWeight: 500 }}>
                      {String(primarySub)}
                    </div>
                  )}
                </div>
                {statusVal && (
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    whiteSpace: 'nowrap',
                    background: isPositiveStatus ? 'var(--success-light)' : 'var(--warning-light)',
                    color: isPositiveStatus ? 'var(--success)' : 'var(--warning)',
                    border: `1px solid ${isPositiveStatus ? 'var(--success-border)' : 'var(--warning-border)'}`
                  }}>
                    {String(statusVal)}
                  </span>
                )}
              </div>

              {/* Single Clean Grouped Card with Hairline Dividers (Zero Boxy Clutter) */}
              <div style={{
                background: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden'
              }}>
                {entries.map(([k, v], idx) => (
                  <div
                    key={k}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '16px',
                      padding: '11px 16px',
                      borderBottom: idx < entries.length - 1 ? '1px solid var(--border-color)' : 'none',
                      fontSize: '13px'
                    }}
                  >
                    <span style={{ fontWeight: 500, color: 'var(--text-muted)', flexShrink: 0 }}>
                      {formatLabel(k)}
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', textAlign: 'right', wordBreak: 'break-word' }}>
                      {String(v)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </RightDetailsDrawer>

      {/* Right-Side More Details Drawer (Stats Summary) */}
      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title={`${config.title} — More Details`}
        subtitle="Summary metrics"
      >
      {/* Module Stats Summary Row */}
      {config.stats && config.stats.length > 0 && (
        <div className={styles.statsRow} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          {config.stats.map((stat, idx) => (
            <div key={idx} className={styles.statCard}>
              <span className={styles.statLabel}>{stat.label}</span>
              <span className={styles.statValue}>
                {pageId === 'toll-master' && tollReportsData?.summary ? (
                  idx === 0 ? `₹ ${Number(tollReportsData.summary.totalOutflow || 0).toLocaleString('en-IN')}`
                    : idx === 1 ? `${tollReportsData.summary.totalTransactions || 0}`
                      : idx === 2 ? `${tollReportsData.summary.activePlazas || 0}`
                        : `${tollReportsData.summary.duplicateCount || 0}`
                ) : (
                  idx === 0 ? `${tableData.length}` : (tableData.length === 0 ? '0' : stat.value)
                )}
              </span>
            </div>
          ))}
        </div>
      )}
      </RightDetailsDrawer>


      {/* Interactive Company & Sub-Company Fleet Allocation Panel (Per Handwritten Notes 1 & 2) */}
      {pageId === 'company-master' && (
        <div style={{
          background: 'var(--bg-surface)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-color)',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          boxShadow: 'var(--shadow-sm)',
          marginBottom: '20px'
        }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Truck size={18} style={{ color: 'var(--primary)' }} />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: 'var(--text-primary)' }}>
                  Interactive Company Fleet Allocation (IT Master Flow)
                </h3>
              </div>
            </div>
            <button
              type="button"
              className={styles.btnSecondary}
              style={{ fontSize: '12px', padding: '6px 12px' }}
              onClick={() => setIsNewSubModalOpen(true)}
            >
              <Plus size={14} />
              <span>New Sub-Company</span>
            </button>
          </div>

          {/* 1. Working Company Selector Tabs */}
          <div>
            <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', fontWeight: '700', marginBottom: '8px' }}>
              1. Select Working Company:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {companies.map(c => {
                const isSelected = c.id === allocCompanyId;
                const assignedCount = tts.filter(t => t.companyId === c.id).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectAllocCompany(c.id)}
                    style={{
                      padding: '8px 18px',
                      borderRadius: 'var(--radius-md)',
                      border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                      background: isSelected ? 'var(--primary-light)' : 'var(--bg-app)',
                      color: isSelected ? 'var(--primary)' : 'var(--text-primary)',
                      fontWeight: isSelected ? '700' : '600',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '13px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{c.code || c.name}</span>
                    <span style={{
                      background: isSelected ? 'var(--primary)' : 'var(--border-color)',
                      color: isSelected ? '#fff' : 'var(--text-secondary)',
                      borderRadius: '10px',
                      padding: '1px 7px',
                      fontSize: '11px',
                      fontWeight: '700'
                    }}>
                      {assignedCount} ITs
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Sub-Company Selector Chips */}
          <div>
            <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', fontWeight: '700', marginBottom: '8px' }}>
              2. Select Sub-Company (under {companies.find(c => c.id === allocCompanyId)?.name || 'Company'}):
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              {allocSubCompanies.map(sub => {
                const isSelected = sub.id === allocSubCompanyId;
                const subTTCount = tts.filter(t => t.companyId === allocCompanyId && t.subCompanyId === sub.id).length;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setAllocSubCompanyId(sub.id)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                      background: isSelected ? 'var(--primary)' : 'var(--bg-app)',
                      color: isSelected ? '#fff' : 'var(--text-secondary)',
                      fontWeight: isSelected ? '700' : '500',
                      cursor: 'pointer',
                      fontSize: '12.5px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{sub.name}</span>
                    <span style={{
                      background: isSelected ? 'rgba(255,255,255,0.25)' : 'var(--border-color)',
                      color: isSelected ? '#fff' : 'var(--text-muted)',
                      borderRadius: '10px',
                      padding: '1px 6px',
                      fontSize: '10.5px',
                      fontWeight: '700'
                    }}>
                      {subTTCount}
                    </span>
                  </button>
                );
              })}
              {allocSubCompanies.length === 0 && (
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  No sub-companies created for this company yet. Click "+ New Sub-Company" above.
                </span>
              )}
            </div>
          </div>

          {/* 3. Assigned ITs & "+ Choose IT No." Action */}
          <div style={{
            background: 'var(--bg-app)',
            borderRadius: 'var(--radius-md)',
            padding: '14px',
            border: '1px solid var(--border-color)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div>
                <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                  Assigned ITs for: {companies.find(c => c.id === allocCompanyId)?.name || 'Company'} &rarr; {allocSubCompanies.find(s => s.id === allocSubCompanyId)?.name || 'Sub-Company'}
                </strong>
                <span style={{ marginLeft: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  ({tts.filter(t => t.companyId === allocCompanyId && t.subCompanyId === allocSubCompanyId).length} vehicles running)
                </span>
              </div>
              <button
                type="button"
                className={styles.btnPrimary}
                style={{ fontSize: '12px', padding: '6px 14px' }}
                onClick={() => setIsChooseTTModalOpen(true)}
                disabled={!allocCompanyId || !allocSubCompanyId}
                title="Select and assign any IT vehicle to this Company and Sub-Company"
              >
                <Plus size={14} />
                <span>+ Choose IT No.</span>
              </button>
            </div>

            {/* List of Assigned ITs as interactive cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '10px' }}>
              {tts
                .filter(t => t.companyId === allocCompanyId && t.subCompanyId === allocSubCompanyId)
                .map(tt => (
                  <div
                    key={tt.id}
                    onClick={() => setSelectedTTForAction(tt)}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '10px 12px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      transition: 'transform 0.15s ease, border-color 0.15s ease',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--primary)'}
                    onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
                    title="Click to Shift, Mark Sold, or Mark Scrap"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: '700', fontSize: '14px', color: 'var(--primary)' }}>
                        {tt.ttNumber || tt.id}
                      </span>
                      <span className={`${styles.statusBadge} ${tt.status === 'Active' ? styles.badgeActive : tt.status === 'Sold' ? styles.badgeWarning : styles.badgeDanger}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                        {tt.status || 'Active'}
                      </span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      Capacity: <strong>{tt.capacityKL || 20} KL</strong>{tt.wheels ? ` • ${tt.wheels} Wheels` : ''} &bull; {tt.manufacturer || 'Tata'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>Driver: {tt.driverName || 'None'}</span>
                      <span style={{ color: 'var(--primary)', fontWeight: '600' }}>Shift/Action &rarr;</span>
                    </div>
                  </div>
                ))}
              {tts.filter(t => t.companyId === allocCompanyId && t.subCompanyId === allocSubCompanyId).length === 0 && (
                <div style={{ gridColumn: '1 / -1', padding: '18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
                  No IT vehicles currently assigned to this sub-company. Click <strong>"+ Choose IT No."</strong> above to select and link vehicles (e.g. BHU077).
                </div>
              )}
            </div>
          </div>
        </div>
      )}


      {/* Freight Master Specialized Views, Folder Grid, or Standard Table Card */}
      {pageId === 'client-monthly-freight' ? (
        renderFreightMonthlySheetView()
      ) : pageId === 'freight-master' && !activeFreightFolder ? (
        <div className={styles.tableCard} style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FolderOpen size={18} />
              </div>
              <div>
                <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)' }}>
                  Freight Rate Matrix Folders ({freightFolders.length})
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Click any folder to view &amp; manage its capacity and freight rates
                </div>
              </div>
            </div>
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Loading freight rate folders...
            </div>
          ) : freightFolders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-muted)', fontSize: '13px', border: '1px dashed var(--border-color)', borderRadius: '14px' }}>
              No freight rate folders found. Click <strong>+ New Entry</strong> to create a folder with capacity &amp; rate entries.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '14px' }}>
              {freightFolders.map((folder) => (
                <div
                  key={folder.key}
                  onClick={() => {
                    setSelectedFreightFolderKey(folder.key);
                    setCurrentPage(1);
                  }}
                  style={{
                    cursor: 'pointer',
                    borderRadius: '16px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-app)',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    transition: 'transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease',
                    boxShadow: 'var(--shadow-sm)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#2563eb';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FolderOpen size={17} />
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px', background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb', letterSpacing: '0.03em' }}>
                        {folder.company}
                      </span>
                    </div>
                    <span style={{ fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                      {folder.rows.length} {folder.rows.length === 1 ? 'Rate' : 'Rates'}
                    </span>
                  </div>

                  <div>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '4px' }}>
                      {folder.subCompany}
                    </div>
                    <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>
                      {folder.slab} &bull; {folder.routeLabel}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {folder.rows.slice(0, 4).map((r, rIdx) => {
                      const cap = r.capacityKL || r.kl || 20;
                      const rt = Number(r.rate || 0);
                      return (
                        <span
                          key={r.id || rIdx}
                          style={{
                            fontSize: '11px',
                            fontWeight: '700',
                            padding: '3px 8px',
                            borderRadius: '8px',
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)'
                          }}
                        >
                          {cap} KL: ₹{rt}
                        </span>
                      );
                    })}
                    {folder.rows.length > 4 && (
                      <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', padding: '3px 4px' }}>
                        +{folder.rows.length - 4} more
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#2563eb' }}>
                      Open Folder &rarr;
                    </span>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenCreateInFolder(folder);
                        }}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '7px',
                          border: '1px solid rgba(37, 99, 235, 0.35)',
                          background: 'rgba(37, 99, 235, 0.08)',
                          color: '#2563eb',
                          fontSize: '11.5px',
                          fontWeight: '700',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer'
                        }}
                      >
                        <Plus size={12} />
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : pageId === 'toll-master' && tollMasterTab === 'reports' ? (
        renderTollReportsView()
      ) : pageId === 'toll-master' && tollMasterTab === 'claims' ? (
        <div className={styles.tableCard} style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                Actual Toll Spend vs Received by Company (Monthly Claim Reconciliation)
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Enter monthly Actual Toll Spend &amp; Actual Toll Received from Company to track Claimable Difference
              </span>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (isSavingTollClaim) return;
              const spend = Number(tollClaimForm.actualSpend || 0);
              const received = Number(tollClaimForm.actualReceived || 0);
              const diff = spend - received;
              setIsSavingTollClaim(true);
              try {
                const id = `TCL-${Date.now().toString().slice(-6)}`;
                await dbHelper.create('tollCompanyClaims', {
                  id,
                  company: tollClaimForm.company.trim(),
                  month: tollClaimForm.month,
                  actualSpend: spend,
                  actualReceived: received,
                  difference: diff,
                  remarks: tollClaimForm.remarks.trim(),
                  status: diff > 0 ? 'Pending Claim' : 'Settled',
                  createdAt: new Date().toISOString()
                }, id);
                const list = await dbHelper.list('tollCompanyClaims', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
                setTollClaims(list || []);
                setTollClaimForm({ company: '', month: new Date().toISOString().slice(0, 7), actualSpend: '', actualReceived: '', remarks: '' });
              } finally {
                setIsSavingTollClaim(false);
              }
            }}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', background: 'var(--bg-app)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '16px', alignItems: 'end' }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Company *</label>
              <input
                type="text"
                list="tollClaimCompanies"
                required
                value={tollClaimForm.company}
                onChange={(e) => setTollClaimForm((p) => ({ ...p, company: e.target.value }))}
                placeholder="e.g. BPCL / RELIANCE"
                style={{ width: '100%', padding: '7px 10px', borderRadius: '5px', border: '1px solid var(--border-color)', fontSize: '12.5px' }}
              />
              <datalist id="tollClaimCompanies">
                {companies.map((c) => <option key={c.id} value={c.name || c.code} />)}
              </datalist>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Month *</label>
              <input
                type="month"
                required
                value={tollClaimForm.month}
                onChange={(e) => setTollClaimForm((p) => ({ ...p, month: e.target.value }))}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '5px', border: '1px solid var(--border-color)', fontSize: '12.5px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Actual Toll Spend (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={tollClaimForm.actualSpend}
                onChange={(e) => setTollClaimForm((p) => ({ ...p, actualSpend: e.target.value }))}
                placeholder="e.g. 10000"
                style={{ width: '100%', padding: '7px 10px', borderRadius: '5px', border: '1px solid var(--border-color)', fontSize: '12.5px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Actual Received (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={tollClaimForm.actualReceived}
                onChange={(e) => setTollClaimForm((p) => ({ ...p, actualReceived: e.target.value }))}
                placeholder="e.g. 9000"
                style={{ width: '100%', padding: '7px 10px', borderRadius: '5px', border: '1px solid var(--border-color)', fontSize: '12.5px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Difference (Claimable)</label>
              <div style={{ padding: '7px 10px', borderRadius: '5px', background: '#fff7ed', border: '1px solid #fed7aa', fontWeight: 800, color: '#ea580c', fontSize: '13px' }}>
                ₹ {(Number(tollClaimForm.actualSpend || 0) - Number(tollClaimForm.actualReceived || 0)).toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>Remarks</label>
              <input
                type="text"
                value={tollClaimForm.remarks}
                onChange={(e) => setTollClaimForm((p) => ({ ...p, remarks: e.target.value }))}
                placeholder="Optional note"
                style={{ width: '100%', padding: '7px 10px', borderRadius: '5px', border: '1px solid var(--border-color)', fontSize: '12.5px' }}
              />
            </div>
            <button type="submit" className="omlv-btn omlv-btn-primary" disabled={isSavingTollClaim} style={{ height: '34px' }}>
              <Plus size={14} />
              <span>{isSavingTollClaim ? 'Saving...' : 'Add Record'}</span>
            </button>
          </form>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Company</th>
                  <th>Actual Spend (₹)</th>
                  <th>Actual Received (₹)</th>
                  <th>Difference / Claimable (₹)</th>
                  <th>Remarks</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tollClaims.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No monthly toll spend vs received records yet.
                    </td>
                  </tr>
                ) : (
                  tollClaims.map((tc) => {
                    const diff = Number(tc.difference ?? (Number(tc.actualSpend || 0) - Number(tc.actualReceived || 0)));
                    return (
                      <tr key={tc.id}>
                        <td style={{ fontWeight: 700 }}>{tc.month}</td>
                        <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{tc.company}</td>
                        <td>₹ {Number(tc.actualSpend || 0).toLocaleString('en-IN')}</td>
                        <td style={{ color: '#059669', fontWeight: 700 }}>₹ {Number(tc.actualReceived || 0).toLocaleString('en-IN')}</td>
                        <td style={{ fontWeight: 800, color: diff > 0 ? '#dc2626' : '#059669' }}>
                          ₹ {diff.toLocaleString('en-IN')}
                        </td>
                        <td style={{ fontSize: '12px' }}>{tc.remarks || '-'}</td>
                        <td>
                          <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: tc.status === 'Settled' ? '#dcfce7' : tc.status === 'Claimed' ? '#dbeafe' : '#fef3c7', color: tc.status === 'Settled' ? '#166534' : tc.status === 'Claimed' ? '#1d4ed8' : '#92400e' }}>
                            {tc.status || 'Pending Claim'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            {tc.status !== 'Claimed' && tc.status !== 'Settled' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await dbHelper.update('tollCompanyClaims', tc.id, { status: 'Claimed' });
                                  const list = await dbHelper.list('tollCompanyClaims', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
                                  setTollClaims(list || []);
                                }}
                                style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Claim
                              </button>
                            )}
                            {tc.status !== 'Settled' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await dbHelper.update('tollCompanyClaims', tc.id, { status: 'Settled' });
                                  const list = await dbHelper.list('tollCompanyClaims', {}, 'createdAt', 'desc', { silent: true }).catch(() => []);
                                  setTollClaims(list || []);
                                }}
                                style={{ background: '#16a34a', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Settle
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : pageId === 'tt-master' && ttMasterTab === 'transfer-history' ? (
        renderTTTransferHistoryView()
      ) : (
        <div className={styles.tableCard}>
          {pageId === 'account-ledger' && (
            <div style={{ padding: '16px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)' }}>
                    📁 Ledger Files (Click any file to open in Accounts Ledger Master)
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Auto-created from Vendors, Customers, Companies &amp; Banks
                  </div>
                </div>
                <button
                  type="button"
                  className="omlv-btn omlv-btn-primary"
                  onClick={() => { window.location.hash = 'ledger-master'; }}
                  style={{ fontSize: '12px', padding: '6px 12px' }}
                >
                  Open Accounts Ledger &rarr;
                </button>
              </div>
              {tableData.length === 0 ? (
                <div style={{ padding: '16px', textAlign: 'center', background: 'var(--bg-surface)', borderRadius: '6px', border: '1px dashed var(--border-color)', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  No ledger files created yet. Add a Vendor, Customer, or Bank Account to auto-generate its ledger file.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '10px' }}>
                  {tableData.map((led) => (
                    <button
                      key={led.id}
                      type="button"
                      onClick={() => { window.location.hash = 'ledger-master'; }}
                      style={{
                        textAlign: 'left',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        borderTop: '3px solid var(--primary)',
                        borderRadius: '6px',
                        padding: '10px 12px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '13px', color: 'var(--text-primary)' }}>
                        <FolderOpen size={15} color="#ea580c" />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {led.name || led.vendorName || 'Ledger'}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {led.category || led.type || 'General'}
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>
                        Closing: ₹ {Number(led.closingBalance ?? led.openingBalance ?? 0).toLocaleString('en-IN')}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {pageId === 'freight-master' && activeFreightFolder && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '14px 18px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFreightFolderKey(null);
                    setCurrentPage(1);
                  }}
                  className="omlv-btn"
                  style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowLeft size={14} />
                  <span>All Folders</span>
                </button>
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    {activeFreightFolder.company} &bull; {activeFreightFolder.subCompany}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>
                    {activeFreightFolder.slab} &bull; {activeFreightFolder.routeLabel} &bull; {activeFreightFolder.rows.length} Rate(s)
                  </div>
                </div>
              </div>
              {canCreate && (
                <button
                  type="button"
                  className="omlv-btn omlv-btn-primary"
                  style={{ padding: '7px 14px', fontSize: '12.5px' }}
                  onClick={() => handleOpenCreateInFolder(activeFreightFolder)}
                >
                  <Plus size={14} />
                  <span>Add Capacity / Rate</span>
                </button>
              )}
            </div>
          )}
          {/* Dedicated Mobile Cards (Android Native View) */}
          <div className={`${styles.mobileCardsContainer} ${mobileViewMode === 'table' ? styles.hideOnMobile : ''}`}>
            {isLoading ? (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontSize: '12px' }}>
                Loading records...
              </div>
            ) : paginatedData.length > 0 ? (
              paginatedData.map((row, idx) => renderMobileRecordCard(row, idx))
            ) : (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontSize: '12px' }}>
                No records found.
              </div>
            )}
          </div>

          {/* Unified Search, Date Filter & Refresh Bar inside Table Card */}
          <div className={styles.filterBar}>
            <div className={styles.searchBox}>
              <Search size={15} style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search records in table..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {hasDateFields && (
              <DateRangeFilter
                fromDate={filterFromDate}
                toDate={filterToDate}
                onFromChange={setFilterFromDate}
                onToChange={setFilterToDate}
                onClear={() => {
                  setFilterFromDate('');
                  setFilterToDate('');
                }}
              />
            )}

            <div className={styles.filterControls}>
              <div className={styles.viewModeToggle}>
                <button
                  type="button"
                  className={`${styles.viewModeBtn} ${mobileViewMode === 'cards' ? styles.viewModeBtnActive : ''}`}
                  onClick={() => setMobileViewMode('cards')}
                  title="Cards View"
                >
                  <LayoutGrid size={13} />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  className={`${styles.viewModeBtn} ${mobileViewMode === 'table' ? styles.viewModeBtnActive : ''}`}
                  onClick={() => setMobileViewMode('table')}
                  title="Table View"
                >
                  <List size={13} />
                  <span>Table</span>
                </button>
              </div>

              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => {
                  setSearchTerm('');
                  loadData();
                }}
                style={{ padding: '6px 12px', fontSize: '12px' }}
              >
                <RefreshCw size={13} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Full Table View */}
          <div id="mainTableWrapper" className={`${styles.tableWrapper} ${mobileViewMode === 'cards' ? styles.hideOnMobile : ''}`}>
            {(() => {
              const visibleIds = paginatedData.map((r, i) => r?.id || r?.code || r?.sl || r?.no || `__idx_${i}`);
              const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedRowIds.includes(id));
              const toggleSelectAll = () => {
                if (allVisibleSelected) {
                  setSelectedRowIds(prev => prev.filter(id => !visibleIds.includes(id)));
                } else {
                  setSelectedRowIds(prev => Array.from(new Set([...prev, ...visibleIds])));
                }
              };
              const toggleSelectRow = (rid) => {
                setSelectedRowIds(prev => prev.includes(rid) ? prev.filter(id => id !== rid) : [...prev, rid]);
              };
              const rawCols = pageId === 'employee-master' ? getEmployeeTableColumns(employeeTab) : config.columns;
              const hasActionsCol = rawCols.some((c) => String(c).toLowerCase() === 'actions');
              const dataOnlyCols = rawCols.filter((c) => String(c).toLowerCase() !== 'actions');
              const activeCols = rawCols.length > 6
                ? [...dataOnlyCols.slice(0, hasActionsCol ? 5 : 6), ...(hasActionsCol ? ['Actions'] : [])]
                : rawCols;

              return (
                <table className={styles.table} data-omlv-capped={rawCols.length > 6 ? 'true' : undefined}>
                  <thead>
                    <tr>
                      <th style={{ width: '38px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          title="Select All on this page"
                          style={{ width: '15px', height: '15px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                        />
                      </th>
                      {activeCols.map((col, idx) => (
                        <th key={idx}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <TableLoaderRow colSpan={activeCols.length + 1} message="Loading records from database..." />
                    ) : paginatedData.length > 0 ? (
                      paginatedData.map((row, rowIdx) => {
                        const rowSelectId = row?.id || row?.code || row?.sl || row?.no || `__idx_${rowIdx}`;
                        const isRowSelected = selectedRowIds.includes(rowSelectId);
                        return (
                          <tr key={row.id || rowIdx} style={isRowSelected ? { background: '#eff6ff' } : undefined}>
                            <td style={{ width: '38px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={isRowSelected}
                                onChange={() => toggleSelectRow(rowSelectId)}
                                style={{ width: '15px', height: '15px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                              />
                            </td>
                            {/* Company Master */}
                            {pageId === 'company-master' && (
                              <>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.code}</td>
                                <td style={{ fontWeight: '600' }}>{row.name}</td>
                                <td>
                                  <span style={{ background: 'var(--bg-surface-muted)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '3px 9px', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                    {row.companyType || row.typeOfCompany || row.type || 'Private Limited'}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {allSubCompanies
                                      .filter(s => s.companyId === row.id)
                                      .map(s => (
                                        <span key={s.id} style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '2px 8px', fontSize: '11px', fontWeight: '600' }}>
                                          {s.name}
                                        </span>
                                      ))}
                                    {allSubCompanies.filter(s => s.companyId === row.id).length === 0 && (
                                      <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{row.subCompanies || 'Pradeep, HCCL, Manyebari'}</span>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <span className={`${styles.statusBadge} ${row.isActive !== false ? styles.badgeActive : styles.badgeDanger}`}>
                                    {row.isActive !== false ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit Company', 'Deactivate')}
                                </td>
                              </>
                            )}

                            {/* TT Master */}
                            {pageId === 'tt-master' && (
                              <>
                                <td style={{ fontWeight: '700' }}>{row.ttNumber || row.ttNo || row.id}</td>
                                <td>
                                  <strong style={{ color: 'var(--primary)' }}>{row.companyName || row.company || 'Unassigned'}</strong>
                                </td>
                                <td>
                                  <code style={{ fontWeight: '700', color: '#475569', background: '#f1f5f9', padding: '2px 7px', borderRadius: '5px', fontSize: '11.5px' }}>
                                    {row.companyCode || companies.find(c => c.id === row.companyId || (row.companyName && c.name?.toLowerCase() === row.companyName.toLowerCase()))?.code || '-'}
                                  </code>
                                </td>
                                <td>{row.subCompanyName || row.subCompany || '-'}</td>
                                <td><strong>{row.driverName || row.driver || '-'}</strong></td>
                                <td>{row.managerName || row.manager || '-'}</td>
                                <td>
                                  {row.capacityKL
                                    ? `${row.capacityKL} KL`
                                    : (row.capacity
                                      ? (String(row.capacity).toLowerCase().includes('kl') ? row.capacity : `${row.capacity} KL`)
                                      : '20 KL')}
                                </td>
                                <td>
                                  {row.wheels !== undefined && row.wheels !== null && row.wheels !== ''
                                    ? (String(row.wheels).toLowerCase().includes('wheel') ? row.wheels : `${row.wheels} Wheels`)
                                    : (row.noOfWheels ? (String(row.noOfWheels).toLowerCase().includes('wheel') ? row.noOfWheels : `${row.noOfWheels} Wheels`) : '-')}
                                </td>
                                <td><code>{row.engineNo || '-'}</code></td>
                                <td><code style={{ fontSize: '11.5px' }}>{row.chassisNo || row.chassis || '-'}</code></td>
                                <td>{row.manufacturer || 'Tata / Ashok Leyland'}</td>
                                <td>
                                  <span className={`${styles.statusBadge} ${row.status === 'Active' ? styles.badgeActive : row.status === 'Sold' ? styles.badgeWarning : styles.badgeDanger}`}>
                                    {row.status || 'Active'}
                                  </span>
                                </td>
                                <td style={{ fontWeight: '600', color: 'var(--primary)' }}>
                                  {row.mileage !== undefined && row.mileage !== null && row.mileage !== '' ? `${row.mileage} km/l` : '-'}
                                </td>
                                <td>
                                  {renderRowActions(
                                    row,
                                    'Edit TT Record',
                                    'Deactivate',
                                    <button
                                      type="button"
                                      className={styles.btnSecondary}
                                      style={{ padding: '3px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                      onClick={() => setSelectedTTForAction(row)}
                                      title="Lifecycle: Shift location, mark sold, mark scrap"
                                    >
                                      <Truck size={12} />
                                      <span>Lifecycle</span>
                                    </button>
                                  )}
                                </td>
                              </>
                            )}

                            {/* Plant Master */}
                            {pageId === 'plant-master' && (
                              <>
                                <td style={{ fontWeight: '600' }}>{row.companyName || 'OMLV'}</td>
                                <td style={{ fontWeight: '500' }}>{row.subCompanyName || 'HCCL'}</td>
                                <td><code style={{ background: 'var(--bg-app)', padding: '2px 6px', borderRadius: '4px', fontWeight: '600' }}>{row.plantCode}</code></td>
                                <td>{row.location || 'Terminal Area'}</td>
                                <td>
                                  <span className={`${styles.statusBadge} ${row.isActive !== false ? styles.badgeActive : styles.badgeDanger}`}>
                                    {row.isActive !== false ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit Plant', 'Deactivate')}
                                </td>
                              </>
                            )}

                            {/* Depo Master (Reliance) */}
                            {pageId === 'depo-master' && (
                              <>
                                <td style={{ fontWeight: '600' }}>{rowIdx + 1}</td>
                                <td style={{ fontWeight: '700', color: 'var(--text-primary)' }}>{row.fromDepo}</td>
                                <td style={{ fontWeight: '700', color: '#2563eb' }}>{row.toDepo}</td>
                                <td style={{ fontWeight: '800', color: '#059669' }}>{row.rtkm} km</td>
                                <td>
                                  <span style={{ padding: '2px 7px', borderRadius: '4px', background: 'rgba(236, 72, 153, 0.12)', color: '#db2777', fontWeight: '800', fontSize: '11px' }}>
                                    RELIANCE
                                  </span>
                                </td>
                                <td>
                                  <span className={`${styles.statusBadge} ${row.isActive !== false ? styles.badgeActive : styles.badgeDanger}`}>
                                    {row.isActive !== false ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit Depo Route', 'Deactivate')}
                                </td>
                              </>
                            )}

                            {/* RO Master */}
                            {pageId === 'ro-master' && (
                              <>
                                <td style={{ fontWeight: '700' }}><code style={{ background: 'var(--bg-app)', padding: '2px 6px', borderRadius: '4px' }}>{row.roCode}</code></td>
                                <td style={{ fontWeight: '600' }}>{row.roName}</td>
                                <td style={{ fontWeight: '600', color: 'var(--primary)' }}>
                                  {row.depoName || row.plantName || row.plantOrDepo || row.plantId || '-'}
                                </td>
                                <td>{row.address || row.location || '-'}</td>
                                <td style={{ fontWeight: '700', color: '#059669' }}>{row.rtkm ? `${row.rtkm} km` : '-'}</td>
                                <td>{row.mobile || '-'}</td>
                                <td>
                                  {renderRowActions(row, 'Edit Retail Outlet', 'Delete')}
                                </td>
                              </>
                            )}

                            {/* RO Master (Reliance) */}
                            {pageId === 'reliance-ro-master' && (
                              <>
                                <td style={{ fontWeight: '600' }}>{rowIdx + 1}</td>
                                <td style={{ fontWeight: '700' }}>{row.roName}</td>
                                <td style={{ fontWeight: '600', color: 'var(--primary)' }}>
                                  {row.depoName || row.depo || '-'}
                                </td>
                                <td>{row.address || row.location || '-'}</td>
                                <td style={{ fontWeight: '800', color: '#059669' }}>{row.rtkm ? `${row.rtkm} km` : '-'}</td>
                                <td>
                                  {renderRowActions(row, 'Edit Reliance RO', 'Delete')}
                                </td>
                              </>
                            )}

                            {/* Employee Master (Separated Role Tabs & Aligned Columns) */}
                            {pageId === 'employee-master' && (() => {
                              const matchedDriverTT = (tts || []).find(t =>
                                t.isActive !== false && (
                                  (t.driverId && t.driverId === row.id) ||
                                  (t.driverName && row.name && t.driverName.trim().toLowerCase() === row.name.trim().toLowerCase())
                                )
                              );
                              const assignedTTNo = matchedDriverTT?.ttNumber || (employeeTab === 'Helper' ? row.ttNumber : '') || '';
                              const isDriverAssigned = Boolean(matchedDriverTT?.ttNumber);
                              const managedTTs = (tts || []).filter(t =>
                                t.isActive !== false && (
                                  (t.managerId && t.managerId === row.id) ||
                                  (t.managerName && row.name && t.managerName.trim().toLowerCase() === row.name.trim().toLowerCase())
                                )
                              );
                              const bankInfo = row.bankName
                                ? `${row.bankName}${row.accountNumber ? ` (${row.accountNumber})` : ''}${row.ifscCode ? ` · ${row.ifscCode}` : ''}`
                                : (row.accountNumber ? `${row.accountNumber}${row.ifscCode ? ` · ${row.ifscCode}` : ''}` : '-');
                              const addrInfo = row.address
                                ? `${row.address}${row.pinCode ? ` - ${row.pinCode}` : ''}`
                                : (row.pinCode || '-');
                              const outstandingVal = Number(row.outstanding || 0);

                              return (
                                <>
                                  <td style={{ textAlign: 'center' }}>
                                    {row.photoUrl ? (
                                      <img src={row.photoUrl} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }} />
                                    ) : (
                                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--primary-light)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: 'var(--primary)' }}>
                                        {row.name ? row.name.slice(0, 1).toUpperCase() : 'E'}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ fontWeight: '700' }}>{row.name}</td>

                                  {employeeTab === 'Driver' && (
                                    <>
                                      <td><code style={{ fontFamily: 'monospace', fontWeight: '600' }}>{row.dlNo || '-'}</code></td>
                                      <td>
                                        <span style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          padding: '3px 10px',
                                          borderRadius: '12px',
                                          fontSize: '11px',
                                          fontWeight: '700',
                                          background: isDriverAssigned ? '#dcfce7' : '#f1f5f9',
                                          color: isDriverAssigned ? '#15803d' : '#64748b',
                                          border: isDriverAssigned ? '1px solid #86efac' : '1px solid #cbd5e1'
                                        }}>
                                          {isDriverAssigned ? 'Assigned' : 'Unassigned'}
                                        </span>
                                      </td>
                                      <td>
                                        {assignedTTNo ? (
                                          <span style={{ fontWeight: '800', color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '3px 9px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}>
                                            <Truck size={12} />
                                            {assignedTTNo}
                                          </span>
                                        ) : (
                                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                                        )}
                                      </td>
                                    </>
                                  )}

                                  {employeeTab === 'Manager' && (
                                    <>
                                      <td><strong>{row.plNo || '-'}</strong></td>
                                      <td>
                                        {managedTTs.length > 0 ? (
                                          <span style={{ fontWeight: '700', color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', padding: '3px 9px', borderRadius: '6px', fontSize: '11.5px' }}>
                                            {managedTTs.length} TT{managedTTs.length > 1 ? 's' : ''} ({managedTTs.map(t => t.ttNumber).join(', ')})
                                          </span>
                                        ) : (
                                          <span style={{ color: 'var(--text-muted)' }}>0 TTs</span>
                                        )}
                                      </td>
                                    </>
                                  )}

                                  {employeeTab === 'Helper' && (
                                    <td>
                                      {assignedTTNo ? (
                                        <span style={{ fontWeight: '700', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                          <Truck size={12} />
                                          {assignedTTNo}
                                        </span>
                                      ) : (
                                        <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                                      )}
                                    </td>
                                  )}

                                  {employeeTab === 'Employee' && (
                                    <td><strong>{row.plNo || '-'}</strong></td>
                                  )}

                                  <td>{row.mobile || '-'}</td>
                                  <td>{bankInfo}</td>
                                  <td>{addrInfo}</td>
                                  <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      {row.upiScannerPhoto && (
                                        <a href={row.upiScannerPhoto} target="_blank" rel="noreferrer" title="View UPI Scanner QR">
                                          <img
                                            src={row.upiScannerPhoto}
                                            alt="UPI QR"
                                            style={{ width: '28px', height: '28px', borderRadius: '4px', objectFit: 'cover', border: '1px solid var(--border-color)' }}
                                          />
                                        </a>
                                      )}
                                      <span>{row.scannerUPI || (row.upiScannerPhoto ? 'QR Uploaded' : '-')}</span>
                                    </div>
                                  </td>
                                  <td style={{ fontWeight: '700', color: outstandingVal > 0 ? '#dc2626' : 'var(--text-secondary)' }}>
                                    ₹ {outstandingVal.toLocaleString('en-IN')}
                                  </td>
                                  <td>
                                    {renderRowActions(row, `Edit ${employeeTab}`, 'Delete')}
                                  </td>
                                </>
                              );
                            })()}

                            {/* Customer Master */}
                            {pageId === 'customer-master' && (
                              <>
                                <td style={{ fontWeight: '700' }}>{row.name}</td>
                                <td>{row.address}</td>
                                <td><code style={{ fontFamily: 'monospace', fontWeight: '600' }}>{row.gstn || '-'}</code></td>
                                <td>{row.mobile || '-'}</td>
                                <td>{row.bankName ? `${row.bankName} (${row.accountNo || ''})` : '-'}</td>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.openBal ? (typeof row.openBal === 'number' ? `₹ ${row.openBal.toLocaleString('en-IN')}` : row.openBal) : '₹ 0'}</td>
                                <td>
                                  {renderRowActions(row, 'Edit Customer', 'Deactivate')}
                                </td>
                              </>
                            )}

                            {/* Toll Master */}
                            {(pageId === 'toll-master' || pageId === 'tt-loading-report') && (
                              <>
                                <td>{formatCellValue(row.dateTime || row.transactionDate || row.date, '18-Sep-2026 14:22')}</td>
                                <td style={{ fontWeight: '700' }}>{formatCellValue(row.ttNumber || row.ttId, 'BHU077')}</td>
                                <td style={{ fontWeight: '600' }}>{formatCellValue(row.description || row.plazaName || row.plaza, 'Panikoili Toll Plaza')}</td>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>
                                  {row.debitAmount !== undefined && row.debitAmount !== null
                                    ? `₹ ${Number(row.debitAmount).toFixed(2)}`
                                    : (row.amount ? (typeof row.amount === 'number' ? `₹ ${row.amount.toFixed(2)}` : row.amount) : '₹ 385.00')}
                                </td>
                                <td>
                                  {row.status === 'Refund Claimed' ? (
                                    <span style={{ background: '#e0e7ff', color: '#3730a3', border: '1px solid #c7d2fe', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
                                      Refund Claimed
                                    </span>
                                  ) : row.isDuplicate ? (
                                    <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }} title={row.duplicateReason || 'Anomaly detected'}>
                                      Flagged Anomaly
                                    </span>
                                  ) : (
                                    <span className={`${styles.statusBadge} ${styles.badgeActive}`}>Debited</span>
                                  )}
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit Toll Transaction', 'Deactivate')}
                                </td>
                              </>
                            )}

                            {/* Vendor Master (Document Spec: 6 Categories, Additional Fields & Pump Specifics) */}
                            {pageId === 'vendor-master' && (
                              <>
                                <td>
                                  <span style={{
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    background: '#eff6ff',
                                    color: '#1d4ed8',
                                    fontWeight: '800',
                                    fontSize: '11.5px',
                                    border: '1px solid #bfdbfe'
                                  }}>
                                    {row.vendorId || row.code || `VND-${String(row.id || '').slice(-3) || '001'}`}
                                  </span>
                                </td>
                                <td>
                                  <code style={{ fontWeight: '700', color: 'var(--text-secondary)', fontSize: '11.5px' }}>
                                    {row.code || row.vendorCode || '-'}
                                  </code>
                                </td>
                                <td>
                                  <div style={{ fontWeight: '700', color: 'var(--text-primary)' }}>{row.name}</div>
                                  {row.nickname && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{row.nickname}</div>}
                                </td>
                                <td>
                                  <span style={{
                                    padding: '3px 8px',
                                    borderRadius: '12px',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    background: (row.vendorCategory || row.vendorType || '').includes('Pump') ? '#dbeafe'
                                      : (row.vendorCategory || row.vendorType || '').includes('Maintenance') ? '#fef3c7'
                                        : (row.vendorCategory || row.vendorType || '').includes('Tyre') ? '#f3e8ff'
                                          : (row.vendorCategory || row.vendorType || '').includes('BATTERY') ? '#ffedd5'
                                            : (row.vendorCategory || row.vendorType || '').includes('Toll') ? '#e0f2fe'
                                              : '#f1f5f9',
                                    color: (row.vendorCategory || row.vendorType || '').includes('Pump') ? '#1e40af'
                                      : (row.vendorCategory || row.vendorType || '').includes('Maintenance') ? '#92400e'
                                        : (row.vendorCategory || row.vendorType || '').includes('Tyre') ? '#6b21a8'
                                          : (row.vendorCategory || row.vendorType || '').includes('BATTERY') ? '#9a3412'
                                            : (row.vendorCategory || row.vendorType || '').includes('Toll') ? '#075985'
                                              : '#475569'
                                  }}>
                                    {row.vendorCategory || row.vendorType || 'Maintenance Vendor'}
                                  </span>
                                </td>
                                <td>{row.mobile || row.contactNumber || '-'}</td>
                                <td style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.address}>
                                  {row.address || '-'}
                                </td>
                                <td style={{ fontWeight: '700', color: 'var(--text-primary)' }}>
                                  ₹ {Number(row.openingBalance || 0).toLocaleString('en-IN')}
                                </td>
                                <td>
                                  <span style={{ fontSize: '11px', padding: '2px 7px', borderRadius: '10px', background: 'var(--bg-app)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontWeight: '600' }}>
                                    {row.paymentTerms || '30 Days Credit'}
                                  </span>
                                </td>
                                <td>
                                  <span className={row.status === 'Inactive' ? styles.badgeInactive : styles.badgeActive}>
                                    {row.status || 'Active'}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    {((row.vendorCategory || '').includes('Pump') || (row.vendorType || '').includes('PUMP')) && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenPumpModal(row)}
                                        className={styles.btnSecondary}
                                        style={{ padding: '3px 8px', fontSize: '11px', color: '#0284c7', borderColor: '#38bdf8', display: 'flex', alignItems: 'center', gap: '4px' }}
                                        title="View Pump Details, HSD Purchase History & TT Analysis"
                                      >
                                        <Fuel size={12} />
                                        <span>HSD Intel</span>
                                      </button>
                                    )}
                                    {renderRowActions(row, 'Edit Vendor', 'Deactivate')}
                                  </div>
                                </td>
                              </>
                            )}

                            {/* Ledger Master (Section 8: Categorized into Garage, Spare, Battery, Tyre, Driver, TT, Salary, Customer, Company, Bank/Cash, Other) */}
                            {pageId === 'account-ledger' && (
                              <>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>
                                  <div>{row.name}</div>
                                  {row.nickname && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{row.nickname}</div>}
                                </td>
                                <td>
                                  <span style={{
                                    padding: '3px 8px',
                                    borderRadius: '12px',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    background: '#e0f2fe',
                                    color: '#0369a1'
                                  }}>
                                    {row.category || 'OTHER'}
                                  </span>
                                </td>
                                <td style={{ fontWeight: '600' }}>₹ {Number(row.openingBalance || row.openBal || 0).toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '600', color: '#64748b' }}>₹ {Number(row.purchase || 0).toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '600', color: '#059669' }}>₹ {Number(row.payment || 0).toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '700', color: '#dc2626' }}>₹ {Number(row.debit || 0).toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '700', color: '#16a34a' }}>₹ {Number(row.credit || 0).toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '800', color: (Number(row.closingBalance !== undefined ? row.closingBalance : (Number(row.openingBalance || 0) + Number(row.debit || 0) - Number(row.credit || 0)))) >= 0 ? '#15803d' : '#dc2626' }}>
                                  ₹ {Number(row.closingBalance !== undefined ? row.closingBalance : (Number(row.openingBalance || 0) + Number(row.debit || 0) - Number(row.credit || 0))).toLocaleString('en-IN')}
                                </td>
                                <td>
                                  {renderRowActions(
                                    row,
                                    'Edit Ledger Record',
                                    'Deactivate',
                                    <button type="button" className={styles.actionIconBtn} title="View Ledger Statement">
                                      <Eye size={15} />
                                    </button>
                                  )}
                                </td>
                              </>
                            )}

                            {/* Freight Master */}
                            {pageId === 'freight-master' && (
                              <>
                                <td>{rowIdx + 1}</td>
                                <td style={{ fontWeight: '700' }}>{row.companyName}</td>
                                <td style={{ fontWeight: '600' }}>
                                  <span className={styles.statusBadge} style={{ background: 'var(--bg-main)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
                                    {row.subCompanyName}
                                  </span>
                                </td>
                                <td>
                                  {row.subCompanyName?.toUpperCase().includes('KCCL') ? (
                                    <div>
                                      <span className={`${styles.statusBadge} ${styles.badgeActive}`} style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe', fontWeight: '600' }}>
                                        {row.routeFrom || 'KCCL'} ➔ {row.routeTo || 'ANY PLACE'}
                                      </span>
                                    </div>
                                  ) : (
                                    <>
                                      <span className={`${styles.statusBadge} ${row.distanceSlab === 'BELOW 30KM' ? styles.badgeWarning : styles.badgeActive}`}>
                                        {row.distanceSlab || 'ABOVE 30KM'}
                                      </span>
                                      {row.rtkm && row.distanceSlab !== 'BELOW 30KM' ? (
                                        <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                                          RTKM: {row.rtkm}
                                        </span>
                                      ) : null}
                                    </>
                                  )}
                                </td>
                                <td>{row.capacityKL ? `${row.capacityKL} KL` : 'All KL'}</td>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>
                                  {row.rate !== null && row.rate !== undefined && row.rate !== '' ? (
                                    row.subCompanyName?.toUpperCase().includes('KCCL') || row.distanceSlab === 'BELOW 30KM'
                                      ? `₹ ${Number(row.rate).toFixed(4)} / KL`
                                      : `₹ ${Number(row.rate).toFixed(4)} / KL / KM`
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)' }}>Not configured</span>
                                  )}
                                </td>
                                <td style={{ fontWeight: '700', color: '#059669' }}>
                                  {row.freightAmount ? `₹ ${Number(row.freightAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit Freight Rate', 'Deactivate')}
                                </td>
                              </>
                            )}

                            {/* Reliance Freight Master */}
                            {pageId === 'reliance-freight-master' && (
                              <>
                                <td>{rowIdx + 1}</td>
                                <td>
                                  <div style={{ fontWeight: '700', color: '#db2777' }}>{row.company || row.companyName || 'OMT'}</div>
                                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                                    {row.subCompany || row.subCompanyName || 'Reliance'}
                                  </div>
                                </td>
                                <td>
                                  <span style={{
                                    padding: '3px 8px',
                                    borderRadius: '6px',
                                    background: (row.distanceSlab || '').toUpperCase().includes('BELOW') ? '#fef3c7' : '#dbeafe',
                                    color: (row.distanceSlab || '').toUpperCase().includes('BELOW') ? '#92400e' : '#1e40af',
                                    fontSize: '11px',
                                    fontWeight: '800'
                                  }}>
                                    {row.distanceSlab || 'ABOVE 60KM'}
                                  </span>
                                </td>
                                <td style={{ fontWeight: '700' }}>
                                  {row.routeFrom || '—'} &rarr; <span style={{ color: (row.routeTo || '').toUpperCase() === 'ANYWHERE' ? '#059669' : 'var(--primary)' }}>{row.routeTo || '—'}</span>
                                </td>
                                <td style={{ fontWeight: '700' }}>{row.capacity || row.capacityKL || 20} KL</td>
                                <td style={{ fontWeight: '800', color: '#2563eb' }}>₹ {Number(row.rate || 0).toFixed(4)}</td>
                                <td>
                                  <code style={{ fontSize: '11px', fontWeight: '700', background: 'var(--bg-app)', padding: '2px 7px', borderRadius: '4px' }}>
                                    {row.formulaType === 'RATE_X_KL' ? 'RATE × KL' : 'RATE × KL × RTKM'}
                                  </code>
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit Reliance Rate', 'Delete')}
                                </td>
                              </>
                            )}

                            {/* User Management (create-user & user-screen-access) */}
                            {isUserPage && (
                              <>
                                <td>{rowIdx + 1}</td>
                                <td style={{ fontWeight: '700' }}>{row.name}</td>
                                <td><code style={{ fontSize: '12px', fontWeight: '600' }}>{row.userId}</code></td>
                                <td>
                                  <span className={`${styles.statusBadge} ${styles.badgeActive}`}>
                                    {row.role}
                                  </span>
                                </td>
                                <td>
                                  {row.role === 'Super Administrator' || row.isSuperAdmin ? (
                                    <span className={styles.statusBadge} style={{ background: 'var(--primary-light)', color: 'var(--primary)', fontWeight: '600' }}>
                                      Full CRUD All Modules ({SOFTWARE_SCREENS.length})
                                    </span>
                                  ) : (
                                    (() => {
                                      const normPerms = userService.normalizeUserPermissions(row.permissions, row.role);
                                      const accessibleScreens = SOFTWARE_SCREENS.filter(s => normPerms[s.id]?.read);
                                      const count = accessibleScreens.length;
                                      let createCount = 0;
                                      let updateCount = 0;
                                      let deleteCount = 0;
                                      SOFTWARE_SCREENS.forEach(s => {
                                        const p = normPerms[s.id];
                                        if (p?.create) createCount++;
                                        if (p?.update) updateCount++;
                                        if (p?.delete) deleteCount++;
                                      });
                                      return (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                          <span className={styles.statusBadge} style={{ background: 'var(--bg-main)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', fontWeight: '600' }}>
                                            {count} / {SOFTWARE_SCREENS.length} Modules Accessible
                                          </span>
                                          <div style={{ display: 'flex', gap: '4px', fontSize: '10.5px' }}>
                                            <span style={{ color: '#0284c7', background: '#e0f2fe', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }} title="Read / View">R:{count}</span>
                                            <span style={{ color: '#16a34a', background: '#dcfce7', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }} title="Create / Add">C:{createCount}</span>
                                            <span style={{ color: '#ca8a04', background: '#fef9c3', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }} title="Edit / Update">U:{updateCount}</span>
                                            <span style={{ color: '#dc2626', background: '#fee2e2', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }} title="Delete / Deactivate">D:{deleteCount}</span>
                                          </div>
                                        </div>
                                      );
                                    })()
                                  )}
                                </td>
                                <td>
                                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                    {row.lastLogin || 'Never'}
                                  </span>
                                </td>
                                <td>
                                  <span className={`${styles.statusBadge} ${row.isActive !== false && row.status !== 'Inactive' ? styles.badgeActive : styles.badgeDanger}`}>
                                    {row.status || 'Active'}
                                  </span>
                                </td>
                                <td>
                                  {renderRowActions(row, 'Edit User & Access', row.isActive !== false && row.status !== 'Inactive' ? 'Deactivate User' : 'Activate User')}
                                </td>
                              </>
                            )}

                            {pageId === 'salary-master' && (() => {
                              const kind = getSalaryMethodKind(row.method);
                              const ttListVal = Array.isArray(row.ttNos) && row.ttNos.length > 0
                                ? row.ttNos
                                : String(row.ttNo || '').split(',').map(s => s.trim()).filter(Boolean);
                              return (
                                <>
                                  <td style={{ fontWeight: '700' }}>{row.ruleCode || row.id || '—'}</td>
                                  <td>
                                    {ttListVal.length === 0 ? '—' : ttListVal.includes('ALL VEHICLES') ? (
                                      <span className={`${styles.statusBadge} ${styles.badgeActive}`}>ALL VEHICLES</span>
                                    ) : (
                                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '240px' }}>
                                        {ttListVal.map((ttNum) => (
                                          <span
                                            key={ttNum}
                                            style={{
                                              fontSize: '11px',
                                              fontWeight: '700',
                                              padding: '2px 7px',
                                              borderRadius: '4px',
                                              background: '#eff6ff',
                                              color: '#1d4ed8',
                                              border: '1px solid #bfdbfe'
                                            }}
                                          >
                                            {ttNum}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </td>
                                  <td><strong>{row.freightLink || '—'}</strong></td>
                                  <td>
                                    <span className={styles.statusBadge} style={{ background: '#f1f5f9', color: '#334155' }}>
                                      {row.method || 'Fixed + Per Trip (BPCL/KCCL)'}
                                    </span>
                                  </td>
                                  <td style={{ fontWeight: '700', color: '#0f766e' }}>
                                    {kind === 'consolidated'
                                      ? `${row.freightPercent || 10}% of Freight`
                                      : kind === 'km'
                                        ? `₹ ${Number(row.rate || 0).toLocaleString('en-IN')} / km`
                                        : `₹ ${Number(row.rate || 0).toLocaleString('en-IN')} / trip`}
                                  </td>
                                  <td>
                                    {kind === 'fixed_trip' && Number(row.fixedAmt) > 0
                                      ? `₹ ${Number(row.fixedAmt).toLocaleString('en-IN')}`
                                      : '—'}
                                  </td>
                                  <td>
                                    {kind === 'km' && Number(row.helperAmt) > 0
                                      ? `₹ ${Number(row.helperAmt).toLocaleString('en-IN')}`
                                      : '—'}
                                  </td>
                                  <td>
                                    {renderRowActions(row, 'Edit Salary Rule', 'Delete Salary Rule')}
                                  </td>
                                </>
                              );
                            })()}

                            {/* Generic fallback for any other page */}
                            {!['company-master', 'tt-master', 'plant-master', 'depo-master', 'ro-master', 'reliance-ro-master', 'employee-master', 'customer-master', 'vendor-master', 'account-ledger', 'freight-master', 'reliance-freight-master', 'toll-master', 'tt-loading-report', 'salary-master', 'create-user', 'user-screen-access'].includes(pageId) && (
                              <>
                                {(() => {
                                  const rawCols = config.columns;
                                  const hasActionsCol = rawCols.some((c) => String(c).toLowerCase() === 'actions');
                                  const dataOnlyCols = rawCols.filter((c) => String(c).toLowerCase() !== 'actions');
                                  const compactCols = rawCols.length > 6
                                    ? [...dataOnlyCols.slice(0, hasActionsCol ? 5 : 6), ...(hasActionsCol ? ['Actions'] : [])]
                                    : rawCols;
                                  return compactCols;
                                })().map((colName, colIdx) => {
                                  if (colName.toLowerCase().includes('action')) {
                                    return (
                                      <td key={colIdx}>
                                        {renderRowActions(
                                          row,
                                          'Edit Entry',
                                          'Deactivate / Delete',
                                          <button
                                            type="button"
                                            className={styles.actionIconBtn}
                                            title="View Details"
                                            onClick={() => setViewingRecord(row)}
                                          >
                                            <Eye size={15} />
                                          </button>
                                        )}
                                      </td>
                                    );
                                  }

                                  const rawVal = resolveCellForColumn(colName, row, colIdx, config.columns);
                                  const val = formatCellValue(rawVal);
                                  const isStatus = colName.toLowerCase().includes('status');

                                  return (
                                    <td key={colIdx} style={colIdx === 0 ? { fontWeight: '700' } : {}}>
                                      {isStatus || (typeof val === 'string' && (val === 'Active' || val === 'Approved' || val === 'Passed' || val === 'Delivered')) ? (
                                        <span className={`${styles.statusBadge} ${val === 'Inactive' || val === 'Rejected' ? styles.badgeDanger : styles.badgeActive}`}>
                                          {val || 'Active'}
                                        </span>
                                      ) : typeof val === 'string' && (val.includes('Warning') || val.includes('Due') || val.includes('Pending') || val.includes('Maintenance')) ? (
                                        <span className={`${styles.statusBadge} ${styles.badgeWarning}`}>{val}</span>
                                      ) : (
                                        val
                                      )}
                                    </td>
                                  );
                                })}
                              </>
                            )}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={activeCols.length + 1} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                          No matching records found. Click "+ New Entry" to add one.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              );
            })()}
          </div>

          {/* Table Pagination Footer */}
          <div className={styles.tableFooter}>
            <div className={styles.footerLeft}>
              <span className={styles.entriesText}>
                Showing <strong>{totalEntries === 0 ? 0 : startIndex + 1}</strong> to <strong>{endIndex}</strong> of <strong>{totalEntries}</strong> entries
              </span>
              <div className={styles.pageSizeControl}>
                <label htmlFor="pageSizeSelect" className={styles.pageSizeLabel}>Rows per page:</label>
                <select
                  id="pageSizeSelect"
                  className={styles.pageSizeSelect}
                  value={pageSize}
                  onChange={(e) => handlePageSizeChange(e.target.value)}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            {totalPages > 1 && (
              <div className={styles.paginationButtons}>
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => handlePageChange(1)}
                  disabled={validCurrentPage === 1}
                  title="First Page"
                >
                  &laquo; First
                </button>
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => handlePageChange(validCurrentPage - 1)}
                  disabled={validCurrentPage === 1}
                  title="Previous Page"
                >
                  &larr; Prev
                </button>

                {getPageNumbers().map((p, idx) => (
                  p === '...' ? (
                    <span key={`dots-${idx}`} className={styles.pageDots}>...</span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      className={`${styles.pageBtn} ${validCurrentPage === p ? styles.pageBtnActive : ''}`}
                      onClick={() => handlePageChange(p)}
                    >
                      {p}
                    </button>
                  )
                ))}

                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => handlePageChange(validCurrentPage + 1)}
                  disabled={validCurrentPage === totalPages}
                  title="Next Page"
                >
                  Next &rarr;
                </button>
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => handlePageChange(totalPages)}
                  disabled={validCurrentPage === totalPages}
                  title="Last Page"
                >
                  Last &raquo;
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dynamic Create Modal Form */}
      {isCreateModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={isUserPage ? { maxWidth: '880px' } : undefined}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>
                {editingRecord ? `Edit Entry — ${config.title}` : `New Entry — ${config.title}`}
              </h2>
              <button
                type="button"
                className={styles.modalClose}
                onClick={handleCloseModal}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              <div className={styles.modalBody}>
                {/* Special dynamic fields for Plant Master */}
                {pageId === 'plant-master' && (
                  <>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Select Company *</label>
                      <select
                        className={styles.formInput}
                        value={formData.companyId || formData.company || ''}
                        onChange={(e) => handleCompanySelect(e.target.value)}
                        required
                      >
                        <option value="">Select Company...</option>
                        {companies.length > 0 ? (
                          companies.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))
                        ) : (
                          <option value="" disabled>No companies yet — add in Company Master first</option>
                        )}
                      </select>
                    </div>

                    {(() => {
                      const availableSubs = subCompanies.length > 0
                        ? subCompanies
                        : getSubCompaniesForCompany(formData.companyId || formData.companyName || formData.company);
                      const currentSubVal = formData.subCompanyId || formData.subCompanyName || formData.subCompany || '';
                      return (
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Select Sub-Company *</label>
                          <select
                            className={styles.formInput}
                            value={currentSubVal}
                            onChange={(e) => {
                              const val = e.target.value;
                              const selSub = availableSubs.find(s => s.id === val || s.name === val);
                              setFormData({
                                ...formData,
                                subCompanyId: selSub?.id || val,
                                subCompanyName: selSub?.name || val,
                                subCompany: selSub?.name || val
                              });
                            }}
                            disabled={!formData.companyId && !formData.company}
                            required
                          >
                            <option value="">
                              {!formData.companyId && !formData.company
                                ? 'Select a Company first...'
                                : (availableSubs.length > 0 ? 'Select Sub-Company...' : 'No sub-companies found in Company Master')}
                            </option>
                            {availableSubs.map(s => (
                              <option key={s.id || s.name} value={s.id || s.name}>{s.name}</option>
                            ))}
                            {currentSubVal && !availableSubs.some(s => (s.id || s.name) === currentSubVal || s.name === currentSubVal) && (
                              <option value={currentSubVal}>{formData.subCompanyName || formData.subCompany || currentSubVal}</option>
                            )}
                          </select>
                        </div>
                      );
                    })()}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Plant Code *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. PLT-PRD-01"
                          value={formData.plantCode || ''}
                          onChange={(e) => setFormData({ ...formData, plantCode: e.target.value })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Terminal Location</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Paradip Coastal Zone"
                          value={formData.location || ''}
                          onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Special dynamic fields for TT Master */}
                {pageId === 'tt-master' && (
                  <>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>TT / IT Number *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        style={{ textTransform: 'uppercase' }}
                        placeholder="e.g. BHU077 or OD-05-AW-4821"
                        value={formData.ttNumber || ''}
                        onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value.toUpperCase() })}
                        required
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr 1.2fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Company</label>
                        <select
                          className={styles.formInput}
                          value={formData.companyId || ''}
                          onChange={(e) => handleCompanySelect(e.target.value)}
                        >
                          <option value="">Select Company...</option>
                          {companies.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Company Code</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          style={{ textTransform: 'uppercase', background: '#f8fafc', fontWeight: 700 }}
                          placeholder="Auto / Code"
                          value={formData.companyCode || ''}
                          onChange={(e) => setFormData({ ...formData, companyCode: e.target.value.toUpperCase() })}
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Sub-Company</label>
                        <select
                          className={styles.formInput}
                          value={formData.subCompanyId || ''}
                          onChange={(e) => setFormData({ ...formData, subCompanyId: e.target.value })}
                          disabled={!formData.companyId}
                        >
                          <option value="">Select Sub-Company...</option>
                          {subCompanies.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Assigned Driver</label>
                        <select
                          className={styles.formInput}
                          value={formData.driverId || ''}
                          onChange={(e) => setFormData({ ...formData, driverId: e.target.value })}
                        >
                          <option value="">Select Driver...</option>
                          {employees.filter(e => {
                            if (e.designation !== 'Driver') return false;
                            const activeTTList = (tts && tts.length > 0 ? tts : tableData).filter(t => t.isActive !== false);
                            const assignedToOtherTT = activeTTList.some(t =>
                              t.id !== editingRecord?.id && (
                                (t.driverId && t.driverId === e.id) ||
                                (t.driverName && e.name && t.driverName.trim().toLowerCase() === e.name.trim().toLowerCase())
                              )
                            );
                            return !assignedToOtherTT;
                          }).map(e => (
                            <option key={e.id} value={e.id}>{e.name} (DL: {e.dlNo || 'N/A'})</option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Managed by Manager *</label>
                        <select
                          className={styles.formInput}
                          value={formData.managerId || ''}
                          onChange={(e) => setFormData({ ...formData, managerId: e.target.value })}
                        >
                          <option value="">Select Manager...</option>
                          {employees.filter(e => e.designation === 'Manager').map(e => (
                            <option key={e.id} value={e.id}>{e.name} (PL: {e.plNo || 'N/A'})</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Capacity (KL)</label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className={styles.formInput}
                          placeholder="e.g. 20"
                          value={formData.capacityKL !== undefined && formData.capacityKL !== null ? formData.capacityKL : ''}
                          onChange={(e) => setFormData({ ...formData, capacityKL: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Mileage (km/l)</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          className={styles.formInput}
                          placeholder="e.g. 3.8"
                          value={formData.mileage !== undefined && formData.mileage !== null ? formData.mileage : ''}
                          onChange={(e) => setFormData({ ...formData, mileage: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Engine Number</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. ENG-992148"
                          value={formData.engineNo || ''}
                          onChange={(e) => setFormData({ ...formData, engineNo: e.target.value })}
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Chassis Number</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. MAT448012E4A9811"
                          value={formData.chassisNo || ''}
                          onChange={(e) => setFormData({ ...formData, chassisNo: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Manufacturer / Model</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Tata Signa 2823 / Ashok Leyland 2820"
                          value={formData.manufacturer || ''}
                          onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>No. of Wheels</label>
                        <input
                          type="number"
                          min="4"
                          max="36"
                          step="2"
                          list="tt-wheels-list"
                          className={styles.formInput}
                          placeholder="e.g. 10 (or 12, 14)"
                          value={formData.wheels !== undefined && formData.wheels !== null ? formData.wheels : ''}
                          onChange={(e) => setFormData({ ...formData, wheels: sanitizeNumericInput(e.target.value) })}
                        />
                        <datalist id="tt-wheels-list">
                          <option value="6">6 Wheels (16T)</option>
                          <option value="10">10 Wheels (28T)</option>
                          <option value="12">12 Wheels (35T)</option>
                          <option value="14">14 Wheels (42T)</option>
                          <option value="16">16 Wheels (48T)</option>
                          <option value="18">18 Wheels (Trailer)</option>
                          <option value="22">22 Wheels (Multi-Axle)</option>
                        </datalist>
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Status</label>
                        <select
                          className={styles.formInput}
                          value={formData.status || 'Active'}
                          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                        >
                          <option value="Active">Active</option>
                          <option value="Maintenance">Maintenance</option>
                          <option value="Sold">Sold</option>
                          <option value="Scrap">Scrap</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {/* Depo Master (Reliance) */}
                {pageId === 'depo-master' && (
                  <>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>FROM DEPO * (Dropdown / Add Depo - Manual)</label>
                      <input
                        type="text"
                        list="fromDepoOptions"
                        className={styles.formInput}
                        placeholder="Select or type e.g. Jamnagar Depot / Jatni Terminal"
                        value={formData.fromDepo || ''}
                        onChange={(e) => setFormData({ ...formData, fromDepo: e.target.value })}
                        required
                      />
                      <datalist id="fromDepoOptions">
                        {Array.from(new Set(depos.map(d => d.fromDepo).filter(Boolean))).map(d => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>TO DEPO * (Dropdown)</label>
                      <input
                        type="text"
                        list="toDepoOptions"
                        className={styles.formInput}
                        placeholder="Select or type e.g. Solapur RO Depot / Chasola"
                        value={formData.toDepo || ''}
                        onChange={(e) => setFormData({ ...formData, toDepo: e.target.value })}
                        required
                      />
                      <datalist id="toDepoOptions">
                        {Array.from(new Set(depos.map(d => d.toDepo).filter(Boolean))).map(d => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>RTKM (Round Trip Distance in KM) *</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="e.g. 962"
                          value={formData.rtkm !== undefined && formData.rtkm !== null ? formData.rtkm : ''}
                          onChange={(e) => setFormData({ ...formData, rtkm: sanitizeNumericInput(e.target.value) })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Company</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          value="RELIANCE"
                          disabled
                          style={{ background: 'var(--bg-app)', color: 'var(--text-muted)', fontWeight: '700' }}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Special dynamic fields for RO Master (Company-based: Depo for Reliance, Plant for BPCL/KCCL) */}
                {pageId === 'ro-master' && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>RO Code *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 1302"
                          value={formData.roCode || ''}
                          onChange={(e) => setFormData({ ...formData, roCode: e.target.value })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>RO Name *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. SHEKHAR PETROLEUM"
                          value={formData.roName || ''}
                          onChange={(e) => setFormData({ ...formData, roName: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Plant / Depo</label>
                      <select
                        className={styles.formInput}
                        value={formData.depoId ? `depo:${formData.depoId}` : (formData.plantId ? `plant:${formData.plantId}` : (formData.plantName || formData.depoName || ''))}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) {
                            setFormData({ ...formData, plantId: '', depoId: '', plantName: '', depoName: '' });
                          } else if (val.startsWith('plant:')) {
                            const pid = val.slice(6);
                            const p = plants.find(pl => pl.id === pid);
                            setFormData({
                              ...formData,
                              plantId: pid,
                              depoId: '',
                              depoName: '',
                              plantName: p ? (p.plantCode ? `${p.plantCode}${p.location ? ' - ' + p.location : ''}` : (p.location || p.plantName || pid)) : pid
                            });
                          } else if (val.startsWith('depo:')) {
                            const did = val.slice(5);
                            const d = depos.find(dp => dp.id === did);
                            setFormData({
                              ...formData,
                              depoId: did,
                              plantId: '',
                              plantName: '',
                              depoName: d ? `${d.fromDepo} → ${d.toDepo}` : did,
                              rtkm: d?.rtkm ? d.rtkm : formData.rtkm
                            });
                          }
                        }}
                      >
                        <option value="">Select Plant or Depo (Optional)...</option>
                        {plants.length > 0 && (
                          <optgroup label="Plants (Plant Master)">
                            {plants.map(p => (
                              <option key={p.id} value={`plant:${p.id}`}>
                                {p.plantCode}{p.location ? ` — ${p.location}` : ''}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {depos.length > 0 && (
                          <optgroup label="Depos (Depo Master)">
                            {depos.map(d => (
                              <option key={d.id} value={`depo:${d.id}`}>
                                {d.fromDepo} &rarr; {d.toDepo} ({d.rtkm} km)
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {!formData.plantId && !formData.depoId && (formData.plantName || formData.depoName) && (
                          <option value={formData.plantName || formData.depoName}>
                            {formData.plantName || formData.depoName}
                          </option>
                        )}
                      </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Distance (RTKM) *</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="e.g. 942"
                          value={formData.rtkm !== undefined && formData.rtkm !== null ? formData.rtkm : ''}
                          onChange={(e) => setFormData({ ...formData, rtkm: sanitizeNumericInput(e.target.value) })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Contact No</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. +91 94370 12891"
                          value={formData.mobile || ''}
                          onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Location *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Solapur, Maharashtra"
                        value={formData.address || formData.location || ''}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value, location: e.target.value })}
                        required
                      />
                    </div>
                  </>
                )}

                {/* Dedicated RO Master (Reliance): RO Name, Depo (Dropdown), Location, Distance (RTKM) */}
                {pageId === 'reliance-ro-master' && (() => {
                  const uniqueDepotNames = Array.from(
                    new Set(
                      (depos || []).flatMap(d => [d.fromDepo, d.toDepo].map(v => String(v || '').trim()).filter(Boolean))
                    )
                  ).sort();

                  return (
                    <>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>RO Name *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Reliance Petroleum Outlet"
                          value={formData.roName || ''}
                          onChange={(e) => setFormData({ ...formData, roName: e.target.value })}
                          required
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Depo *</label>
                        <select
                          className={styles.formInput}
                          value={formData.depoId ? `depo:${formData.depoId}` : (formData.depoName || '')}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) {
                              setFormData({ ...formData, depoId: '', depoName: '' });
                            } else if (val.startsWith('depo:')) {
                              const did = val.slice(5);
                              const d = depos.find(dp => dp.id === did);
                              setFormData({
                                ...formData,
                                depoId: did,
                                depoName: d ? `${d.fromDepo} → ${d.toDepo}` : did,
                                rtkm: (!formData.rtkm && d?.rtkm) ? d.rtkm : formData.rtkm
                              });
                            } else {
                              setFormData({ ...formData, depoId: '', depoName: val });
                            }
                          }}
                          required
                        >
                          <option value="">-- Select Depo (Depo Master) --</option>
                          {depos.length > 0 && (
                            <optgroup label="Depo Master Routes (Reliance)">
                              {depos.map(d => (
                                <option key={d.id} value={`depo:${d.id}`}>
                                  {d.fromDepo} &rarr; {d.toDepo} ({d.rtkm} km)
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {uniqueDepotNames.length > 0 && (
                            <optgroup label="Depo Terminals">
                              {uniqueDepotNames.map(name => (
                                <option key={name} value={name}>{name}</option>
                              ))}
                            </optgroup>
                          )}
                          {!formData.depoId && formData.depoName && !uniqueDepotNames.includes(formData.depoName) && (
                            <option value={formData.depoName}>{formData.depoName}</option>
                          )}
                        </select>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Location *</label>
                          <input
                            type="text"
                            className={styles.formInput}
                            placeholder="e.g. Solapur / Chasola"
                            value={formData.address || formData.location || ''}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value, location: e.target.value })}
                            required
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Distance (RTKM) *</label>
                          <input
                            type="number"
                            className={styles.formInput}
                            placeholder="e.g. 240"
                            value={formData.rtkm !== undefined && formData.rtkm !== null ? formData.rtkm : ''}
                            onChange={(e) => setFormData({ ...formData, rtkm: sanitizeNumericInput(e.target.value) })}
                            required
                          />
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* Reliance Freight Master (Dedicated 2-Leg ABOVE 60KM / BELOW 60KM Logic) */}
                {pageId === 'reliance-freight-master' && (() => {
                  const slabVal = formData.distanceSlab || 'ABOVE 60KM';
                  const toUpper = String(formData.routeTo || '').trim().toUpperCase();
                  const isBelow60Anywhere = slabVal.toUpperCase().includes('BELOW') && toUpper === 'ANYWHERE';
                  const activeFormula = formData.formulaType || (isBelow60Anywhere ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM');
                  const klVal = Number(formData.capacity || formData.capacityKL || 20);
                  const rateNum = Number(formData.rate) || 0;
                  const depoFromChoices = Array.from(new Set(depos.flatMap(d => [d.fromDepo, d.toDepo]).filter(Boolean)));

                  return (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Company *</label>
                          <select
                            className={styles.formInput}
                            value={formData.company || ''}
                            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                            required
                          >
                            <option value="">Select Company...</option>
                            {companies.map(c => (
                              <option key={c.id || c.name} value={c.name}>{c.name}</option>
                            ))}
                            {formData.company && !companies.some(c => c.name === formData.company) && (
                              <option value={formData.company}>{formData.company}</option>
                            )}
                          </select>
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Sub-Company *</label>
                          <input
                            type="text"
                            className={styles.formInput}
                            placeholder="e.g. Reliance"
                            value={formData.subCompany || 'Reliance'}
                            onChange={(e) => setFormData({ ...formData, subCompany: e.target.value })}
                            required
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Distance Slab *</label>
                          <select
                            className={styles.formInput}
                            value={slabVal}
                            onChange={(e) => {
                              const newSlab = e.target.value;
                              const nextIsBelowAnywhere = newSlab.toUpperCase().includes('BELOW') && toUpper === 'ANYWHERE';
                              setFormData({
                                ...formData,
                                distanceSlab: newSlab,
                                formulaType: nextIsBelowAnywhere ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM'
                              });
                            }}
                            required
                          >
                            <option value="ABOVE 60KM">ABOVE 60KM</option>
                            <option value="BELOW 60KM">BELOW 60KM</option>
                          </select>
                        </div>

                        {editingRecord && (
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Capacity (KL) *</label>
                          <select
                            className={styles.formInput}
                            value={String(klVal)}
                            onChange={(e) => setFormData({ ...formData, capacity: e.target.value, capacityKL: Number(e.target.value) })}
                            required
                          >
                            {[12, 14, 20, 24, 25, 28, 29, 35].map(k => (
                              <option key={k} value={String(k)}>{k} KL</option>
                            ))}
                          </select>
                        </div>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Route From *</label>
                          <input
                            type="text"
                            list="relianceDepoFromList"
                            className={styles.formInput}
                            style={{ textTransform: 'uppercase' }}
                            placeholder="e.g. KAKINADA, VIZAK, GIRISOLA"
                            value={formData.routeFrom || ''}
                            onChange={(e) => setFormData({ ...formData, routeFrom: e.target.value.toUpperCase() })}
                            required
                          />
                          <datalist id="relianceDepoFromList">
                            {depoFromChoices.map((loc, idx) => (
                              <option key={idx} value={loc.toUpperCase()} />
                            ))}
                          </datalist>
                        </div>

                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Route To *</label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input
                              type="text"
                              list="relianceDepoToList"
                              className={styles.formInput}
                              style={{ textTransform: 'uppercase' }}
                              placeholder="e.g. GIRISOLA, ABANIPUR or ANYWHERE"
                              value={formData.routeTo || ''}
                              onChange={(e) => {
                                const newTo = e.target.value.toUpperCase();
                                const nextIsBelowAnywhere = slabVal.toUpperCase().includes('BELOW') && newTo.trim() === 'ANYWHERE';
                                setFormData({
                                  ...formData,
                                  routeTo: newTo,
                                  formulaType: nextIsBelowAnywhere ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM'
                                });
                              }}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const nextIsBelowAnywhere = slabVal.toUpperCase().includes('BELOW');
                                setFormData({
                                  ...formData,
                                  routeTo: 'ANYWHERE',
                                  formulaType: nextIsBelowAnywhere ? 'RATE_X_KL' : 'RATE_X_KL_X_RTKM'
                                });
                              }}
                              style={{
                                padding: '0 10px',
                                fontSize: '11px',
                                fontWeight: 700,
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                background: toUpper === 'ANYWHERE' ? '#2563eb' : '#f8fafc',
                                color: toUpper === 'ANYWHERE' ? '#ffffff' : '#334155',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              ANYWHERE
                            </button>
                          </div>
                          <datalist id="relianceDepoToList">
                            {depoFromChoices.map((loc, idx) => (
                              <option key={idx} value={loc.toUpperCase()} />
                            ))}
                            <option value="ANYWHERE" />
                          </datalist>
                        </div>
                      </div>

                      {!editingRecord ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className={styles.formLabel} style={{ margin: 0 }}>
                              Capacity (KL) &amp; Freight Rate {activeFormula === 'RATE_X_KL' ? '(₹ Flat / KL)' : '(₹ / KL / KM)'} *
                            </label>
                            <button
                              type="button"
                              className="omlv-btn omlv-btn-accent"
                              style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                              onClick={() => {
                                const currentRows = Array.isArray(formData.capacityRates) && formData.capacityRates.length > 0
                                  ? formData.capacityRates
                                  : [{ capacityKL: klVal, rate: formData.rate || '' }];
                                const klPool = [12, 14, 20, 24, 25, 28, 29, 35];
                                const used = new Set(currentRows.map(r => Number(r.capacityKL)));
                                const nextKl = klPool.find(k => !used.has(k)) || 20;
                                setFormData(prev => ({
                                  ...prev,
                                  capacityRates: [...currentRows, { capacityKL: nextKl, rate: '' }]
                                }));
                              }}
                            >
                              <Plus size={14} />
                              <span>Add</span>
                            </button>
                          </div>

                          {(Array.isArray(formData.capacityRates) && formData.capacityRates.length > 0
                            ? formData.capacityRates
                            : [{ capacityKL: klVal, rate: formData.rate || '' }]
                          ).map((rowItem, rIdx, arr) => {
                            const rowKl = Number(rowItem.capacityKL || 20);
                            const rowRate = Number(rowItem.rate || 0);
                            const rowBase = rowKl * rowRate;

                            return (
                              <div
                                key={rIdx}
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: arr.length > 1 ? '1fr 1.2fr auto auto' : '1fr 1.2fr auto',
                                  gap: '10px',
                                  alignItems: 'center',
                                  padding: '10px 12px',
                                  borderRadius: '8px',
                                  background: 'var(--bg-app)',
                                  border: '1px solid var(--border-color)'
                                }}
                              >
                                <select
                                  className={styles.formInput}
                                  value={rowKl}
                                  onChange={(e) => {
                                    const newKl = Number(e.target.value);
                                    const next = arr.map((item, idx) => idx === rIdx ? { ...item, capacityKL: newKl } : item);
                                    setFormData(prev => ({
                                      ...prev,
                                      capacityRates: next,
                                      capacity: String(next[0]?.capacityKL || newKl),
                                      capacityKL: next[0]?.capacityKL || newKl
                                    }));
                                  }}
                                  required
                                >
                                  {[12, 14, 20, 24, 25, 28, 29, 35].map(kl => (
                                    <option key={kl} value={kl}>{kl} KL</option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  step="any"
                                  className={styles.formInput}
                                  placeholder={activeFormula === 'RATE_X_KL' ? 'e.g. 140' : 'e.g. 2.1433'}
                                  value={rowItem.rate !== undefined && rowItem.rate !== null ? rowItem.rate : ''}
                                  onChange={(e) => {
                                    const newRate = sanitizeNumericInput(e.target.value);
                                    const next = arr.map((item, idx) => idx === rIdx ? { ...item, rate: newRate } : item);
                                    setFormData(prev => ({
                                      ...prev,
                                      capacityRates: next,
                                      rate: next[0]?.rate !== undefined ? next[0].rate : newRate
                                    }));
                                  }}
                                  required={rIdx === 0}
                                />
                                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                                  ₹{rowBase.toFixed(2)}
                                </span>
                                {arr.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = arr.filter((_, idx) => idx !== rIdx);
                                      setFormData(prev => ({
                                        ...prev,
                                        capacityRates: next,
                                        capacity: String(next[0]?.capacityKL || 20),
                                        capacityKL: next[0]?.capacityKL || 20,
                                        rate: next[0]?.rate || ''
                                      }));
                                    }}
                                    style={{ padding: '6px', borderRadius: '6px', border: '1px solid var(--danger-border)', background: 'var(--danger-light)', color: 'var(--danger)', cursor: 'pointer' }}
                                    title="Remove row"
                                  >
                                    <X size={14} />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>
                            Rate {activeFormula === 'RATE_X_KL' ? '(₹ Flat / KL)' : '(₹ / KL / KM)'} *
                          </label>
                          <input
                            type="number"
                            step="any"
                            className={styles.formInput}
                            placeholder={activeFormula === 'RATE_X_KL' ? 'e.g. 140' : 'e.g. 2.1433'}
                            value={formData.rate !== undefined && formData.rate !== null ? formData.rate : ''}
                            onChange={(e) => setFormData({ ...formData, rate: sanitizeNumericInput(e.target.value) })}
                            required
                          />
                        </div>
                      </div>
                      )}

                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Calculation Formula</label>
                          <select
                            className={styles.formInput}
                            value={activeFormula}
                            onChange={(e) => setFormData({ ...formData, formulaType: e.target.value })}
                          >
                            <option value="RATE_X_KL_X_RTKM">RATE × KL × RTKM</option>
                            <option value="RATE_X_KL">RATE × KL (Flat)</option>
                          </select>
                        </div>

                      <div style={{
                        padding: '12px 16px',
                        background: 'var(--bg-main, #f8fafc)',
                        border: '1px solid var(--border-color, #e2e8f0)',
                        borderRadius: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <div>
                          <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)' }}>
                            RELIANCE {slabVal} &bull; {formData.routeFrom || 'FROM'} &rarr; {formData.routeTo || 'TO'}
                          </div>
                          <div style={{ fontSize: '12.5px', fontWeight: 600, marginTop: '3px' }}>
                            {activeFormula === 'RATE_X_KL'
                              ? `₹ ${rateNum} × ${klVal} KL (Flat)`
                              : `₹ ${rateNum} × ${klVal} KL × RTKM`}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {activeFormula === 'RATE_X_KL' ? 'Flat Freight' : 'Per-KM Base'}
                          </div>
                          <div style={{ fontSize: '18px', fontWeight: 800, color: '#059669' }}>
                            ₹ {(rateNum * klVal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* Special dynamic fields for Employee / Driver */}
                {pageId === 'employee-master' && (
                  <>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Select Designation *</label>
                      <select
                        className={styles.formInput}
                        value={formData.designation || 'Driver'}
                        onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                        required
                      >
                        <option value="Driver">Driver</option>
                        <option value="Manager">Manager</option>
                        <option value="Helper">Helper</option>
                        <option value="Employee">Employee</option>
                      </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Full Name *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Enter name"
                          value={formData.name || ''}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>PL No</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 123"
                          value={formData.plNo || ''}
                          onChange={(e) => setFormData({ ...formData, plNo: e.target.value })}
                        />
                      </div>
                    </div>

                    {(formData.designation === 'Driver' || formData.designation === 'Helper') && (
                      <div style={{ display: 'grid', gridTemplateColumns: formData.designation === 'Driver' ? '1.5fr 1fr' : '1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Assigned TT No (Fixed Vehicle)</label>
                          <select
                            className={styles.formInput}
                            value={formData.ttNumber || ''}
                            onChange={(e) => {
                              const selected = tts.find(t => (t.ttNumber || t.id) === e.target.value);
                              setFormData({
                                ...formData,
                                ttNumber: e.target.value,
                                ttId: selected ? selected.id : ''
                              });
                            }}
                          >
                            <option value="">Unassigned (No TT)...</option>
                            {tts.filter(t => {
                              if (t.isActive === false) return false;
                              if (formData.designation !== 'Driver') return true;
                              return !t.driverId || t.driverId === editingRecord?.id;
                            }).map(t => (
                              <option key={t.id} value={t.ttNumber || t.id}>
                                {t.ttNumber || t.id} — {t.manufacturer || 'Tanker'} ({t.capacityKL || 20} KL)
                              </option>
                            ))}
                          </select>
                        </div>

                        {formData.designation === 'Driver' && (
                          <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Driving License No (DL)</label>
                            <input
                              type="text"
                              className={styles.formInput}
                              placeholder="e.g. OD052014008912"
                              value={formData.dlNo || ''}
                              onChange={(e) => setFormData({ ...formData, dlNo: e.target.value })}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Bank Name</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. State Bank of India"
                          value={formData.bankName || ''}
                          onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>A/C Number (Bank No)</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Bank A/C No"
                          value={formData.accountNumber || ''}
                          onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>IFSC Code</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. SBIN0001824"
                          value={formData.ifscCode || ''}
                          onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Contact Mobile</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. +91 94370 12891"
                          value={formData.mobile || ''}
                          onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Address</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Residential Address"
                          value={formData.address || ''}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>PIN Code</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 754142"
                          value={formData.pinCode || ''}
                          onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Photo upload input */}
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Upload Profile Photo (Firebase Storage)</label>
                      <input
                        type="file"
                        accept="image/*"
                        className={styles.formInput}
                        onChange={handlePhotoChange}
                      />
                      {photoPreview && (
                        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <img src={photoPreview} alt="" style={{ width: '45px', height: '45px', borderRadius: '50%', objectFit: 'cover' }} />
                          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Ready to upload with record</span>
                        </div>
                      )}
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Upload UPI Scanner / QR Photo</label>
                      <input
                        type="file"
                        accept="image/*"
                        className={styles.formInput}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            setFormData((prev) => ({ ...prev, upiScannerPhoto: reader.result }));
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                      {formData.upiScannerPhoto && (
                        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <img
                            src={formData.upiScannerPhoto}
                            alt="UPI Scanner QR"
                            style={{ width: '56px', height: '56px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-color)' }}
                          />
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            onClick={() => setFormData((prev) => ({ ...prev, upiScannerPhoto: '' }))}
                          >
                            Remove QR
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Special dynamic fields for Vendor Master */}
                {pageId === 'vendor-master' && (
                  <>
                    <div style={{
                      background: 'var(--success-light)',
                      color: 'var(--success)',
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '12px',
                      fontWeight: '600'
                    }}>
                      Creating this vendor will automatically transfer and register it in Ledger Master.
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Vendor Category *</label>
                        <select
                          className={styles.formInput}
                          value={formData.vendorCategory || (selectedVendorType !== 'ALL' ? selectedVendorType : 'Maintenance Vendor')}
                          onChange={(e) => setFormData({ ...formData, vendorCategory: e.target.value })}
                          required
                        >
                          <option value="HSD/Pump Vendor">⛽ HSD/Pump Vendor (Diesel pumps)</option>
                          <option value="Maintenance Vendor">🔧 Maintenance Vendor (Garage / SPARE)</option>
                          <option value="Tyre Vendor">🛞 Tyre Vendor (Tyre suppliers)</option>
                          <option value="BATTERY Vendor">🔋 BATTERY Vendor (Battery suppliers)</option>
                          <option value="Toll/Other Vendor">🛣️ Toll/Other Vendor (Other service providers)</option>
                          <option value="General Vendor">📦 General Vendor (Other suppliers)</option>
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Vendor Code</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. VND-PMP-001, VND-MNT-001"
                          value={formData.code || formData.vendorCode || ''}
                          onChange={(e) => setFormData({ ...formData, code: e.target.value, vendorCode: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Vendor Name *</label>
                        <input
                          type="text"
                          list="existingVendorNamesList"
                          className={styles.formInput}
                          placeholder="Select or type Vendor Name..."
                          value={formData.name || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            const matched = tableData.find(v => (v.name || '').toLowerCase() === val.toLowerCase());
                            if (matched && !editingRecord) {
                              setFormData({
                                ...formData,
                                name: val,
                                nickname: matched.nickname || formData.nickname,
                                mobile: matched.mobile || formData.mobile,
                                contactNumber: matched.mobile || formData.contactNumber,
                                address: matched.address || formData.address,
                                bankName: matched.bankName || formData.bankName,
                                beneficiaryName: matched.beneficiaryName || matched.name || formData.beneficiaryName,
                                accountNumber: matched.accountNumber || formData.accountNumber,
                                ifscCode: matched.ifscCode || formData.ifscCode,
                                gstn: matched.gstn || formData.gstn
                              });
                            } else {
                              setFormData({ ...formData, name: val });
                            }
                          }}
                          required
                        />
                        <datalist id="existingVendorNamesList">
                          {tableData.map(v => (
                            <option key={v.id || v.name} value={v.name} />
                          ))}
                        </datalist>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Nickname / Trade Name</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Tarini Pump Paradip"
                          value={formData.nickname || ''}
                          onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Contact Number *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. +91 94370 12345"
                          value={formData.mobile || formData.contactNumber || ''}
                          onChange={(e) => setFormData({ ...formData, mobile: e.target.value, contactNumber: e.target.value })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Payment Terms</label>
                        <select
                          className={styles.formInput}
                          value={formData.paymentTerms || '30 Days Credit'}
                          onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                        >
                          <option value="30 Days Credit">30 Days Credit</option>
                          <option value="15 Days Credit">15 Days Credit</option>
                          <option value="7 Days Credit">7 Days Credit</option>
                          <option value="Cash / Immediate">Cash / Immediate</option>
                          <option value="Weekly Payment">Weekly Payment</option>
                          <option value="Advance Only">Advance Only</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Opening Balance (₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="Enter opening balance"
                          value={formData.openingBalance !== undefined && formData.openingBalance !== null && formData.openingBalance !== 0 && formData.openingBalance !== '0' ? formData.openingBalance : (editingRecord && formData.openingBalance === 0 ? '' : (formData.openingBalance ?? ''))}
                          onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Opening Balance Date</label>
                        <input
                          type="date"
                          className={styles.formInput}
                          value={formData.openingBalanceDate || new Date().toISOString().split('T')[0]}
                          onChange={(e) => setFormData({ ...formData, openingBalanceDate: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Status</label>
                        <select
                          className={styles.formInput}
                          value={formData.status || 'Active'}
                          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Address (if required)</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="Workshop / Outlet / Station address"
                        value={formData.address || ''}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      />
                    </div>

                    {/* Important functionality for Pump Vendors */}
                    {((formData.vendorCategory || selectedVendorType || '').includes('Pump') || (formData.vendorType || '').includes('PUMP')) && (
                      <div style={{ background: '#f0f9ff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #bae6fd', marginBottom: '12px' }}>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#0369a1', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Fuel size={14} />
                          <span>Pump Vendor Specifics (Document Requirements)</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700', color: '#075985', display: 'block', marginBottom: '4px' }}>Pump Name</label>
                            <input
                              type="text"
                              className={styles.formInput}
                              placeholder="e.g. IOCL Paradip Terminal Pump"
                              value={formData.pumpName || formData.name || ''}
                              onChange={(e) => setFormData({ ...formData, pumpName: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700', color: '#075985', display: 'block', marginBottom: '4px' }}>Pump Location</label>
                            <input
                              type="text"
                              className={styles.formInput}
                              placeholder="e.g. NH-53 Paradip Port"
                              value={formData.pumpLocation || formData.address || ''}
                              onChange={(e) => setFormData({ ...formData, pumpLocation: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '700', color: '#075985', display: 'block', marginBottom: '4px' }}>Diesel Rate (₹/Ltr)</label>
                            <input
                              type="number"
                              step="0.01"
                              className={styles.formInput}
                              placeholder="e.g. 89.50"
                              value={formData.dieselRate !== undefined && formData.dieselRate !== null ? formData.dieselRate : ''}
                              onChange={(e) => setFormData({ ...formData, dieselRate: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Urea Availability Tick Box (Only for HSD / Pump Vendors) */}
                    {((formData.vendorCategory || formData.vendorType || selectedVendorType || '').toUpperCase().includes('PUMP') ||
                      (formData.vendorCategory || formData.vendorType || selectedVendorType || '').toUpperCase().includes('HSD')) && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '10px 14px', background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: '700', color: 'var(--text-primary)' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(formData.ureaAvailable)}
                              onChange={(e) => setFormData({ ...formData, ureaAvailable: e.target.checked })}
                              style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                            />
                            <span>Urea / AdBlue Available at this Vendor</span>
                          </label>
                          {formData.ureaAvailable && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <label style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>Urea Rate (₹):</label>
                              <input
                                type="number"
                                step="0.01"
                                className={styles.formInput}
                                style={{ width: '120px', height: '32px' }}
                                placeholder="e.g. 700"
                                value={formData.ureaPrice !== undefined ? formData.ureaPrice : ''}
                                onChange={(e) => setFormData({ ...formData, ureaPrice: e.target.value })}
                              />
                            </div>
                          )}
                        </div>
                      )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr 1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Beneficiary Name (Bank A/C)</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. S S MOTORS"
                          value={formData.beneficiaryName || ''}
                          onChange={(e) => setFormData({ ...formData, beneficiaryName: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Bank Name</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. SBI"
                          value={formData.bankName || ''}
                          onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>A/C Number</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="A/C No"
                          value={formData.accountNumber || ''}
                          onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>IFSC Code</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="IFSC"
                          value={formData.ifscCode || ''}
                          onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>GSTN</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Optional GSTIN"
                          value={formData.gstn || ''}
                          onChange={(e) => setFormData({ ...formData, gstn: e.target.value })}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Special dynamic fields for Company Master */}
                {pageId === 'company-master' && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Company Code *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. OMLV"
                          value={formData.code || ''}
                          onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Company Name *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. OMM MAA LOGIVENTURES PVT LTD"
                          value={formData.name || ''}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    {(() => {
                      const subItems = Array.isArray(formData._subCompanyItems)
                        ? formData._subCompanyItems
                        : String(formData.subCompanies || '')
                          .split(',')
                          .map(s => s.trim())
                          .filter(Boolean)
                          .map(sName => ({
                            name: sName,
                            rateConfig: resolveSubCompanyRateConfig(formData.id || formData.name, sName)
                          }));

                      const syncSubItems = (nextItems) => {
                        setFormData({
                          ...formData,
                          _subCompanyItems: nextItems,
                          subCompanies: nextItems.map(it => it.name.trim()).filter(Boolean).join(', '),
                          subCompanyConfigs: nextItems
                            .filter(it => it.name.trim())
                            .map(it => ({ name: it.name.trim(), rateConfig: it.rateConfig }))
                        });
                      };

                      const updateSubItem = (idx, updater) => {
                        const nextItems = subItems.map((it, i) => (i === idx ? updater(it) : it));
                        syncSubItems(nextItems);
                      };

                      return (
                        <div className={styles.formGroup}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <label className={styles.formLabel} style={{ marginBottom: 0 }}>
                              Sub-Companies &amp; Freight Rate Logic
                            </label>
                            <button
                              type="button"
                              onClick={() => syncSubItems([
                                ...subItems,
                                { name: '', rateConfig: inferDefaultSubCompanyConfig('') }
                              ])}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 11px',
                                fontSize: '12px',
                                fontWeight: 700,
                                color: '#1d4ed8',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                borderRadius: '6px',
                                cursor: 'pointer'
                              }}
                            >
                              <Plus size={14} /> Add Sub-Company
                            </button>
                          </div>

                          {subItems.length === 0 ? (
                            <div style={{ fontSize: '12px', color: '#64748b', padding: '12px', border: '1px dashed #cbd5e1', borderRadius: '8px', background: '#f8fafc' }}>
                              No sub-companies added. Click &ldquo;+ Add Sub-Company&rdquo; to add one and configure its Freight Rate Logic (Slab Dropdown or From &rarr; To).
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              {subItems.map((item, idx) => {
                                const cfg = item.rateConfig || inferDefaultSubCompanyConfig(item.name);
                                const isSlabMode = cfg.rateLogicType !== 'FROM_TO';

                                const setCfg = (patch) => {
                                  updateSubItem(idx, (prev) => ({
                                    ...prev,
                                    rateConfig: { ...(prev.rateConfig || inferDefaultSubCompanyConfig(prev.name)), ...patch }
                                  }));
                                };

                                return (
                                  <div
                                    key={idx}
                                    style={{
                                      border: '1px solid #cbd5e1',
                                      borderRadius: '10px',
                                      padding: '10px 12px',
                                      background: '#f8fafc',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '8px'
                                    }}
                                  >
                                    {/* Sub-Company Name + Mode + Delete */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                      <input
                                        type="text"
                                        className={styles.formInput}
                                        style={{ flex: '1 1 180px' }}
                                        placeholder={`Sub-Company ${idx + 1} (e.g. Pradeep, KCCL, Maugalsarai, Reliance)`}
                                        value={item.name}
                                        onChange={(e) => {
                                          const newName = e.target.value;
                                          updateSubItem(idx, (prev) => ({
                                            ...prev,
                                            name: newName,
                                            rateConfig: prev.rateConfig || inferDefaultSubCompanyConfig(newName)
                                          }));
                                        }}
                                      />
                                      <button
                                        type="button"
                                        title="Remove Sub-Company"
                                        onClick={() => syncSubItems(subItems.filter((_, i) => i !== idx))}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          padding: '8px',
                                          color: '#dc2626',
                                          background: '#fef2f2',
                                          border: '1px solid #fecaca',
                                          borderRadius: '8px',
                                          cursor: 'pointer',
                                          flexShrink: 0
                                        }}
                                      >
                                        <Trash2 size={15} />
                                      </button>
                                    </div>

                                    {/* Rate Logic Type Switcher + 1-Click Presets */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                      <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Rate Logic:</span>
                                        <button
                                          type="button"
                                          onClick={() => setCfg({ rateLogicType: 'SLAB_DROPDOWN' })}
                                          style={{
                                            padding: '4px 10px',
                                            fontSize: '11.5px',
                                            fontWeight: 700,
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            border: isSlabMode ? '1px solid #2563eb' : '1px solid #cbd5e1',
                                            background: isSlabMode ? '#2563eb' : '#ffffff',
                                            color: isSlabMode ? '#ffffff' : '#475569'
                                          }}
                                        >
                                          Dropdown (Distance Slabs)
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setCfg({ rateLogicType: 'FROM_TO' })}
                                          style={{
                                            padding: '4px 10px',
                                            fontSize: '11.5px',
                                            fontWeight: 700,
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            border: !isSlabMode ? '1px solid #059669' : '1px solid #cbd5e1',
                                            background: !isSlabMode ? '#059669' : '#ffffff',
                                            color: !isSlabMode ? '#ffffff' : '#475569'
                                          }}
                                        >
                                          From &rarr; To Route
                                        </button>
                                      </div>

                                      {/* Quick Template Buttons */}
                                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                        {[
                                          { label: 'Paradeep 30KM', key: 'pradeep' },
                                          { label: 'Maugalsarai Slabs', key: 'maugalsarai' },
                                          { label: 'KCCL From-To', key: 'kccl' },
                                          { label: 'Reliance 60KM', key: 'reliance' }
                                        ].map(tpl => (
                                          <button
                                            key={tpl.key}
                                            type="button"
                                            onClick={() => updateSubItem(idx, (prev) => ({
                                              ...prev,
                                              rateConfig: inferDefaultSubCompanyConfig(tpl.key)
                                            }))}
                                            style={{
                                              padding: '2px 7px',
                                              fontSize: '10.5px',
                                              fontWeight: 600,
                                              borderRadius: '4px',
                                              border: '1px solid #cbd5e1',
                                              background: '#ffffff',
                                              color: '#334155',
                                              cursor: 'pointer'
                                            }}
                                            title={`Apply ${tpl.label} preset`}
                                          >
                                            {tpl.label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Mode 1: SLAB_DROPDOWN Slabs Builder */}
                                    {isSlabMode ? (
                                      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#334155' }}>
                                            Distance Dropdown Values &amp; Formula (Route From: Plant Master &bull; Route To: Anywhere)
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => setCfg({
                                              slabs: [...(cfg.slabs || []), { label: '', formulaType: 'RATE_X_KL_X_RTKM' }]
                                            })}
                                            style={{
                                              padding: '2px 8px',
                                              fontSize: '11px',
                                              fontWeight: 700,
                                              color: '#1d4ed8',
                                              background: '#eff6ff',
                                              border: '1px solid #bfdbfe',
                                              borderRadius: '4px',
                                              cursor: 'pointer'
                                            }}
                                          >
                                            + Add Slab
                                          </button>
                                        </div>
                                        {(cfg.slabs || []).map((sl, sIdx) => (
                                          <div key={sIdx} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr auto', gap: '6px', alignItems: 'center' }}>
                                            <input
                                              type="text"
                                              className={styles.formInput}
                                              style={{ padding: '5px 8px', fontSize: '12px' }}
                                              placeholder="e.g. BELOW 49, 50-224, ABOVE 30KM"
                                              value={sl.label}
                                              onChange={(e) => {
                                                const nextSlabs = (cfg.slabs || []).map((x, j) => j === sIdx ? { ...x, label: e.target.value } : x);
                                                setCfg({ slabs: nextSlabs });
                                              }}
                                            />
                                            <select
                                              className={styles.formInput}
                                              style={{ padding: '5px 8px', fontSize: '12px' }}
                                              value={sl.formulaType || 'RATE_X_KL_X_RTKM'}
                                              onChange={(e) => {
                                                const nextSlabs = (cfg.slabs || []).map((x, j) => j === sIdx ? { ...x, formulaType: e.target.value } : x);
                                                setCfg({ slabs: nextSlabs });
                                              }}
                                            >
                                              <option value="RATE_X_KL_X_RTKM">RATE × KL × RTKM</option>
                                              <option value="RATE_X_KL">RATE × KL (Flat)</option>
                                            </select>
                                            <button
                                              type="button"
                                              onClick={() => setCfg({ slabs: (cfg.slabs || []).filter((_, j) => j !== sIdx) })}
                                              style={{ padding: '5px 7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', borderRadius: '6px', cursor: 'pointer' }}
                                              title="Remove Slab"
                                            >
                                              <X size={13} />
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      /* Mode 2: FROM_TO Config */
                                      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr 1fr', gap: '8px' }}>
                                          <div>
                                            <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '2px' }}>
                                              Fixed From (Optional)
                                            </label>
                                            <input
                                              type="text"
                                              className={styles.formInput}
                                              style={{ padding: '5px 8px', fontSize: '12px' }}
                                              placeholder="e.g. KCCL (or blank = manual)"
                                              value={cfg.fixedFrom || ''}
                                              onChange={(e) => setCfg({ fixedFrom: e.target.value })}
                                            />
                                          </div>
                                          <div>
                                            <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '2px' }}>
                                              To Dropdown Options (Optional)
                                            </label>
                                            <input
                                              type="text"
                                              className={styles.formInput}
                                              style={{ padding: '5px 8px', fontSize: '12px' }}
                                              placeholder="e.g. ANY PLACE, LAKHANPUR (or blank = manual)"
                                              value={Array.isArray(cfg.toOptions) ? cfg.toOptions.join(', ') : (cfg.toOptions || '')}
                                              onChange={(e) => setCfg({
                                                toOptions: e.target.value.split(',').map(v => v.trim()).filter(Boolean)
                                              })}
                                            />
                                          </div>
                                          <div>
                                            <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '2px' }}>
                                              Default Formula
                                            </label>
                                            <select
                                              className={styles.formInput}
                                              style={{ padding: '5px 8px', fontSize: '12px' }}
                                              value={cfg.defaultFormulaType || 'RATE_X_KL'}
                                              onChange={(e) => setCfg({ defaultFormulaType: e.target.value })}
                                            >
                                              <option value="RATE_X_KL">RATE × KL (Flat)</option>
                                              <option value="RATE_X_KL_X_RTKM">RATE × KL × RTKM</option>
                                            </select>
                                          </div>
                                        </div>

                                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                                          <input
                                            type="checkbox"
                                            checked={Boolean(cfg.enableDistanceSlabs)}
                                            onChange={(e) => setCfg({
                                              enableDistanceSlabs: e.target.checked,
                                              slabs: e.target.checked && (!cfg.slabs || cfg.slabs.length === 0)
                                                ? [
                                                  { label: 'ABOVE 60KM', formulaType: 'RATE_X_KL_X_RTKM' },
                                                  { label: 'BELOW 60KM', formulaType: 'RATE_X_KL' }
                                                ]
                                                : cfg.slabs
                                            })}
                                          />
                                          <span>Enable Distance Slabs (e.g. ABOVE 60KM / BELOW 60KM)</span>
                                        </label>

                                        {cfg.enableDistanceSlabs && (
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', paddingLeft: '8px', borderLeft: '2px solid #bfdbfe' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                              <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#475569' }}>Slabs:</span>
                                              <button
                                                type="button"
                                                onClick={() => setCfg({
                                                  slabs: [...(cfg.slabs || []), { label: '', formulaType: 'RATE_X_KL_X_RTKM' }]
                                                })}
                                                style={{ fontSize: '10.5px', fontWeight: 700, color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', padding: '1px 7px', cursor: 'pointer' }}
                                              >
                                                + Add Slab
                                              </button>
                                            </div>
                                            {(cfg.slabs || []).map((sl, sIdx) => (
                                              <div key={sIdx} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr auto', gap: '6px' }}>
                                                <input
                                                  type="text"
                                                  className={styles.formInput}
                                                  style={{ padding: '4px 8px', fontSize: '11.5px' }}
                                                  placeholder="e.g. ABOVE 60KM"
                                                  value={sl.label}
                                                  onChange={(e) => setCfg({
                                                    slabs: (cfg.slabs || []).map((x, j) => j === sIdx ? { ...x, label: e.target.value } : x)
                                                  })}
                                                />
                                                <select
                                                  className={styles.formInput}
                                                  style={{ padding: '4px 8px', fontSize: '11.5px' }}
                                                  value={sl.formulaType || 'RATE_X_KL_X_RTKM'}
                                                  onChange={(e) => setCfg({
                                                    slabs: (cfg.slabs || []).map((x, j) => j === sIdx ? { ...x, formulaType: e.target.value } : x)
                                                  })}
                                                >
                                                  <option value="RATE_X_KL_X_RTKM">RATE × KL × RTKM</option>
                                                  <option value="RATE_X_KL">RATE × KL (Flat)</option>
                                                </select>
                                                <button
                                                  type="button"
                                                  onClick={() => setCfg({ slabs: (cfg.slabs || []).filter((_, j) => j !== sIdx) })}
                                                  style={{ padding: '4px 7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', borderRadius: '6px', cursor: 'pointer' }}
                                                >
                                                  <X size={12} />
                                                </button>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Type of Company</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Pvt Ltd, Partnership, Proprietorship, LLP..."
                        value={formData.companyType || ''}
                        onChange={(e) => setFormData({ ...formData, companyType: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Operational Notes / State</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Primary Transport Division, Odisha"
                        value={formData.description || ''}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      />
                    </div>
                  </>
                )}

                {/* Special dynamic fields for Customer Master */}
                {pageId === 'customer-master' && (
                  <>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Customer / Client Name *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Reliance Petroleum Logistics"
                        value={formData.name || ''}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>GSTN Number</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 24AAACR1234F1Z9"
                          value={formData.gstn || ''}
                          onChange={(e) => setFormData({ ...formData, gstn: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Contact Mobile</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. +91 288 661100"
                          value={formData.mobile || ''}
                          onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Bank Name</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. HDFC Corporate"
                          value={formData.bankName || ''}
                          onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Bank A/C Number</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 502000881921"
                          value={formData.accountNo || formData.accountNumber || ''}
                          onChange={(e) => setFormData({ ...formData, accountNo: e.target.value, accountNumber: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Billing Address</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Motikhavdi, Jamnagar, Gujarat"
                          value={formData.address || ''}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Opening Balance (₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="e.g. 1820000"
                          value={formData.openBal !== undefined && formData.openBal !== null ? formData.openBal : ''}
                          onChange={(e) => setFormData({ ...formData, openBal: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Opening Balance Date</label>
                        <input
                          type="date"
                          className={styles.formInput}
                          value={formData.openingBalanceDate || new Date().toISOString().split('T')[0]}
                          onChange={(e) => setFormData({ ...formData, openingBalanceDate: e.target.value })}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Special dynamic fields for Account Ledger (Categorized as per Note 8) */}
                {pageId === 'account-ledger' && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Ledger Name *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Maa Tarini Auto Garage"
                          value={formData.name || ''}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          required
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Ledger Category *</label>
                        <select
                          className={styles.formInput}
                          value={formData.category || 'GARAGE'}
                          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                          required
                        >
                          <option value="GARAGE">GARAGE (Vehicle Maintenance / Workshop)</option>
                          <option value="SPARE">SPARE (Spare Parts Depot)</option>
                          <option value="BATTERY">BATTERY (Battery Supplier / Overhaul)</option>
                          <option value="TYRE">TYRE (Tyre Supplier / Retreading)</option>
                          <option value="DRIVER">DRIVER (Driver Advance / Settlement)</option>
                          <option value="TT">TT (Vehicle Individual Ledger)</option>
                          <option value="SALARY">SALARY (Employee / Crew Payroll)</option>
                          <option value="CUSTOMER">CUSTOMER (Incoming Freight / Client)</option>
                          <option value="COMPANY">COMPANY (Inter-Company Transactions)</option>
                          <option value="BANK / CASH">BANK / CASH (Bank Accounts & Liquid Funds)</option>
                          <option value="OTHER">OTHER (General Miscellaneous Ledger)</option>
                        </select>
                      </div>
                    </div>

                    {/* Financial Particulars matching Note 8.1 */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Opening Balance (Previous ₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="0"
                          value={formData.openingBalance !== undefined && formData.openingBalance !== null ? formData.openingBalance : ''}
                          onChange={(e) => setFormData({ ...formData, openingBalance: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Opening Balance Date</label>
                        <input
                          type="date"
                          className={styles.formInput}
                          value={formData.openingBalanceDate || new Date().toISOString().split('T')[0]}
                          onChange={(e) => setFormData({ ...formData, openingBalanceDate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Purchase (Diesel/Maint ₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="0"
                          value={formData.purchase !== undefined && formData.purchase !== null ? formData.purchase : ''}
                          onChange={(e) => setFormData({ ...formData, purchase: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Payment (Amount Paid ₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="0"
                          value={formData.payment !== undefined && formData.payment !== null ? formData.payment : ''}
                          onChange={(e) => setFormData({ ...formData, payment: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Debit (Amount Debited ₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="0"
                          value={formData.debit !== undefined && formData.debit !== null ? formData.debit : ''}
                          onChange={(e) => setFormData({ ...formData, debit: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Credit (Amount Credited ₹)</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          placeholder="0"
                          value={formData.credit !== undefined && formData.credit !== null ? formData.credit : ''}
                          onChange={(e) => setFormData({ ...formData, credit: sanitizeNumericInput(e.target.value) })}
                        />
                      </div>
                    </div>

                    {/* Auto-calculated closing balance with formula note */}
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#166534', textTransform: 'uppercase' }}>
                        Auto-Calculated Closing Balance
                      </div>
                      <div style={{ fontSize: '16px', fontWeight: '900', color: '#15803d', marginTop: '2px' }}>
                        ₹ {(Number(formData.openingBalance || 0) + Number(formData.debit || 0) - Number(formData.credit || 0)).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '11px', color: '#166534', marginTop: '2px' }}>
                        Formula: Closing Balance = Opening Balance ({Number(formData.openingBalance || 0)}) + Debit ({Number(formData.debit || 0)}) - Credit ({Number(formData.credit || 0)})
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Nickname / Trade Name</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. KASP Cuttack"
                          value={formData.nickname || ''}
                          onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Account Group</label>
                        <select
                          className={styles.formInput}
                          value={formData.accountGroup || 'Sundry Creditors / Vendors'}
                          onChange={(e) => setFormData({ ...formData, accountGroup: e.target.value })}
                        >
                          <option value="Sundry Creditors / Vendors">Sundry Creditors / Vendors</option>
                          <option value="Sundry Debtors / Clients">Sundry Debtors / Clients</option>
                          <option value="Bank Accounts">Bank Accounts</option>
                          <option value="Cash Accounts">Cash Accounts</option>
                          <option value="Direct Expenses">Direct Expenses</option>
                          <option value="Indirect Expenses">Indirect Expenses</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Contact Mobile</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. +91 98610 88291"
                          value={formData.mobile || ''}
                          onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>GSTN</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="GSTIN Number"
                          value={formData.gstn || ''}
                          onChange={(e) => setFormData({ ...formData, gstn: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Bank Name</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. Canara Bank"
                          value={formData.bankName || ''}
                          onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Bank A/C Number</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Bank Account Number"
                          value={formData.accountNumber || ''}
                          onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Address</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Cuttack Road, Bhubaneswar"
                        value={formData.address || ''}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      />
                    </div>
                  </>
                )}

                {/* Special dynamic fields for Freight Master (Driven by Company Master Rate Logic) */}
                {pageId === 'freight-master' && (() => {
                  const currentComp = formData.companyName || formData.company || formData.companyId || '';
                  const currentSub = formData.subCompanyName || formData.subCompany || '';
                  const rateCfg = resolveSubCompanyRateConfig(currentComp, currentSub);
                  const isSlabMode = rateCfg.rateLogicType !== 'FROM_TO';

                  const slabs = rateCfg.slabs || [];
                  const currentSlab = formData.distanceSlab || (slabs[0]?.label || (isSlabMode ? 'ABOVE 30KM' : 'FLAT'));
                  const matchedSlab = slabs.find(sl => sl.label.toLowerCase() === String(currentSlab).toLowerCase());
                  const activeFormula = matchedSlab?.formulaType || formData.formulaType || rateCfg.defaultFormulaType || 'RATE_X_KL_X_RTKM';
                  const isFlatFormula = activeFormula === 'RATE_X_KL';

                  const currentKl = Number(formData.capacityKL || formData.kl || 20);
                  const currentRate = formData.rate !== undefined && formData.rate !== null && formData.rate !== '' ? Number(formData.rate) : 0;
                  const computedBase = Number((currentRate * currentKl).toFixed(2));

                  // Filter Plant Master records for selected Company & Sub-Company
                  const selCompNorm = String(currentComp).trim().toLowerCase();
                  const selSubNorm = String(currentSub).trim().toLowerCase();
                  const matchedCompObj = companies.find(c =>
                    (c.name || '').toLowerCase() === selCompNorm ||
                    (c.code || '').toLowerCase() === selCompNorm ||
                    c.id === currentComp
                  );
                  const matchingPlants = (plants || []).filter(p => {
                    if (p.isActive === false) return false;
                    const pCompName = (p.companyName || '').trim().toLowerCase();
                    const pSubName = (p.subCompanyName || p.subCompany || '').trim().toLowerCase();
                    const compMatch = !selCompNorm || p.companyId === matchedCompObj?.id || pCompName === selCompNorm || (matchedCompObj?.name && pCompName === matchedCompObj.name.toLowerCase());
                    const subMatch = !selSubNorm || pSubName === selSubNorm || (p.subCompanyId && p.subCompanyId.toLowerCase() === selSubNorm);
                    return compMatch && subMatch;
                  });

                  const availableSubs = currentComp
                    ? getSubCompaniesForCompany(currentComp).filter(s => !(s.name || '').toUpperCase().includes('RELIANCE'))
                    : [];

                  return (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Select Company *</label>
                          <select
                            className={styles.formInput}
                            value={currentComp}
                            onChange={(e) => handleCompanySelect(e.target.value)}
                            required
                          >
                            <option value="">Select Company...</option>
                            {companies.map(c => {
                              const desc = c.description && c.description !== c.name ? ` (${c.description})` : '';
                              return (
                                <option key={c.id || c.name} value={c.name}>
                                  {c.name}{desc}
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Sub-Company / Client *</label>
                          <select
                            className={styles.formInput}
                            value={currentSub}
                            onChange={(e) => {
                              const val = e.target.value;
                              const matched = availableSubs.find(s => s.name === val || s.id === val);
                              const sName = matched ? matched.name : val;
                              const sId = matched ? matched.id : val;
                              const nextCfg = resolveSubCompanyRateConfig(currentComp, sName);
                              const nextFirstSlab = (nextCfg.slabs || [])[0];
                              setFormData(prev => ({
                                ...prev,
                                subCompanyId: sId,
                                subCompanyName: sName,
                                subCompany: sName,
                                routeFrom: nextCfg.rateLogicType === 'FROM_TO' ? (nextCfg.fixedFrom || '') : '',
                                routeTo: nextCfg.rateLogicType === 'FROM_TO' ? (nextCfg.toOptions?.[0] || '') : 'Anywhere',
                                distanceSlab: nextCfg.rateLogicType === 'SLAB_DROPDOWN'
                                  ? (nextFirstSlab?.label || 'ABOVE 30KM')
                                  : (nextCfg.enableDistanceSlabs ? (nextFirstSlab?.label || 'ABOVE 60KM') : 'FLAT'),
                                formulaType: nextFirstSlab?.formulaType || nextCfg.defaultFormulaType || 'RATE_X_KL_X_RTKM',
                                rate: ''
                              }));
                            }}
                            required
                            disabled={!currentComp}
                          >
                            <option value="">
                              {!currentComp
                                ? '— First select Company above —'
                                : availableSubs.length === 0
                                  ? 'No sub-companies found'
                                  : 'Select Sub-Company / Client...'}
                            </option>
                            {availableSubs.map(s => (
                              <option key={s.id || s.name} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                            {currentSub && !availableSubs.some(s => s.name.toLowerCase() === currentSub.toLowerCase()) && (
                              <option value={currentSub}>{currentSub}</option>
                            )}
                          </select>
                        </div>
                      </div>

                      {!currentSub ? (
                        <div style={{
                          padding: '24px 16px',
                          background: 'var(--bg-main, #f8fafc)',
                          borderRadius: '8px',
                          textAlign: 'center',
                          color: 'var(--text-secondary)',
                          fontSize: '13px',
                          marginTop: '6px',
                          border: '1px dashed var(--border-color, #e2e8f0)'
                        }}>
                          Please select <strong>Company</strong> and <strong>Sub-Company / Client</strong> above to load rate configuration from Company Master.
                        </div>
                      ) : (
                        <>
                          {/* Rate Logic Mode Pill Indicator */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', marginBottom: '10px', fontSize: '11.5px', color: '#1e40af', fontWeight: 700 }}>
                            <span>
                              Mode: {isSlabMode ? 'Distance Slab Dropdown (Plant → Anywhere)' : 'From → To Route Pricing'}
                            </span>
                            <span>
                              Formula: {isFlatFormula ? 'RATE × KL' : 'RATE × KL × RTKM'}
                            </span>
                          </div>

                          {/* Route From / Route To Row */}
                          {isSlabMode ? (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Route From (Plant Code)</label>
                                <select
                                  className={styles.formInput}
                                  value={formData.routeFrom || ''}
                                  onChange={(e) => setFormData({ ...formData, routeFrom: e.target.value })}
                                >
                                  <option value="">
                                    {matchingPlants.length > 0
                                      ? 'Select Plant Code...'
                                      : 'No plants in Plant Master for this Sub-Company'}
                                  </option>
                                  {matchingPlants.map(p => (
                                    <option key={p.id} value={p.plantCode || p.plantName}>
                                      {p.plantCode}{p.location ? ` — ${p.location}` : ''}
                                    </option>
                                  ))}
                                  {formData.routeFrom && formData.routeFrom !== 'Terminal' && !matchingPlants.some(p => (p.plantCode || p.plantName) === formData.routeFrom) && (
                                    <option value={formData.routeFrom}>{formData.routeFrom}</option>
                                  )}
                                </select>
                              </div>

                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Route To / Destination</label>
                                <input
                                  type="text"
                                  className={styles.formInput}
                                  value="Anywhere"
                                  disabled
                                  readOnly
                                  style={{ background: '#f1f5f9', cursor: 'not-allowed', fontWeight: '600', color: 'var(--text-secondary)' }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Route From *</label>
                                {rateCfg.fixedFrom ? (
                                  <input
                                    type="text"
                                    className={styles.formInput}
                                    value={rateCfg.fixedFrom}
                                    disabled
                                    readOnly
                                    style={{ background: '#f1f5f9', cursor: 'not-allowed', fontWeight: '700' }}
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    className={styles.formInput}
                                    placeholder="e.g. KAKINADA / VIZAK / Plant"
                                    value={formData.routeFrom || ''}
                                    onChange={(e) => setFormData({ ...formData, routeFrom: e.target.value })}
                                    required
                                  />
                                )}
                              </div>

                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Route To / Destination *</label>
                                {(rateCfg.toOptions || []).length > 0 ? (
                                  <select
                                    className={styles.formInput}
                                    value={formData.routeTo || rateCfg.toOptions[0]}
                                    onChange={(e) => setFormData({ ...formData, routeTo: e.target.value })}
                                    required
                                  >
                                    {rateCfg.toOptions.map(opt => (
                                      <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                    {formData.routeTo && !rateCfg.toOptions.includes(formData.routeTo) && (
                                      <option value={formData.routeTo}>{formData.routeTo}</option>
                                    )}
                                  </select>
                                ) : (
                                  <div style={{ display: 'flex', gap: '6px' }}>
                                    <input
                                      type="text"
                                      list="freightPlantROList"
                                      className={styles.formInput}
                                      placeholder="Select associated RO or ANYWHERE"
                                      value={formData.routeTo || ''}
                                      onChange={(e) => setFormData({ ...formData, routeTo: e.target.value })}
                                      required
                                    />
                                    <datalist id="freightPlantROList">
                                      {(() => {
                                        const fromVal = String(formData.routeFrom || formData.plantCode || '').trim().toLowerCase();
                                        const matchedPlant = plants.find(
                                          (p) =>
                                            String(p.plantCode || p.code || '').toLowerCase() === fromVal ||
                                            String(p.id || '').toLowerCase() === fromVal ||
                                            String(p.location || p.plantName || '').toLowerCase() === fromVal
                                        );
                                        const plantROs = (ros || []).filter((r) => {
                                          if (!fromVal) return true;
                                          const rPlantId = String(r.plantId || '').toLowerCase();
                                          const rPlantName = String(r.plantName || '').toLowerCase();
                                          const pCode = String(matchedPlant?.plantCode || matchedPlant?.code || fromVal).toLowerCase();
                                          const pId = String(matchedPlant?.id || '').toLowerCase();
                                          return (
                                            (pId && rPlantId === pId) ||
                                            (pCode && (rPlantName.includes(pCode) || rPlantId === pCode)) ||
                                            rPlantName.includes(fromVal)
                                          );
                                        });
                                        return plantROs.map((r) => (
                                          <option key={r.id || r.roCode} value={r.roName || r.roCode}>
                                            {`${r.roCode ? `${r.roCode} — ` : ''}${r.roName || ''}`}
                                          </option>
                                        ));
                                      })()}
                                    </datalist>
                                    <button
                                      type="button"
                                      onClick={() => setFormData({ ...formData, routeTo: 'ANYWHERE' })}
                                      style={{
                                        padding: '0 10px',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        borderRadius: '6px',
                                        border: '1px solid #cbd5e1',
                                        background: (formData.routeTo || '').toUpperCase() === 'ANYWHERE' ? '#2563eb' : '#f8fafc',
                                        color: (formData.routeTo || '').toUpperCase() === 'ANYWHERE' ? '#ffffff' : '#334155',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap'
                                      }}
                                    >
                                      Anywhere
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Distance Slab Dropdown (when SLAB_DROPDOWN or FROM_TO with slabs enabled) */}
                          {(isSlabMode || (rateCfg.enableDistanceSlabs && slabs.length > 0)) && (
                            <div className={styles.formGroup}>
                              <label className={styles.formLabel}>Distance Slab *</label>
                              <select
                                className={styles.formInput}
                                value={currentSlab}
                                onChange={(e) => {
                                  const newSlabLabel = e.target.value;
                                  const slObj = slabs.find(sl => sl.label === newSlabLabel);
                                  setFormData(prev => ({
                                    ...prev,
                                    distanceSlab: newSlabLabel,
                                    formulaType: slObj?.formulaType || prev.formulaType || 'RATE_X_KL_X_RTKM'
                                  }));
                                }}
                                required
                              >
                                {slabs.map((sl, sIdx) => (
                                  <option key={sIdx} value={sl.label}>
                                    {sl.label} ({sl.formulaType === 'RATE_X_KL' ? 'RATE × KL' : 'RATE × KL × RTKM'})
                                  </option>
                                ))}
                                {currentSlab && !slabs.some(sl => sl.label === currentSlab) && (
                                  <option value={currentSlab}>{currentSlab}</option>
                                )}
                              </select>
                            </div>
                          )}

                          {/* Capacity (KL) & Freight Rate (Multi-row Add on Create, Single on Edit) */}
                          {!editingRecord ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <label className={styles.formLabel} style={{ margin: 0 }}>
                                  Capacity (KL) &amp; Freight Rate {isFlatFormula ? '(₹ / KL)' : '(₹ / KL / KM)'} *
                                </label>
                                <button
                                  type="button"
                                  className="omlv-btn omlv-btn-accent"
                                  style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                                  onClick={() => {
                                    const currentRows = Array.isArray(formData.capacityRates) && formData.capacityRates.length > 0
                                      ? formData.capacityRates
                                      : [{ capacityKL: currentKl, rate: formData.rate || '' }];
                                    const klPool = [12, 14, 20, 24, 25, 28, 29, 35];
                                    const used = new Set(currentRows.map(r => Number(r.capacityKL)));
                                    const nextKl = klPool.find(k => !used.has(k)) || 20;
                                    setFormData(prev => ({
                                      ...prev,
                                      capacityRates: [...currentRows, { capacityKL: nextKl, rate: '' }]
                                    }));
                                  }}
                                >
                                  <Plus size={14} />
                                  <span>Add</span>
                                </button>
                              </div>

                              {(Array.isArray(formData.capacityRates) && formData.capacityRates.length > 0
                                ? formData.capacityRates
                                : [{ capacityKL: currentKl, rate: formData.rate || '' }]
                              ).map((rowItem, rIdx, arr) => {
                                const rowKl = Number(rowItem.capacityKL || 20);
                                const rowRate = Number(rowItem.rate || 0);
                                const rowBase = rowKl * rowRate;

                                return (
                                  <div
                                    key={rIdx}
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns: arr.length > 1 ? '1fr 1.2fr auto' : '1fr 1.2fr',
                                      gap: '10px',
                                      alignItems: 'center',
                                      padding: '10px 12px',
                                      borderRadius: '8px',
                                      background: 'var(--bg-app)',
                                      border: '1px solid var(--border-color)'
                                    }}
                                  >
                                    <select
                                      className={styles.formInput}
                                      value={rowKl}
                                      onChange={(e) => {
                                        const newKl = Number(e.target.value);
                                        const next = arr.map((item, idx) => idx === rIdx ? { ...item, capacityKL: newKl } : item);
                                        setFormData(prev => ({
                                          ...prev,
                                          capacityRates: next,
                                          capacityKL: next[0]?.capacityKL || newKl,
                                          kl: next[0]?.capacityKL || newKl
                                        }));
                                      }}
                                      required
                                    >
                                      {[12, 14, 20, 24, 25, 28, 29, 35].map(kl => (
                                        <option key={kl} value={kl}>{kl} KL</option>
                                      ))}
                                    </select>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <input
                                        type="number"
                                        step="0.0001"
                                        className={styles.formInput}
                                        placeholder={isFlatFormula ? 'e.g. 160.20' : 'e.g. 2.7749'}
                                        value={rowItem.rate !== undefined && rowItem.rate !== null ? rowItem.rate : ''}
                                        onChange={(e) => {
                                          const val = sanitizeNumericInput(e.target.value);
                                          const next = arr.map((item, idx) => idx === rIdx ? { ...item, rate: val } : item);
                                          setFormData(prev => ({
                                            ...prev,
                                            capacityRates: next,
                                            rate: next[0]?.rate ?? val
                                          }));
                                        }}
                                        required
                                      />
                                      <span style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                                        ₹{rowBase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </span>
                                    </div>

                                    {arr.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = arr.filter((_, idx) => idx !== rIdx);
                                          setFormData(prev => ({
                                            ...prev,
                                            capacityRates: next,
                                            capacityKL: next[0]?.capacityKL || 20,
                                            kl: next[0]?.capacityKL || 20,
                                            rate: next[0]?.rate || ''
                                          }));
                                        }}
                                        style={{
                                          width: '32px',
                                          height: '32px',
                                          borderRadius: '6px',
                                          border: '1px solid var(--danger-border)',
                                          background: 'var(--danger-light)',
                                          color: 'var(--danger)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          cursor: 'pointer'
                                        }}
                                        title="Remove row"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Capacity (KL) *</label>
                                <select
                                  className={styles.formInput}
                                  value={currentKl}
                                  onChange={(e) => {
                                    const newKl = Number(e.target.value);
                                    setFormData(prev => ({ ...prev, capacityKL: newKl, kl: newKl }));
                                  }}
                                  required
                                >
                                  {[12, 14, 20, 24, 25, 28, 29, 35].map(kl => (
                                    <option key={kl} value={kl}>{kl} KL</option>
                                  ))}
                                </select>
                              </div>

                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>
                                  Freight Rate {isFlatFormula ? '(₹ / KL)' : '(₹ / KL / KM)'} *
                                </label>
                                <input
                                  type="number"
                                  step="0.0001"
                                  className={styles.formInput}
                                  placeholder={isFlatFormula ? 'e.g. 160.20 or 3250' : 'e.g. 2.7749'}
                                  value={formData.rate !== undefined && formData.rate !== null ? formData.rate : ''}
                                  onChange={(e) => setFormData({ ...formData, rate: sanitizeNumericInput(e.target.value) })}
                                  required
                                />
                              </div>
                            </div>
                          )}

                          {/* Live Formula Preview Card */}
                          <div style={{
                            padding: '14px 18px',
                            background: 'var(--bg-main, #f8fafc)',
                            border: '1px solid var(--border-color, #e2e8f0)',
                            borderRadius: '8px',
                            marginTop: '8px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            <div>
                              <div style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', color: 'var(--text-secondary)', letterSpacing: '0.5px' }}>
                                FORMULA: {isFlatFormula ? 'RATE × KL' : 'RATE × KL × RTKM'}
                              </div>
                              <div style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '4px', fontWeight: '600' }}>
                                {isFlatFormula
                                  ? `₹ ${formData.rate || 0} × ${currentKl} KL`
                                  : `₹ ${formData.rate || 0} × ${currentKl} KL × RTKM (per trip)`}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                {isFlatFormula ? 'Flat Freight' : 'Rate × KL (Per KM)'}
                              </div>
                              <div style={{ fontSize: '20px', fontWeight: '800', color: isFlatFormula ? '#059669' : 'var(--primary)' }}>
                                ₹ {computedBase.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>
                          </div>
                        </>
                      )}
                    </>
                  );
                })()}

                {/* Special dynamic fields for Toll Master (Fastag ID completely removed) */}
                {(pageId === 'toll-master' || pageId === 'tt-loading-report') && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Date & Time *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. 18-Sep-2026 14:22"
                          value={formData.dateTime || formData.date || ''}
                          onChange={(e) => setFormData({ ...formData, dateTime: e.target.value, date: e.target.value })}
                          required
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>TT / Vehicle No *</label>
                        <select
                          className={styles.formInput}
                          value={formData.ttNumber || formData.tt || ''}
                          onChange={(e) => setFormData({ ...formData, ttNumber: e.target.value, tt: e.target.value })}
                          required
                        >
                          <option value="">Select TT Vehicle...</option>
                          {tts.map(t => (
                            <option key={t.id} value={t.ttNumber || t.id}>{t.ttNumber || t.id}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Toll Plaza Name / Description *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. Panikoili Toll Plaza (NH-16)"
                        value={formData.description || formData.plaza || ''}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value, plaza: e.target.value })}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Toll Amount (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        className={styles.formInput}
                        placeholder="e.g. 385.00"
                        value={formData.debitAmount !== undefined && formData.debitAmount !== null ? formData.debitAmount : (formData.amount !== undefined && formData.amount !== null ? formData.amount : '')}
                        onChange={(e) => {
                          const sanitized = sanitizeNumericInput(e.target.value);
                          setFormData({ ...formData, debitAmount: sanitized, amount: sanitized });
                        }}
                        required
                      />
                    </div>
                  </>
                )}

                {/* Special dynamic fields for User Management & Screen Access (create-user & user-screen-access) */}
                {isUserPage && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Staff Name (From Employee Master) *</label>
                        <select
                          className={styles.formInput}
                          value={formData.name || ''}
                          onChange={(e) => {
                            const selectedName = e.target.value;
                            const emp = (employees || []).find((em) => String(em.name || '') === selectedName);
                            setFormData({
                              ...formData,
                              name: selectedName,
                              employeeId: emp?.id || formData.employeeId || '',
                              mobile: emp?.mobile || emp?.phone || formData.mobile || ''
                            });
                          }}
                          required
                        >
                          <option value="">-- Select Staff from Employee Master --</option>
                          {(employees || []).map((emp) => (
                            <option key={emp.id || emp.name} value={emp.name}>
                              {emp.name}{emp.designation || emp.role ? ` — ${emp.designation || emp.role}` : ''}
                            </option>
                          ))}
                          {formData.name && !(employees || []).some((em) => String(em.name || '') === formData.name) && (
                            <option value={formData.name}>{formData.name}</option>
                          )}
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Login User ID *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="e.g. sunil_ops"
                          value={formData.userId || ''}
                          onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Password *</label>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="Set user password"
                          value={formData.password || ''}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                          required
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>System Role *</label>
                        <select
                          className={styles.formInput}
                          value={formData.role || 'Fleet Manager'}
                          onChange={(e) => {
                            const newRole = e.target.value;
                            const defaultPerms = userService.getDefaultPermissionsForRole(newRole);
                            setFormData({
                              ...formData,
                              role: newRole,
                              permissions: defaultPerms
                            });
                          }}
                          required
                        >
                          {SYSTEM_ROLES.map(r => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Granular Software-Wide Screen Access & CRUD Permissions Matrix */}
                    <div className={styles.formGroup} style={{ marginTop: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <label className={styles.formLabel} style={{ margin: 0, fontWeight: '700', fontSize: '13px' }}>
                            Complete Software Access &amp; CRUD Permissions ({SOFTWARE_SCREENS.length} Modules):
                          </label>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>
                            Give exact View (Read), Create, Edit, and Delete rights across all Masters, Portals, Loading, Accounts, Assets, Maintenance &amp; Approvals
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => {
                              const norm = userService.normalizeUserPermissions(formData.permissions, formData.role);
                              const updated = { ...norm };
                              SOFTWARE_SCREENS.forEach(screen => {
                                updated[screen.id] = { read: true, create: true, update: true, delete: true };
                              });
                              setFormData({ ...formData, permissions: updated });
                            }}
                            style={{ background: 'var(--primary-light)', border: '1px solid var(--primary)', color: 'var(--primary)', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                          >
                            Full CRUD All
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const norm = userService.normalizeUserPermissions(formData.permissions, formData.role);
                              const updated = { ...norm };
                              SOFTWARE_SCREENS.forEach(screen => {
                                updated[screen.id] = { read: true, create: false, update: false, delete: false };
                              });
                              setFormData({ ...formData, permissions: updated });
                            }}
                            style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                          >
                            Read Only All
                          </button>
                          {permCategoryFilter !== 'All' && (
                            <button
                              type="button"
                              onClick={() => {
                                const norm = userService.normalizeUserPermissions(formData.permissions, formData.role);
                                const updated = { ...norm };
                                SOFTWARE_SCREENS.filter(s => s.category === permCategoryFilter).forEach(screen => {
                                  updated[screen.id] = { read: true, create: true, update: true, delete: true };
                                });
                                setFormData({ ...formData, permissions: updated });
                              }}
                              style={{ background: '#ecfdf5', border: '1px solid #10b981', color: '#059669', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                            >
                              Allow Category ({permCategoryFilter})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const def = userService.getDefaultPermissionsForRole(formData.role || 'Fleet Manager');
                              setFormData({ ...formData, permissions: def });
                            }}
                            style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                          >
                            Role Defaults
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = {};
                              SOFTWARE_SCREENS.forEach(screen => {
                                updated[screen.id] = { read: false, create: false, update: false, delete: false };
                              });
                              setFormData({ ...formData, permissions: updated });
                            }}
                            style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', color: 'var(--danger)', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                          >
                            Clear All
                          </button>
                        </div>
                      </div>

                      {/* Category Filter Pills & Module Search */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          {SCREEN_CATEGORIES.map(cat => {
                            const isSelected = permCategoryFilter === cat;
                            const catScreens = cat === 'All' ? SOFTWARE_SCREENS : SOFTWARE_SCREENS.filter(s => s.category === cat);
                            const normP = userService.normalizeUserPermissions(formData.permissions, formData.role);
                            const enabledInCat = catScreens.filter(s => normP[s.id]?.read).length;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setPermCategoryFilter(cat)}
                                style={{
                                  padding: '3px 9px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                  border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                                  background: isSelected ? 'var(--primary)' : 'var(--bg-app)',
                                  color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <span>{cat}</span>
                                <span style={{
                                  fontSize: '10px',
                                  opacity: 0.9,
                                  background: isSelected ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.06)',
                                  padding: '0 5px',
                                  borderRadius: '999px'
                                }}>
                                  {enabledInCat}/{catScreens.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          className={styles.formInput}
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          placeholder="Search modules / screens (e.g. Loading, Battery, Garage, Accounts, Passing)..."
                          value={permSearch}
                          onChange={(e) => setPermSearch(e.target.value)}
                        />
                      </div>

                      {/* Permissions Matrix Table */}
                      <div
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          maxHeight: '300px',
                          overflowY: 'auto'
                        }}
                      >
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                          <thead>
                            <tr style={{ background: 'var(--bg-app)', borderBottom: '1px solid var(--border-color)', position: 'sticky', top: 0, zIndex: 2 }}>
                              <th style={{ padding: '8px 12px', fontWeight: '700', color: 'var(--text-secondary)' }}>Software Screen / Module</th>
                              <th style={{ padding: '8px 8px', textAlign: 'center', fontWeight: '700', color: '#0284c7' }} title="Read / View page & details">Read</th>
                              <th style={{ padding: '8px 8px', textAlign: 'center', fontWeight: '700', color: '#16a34a' }} title="Create new entry or import">Create</th>
                              <th style={{ padding: '8px 8px', textAlign: 'center', fontWeight: '700', color: '#ca8a04' }} title="Edit / Update existing entry">Edit</th>
                              <th style={{ padding: '8px 8px', textAlign: 'center', fontWeight: '700', color: '#dc2626' }} title="Delete / Deactivate entry">Delete</th>
                              <th style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '700', color: 'var(--text-muted)' }} title="Toggle all actions for this screen">All</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(() => {
                              const normPerms = userService.normalizeUserPermissions(formData.permissions, formData.role);

                              const toggleAction = (screenId, act, checked) => {
                                const currentScreen = { ...(normPerms[screenId] || { read: false, create: false, update: false, delete: false }) };
                                if (act === 'all') {
                                  const isAllOn = currentScreen.read && currentScreen.create && currentScreen.update && currentScreen.delete;
                                  const targetState = !isAllOn;
                                  currentScreen.read = targetState;
                                  currentScreen.create = targetState;
                                  currentScreen.update = targetState;
                                  currentScreen.delete = targetState;
                                } else {
                                  currentScreen[act] = checked;
                                  // Auto-enable read if create/edit/delete enabled
                                  if (checked && (act === 'create' || act === 'update' || act === 'delete')) {
                                    currentScreen.read = true;
                                  }
                                  // Auto-disable create/edit/delete if read revoked
                                  if (!checked && act === 'read') {
                                    currentScreen.create = false;
                                    currentScreen.update = false;
                                    currentScreen.delete = false;
                                  }
                                }

                                setFormData({
                                  ...formData,
                                  permissions: {
                                    ...normPerms,
                                    [screenId]: currentScreen
                                  }
                                });
                              };

                              const filteredScreens = SOFTWARE_SCREENS.filter(s => {
                                const matchCat = permCategoryFilter === 'All' || s.category === permCategoryFilter;
                                const q = permSearch.trim().toLowerCase();
                                const matchQ = !q || s.label.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
                                return matchCat && matchQ;
                              });

                              if (filteredScreens.length === 0) {
                                return (
                                  <tr>
                                    <td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                      No software modules matching "{permSearch}".
                                    </td>
                                  </tr>
                                );
                              }

                              let lastCategory = '';
                              return filteredScreens.flatMap((master, idx) => {
                                const rows = [];
                                if (permCategoryFilter === 'All' && !permSearch.trim() && master.category !== lastCategory) {
                                  lastCategory = master.category;
                                  const catScreens = SOFTWARE_SCREENS.filter(s => s.category === master.category);
                                  const catAllOn = catScreens.every(s => {
                                    const sp = normPerms[s.id];
                                    return sp?.read && sp?.create && sp?.update && sp?.delete;
                                  });
                                  rows.push(
                                    <tr key={`cat_${master.category}`} style={{ background: 'var(--bg-app)', borderBottom: '1px solid var(--border-color)' }}>
                                      <td colSpan={5} style={{ padding: '6px 12px', fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--primary)' }}>
                                        {master.category} ({catScreens.length})
                                      </td>
                                      <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated = { ...normPerms };
                                            const target = !catAllOn;
                                            catScreens.forEach(s => {
                                              updated[s.id] = { read: target, create: target, update: target, delete: target };
                                            });
                                            setFormData({ ...formData, permissions: updated });
                                          }}
                                          style={{
                                            fontSize: '10px',
                                            fontWeight: '700',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            border: '1px solid var(--border-color)',
                                            background: catAllOn ? '#dcfce7' : 'var(--bg-surface)',
                                            color: catAllOn ? '#16a34a' : 'var(--text-secondary)',
                                            cursor: 'pointer'
                                          }}
                                          title={`Toggle full access for ${master.category}`}
                                        >
                                          {catAllOn ? 'All ✓' : 'Toggle'}
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                }

                                const p = normPerms[master.id] || { read: false, create: false, update: false, delete: false };
                                const isAllActive = p.read && p.create && p.update && p.delete;
                                const isAnyActive = p.read || p.create || p.update || p.delete;

                                rows.push(
                                  <tr
                                    key={master.id}
                                    style={{
                                      borderBottom: '1px solid var(--border-color)',
                                      background: isAnyActive ? (idx % 2 === 0 ? 'var(--bg-surface)' : 'rgba(2, 132, 199, 0.02)') : 'transparent'
                                    }}
                                  >
                                    <td style={{ padding: '7px 12px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ fontWeight: '600', color: isAnyActive ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                          {master.label}
                                        </span>
                                        <span style={{ fontSize: '10px', background: 'var(--bg-app)', border: '1px solid var(--border-color)', padding: '1px 5px', borderRadius: '3px', color: 'var(--text-muted)' }}>
                                          {master.category}
                                        </span>
                                      </div>
                                    </td>
                                    <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(p.read)}
                                        onChange={(e) => toggleAction(master.id, 'read', e.target.checked)}
                                        style={{ cursor: 'pointer', accentColor: '#0284c7' }}
                                        title={`Read access for ${master.label}`}
                                      />
                                    </td>
                                    <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(p.create)}
                                        onChange={(e) => toggleAction(master.id, 'create', e.target.checked)}
                                        style={{ cursor: 'pointer', accentColor: '#16a34a' }}
                                        title={`Create access for ${master.label}`}
                                      />
                                    </td>
                                    <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(p.update)}
                                        onChange={(e) => toggleAction(master.id, 'update', e.target.checked)}
                                        style={{ cursor: 'pointer', accentColor: '#ca8a04' }}
                                        title={`Edit access for ${master.label}`}
                                      />
                                    </td>
                                    <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(p.delete)}
                                        onChange={(e) => toggleAction(master.id, 'delete', e.target.checked)}
                                        style={{ cursor: 'pointer', accentColor: '#dc2626' }}
                                        title={`Delete access for ${master.label}`}
                                      />
                                    </td>
                                    <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                                      <input
                                        type="checkbox"
                                        checked={isAllActive}
                                        onChange={() => toggleAction(master.id, 'all')}
                                        style={{ cursor: 'pointer' }}
                                        title={`Toggle all CRUD for ${master.label}`}
                                      />
                                    </td>
                                  </tr>
                                );
                                return rows;
                              });
                            })()}
                          </tbody>
                        </table>
                      </div>

                      {/* Permissions Summary Bar */}
                      {(() => {
                        const normPerms = userService.normalizeUserPermissions(formData.permissions, formData.role);
                        const accessible = SOFTWARE_SCREENS.filter(s => normPerms[s.id]?.read).length;
                        let creates = 0;
                        let edits = 0;
                        let deletes = 0;
                        SOFTWARE_SCREENS.forEach(s => {
                          const p = normPerms[s.id];
                          if (p?.create) creates++;
                          if (p?.update) edits++;
                          if (p?.delete) deletes++;
                        });
                        return (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            <div>
                              Configured: <strong>{accessible}</strong> of {SOFTWARE_SCREENS.length} software modules accessible
                            </div>
                            <div style={{ display: 'flex', gap: '6px', fontWeight: '700' }}>
                              <span style={{ color: '#0284c7' }}>View: {accessible}</span>
                              <span>&bull;</span>
                              <span style={{ color: '#16a34a' }}>Add: {creates}</span>
                              <span>&bull;</span>
                              <span style={{ color: '#ca8a04' }}>Edit: {edits}</span>
                              <span>&bull;</span>
                              <span style={{ color: '#dc2626' }}>Delete: {deletes}</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Account Status</label>
                      <select
                        className={styles.formInput}
                        value={formData.status || 'Active'}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  </>
                )}

                {pageId === 'salary-master' && (() => {
                  const selectedTTs = Array.isArray(formData.ttNos) && formData.ttNos.length > 0
                    ? formData.ttNos
                    : String(formData.ttNo || '').split(',').map(s => s.trim()).filter(Boolean);
                  const salaryKind = getSalaryMethodKind(formData.method);
                  const freightOptions = Array.from(new Set([
                    'BPCL',
                    'KCCL',
                    'RELIANCE',
                    ...companies.map(c => c.code || c.name).filter(Boolean),
                    ...allSubCompanies.map(s => s.name).filter(Boolean)
                  ]));
                  return (
                    <>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>TT No (Select Vehicle(s) or ALL) *</label>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => { setSalaryTTSearch(''); setIsSalaryTTModalOpen(true); }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSalaryTTSearch('');
                              setIsSalaryTTModalOpen(true);
                            }
                          }}
                          className={styles.formInput}
                          style={{
                            minHeight: '42px',
                            height: 'auto',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            cursor: 'pointer',
                            padding: '7px 12px',
                            background: 'var(--bg-surface)'
                          }}
                        >
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', flex: 1 }}>
                            {selectedTTs.length === 0 ? (
                              <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                                Click to select TT No(s) or ALL VEHICLES...
                              </span>
                            ) : selectedTTs.includes('ALL VEHICLES') ? (
                              <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: '6px',
                                background: '#dcfce7', color: '#166534', border: '1px solid #86efac',
                                padding: '2px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '700'
                              }}>
                                ALL VEHICLES ({tts.length} TTs)
                                <X
                                  size={13}
                                  style={{ cursor: 'pointer' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFormData(prev => ({ ...prev, ttNos: [], ttNo: '' }));
                                  }}
                                />
                              </span>
                            ) : (
                              selectedTTs.map(ttNum => (
                                <span
                                  key={ttNum}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '5px',
                                    background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe',
                                    padding: '2px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: '700'
                                  }}
                                >
                                  {ttNum}
                                  <X
                                    size={12}
                                    style={{ cursor: 'pointer' }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const next = selectedTTs.filter(t => t !== ttNum);
                                      setFormData(prev => ({ ...prev, ttNos: next, ttNo: next.join(', ') }));
                                    }}
                                  />
                                </span>
                              ))
                            )}
                          </div>
                          <span style={{
                            fontSize: '11.5px', fontWeight: '700', color: 'var(--primary)',
                            background: '#eff6ff', padding: '3px 8px', borderRadius: '6px', flexShrink: 0
                          }}>
                            {selectedTTs.length > 0 ? 'Change' : 'Select TT'}
                          </span>
                        </div>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Freight Select (Freight Report) *</label>
                        <select
                          className={styles.formInput}
                          value={formData.freightLink || ''}
                          onChange={(e) => setFormData({ ...formData, freightLink: e.target.value })}
                          required
                        >
                          <option value="">Select Freight Select (Freight Report)...</option>
                          {freightOptions.map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>Calculation Type *</label>
                        <select
                          className={styles.formInput}
                          value={formData.method || 'Fixed + Per Trip (BPCL/KCCL)'}
                          onChange={(e) => {
                            const nextMethod = e.target.value;
                            const nextKind = getSalaryMethodKind(nextMethod);
                            setFormData(prev => ({
                              ...prev,
                              method: nextMethod,
                              rate: nextKind === 'consolidated' ? '' : prev.rate,
                              fixedAmt: nextKind === 'fixed_trip' ? prev.fixedAmt : '',
                              helperAmt: nextKind === 'km' ? prev.helperAmt : '',
                              freightPercent: nextKind === 'consolidated' ? (prev.freightPercent || 10) : 0
                            }));
                          }}
                          required
                        >
                          <option value="Fixed + Per Trip (BPCL/KCCL)">Fixed + Per Trip (BPCL/KCCL)</option>
                          <option value="KM Rate (Driver + Helper Fixed Amt) [Reliance]">KM Rate (Driver + Helper Fixed Amt) [Reliance]</option>
                          <option value="Consolidated Monthly (10% of Freight Received)">Consolidated Monthly (10% of Freight Received)</option>
                        </select>
                      </div>

                      {salaryKind === 'fixed_trip' && (
                        <>
                          <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Base Fixed Amount (₹) *</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className={styles.formInput}
                              placeholder="e.g. 8500"
                              value={formData.fixedAmt ?? ''}
                              onChange={(e) => setFormData({ ...formData, fixedAmt: sanitizeNumericInput(e.target.value) })}
                              required
                            />
                          </div>

                          <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Per Trip Rate (₹) *</label>
                            <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                className={styles.formInput}
                                style={{ paddingRight: '64px' }}
                                placeholder="e.g. 1200"
                                value={formData.rate ?? ''}
                                onChange={(e) => setFormData({ ...formData, rate: sanitizeNumericInput(e.target.value) })}
                                required
                              />
                              <span style={{
                                position: 'absolute',
                                right: '12px',
                                fontSize: '12.5px',
                                fontWeight: '700',
                                color: 'var(--text-secondary)',
                                pointerEvents: 'none'
                              }}>
                                / trip
                              </span>
                            </div>
                          </div>
                        </>
                      )}

                      {salaryKind === 'km' && (
                        <>
                          <div className={styles.formGroup}>
                            <label className={styles.formLabel}>KM Rate (₹) *</label>
                            <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                className={styles.formInput}
                                style={{ paddingRight: '56px' }}
                                placeholder="Enter rate per km"
                                value={formData.rate ?? ''}
                                onChange={(e) => setFormData({ ...formData, rate: sanitizeNumericInput(e.target.value) })}
                                required
                              />
                              <span style={{
                                position: 'absolute',
                                right: '12px',
                                fontSize: '12.5px',
                                fontWeight: '700',
                                color: 'var(--text-secondary)',
                                pointerEvents: 'none'
                              }}>
                                / km
                              </span>
                            </div>
                          </div>

                          <div className={styles.formGroup}>
                            <label className={styles.formLabel}>Helper Fixed Amt (₹) [Valid only for OMMA Transport Reliance]</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className={styles.formInput}
                              placeholder="e.g. 3500 (optional)"
                              value={formData.helperAmt ?? ''}
                              onChange={(e) => setFormData({ ...formData, helperAmt: sanitizeNumericInput(e.target.value) })}
                            />
                          </div>
                        </>
                      )}

                      {salaryKind === 'consolidated' && (
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Freight Share (%)</label>
                          <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
                            <input
                              type="number"
                              className={styles.formInput}
                              style={{ paddingRight: '165px', fontWeight: '800', background: 'var(--bg-app)', color: '#1d4ed8' }}
                              value={formData.freightPercent ?? 10}
                              readOnly
                            />
                          <div style={{ marginTop: '8px', padding: '10px 12px', borderRadius: '6px', background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '12px', color: '#1e3a8a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <span>
                              Linked to <strong>Client Monthly Freight &amp; Freight Received</strong> ({formData.freightSelect || 'All'} &bull; {selectedTTs.length} TT(s))
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setIsModalOpen(false);
                                window.location.hash = 'client-monthly-freight';
                              }}
                              style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                            >
                              Open Freight Received Page &rarr;
                            </button>
                          </div>
                            <span style={{
                              position: 'absolute',
                              right: '12px',
                              fontSize: '12.5px',
                              fontWeight: '700',
                              color: '#1d4ed8',
                              pointerEvents: 'none'
                            }}>
                              % of Freight Received
                            </span>
                          </div>
                          <div style={{
                            marginTop: '8px',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            background: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            fontSize: '12px',
                            color: '#1e40af',
                            fontWeight: '600'
                          }}>
                            Consolidated Monthly: 10% of the total Freight Received for the selected TT(s) goes as Driver Salary.
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Default config fields for all other pages */}
                {!['plant-master', 'tt-master', 'depo-master', 'ro-master', 'reliance-ro-master', 'employee-master', 'vendor-master', 'company-master', 'customer-master', 'account-ledger', 'freight-master', 'reliance-freight-master', 'toll-master', 'tt-loading-report', 'salary-master', 'create-user', 'user-screen-access'].includes(pageId) && (
                  config.formFields?.map(field => {
                    const val = formData[field.name] !== undefined && formData[field.name] !== null
                      ? formData[field.name]
                      : (formData[field.name.toLowerCase()] !== undefined && formData[field.name.toLowerCase()] !== null
                        ? formData[field.name.toLowerCase()]
                        : '');
                    return (
                      <div key={field.name} className={styles.formGroup}>
                        <label className={styles.formLabel}>{field.label}</label>
                        {field.type === 'select' ? (
                          <select
                            className={styles.formInput}
                            value={val}
                            onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                            required={field.required !== false && !['notes', 'description', 'remarks', 'remark', 'auditnote', 'search'].some(k => field.name.toLowerCase().includes(k))}
                          >
                            <option value="">Select {field.label}...</option>
                            {field.options?.map(opt => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type || 'text'}
                            className={styles.formInput}
                            style={['ttnumber', 'ttno', 'tt'].includes(field.name.toLowerCase()) ? { textTransform: 'uppercase' } : undefined}
                            placeholder={field.placeholder || `Enter ${field.label}`}
                            value={val}
                            onChange={(e) => setFormData({
                              ...formData,
                              [field.name]: field.type === 'number'
                                ? sanitizeNumericInput(e.target.value)
                                : (['ttnumber', 'ttno', 'tt'].includes(field.name.toLowerCase()) ? e.target.value.toUpperCase() : e.target.value)
                            })}
                            required={field.required !== false && !['notes', 'description', 'remarks', 'remark', 'auditnote', 'search'].some(k => field.name.toLowerCase().includes(k))}
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={handleCloseModal}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} disabled={isLoading}>
                  {isLoading ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <ButtonSpinner />
                      <span>{editingRecord ? 'Updating...' : 'Saving...'}</span>
                    </span>
                  ) : (
                    editingRecord ? 'Update Record' : 'Save Record'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Excel Sheet Import Modal */}
      <ExcelImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title={`Import Excel — ${config.title}`}
        onImport={handleExcelImportConfirm}
        requireTT={pageId === 'toll-master' || pageId === 'tt-loading-report'}
        ttList={tts}
        requireCompanySelection={pageId === 'tt-master'}
        companiesList={companies}
        subCompaniesList={allSubCompanies}
        onDownloadSample={handleDownloadSample}
      />

      {/* TT Lifecycle Action Modal */}
      <TTActionModal
        isOpen={Boolean(selectedTTForAction)}
        onClose={() => setSelectedTTForAction(null)}
        tt={selectedTTForAction}
        onUpdated={loadData}
      />

      {/* Freight Precision Calculator Modal */}
      <FreightCalcModal
        isOpen={isCalcModalOpen}
        onClose={() => setIsCalcModalOpen(false)}
      />

      {/* Monthly Freight Sheet Edit/Create Modal (Image 1 P&L Entry) */}
      {isSheetRowModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsSheetRowModalOpen(false)}>
          <div
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '680px',
              width: '92%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div className={styles.modalHeader} style={{ flexShrink: 0 }}>
              <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                {editingSheetRow ? `Edit Freight P&L: TT ${sheetRowForm.ttNo}` : 'Add TT Freight P&L Record'}
              </h3>
              <button type="button" onClick={() => setIsSheetRowModalOpen(false)} className={styles.modalClose}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSheetRow} style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>TT Number *</label>
                  <input
                    type="text"
                    required
                    className={styles.formInput}
                    value={sheetRowForm.ttNo || ''}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, ttNo: e.target.value.toUpperCase() })}
                    placeholder="e.g. OD05Y4777"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Engaged In</label>
                  <select
                    className={styles.formSelect}
                    value={sheetRowForm.engagedIn || 'OMLV'}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, engagedIn: e.target.value })}
                  >
                    <option value="OMLV">OMLV (Parent Fleet)</option>
                    <option value="OMT">OMT (Omm Maa Transport)</option>
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>No. of Completed Trips</label>
                  <input
                    type="number"
                    className={styles.formInput}
                    value={sheetRowForm.noOfTrips || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, noOfTrips: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>RTKM Distance (KM)</label>
                  <input
                    type="number"
                    className={styles.formInput}
                    value={sheetRowForm.rtkm || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, rtkm: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Gross Freight (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className={styles.formInput}
                    value={sheetRowForm.freight || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, freight: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Tanker Capacity (KL)</label>
                  <select
                    className={styles.formSelect}
                    value={sheetRowForm.kl || 20}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, kl: Number(e.target.value) || 20 })}
                  >
                    <option value="12">12 KL</option>
                    <option value="14">14 KL</option>
                    <option value="20">20 KL</option>
                    <option value="24">24 KL</option>
                    <option value="29">29 KL</option>
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Shortage Deduction (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.shortage || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, shortage: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>HSD Diesel Expense (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.hsd || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, hsd: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Cash Advance (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.cashAdvance || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, cashAdvance: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Fooding Allowance (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.fooding || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, fooding: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Trip Expense (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.tripExp || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, tripExp: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Remuneration Calculation Mode</label>
                  <select
                    className={styles.formSelect}
                    value={sheetRowForm.remunerationMode || '10_PERCENT_FREIGHT'}
                    onChange={(e) => {
                      const newM = e.target.value;
                      const f = Number(sheetRowForm.freight) || 0;
                      const t = Number(sheetRowForm.noOfTrips) || 0;
                      const res = freightService.calculateDriverRemuneration({
                        mode: newM,
                        freight: f,
                        noOfTrips: t,
                        tripRate: 1000,
                        fixedBase: 8000,
                        customAmount: sheetRowForm.driverSalary || 0
                      });
                      setSheetRowForm({
                        ...sheetRowForm,
                        remunerationMode: newM,
                        driverSalary: res.salary
                      });
                    }}
                  >
                    <option value="10_PERCENT_FREIGHT">Mode 1: 10% of Freight (Default)</option>
                    <option value="TRIP_WISE">Mode 2: Trip-Wise (Individual Trip Amounts)</option>
                    <option value="TRIP_PLUS_FIXED">Mode 3: Trip + Fixed Base Retainer</option>
                    <option value="CUSTOM">Mode 4: Custom Admin Amount</option>
                  </select>
                </div>

                {/* Dynamic Trip-Wise Individual Trip Builder */}
                {(sheetRowForm.remunerationMode === 'TRIP_WISE' || sheetRowForm.remunerationMode === 'TRIP_PLUS_FIXED') && (
                  <div style={{ gridColumn: '1 / -1', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '12px 14px', marginTop: '4px', marginBottom: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#0369a1' }}>
                          Trip-Wise Amount Breakdown
                        </div>
                        <div style={{ fontSize: '11px', color: '#075985' }}>
                          Add individual trip amounts — Total automatically updates Driver Salary &amp; Trip Count
                        </div>
                      </div>
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        style={{ padding: '5px 12px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        onClick={() => {
                          const existingTrips = Array.isArray(sheetRowForm.tripEntries) && sheetRowForm.tripEntries.length > 0
                            ? sheetRowForm.tripEntries
                            : [{ label: 'Trip 1', km: '', amount: Number(sheetRowForm.driverSalary) || 0 }];
                          const nextTrips = [...existingTrips, { label: `Trip ${existingTrips.length + 1}`, km: '', amount: 0 }];
                          const tripSum = nextTrips.reduce((s, t) => s + (Number(t.amount) || 0), 0);
                          const fixedPart = sheetRowForm.remunerationMode === 'TRIP_PLUS_FIXED' ? (Number(sheetRowForm.fixedRetainer) || 0) : 0;
                          setSheetRowForm({
                            ...sheetRowForm,
                            tripEntries: nextTrips,
                            noOfTrips: nextTrips.length,
                            driverSalary: Number((tripSum + fixedPart).toFixed(2))
                          });
                        }}
                      >
                        <Plus size={13} />
                        <span>Add Trip</span>
                      </button>
                    </div>

                    {sheetRowForm.remunerationMode === 'TRIP_PLUS_FIXED' && (
                      <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <label style={{ fontSize: '11.5px', fontWeight: '700', color: '#075985' }}>Fixed Base Retainer (₹):</label>
                        <input
                          type="number"
                          className={styles.formInput}
                          style={{ width: '150px', height: '32px' }}
                          value={sheetRowForm.fixedRetainer || 0}
                          onChange={(e) => {
                            const fixedVal = Number(e.target.value) || 0;
                            const entries = Array.isArray(sheetRowForm.tripEntries) && sheetRowForm.tripEntries.length > 0
                              ? sheetRowForm.tripEntries
                              : [{ label: 'Trip 1', km: '', amount: 0 }];
                            const tripSum = entries.reduce((s, t) => s + (Number(t.amount) || 0), 0);
                            setSheetRowForm({
                              ...sheetRowForm,
                              fixedRetainer: fixedVal,
                              driverSalary: Number((tripSum + fixedVal).toFixed(2))
                            });
                          }}
                        />
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(Array.isArray(sheetRowForm.tripEntries) && sheetRowForm.tripEntries.length > 0
                        ? sheetRowForm.tripEntries
                        : [{ label: 'Trip 1', km: '', amount: 0 }]
                      ).map((trip, tIdx, arr) => (
                        <div key={tIdx} style={{ display: 'grid', gridTemplateColumns: '100px 1fr 130px 36px', gap: '8px', alignItems: 'center', background: '#ffffff', padding: '6px 10px', borderRadius: '6px', border: '1px solid #e0f2fe' }}>
                          <span style={{ fontSize: '12px', fontWeight: '800', color: '#0284c7' }}>
                            Trip {tIdx + 1}
                          </span>
                          <input
                            type="text"
                            className={styles.formInput}
                            style={{ height: '30px', fontSize: '12px' }}
                            placeholder="Route / KM note (optional)"
                            value={trip.km || ''}
                            onChange={(e) => {
                              const updated = arr.map((item, idx) => idx === tIdx ? { ...item, km: e.target.value } : item);
                              setSheetRowForm({ ...sheetRowForm, tripEntries: updated });
                            }}
                          />
                          <input
                            type="number"
                            step="0.01"
                            className={styles.formInput}
                            style={{ height: '30px', fontSize: '12px', fontWeight: '700' }}
                            placeholder="Amount (₹)"
                            value={trip.amount || ''}
                            onChange={(e) => {
                              const amt = Number(e.target.value) || 0;
                              const updated = arr.map((item, idx) => idx === tIdx ? { ...item, amount: amt } : item);
                              const tripSum = updated.reduce((s, t) => s + (Number(t.amount) || 0), 0);
                              const fixedPart = sheetRowForm.remunerationMode === 'TRIP_PLUS_FIXED' ? (Number(sheetRowForm.fixedRetainer) || 0) : 0;
                              setSheetRowForm({
                                ...sheetRowForm,
                                tripEntries: updated,
                                noOfTrips: updated.length,
                                driverSalary: Number((tripSum + fixedPart).toFixed(2))
                              });
                            }}
                          />
                          {arr.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const updated = arr.filter((_, idx) => idx !== tIdx);
                                const tripSum = updated.reduce((s, t) => s + (Number(t.amount) || 0), 0);
                                const fixedPart = sheetRowForm.remunerationMode === 'TRIP_PLUS_FIXED' ? (Number(sheetRowForm.fixedRetainer) || 0) : 0;
                                setSheetRowForm({
                                  ...sheetRowForm,
                                  tripEntries: updated,
                                  noOfTrips: updated.length,
                                  driverSalary: Number((tripSum + fixedPart).toFixed(2))
                                });
                              }}
                              style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '4px', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              title="Remove Trip"
                            >
                              <Trash2 size={13} />
                            </button>
                          ) : <span />}
                        </div>
                      ))}
                    </div>

                    <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', fontWeight: '800', color: '#0c4a6e', borderTop: '1px dashed #7dd3fc', paddingTop: '8px' }}>
                      <span>Total Trips: {(sheetRowForm.tripEntries?.length || 1)}</span>
                      <span>Total Driver Salary: ₹ {(Number(sheetRowForm.driverSalary) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                )}
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Driver Salary (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.driverSalary || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, driverSalary: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Driver Credit Balance (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={styles.formInput}
                    value={sheetRowForm.credit || 0}
                    onChange={(e) => setSheetRowForm({ ...sheetRowForm, credit: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div style={{ marginTop: '14px', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Auto HSD Ratio: </span>
                  <strong style={{ color: '#0f172a' }}>
                    {sheetRowForm.freight > 0 ? ((sheetRowForm.hsd / sheetRowForm.freight) * 100).toFixed(2) : 0}%
                  </strong>
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Estimated Net Profit: </span>
                  <strong style={{ color: '#16a34a', fontSize: '14px' }}>
                    ₹ {(Number(sheetRowForm.freight || 0) - (Number(sheetRowForm.shortage || 0) + Number(sheetRowForm.hsd || 0) + Number(sheetRowForm.cashAdvance || 0) + Number(sheetRowForm.fooding || 0) + Number(sheetRowForm.tripExp || 0) + Number(sheetRowForm.driverSalary || 0))).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setIsSheetRowModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* TT Transfer History & Inter-Company Reassignment Modal (Section 3.2, PDF Page 4, 18-19) */}
      {isTransferModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsTransferModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '620px', width: '92%' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'rgba(124, 58, 237, 0.12)', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Repeat size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)', margin: 0 }}>
                    Execute Fleet TT Inter-Company Transfer
                  </h3>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    Reassign vehicle between BPCL, KCCL, Reliance, and OMLV with mandatory reason
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setIsTransferModalOpen(false)} className={styles.modalClose}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleExecuteTTTransfer} style={{ padding: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
                  <label className={styles.formLabel}>Select Tanker Truck (TT Number) *</label>
                  <select
                    className={styles.formSelect}
                    value={transferFormData.ttId}
                    onChange={(e) => handleSelectTransferTT(e.target.value)}
                    required
                  >
                    <option value="">-- Choose TT to Shift --</option>
                    {tableData.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.ttNumber || t.id} — Currently at {t.companyName || t.company || 'Unassigned'} ({t.subCompanyName || t.subCompany || 'General'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Current Operating Company</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={transferFormData.previousCompanyName || 'None'}
                    readOnly
                    style={{ background: 'var(--bg-app)', color: 'var(--text-muted)' }}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Current Sub-Company</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={transferFormData.previousSubCompanyName || 'None'}
                    readOnly
                    style={{ background: 'var(--bg-app)', color: 'var(--text-muted)' }}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Target New Company *</label>
                  <select
                    className={styles.formSelect}
                    value={transferFormData.newCompanyId}
                    onChange={(e) => {
                      const cId = e.target.value;
                      const compObj = companies.find(c => c.id === cId);
                      const matchingSubs = subCompanies.filter(s => s.companyId === cId);
                      setTransferFormData(prev => ({
                        ...prev,
                        newCompanyId: cId,
                        newCompanyName: compObj ? compObj.name : '',
                        newSubCompanyId: matchingSubs[0]?.id || '',
                        newSubCompanyName: matchingSubs[0]?.name || ''
                      }));
                    }}
                    required
                  >
                    <option value="">-- Select Target Company --</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Target New Sub-Company *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={transferFormData.newSubCompanyName}
                    onChange={(e) => setTransferFormData({ ...transferFormData, newSubCompanyName: e.target.value })}
                    placeholder="e.g. BPCL Paradip Terminal"
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Transfer Effective Date *</label>
                  <input
                    type="date"
                    className={styles.formInput}
                    value={transferFormData.transferDate}
                    onChange={(e) => setTransferFormData({ ...transferFormData, transferDate: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Approved By (Admin / Manager) *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={transferFormData.approvedBy}
                    onChange={(e) => setTransferFormData({ ...transferFormData, approvedBy: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
                  <label className={styles.formLabel}>
                    Mandatory Reason for Transfer * <span style={{ color: 'var(--danger)', fontSize: '11px' }}>(Required per Section 3.2)</span>
                  </label>
                  <textarea
                    className={styles.formInput}
                    rows="3"
                    value={transferFormData.reason}
                    onChange={(e) => setTransferFormData({ ...transferFormData, reason: e.target.value })}
                    placeholder="Provide specific operational reason (e.g. Shifted due to increased crude volume at Paradip refinery, maintenance repositioning, route re-allocation)"
                    required
                    style={{ resize: 'vertical' }}
                  />
                </div>
              </div>

              <div className={styles.modalActions} style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setIsTransferModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                  disabled={isSubmittingTransfer}
                  style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
                >
                  {isSubmittingTransfer ? 'Executing Shift...' : 'Confirm Transfer & Update Master'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Salary Master Multi-TT Selection Modal with Search */}
      {isSalaryTTModalOpen && (() => {
        const currentSelected = Array.isArray(formData.ttNos) && formData.ttNos.length > 0
          ? formData.ttNos
          : String(formData.ttNo || '').split(',').map(s => s.trim()).filter(Boolean);
        const isAllSelected = currentSelected.includes('ALL VEHICLES');
        const q = salaryTTSearch.trim().toLowerCase();
        const filteredTTs = (tts || []).filter(tt => {
          if (!q) return true;
          const haystack = `${tt.ttNumber || tt.id || ''} ${tt.companyName || ''} ${tt.subCompanyName || ''} ${tt.driverName || ''} ${tt.capacityKL || ''}`.toLowerCase();
          return haystack.includes(q);
        });

        const toggleSingleTT = (ttNum) => {
          let base = isAllSelected ? [] : [...currentSelected];
          if (base.includes(ttNum)) {
            base = base.filter(x => x !== ttNum);
          } else {
            base.push(ttNum);
          }
          setFormData(prev => ({
            ...prev,
            ttNos: base,
            ttNo: base.join(', ')
          }));
        };

        const toggleAllVehicles = () => {
          if (isAllSelected) {
            setFormData(prev => ({ ...prev, ttNos: [], ttNo: '' }));
          } else {
            setFormData(prev => ({ ...prev, ttNos: ['ALL VEHICLES'], ttNo: 'ALL VEHICLES' }));
          }
        };

        const selectAllFiltered = () => {
          const visibleNums = filteredTTs.map(t => t.ttNumber || t.id).filter(Boolean);
          const merged = Array.from(new Set([...(isAllSelected ? [] : currentSelected), ...visibleNums]));
          setFormData(prev => ({ ...prev, ttNos: merged, ttNo: merged.join(', ') }));
        };

        return (
          <div className={styles.modalOverlay} style={{ zIndex: 1200 }} onClick={() => setIsSalaryTTModalOpen(false)}>
            <div className={styles.modalCard} style={{ maxWidth: '620px', width: '94%' }} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <div>
                  <h2 className={styles.modalTitle} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Truck size={18} style={{ color: 'var(--primary)' }} />
                    <span>Select TT No(s)</span>
                  </h2>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Choose one or multiple TT vehicles, or apply to ALL VEHICLES
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.modalClose}
                  onClick={() => setIsSalaryTTModalOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className={styles.modalBody} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* Search bar */}
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search size={15} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className={styles.formInput}
                    style={{ paddingLeft: '36px' }}
                    placeholder="Search TT No, Company, Sub-Company, KL or Driver..."
                    value={salaryTTSearch}
                    onChange={(e) => setSalaryTTSearch(e.target.value)}
                    autoFocus
                  />
                </div>

                {/* Quick controls + ALL VEHICLES option */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: isAllSelected ? '2px solid #16a34a' : '1px solid var(--border-color)',
                      background: isAllSelected ? '#f0fdf4' : 'var(--bg-app)',
                      cursor: 'pointer',
                      fontSize: '12.5px',
                      fontWeight: '700',
                      color: isAllSelected ? '#166534' : 'var(--text-primary)'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={toggleAllVehicles}
                    />
                    <span>ALL VEHICLES (Entire Fleet)</span>
                  </label>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      style={{ fontSize: '11.5px', padding: '5px 10px' }}
                      onClick={selectAllFiltered}
                    >
                      Select All Visible ({filteredTTs.length})
                    </button>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      style={{ fontSize: '11.5px', padding: '5px 10px' }}
                      onClick={() => setFormData(prev => ({ ...prev, ttNos: [], ttNo: '' }))}
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* TT List */}
                <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', paddingRight: '4px' }}>
                  {filteredTTs.map(tt => {
                    const ttNum = tt.ttNumber || tt.id;
                    const checked = !isAllSelected && currentSelected.includes(ttNum);
                    return (
                      <label
                        key={tt.id || ttNum}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border: checked ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                          background: checked ? '#eff6ff' : 'var(--bg-surface)',
                          cursor: 'pointer',
                          gap: '10px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSingleTT(ttNum)}
                          />
                          <div>
                            <div style={{ fontWeight: '800', fontSize: '13.5px', color: 'var(--text-primary)' }}>
                              {ttNum}
                            </div>
                            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                              {tt.capacityKL || 20} KL
                              {tt.companyName ? ` • ${tt.companyName}` : ''}
                              {tt.subCompanyName ? ` / ${tt.subCompanyName}` : ''}
                              {tt.driverName ? ` • Driver: ${tt.driverName}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className={`${styles.statusBadge} ${tt.status === 'Inactive' ? styles.badgeDanger : styles.badgeActive}`} style={{ fontSize: '10px' }}>
                          {tt.status || 'Active'}
                        </span>
                      </label>
                    );
                  })}
                  {filteredTTs.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '13px' }}>
                      No matching TT vehicles found.
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.modalFooter} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                  {isAllSelected
                    ? 'ALL VEHICLES selected'
                    : `${currentSelected.length} TT(s) selected`}
                </span>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => setIsSalaryTTModalOpen(false)}
                >
                  Done &amp; Apply
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* "+ Choose IT No." Selection Modal (From Handwritten Note 2) */}
      {isChooseTTModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '650px' }}>
            <div className={styles.modalHeader}>
              <div>
                <h2 className={styles.modalTitle} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Truck size={18} style={{ color: 'var(--primary)' }} />
                  <span>Choose IT / Vehicle to Assign</span>
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Assigning to: <strong>{companies.find(c => c.id === allocCompanyId)?.name || 'Company'}</strong> &rarr; <strong>{allSubCompanies.find(s => s.id === allocSubCompanyId)?.name || 'Sub-Company'}</strong>
                </p>
              </div>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setIsChooseTTModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody} style={{ maxHeight: '420px', overflowY: 'auto' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {tts.map(tt => {
                  const isCurrentlyAssignedHere = tt.companyId === allocCompanyId && tt.subCompanyId === allocSubCompanyId;
                  return (
                    <div
                      key={tt.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-sm)',
                        border: isCurrentlyAssignedHere ? '2px solid var(--success)' : '1px solid var(--border-color)',
                        background: isCurrentlyAssignedHere ? 'var(--success-light)' : 'var(--bg-app)',
                        transition: 'background 0.15s ease'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>
                            {tt.ttNumber || tt.id}
                          </strong>
                          <span className={`${styles.statusBadge} ${tt.status === 'Active' ? styles.badgeActive : styles.badgeDanger}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                            {tt.status || 'Active'}
                          </span>
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {tt.capacityKL || 20} KL{tt.wheels ? ` • ${tt.wheels} Wheels` : ''} &bull; {tt.manufacturer || 'Tata'} &bull; Current: <strong>{tt.companyName || 'Unassigned'}</strong> {tt.subCompanyName ? `/ ${tt.subCompanyName}` : ''}
                        </div>
                      </div>

                      {isCurrentlyAssignedHere ? (
                        <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Check size={14} />
                          <span>Currently Here</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          style={{ fontSize: '11.5px', padding: '5px 12px' }}
                          onClick={() => handleAssignIT(tt)}
                        >
                          Select &amp; Assign
                        </button>
                      )}
                    </div>
                  );
                })}
                {tts.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No TT vehicles registered yet. Go to TT Master to add vehicles.
                  </div>
                )}
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setIsChooseTTModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Sub-Company Quick Creation Modal */}
      {isNewSubModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '420px' }}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>New Sub-Company</h2>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setIsNewSubModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubCompanySubmit}>
              <div className={styles.modalBody}>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                  Parent Company: <strong>{companies.find(c => c.id === allocCompanyId)?.name || 'Selected Company'}</strong>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Sub-Company Name *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Pradeep, HCCL, Manyebari, Reliance"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setIsNewSubModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <ButtonSpinner />
                      <span>Creating...</span>
                    </span>
                  ) : (
                    'Create Sub-Company'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          PUMP VENDOR INTELLIGENCE & HSD PURCHASE HISTORY MODAL
          ======================================================== */}
      {pumpModalVendor && (
        <div className={styles.modalOverlay} style={{ zIndex: 1100 }}>
          <div className={styles.modalBox || styles.modalCard} style={{ maxWidth: '1050px', width: '95%', maxHeight: '92vh', overflowY: 'auto', background: 'var(--bg-surface)' }}>
            <div className={styles.modalHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Fuel size={20} color="#0284c7" />
                  <span>Petrol Pump Intelligence &amp; History (Document Requirement)</span>
                </h2>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  {pumpModalVendor.name} &bull; Code: {pumpModalVendor.code || pumpModalVendor.vendorId} &bull; Category: {pumpModalVendor.vendorCategory || 'HSD/Pump Vendor'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPumpModalVendor(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '16px 0' }}>
              {/* Pump Profile & Pricing Strip */}
              <div style={{ background: 'var(--bg-app)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pump Name</span>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-primary)' }}>
                      {pumpAnalyticsData?.vendor?.pumpName || pumpModalVendor.pumpName || pumpModalVendor.name}
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pump Location</span>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>
                      {pumpAnalyticsData?.vendor?.pumpLocation || pumpModalVendor.pumpLocation || pumpModalVendor.address || 'Paradeep Port Area'}
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Diesel Rate (PPU)</span>
                    <div style={{ fontSize: '15px', fontWeight: '900', color: '#0284c7' }}>
                      ₹ {pumpAnalyticsData?.vendor?.dieselRate || pumpModalVendor.dieselRate || 89.50} / Ltr
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Contact Number</span>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>
                      {pumpModalVendor.mobile || pumpModalVendor.contactNumber || '—'}
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Payment Terms</span>
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#059669' }}>
                      {pumpModalVendor.paymentTerms || '30 Days Credit'}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 KPI Metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ background: '#f0f9ff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#0369a1', textTransform: 'uppercase' }}>Total Litres Dispensed</span>
                  <div style={{ fontSize: '20px', fontWeight: '900', color: '#0284c7' }}>
                    {loadingPumpAnalytics ? '...' : `${Number(pumpAnalyticsData?.summary?.totalLitresDispensed || 0).toLocaleString('en-IN')} L`}
                  </div>
                </div>
                <div style={{ background: '#ecfdf5', padding: '12px 14px', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#065f46', textTransform: 'uppercase' }}>Total HSD Expenditure</span>
                  <div style={{ fontSize: '20px', fontWeight: '900', color: '#059669' }}>
                    {loadingPumpAnalytics ? '...' : `₹ ${Number(pumpAnalyticsData?.summary?.totalExpenditure || 0).toLocaleString('en-IN')}`}
                  </div>
                </div>
                <div style={{ background: '#faf5ff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e9d5ff' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#6b21a8', textTransform: 'uppercase' }}>Tank Trucks Served</span>
                  <div style={{ fontSize: '20px', fontWeight: '900', color: '#7c3aed' }}>
                    {loadingPumpAnalytics ? '...' : `${pumpAnalyticsData?.summary?.activeTTCount || 0} TTs`}
                  </div>
                </div>
                <div style={{ background: '#fff7ed', padding: '12px 14px', borderRadius: '8px', border: '1px solid #fed7aa' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#9a3412', textTransform: 'uppercase' }}>Pending Vendor Balance</span>
                  <div style={{ fontSize: '20px', fontWeight: '900', color: '#ea580c' }}>
                    {loadingPumpAnalytics ? '...' : `₹ ${Number(pumpAnalyticsData?.summary?.pendingBalance || pumpModalVendor.openingBalance || 0).toLocaleString('en-IN')}`}
                  </div>
                </div>
              </div>

              {/* Sub-Tabs: HSD Purchase History vs TT-wise Diesel Purchase vs Pending Payments */}
              <div style={{ display: 'flex', gap: '8px', borderBottom: '2px solid var(--border-color)', marginBottom: '14px' }}>
                <button
                  type="button"
                  onClick={() => setPumpModalTab('hsd-history')}
                  style={{
                    padding: '8px 16px',
                    border: 'none',
                    borderBottom: pumpModalTab === 'hsd-history' ? '3px solid var(--primary)' : '3px solid transparent',
                    background: 'none',
                    fontWeight: '700',
                    fontSize: '13px',
                    color: pumpModalTab === 'hsd-history' ? 'var(--primary)' : 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  Vendor-wise HSD Purchase History ({pumpAnalyticsData?.hsdHistory?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setPumpModalTab('tt-wise')}
                  style={{
                    padding: '8px 16px',
                    border: 'none',
                    borderBottom: pumpModalTab === 'tt-wise' ? '3px solid var(--primary)' : '3px solid transparent',
                    background: 'none',
                    fontWeight: '700',
                    fontSize: '13px',
                    color: pumpModalTab === 'tt-wise' ? 'var(--primary)' : 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  TT-wise Diesel Purchase ({pumpAnalyticsData?.ttWisePurchase?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setPumpModalTab('pending-bills')}
                  style={{
                    padding: '8px 16px',
                    border: 'none',
                    borderBottom: pumpModalTab === 'pending-bills' ? '3px solid var(--primary)' : '3px solid transparent',
                    background: 'none',
                    fontWeight: '700',
                    fontSize: '13px',
                    color: pumpModalTab === 'pending-bills' ? 'var(--primary)' : 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  Pending Vendor Payments ({pumpAnalyticsData?.pendingBills?.length || 0})
                </button>
              </div>

              {/* Tab 1: Vendor-wise HSD Purchase History */}
              {pumpModalTab === 'hsd-history' && (
                <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ background: 'var(--bg-app)', borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                        <th style={{ padding: '8px 10px' }}>Date &amp; Time</th>
                        <th style={{ padding: '8px 10px' }}>TT Plate No</th>
                        <th style={{ padding: '8px 10px' }}>Requested (L)</th>
                        <th style={{ padding: '8px 10px' }}>Supplied HSD (L)</th>
                        <th style={{ padding: '8px 10px' }}>PPU (₹/L)</th>
                        <th style={{ padding: '8px 10px' }}>Total Amount (₹)</th>
                        <th style={{ padding: '8px 10px' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!pumpAnalyticsData?.hsdHistory || pumpAnalyticsData.hsdHistory.length === 0) ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                            No HSD fuel purchase records logged for this pump vendor yet.
                          </td>
                        </tr>
                      ) : (
                        pumpAnalyticsData.hsdHistory.map((h, i) => (
                          <tr key={h.id || i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px 10px', color: 'var(--text-secondary)' }}>
                              <div>{h.date}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{h.time}</div>
                            </td>
                            <td style={{ padding: '8px 10px', fontWeight: '700', color: 'var(--primary)' }}>
                              {h.ttNo}
                            </td>
                            <td style={{ padding: '8px 10px' }}>
                              {h.requestedLitres > 0 ? `${h.requestedLitres} L` : 'Tank Full (-)'}
                            </td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: '#0284c7' }}>
                              {h.actualLitres} L
                            </td>
                            <td style={{ padding: '8px 10px', color: 'var(--text-secondary)' }}>
                              ₹ {h.ppu}
                            </td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: '#059669' }}>
                              ₹ {Number(h.amount || 0).toLocaleString('en-IN')}
                            </td>
                            <td style={{ padding: '8px 10px' }}>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '10px',
                                fontSize: '11px',
                                fontWeight: '700',
                                background: h.adminPassed ? '#dcfce7' : '#fef3c7',
                                color: h.adminPassed ? '#15803d' : '#b45309'
                              }}>
                                {h.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab 2: TT-wise Diesel Purchase */}
              {pumpModalTab === 'tt-wise' && (
                <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ background: 'var(--bg-app)', borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                        <th style={{ padding: '8px 10px' }}>#</th>
                        <th style={{ padding: '8px 10px' }}>TT Plate Number</th>
                        <th style={{ padding: '8px 10px' }}>Fueling Refills</th>
                        <th style={{ padding: '8px 10px' }}>Total HSD Consumed</th>
                        <th style={{ padding: '8px 10px' }}>Total Cost (₹)</th>
                        <th style={{ padding: '8px 10px' }}>Last Fueling Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!pumpAnalyticsData?.ttWisePurchase || pumpAnalyticsData.ttWisePurchase.length === 0) ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                            No TT-wise fuel purchase records recorded yet.
                          </td>
                        </tr>
                      ) : (
                        pumpAnalyticsData.ttWisePurchase.map((t, idx) => (
                          <tr key={t.ttNo} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px 10px', fontWeight: '700' }}>{idx + 1}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: 'var(--primary)' }}>{t.ttNo}</td>
                            <td style={{ padding: '8px 10px' }}>{t.fuelingCount} Trips</td>
                            <td style={{ padding: '8px 10px', fontWeight: '700', color: '#0284c7' }}>
                              {Number(t.totalLitres || 0).toLocaleString('en-IN')} L
                            </td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: '#059669' }}>
                              ₹ {Number(t.totalAmount || 0).toLocaleString('en-IN')}
                            </td>
                            <td style={{ padding: '8px 10px', color: 'var(--text-secondary)' }}>{t.lastDate || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab 3: Pending Vendor Payments */}
              {pumpModalTab === 'pending-bills' && (
                <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
                  <div style={{ background: '#fef3c7', padding: '12px 14px', borderRadius: '8px', border: '1px solid #fde68a', marginBottom: '12px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: '#92400e' }}>
                      Outstanding Vendor Payment Summary
                    </div>
                    <div style={{ fontSize: '12px', color: '#b45309' }}>
                      Opening Balance: ₹{Number(pumpModalVendor.openingBalance || 0).toLocaleString('en-IN')} &bull; Payment Terms: {pumpModalVendor.paymentTerms || '30 Days Credit'}
                    </div>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ background: 'var(--bg-app)', borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                        <th style={{ padding: '8px 10px' }}>Bill No</th>
                        <th style={{ padding: '8px 10px' }}>Date</th>
                        <th style={{ padding: '8px 10px' }}>Description</th>
                        <th style={{ padding: '8px 10px' }}>Bill Amount (₹)</th>
                        <th style={{ padding: '8px 10px' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!pumpAnalyticsData?.pendingBills || pumpAnalyticsData.pendingBills.length === 0) ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                            No pending credit bills recorded for this pump vendor.
                          </td>
                        </tr>
                      ) : (
                        pumpAnalyticsData.pendingBills.map(b => (
                          <tr key={b.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px 10px', fontWeight: '700' }}>{b.billNo || b.id}</td>
                            <td style={{ padding: '8px 10px' }}>{b.date}</td>
                            <td style={{ padding: '8px 10px' }}>{b.description}</td>
                            <td style={{ padding: '8px 10px', fontWeight: '800', color: '#dc2626' }}>
                              ₹ {Number(b.amount || 0).toLocaleString('en-IN')}
                            </td>
                            <td style={{ padding: '8px 10px' }}>
                              <span style={{ padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', background: '#fee2e2', color: '#dc2626' }}>
                                {b.status || 'UNPAID'}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className={styles.modalFooter} style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setPumpModalVendor(null)}
              >
                Close Intel Desk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

