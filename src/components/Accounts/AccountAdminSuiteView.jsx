import React, { useState, useEffect } from 'react';
import styles from './AccountAdminSuiteView.module.css';
import {
  DollarSign,
  CreditCard,
  Building,
  FileText,
  Fuel,
  Wrench,
  Store,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Calendar,
  Clock,
  ArrowRight,
  ShieldCheck,
  Search,
  Filter,
  Eye,
  EyeOff,
  Check,
  X,
  Printer,
  Truck,
  RotateCcw,
  Send,
  Layers,
  CheckSquare,
  FileSpreadsheet,
  Trash2,
  Download,
  AlertCircle,
  Save,
  Users,
  Wallet,
  Briefcase,
  Folder,
  FolderOpen,
  ArrowLeft
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { excelHelper } from '../Excel/excelHelper.js';
import { ledgerService } from '../../services/ledgerService.js';
import { customerService } from '../../services/customerService.js';
import { ttService } from '../../services/ttService.js';
import { pumpService } from '../../services/pumpService.js';
import { garageService } from '../../services/garageService.js';
import { spareService } from '../../services/spareService.js';
import { emiService } from '../../services/emiService.js';
import { vendorService } from '../../services/vendorService.js';
import { loadingService } from '../../services/loadingService.js';
import { companyService } from '../../services/companyService.js';
import { employeeService } from '../../services/employeeService.js';
import { userService } from '../../services/userService.js';
import { PageLoader } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput.js';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter.js';

export const AccountAdminSuiteView = ({ pageId = 'account-admin-suite', initialTab = 'payment-received' }) => {
  // Tab Navigation: 'payment-received' | 'credit-ledger' | 'multi-vendor' | 'petrol-pump' | 'emi-management' | 'ledger-master'
  const [activeTab, setActiveTab] = useState(() => {
    if (pageId === 'account-admin-suite') {
      return sessionStorage.getItem('omlv_tab_acct_hub') || initialTab;
    }
    return initialTab;
  });

  // Date range filter states across tabs
  const [paymentFromDate, setPaymentFromDate] = useState('');
  const [paymentToDate, setPaymentToDate] = useState('');
  const [paymentBankFilter, setPaymentBankFilter] = useState('ALL');
  const [disbBankFilter, setDisbBankFilter] = useState('ALL');
  const [showBankBalances, setShowBankBalances] = useState(false);
  const [selectedFuelDateFolder, setSelectedFuelDateFolder] = useState(null);
  const [selectedPumpFolder, setSelectedPumpFolder] = useState(null);
  const [selectedPumpForDetail, setSelectedPumpForDetail] = useState(null);
  const [pumpSummaryMode, setPumpSummaryMode] = useState('all'); // 'all' | 'today' | 'range'
  const [pumpSummaryFrom, setPumpSummaryFrom] = useState('');
  const [pumpSummaryTo, setPumpSummaryTo] = useState('');
  const [selectedPumpMonthFolder, setSelectedPumpMonthFolder] = useState(null);

  const handleToggleBankBalances = async () => {
    if (showBankBalances) {
      setShowBankBalances(false);
      return;
    }
    const pwd = window.prompt('Enter Super Admin Password to view Bank Balances:');
    if (pwd === null) return;
    try {
      const users = await userService.listUsers(true);
      const superAdmins = (users || []).filter(
        (u) => u.role === 'Super Administrator' || u.isSuperAdmin === true || String(u.userId || '').toUpperCase() === 'PUPU'
      );
      const isValid = superAdmins.some((u) => String(u.password || '') === String(pwd));
      if (isValid) {
        setShowBankBalances(true);
      } else {
        alert('Incorrect Super Admin password! Access denied.');
      }
    } catch {
      alert('Unable to verify password right now.');
    }
  };
  const [creditFromDate, setCreditFromDate] = useState('');
  const [creditToDate, setCreditToDate] = useState('');
  const [disbFromDate, setDisbFromDate] = useState('');
  const [disbToDate, setDisbToDate] = useState('');
  const [pumpFromDate, setPumpFromDate] = useState('');
  const [pumpToDate, setPumpToDate] = useState('');
  const [emiFromDate, setEmiFromDate] = useState('');
  const [emiToDate, setEmiToDate] = useState('');
  const [vehicleLedgerFromDate, setVehicleLedgerFromDate] = useState('');
  const [vehicleLedgerToDate, setVehicleLedgerToDate] = useState('');
  const [stmtFromDate, setStmtFromDate] = useState('');
  const [stmtToDate, setStmtToDate] = useState('');

  useEffect(() => {
    if (pageId === 'account-admin-suite') {
      const saved = sessionStorage.getItem('omlv_tab_acct_hub');
      setActiveTab(saved || initialTab);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [pageId, initialTab]);

  useEffect(() => {
    if (pageId === 'account-admin-suite' && activeTab) {
      sessionStorage.setItem('omlv_tab_acct_hub', activeTab);
    }
  }, [pageId, activeTab]);

  // Sub-tab inside Ledger Master: 'vendor-ledgers' (8.1) | 'vehicle-ledger' (8.2)
  const [ledgerSubTab, setLedgerSubTab] = useState(() => sessionStorage.getItem('omlv_subtab_ledger') || 'vendor-ledgers');

  useEffect(() => {
    sessionStorage.setItem('omlv_subtab_ledger', ledgerSubTab);
  }, [ledgerSubTab]);

  // Search and Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [creditCategoryFilter, setCreditCategoryFilter] = useState('All'); // 'All' | 'Spare' | 'Garage' | 'Pump'
  const [vendorCategoryFilter, setVendorCategoryFilter] = useState('ALL'); // 'ALL' | 'GARAGE' | 'SPARE' | 'BATTERY' | 'TYRE' | 'PUMP' | 'DRIVER' | 'SALARY' | 'OTHER'
  const [vehicleLedgerCategoryFilter, setVehicleLedgerCategoryFilter] = useState('ALL');

  // Universal Ledger Master Multi-Criteria Filter Bar State (Image 4 Spec)
  const [ledgerFilters, setLedgerFilters] = useState({
    fromDate: '',
    toDate: '',
    ttNumber: '',
    company: 'All',
    subCompany: 'All',
    vendor: 'All',
    customer: 'All',
    transactionCategory: 'All',
    paymentStatus: 'All'
  });

  // Data States loaded from ledgerService & masters
  const [isLoading, setIsLoading] = useState(true);
  const [receivedPayments, setReceivedPayments] = useState([]);
  const [creditLedgerBills, setCreditLedgerBills] = useState([]);
  const [pumpTransactions, setPumpTransactions] = useState([]);
  const [companyAccounts, setCompanyAccounts] = useState([]);
  const [vendorDisbursements, setVendorDisbursements] = useState([]);
  const [vendorLedgers, setVendorLedgers] = useState([]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [companiesList, setCompaniesList] = useState([]);
  const [allSubCompaniesList, setAllSubCompaniesList] = useState([]);
  const [employeesList, setEmployeesList] = useState([]);
  const [activeTTList, setActiveTTList] = useState([]);
  const [allVendorOptions, setAllVendorOptions] = useState([]);
  const [metrics, setMetrics] = useState({
    totalReceived: 0,
    totalCreditPayable: 0,
    totalDisbursed: 0,
    netPayableOutstanding: 0,
    pendingPumpPassing: 0,
    pendingPumpCount: 0
  });

  // Selected TT for 8.2 Vehicle Individual Ledger
  const [selectedVehicleLedger, setSelectedVehicleLedger] = useState('');
  const [vehicleLedgerReport, setVehicleLedgerReport] = useState({
    ttNo: '',
    entries: [],
    totalExpenses: 0,
    totalRevenue: 0,
    netProfit: 0
  });

  // Real-time Pump Price Alert State (Section 4.3 requirement - triggered by real pump price updates)
  const [pumpPriceAlert, setPumpPriceAlert] = useState({
    active: false,
    pumpName: '',
    date: '',
    time: '',
    oldPpu: 0,
    newPpu: 0,
    fuelType: 'Diesel (HSD)',
    message: ''
  });

  // Modals state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCreditBillModalOpen, setIsCreditBillModalOpen] = useState(false);
  const [isPumpModalOpen, setIsPumpModalOpen] = useState(false);
  const [isPriceUpdateModalOpen, setIsPriceUpdateModalOpen] = useState(false);
  const [isDisburseModalOpen, setIsDisburseModalOpen] = useState(false);
  const [viewingProofBill, setViewingProofBill] = useState(null);
  const [viewingVendorStatement, setViewingVendorStatement] = useState(null);
  const [activeLedgerFolder, setActiveLedgerFolder] = useState(null); // Dedicated separate folder detail page
  const [ledgerFolderTxFilter, setLedgerFolderTxFilter] = useState('ALL');
  const [viewingVehiclePrintDossier, setViewingVehiclePrintDossier] = useState(null);

  // EMI Management States (Section 5)
  const [emiList, setEmiList] = useState([]);
  const [emiAlerts, setEmiAlerts] = useState([]);
  const [emiMetrics, setEmiMetrics] = useState(null);
  const [selectedEmiForAction, setSelectedEmiForAction] = useState(null);
  const [emiActionType, setEmiActionType] = useState('Debit'); // 'Debit' | 'Bounce'
  const [emiActionRef, setEmiActionRef] = useState('');
  const [emiActionReason, setEmiActionReason] = useState('Clearing balance settled');
  const [emiBouncePenalty, setEmiBouncePenalty] = useState('');
  const [emiActionBankAccount, setEmiActionBankAccount] = useState('');
  const [emiMonthsCount, setEmiMonthsCount] = useState(1);
  const [emiReminderPreferences, setEmiReminderPreferences] = useState([15, 7, 3, 1]);
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [emiForm, setEmiForm] = useState({
    emiId: '',
    ttNumber: '',
    company: '',
    subCompany: '',
    financerName: 'Tata Motors Finance Ltd',
    loanAccountNumber: '',
    loanAmount: '',
    loanStartDate: new Date().toISOString().slice(0, 10),
    totalEmi: '',
    emiAmount: '',
    emiDueDay: '',
    loanEndDate: '',
    bankAccount: '',
    status: 'Active'
  });

  // Petrol Pump Profiles & Rate Change Alert States (Section 4.4)
  const [allPumps, setAllPumps] = useState([]);
  const [pumpPriceRevisions, setPumpPriceRevisions] = useState([]);
  const [dailyReportSubTab, setDailyReportSubTab] = useState('pump-supply');
  const [dailyReportsData, setDailyReportsData] = useState(null);

  // Single batch state for inline Section 4.3 panel
  const [batchPaymentHeader, setBatchPaymentHeader] = useState({
    paymentId: `PAY-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    paymentDate: new Date().toISOString().slice(0, 10),
    company: '',
    subCompany: '',
    paidFromAccount: ''
  });

  const [batchVendorRows, setBatchVendorRows] = useState([]);

  // Multi-Vendor Batch Disbursement 4-Screen 2x2 Quad Console (Section 4.3 Page 10)
  const [disburseConsoleMode, setDisburseConsoleMode] = useState('quad'); // 'quad' (2x2 grid) | 'screen_1' | 'screen_2' | 'screen_3' | 'screen_4'
  const [closedQuadPaneIds, setClosedQuadPaneIds] = useState([]);
  const [quadPanes, setQuadPanes] = useState([
    {
      id: 'screen_1',
      title: 'Screen 1',
      badgeColor: '#0284c7',
      company: '',
      subCompany: '',
      paymentId: `PAY-${new Date().getFullYear()}-01`,
      paymentDate: new Date().toISOString().slice(0, 10),
      paidFromAccount: '',
      vendorRows: []
    },
    {
      id: 'screen_2',
      title: 'Screen 2',
      badgeColor: '#059669',
      company: '',
      subCompany: '',
      paymentId: `PAY-${new Date().getFullYear()}-02`,
      paymentDate: new Date().toISOString().slice(0, 10),
      paidFromAccount: '',
      vendorRows: []
    },
    {
      id: 'screen_3',
      title: 'Screen 3',
      badgeColor: '#7c3aed',
      company: '',
      subCompany: '',
      paymentId: `PAY-${new Date().getFullYear()}-03`,
      paymentDate: new Date().toISOString().slice(0, 10),
      paidFromAccount: '',
      vendorRows: []
    },
    {
      id: 'screen_4',
      title: 'Screen 4',
      badgeColor: '#ea580c',
      company: '',
      subCompany: '',
      paymentId: `PAY-${new Date().getFullYear()}-04`,
      paymentDate: new Date().toISOString().slice(0, 10),
      paidFromAccount: '',
      vendorRows: []
    }
  ]);

  // Form states
  const [paymentForm, setPaymentForm] = useState({
    customer: '',
    companyReceived: '',
    bankAccount: '',
    amount: '',
    utr: '',
    invoiceNo: '',
    date: new Date().toISOString().slice(0, 10),
    remarks: ''
  });

  const [creditBillForm, setCreditBillForm] = useState({
    billNo: '',
    description: '',
    ttNo: '',
    manager: '',
    amount: '',
    vendor: '',
    category: 'Spare',
    date: new Date().toISOString().slice(0, 10)
  });

  const [pumpForm, setPumpForm] = useState({
    ttNo: '',
    ltrType: 'by_ltr', // 'by_ltr' | 'tank_full'
    ltr: '',
    ureaBuckets: '',
    manager: '',
    pumpVendor: '',
    ppu: '',
    ureaDriverPass: true,
    forwardToAdmin: true
  });

  const [disburseForm, setDisburseForm] = useState({
    vendorName: '',
    vendorCategory: 'Garage',
    fromAccount: '',
    amount: '',
    paymentMode: 'NEFT',
    utr: '',
    date: new Date().toISOString().slice(0, 10),
    remarks: 'Clearance of passed bills'
  });

  const [priceForm, setPriceForm] = useState({
    pumpVendor: 'IOCL Paradip Terminal Pump',
    fuelType: 'Diesel (HSD)',
    oldPpu: '',
    newPpu: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    effectiveTime: '06:00 AM'
  });

  useEffect(() => {
    loadAllAccountData();
  }, []);

  useEffect(() => {
    if (selectedVehicleLedger) {
      loadVehicleLedger(selectedVehicleLedger);
    }
  }, [selectedVehicleLedger]);

  const loadAllAccountData = async () => {
    setIsLoading(true);
    try {
      const [
        payments,
        creditBills,
        pumpTx,
        accounts,
        disbs,
        vLedgers,
        met,
        custs,
        tts,
        emis,
        alerts,
        emiMet,
        pumps,
        loadings,
        priceRevs,
        dailyRepData,
        fuelReqs,
        comps,
        subComps,
        emps
      ] = await Promise.all([
        ledgerService.listPaymentsReceived(),
        ledgerService.listCreditBills(),
        ledgerService.listPumpTransactions(),
        ledgerService.listCompanyAccounts(),
        ledgerService.listVendorDisbursements(),
        ledgerService.listVendorLedgers(),
        ledgerService.getAccountsMetrics(),
        customerService.listCustomers ? customerService.listCustomers({}, true) : [],
        ttService.listTTs ? ttService.listTTs({}, true) : [],
        emiService.listEmis(),
        emiService.getUpcomingEmiAlerts(),
        emiService.getEmiMetrics(),
        pumpService.listPumps ? pumpService.listPumps() : [],
        loadingService.listLoadings ? loadingService.listLoadings().catch(() => []) : [],
        pumpService.listPriceRevisions ? pumpService.listPriceRevisions() : [],
        pumpService.getDailyReportsData ? pumpService.getDailyReportsData() : null,
        pumpService.listFuelRequests ? pumpService.listFuelRequests() : [],
        companyService.listCompanies ? companyService.listCompanies() : [],
        companyService.listSubCompanies ? companyService.listSubCompanies() : [],
        employeeService.listEmployees ? employeeService.listEmployees() : []
      ]);

      setCompaniesList(comps || []);
      setAllSubCompaniesList(subComps || []);
      setEmployeesList(emps || []);

      setReceivedPayments(payments || []);
      setCreditLedgerBills(creditBills || []);
      setAllPumps(pumps || []);
      setPumpPriceRevisions(priceRevs || []);
      setDailyReportsData(dailyRepData || null);

      // Combine direct pump dispatches with 3-party fuel requests and live TT loadings
      const combinedPumpTx = [...(pumpTx || [])];

      // Merge fuelRequests (Image 2 lifecycle)
      (fuelReqs || []).forEach(req => {
        const existing = combinedPumpTx.some(p => p.fuelRequestId === req.id || p.id === req.id || p.id === `PMP-${req.id}`);
        if (!existing) {
          combinedPumpTx.push({
            id: req.id,
            fuelRequestId: req.id,
            srNo: combinedPumpTx.length + 1,
            date: req.date || (req.createdAt || '').slice(0, 10),
            time: req.time || '10:00 AM',
            ttNo: req.ttNumber,
            ltrType: req.isTankFull ? 'tank_full' : 'by_ltr',
            ltr: req.actualLitres || req.requestedHsd || 0,
            ppu: req.ppuDiesel || 89.50,
            amount: req.totalBill || 0,
            hsdAmount: req.hsdAmount || 0,
            ureaBuckets: req.actualUreaBuckets || req.requestedUreaBuckets || 0,
            ureaPrice: req.ureaPrice || 700,
            ureaAmount: req.ureaAmount || 0,
            manager: req.managerName || 'Manager',
            pumpId: req.pumpId,
            pumpVendor: req.pumpName,
            status: req.status || 'Awaiting confirmation',
            adminPassed: req.status === 'Passed' || req.adminPassed,
            vendorConfirmed: Boolean(req.vendorConfirmed),
            confirmedAt: req.confirmedAt,
            confirmedBy: req.confirmedBy,
            isFuelRequest: true
          });
        }
      });
      (loadings || []).forEach(load => {
        if (Number(load.hsdGiven || 0) > 0 || Number(load.hsdAmt || 0) > 0) {
          const existing = combinedPumpTx.some(p => p.id === `PMP-LOAD-${load.id}` || p.id === load.id);
          if (!existing) {
            combinedPumpTx.push({
              id: `PMP-LOAD-${load.id}`,
              srNo: combinedPumpTx.length + 1,
              date: load.loadingDate || load.dispatchDate || load.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
              time: '10:00 AM',
              ttNo: load.ttNumber,
              ltrType: 'by_ltr',
              ltr: Number(load.hsdGiven || 0),
              ppu: Number(load.ppu || 89.5),
              amount: Math.round(Number(load.hsdAmt) || (Number(load.hsdGiven || 0) * Number(load.ppu || 89.5))),
              ureaBuckets: Number(load.ureaBuckets || 0),
              manager: load.driverName ? `Driver: ${load.driverName}` : 'TT Loading Dispatch',
              pumpId: load.fuelPumpId || '',
              pumpVendor: load.fuelPumpName || 'IOCL Paradip Terminal Pump',
              adminPassed: true,
              passedAt: load.createdAt || new Date().toISOString(),
              ureaDriverPassed: true,
              isFromLoading: true
            });
          }
        }
      });
      setPumpTransactions(combinedPumpTx);

      setCompanyAccounts(accounts || []);
      setVendorDisbursements(disbs || []);
      setVendorLedgers(vLedgers || []);
      setMetrics(met);
      setCustomerOptions(custs || []);
      setActiveTTList(tts || []);
      setEmiList(emis || []);
      setEmiAlerts(alerts || []);
      setEmiMetrics(emiMet || null);

      // Dynamically populate batch payment rows from active vendors who have an outstanding balance > 0
      const activeUnpaidVendors = (vLedgers || []).filter(v => v.balance > 0);
      if (activeUnpaidVendors.length > 0) {
        setBatchVendorRows(activeUnpaidVendors.slice(0, 3).map((v, idx) => ({
          id: `batch_row_${v.id || idx}`,
          category: v.category || 'Vendor',
          vendorName: v.name,
          outstandingBalance: v.balance || 0,
          selectedBill: v.bills && v.bills.length > 0 ? `${v.bills[0].billNo} (₹ ${Number(v.bills[0].amount || 0).toLocaleString('en-IN')})` : `BILL-${v.code || 'VND'}-01`,
          amount: v.balance || 0,
          paymentMode: 'NEFT',
          utr: `UTR-AUTO-${Math.floor(100000 + Math.random() * 900000)}`,
          remarks: `Clearance of passed ${v.category} bills`
        })));
      }

      // Compile vendor names for dropdowns
      const allV = (vLedgers || []).map(v => ({ name: v.name, category: v.category, id: v.id }));
      setAllVendorOptions(allV);

      if (tts && tts.length > 0) {
        const matchSelected = tts.find(t => (t.ttNumber || t.id) === selectedVehicleLedger);
        if (!matchSelected) {
          const firstTT = tts[0].ttNumber || tts[0].id;
          setSelectedVehicleLedger(firstTT);
          loadVehicleLedger(firstTT);
        }
      }
    } catch (err) {
      console.error('Failed to load accounts suite data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadVehicleLedger = async (ttNo) => {
    try {
      const report = await ledgerService.getVehicleIndividualLedger(ttNo);
      setVehicleLedgerReport(report);
    } catch (e) {
      console.error('Failed to load vehicle individual ledger:', e);
    }
  };

  // Form Submissions
  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentForm.amount || !paymentForm.utr) {
      alert('Please fill mandatory fields: Amount and UTR/Transaction reference.');
      return;
    }
    try {
      await ledgerService.recordPaymentReceived(paymentForm);
      setIsPaymentModalOpen(false);
      setPaymentForm({
        customer: customerOptions[0]?.name || '',
        companyReceived: companiesList[0]?.name || '',
        bankAccount: companyAccounts[0] ? `${companyAccounts[0].bankName} (A/C: ${companyAccounts[0].accountNumber || companyAccounts[0].accountNo || ''})` : '',
        amount: '',
        utr: '',
        invoiceNo: '',
        date: new Date().toISOString().slice(0, 10),
        remarks: ''
      });
      await loadAllAccountData();
      alert(`Customer revenue of ₹${Number(paymentForm.amount).toLocaleString('en-IN')} successfully credited & synchronized with Customer & Ledger Master!`);
    } catch (err) {
      alert(`Payment record failed: ${err.message}`);
    }
  };

  const handleAddCreditBill = async (e) => {
    e.preventDefault();
    if (!creditBillForm.billNo || !creditBillForm.amount || !creditBillForm.description) {
      alert('Mandatory Requirement: Bill No, Amount, and Description are required.');
      return;
    }
    try {
      await ledgerService.recordCreditBill(creditBillForm);
      setIsCreditBillModalOpen(false);
      setCreditBillForm({
        billNo: '',
        description: '',
        ttNo: '',
        manager: '',
        amount: '',
        vendor: vendorLedgers[0]?.name || '',
        category: 'Spare',
        date: new Date().toISOString().slice(0, 10)
      });
      await loadAllAccountData();
      if (selectedVehicleLedger) await loadVehicleLedger(selectedVehicleLedger);
      alert(`Credit Bill #${creditBillForm.billNo} for ₹${Number(creditBillForm.amount).toLocaleString('en-IN')} linked to Vendor Ledger & Vehicle Ledger!`);
    } catch (err) {
      alert(`Bill addition failed: ${err.message}`);
    }
  };

  const handleAddPumpEntry = async (e) => {
    e.preventDefault();
    try {
      const isTf = pumpForm.ltrType === 'tank_full';
      const payload = {
        ...pumpForm,
        ltr: isTf ? '-' : pumpForm.ltr,
        amount: isTf ? 0 : Math.round(Number(pumpForm.ltr || 0) * Number(pumpForm.ppu || 89.50))
      };
      await ledgerService.recordPumpTransaction(payload);
      await pumpService.createFuelRequest({
        ttNumber: pumpForm.ttNo,
        pumpId: pumpForm.pumpId,
        pumpName: pumpForm.pumpVendor,
        requestedHsd: isTf ? 'Tank Full' : Number(pumpForm.ltr || 0),
        isTankFull: isTf,
        requestedUreaBuckets: Number(pumpForm.ureaBuckets || 0),
        managerName: pumpForm.manager,
        ppuDiesel: pumpForm.ppu
      }).catch(() => {});
      setIsPumpModalOpen(false);
      await loadAllAccountData();
      alert(`Fuel dispensing request forwarded to Super Admin with timestamp. Ready for Admin Passing!`);
    } catch (err) {
      alert(`Pump log failed: ${err.message}`);
    }
  };

  const handleAdminPass = async (id) => {
    try {
      await pumpService.passFuelSupply(id).catch(() => {});
      await ledgerService.passPumpTransaction(id).catch(() => {});
      await loadAllAccountData();
      if (selectedVehicleLedger) await loadVehicleLedger(selectedVehicleLedger);
      alert('✓ Fuel transaction verified & PASSED by Super Admin! Automatically added into Pump Vendor Ledger and TT Expense Ledger.');
    } catch (err) {
      alert(`Passing failed: ${err.message}`);
    }
  };

  // Handlers for Multi-Vendor Batch Disbursement (Section 4.3 Page 10)
  const handleAddVendorRow = () => {
    const alreadySelected = new Set(batchVendorRows.map(r => r.vendorName));
    const nextVendor = vendorLedgers.find(v => !alreadySelected.has(v.name) && v.balance > 0)
      || vendorLedgers.find(v => !alreadySelected.has(v.name))
      || vendorLedgers[0]
      || { name: '', category: '', balance: 0 };

    setBatchVendorRows(prev => [
      ...prev,
      {
        id: `row_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        category: nextVendor.category || 'Maintenance/Garage',
        vendorName: nextVendor.name,
        outstandingBalance: nextVendor.balance || 0,
        selectedBill: nextVendor.bills && nextVendor.bills.length > 0 ? `${nextVendor.bills[0].billNo} (₹ ${Number(nextVendor.bills[0].amount || 0).toLocaleString('en-IN')})` : `BILL-${Math.floor(100 + Math.random() * 900)}`,
        amount: nextVendor.balance ? String(nextVendor.balance) : '',
        paymentMode: 'NEFT',
        utr: `UTR-AUTO-${Math.floor(100000 + Math.random() * 900000)}`,
        remarks: 'Batch clearance voucher'
      }
    ]);
  };

  const handleRemoveVendorRow = (rowId) => {
    if (batchVendorRows.length <= 1) {
      alert('At least one vendor row is required in the payment voucher.');
      return;
    }
    setBatchVendorRows(prev => prev.filter(r => r.id !== rowId));
  };

  const handleVendorRowChange = (rowId, field, value) => {
    setBatchVendorRows(prev => prev.map(r => {
      if (r.id !== rowId) return r;
      if (field === 'vendorName') {
        const matched = vendorLedgers.find(v => v.name === value);
        return {
          ...r,
          vendorName: value,
          category: matched?.category || r.category,
          outstandingBalance: matched?.balance || 0,
          amount: matched?.balance || r.amount
        };
      }
      return { ...r, [field]: field === 'amount' ? sanitizeNumericInput(value) : value };
    }));
  };

  // Helper: Indian Number to Words for RTGS/NEFT Bank Letter
  const numberToIndianWords = (num) => {
    const n = Math.round(Number(num) || 0);
    if (n === 0) return 'Zero';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const twoDigits = (x) => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`);
    const threeDigits = (x) => (x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' + twoDigits(x % 100) : ''}` : twoDigits(x));
    let res = '';
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    if (crore) res += `${twoDigits(crore)} Crore `;
    if (lakh) res += `${twoDigits(lakh)} Lakh `;
    if (thousand) res += `${twoDigits(thousand)} Thousand `;
    if (rest) res += threeDigits(rest);
    return res.trim();
  };

  // Build Photo-4 RTGS / NEFT Bank Payment Letter Excel Sheet
  const exportRtgsBankLetterExcel = ({ paidFromAccount, paymentDate, vendorRows, fileName, sheetName }) => {
    const accStr = String(paidFromAccount || '');
    const bankNameMatch = accStr.split('(')[0].trim() || 'STATE BANK OF INDIA';
    const acNoMatch = (accStr.match(/A\/C:\s*([0-9A-Za-z-]+)/i) || [])[1] || accStr || '________________';
    const totalAmt = vendorRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const formattedDate = paymentDate ? paymentDate.split('-').reverse().join('/') : '__/__/____';

    const aoa = [
      ['TO'],
      ['THE BRANCH MANAGER'],
      [bankNameMatch.toUpperCase()],
      [''],
      ['SUB: RTGS AND NEFT AS PER FOLLOWING DETAILS'],
      [''],
      ['Sir'],
      [`Please transfer Sum of Rs ${totalAmt.toFixed(2)}/- (Rupees ${numberToIndianWords(totalAmt)} Only) vide Cheque no- ____ dated - ${formattedDate} through RTGS to the following parties from our account no- ${acNoMatch}.`],
      [''],
      ["Beneficiary's name", 'Account No', 'Bank name', 'IFSC Code', 'Amount']
    ];

    vendorRows.forEach(r => {
      const matchedVendor = allVendorOptions.find(v => (v.name || '').toLowerCase() === (r.vendorName || '').toLowerCase())
        || vendorLedgers.find(v => (v.name || '').toLowerCase() === (r.vendorName || '').toLowerCase());
      const beneficiary = matchedVendor?.beneficiaryName || matchedVendor?.name || r.vendorName || '';
      const acNo = matchedVendor?.accountNumber || r.accountNumber || '';
      const bank = matchedVendor?.bankName || matchedVendor?.bank || r.bankName || '';
      const ifsc = matchedVendor?.ifscCode || matchedVendor?.ifsc || r.ifscCode || '';
      const amt = Number(r.amount || 0).toFixed(2);
      aoa.push([beneficiary.toUpperCase(), acNo, bank.toUpperCase(), ifsc.toUpperCase(), amt]);
    });

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 32 }, { wch: 20 }, { wch: 24 }, { wch: 16 }, { wch: 14 }];
    ws['!merges'] = [
      { s: { r: 4, c: 0 }, e: { r: 4, c: 4 } },
      { s: { r: 7, c: 0 }, e: { r: 7, c: 4 } }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Sheet1');
    XLSX.writeFile(wb, fileName);
  };

  const handleExportBatchData = () => {
    try {
      exportRtgsBankLetterExcel({
        paidFromAccount: batchPaymentHeader.paidFromAccount,
        paymentDate: batchPaymentHeader.paymentDate,
        vendorRows: batchVendorRows,
        fileName: `RTGS_NEFT_Voucher_${batchPaymentHeader.paymentId}.xlsx`,
        sheetName: 'Sheet1'
      });
    } catch (err) {
      alert(`Export failed: ${err.message}`);
    }
  };

  const handleExecuteBatchDisbursement = async (e) => {
    e.preventDefault();
    try {
      for (const row of batchVendorRows) {
        if (!row.vendorName || !row.amount) continue;
        await ledgerService.recordVendorDisbursement({
          vendorName: row.vendorName,
          vendorCategory: row.category,
          fromAccount: batchPaymentHeader.paidFromAccount,
          amount: Number(row.amount),
          paymentMode: row.paymentMode,
          utr: row.utr,
          date: batchPaymentHeader.paymentDate,
          remarks: `[Batch: ${batchPaymentHeader.paymentId}] ${row.selectedBill ? `Bill: ${row.selectedBill} - ` : ''}${row.remarks || ''}`
        });
      }
      setIsDisburseModalOpen(false);
      await loadAllAccountData();
      alert(`Multi-vendor batch payment for ${batchVendorRows.length} vendors disbursed successfully and deducted from ledgers & bank accounts!`);
    } catch (err) {
      alert(`Batch disbursement failed: ${err.message}`);
    }
  };

  // Handlers for 4-Screen 2x2 Quad Console (Section 4.3 Page 10)
  const handleQuadPaneHeaderChange = (paneIdx, field, value) => {
    setQuadPanes(prev => prev.map((p, i) => i === paneIdx ? { ...p, [field]: value } : p));
  };

  const handleAddQuadVendorRow = (paneIdx) => {
    const pane = quadPanes[paneIdx];
    const alreadySelected = new Set(pane.vendorRows.map(r => r.vendorName));
    const nextVendor = vendorLedgers.find(v => !alreadySelected.has(v.name) && v.balance > 0)
      || vendorLedgers.find(v => !alreadySelected.has(v.name))
      || vendorLedgers[0]
      || { name: '', category: '', balance: 0 };

    setQuadPanes(prev => prev.map((p, i) => {
      if (i !== paneIdx) return p;
      return {
        ...p,
        vendorRows: [
          ...p.vendorRows,
          {
            id: `row_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            category: nextVendor.category || 'Maintenance Vendor',
            vendorName: nextVendor.name,
            outstandingBalance: nextVendor.balance || 0,
            selectedBill: nextVendor.bills && nextVendor.bills.length > 0
              ? `${nextVendor.bills[0].billNo} (₹ ${Number(nextVendor.bills[0].amount || 0).toLocaleString('en-IN')})`
              : `BILL-${Math.floor(100 + Math.random() * 900)}`,
            amount: nextVendor.balance ? Number(nextVendor.balance) : 10000,
            paymentMode: 'NEFT',
            utr: `UTR-AUTO-${Math.floor(100000 + Math.random() * 900000)}`,
            remarks: 'Disbursement voucher'
          }
        ]
      };
    }));
  };

  const handleRemoveQuadVendorRow = (paneIdx, rowId) => {
    setQuadPanes(prev => prev.map((p, i) => {
      if (i !== paneIdx) return p;
      if (p.vendorRows.length <= 1) {
        alert('Each screen requires at least 1 vendor row.');
        return p;
      }
      return { ...p, vendorRows: p.vendorRows.filter(r => r.id !== rowId) };
    }));
  };

  const handleQuadRowChange = (paneIdx, rowId, field, value) => {
    setQuadPanes(prev => prev.map((p, i) => {
      if (i !== paneIdx) return p;
      const updatedRows = p.vendorRows.map(r => {
        if (r.id !== rowId) return r;
        if (field === 'vendorName') {
          const matched = vendorLedgers.find(v => v.name === value);
          return {
            ...r,
            vendorName: value,
            category: matched?.category || r.category,
            outstandingBalance: matched?.balance || 0,
            amount: matched?.balance || r.amount
          };
        }
        return { ...r, [field]: field === 'amount' ? sanitizeNumericInput(value) : value };
      });
      return { ...p, vendorRows: updatedRows };
    }));
  };

  const exportSinglePane = (pane, idx) => {
    const cleanSub = (pane.subCompany || pane.company || `Screen_${idx + 1}`).replace(/[^a-zA-Z0-9]/g, '_').slice(0, 25);
    exportRtgsBankLetterExcel({
      paidFromAccount: pane.paidFromAccount,
      paymentDate: pane.paymentDate,
      vendorRows: pane.vendorRows,
      fileName: `RTGS_NEFT_Screen${idx + 1}_${cleanSub}_${pane.paymentId}.xlsx`,
      sheetName: 'Sheet1'
    });
  };

  const handleExportIndividualPane = (paneIdx) => {
    try {
      exportSinglePane(quadPanes[paneIdx], paneIdx);
    } catch (err) {
      alert(`Export failed for Screen ${paneIdx + 1}: ${err.message}`);
    }
  };

  const handleExportAll4Panes = async () => {
    try {
      for (let i = 0; i < quadPanes.length; i++) {
        exportSinglePane(quadPanes[i], i);
        await new Promise(r => setTimeout(r, 280));
      }
      alert('All 4 individual company disbursement vouchers downloaded successfully!');
    } catch (err) {
      alert(`Export failed: ${err.message}`);
    }
  };

  const handleExecuteSinglePaneBatch = async (paneIdx) => {
    const pane = quadPanes[paneIdx];
    try {
      for (const row of pane.vendorRows) {
        if (!row.vendorName || !row.amount) continue;
        await ledgerService.recordVendorDisbursement({
          vendorName: row.vendorName,
          vendorCategory: row.category,
          fromAccount: pane.paidFromAccount,
          amount: Number(row.amount),
          paymentMode: row.paymentMode,
          utr: row.utr,
          date: pane.paymentDate,
          remarks: `[Batch ${pane.subCompany || pane.company} - ${pane.paymentId}] ${row.selectedBill ? `Bill: ${row.selectedBill} - ` : ''}${row.remarks || ''}`
        });
      }
      await loadAllAccountData();
      alert(`Disbursement batch for ${pane.subCompany || pane.company} (${pane.vendorRows.length} vendors) executed successfully!`);
    } catch (err) {
      alert(`Execution failed: ${err.message}`);
    }
  };

  const handleExecuteAll4Panes = async (e) => {
    if (e) e.preventDefault();
    try {
      let totalDisbursedVendors = 0;
      for (let i = 0; i < quadPanes.length; i++) {
        const pane = quadPanes[i];
        for (const row of pane.vendorRows) {
          if (!row.vendorName || !row.amount) continue;
          await ledgerService.recordVendorDisbursement({
            vendorName: row.vendorName,
            vendorCategory: row.category,
            fromAccount: pane.paidFromAccount,
            amount: Number(row.amount),
            paymentMode: row.paymentMode,
            utr: row.utr,
            date: pane.paymentDate,
            remarks: `[Screen ${i + 1}: ${pane.subCompany || pane.company} - ${pane.paymentId}] ${row.selectedBill ? `Bill: ${row.selectedBill} - ` : ''}${row.remarks || ''}`
          });
          totalDisbursedVendors += 1;
        }
      }
      setIsDisburseModalOpen(false);
      await loadAllAccountData();
      alert(`All 4 company batches executed successfully! ${totalDisbursedVendors} vendor payments recorded in ledgers & bank accounts.`);
    } catch (err) {
      alert(`Failed to execute quad disbursements: ${err.message}`);
    }
  };

  // Pump Rate Revisions Handlers (Section 4.4 Page 12)
  const handleApprovePumpPrice = async (revId) => {
    try {
      await pumpService.approvePriceRevision(revId);
      await loadAllAccountData();
      alert('✓ Pump rate revision Approved! New price is active for upcoming supplies. Historical transactions preserve past supply price.');
    } catch (err) {
      alert(`Approval failed: ${err.message}`);
    }
  };

  const handleRejectPumpPrice = async (revId) => {
    try {
      await pumpService.rejectPriceRevision(revId);
      await loadAllAccountData();
      alert('Pump rate revision Rejected. Pump will continue on previous rate.');
    } catch (err) {
      alert(`Reject failed: ${err.message}`);
    }
  };

  // EMI Debit / Bounce Approval (Section 5 Page 14)
  const handleProcessEmiAction = async (e) => {
    e.preventDefault();
    if (!selectedEmiForAction) return;
    try {
      await emiService.processEmiApproval(selectedEmiForAction.id, {
        action: emiActionType,
        refNo: emiActionRef || (emiActionType === 'Debit' ? `NEFT-AUTO-${Date.now().toString().slice(-6)}` : ''),
        reason: emiActionReason,
        penalty: Number(emiBouncePenalty || 0),
        bankAccountLabel: emiActionBankAccount || selectedEmiForAction.bankAccount || '',
        monthsCount: Number(emiMonthsCount || 1)
      });
      alert(
        emiActionType === 'Debit'
          ? `EMI of ₹ ${(Number(selectedEmiForAction.emiAmount) * Number(emiMonthsCount || 1)).toLocaleString('en-IN')} (${emiMonthsCount || 1} month(s)) marked as DEBITED and bank ledger updated!`
          : `EMI marked as BOUNCED! Penalty ₹ ${Number(emiBouncePenalty || 0)} added. Alert raised in Admin and Accounts dashboards.`
      );
      setSelectedEmiForAction(null);
      setEmiMonthsCount(1);
      await loadAllAccountData();
    } catch (err) {
      alert(`EMI processing failed: ${err.message}`);
    }
  };

  const handleToggleReminder = (days) => {
    setEmiReminderPreferences(prev =>
      prev.includes(days) ? prev.filter(d => d !== days) : [...prev, days].sort((a, b) => b - a)
    );
  };

  // Add / Create Vehicle EMI Record (Image 1 Spec)
  const handleOpenEmiModal = () => {
    const nextId = `EMI-${new Date().getFullYear()}-${String((emiList.length || 0) + 1).padStart(3, '0')}`;
    const defaultTT = activeTTList[0];
    const ttNo = defaultTT?.ttNumber || '';
    const comp = defaultTT?.companyName || companiesList[0]?.name || '';
    const subComp = defaultTT?.subCompanyName || '';
    const defaultBank = companyAccounts[0]
      ? `${companyAccounts[0].bankName} (A/C: ${companyAccounts[0].accountNumber || companyAccounts[0].accountNo || ''})`
      : '';

    const startDate = new Date().toISOString().slice(0, 10);
    const d = new Date();
    d.setMonth(d.getMonth() + 48);
    const endDate = d.toISOString().slice(0, 10);

    setEmiForm({
      emiId: nextId,
      ttNumber: ttNo,
      company: comp,
      subCompany: subComp,
      financerName: '',
      loanAccountNumber: companyAccounts[0]?.accountNumber || companyAccounts[0]?.accountNo || '',
      loanAmount: '',
      loanStartDate: startDate,
      totalEmi: '',
      emiAmount: '',
      emiDueDay: '',
      loanEndDate: endDate,
      bankAccount: defaultBank,
      status: 'Active'
    });
    setIsEmiModalOpen(true);
  };

  const handleTTChangeForEmi = (selectedTT) => {
    const found = activeTTList.find(t => (t.ttNumber || t.id) === selectedTT);
    setEmiForm(prev => ({
      ...prev,
      ttNumber: selectedTT,
      company: found?.companyName || prev.company || '',
      subCompany: found?.subCompanyName || prev.subCompany || ''
    }));
  };

  const handleCreateEmiRecord = async (e) => {
    e.preventDefault();
    if (!emiForm.ttNumber || !emiForm.loanAmount || !emiForm.emiAmount) {
      alert('Please fill mandatory fields: TT Number, Loan Amount, and Monthly EMI.');
      return;
    }
    try {
      await emiService.createEmi(emiForm);
      setIsEmiModalOpen(false);
      await loadAllAccountData();
      alert(`EMI Record #${emiForm.emiId} for TT ${emiForm.ttNumber} added to Vehicle Loan Registry!`);
    } catch (err) {
      alert(`Failed to save EMI record: ${err.message}`);
    }
  };

  const handleRecordDisbursement = async (e) => {
    e.preventDefault();
    if (!disburseForm.amount || !disburseForm.vendorName) {
      alert('Please fill mandatory fields: Vendor and Amount.');
      return;
    }
    try {
      await ledgerService.recordVendorDisbursement(disburseForm);
      setIsDisburseModalOpen(false);
      setDisburseForm({
        vendorName: '',
        vendorCategory: 'Garage',
        fromAccount: companyAccounts[0] ? `${companyAccounts[0].bankName} (A/C: ${companyAccounts[0].accountNumber || companyAccounts[0].accountNo || ''})` : '',
        amount: '',
        paymentMode: 'NEFT',
        utr: '',
        date: new Date().toISOString().slice(0, 10),
        remarks: 'Clearance of passed bills'
      });
      await loadAllAccountData();
      alert(`Payment of ₹${Number(disburseForm.amount).toLocaleString('en-IN')} disbursed to ${disburseForm.vendorName} and updated in Vendor Ledger!`);
    } catch (err) {
      alert(`Disbursement failed: ${err.message}`);
    }
  };

  const handleUpdatePrice = (e) => {
    e.preventDefault();
    setPumpPriceAlert({
      active: true,
      pumpName: priceForm.pumpVendor,
      date: priceForm.effectiveDate,
      time: priceForm.effectiveTime,
      oldPpu: Number(priceForm.oldPpu || 0),
      newPpu: Number(priceForm.newPpu || 0),
      fuelType: priceForm.fuelType,
      message: `Price revision alert: ${priceForm.pumpVendor} updated ${priceForm.fuelType} from ₹${priceForm.oldPpu} to ₹${priceForm.newPpu}/L.`
    });
    setIsPriceUpdateModalOpen(false);
    alert('Price revision saved. Real-time alert dispatched to Super Admin desk!');
  };

  const handleOpenVendorStatement = async (vendor) => {
    try {
      const stmt = await ledgerService.getVendorStatement(vendor.id || vendor.name);
      setLedgerFolderTxFilter('ALL');
      setActiveLedgerFolder({ vendor, statement: stmt });
    } catch (e) {
      alert(`Statement load note: ${e.message}`);
    }
  };

  // Robust isolated iframe print utility ensuring 100% visible preview with styles
  const printElement = (elementId, documentTitle) => {
    const el = document.getElementById(elementId);
    if (!el) {
      window.print();
      return;
    }

    const clone = el.cloneNode(true);
    clone.querySelectorAll('[data-no-print="true"]').forEach(node => node.remove());

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const printedAtStr = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${documentTitle || 'Official Statement'}</title>
          <style>
            * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
            body { margin: 8mm 12mm; color: #0f172a; background: #ffffff; }
            h2 { font-size: 18px; font-weight: 800; margin: 0; text-align: center; }
            p { font-size: 12px; margin: 4px 0 0; text-align: center; color: #475569; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 10px; }
            th { background: #f1f5f9; border: 1px solid #0f172a; padding: 6px 8px; text-align: left; font-weight: 700; color: #0f172a; }
            td { border: 1px solid #cbd5e1; padding: 5px 8px; }
            code { background: #e2e8f0; padding: 2px 4px; border-radius: 4px; font-family: monospace; font-size: 11px; }
            .print-corner-date { text-align: right; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 6px; }
            [data-no-print="true"] { display: none !important; }
            @page { size: auto; margin: 8mm; }
            @media print {
              body { margin: 0; }
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          </style>
        </head>
        <body>
          <div class="print-corner-date">Printed on: ${printedAtStr}</div>
          ${clone.innerHTML}
        </body>
      </html>
    `);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        try {
          document.body.removeChild(iframe);
        } catch (e) {
          console.error(e);
        }
      }, 1500);
    }, 250);
  };

  // 1. Export 8.1 Vendor Ledgers List (Table Outside)
  const handleExportVendorLedgersExcel = () => {
    if (!filteredVendorLedgers || filteredVendorLedgers.length === 0) {
      alert('No vendor ledger records available to export for this category.');
      return;
    }
    const rows = filteredVendorLedgers.map((v, idx) => ({
      'Sl No': idx + 1,
      'Vendor Code': v.code,
      'Vendor Name': v.name,
      'Category': v.category,
      'Primary Bank & A/C': v.bank,
      'GSTN': v.gstn || 'N/A',
      'Bills Passed Count': v.billsCount || 0,
      'Total Bills Passed (₹)': v.totalBillsPassed,
      'Total Disbursed Paid (₹)': v.totalPaid,
      'Current Outstanding Balance (₹)': v.balance,
      'Status': v.balance > 0 ? 'PAYABLE DUE' : 'SETTLED'
    }));
    const suffix = vendorCategoryFilter !== 'ALL' ? `_${vendorCategoryFilter}` : '';
    excelHelper.exportToExcel(rows, `Vendor_Ledgers_Master${suffix}_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Vendor_Ledgers');
  };

  // 2. Export 8.2 Vehicle Individual Ledger (Table Outside)
  const handleExportVehicleLedgerExcel = () => {
    if (!vehicleLedgerReport || !vehicleLedgerReport.entries || vehicleLedgerReport.entries.length === 0) {
      alert('No vehicle ledger records available to export.');
      return;
    }
    const rows = vehicleLedgerReport.entries.map((entry, idx) => ({
      'Sl No': idx + 1,
      'Date': entry.date,
      'Vehicle TT': vehicleLedgerReport.ttNo,
      'TO Method / Type': entry.method,
      'Description & Reference': entry.desc,
      'Debit Operational Cost (₹)': entry.debit || 0,
      'Credit Freight Revenue (₹)': entry.credit || 0,
      'Running Balance (₹)': entry.balance || 0
    }));
    excelHelper.exportToExcel(rows, `Vehicle_Ledger_${vehicleLedgerReport.ttNo}_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Vehicle_Ledger');
  };

  // 3. Export Modal 6 (Vendor Statement Dossier)
  const handleExportVendorStatementExcel = () => {
    if (!viewingVendorStatement || !viewingVendorStatement.statement || viewingVendorStatement.statement.length === 0) {
      alert('No transaction records available in this vendor statement.');
      return;
    }
    const rows = viewingVendorStatement.statement.map((row, idx) => ({
      'Sl No': idx + 1,
      'Date': row.date,
      'Transaction Type': row.type,
      'Ref / Bill No': row.refNo,
      'Vehicle TT': row.ttNo || '—',
      'Description': row.description,
      'Credit Payable (₹)': row.credit || 0,
      'Debit Paid (₹)': row.debit || 0,
      'Running Balance (₹)': row.balance || 0
    }));
    const safeName = (viewingVendorStatement.vendor?.name || 'Vendor').replace(/[^a-zA-Z0-9]/g, '_');
    excelHelper.exportToExcel(rows, `Vendor_Statement_${safeName}_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Statement');
  };

  // Filtered lists
  const filteredPayments = receivedPayments.filter(p => {
    if (paymentBankFilter !== 'ALL') {
      const bankStr = String(p.bankAccount || '').toLowerCase();
      if (!bankStr.includes(paymentBankFilter.toLowerCase())) return false;
    }
    if (paymentFromDate || paymentToDate) {
      if (!isDateInRange(p.date || p.createdAt, paymentFromDate, paymentToDate)) return false;
    }
    const q = searchTerm.toLowerCase();
    return (
      (p.customer || '').toLowerCase().includes(q) ||
      (p.invoiceNo || '').toLowerCase().includes(q) ||
      (p.utr || '').toLowerCase().includes(q) ||
      (p.companyReceived || '').toLowerCase().includes(q)
    );
  });

  const filteredCreditBills = creditLedgerBills.filter(b => {
    if (creditCategoryFilter !== 'All' && b.category !== creditCategoryFilter) return false;
    if (creditFromDate || creditToDate) {
      if (!isDateInRange(b.date || b.createdAt, creditFromDate, creditToDate)) return false;
    }
    const q = searchTerm.toLowerCase();
    return (
      (b.billNo || '').toLowerCase().includes(q) ||
      (b.ttNo || '').toLowerCase().includes(q) ||
      (b.vendor || '').toLowerCase().includes(q) ||
      (b.description || '').toLowerCase().includes(q)
    );
  });

  const filteredDisbursements = vendorDisbursements.filter(d => {
    if (disbBankFilter !== 'ALL') {
      const bankStr = String(d.fromAccount || '').toLowerCase();
      if (!bankStr.includes(disbBankFilter.toLowerCase())) return false;
    }
    if (disbFromDate || disbToDate) {
      if (!isDateInRange(d.date || d.createdAt, disbFromDate, disbToDate)) return false;
    }
    return true;
  });

  const filteredPumpTransactions = pumpTransactions.filter(tx => {
    if (pumpFromDate || pumpToDate) {
      if (!isDateInRange(tx.date || tx.createdAt, pumpFromDate, pumpToDate)) return false;
    }
    return true;
  });

  const filteredEmiList = emiList.filter(emi => {
    if (emiFromDate || emiToDate) {
      if (!isDateInRange(emi.loanStartDate || emi.nextDueDate || emi.createdAt, emiFromDate, emiToDate)) return false;
    }
    return true;
  });

  const filteredVehicleLedgerEntries = (vehicleLedgerReport.entries || []).filter(row => {
    const effFrom = ledgerFilters.fromDate || vehicleLedgerFromDate;
    const effTo = ledgerFilters.toDate || vehicleLedgerToDate;
    if (effFrom || effTo) {
      if (!isDateInRange(row.date, effFrom, effTo)) return false;
    }
    const effCat = ledgerFilters.transactionCategory !== 'All' ? ledgerFilters.transactionCategory : vehicleLedgerCategoryFilter;
    if (effCat !== 'ALL' && effCat !== 'All') {
      const rowDesc = `${row.method || ''} ${row.desc || ''} ${row.category || ''}`.toLowerCase();
      const filterTarget = effCat.toLowerCase();
      const cleanTarget = filterTarget.replace(' expenses', '').replace(' income', '').replace(' payments', '');
      if (!rowDesc.includes(cleanTarget)) return false;
    }
    return true;
  });

  const vehicleLedgerExpenses = filteredVehicleLedgerEntries.reduce((sum, r) => sum + Number(r.debit || 0), 0);
  const vehicleLedgerRevenue = filteredVehicleLedgerEntries.reduce((sum, r) => sum + Number(r.credit || 0), 0);
  const vehicleLedgerNetProfit = vehicleLedgerRevenue - vehicleLedgerExpenses;

  const filteredStatementRows = (viewingVendorStatement?.statement || []).filter(row => {
    if (stmtFromDate || stmtToDate) {
      if (!isDateInRange(row.date, stmtFromDate, stmtToDate)) return false;
    }
    return true;
  });

  // Filtered Vendor Ledgers by Category (8.1)
  const garageVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('garage')).length;
  const spareVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('spare')).length;
  const pumpVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('pump') || (v.category || '').toLowerCase().includes('fuel')).length;
  const batteryVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('battery')).length;
  const tyreVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('tyre')).length;
  const driverVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('driver')).length;
  const salaryVendorsCount = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('salary')).length;
  const otherVendorsCount = vendorLedgers.filter(v => {
    const cat = (v.category || '').toLowerCase();
    return !cat.includes('garage') && !cat.includes('spare') && !cat.includes('pump') && !cat.includes('fuel') && !cat.includes('battery') && !cat.includes('tyre') && !cat.includes('driver') && !cat.includes('salary');
  }).length;

  const filteredVendorLedgers = vendorLedgers.filter(v => {
    const cat = (v.category || '').toLowerCase();
    if (vendorCategoryFilter === 'GARAGE' && !cat.includes('garage')) return false;
    if (vendorCategoryFilter === 'SPARE' && !cat.includes('spare')) return false;
    if (vendorCategoryFilter === 'PUMP' && !(cat.includes('pump') || cat.includes('fuel'))) return false;
    if (vendorCategoryFilter === 'BATTERY' && !cat.includes('battery')) return false;
    if (vendorCategoryFilter === 'TYRE' && !cat.includes('tyre')) return false;
    if (vendorCategoryFilter === 'DRIVER' && !cat.includes('driver')) return false;
    if (vendorCategoryFilter === 'SALARY' && !cat.includes('salary')) return false;
    if (vendorCategoryFilter === 'OTHER') {
      if (cat.includes('garage') || cat.includes('spare') || cat.includes('pump') || cat.includes('fuel') || cat.includes('battery') || cat.includes('tyre') || cat.includes('driver') || cat.includes('salary')) return false;
    }

    if (ledgerFilters.vendor !== 'All' && v.name !== ledgerFilters.vendor) return false;
    if (ledgerFilters.paymentStatus === 'Paid' && v.balance > 0) return false;
    if (ledgerFilters.paymentStatus === 'Pending' && v.balance <= 0) return false;
    return true;
  });

  // Dynamic statistics for Tab 4.4 Petrol Pump Daily Reports
  const totalHsdLitresSupplied = pumpTransactions.reduce((sum, p) => sum + Number(p.ltr || 0), 0);
  const totalHsdVehiclesFueled = new Set(pumpTransactions.map(p => (p.ttNo || '').toUpperCase()).filter(Boolean)).size;
  const avgFleetMileage = activeTTList.length > 0
    ? (activeTTList.reduce((sum, t) => sum + Number(t.mileage || 3.8), 0) / activeTTList.length).toFixed(1)
    : '3.8';
  const pumpVendorsList = vendorLedgers.filter(v => (v.category || '').toLowerCase().includes('pump') || (v.category || '').toLowerCase().includes('fuel'));
  const totalPumpOutstanding = pumpVendorsList.reduce((sum, p) => sum + Number(p.balance || 0), 0);
  const pendingPumpOutletsCount = pumpVendorsList.filter(p => p.balance > 0).length;
  const totalMonthFuelPurchase = pumpTransactions.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const isHubView = pageId === 'account-admin-suite';

  return (
    <div className={styles.suiteContainer}>
      <div className="omlv-toolbar">
        {activeTab === 'petrol-pump' && (
          <button
            type="button"
            className="omlv-btn"
            onClick={() => setIsPriceUpdateModalOpen(true)}
            title="Update Pump Diesel Price Rate"
          >
            <Fuel size={15} style={{ color: '#f59e0b' }} />
            <span>Update Fuel PPU Rate</span>
          </button>
        )}
        {activeTab === 'vendor-payments' && (
          <button
            type="button"
            className="omlv-btn omlv-btn-accent"
            onClick={() => setIsDisburseModalOpen(true)}
            title="Disburse Payment to Vendor from Company Bank Account"
          >
            <Send size={15} />
            <span>Disburse Vendor Payment</span>
          </button>
        )}
        {(activeTab === 'payment-received' || activeTab === 'petrol-pump' || activeTab === 'credit-ledger') && (
          <button
            type="button"
            className="omlv-btn omlv-btn-primary"
            onClick={() => {
              if (activeTab === 'payment-received') setIsPaymentModalOpen(true);
              else if (activeTab === 'credit-ledger') setIsCreditBillModalOpen(true);
              else if (activeTab === 'petrol-pump') setIsPumpModalOpen(true);
              else setIsPaymentModalOpen(true);
            }}
          >
            <Plus size={15} />
            <span>
              {activeTab === 'payment-received'
                ? 'Record Received Payment'
                : activeTab === 'credit-ledger'
                  ? 'Add Credit Bill'
                  : activeTab === 'petrol-pump'
                    ? 'Log Fuel Request'
                    : 'Record Entry'}
            </span>
          </button>
        )}
      </div>

      {/* Real-time Pump Price Alert Banner (Section 4.3 requirement) */}
      {pumpPriceAlert.active && (
        <div className={styles.alertBox}>
          <div>
            <div className={styles.alertTitle}>
              <AlertTriangle size={16} />
              <span>Pump Price Revision Alert &bull; {pumpPriceAlert.pumpName}</span>
            </div>
            <div className={styles.alertDesc}>
              {pumpPriceAlert.message} &bull; Effective Date: {pumpPriceAlert.date} at {pumpPriceAlert.time}
            </div>
          </div>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => setPumpPriceAlert({ ...pumpPriceAlert, active: false })}
            style={{ fontSize: '11px', padding: '4px 10px' }}
          >
            Dismiss Alert
          </button>
        </div>
      )}

      {/* KPI Cards Row & 5-Tab Bar (Only shown in combined Accounts Hub, hidden on dedicated single-purpose pages) */}
      {isHubView && (
        <div className={styles.kpiRow}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>4.1 Payments Received</span>
          <span className={styles.kpiValue} style={{ color: '#0284c7' }}>
            ₹ {metrics.totalReceived.toLocaleString('en-IN')}
          </span>
          <span className={styles.kpiSub}>From Customer Master contracts</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>4.2 Vendor Credit Payable</span>
          <span className={styles.kpiValue} style={{ color: '#d97706' }}>
            ₹ {metrics.totalCreditPayable.toLocaleString('en-IN')}
          </span>
          <span className={styles.kpiSub}>Verified bills with photo proof</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Pending Pump Passing</span>
          <span className={styles.kpiValue} style={{ color: metrics.pendingPumpCount > 0 ? '#ef4444' : '#10b981' }}>
            ₹ {metrics.pendingPumpPassing.toLocaleString('en-IN')}
          </span>
          <span className={styles.kpiSub}>{metrics.pendingPumpCount} requests awaiting Admin Pass</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Net Vendor Payable</span>
          <span className={styles.kpiValue} style={{ color: '#059669' }}>
            ₹ {metrics.netPayableOutstanding.toLocaleString('en-IN')}
          </span>
          <span className={styles.kpiSub}>After ₹{metrics.totalDisbursed.toLocaleString('en-IN')} disbursed</span>
        </div>
      </div>
      )}

      {/* Primary Tab Navigation (Only shown in combined Accounts Hub) */}
      {isHubView && (
      <div className={styles.tabNav}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'payment-received' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('payment-received')}
        >
          <CreditCard size={16} />
          <span>1. Payment Received</span>
        </button>
        {/* 4.2 Credit Ledger (Vendors) tab hidden as requested */}
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'vendor-payments' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('vendor-payments')}
        >
          <Send size={16} />
          <span>2. Vendor Payments</span>
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'emi-management' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('emi-management')}
        >
          <CreditCard size={16} />
          <span>4. EMI Management</span>
          {(emiMetrics?.bouncedCount || 0) > 0 && (
            <span className={styles.badgeAlert} style={{ background: '#ef4444' }}>
              {emiMetrics.bouncedCount} BOUNCED
            </span>
          )}
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'ledger-master' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('ledger-master')}
        >
          <Building size={16} />
          <span>5. Ledger Master</span>
        </button>
      </div>
      )}

      {isLoading ? (
        <PageLoader message="Loading Accounts Hub, Vendor Ledgers & EMI Records..." />
      ) : (
        <>
          {/* ========================================================
          TAB 1: 4.1 PAYMENT RECEIVED (CUSTOMER REVENUE)
          ======================================================== */}
          {activeTab === 'payment-received' && (
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    <CreditCard size={18} style={{ color: '#0284c7' }} />
                    <span>Customer Payments Received & Bank Credit Log (Section 4.1)</span>
                  </h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Shows which company and bank received amount &bull; Linked with Customer Master for incoming revenue
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => setIsPaymentModalOpen(true)}
                  >
                    <Plus size={15} />
                    <span>+ Record Payment Received</span>
                  </button>
                </div>
              </div>

              {/* Search bar & Date Filter */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap', marginBottom: '14px' }}>
                <div style={{ maxWidth: '360px', flex: '1 1 260px' }}>
                  <input
                    type="text"
                    placeholder="Search Customer, UTR, Invoice No, Company..."
                    className={styles.formGroup}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', margin: 0 }}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <select
                  value={paymentBankFilter}
                  onChange={(e) => setPaymentBankFilter(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '12.5px', fontWeight: '600' }}
                >
                  <option value="ALL">All Bank Accounts</option>
                  {companyAccounts.map((acc) => {
                    const acNo = acc.accountNumber || acc.accountNo || '';
                    const label = `${acc.bankName || acc.name} (A/C: ${acNo})`;
                    return <option key={acc.id} value={acNo || label}>{label}</option>;
                  })}
                </select>
                <DateRangeFilter
                  fromDate={paymentFromDate}
                  toDate={paymentToDate}
                  onFromChange={setPaymentFromDate}
                  onToChange={setPaymentToDate}
                  onClear={() => {
                    setPaymentFromDate('');
                    setPaymentToDate('');
                  }}
                />
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Sr No</th>
                      <th>Date</th>
                      <th>Customer (Customer Master Link)</th>
                      <th>Company Received For</th>
                      <th>Bank Account Credited</th>
                      <th>Amount (₹)</th>
                      <th>UTR / Transaction No</th>
                      <th>Invoice No</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                          No payment received records found matching search.
                        </td>
                      </tr>
                    ) : (
                      filteredPayments.map((row) => (
                        <tr key={row.id}>
                          <td style={{ fontWeight: '700' }}>{row.srNo}</td>
                          <td>{row.date}</td>
                          <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.customer}</td>
                          <td>{row.companyReceived}</td>
                          <td>{row.bankAccount}</td>
                          <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                            ₹ {Number(row.amount).toLocaleString('en-IN')}
                          </td>
                          <td>
                            <code style={{ fontSize: '11.5px', background: 'var(--bg-app)', padding: '2px 6px', borderRadius: '4px' }}>
                              {row.utr}
                            </code>
                          </td>
                          <td>{row.invoiceNo}</td>
                          <td>
                            <span className={`${styles.statusPill} ${styles.statusSuccess}`}>
                              <CheckCircle2 size={12} />
                              <span>{row.status}</span>
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================
          TAB 2: 4.2 CREDIT LEDGER (VENDORS & BILLS)
          ======================================================== */}
          {activeTab === 'credit-ledger' && (
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    <FileText size={18} style={{ color: '#d97706' }} />
                    <span>Credit Ledger (Link with Vendor & Ledger Master - Section 4.2)</span>
                  </h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Mandatory Bill Number & Photo Upload Proof &bull; Connects with Vendor Master & Accounts Ledger
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => setIsCreditBillModalOpen(true)}
                >
                  <Plus size={15} />
                  <span>+ Add Credit Bill</span>
                </button>
              </div>

              {/* Filter Bar */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {['All', 'Spare', 'Garage', 'Pump'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={styles.btnSecondary}
                      style={{
                        background: creditCategoryFilter === cat ? '#0284c7' : 'var(--bg-app)',
                        color: creditCategoryFilter === cat ? '#fff' : 'var(--text-secondary)',
                        fontWeight: creditCategoryFilter === cat ? '700' : '600'
                      }}
                      onClick={() => setCreditCategoryFilter(cat)}
                    >
                      {cat === 'All' ? 'All Vendors' : `${cat} Vendors`}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  placeholder="Search Bill No, TT No, Vendor, Description..."
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', minWidth: '260px' }}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />

                <DateRangeFilter
                  fromDate={creditFromDate}
                  toDate={creditToDate}
                  onFromChange={setCreditFromDate}
                  onToChange={setCreditToDate}
                  onClear={() => {
                    setCreditFromDate('');
                    setCreditToDate('');
                  }}
                />
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>01. Sr No</th>
                      <th>07. Mandatory Bill No</th>
                      <th>Date</th>
                      <th>02. Description</th>
                      <th>03. TT No</th>
                      <th>04. Manager</th>
                      <th>05. Amount (₹)</th>
                      <th>06. Photo Upload (Bill)</th>
                      <th>Vendor Master Link</th>
                      <th>Ledger Sync</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCreditBills.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                          No credit bills found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredCreditBills.map((row) => (
                        <tr key={row.id}>
                          <td style={{ fontWeight: '700' }}>{row.srNo}</td>
                          <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.billNo}</td>
                          <td>{row.date}</td>
                          <td style={{ maxWidth: '220px' }}>{row.description}</td>
                          <td style={{ fontWeight: '700' }}>{row.ttNo}</td>
                          <td>{row.manager}</td>
                          <td style={{ fontWeight: '800', color: '#d97706', fontSize: '13.5px' }}>
                            ₹ {Number(row.amount).toLocaleString('en-IN')}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={styles.btnSecondary}
                              style={{ padding: '3px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              onClick={() => setViewingProofBill(row)}
                            >
                              <Eye size={12} />
                              <span>View Proof</span>
                            </button>
                          </td>
                          <td>
                            <span style={{ fontWeight: '600' }}>{row.vendor}</span>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Category: {row.category}</div>
                          </td>
                          <td>
                            <span className={`${styles.statusPill} ${styles.statusSuccess}`}>
                              <CheckCircle2 size={12} />
                              <span>{row.ledgerSync}</span>
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================
          TAB 3: 4.3 VENDOR PAYMENTS (DISBURSEMENTS & PETROL PUMPS)
          ======================================================== */}
          {activeTab === 'vendor-payments' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {/* Card 1: Company Account Balances & Payment Options */}
              <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: '20px 24px', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                      🏦 Company Disbursing Bank Accounts & Payment Options (Section 4.3)
                    </h3>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      From Account to all Vendors (Ledger Master Settlement) &bull; Primary & Secondary Funds
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={handleToggleBankBalances}
                      title={showBankBalances ? 'Hide Bank Balances' : 'Show Bank Balances (Super Admin Password Required)'}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      {showBankBalances ? <EyeOff size={15} /> : <Eye size={15} />}
                      <span>{showBankBalances ? 'Hide Balance' : 'Show Balance'}</span>
                    </button>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      style={{ background: '#059669' }}
                      onClick={() => setIsDisburseModalOpen(true)}
                    >
                      <Send size={15} />
                      <span>+ Disburse Payment to Vendor</span>
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                  {companyAccounts.map((acc) => (
                    <div key={acc.id} style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: acc.isPrimary ? '1.5px solid #0284c7' : '1px solid var(--border-color)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: '800', color: acc.isPrimary ? '#0284c7' : '#64748b', textTransform: 'uppercase' }}>
                          {acc.accountType} {acc.isPrimary && '★ (PRIMARY)'}
                        </span>
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: '800', margin: '4px 0', color: 'var(--text-primary)' }}>
                        {acc.bankName}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        A/C: {acc.accountNumber} &bull; IFSC: {acc.ifscCode}
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: '800', color: '#059669', marginTop: '6px' }}>
                        Balance: {showBankBalances ? `₹ ${Number(acc.balance).toLocaleString('en-IN')}` : '₹ XXXXX'}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)' }}>Supported Payment Options:</span>
                  {['NEFT', 'RTGS', 'IMPS', 'Direct UPI (QR / VPA)', 'Corporate Bank Cheque'].map((mode, i) => (
                    <span key={i} style={{ background: 'var(--bg-surface)', padding: '3px 9px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '700', border: '1px solid var(--border-color)', color: '#0f172a' }}>
                      {mode}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card 3: Multi-Vendor Batch Disbursement Manager (Section 4.3 Page 10) */}
              <div className={styles.sectionCard} style={{ border: '1.5px solid #059669', background: 'rgba(5, 150, 105, 0.02)' }}>
                <div className={styles.sectionHeader}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Send size={18} style={{ color: '#059669' }} />
                      <h2 style={{ fontSize: '17px', fontWeight: '800', margin: 0, color: 'var(--text-primary)' }}>
                        4.3 Multi-Vendor Disbursement Batch Manager (Page 10 Specification)
                      </h2>
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      "AT A TIME WE CAN CONSIDER MANY VENDOR FOR PAYMENT" &bull; Add vendors dynamically with (+) button & export full batch to Excel
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={handleExportBatchData}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <FileSpreadsheet size={15} />
                      <span>Export Batch to Excel</span>
                    </button>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      style={{ background: '#059669' }}
                      onClick={() => setIsDisburseModalOpen(true)}
                    >
                      <Plus size={15} />
                      <span>+ Open Multi-Vendor Disbursement Voucher</span>
                    </button>
                  </div>
                </div>

                {/* Batch summary and queued vendors preview */}
                <div style={{ background: 'var(--bg-app)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Batch Voucher:</span>
                      <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)' }}>
                        {batchPaymentHeader.paymentId} &bull; Date: {batchPaymentHeader.paymentDate}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px', alignItems: 'center' }}>
                        <select
                          value={batchPaymentHeader.company || ''}
                          onChange={(e) => setBatchPaymentHeader((prev) => ({ ...prev, company: e.target.value }))}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', fontWeight: '600' }}
                        >
                          <option value="">-- Select Company --</option>
                          {companiesList.map((c) => (
                            <option key={c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                        <select
                          value={batchPaymentHeader.paidFromAccount || ''}
                          onChange={(e) => setBatchPaymentHeader((prev) => ({ ...prev, paidFromAccount: e.target.value }))}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', fontWeight: '600' }}
                        >
                          <option value="">-- Select Paying Bank Account --</option>
                          {companyAccounts.map((acc) => {
                            const label = `${acc.bankName || acc.name} (A/C: ${acc.accountNumber || acc.accountNo || ''})`;
                            return <option key={acc.id} value={label}>{label}</option>;
                          })}
                        </select>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Batch Outflow:</span>
                      <div style={{ fontSize: '20px', fontWeight: '900', color: '#059669' }}>
                        ₹ {batchVendorRows.reduce((sum, r) => sum + Number(r.amount || 0), 0).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#0284c7', fontWeight: '700' }}>
                        {batchVendorRows.length} Vendors Included in Batch
                      </div>
                    </div>
                  </div>
                </div>

                {/* Interactive Batch Table */}
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Vendor Category</th>
                        <th>Vendor Name (Master Link)</th>
                        <th>Auto Ledger Balance</th>
                        <th>Selected Bill</th>
                        <th>Amount to Pay (₹)</th>
                        <th>Payment Mode</th>
                        <th>UTR / Ref</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchVendorRows.map((row, idx) => (
                        <tr key={row.id}>
                          <td style={{ fontWeight: '700' }}>#{idx + 1}</td>
                          <td>
                            <span style={{ fontSize: '11.5px', background: 'var(--bg-app)', padding: '2px 6px', borderRadius: '4px', fontWeight: '600' }}>
                              {row.category}
                            </span>
                          </td>
                          <td style={{ fontWeight: '700', color: 'var(--primary)' }}>
                            <select
                              value={row.vendorName || ''}
                              onChange={(e) => {
                                const vName = e.target.value;
                                const matchedV = vendorLedgers.find((v) => v.name === vName);
                                setBatchVendorRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? {
                                          ...r,
                                          vendorName: vName,
                                          vendorId: matchedV?.id || r.vendorId,
                                          category: matchedV?.category || r.category,
                                          outstandingBalance: matchedV?.outstandingBalance ?? r.outstandingBalance
                                        }
                                      : r
                                  )
                                );
                              }}
                              style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', fontWeight: '700', minWidth: '130px' }}
                            >
                              <option value="">-- Select Vendor --</option>
                              {vendorLedgers.map((v) => (
                                <option key={v.id} value={v.name}>{v.name}</option>
                              ))}
                            </select>
                          </td>
                          <td style={{ fontWeight: '700', color: '#ef4444' }}>
                            ₹ {Number(row.outstandingBalance).toLocaleString('en-IN')}
                          </td>
                          <td style={{ fontSize: '12px' }}>
                            <input
                              type="text"
                              value={row.selectedBill || ''}
                              onChange={(e) =>
                                setBatchVendorRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, selectedBill: e.target.value } : r)))
                              }
                              placeholder="Bill No."
                              style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', width: '95px' }}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              value={row.amount ?? ''}
                              onChange={(e) =>
                                setBatchVendorRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, amount: Number(e.target.value || 0) } : r)))
                              }
                              placeholder="Amount"
                              style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', fontWeight: '800', color: '#059669', width: '95px' }}
                            />
                          </td>
                          <td>
                            <select
                              value={row.paymentMode || 'NEFT'}
                              onChange={(e) =>
                                setBatchVendorRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, paymentMode: e.target.value } : r)))
                              }
                              style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', fontWeight: '700' }}
                            >
                              <option value="NEFT">NEFT</option>
                              <option value="RTGS">RTGS</option>
                              <option value="IMPS">IMPS</option>
                              <option value="UPI">UPI</option>
                              <option value="Cheque">Cheque</option>
                            </select>
                          </td>
                          <td>
                            <input
                              type="text"
                              value={row.utr || ''}
                              onChange={(e) =>
                                setBatchVendorRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, utr: e.target.value } : r)))
                              }
                              placeholder="UTR / Ref"
                              style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '12px', width: '120px' }}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => handleRemoveVendorRow(row.id)}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}
                              title="Remove vendor from batch"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={handleAddVendorRow}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Plus size={15} />
                    <span>+ Add Another Vendor to Batch</span>
                  </button>

                  <button
                    type="button"
                    className={styles.btnPrimary}
                    style={{ background: '#059669' }}
                    onClick={handleExecuteBatchDisbursement}
                  >
                    <Send size={15} />
                    <span>Execute Batch Disbursement & Update Ledgers</span>
                  </button>
                </div>
              </div>

              {/* Card 2: Recent Vendor Disbursements */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    <Send size={18} style={{ color: '#059669' }} />
                    <span>Recent Vendor Disbursements Log (From Account to Vendor Ledger)</span>
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <select
                      value={disbBankFilter}
                      onChange={(e) => setDisbBankFilter(e.target.value)}
                      style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '12px', fontWeight: '600' }}
                    >
                      <option value="ALL">All Bank Accounts</option>
                      {companyAccounts.map((acc) => {
                        const acNo = acc.accountNumber || acc.accountNo || '';
                        const label = `${acc.bankName || acc.name} (A/C: ${acNo})`;
                        return <option key={acc.id} value={acNo || label}>{label}</option>;
                      })}
                    </select>
                    <DateRangeFilter
                      fromDate={disbFromDate}
                      toDate={disbToDate}
                      onFromChange={setDisbFromDate}
                      onToChange={setDisbToDate}
                      onClear={() => {
                        setDisbFromDate('');
                        setDisbToDate('');
                      }}
                    />
                  </div>
                </div>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Vendor Name</th>
                        <th>Vendor Category</th>
                        <th>Disbursed From Account</th>
                        <th>Payment Mode</th>
                        <th>UTR / Cheque Ref</th>
                        <th>Amount Paid (₹)</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDisbursements.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                            No disbursements found matching selected date range.
                          </td>
                        </tr>
                      ) : (
                        filteredDisbursements.map((d) => (
                          <tr key={d.id}>
                            <td>{d.date}</td>
                            <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{d.vendorName}</td>
                            <td>{d.vendorCategory}</td>
                            <td>{d.fromAccount}</td>
                            <td>
                              <span style={{ fontWeight: '700', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', fontSize: '11px' }}>
                                {d.paymentMode}
                              </span>
                            </td>
                            <td><code>{d.utr}</code></td>
                            <td style={{ fontWeight: '800', color: '#059669' }}>
                              ₹ {Number(d.amount).toLocaleString('en-IN')}
                            </td>
                            <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{d.remarks}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* ========================================================
          TAB 4: 4.4 PETROL PUMP MANAGEMENT (PAGES 11, 12, 13)
          ======================================================== */}
          {activeTab === 'petrol-pump' && !selectedPumpForDetail && (() => {
            const todayStr = new Date().toISOString().split('T')[0];
            const filteredLogs = (pumpTransactions || []).filter((log) => {
              const d = String(log.date || log.dispenseDate || log.createdAt || '').split('T')[0];
              if (pumpSummaryMode === 'today') return d === todayStr;
              if (pumpSummaryMode === 'range') {
                if (pumpSummaryFrom && d < pumpSummaryFrom) return false;
                if (pumpSummaryTo && d > pumpSummaryTo) return false;
              }
              return true;
            });
            const totalHsdLitres = filteredLogs.reduce((s, l) => s + Number(l.hsdLitres || l.litres || l.fuelLitres || 0), 0);
            const totalHsdAmt = filteredLogs.reduce((s, l) => s + Number(l.hsdAmount || (Number(l.hsdLitres || l.litres || 0) * Number(l.hsdRate || l.rate || 0)) || 0), 0);
            const totalUreaQty = filteredLogs.reduce((s, l) => s + Number(l.ureaLitres || l.ureaQty || l.ureaBuckets || 0), 0);
            const totalUreaAmt = filteredLogs.reduce((s, l) => s + Number(l.ureaAmount || 0), 0);
            const totalPurchaseAmt = filteredLogs.reduce((s, l) => s + Number(l.totalAmount || (Number(l.hsdAmount || 0) + Number(l.ureaAmount || 0)) || 0), 0);

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Filter Bar + 4 Summary KPI Boxes */}
                <div className={styles.sectionCard} style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setPumpSummaryMode('today')}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: pumpSummaryMode === 'today' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                          background: pumpSummaryMode === 'today' ? '#e0f2fe' : '#ffffff',
                          color: pumpSummaryMode === 'today' ? '#0369a1' : '#334155',
                          fontWeight: 700,
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => setPumpSummaryMode('all')}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: pumpSummaryMode === 'all' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                          background: pumpSummaryMode === 'all' ? '#e0f2fe' : '#ffffff',
                          color: pumpSummaryMode === 'all' ? '#0369a1' : '#334155',
                          fontWeight: 700,
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        All Time (Total)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPumpSummaryMode('range')}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: pumpSummaryMode === 'range' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                          background: pumpSummaryMode === 'range' ? '#e0f2fe' : '#ffffff',
                          color: pumpSummaryMode === 'range' ? '#0369a1' : '#334155',
                          fontWeight: 700,
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        Date Range
                      </button>
                    </div>
                    {pumpSummaryMode === 'range' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                        <input
                          type="date"
                          value={pumpSummaryFrom}
                          onChange={(e) => setPumpSummaryFrom(e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                        />
                        <span>to</span>
                        <input
                          type="date"
                          value={pumpSummaryTo}
                          onChange={(e) => setPumpSummaryTo(e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                        />
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                    <div style={{ padding: '12px 14px', borderRadius: '8px', background: '#f0f9ff', border: '1px solid #bae6fd' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1', textTransform: 'uppercase' }}>Total HSD Dispensed</div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{totalHsdLitres.toLocaleString('en-IN')} L</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>₹ {totalHsdAmt.toLocaleString('en-IN')}</div>
                    </div>
                    <div style={{ padding: '12px 14px', borderRadius: '8px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#15803d', textTransform: 'uppercase' }}>Total Urea Dispensed</div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{totalUreaQty.toLocaleString('en-IN')} Units</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>₹ {totalUreaAmt.toLocaleString('en-IN')}</div>
                    </div>
                    <div style={{ padding: '12px 14px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#b45309', textTransform: 'uppercase' }}>Total Pump Purchase</div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>₹ {totalPurchaseAmt.toLocaleString('en-IN')}</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>{filteredLogs.length} supply entries</div>
                    </div>
                    <div style={{ padding: '12px 14px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>Active Petrol Pumps</div>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{allPumps.length}</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>Click any folder below</div>
                    </div>
                  </div>
                </div>

                <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    <Fuel size={18} style={{ color: '#0284c7' }} />
                    <span>Petrol Pump Directory (Select a Pump Folder)</span>
                  </h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Click any petrol pump folder to view its vendor profile, fuel &amp; urea supply logs, and daily reports
                  </span>
                </div>
                <span className={styles.badgeAlert} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                  {allPumps.length} Active Pumps
                </span>
              </div>

              {allPumps.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13.5px' }}>
                  No petrol pumps found. Add petrol pump outlets in <strong>Vendor Management &rarr; 3. Petrol Pump Outlets</strong>.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '14px', padding: '4px 0' }}>
                  {allPumps.map((pump, idx) => {
                    const pName = pump.pumpName || pump.name || `Pump ${idx + 1}`;
                    const pCode = pump.pumpId || pump.code || pump.id || '-';
                    const pLoc = pump.location || pump.city || pump.address || 'Location not set';
                    const pPhone = pump.contactNumber || pump.phone || pump.mobile || '-';
                    const dieselRate = Number(pump.dieselPrice || pump.dieselRate || 0);
                    const ureaRate = Number(pump.ureaPrice || pump.ureaRate || 0);
                    return (
                      <div
                        key={pump.id || idx}
                        onClick={() => setSelectedPumpForDetail(pump)}
                        style={{
                          cursor: 'pointer',
                          padding: '16px',
                          borderRadius: '10px',
                          border: '1px solid #cbd5e1',
                          background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          transition: 'transform 0.15s ease, border-color 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>
                              📁
                            </div>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '14.5px', color: '#0f172a' }}>{pName}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>ID: {pCode}</div>
                            </div>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#dcfce7', color: '#166534' }}>
                            {pump.status || 'Active'}
                          </span>
                        </div>

                        <div style={{ fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <div>📍 {pLoc}</div>
                          <div>📞 {pPhone}</div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px dashed #cbd5e1', fontSize: '12px', fontWeight: 700 }}>
                          <span style={{ color: '#0369a1' }}>Diesel: ₹{dieselRate}/L</span>
                          <span style={{ color: '#0f766e' }}>Urea: ₹{ureaRate}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          );
          })()}

          {activeTab === 'petrol-pump' && selectedPumpForDetail && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedPumpForDetail(null)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #0284c7',
                      background: '#ffffff',
                      color: '#0284c7',
                      fontWeight: 700,
                      fontSize: '12.5px',
                      cursor: 'pointer'
                    }}
                  >
                    &larr; Back to All Petrol Pumps
                  </button>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                      {selectedPumpForDetail.pumpName || selectedPumpForDetail.name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      {selectedPumpForDetail.location || 'Location N/A'} &bull; Diesel: ₹{selectedPumpForDetail.dieselPrice || selectedPumpForDetail.dieselRate || 0}/L
                    </div>
                  </div>
                </div>
              </div>
              {/* Card 2: Step 1. Petrol Pump Vendor Profiles (Page 11 Specification) */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      <Fuel size={18} style={{ color: '#0284c7' }} />
                      <span>Step 1. Petrol Pump Vendor Profiles (Page 11 Specification)</span>
                    </h2>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Connected with Vendor Master &bull; Real-time PPU rates, Urea stock availability & Credit Facility
                    </span>
                  </div>
                  <span className={styles.badgeAlert} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                    {allPumps.length} Active Pumps
                  </span>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Pump ID</th>
                        <th>Vendor Link</th>
                        <th>Pump Name</th>
                        <th>Location</th>
                        <th>Contact Number</th>
                        <th>Diesel Price (₹/L)</th>
                        <th>Urea Availability</th>
                        <th>Urea Price (₹)</th>
                        <th>Credit Facility</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allPumps.map((pump) => (
                        <tr key={pump.id}>
                          <td><code>{pump.code || pump.id}</code></td>
                          <td>
                            <span style={{ fontSize: '11.5px', fontWeight: '600', color: 'var(--primary)' }}>
                              {pump.name}
                            </span>
                          </td>
                          <td style={{ fontWeight: '700' }}>{pump.name}</td>
                          <td style={{ fontSize: '12px' }}>{pump.address || pump.city}</td>
                          <td>{pump.mobile}</td>
                          <td style={{ fontWeight: '800', color: '#0284c7' }}>₹ {Number(pump.ppuDiesel || 89.50).toFixed(2)}</td>
                          <td>
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: '700',
                              background: pump.ureaAvailable !== false ? '#ecfdf5' : '#fee2e2',
                              color: pump.ureaAvailable !== false ? '#059669' : '#dc2626'
                            }}>
                              {pump.ureaAvailable !== false ? 'Available' : 'Not Available'}
                            </span>
                          </td>
                          <td style={{ fontWeight: '700' }}>
                            {pump.ureaAvailable !== false ? `₹ ${pump.ureaPrice || 700}/Bucket` : '-'}
                          </td>
                          <td>
                            <span style={{ fontWeight: '700', color: '#059669' }}>Yes (30 Days)</span>
                          </td>
                          <td>
                            <span className={`${styles.statusPill} ${styles.statusSuccess}`}>
                              <CheckCircle2 size={12} />
                              <span>{pump.status || 'Active'}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Per-Pump Separate Accounts & Daily Consumption Ledger */}
              {(() => {
                const pumpMap = new Map();
                (allPumps || []).forEach((p) => {
                  const key = String(p.name || p.id || '').trim().toLowerCase();
                  if (key) pumpMap.set(key, p);
                });
                (pumpTransactions || []).forEach((tx) => {
                  const rawName = String(tx.pumpName || tx.vendor || '').trim();
                  const key = rawName.toLowerCase();
                  if (key && !pumpMap.has(key)) {
                    pumpMap.set(key, { id: tx.pumpId || rawName, name: rawName, ppuDiesel: tx.ppu || 89.5 });
                  }
                });
                const effectivePumps = Array.from(pumpMap.values());
                if (effectivePumps.length === 0) return null;
                return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {effectivePumps.map((pump) => {
                    const pName = String(pump.name || '').trim();
                    const pLower = pName.toLowerCase();
                    const nowMonth = new Date().toISOString().slice(0, 7); // YYYY-MM

                    const pumpTxList = (pumpTransactions || []).filter((tx) => {
                      const txPump = String(tx.pumpName || tx.vendor || '').trim().toLowerCase();
                      return (pump.id && tx.pumpId === pump.id) || (pLower && txPump === pLower);
                    });

                    const pumpPays = (vendorDisbursements || []).filter((d) => {
                      const dVendor = String(d.vendorName || d.vendor || '').trim().toLowerCase();
                      return (pump.vendorId && d.vendorId === pump.vendorId) || (pLower && dVendor === pLower);
                    });

                    const totalBilled = pumpTxList.reduce((s, tx) => s + Number(tx.amount || tx.totalBill || 0), 0);
                    const totalPaid = pumpPays.reduce((s, d) => s + Number(d.amount || 0), 0);
                    const totalDue = Math.max(0, totalBilled - totalPaid);

                    const thisMonthBilled = pumpTxList
                      .filter((tx) => String(tx.date || '').startsWith(nowMonth))
                      .reduce((s, tx) => s + Number(tx.amount || tx.totalBill || 0), 0);
                    const thisMonthPaid = pumpPays
                      .filter((d) => String(d.date || d.createdAt || '').slice(0, 7) === nowMonth)
                      .reduce((s, d) => s + Number(d.amount || 0), 0);
                    const dueThisMonth = Math.max(0, thisMonthBilled - thisMonthPaid);
                    const dueExceptCurrentMonth = Math.max(0, totalDue - dueThisMonth);

                    // Group daily fuel consumption by date
                    const dailyMap = new Map();
                    pumpTxList.forEach((tx) => {
                      const dt = String(tx.date || '').slice(0, 10) || 'Unknown';
                      const prev = dailyMap.get(dt) || { date: dt, litres: 0, amount: 0, trips: 0, tts: [] };
                      prev.litres += Number(tx.ltr || tx.actualLitres || 0);
                      prev.amount += Number(tx.amount || tx.totalBill || 0);
                      prev.trips += 1;
                      if (tx.ttNo && !prev.tts.includes(tx.ttNo)) prev.tts.push(tx.ttNo);
                      dailyMap.set(dt, prev);
                    });
                    const dailyRows = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

                    return (
                      <div key={pump.id || pName} className={styles.sectionCard} style={{ borderLeft: '4px solid #0284c7' }}>
                        <div className={styles.sectionHeader}>
                          <div>
                            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)' }}>
                              ⛽ {pName} {pump.code ? `(${pump.code})` : ''} — Account &amp; Daily Fuel Ledger
                            </h3>
                            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                              {pump.city || pump.address || 'Partner Pump'} &bull; Diesel: ₹{Number(pump.ppuDiesel || 89.5).toFixed(2)}/L
                            </span>
                          </div>
                          <span className={styles.badgeAlert} style={{ background: '#f0f9ff', color: '#0369a1' }}>
                            {pumpTxList.length} Fuelings &bull; {pumpPays.length} Payments
                          </span>
                        </div>

                        {/* 4 Account Summary Boxes */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#991b1b', textTransform: 'uppercase' }}>Total Due</div>
                            <div style={{ fontSize: '18px', fontWeight: 800, color: '#dc2626' }}>₹ {totalDue.toLocaleString('en-IN')}</div>
                          </div>
                          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>Total Paid</div>
                            <div style={{ fontSize: '18px', fontWeight: 800, color: '#16a34a' }}>₹ {totalPaid.toLocaleString('en-IN')}</div>
                          </div>
                          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#92400e', textTransform: 'uppercase' }}>Due This Month Only</div>
                            <div style={{ fontSize: '18px', fontWeight: 800, color: '#d97706' }}>₹ {dueThisMonth.toLocaleString('en-IN')}</div>
                          </div>
                          <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', textTransform: 'uppercase' }}>Due Except Current Month</div>
                            <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>₹ {dueExceptCurrentMonth.toLocaleString('en-IN')}</div>
                          </div>
                        </div>

                        {/* Two Side-by-Side Tables: Payment Details & Daily Fuel Consumption */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
                          {/* Payment Details */}
                          <div className={styles.tableWrapper}>
                            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                              All Payment Details (Date, Bank/Account &amp; Receipt Status)
                            </div>
                            <table className={styles.table}>
                              <thead>
                                <tr>
                                  <th>Date</th>
                                  <th>Paid From (Bank / Mode)</th>
                                  <th>Amount (₹)</th>
                                  <th>Received?</th>
                                </tr>
                              </thead>
                              <tbody>
                                {pumpPays.length === 0 ? (
                                  <tr>
                                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '12px' }}>
                                      No payments recorded yet.
                                    </td>
                                  </tr>
                                ) : (
                                  pumpPays.map((d, dIdx) => (
                                    <tr key={d.id || dIdx}>
                                      <td style={{ fontSize: '11.5px' }}>{d.date || (d.createdAt || '').slice(0, 10)}</td>
                                      <td style={{ fontSize: '11.5px' }}>{d.bankAccount || d.paymentMode || 'Bank Transfer'}</td>
                                      <td style={{ fontWeight: 700, color: '#16a34a' }}>₹ {Number(d.amount || 0).toLocaleString('en-IN')}</td>
                                      <td>
                                        <span className={`${styles.statusPill} ${d.receivedConfirmed === false ? styles.statusDanger : styles.statusSuccess}`}>
                                          {d.receivedConfirmed === false ? 'Not Received' : 'Received'}
                                        </span>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>

                          {/* Daily Fuel Consumption */}
                          <div className={styles.tableWrapper}>
                            <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                              Each Day Fuel Consumption
                            </div>
                            <table className={styles.table}>
                              <thead>
                                <tr>
                                  <th>Date</th>
                                  <th>TTs</th>
                                  <th>Litres (L)</th>
                                  <th>Amount (₹)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {dailyRows.length === 0 ? (
                                  <tr>
                                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '12px' }}>
                                      No daily fuel consumption yet.
                                    </td>
                                  </tr>
                                ) : (
                                  dailyRows.map((dr) => (
                                    <tr key={dr.date}>
                                      <td style={{ fontSize: '11.5px', fontWeight: 600 }}>{dr.date}</td>
                                      <td style={{ fontSize: '11px' }}>{dr.tts.join(', ') || `${dr.trips} trip(s)`}</td>
                                      <td style={{ fontWeight: 700, color: '#0284c7' }}>{dr.litres.toLocaleString('en-IN')} L</td>
                                      <td style={{ fontWeight: 700 }}>₹ {dr.amount.toLocaleString('en-IN')}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                );
              })()}

              {/* Card 3: Fuel Dispensing History & Admin Passing with Formula Display */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionHeader} style={{ flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      <Fuel size={18} style={{ color: '#0284c7' }} />
                      <span>Fuel & Urea Supply Logs (Formula: HSD Amount = Litres × Price/L, Total = HSD + Urea)</span>
                    </h2>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Page 12 Formula Validation &bull; Admin Passing adds into Vendor Ledger automatically
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <DateRangeFilter
                      fromDate={pumpFromDate}
                      toDate={pumpToDate}
                      onFromChange={setPumpFromDate}
                      onToChange={setPumpToDate}
                      onClear={() => {
                        setPumpFromDate('');
                        setPumpToDate('');
                      }}
                    />
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      onClick={() => setIsPumpModalOpen(true)}
                    >
                      <Plus size={15} />
                      <span>+ Log Fuel Request</span>
                    </button>
                  </div>
                </div>

                {!selectedFuelDateFolder ? (
                  (() => {
                    const byDate = {};
                    filteredPumpTransactions.forEach((tx) => {
                      const dKey = String(tx.date || tx.createdAt || 'Unknown').slice(0, 10);
                      if (!byDate[dKey]) byDate[dKey] = [];
                      byDate[dKey].push(tx);
                    });
                    const dateKeys = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
                    if (dateKeys.length === 0) {
                      return (
                        <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                          No fuel dispensing records found for the selected date range.
                        </div>
                      );
                    }
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '12px' }}>
                        {dateKeys.map((dKey) => {
                          const items = byDate[dKey];
                          const totLtr = items.reduce((s, x) => s + Number(x.ltr || 0), 0);
                          const totAmt = items.reduce((s, x) => s + Number(x.amount || x.hsdAmount || 0), 0);
                          return (
                            <button
                              key={dKey}
                              type="button"
                              onClick={() => setSelectedFuelDateFolder(dKey)}
                              style={{
                                textAlign: 'left',
                                padding: '14px 16px',
                                borderRadius: '10px',
                                border: '1.5px solid var(--border-color)',
                                background: 'var(--bg-app)',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '4px'
                              }}
                            >
                              <div style={{ fontSize: '14px', fontWeight: '800', color: '#0284c7' }}>📁 {dKey}</div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                                {items.length} Entry(s) &bull; {totLtr.toLocaleString('en-IN')} L
                              </div>
                              <div style={{ fontSize: '14px', fontWeight: '900', color: '#059669' }}>
                                ₹ {totAmt.toLocaleString('en-IN')}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()
                ) : (
                  <div>
                    <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setSelectedFuelDateFolder(null)}
                      >
                        ← Back to Date Folders
                      </button>
                      <span style={{ fontWeight: '800', fontSize: '14px', color: 'var(--text-primary)' }}>
                        Date: {selectedFuelDateFolder}
                      </span>
                    </div>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Sr No</th>
                        <th>Date & Time</th>
                        <th>TT No</th>
                        <th>HSD Litres</th>
                        <th>PPU (₹)</th>
                        <th>HSD Cost (₹)</th>
                        <th>Urea Buckets</th>
                        <th>Total Bill (₹)</th>
                        <th>Pump Vendor</th>
                        <th>Supply Status & Admin Passing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPumpTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={10} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                            No fuel dispensing records found for the selected date range.
                          </td>
                        </tr>
                      ) : (
                        filteredPumpTransactions
                          .filter((tx) => String(tx.date || tx.createdAt || 'Unknown').slice(0, 10) === selectedFuelDateFolder)
                          .map((tx) => {
                        const hsdCost = Number(tx.hsdAmount || (Number(tx.ltr || 0) * Number(tx.ppu || 0)));
                        const ureaCost = Number(tx.ureaAmount || (Number(tx.ureaBuckets || 0) * (tx.ureaPrice || 700)));
                        const totalBill = Number(tx.amount || (hsdCost + ureaCost));
                        const isAwaitingPump = tx.status === 'Awaiting confirmation';
                        const isAwaitingAdmin = tx.status === 'Awaiting Admin Approval' || (!tx.adminPassed && tx.vendorConfirmed);
                        const isPassed = tx.adminPassed || tx.status === 'Passed';

                        return (
                          <tr key={tx.id}>
                            <td style={{ fontWeight: '700' }}>{tx.srNo}</td>
                            <td>
                              <div>{tx.date}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tx.time}</div>
                            </td>
                            <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{tx.ttNo}</td>
                            <td><strong>{tx.ltr} L</strong></td>
                            <td>₹ {Number(tx.ppu).toFixed(2)}</td>
                            <td>₹ {Math.round(hsdCost).toLocaleString('en-IN')}</td>
                            <td>{tx.ureaBuckets} Buckets</td>
                            <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                              ₹ {Math.round(totalBill).toLocaleString('en-IN')}
                            </td>
                            <td style={{ fontWeight: '600' }}>
                              <div>{tx.pumpVendor}</div>
                              {tx.confirmedBy && (
                                <div style={{ fontSize: '10.5px', color: '#059669', fontWeight: '600' }}>
                                  ✓ Confirmed by: {tx.confirmedBy}
                                </div>
                              )}
                            </td>
                            <td>
                              {isPassed ? (
                                <span className={`${styles.statusPill} ${styles.statusSuccess}`}>
                                  <Check size={12} />
                                  <span>Passed to Ledger</span>
                                </span>
                              ) : isAwaitingAdmin ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  <span className={`${styles.statusPill} ${styles.statusWarning}`} style={{ background: '#e0f2fe', color: '#0369a1', borderColor: '#7dd3fc' }}>
                                    <Clock size={12} />
                                    <span>Awaiting Admin Approval</span>
                                  </span>
                                  <button
                                    type="button"
                                    className={styles.btnPrimary}
                                    style={{ padding: '4px 10px', fontSize: '11px', background: '#059669' }}
                                    onClick={() => handleAdminPass(tx.fuelRequestId || tx.id)}
                                  >
                                    <Check size={12} />
                                    <span>Pass & Add to Ledger</span>
                                  </button>
                                </div>
                              ) : isAwaitingPump ? (
                                <span className={`${styles.statusPill} ${styles.statusWarning}`}>
                                  <Clock size={12} />
                                  <span>Awaiting Pump Confirm</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className={styles.btnPrimary}
                                  style={{ padding: '4px 10px', fontSize: '11px', background: '#059669' }}
                                  onClick={() => handleAdminPass(tx.id)}
                                >
                                  <Check size={12} />
                                  <span>Pass & Add to Ledger</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      }))}
                    </tbody>
                  </table>
                </div>
                  </div>
                )}
              </div>

              {/* Card 4: Petrol Pump Daily Reports (Image 4 Specification - All 6 Reports) */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionHeader} style={{ flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      <FileSpreadsheet size={18} style={{ color: '#0284c7' }} />
                      <span>Petrol Pump Daily Reports Suite (Image 4 Specification)</span>
                    </h2>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      6 Statutory pump performance & price tracking modules &bull; Verified calculations & vehicle mileage
                    </span>
                  </div>
                </div>

                {/* KPI Overview Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '18px' }}>
                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pump-Wise Total Supply:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#0284c7', margin: '4px 0' }}>
                      {(dailyReportsData?.summary?.totalLitresDispensed || totalHsdLitresSupplied).toLocaleString('en-IN')} Litres
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{totalHsdVehiclesFueled} TT dispatches fueled</span>
                  </div>

                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>TT-Wise HSD Consumption:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#10b981', margin: '4px 0' }}>
                      {avgFleetMileage} KM/L Avg
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Formula verified against RTKM</span>
                  </div>

                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pump-Wise Total Outstanding:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#ef4444', margin: '4px 0' }}>
                      ₹ {totalPumpOutstanding.toLocaleString('en-IN')}
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{pendingPumpOutletsCount} Outlets credit pending</span>
                  </div>

                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Fuel & Urea Purchase:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#f59e0b', margin: '4px 0' }}>
                      ₹ {(dailyReportsData?.summary?.totalFuelExpenditure || totalMonthFuelPurchase).toLocaleString('en-IN')}
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Verified HSD & Urea volume</span>
                  </div>
                </div>

                {/* Sub-Tabs Navigation for 6 Daily Reports (Image 4 bottom) */}
                <div style={{
                  display: 'flex',
                  gap: '8px',
                  borderBottom: '1.5px solid var(--border-color)',
                  paddingBottom: '12px',
                  marginBottom: '16px',
                  overflowX: 'auto'
                }}>
                  {[
                    { id: 'pump-supply', label: '1. Pump-Wise Daily Supply' },
                    { id: 'tt-consumption', label: '2. TT-Wise HSD Consumption' },
                    { id: 'pump-outstanding', label: '3. Pump-Wise Outstanding' },
                    { id: 'month-purchase', label: '4. Month-Wise Diesel Purchase' },
                    { id: 'price-comparison', label: '5. Price Comparison Between Pumps' },
                    { id: 'manager-requests', label: '6. Manager-Wise Fuel Requests' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDailyReportSubTab(tab.id)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '8px',
                        border: '1.5px solid',
                        borderColor: dailyReportSubTab === tab.id ? '#0284c7' : 'transparent',
                        background: dailyReportSubTab === tab.id ? '#e0f2fe' : 'var(--bg-app)',
                        color: dailyReportSubTab === tab.id ? '#0284c7' : 'var(--text-secondary)',
                        fontWeight: '800',
                        fontSize: '12.5px',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* REPORT 1: PUMP-WISE DAILY SUPPLY (3-LEVEL FOLDER SYSTEM: PUMP -> MONTH -> DAILY) */}
                {dailyReportSubTab === 'pump-supply' && (() => {
                  const rows = dailyReportsData?.pumpWiseDailySupply || [];
                  if (rows.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                        No daily fuel supply dispatches logged yet. Clean system state.
                      </div>
                    );
                  }

                  // Level 1: All Pumps
                  if (!selectedPumpFolder) {
                    const byPump = {};
                    rows.forEach((r) => {
                      const pName = r.pumpName || 'Unknown Pump';
                      if (!byPump[pName]) byPump[pName] = [];
                      byPump[pName].push(r);
                    });
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '12px' }}>
                        {Object.keys(byPump).sort().map((pName) => {
                          const pRows = byPump[pName];
                          const totLtr = pRows.reduce((s, x) => s + Number(x.totalLitres || 0), 0);
                          const totAmt = pRows.reduce((s, x) => s + Number(x.totalAmount || 0), 0);
                          return (
                            <button
                              key={pName}
                              type="button"
                              onClick={() => {
                                setSelectedPumpFolder(pName);
                                setSelectedPumpMonthFolder(null);
                              }}
                              style={{
                                textAlign: 'left',
                                padding: '14px 16px',
                                borderRadius: '10px',
                                border: '1.5px solid var(--border-color)',
                                background: 'var(--bg-app)',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '4px'
                              }}
                            >
                              <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--primary)' }}>⛽ {pName}</div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                                {pRows.length} Day(s) &bull; {totLtr.toLocaleString('en-IN')} L
                              </div>
                              <div style={{ fontSize: '14px', fontWeight: '900', color: '#059669' }}>
                                ₹ {totAmt.toLocaleString('en-IN')}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  }

                  const pumpRows = rows.filter((r) => (r.pumpName || 'Unknown Pump') === selectedPumpFolder);

                  // Level 2: Monthly Folders inside selected Pump
                  if (!selectedPumpMonthFolder) {
                    const byMonth = {};
                    pumpRows.forEach((r) => {
                      const mKey = String(r.date || 'Unknown').slice(0, 7);
                      if (!byMonth[mKey]) byMonth[mKey] = [];
                      byMonth[mKey].push(r);
                    });
                    return (
                      <div>
                        <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <button type="button" className={styles.btnSecondary} onClick={() => setSelectedPumpFolder(null)}>
                            ← All Pumps
                          </button>
                          <span style={{ fontWeight: '800', fontSize: '14px', color: 'var(--primary)' }}>
                            ⛽ {selectedPumpFolder} (Monthly Folders)
                          </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                          {Object.keys(byMonth).sort((a, b) => b.localeCompare(a)).map((mKey) => {
                            const mRows = byMonth[mKey];
                            const totLtr = mRows.reduce((s, x) => s + Number(x.totalLitres || 0), 0);
                            const totAmt = mRows.reduce((s, x) => s + Number(x.totalAmount || 0), 0);
                            return (
                              <button
                                key={mKey}
                                type="button"
                                onClick={() => setSelectedPumpMonthFolder(mKey)}
                                style={{
                                  textAlign: 'left',
                                  padding: '14px 16px',
                                  borderRadius: '10px',
                                  border: '1.5px solid var(--border-color)',
                                  background: 'var(--bg-app)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '4px'
                                }}
                              >
                                <div style={{ fontSize: '14px', fontWeight: '800', color: '#0284c7' }}>📁 {mKey}</div>
                                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                                  {mRows.length} Daily File(s) &bull; {totLtr.toLocaleString('en-IN')} L
                                </div>
                                <div style={{ fontSize: '14px', fontWeight: '900', color: '#059669' }}>
                                  ₹ {totAmt.toLocaleString('en-IN')}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  // Level 3: Daily Supply Rows inside selected Pump & Month
                  const dailyRows = pumpRows.filter((r) => String(r.date || 'Unknown').slice(0, 7) === selectedPumpMonthFolder);
                  return (
                    <div>
                      <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button type="button" className={styles.btnSecondary} onClick={() => { setSelectedPumpFolder(null); setSelectedPumpMonthFolder(null); }}>
                          ← All Pumps
                        </button>
                        <button type="button" className={styles.btnSecondary} onClick={() => setSelectedPumpMonthFolder(null)}>
                          ← {selectedPumpFolder} Months
                        </button>
                        <span style={{ fontWeight: '800', fontSize: '14px', color: 'var(--text-primary)' }}>
                          📁 {selectedPumpMonthFolder}
                        </span>
                      </div>
                      <div className={styles.tableWrapper}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Pump Outlet Name</th>
                              <th>Dispatches Fueled</th>
                              <th>Total HSD Litres</th>
                              <th>DEF Urea Buckets</th>
                              <th>Total Supply Bill (₹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dailyRows.map((row, idx) => (
                              <tr key={idx}>
                                <td><strong>{row.date}</strong></td>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.pumpName}</td>
                                <td>{row.dispatchesCount} TTs</td>
                                <td><strong>{row.totalLitres.toLocaleString('en-IN')} L</strong></td>
                                <td>{row.totalUreaBuckets} Buckets</td>
                                <td style={{ fontWeight: '800', color: '#059669' }}>
                                  ₹ {row.totalAmount.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                {/* REPORT 2: TT-WISE HSD CONSUMPTION */}
                {dailyReportSubTab === 'tt-consumption' && (
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Vehicle TT Number</th>
                          <th>Operating Company</th>
                          <th>Dispatches Count</th>
                          <th>Total HSD Consumed</th>
                          <th>RTKM Logged</th>
                          <th>Average Mileage (KM/L)</th>
                          <th>Total Fuel Expenditure (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!dailyReportsData?.ttWiseHsdConsumption || dailyReportsData.ttWiseHsdConsumption.length === 0) ? (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                              No TT consumption records recorded yet. Clean system state.
                            </td>
                          </tr>
                        ) : (
                          dailyReportsData.ttWiseHsdConsumption.map((row, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: '800', color: 'var(--primary)' }}>{row.ttNumber}</td>
                              <td>
                                <span style={{ padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '700', background: '#f1f5f9' }}>
                                  {row.company}
                                </span>
                              </td>
                              <td>{row.dispatchesCount} Trips</td>
                              <td><strong>{row.totalLitres.toLocaleString('en-IN')} L</strong></td>
                              <td>{row.rtkm.toLocaleString('en-IN')} KM</td>
                              <td>
                                <span style={{ fontWeight: '800', color: '#0284c7' }}>
                                  {row.avgMileage} KM/L
                                </span>
                              </td>
                              <td style={{ fontWeight: '800', color: '#dc2626' }}>
                                ₹ {row.totalAmount.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* REPORT 3: PUMP-WISE OUTSTANDING */}
                {dailyReportSubTab === 'pump-outstanding' && (
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Pump Outlet Name</th>
                          <th>Location</th>
                          <th>Credit Terms</th>
                          <th>Total Billed (₹)</th>
                          <th>Total Paid (₹)</th>
                          <th>Outstanding Balance (₹)</th>
                          <th>Payment Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!dailyReportsData?.pumpWiseOutstanding || dailyReportsData.pumpWiseOutstanding.length === 0) ? (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                              No pump outstanding balances recorded yet. Clean system state.
                            </td>
                          </tr>
                        ) : (
                          dailyReportsData.pumpWiseOutstanding.map((row, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.pumpName}</td>
                              <td style={{ fontSize: '12px' }}>{row.location}</td>
                              <td><span style={{ fontSize: '11.5px', fontWeight: '600' }}>{row.creditFacility}</span></td>
                              <td>₹ {row.totalBilled.toLocaleString('en-IN')}</td>
                              <td style={{ color: '#059669', fontWeight: '600' }}>₹ {row.totalPaid.toLocaleString('en-IN')}</td>
                              <td style={{ fontWeight: '800', color: row.balance > 0 ? '#dc2626' : '#059669' }}>
                                ₹ {row.balance.toLocaleString('en-IN')}
                              </td>
                              <td>
                                <span className={`${styles.statusPill} ${row.balance > 0 ? styles.statusDanger : styles.statusSuccess}`}>
                                  {row.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* REPORT 4: MONTH-WISE DIESEL PURCHASE */}
                {dailyReportSubTab === 'month-purchase' && (
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Billing Month</th>
                          <th>Fuel Dispatches</th>
                          <th>Total HSD Volume</th>
                          <th>Average Diesel PPU (₹/L)</th>
                          <th>DEF Urea Buckets</th>
                          <th>Total Purchase Cost (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!dailyReportsData?.monthWiseDieselPurchase || dailyReportsData.monthWiseDieselPurchase.length === 0) ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                              No monthly diesel purchases recorded yet. Clean system state.
                            </td>
                          </tr>
                        ) : (
                          dailyReportsData.monthWiseDieselPurchase.map((row, idx) => (
                            <tr key={idx}>
                              <td><strong>{row.month}</strong></td>
                              <td>{row.transactionCount} Dispatches</td>
                              <td><strong>{row.totalLitres.toLocaleString('en-IN')} L</strong></td>
                              <td>₹ {row.avgPpu} / L</td>
                              <td>{row.totalUreaBuckets} Buckets</td>
                              <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                                ₹ {row.totalAmount.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* REPORT 5: PRICE COMPARISON BETWEEN PUMPS */}
                {dailyReportSubTab === 'price-comparison' && (
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Pump Outlet Name</th>
                          <th>Station Location</th>
                          <th>Contact</th>
                          <th>Diesel PPU (₹/L)</th>
                          <th>DEF Urea Price (₹/Bucket)</th>
                          <th>Urea In Stock</th>
                          <th>Credit Terms</th>
                          <th>Rate Benchmark</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!dailyReportsData?.priceComparison || dailyReportsData.priceComparison.length === 0) ? (
                          <tr>
                            <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                              No registered pumps found. Clean system state.
                            </td>
                          </tr>
                        ) : (
                          dailyReportsData.priceComparison.map((row, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.pumpName}</td>
                              <td style={{ fontSize: '12px' }}>{row.location}</td>
                              <td>{row.contactNumber}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontWeight: '800', color: '#0284c7' }}>
                                    ₹ {row.ppuDiesel.toFixed(2)}
                                  </span>
                                  {row.isLowestDiesel && (
                                    <span style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', fontSize: '10px', fontWeight: '800', padding: '1px 5px', borderRadius: '4px' }}>
                                      LOWEST RATE
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontWeight: '800', color: '#059669' }}>
                                    ₹ {row.ureaPrice}
                                  </span>
                                  {row.isLowestUrea && (
                                    <span style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', fontSize: '10px', fontWeight: '800', padding: '1px 5px', borderRadius: '4px' }}>
                                      BEST UREA
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', background: row.ureaAvailable ? '#ecfdf5' : '#fee2e2', color: row.ureaAvailable ? '#059669' : '#dc2626' }}>
                                  {row.ureaAvailable ? 'Available' : 'Out of Stock'}
                                </span>
                              </td>
                              <td>{row.creditFacility}</td>
                              <td>
                                {row.isLowestDiesel ? (
                                  <span style={{ fontSize: '11px', color: '#059669', fontWeight: '700' }}>
                                    ★ Recommended Outlet
                                  </span>
                                ) : (
                                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                    Standard Fleet Rate
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* REPORT 6: MANAGER-WISE FUEL REQUESTS */}
                {dailyReportSubTab === 'manager-requests' && (
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Manager / Requester Name</th>
                          <th>Total Requests Raised</th>
                          <th>Awaiting Confirmation</th>
                          <th>Awaiting Admin</th>
                          <th>Passed to Ledger</th>
                          <th>Total Volume Authorized</th>
                          <th>Total Value (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!dailyReportsData?.managerWiseRequests || dailyReportsData.managerWiseRequests.length === 0) ? (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                              No manager fuel requests recorded yet. Clean system state.
                            </td>
                          </tr>
                        ) : (
                          dailyReportsData.managerWiseRequests.map((row, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{row.managerName}</td>
                              <td><strong>{row.totalRequests}</strong></td>
                              <td>
                                <span style={{ color: '#ea580c', fontWeight: '700' }}>{row.awaitingConfirmation}</span>
                              </td>
                              <td>
                                <span style={{ color: '#0284c7', fontWeight: '700' }}>{row.awaitingAdmin}</span>
                              </td>
                              <td>
                                <span style={{ color: '#059669', fontWeight: '700' }}>{row.passed}</span>
                              </td>
                              <td>{row.totalLitres.toLocaleString('en-IN')} L</td>
                              <td style={{ fontWeight: '800', color: '#059669' }}>
                                ₹ {row.totalBill.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================
          TAB 5: 5. EMI MANAGEMENT & VEHICLE LOANS (PAGES 13 & 14)
          ======================================================== */}
          {activeTab === 'emi-management' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {/* Card 1: EMI Metrics & Reminder Configuration (Page 14 Image 1) */}
              <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: '20px 24px', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                      EMI Reminder Configuration (Page 14 Specification)
                    </h3>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Choose when Admin should receive automated reminders before EMI due date
                    </span>
                  </div>

                  {/* Reminder Pills Checkbox Configuration */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)' }}>Reminders:</span>
                    {[15, 7, 3, 1].map((days) => (
                      <button
                        key={days}
                        type="button"
                        className={`${styles.reminderPill} ${emiReminderPreferences.includes(days) ? styles.reminderPillActive : ''}`}
                        onClick={() => handleToggleReminder(days)}
                      >
                        <CheckSquare size={13} />
                        <span>{days} days before</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* EMI Overview KPI Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Vehicle Loans:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#0284c7', margin: '4px 0' }}>
                      {emiMetrics?.totalVehiclesOnEmi || emiList.length} Vehicles
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>On commercial finance</span>
                  </div>

                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Monthly Commitment:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#ec4899', margin: '4px 0' }}>
                      ₹ {Number(emiMetrics?.totalMonthlyEmi || 0).toLocaleString('en-IN')}
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Total monthly installment outflow</span>
                  </div>

                  <div style={{ background: 'var(--bg-app)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Loan Outstanding Principal:</span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#f59e0b', margin: '4px 0' }}>
                      ₹ {Number(emiMetrics?.totalLoanOutstanding || 0).toLocaleString('en-IN')}
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Cumulative loan liability</span>
                  </div>

                  <div style={{
                    background: (emiMetrics?.bouncedCount || 0) > 0 ? '#fee2e2' : 'var(--bg-app)',
                    padding: '14px 18px',
                    borderRadius: '10px',
                    border: (emiMetrics?.bouncedCount || 0) > 0 ? '1.5px solid #ef4444' : '1px solid var(--border-color)'
                  }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: (emiMetrics?.bouncedCount || 0) > 0 ? '#ef4444' : 'var(--text-muted)', textTransform: 'uppercase' }}>
                      #FOR EMI BOUNCE Alerts:
                    </span>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: (emiMetrics?.bouncedCount || 0) > 0 ? '#ef4444' : '#10b981', margin: '4px 0' }}>
                      {emiMetrics?.bouncedCount || 0} Bounced / Pending
                    </div>
                    <span style={{ fontSize: '12px', color: (emiMetrics?.bouncedCount || 0) > 0 ? '#b91c1c' : 'var(--text-muted)' }}>
                      {(emiMetrics?.bouncedCount || 0) > 0 ? 'Requires immediate action' : 'All installments cleared'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Vehicle Loan Registry Table */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionHeader} style={{ flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      <CreditCard size={18} style={{ color: '#ec4899' }} />
                      <span>Vehicle Loan Registry & Monthly Approval Desk (Pages 13 & 14)</span>
                    </h2>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Each TT has its own EMI record linked to Financer & Company &bull; Approval popup verifies Debit vs Bounce
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <DateRangeFilter
                      fromDate={emiFromDate}
                      toDate={emiToDate}
                      onFromChange={setEmiFromDate}
                      onToChange={setEmiToDate}
                      onClear={() => {
                        setEmiFromDate('');
                        setEmiToDate('');
                      }}
                    />
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      onClick={handleOpenEmiModal}
                      style={{ background: '#ec4899', borderColor: '#ec4899', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Plus size={15} />
                      <span>+ Add Vehicle Loan / EMI</span>
                    </button>
                  </div>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>EMI ID</th>
                        <th>TT Number</th>
                        <th>Company / Sub-company</th>
                        <th>Financer Name</th>
                        <th>Loan A/C Number</th>
                        <th>Loan Amount (₹)</th>
                        <th>EMIs Paid / Total</th>
                        <th>Monthly EMI (₹)</th>
                        <th>Due Day</th>
                        <th>Bank Account</th>
                        <th>Status</th>
                        <th>#FOR EMI BOUNCE / DEBIT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmiList.length === 0 ? (
                        <tr>
                          <td colSpan={12} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                            No vehicle EMI records found matching the selected date range.
                          </td>
                        </tr>
                      ) : (
                        filteredEmiList.map((emi) => (
                          <tr key={emi.id}>
                            <td><code>{emi.emiId}</code></td>
                            <td style={{ fontWeight: '800', color: 'var(--primary)' }}>{emi.ttNumber}</td>
                            <td>
                              <div style={{ fontWeight: '700', fontSize: '12.5px' }}>{emi.company}</div>
                              {emi.subCompany && (
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{emi.subCompany}</div>
                              )}
                            </td>
                            <td style={{ fontWeight: '700' }}>{emi.financerName}</td>
                            <td><code>{emi.loanAccountNumber}</code></td>
                            <td style={{ fontWeight: '700' }}>₹ {Number(emi.loanAmount || 0).toLocaleString('en-IN')}</td>
                            <td>
                              <div style={{ fontWeight: '700', fontSize: '12px' }}>{emi.emisPaid || 0} / {emi.totalEmi || 48} Paid</div>
                              <div style={{ width: '80px', height: '4px', background: 'var(--border-color)', borderRadius: '2px', overflow: 'hidden', marginTop: '3px' }}>
                                <div style={{ width: `${Math.min(100, Math.round(((emi.emisPaid || 0) / (emi.totalEmi || 48)) * 100))}%`, height: '100%', background: '#10b981' }} />
                              </div>
                              {(emi.loanStartDate || emi.loanEndDate) && (
                                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                  {emi.loanStartDate} &rarr; {emi.loanEndDate}
                                </div>
                              )}
                            </td>
                            <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                              ₹ {Number(emi.emiAmount || 0).toLocaleString('en-IN')}
                            </td>
                            <td style={{ fontWeight: '700', color: '#0284c7' }}>Day {emi.emiDueDay || 10}</td>
                            <td style={{ fontSize: '11.5px' }}>{emi.bankAccount}</td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <span
                                  className={`${styles.statusPill} ${emi.currentMonthStatus === 'Debited'
                                      ? styles.statusSuccess
                                      : emi.currentMonthStatus === 'Bounced'
                                        ? styles.statusDanger
                                        : styles.statusWarning
                                    }`}
                                >
                                  {emi.currentMonthStatus === 'Bounced' ? '⚠️ BOUNCED' : emi.currentMonthStatus || 'Upcoming'}
                                </span>
                                <span style={{ fontSize: '10.5px', color: emi.status === 'Active' ? '#059669' : '#64748b', fontWeight: '600' }}>
                                  ● {emi.status || 'Active'}
                                </span>
                              </div>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={styles.btnPrimary}
                                style={{
                                  padding: '5px 12px',
                                  fontSize: '11.5px',
                                  background: emi.currentMonthStatus === 'Bounced' ? '#ef4444' : '#0284c7'
                                }}
                                onClick={() => {
                                  setSelectedEmiForAction(emi);
                                  setEmiActionType(emi.currentMonthStatus === 'Bounced' ? 'Debit' : 'Debit');
                                  setEmiActionRef(`NEFT-AUTO-${Date.now().toString().slice(-5)}`);
                                  setEmiActionBankAccount(emi.bankAccount || companyAccounts[0]?.accountNumber || '');
                                }}
                              >
                                <span>Debit / Bounce ?</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}


          {/* ========================================================
          TAB 6: 8. LEDGER MASTER (CATEGORIZED INTO VENDORS, TT, CUSTOMER, COMPANY, EMPLOYEE, BANK)
          ======================================================== */}
          {activeTab === 'ledger-master' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* UNIVERSAL LEDGER FILTER BAR (IMAGE 4 SPECIFICATION) */}
              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '16px 20px',
                boxShadow: 'var(--shadow-sm)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Filter size={16} style={{ color: '#0284c7' }} />
                    <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-primary)' }}>
                      Ledger Master Comprehensive Filter Radar (Image 4 Criteria)
                    </span>
                    <span style={{ fontSize: '11px', background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '10px', fontWeight: '700' }}>
                      8 Multi-Axis Filters
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLedgerFilters({
                        fromDate: '',
                        toDate: '',
                        ttNumber: '',
                        company: 'All',
                        subCompany: 'All',
                        vendor: 'All',
                        customer: 'All',
                        transactionCategory: 'All',
                        paymentStatus: 'All'
                      });
                      setVendorCategoryFilter('ALL');
                      setVehicleLedgerCategoryFilter('ALL');
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '5px 12px',
                      fontSize: '11.5px',
                      fontWeight: '700',
                      color: '#dc2626',
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '6px',
                      cursor: 'pointer'
                    }}
                  >
                    <RotateCcw size={12} />
                    <span>Reset All Filters</span>
                  </button>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '10px'
                }}>
                  {/* 1. Date Range From */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      01. From Date
                    </label>
                    <input
                      type="date"
                      value={ledgerFilters.fromDate}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, fromDate: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    />
                  </div>

                  {/* 02. Date Range To */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      02. To Date
                    </label>
                    <input
                      type="date"
                      value={ledgerFilters.toDate}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, toDate: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    />
                  </div>

                  {/* 03. TT Number */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      03. TT Number
                    </label>
                    <select
                      value={ledgerFilters.ttNumber}
                      onChange={(e) => {
                        setLedgerFilters({ ...ledgerFilters, ttNumber: e.target.value });
                        if (e.target.value) setSelectedVehicleLedger(e.target.value);
                      }}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="">All Vehicles</option>
                      {activeTTList.map(t => (
                        <option key={t.id} value={t.ttNumber || t.id}>{t.ttNumber || t.id}</option>
                      ))}
                    </select>
                  </div>

                  {/* 04. Company */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      04. Company
                    </label>
                    <select
                      value={ledgerFilters.company}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, company: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="All">All Companies</option>
                      <option value="BPCL">BPCL Unit</option>
                      <option value="KCCL">KCCL Unit</option>
                      <option value="Reliance">Reliance Petroleum</option>
                      <option value="IOCL">IOCL Terminal</option>
                      <option value="MLV">MLV LOGISTICS</option>
                    </select>
                  </div>

                  {/* 05. Sub-Company */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      05. Sub-Company
                    </label>
                    <select
                      value={ledgerFilters.subCompany}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, subCompany: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="All">All Sub-Companies</option>
                      <option value="BPCL-PARADEEP">BPCL - Paradeep</option>
                      <option value="BPCL-CHANDIKHOLE">BPCL - Chandikhole</option>
                      <option value="KCCL-BALASORE">KCCL - Balasore</option>
                      <option value="RELIANCE-JAMNAGAR">Reliance - Jamnagar</option>
                      <option value="IOCL-PARADIP">IOCL - Paradip Terminal</option>
                    </select>
                  </div>

                  {/* 06. Vendor */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      06. Vendor
                    </label>
                    <select
                      value={ledgerFilters.vendor}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, vendor: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="All">All Vendors</option>
                      {vendorLedgers.map((v, i) => (
                        <option key={i} value={v.name}>{v.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* 07. Customer */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      07. Customer
                    </label>
                    <select
                      value={ledgerFilters.customer}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, customer: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="All">All Customers</option>
                      {customerOptions.map((c, i) => (
                        <option key={i} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* 08. Transaction Category */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      08. Category / Head
                    </label>
                    <select
                      value={ledgerFilters.transactionCategory}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, transactionCategory: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="All">All Categories</option>
                      <option value="Freight income">Freight income</option>
                      <option value="HSD expenses">HSD expenses</option>
                      <option value="Toll expenses">Toll expenses</option>
                      <option value="Driver expenses">Driver expenses</option>
                      <option value="Maintenance expenses">Maintenance expenses</option>
                      <option value="Tyre expenses">Tyre expenses</option>
                      <option value="Battery expenses">Battery expenses</option>
                      <option value="Other expenses">Other expenses</option>
                      <option value="Advance payments">Advance payments</option>
                      <option value="Vendor payments">Vendor payments</option>
                    </select>
                  </div>

                  {/* 09. Payment Status */}
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      09. Payment Status
                    </label>
                    <select
                      value={ledgerFilters.paymentStatus}
                      onChange={(e) => setLedgerFilters({ ...ledgerFilters, paymentStatus: e.target.value })}
                      style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)' }}
                    >
                      <option value="All">All Status</option>
                      <option value="Paid">Paid (Fully Settled)</option>
                      <option value="Pending">Pending / Outstanding Due</option>
                      <option value="Overdue">Overdue (&gt; 30 Days)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Sub Navigation between 8.1 through 8.6 */}
              <div className={styles.subTabsContainer} style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`${styles.subTabBtn} ${ledgerSubTab === 'vendor-ledgers' ? styles.subTabBtnActive : ''}`}
                  onClick={() => setLedgerSubTab('vendor-ledgers')}
                >
                  <Building size={15} />
                  <span>8.1 Vendor Ledgers ({vendorLedgers.length})</span>
                </button>
                <button
                  type="button"
                  className={`${styles.subTabBtn} ${ledgerSubTab === 'vehicle-ledger' ? styles.subTabBtnActive : ''}`}
                  onClick={() => setLedgerSubTab('vehicle-ledger')}
                >
                  <Truck size={15} />
                  <span>8.2 Individual TT Ledger (Image 3)</span>
                </button>
                <button
                  type="button"
                  className={`${styles.subTabBtn} ${ledgerSubTab === 'customer-ledger' ? styles.subTabBtnActive : ''}`}
                  onClick={() => setLedgerSubTab('customer-ledger')}
                >
                  <Users size={15} />
                  <span>8.3 Customer Ledger ({customerOptions.length})</span>
                </button>
                <button
                  type="button"
                  className={`${styles.subTabBtn} ${ledgerSubTab === 'company-ledger' ? styles.subTabBtnActive : ''}`}
                  onClick={() => setLedgerSubTab('company-ledger')}
                >
                  <Building size={15} />
                  <span>8.4 Company Ledger ({companiesList.length})</span>
                </button>
                <button
                  type="button"
                  className={`${styles.subTabBtn} ${ledgerSubTab === 'employee-ledger' ? styles.subTabBtnActive : ''}`}
                  onClick={() => setLedgerSubTab('employee-ledger')}
                >
                  <Briefcase size={15} />
                  <span>8.5 Employee & Driver Ledger</span>
                </button>
                <button
                  type="button"
                  className={`${styles.subTabBtn} ${ledgerSubTab === 'bank-ledger' ? styles.subTabBtnActive : ''}`}
                  onClick={() => setLedgerSubTab('bank-ledger')}
                >
                  <Wallet size={15} />
                  <span>8.6 Bank & Cash Ledger ({companyAccounts.length})</span>
                </button>
              </div>

              {/* SUB-VIEW 8.1: SHOW EXISTING VENDOR DETAILS (IMAGE 2 SPECIFICATION) */}
              {ledgerSubTab === 'vendor-ledgers' && activeLedgerFolder ? (
                (() => {
                  const v = activeLedgerFolder.vendor || {};
                  const stmt = activeLedgerFolder.statement || {};
                  const txList = Array.isArray(stmt) ? stmt : (stmt.statement || stmt.transactions || stmt.entries || []);
                  const openBal = Number(v.openingBalance || stmt.openingBalance || 0);
                  const totalDeb = Number(stmt.totalDebit !== undefined ? stmt.totalDebit : (v.debit || v.purchase || 0));
                  const totalCred = Number(stmt.totalCredit !== undefined ? stmt.totalCredit : (v.credit || v.payment || 0));
                  const closeBal = Number(stmt.closingBalance !== undefined ? stmt.closingBalance : (openBal + totalDeb - totalCred));

                  const filteredTx = txList.filter(t => {
                    if (ledgerFolderTxFilter === 'ALL') return true;
                    const cat = `${t.category || ''} ${t.type || ''} ${t.description || ''}`.toUpperCase();
                    if (ledgerFolderTxFilter === 'FUEL') return cat.includes('HSD') || cat.includes('FUEL') || cat.includes('UREA') || cat.includes('DIESEL');
                    if (ledgerFolderTxFilter === 'MAINT') return cat.includes('GARAGE') || cat.includes('SPARE') || cat.includes('TYRE') || cat.includes('BATTERY') || cat.includes('BILL');
                    if (ledgerFolderTxFilter === 'PAYMENT') return cat.includes('PAY') || cat.includes('NEFT') || cat.includes('RTGS') || cat.includes('DISBURSE') || Number(t.credit || 0) > 0;
                    return true;
                  });

                  let runningBal = openBal;
                  const rowsWithBal = filteredTx.map(t => {
                    const dr = Number(t.debit || t.amountDebit || 0);
                    const cr = Number(t.credit || t.amountCredit || 0);
                    runningBal = runningBal + dr - cr;
                    return { ...t, dr, cr, runningBal };
                  });

                  return (
                    <div id="ledgerFolderPrintArea" className={styles.sectionCard}>
                      {/* Dedicated Separate Page Header */}
                      <div className={styles.sectionHeader} style={{ borderBottom: '2px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            data-no-print="true"
                            className={styles.btnSecondary}
                            onClick={() => setActiveLedgerFolder(null)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: '700' }}
                          >
                            <ArrowLeft size={14} />
                            <span>Back to Ledger Folders</span>
                          </button>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(37,99,235,0.12)', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <FolderOpen size={20} />
                            </div>
                            <div>
                              <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
                                {v.name}
                              </h2>
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                {v.category || 'Vendor Ledger'} &bull; Code: {v.code || 'N/A'} {v.openingBalanceDate ? `• Opening Date: ${v.openingBalanceDate}` : ''}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div data-no-print="true" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            onClick={() => printElement('ledgerFolderPrintArea', `Ledger_${v.name}`)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Printer size={14} />
                            <span>Print Ledger</span>
                          </button>
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            onClick={() => {
                              const exp = rowsWithBal.map((r, i) => ({
                                'SL': i + 1,
                                'Date': r.date || r.createdAt || '',
                                'Category / Method': r.category || r.paymentMode || 'Entry',
                                'Description & Reference': r.description || r.remarks || '',
                                'Debit (₹)': r.dr,
                                'Credit (₹)': r.cr,
                                'Running Balance (₹)': r.runningBal
                              }));
                              excelHelper.exportToExcel(exp, `Ledger_${(v.name || 'Vendor').replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`, 'Ledger_Statement');
                            }}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Download size={14} />
                            <span>Export Excel</span>
                          </button>
                          <button
                            type="button"
                            className={styles.btnPrimary}
                            style={{ background: '#059669', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => {
                              setDisburseForm({
                                ...disburseForm,
                                vendorName: v.name,
                                vendorCategory: v.category,
                                amount: closeBal > 0 ? closeBal : 0
                              });
                              setIsDisburseModalOpen(true);
                            }}
                          >
                            <Send size={14} />
                            <span>Pay Vendor</span>
                          </button>
                        </div>
                      </div>

                      {/* Entity Profile & Bank Details Strip */}
                      <div style={{ padding: '10px 20px', background: '#f8fafc', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        <span><strong>Contact:</strong> {v.mobile || 'N/A'}</span>
                        <span><strong>Beneficiary:</strong> {v.beneficiaryName || v.name}</span>
                        <span><strong>Bank A/C:</strong> {v.bankName || v.bank || 'N/A'} ({v.accountNumber || '—'})</span>
                        <span><strong>IFSC:</strong> {v.ifscCode || '—'}</span>
                        <span><strong>GSTN:</strong> {v.gstn || 'N/A'}</span>
                      </div>

                      {/* 4 KPI Summary Cards (Image 3 Style) */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', padding: '16px 20px' }}>
                        <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '12px 16px' }}>
                          <div style={{ fontSize: '11px', fontWeight: '800', color: '#0369a1', textTransform: 'uppercase' }}>Opening Balance</div>
                          <div style={{ fontSize: '20px', fontWeight: '900', color: '#0c4a6e', marginTop: '4px' }}>₹ {openBal.toLocaleString('en-IN')}</div>
                          <div style={{ fontSize: '11px', color: '#0369a1', marginTop: '2px' }}>
                            {v.openingBalanceDate ? `Opening Date: ${v.openingBalanceDate}` : (v.createdAt ? `Opening Date: ${String(v.createdAt).slice(0, 10)}` : 'Opening Date')}
                          </div>
                        </div>

                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '12px 16px' }}>
                          <div style={{ fontSize: '11px', fontWeight: '800', color: '#dc2626', textTransform: 'uppercase' }}>Total Debits / Purchases</div>
                          <div style={{ fontSize: '20px', fontWeight: '900', color: '#991b1b', marginTop: '4px' }}>₹ {totalDeb.toLocaleString('en-IN')}</div>
                          <div style={{ fontSize: '11px', color: '#dc2626', marginTop: '2px' }}>HSD, Garage, Spare &amp; Bills</div>
                        </div>

                        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '12px 16px' }}>
                          <div style={{ fontSize: '11px', fontWeight: '800', color: '#16a34a', textTransform: 'uppercase' }}>Total Credits / Paid</div>
                          <div style={{ fontSize: '20px', fontWeight: '900', color: '#14532d', marginTop: '4px' }}>₹ {totalCred.toLocaleString('en-IN')}</div>
                          <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '2px' }}>Bank NEFT/RTGS &amp; Cash Paid</div>
                        </div>

                        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '12px 16px' }}>
                          <div style={{ fontSize: '11px', fontWeight: '800', color: '#d97706', textTransform: 'uppercase' }}>Net Closing Balance</div>
                          <div style={{ fontSize: '20px', fontWeight: '900', color: closeBal > 0 ? '#b45309' : '#059669', marginTop: '4px' }}>₹ {closeBal.toLocaleString('en-IN')}</div>
                          <div style={{ fontSize: '11px', color: '#d97706', marginTop: '2px' }}>{closeBal > 0 ? 'Payable Outstanding' : 'All Settled'}</div>
                        </div>
                      </div>

                      {/* Transaction Category Filter Pills */}
                      <div data-no-print="true" style={{ display: 'flex', gap: '8px', padding: '0 20px 14px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)' }}>Transaction Category:</span>
                        {[
                          { id: 'ALL', label: 'All Transactions' },
                          { id: 'FUEL', label: 'HSD / Fuel & Urea' },
                          { id: 'MAINT', label: 'Garage / Spare / Bills' },
                          { id: 'PAYMENT', label: 'Payments Paid (NEFT/RTGS)' }
                        ].map(pill => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => setLedgerFolderTxFilter(pill.id)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '20px',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              border: ledgerFolderTxFilter === pill.id ? '1.5px solid #2563eb' : '1px solid var(--border-color)',
                              background: ledgerFolderTxFilter === pill.id ? '#2563eb' : 'var(--bg-app)',
                              color: ledgerFolderTxFilter === pill.id ? '#ffffff' : 'var(--text-primary)'
                            }}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      {/* Chronological Ledger Statement Table */}
                      <div className={styles.tableWrapper}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Category / Method</th>
                              <th>Description &amp; Reference</th>
                              <th style={{ textAlign: 'right' }}>Debit (₹)</th>
                              <th style={{ textAlign: 'right' }}>Credit (₹)</th>
                              <th style={{ textAlign: 'right' }}>Running Balance (₹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {openBal !== 0 && (
                              <tr style={{ background: '#f8fafc' }}>
                                <td>{v.openingBalanceDate || 'Opening'}</td>
                                <td><span style={{ padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', background: '#e0f2fe', color: '#0369a1' }}>Opening Balance</span></td>
                                <td>Brought forward opening balance</td>
                                <td style={{ textAlign: 'right', fontWeight: '700' }}>₹ {openBal.toLocaleString('en-IN')}</td>
                                <td style={{ textAlign: 'right' }}>—</td>
                                <td style={{ textAlign: 'right', fontWeight: '800' }}>₹ {openBal.toLocaleString('en-IN')}</td>
                              </tr>
                            )}
                            {rowsWithBal.length === 0 ? (
                              <tr>
                                <td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                                  No transactions recorded yet in this ledger folder. Fuel dispatches, garage/spare bills, and vendor payments will appear here automatically.
                                </td>
                              </tr>
                            ) : (
                              rowsWithBal.map((r, i) => (
                                <tr key={i}>
                                  <td style={{ whiteSpace: 'nowrap', fontWeight: '600' }}>{r.date || (r.createdAt ? String(r.createdAt).slice(0, 10) : '—')}</td>
                                  <td>
                                    <span style={{ padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', background: r.cr > 0 ? '#dcfce7' : '#fee2e2', color: r.cr > 0 ? '#166534' : '#991b1b' }}>
                                      {r.category || r.paymentMode || (r.cr > 0 ? 'Payment Paid' : 'Bill / Supply')}
                                    </span>
                                  </td>
                                  <td>
                                    <div style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{r.description || r.remarks || 'Ledger Entry'}</div>
                                    {(r.reference || r.utr || r.ttNo || r.billNo) && (
                                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                        Ref: {r.reference || r.utr || r.billNo || r.ttNo}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ textAlign: 'right', fontWeight: '700', color: '#dc2626' }}>
                                    {r.dr > 0 ? `₹ ${r.dr.toLocaleString('en-IN')}` : '—'}
                                  </td>
                                  <td style={{ textAlign: 'right', fontWeight: '700', color: '#16a34a' }}>
                                    {r.cr > 0 ? `₹ ${r.cr.toLocaleString('en-IN')}` : '—'}
                                  </td>
                                  <td style={{ textAlign: 'right', fontWeight: '800', color: r.runningBal > 0 ? '#d97706' : '#059669' }}>
                                    ₹ {r.runningBal.toLocaleString('en-IN')}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()
              ) : ledgerSubTab === 'vendor-ledgers' && (
                <div className={styles.sectionCard}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        <Building size={18} style={{ color: '#0284c7' }} />
                        <span>8.1 Show Existing Vendor Details (Linked from Vendor Master)</span>
                      </h2>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Each vendor automatically has an individual ledger &bull; Formula: <code>Closing Balance = Opening Balance + Debit - Credit</code>
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={handleExportVendorLedgersExcel}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        title="Export all vendor ledger accounts to Excel"
                      >
                        <Download size={14} />
                        <span>Export Excel</span>
                      </button>
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        style={{ background: '#059669', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={() => setIsDisburseModalOpen(true)}
                      >
                        <Send size={14} />
                        <span>Pay Vendor</span>
                      </button>
                    </div>
                  </div>

                  {/* Formula Banner matching Image 2 */}
                  <div style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '8px 16px',
                    margin: '12px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '12px',
                    color: '#475569',
                    flexWrap: 'wrap',
                    gap: '8px'
                  }}>
                    <span><strong>Note 8.1 Formula:</strong> <code style={{ fontWeight: '800', color: '#0f172a' }}>Closing Balance = Opening Balance + Debit − Credit</code></span>
                    <span style={{ color: '#059669', fontWeight: '700' }}>✓ Auto-calculated per vendor</span>
                  </div>

                  {/* Vendor Category Filter Pills Bar matching Categorization rule */}
                  <div style={{
                    display: 'flex',
                    gap: '8px',
                    padding: '12px 20px',
                    background: 'var(--bg-app)',
                    borderBottom: '1px solid var(--border-color)',
                    flexWrap: 'wrap',
                    alignItems: 'center'
                  }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', marginRight: '6px' }}>
                      Category:
                    </span>
                    {[
                      { id: 'ALL', label: 'All Vendors', count: vendorLedgers.length, color: '#0284c7' },
                      { id: 'GARAGE', label: 'Garage', count: garageVendorsCount, color: '#f59e0b' },
                      { id: 'SPARE', label: 'Spare Parts', count: spareVendorsCount, color: '#8b5cf6' },
                      { id: 'BATTERY', label: 'Battery', count: batteryVendorsCount, color: '#06b6d4' },
                      { id: 'TYRE', label: 'Tyre', count: tyreVendorsCount, color: '#ec4899' },
                      { id: 'PUMP', label: 'Petrol Pump', count: pumpVendorsCount, color: '#10b981' },
                      { id: 'DRIVER', label: 'Driver', count: driverVendorsCount, color: '#6366f1' },
                      { id: 'SALARY', label: 'Salary', count: salaryVendorsCount, color: '#14b8a6' },
                      { id: 'OTHER', label: 'Other', count: otherVendorsCount, color: '#64748b' }
                    ].map(f => {
                      const isActive = vendorCategoryFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setVendorCategoryFilter(f.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '5px 12px',
                            borderRadius: '20px',
                            fontSize: '11.5px',
                            fontWeight: isActive ? '700' : '600',
                            border: isActive ? `1.5px solid ${f.color}` : '1px solid var(--border-color)',
                            background: isActive ? f.color : 'var(--bg-surface)',
                            color: isActive ? '#ffffff' : 'var(--text-primary)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <span>{f.label}</span>
                          <span style={{
                            fontSize: '10.5px',
                            fontWeight: '800',
                            padding: '1px 6px',
                            borderRadius: '10px',
                            background: isActive ? 'rgba(255,255,255,0.25)' : 'var(--bg-app)',
                            color: isActive ? '#ffffff' : 'var(--text-muted)'
                          }}>
                            {f.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Vendor Name (From Master)</th>
                          <th>Category</th>
                          <th>Opening Balance (₹)</th>
                          <th>Purchase (₹)</th>
                          <th>Payment (₹)</th>
                          <th>Debit (₹)</th>
                          <th>Credit (₹)</th>
                          <th>Closing Balance (₹)</th>
                          <th style={{ textAlign: 'center' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredVendorLedgers.length === 0 ? (
                          <tr>
                            <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                              No vendors found for selected filter: <strong>{vendorCategoryFilter}</strong>.
                            </td>
                          </tr>
                        ) : (
                          filteredVendorLedgers.map((v, i) => {
                            const openB = Number(v.openingBalance || 0);
                            const debB = Number(v.debit !== undefined ? v.debit : (v.purchase || v.totalBillsPassed || 0));
                            const credB = Number(v.credit !== undefined ? v.credit : (v.payment || v.totalPaid || 0));
                            const closeB = v.closingBalance !== undefined ? v.closingBalance : (openB + debB - credB);
                            return (
                              <tr
                                key={i}
                                onClick={() => handleOpenVendorStatement(v)}
                                style={{ cursor: 'pointer' }}
                                title="Click to open this Ledger Folder"
                              >
                                <td>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Folder size={16} style={{ color: '#2563eb', flexShrink: 0 }} />
                                    <div>
                                      <div style={{ fontWeight: '700', color: 'var(--primary)' }}>{v.name}</div>
                                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                        {v.code} • {v.bank || 'SBI'} • GST: {v.gstn || 'N/A'}
                                      </div>
                                    </div>
                                  </div>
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
                                    {v.category}
                                  </span>
                                </td>
                                <td style={{ fontWeight: '600' }}>
                                  ₹ {openB.toLocaleString('en-IN')}
                                </td>
                                <td style={{ fontWeight: '600', color: '#64748b' }}>
                                  ₹ {Number(v.purchase !== undefined ? v.purchase : (v.totalBillsPassed || 0)).toLocaleString('en-IN')}
                                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{v.billsCount || 0} Bills</div>
                                </td>
                                <td style={{ fontWeight: '600', color: '#059669' }}>
                                  ₹ {Number(v.payment !== undefined ? v.payment : (v.totalPaid || 0)).toLocaleString('en-IN')}
                                </td>
                                <td style={{ fontWeight: '700', color: '#dc2626' }}>
                                  ₹ {debB.toLocaleString('en-IN')}
                                </td>
                                <td style={{ fontWeight: '700', color: '#16a34a' }}>
                                  ₹ {credB.toLocaleString('en-IN')}
                                </td>
                                <td style={{ fontWeight: '900', color: closeB > 0 ? '#d97706' : '#059669', fontSize: '14px' }}>
                                  ₹ {closeB.toLocaleString('en-IN')}
                                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '600' }}>Op + Dr − Cr</div>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <div style={{ display: 'inline-flex', gap: '6px' }}>
                                    <button
                                      type="button"
                                      className={styles.btnSecondary}
                                      style={{ padding: '4px 10px', fontSize: '11.5px' }}
                                      onClick={() => handleOpenVendorStatement(v)}
                                      title="Open Full Ledger Statement"
                                    >
                                      <FileText size={12} />
                                      <span>Statement</span>
                                    </button>
                                    {v.balance > 0 && (
                                      <button
                                        type="button"
                                        className={styles.btnPrimary}
                                        style={{ padding: '4px 8px', fontSize: '11px', background: '#059669' }}
                                        onClick={() => {
                                          setDisburseForm({
                                            ...disburseForm,
                                            vendorName: v.name,
                                            vendorCategory: v.category,
                                            amount: v.balance
                                          });
                                          setIsDisburseModalOpen(true);
                                        }}
                                      >
                                        Pay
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
              )}

              {/* SUB-VIEW 8.2: INDIVIDUAL TT LEDGER (IMAGE 3 SPECIFICATION) */}
              {ledgerSubTab === 'vehicle-ledger' && (
                <div className={styles.sectionCard}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        <Truck size={18} style={{ color: '#10b981' }} />
                        <span>8.2 Individual TT Ledger: {selectedVehicleLedger || 'All Fleet'}</span>
                      </h2>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Live Vehicle Ledger (Connected with TT Master) &bull; Freight income, HSD, Toll, Driver, Maintenance, Tyre, Advance, Vendor payments
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>Select TT:</span>
                      <select
                        value={selectedVehicleLedger}
                        onChange={(e) => setSelectedVehicleLedger(e.target.value)}
                        style={{ padding: '8px 14px', borderRadius: '8px', border: '1.5px solid #0284c7', fontWeight: '800', color: 'var(--primary)', background: '#fff' }}
                      >
                        {activeTTList.length > 0 ? (
                          activeTTList.map(t => (
                            <option key={t.id} value={t.ttNumber || t.id}>
                              {t.ttNumber || t.id} ({t.companyName || 'BPCL'} &bull; {t.capacityKL || 20} KL)
                            </option>
                          ))
                        ) : (
                          <option value="">-- No Vehicles in TT Master --</option>
                        )}
                      </select>

                      <DateRangeFilter
                        fromDate={vehicleLedgerFromDate}
                        toDate={vehicleLedgerToDate}
                        onFromChange={setVehicleLedgerFromDate}
                        onToChange={setVehicleLedgerToDate}
                        onClear={() => {
                          setVehicleLedgerFromDate('');
                          setVehicleLedgerToDate('');
                        }}
                      />

                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={handleExportVehicleLedgerExcel}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        title="Export vehicle financial transactions to Excel"
                      >
                        <Download size={14} />
                        <span>Export Excel</span>
                      </button>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setViewingVehiclePrintDossier(vehicleLedgerReport)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        title="Print Official Vehicle Ledger Dossier"
                      >
                        <Printer size={14} />
                        <span>Print Ledger</span>
                      </button>
                    </div>
                  </div>

                  {/* TT Master Auto-Fetched Vehicle Details Strip */}
                  {(() => {
                    const selectedTTMeta = activeTTList.find(t => (t.ttNumber || t.id) === selectedVehicleLedger);
                    if (!selectedTTMeta) return null;
                    return (
                      <div style={{ margin: '12px 20px 0', padding: '10px 14px', background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '8px', display: 'flex', gap: '18px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        <span><strong>TT No:</strong> <code style={{ fontWeight: '800', color: 'var(--primary)' }}>{selectedTTMeta.ttNumber || selectedTTMeta.id}</code></span>
                        <span><strong>Company:</strong> {selectedTTMeta.companyName || '—'}{selectedTTMeta.companyCode ? ` (${selectedTTMeta.companyCode})` : ''}</span>
                        <span><strong>Sub-Company:</strong> {selectedTTMeta.subCompanyName || '—'}</span>
                        <span><strong>Driver:</strong> {selectedTTMeta.driverName || 'Unassigned'}</span>
                        <span><strong>Manager:</strong> {selectedTTMeta.managerName || '—'}</span>
                        <span><strong>Capacity:</strong> {selectedTTMeta.capacityKL || 20} KL</span>
                        {selectedTTMeta.wheels && <span><strong>Wheels:</strong> {selectedTTMeta.wheels}</span>}
                        {selectedTTMeta.mileage && <span><strong>Mileage:</strong> {selectedTTMeta.mileage} km/l</span>}
                        {selectedTTMeta.engineNo && <span><strong>Engine:</strong> {selectedTTMeta.engineNo}</span>}
                        {selectedTTMeta.chassisNo && <span><strong>Chassis:</strong> {selectedTTMeta.chassisNo}</span>}
                        <span><strong>Status:</strong> {selectedTTMeta.status || 'Active'}</span>
                      </div>
                    );
                  })()}

                  {/* 4 KPI Summary Cards matching Image 3 strictly */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', margin: '16px 20px' }}>
                    {/* Card 1: Total Revenue */}
                    <div style={{ background: '#ecfdf5', border: '1.5px solid #a7f3d0', borderRadius: '10px', padding: '14px 18px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Total Revenue
                      </span>
                      <div style={{ fontSize: '22px', fontWeight: '900', color: '#059669', marginTop: '4px' }}>
                        ₹ {Number(vehicleLedgerRevenue).toLocaleString('en-IN')}
                      </div>
                      <span style={{ fontSize: '11px', color: '#14532d' }}>Freight income & delivery receivables</span>
                    </div>

                    {/* Card 2: Total Expenses */}
                    <div style={{ background: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '10px', padding: '14px 18px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Total Expenses
                      </span>
                      <div style={{ fontSize: '22px', fontWeight: '900', color: '#dc2626', marginTop: '4px' }}>
                        ₹ {Number(vehicleLedgerExpenses).toLocaleString('en-IN')}
                      </div>
                      <span style={{ fontSize: '11px', color: '#7f1d1d' }}>HSD + Toll + Driver + Maint + Tyre</span>
                    </div>

                    {/* Card 3: Net Contribution */}
                    <div style={{ background: vehicleLedgerNetProfit >= 0 ? '#f0fdf4' : '#fff7ed', border: vehicleLedgerNetProfit >= 0 ? '1.5px solid #bbf7d0' : '1.5px solid #fed7aa', borderRadius: '10px', padding: '14px 18px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '800', color: vehicleLedgerNetProfit >= 0 ? '#15803d' : '#c2410c', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Net Contribution
                      </span>
                      <div style={{ fontSize: '22px', fontWeight: '900', color: vehicleLedgerNetProfit >= 0 ? '#15803d' : '#ea580c', marginTop: '4px' }}>
                        {vehicleLedgerNetProfit >= 0 ? '+' : ''} ₹ {Number(vehicleLedgerNetProfit).toLocaleString('en-IN')}
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        Revenue − Expenses contribution
                      </span>
                    </div>

                    {/* Card 4: Pending Amount */}
                    <div style={{ background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '10px', padding: '14px 18px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Pending Amount
                      </span>
                      <div style={{ fontSize: '22px', fontWeight: '900', color: '#d97706', marginTop: '4px' }}>
                        ₹ {Number(vehicleLedgerReport?.pendingAmount || Math.max(0, vehicleLedgerNetProfit)).toLocaleString('en-IN')}
                      </div>
                      <span style={{ fontSize: '11px', color: '#78350f' }}>Pending freight realization / dues</span>
                    </div>
                  </div>

                  {/* Individual Transaction Categories Filter Bar (Image 3) */}
                  <div style={{
                    display: 'flex',
                    gap: '6px',
                    padding: '10px 20px',
                    background: 'var(--bg-app)',
                    borderBottom: '1px solid var(--border-color)',
                    flexWrap: 'wrap',
                    alignItems: 'center'
                  }}>
                    <span style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)', marginRight: '4px' }}>
                      Transaction Category:
                    </span>
                    {[
                      { id: 'ALL', label: 'All Transactions' },
                      { id: 'Freight income', label: 'Freight income' },
                      { id: 'HSD expenses', label: 'HSD expenses' },
                      { id: 'Toll expenses', label: 'Toll expenses' },
                      { id: 'Driver expenses', label: 'Driver expenses' },
                      { id: 'Maintenance expenses', label: 'Maintenance expenses' },
                      { id: 'Tyre expenses', label: 'Tyre expenses' },
                      { id: 'Other expenses', label: 'Other expenses' },
                      { id: 'Advance payments', label: 'Advance payments' },
                      { id: 'Vendor payments', label: 'Vendor payments' }
                    ].map(c => {
                      const isActive = vehicleLedgerCategoryFilter === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setVehicleLedgerCategoryFilter(c.id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '16px',
                            fontSize: '11px',
                            fontWeight: isActive ? '700' : '500',
                            border: isActive ? '1.5px solid #0284c7' : '1px solid var(--border-color)',
                            background: isActive ? '#0284c7' : 'var(--bg-surface)',
                            color: isActive ? '#ffffff' : 'var(--text-primary)',
                            cursor: 'pointer'
                          }}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Category / TO Method</th>
                          <th>Description & Reference</th>
                          <th>Debit (Expenses ₹)</th>
                          <th>Credit (Revenue ₹)</th>
                          <th>Running Balance (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredVehicleLedgerEntries.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                              No transactions found for this vehicle matching the selected filter criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredVehicleLedgerEntries.map((row, i) => (
                            <tr key={i}>
                              <td>{row.date}</td>
                              <td>
                                <span style={{
                                  fontWeight: '800',
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11.5px',
                                  background: row.method.startsWith('FROM') ? '#ecfdf5' : row.method.includes('Fuel') ? '#fef3c7' : row.method.includes('Garage') ? '#fef2f2' : '#e0e7ff',
                                  color: row.method.startsWith('FROM') ? '#059669' : row.method.includes('Fuel') ? '#b45309' : row.method.includes('Garage') ? '#b91c1c' : '#4338ca'
                                }}>
                                  {row.method}
                                </span>
                              </td>
                              <td>
                                <div style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{row.desc}</div>
                                {row.refNo && <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Ref: {row.refNo}</span>}
                              </td>
                              <td style={{ fontWeight: '700', color: row.debit > 0 ? '#dc2626' : '#94a3b8' }}>
                                {row.debit > 0 ? `₹ ${Number(row.debit).toLocaleString('en-IN')}` : '—'}
                              </td>
                              <td style={{ fontWeight: '700', color: row.credit > 0 ? '#059669' : '#94a3b8' }}>
                                {row.credit > 0 ? `₹ ${Number(row.credit).toLocaleString('en-IN')}` : '—'}
                              </td>
                              <td style={{ fontWeight: '800' }}>
                                {row.balance >= 0 ? (
                                  <span style={{ color: '#059669' }}>+ ₹ {Number(row.balance).toLocaleString('en-IN')} (Surplus)</span>
                                ) : (
                                  <span style={{ color: '#d97706' }}>- ₹ {Number(Math.abs(row.balance)).toLocaleString('en-IN')} (Deficit)</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-VIEW 8.3: CUSTOMER LEDGER (INCOMING FREIGHT/REVENUE) */}
              {ledgerSubTab === 'customer-ledger' && (
                <div className={styles.sectionCard}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        <Users size={18} style={{ color: '#0284c7' }} />
                        <span>8.3 Customer Ledger (Incoming Freight / Client Revenue)</span>
                      </h2>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Client account tracking: Invoiced freight receivables, realized bank collections, and credit outstandings
                      </span>
                    </div>
                  </div>
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Customer / Client Name</th>
                          <th>GSTN</th>
                          <th>Invoiced Freight Revenue (₹)</th>
                          <th>Bank Realized Receipts (₹)</th>
                          <th>Outstanding Receivable (₹)</th>
                          <th style={{ textAlign: 'center' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customerOptions.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                              No customer profiles found in Customer Master.
                            </td>
                          </tr>
                        ) : (
                          customerOptions.map((c, i) => {
                            const realized = receivedPayments.filter(p => (p.customer || '').toLowerCase().includes((c.name || '').toLowerCase())).reduce((sum, p) => sum + Number(p.amount || 0), 0);
                            return (
                              <tr key={i}>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{c.name}</td>
                                <td><code>{c.gstn || 'N/A'}</code></td>
                                <td style={{ fontWeight: '700' }}>₹ {Number(c.invoiced || 0).toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '700', color: '#059669' }}>₹ {realized.toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '800', color: '#d97706' }}>₹ {Number(Math.max(0, (c.invoiced || 0) - realized)).toLocaleString('en-IN')}</td>
                                <td style={{ textAlign: 'center' }}>
                                  <span className={`${styles.statusBadge} ${styles.badgeActive}`}>Active Account</span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-VIEW 8.4: COMPANY LEDGER (INTER-COMPANY TRANSACTIONS) */}
              {ledgerSubTab === 'company-ledger' && (
                <div className={styles.sectionCard}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        <Building size={18} style={{ color: '#8b5cf6' }} />
                        <span>8.4 Company Ledger (Inter-Company Transactions & Allocations)</span>
                      </h2>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Parent entity OMLV vs operating division ledgers (BPCL, KCCL, Reliance, IOCL)
                      </span>
                    </div>
                  </div>
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Operating Entity / Division</th>
                          <th>Entity Code</th>
                          <th>Allocated Fleet TTs</th>
                          <th>Inter-Company Inflows (₹)</th>
                          <th>Inter-Company Outflows (₹)</th>
                          <th>Net Position (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {companiesList.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                              No companies registered in Company Master yet.
                            </td>
                          </tr>
                        ) : (
                          companiesList.map((comp, i) => {
                            const compTTs = activeTTList.filter(t =>
                              t.companyId === comp.id ||
                              (t.companyName && comp.name && t.companyName.toLowerCase() === comp.name.toLowerCase()) ||
                              (t.companyCode && comp.code && t.companyCode.toLowerCase() === comp.code.toLowerCase())
                            );
                            const compInflows = receivedPayments
                              .filter(p => (p.companyReceived || '').toLowerCase() === (comp.name || '').toLowerCase())
                              .reduce((sum, p) => sum + Number(p.amount || 0), 0);
                            const compOutflows = vendorDisbursements
                              .filter(d => (d.company || '').toLowerCase() === (comp.name || '').toLowerCase())
                              .reduce((sum, d) => sum + Number(d.amount || 0), 0);
                            return (
                              <tr key={comp.id || i}>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{comp.name}</td>
                                <td><code>{comp.code || '-'}</code></td>
                                <td style={{ fontWeight: '700' }}>{compTTs.length} Vehicles</td>
                                <td style={{ fontWeight: '700', color: '#059669' }}>₹ {compInflows.toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '700', color: '#dc2626' }}>₹ {compOutflows.toLocaleString('en-IN')}</td>
                                <td style={{ fontWeight: '900', color: compInflows - compOutflows >= 0 ? '#15803d' : '#ea580c' }}>
                                  ₹ {(compInflows - compOutflows).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-VIEW 8.5: EMPLOYEE & DRIVER LEDGER */}
              {ledgerSubTab === 'employee-ledger' && (
                <div className={styles.sectionCard}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        <Briefcase size={18} style={{ color: '#f59e0b' }} />
                        <span>8.5 Employee & Driver Ledger (Salary, Advances and Settlements)</span>
                      </h2>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Driver trip advances, fooding debits, monthly driver settlements, and supervisor salary payments
                      </span>
                    </div>
                  </div>
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Staff / Driver Name</th>
                          <th>Role</th>
                          <th>Trip Advance Paid (₹)</th>
                          <th>Voucher Expenses Submitted (₹)</th>
                          <th>Salary Disbursed (₹)</th>
                          <th>Pending Settlement (₹)</th>
                          <th style={{ textAlign: 'center' }}>Settlement Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {employeesList.length === 0 ? (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                              No employee ledger entries yet. Add drivers and staff in Employee Master to track advances, expenses, and salary settlements.
                            </td>
                          </tr>
                        ) : (
                          employeesList.map((emp, idx) => {
                            const outstanding = Number(emp.outstanding || 0);
                            return (
                              <tr key={emp.id || idx}>
                                <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{emp.name}</td>
                                <td>{emp.designation || 'Staff'}</td>
                                <td>₹ 0</td>
                                <td>₹ 0</td>
                                <td>₹ 0</td>
                                <td style={{ fontWeight: '800', color: outstanding > 0 ? '#d97706' : '#059669' }}>
                                  ₹ {outstanding.toLocaleString('en-IN')}
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <span className={`${styles.statusBadge} ${outstanding > 0 ? styles.badgeWarning : styles.badgeActive}`}>
                                    {outstanding > 0 ? 'Pending' : 'Settled'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-VIEW 8.6: BANK & CASH LEDGER */}
              {ledgerSubTab === 'bank-ledger' && (
                <div className={styles.sectionCard}>
                  <div className={styles.sectionHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        <Wallet size={18} style={{ color: '#10b981' }} />
                        <span>8.6 Bank/Cash Ledger (Actual Money Movement)</span>
                      </h2>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Real liquidity movements: Customer inward RTGS, vendor payments NEFT, Fastag top-ups, cash advances
                      </span>
                    </div>
                  </div>
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Account Name</th>
                          <th>Account Number</th>
                          <th>Account Type</th>
                          <th>Total Inward Credits (₹)</th>
                          <th>Total Outward Debits (₹)</th>
                          <th>Available Book Balance (₹)</th>
                          <th style={{ textAlign: 'center' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {companyAccounts.length === 0 ? (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                              No bank accounts recorded.
                            </td>
                          </tr>
                        ) : (
                          companyAccounts.map((b, i) => (
                            <tr key={i}>
                              <td style={{ fontWeight: '700', color: 'var(--primary)' }}>{b.bankName || b.name}</td>
                              <td><code>{b.accountNumber || b.accountNo || '—'}</code></td>
                              <td>{b.accountType || 'Current Account'}</td>
                              <td style={{ fontWeight: '700', color: '#059669' }}>
                                ₹ {Number(b.totalCredits || metrics.totalReceived).toLocaleString('en-IN')}
                              </td>
                              <td style={{ fontWeight: '700', color: '#dc2626' }}>
                                ₹ {Number(b.totalDebits || metrics.totalDisbursed).toLocaleString('en-IN')}
                              </td>
                              <td style={{ fontWeight: '900', color: '#059669', fontSize: '15px' }}>
                                ₹ {Number(b.balance || (metrics.totalReceived - metrics.totalDisbursed)).toLocaleString('en-IN')}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button type="button" className={styles.btnSecondary} style={{ padding: '4px 10px', fontSize: '11.5px' }}>
                                  Passbook
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ========================================================
          MODAL 1: RECORD PAYMENT RECEIVED (SECTION 4.1)
          ======================================================== */}
      {isPaymentModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox}>
            <div className={styles.modalHeader}>
              <h2>Record Payment Received</h2>
              <button type="button" onClick={() => setIsPaymentModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRecordPayment}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Customer Name (Linked with Customer Master) *</label>
                  <select
                    value={paymentForm.customer}
                    onChange={(e) => setPaymentForm({ ...paymentForm, customer: e.target.value })}
                    required
                  >
                    <option value="">-- Select Customer --</option>
                    {customerOptions.length > 0 ? (
                      customerOptions.map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))
                    ) : (
                      <option value="" disabled>No customers found in Customer Master</option>
                    )}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Receiving Company / Sub Company *</label>
                  <select
                    value={paymentForm.companyReceived}
                    onChange={(e) => setPaymentForm({ ...paymentForm, companyReceived: e.target.value })}
                  >
                    <option value="">Select Receiving Company...</option>
                    {companiesList.map(c => (
                      <option key={c.id || c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Receiving Bank Account *</label>
                  <select
                    value={paymentForm.bankAccount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, bankAccount: e.target.value })}
                  >
                    <option value="">
                      {companyAccounts.length > 0 ? 'Select Bank Account...' : 'No banks in Bank Master — add in Masters → Bank Master'}
                    </option>
                    {companyAccounts.map((b, idx) => {
                      const label = `${b.bankName || b.name || 'Bank'} (A/C: ${b.accountNumber || b.accountNo || 'N/A'})`;
                      return <option key={b.id || idx} value={label}>{label}</option>;
                    })}
                  </select>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>Payment Amount Received (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      placeholder="e.g. 485000"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm({ ...paymentForm, amount: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Payment Date *</label>
                    <input
                      type="date"
                      required
                      value={paymentForm.date}
                      onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
                    />
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>UTR No / Cheque Reference *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SBIN2610249910"
                      value={paymentForm.utr}
                      onChange={(e) => setPaymentForm({ ...paymentForm, utr: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Associated Invoice / Trip Ref</label>
                    <input
                      type="text"
                      placeholder="e.g. INV-BPCL-OCT-01"
                      value={paymentForm.invoiceNo}
                      onChange={(e) => setPaymentForm({ ...paymentForm, invoiceNo: e.target.value })}
                    />
                  </div>
                </div>

                <div className={styles.formGroupFull}>
                  <label>Remarks / Notes</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Freight settlement for October Week 3 Paradip dispatches"
                    value={paymentForm.remarks}
                    onChange={(e) => setPaymentForm({ ...paymentForm, remarks: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsPaymentModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  Save & Sync with Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: ADD CREDIT BILL WITH PHOTO PROOF (SECTION 4.2)
          ======================================================== */}
      {isCreditBillModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox}>
            <div className={styles.modalHeader}>
              <h2>Add Credit Bill with Photo Proof (Section 4.2)</h2>
              <button type="button" onClick={() => setIsCreditBillModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddCreditBill}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>07. Mandatory Bill No *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. KASP/26/1089"
                      value={creditBillForm.billNo}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, billNo: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Bill Date *</label>
                    <input
                      type="date"
                      required
                      value={creditBillForm.date}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, date: e.target.value })}
                    />
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>03. TT No (Vehicle Plate) *</label>
                    <select
                      value={creditBillForm.ttNo}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, ttNo: e.target.value })}
                    >
                      {activeTTList.length > 0 ? (
                        activeTTList.map(t => (
                          <option key={t.id} value={t.ttNumber || t.id}>{t.ttNumber || t.id}</option>
                        ))
                      ) : (
                        <option value="">-- No Vehicles in TT Master --</option>
                      )}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>04. Manager (User ID Dropdown) *</label>
                    <select
                      value={creditBillForm.manager}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, manager: e.target.value })}
                    >
                      <option value="">-- Select Manager / Staff --</option>
                      {employeesList.length > 0 ? (
                        employeesList.map(emp => {
                          const label = `${emp.name || emp.fullName || 'Staff'}${emp.designation ? ` (${emp.designation})` : ''}`;
                          return <option key={emp.id} value={label}>{label}</option>;
                        })
                      ) : (
                        <option value="" disabled>No staff found in Employee Master</option>
                      )}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>Vendor Category *</label>
                    <select
                      value={creditBillForm.category}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, category: e.target.value })}
                    >
                      <option value="Spare">Spare Parts Depot</option>
                      <option value="Garage">Garage Workshop</option>
                      <option value="Pump">Petrol Pump (Fuel/Urea)</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Vendor Master Link *</label>
                    <select
                      value={creditBillForm.vendor}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, vendor: e.target.value })}
                    >
                      <option value="">Select Vendor...</option>
                      {vendorLedgers.map((v, idx) => (
                        <option key={v.id || idx} value={v.name}>{v.name} ({v.category || 'Vendor'})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>05. Bill Amount (₹) *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder="e.g. 14500"
                      value={creditBillForm.amount}
                      onChange={(e) => setCreditBillForm({ ...creditBillForm, amount: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>06. Photo Upload (BILL) *</label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                    />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Mandatory voucher photo capture</span>
                  </div>
                </div>

                <div className={styles.formGroupFull}>
                  <label>02. Description *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Provide detailed breakdown of parts replaced, service work, or fuel dispensed"
                    value={creditBillForm.description}
                    onChange={(e) => setCreditBillForm({ ...creditBillForm, description: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsCreditBillModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  Save Credit Bill & Link to Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 3: LOG PETROL PUMP DISPENSING (SECTION 4.3)
          ======================================================== */}
      {isPumpModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox}>
            <div className={styles.modalHeader}>
              <h2>Log Petrol Pump Dispensing (Section 4.3)</h2>
              <button type="button" onClick={() => setIsPumpModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddPumpEntry}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>01. TT No (Vehicle Plate) *</label>
                    <select
                      value={pumpForm.ttNo}
                      onChange={(e) => setPumpForm({ ...pumpForm, ttNo: e.target.value })}
                    >
                      {activeTTList.length > 0 ? (
                        activeTTList.map(t => (
                          <option key={t.id} value={t.ttNumber || t.id}>{t.ttNumber || t.id}</option>
                        ))
                      ) : (
                        <option value="">-- No Vehicles in TT Master --</option>
                      )}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Select Pump ID (Vendor Master Pump) *</label>
                    <select
                      value={pumpForm.pumpVendor}
                      onChange={(e) => {
                        const selectedVal = e.target.value;
                        const matched = allPumps.find(p => p.name === selectedVal || p.id === selectedVal);
                        const autoPpu = matched?.ppuDiesel !== undefined && matched?.ppuDiesel !== null ? matched.ppuDiesel : (matched?.rateDiesel || 89.50);
                        setPumpForm({
                          ...pumpForm,
                          pumpVendor: selectedVal,
                          pumpId: matched?.id || '',
                          ppu: autoPpu
                        });
                      }}
                    >
                      {allPumps.length > 0 ? (
                        allPumps.map(p => (
                          <option key={p.id} value={p.name}>
                            {p.name} {p.code ? `(${p.code})` : ''} — Diesel ₹{p.ppuDiesel || p.rateDiesel || 89.50}/L
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="IOCL Paradip Terminal Pump">IOCL Paradip Terminal Pump (₹89.50/L)</option>
                          <option value="BPCL Highway Oasis - Chandikhole">BPCL Highway Oasis - Chandikhole (₹89.20/L)</option>
                          <option value="Reliance Fleet Petroleum Outlet">Reliance Fleet Petroleum Outlet (₹91.10/L)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>Litre Dropdown (by ltr / tank full) *</label>
                    <select
                      value={pumpForm.ltrType}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPumpForm({
                          ...pumpForm,
                          ltrType: val,
                          ltr: val === 'tank_full' ? '-' : (pumpForm.ltr === '-' ? '' : pumpForm.ltr)
                        });
                      }}
                    >
                      <option value="by_ltr">By Liter (Specific Quantity)</option>
                      <option value="tank_full">Tank Full</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>02. HSD Liters {pumpForm.ltrType === 'tank_full' ? '(Tank Full: -)' : '*'}</label>
                    <input
                      type={pumpForm.ltrType === 'tank_full' ? 'text' : 'number'}
                      placeholder={pumpForm.ltrType === 'tank_full' ? '-' : 'e.g. 350'}
                      value={pumpForm.ltrType === 'tank_full' ? '-' : pumpForm.ltr}
                      disabled={pumpForm.ltrType === 'tank_full'}
                      onChange={(e) => {
                        if (pumpForm.ltrType !== 'tank_full') {
                          setPumpForm({ ...pumpForm, ltr: sanitizeNumericInput(e.target.value) });
                        }
                      }}
                      required={pumpForm.ltrType !== 'tank_full'}
                      style={pumpForm.ltrType === 'tank_full' ? { background: '#f1f5f9', cursor: 'not-allowed', color: '#475569', fontWeight: '800', textAlign: 'center', fontSize: '16px' } : {}}
                    />
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>PPU (Price Per Unit via Petrol Vendor) *</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 89.50"
                      value={pumpForm.ppu || (allPumps[0]?.ppuDiesel || 89.50)}
                      disabled={true}
                      readOnly={true}
                      style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#0f172a', fontWeight: '800' }}
                    />
                    <span style={{ fontSize: '11px', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontWeight: '600' }}>
                      🔒 Auto-fetched from Petrol Pump Profile (Non-editable)
                    </span>
                  </div>

                  <div className={styles.formGroup}>
                    <label>03. Urea by Bucket</label>
                    <input
                      type="number"
                      placeholder="e.g. 2"
                      value={pumpForm.ureaBuckets}
                      onChange={(e) => setPumpForm({ ...pumpForm, ureaBuckets: sanitizeNumericInput(e.target.value) })}
                    />
                    <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={pumpForm.ureaDriverPass}
                        onChange={(e) => setPumpForm({ ...pumpForm, ureaDriverPass: e.target.checked })}
                      />
                      <span>If urea present with vendor, it can pass by driver</span>
                    </label>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>04. By Manager (User ID Dropdown) *</label>
                  <select
                    value={pumpForm.manager}
                    onChange={(e) => setPumpForm({ ...pumpForm, manager: e.target.value })}
                  >
                    <option value="">-- Select Manager / Staff --</option>
                    {employeesList.length > 0 ? (
                      employeesList.map(emp => {
                        const label = `${emp.name || emp.fullName || 'Staff'}${emp.designation ? ` (${emp.designation})` : ''}`;
                        return <option key={emp.id} value={label}>{label}</option>;
                      })
                    ) : (
                      <option value="" disabled>No staff found in Employee Master</option>
                    )}
                  </select>
                </div>

                <div className={styles.formGroupFull} style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '700' }}>
                    <input
                      type="checkbox"
                      checked={pumpForm.forwardToAdmin}
                      onChange={(e) => setPumpForm({ ...pumpForm, forwardToAdmin: e.target.checked })}
                    />
                    <span>Pump vendor has checkbox which forward to admin with date & time</span>
                  </label>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '24px' }}>
                    Pass by admin will automatically add this amount into pump vendor ledger.
                  </span>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsPumpModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  Forward to Admin & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 4: MULTI-VENDOR BATCH DISBURSEMENT - 4-SCREEN 2X2 QUAD CONSOLE (SECTION 4.3 PAGE 10)
          ======================================================== */}
      {isDisburseModalOpen && (
        <div className={styles.modalOverlay} style={{ zIndex: 1200 }}>
          <div
            className={styles.modalBox}
            style={{
              width: '98vw',
              maxWidth: '1750px',
              height: '95vh',
              maxHeight: '95vh',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              background: 'var(--bg-app)',
              borderRadius: '12px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
              border: '1px solid var(--border-color)'
            }}
          >
            {/* Modal Top Header */}
            <div
              style={{
                padding: '12px 18px',
                borderBottom: '1px solid var(--border-color)',
                background: 'var(--bg-surface)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    Multi-Vendor Batch Disbursement Console (Section 4.3 Page 10)
                  </h2>
                  <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '800', background: '#dbeafe', color: '#1e40af' }}>
                    4-Screen Multi-Company Quad View
                  </span>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  "AT A TIME WE CAN CONSIDER MANY VENDOR FOR PAYMENT" &bull; Choose independent company in each screen &bull; Click Export to download all 4 individual company vouchers
                </span>
              </div>

              {/* Console Toolbar & Master Actions */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* View Switcher: Quad Grid vs Individual Screen */}
                <div style={{ display: 'flex', background: 'var(--bg-app)', padding: '3px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                  <button
                    type="button"
                    onClick={() => setDisburseConsoleMode('quad')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '4px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '11.5px',
                      fontWeight: '700',
                      background: disburseConsoleMode === 'quad' ? 'var(--primary)' : 'transparent',
                      color: disburseConsoleMode === 'quad' ? '#fff' : 'var(--text-secondary)'
                    }}
                  >
                    ⊞ 2x2 Quad Grid (4 Screens)
                  </button>
                  {quadPanes.map((p, idx) => {
                    const isPaneClosed = closedQuadPaneIds.includes(p.id);
                    return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        if (isPaneClosed) {
                          setClosedQuadPaneIds(prev => prev.filter(id => id !== p.id));
                        }
                        setDisburseConsoleMode(p.id);
                      }}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        background: disburseConsoleMode === p.id ? p.badgeColor : 'transparent',
                        color: disburseConsoleMode === p.id ? '#fff' : (isPaneClosed ? 'var(--text-muted)' : 'var(--text-secondary)'),
                        opacity: isPaneClosed ? 0.7 : 1
                      }}
                    >
                      {isPaneClosed ? `+ Screen ${idx + 1}` : `Screen ${idx + 1}`}
                    </button>
                    );
                  })}
                </div>

                {/* Master Action: Export all 4 individual files */}
                <button
                  type="button"
                  onClick={handleExportAll4Panes}
                  style={{
                    background: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    padding: '7px 14px',
                    borderRadius: '6px',
                    fontWeight: '800',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 4px rgba(37,99,235,0.2)'
                  }}
                  title="Downloads all 4 individual company Excel/CSV files simultaneously"
                >
                  <FileSpreadsheet size={15} />
                  <span>Export All 4 Vouchers (Individual Files)</span>
                </button>

                {/* Master Action: Execute All 4 Company Batches */}
                <button
                  type="button"
                  onClick={handleExecuteAll4Panes}
                  style={{
                    background: '#059669',
                    color: '#ffffff',
                    border: 'none',
                    padding: '7px 14px',
                    borderRadius: '6px',
                    fontWeight: '800',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 4px rgba(5,150,105,0.2)'
                  }}
                >
                  <Send size={15} />
                  <span>Execute All 4 Batches</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDisburseModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body: 4 Screens in 2x2 Grid Layout */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '12px',
                display: 'grid',
                gridTemplateColumns: disburseConsoleMode === 'quad' ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                gridTemplateRows: disburseConsoleMode === 'quad' ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                gap: '12px',
                minHeight: 0
              }}
            >
              {quadPanes.map((pane, paneIdx) => {
                if (disburseConsoleMode !== 'quad' && disburseConsoleMode !== pane.id) return null;

                if (closedQuadPaneIds.includes(pane.id)) {
                  return (
                    <div
                      key={pane.id}
                      onClick={() => setClosedQuadPaneIds(prev => prev.filter(id => id !== pane.id))}
                      style={{
                        background: 'var(--bg-app)',
                        border: `2px dashed ${pane.badgeColor}66`,
                        borderRadius: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px',
                        padding: '24px',
                        cursor: 'pointer',
                        minHeight: '180px',
                        transition: 'background 0.15s ease'
                      }}
                      title={`Click to re-open Screen ${paneIdx + 1}`}
                    >
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        background: `${pane.badgeColor}18`,
                        color: pane.badgeColor,
                        border: `1.5px solid ${pane.badgeColor}55`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <Plus size={22} />
                      </div>
                      <div style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--text-primary)' }}>
                        Add Screen {paneIdx + 1}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        Click + to re-open this disbursement screen
                      </div>
                    </div>
                  );
                }

                const paneTotal = pane.vendorRows.reduce((sum, r) => sum + Number(r.amount || 0), 0);

                return (
                  <div
                    key={pane.id}
                    style={{
                      background: 'var(--bg-surface)',
                      border: `1.5px solid ${pane.badgeColor}40`,
                      borderRadius: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '10px 12px',
                      minHeight: 0,
                      overflow: 'hidden',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
                    }}
                  >
                    {/* Screen Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', paddingBottom: '6px', borderBottom: '1px solid var(--border-color)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{
                          background: pane.badgeColor,
                          color: '#fff',
                          fontWeight: '800',
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          textTransform: 'uppercase'
                        }}>
                          Screen {paneIdx + 1}
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--text-primary)' }}>
                          {pane.subCompany || pane.company}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleAddQuadVendorRow(paneIdx)}
                          style={{
                            background: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Plus size={12} />
                          <span>+ Add Vendor</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportIndividualPane(paneIdx)}
                          style={{
                            background: '#f0fdf4',
                            border: '1px solid #86efac',
                            color: '#16a34a',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title={`Export Screen ${paneIdx + 1} Individual Voucher`}
                        >
                          <FileSpreadsheet size={12} />
                          <span>Export Voucher</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setClosedQuadPaneIds(prev => prev.includes(pane.id) ? prev : [...prev, pane.id]);
                            if (disburseConsoleMode === pane.id) setDisburseConsoleMode('quad');
                          }}
                          style={{
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#dc2626',
                            padding: '3px 6px',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          title={`Close Screen ${paneIdx + 1}`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Screen Config (Company Select, Sub-Company, Bank, Payment ID) */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr 1.4fr', gap: '8px', marginBottom: '8px', fontSize: '11px' }}>
                      <div>
                        <label style={{ display: 'block', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '2px' }}>Company</label>
                        <select
                          style={{ width: '100%', padding: '4px 6px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '11px' }}
                          value={pane.company}
                          onChange={(e) => {
                            const compVal = e.target.value;
                            const compObj = companiesList.find(c => c.name === compVal || c.id === compVal);
                            const matchingSubs = allSubCompaniesList.filter(s =>
                              (compObj && s.companyId === compObj.id) ||
                              (s.companyName && compVal && s.companyName.toLowerCase() === compVal.toLowerCase())
                            );
                            const strSubs = compObj?.subCompanies
                              ? String(compObj.subCompanies).split(',').map(s => s.trim()).filter(Boolean)
                              : [];
                            const firstSub = matchingSubs[0]?.name || strSubs[0] || '';
                            setQuadPanes(prev => prev.map((p, i) => i === paneIdx ? { ...p, company: compVal, subCompany: firstSub } : p));
                          }}
                        >
                          <option value="">{companiesList.length > 0 ? 'Select Company...' : 'No companies in Company Master'}</option>
                          {companiesList.map(c => (
                            <option key={c.id || c.name} value={c.name}>
                              {c.code ? `${c.code} - ${c.name}` : c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '2px' }}>Sub-Company</label>
                        {(() => {
                          const compObj = companiesList.find(c => c.name === pane.company || c.id === pane.company);
                          const subDocs = allSubCompaniesList.filter(s =>
                            !pane.company ||
                            (compObj && s.companyId === compObj.id) ||
                            (s.companyName && pane.company && s.companyName.toLowerCase() === pane.company.toLowerCase())
                          ).map(s => s.name).filter(Boolean);
                          const strSubs = compObj?.subCompanies
                            ? String(compObj.subCompanies).split(',').map(s => s.trim()).filter(Boolean)
                            : [];
                          const subOpts = Array.from(new Set([...subDocs, ...strSubs]));
                          return (
                            <select
                              style={{ width: '100%', padding: '4px 6px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '11px' }}
                              value={pane.subCompany}
                              onChange={(e) => handleQuadPaneHeaderChange(paneIdx, 'subCompany', e.target.value)}
                            >
                              <option value="">{subOpts.length > 0 ? 'Select Sub-Company...' : 'No sub-companies'}</option>
                              {subOpts.map((sName, idx) => (
                                <option key={idx} value={sName}>{sName}</option>
                              ))}
                            </select>
                          );
                        })()}
                      </div>
                      <div>
                        <label style={{ display: 'block', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '2px' }}>Payment ID</label>
                        <input
                          type="text"
                          style={{ width: '100%', padding: '4px 6px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '11px' }}
                          value={pane.paymentId}
                          onChange={(e) => handleQuadPaneHeaderChange(paneIdx, 'paymentId', e.target.value)}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '2px' }}>Paying Bank</label>
                        <select
                          style={{ width: '100%', padding: '4px 6px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '11px' }}
                          value={pane.paidFromAccount}
                          onChange={(e) => handleQuadPaneHeaderChange(paneIdx, 'paidFromAccount', e.target.value)}
                        >
                          <option value="">
                            {companyAccounts.length > 0 ? 'Select Paying Bank...' : 'Add bank in Bank Master'}
                          </option>
                          {companyAccounts.map((b, bIdx) => {
                            const label = `${b.bankName || b.name || 'Bank'} (A/C: ${b.accountNumber || b.accountNo || 'N/A'})`;
                            return (
                              <option key={b.id || bIdx} value={label}>{label}</option>
                            );
                          })}
                        </select>
                      </div>
                    </div>

                    {/* Vendor Rows Table in Screen */}
                    <div style={{ flex: 1, overflowY: 'auto', minHeight: '120px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'var(--bg-app)', marginBottom: '8px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                        <thead>
                          <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)', textAlign: 'left', position: 'sticky', top: 0 }}>
                            <th style={{ padding: '5px 6px', width: '25px' }}>#</th>
                            <th style={{ padding: '5px 6px', width: '110px' }}>Category</th>
                            <th style={{ padding: '5px 6px', width: '160px' }}>Vendor Name</th>
                            <th style={{ padding: '5px 6px', width: '85px' }}>Ledger Bal</th>
                            <th style={{ padding: '5px 6px', width: '85px' }}>Amount (₹)*</th>
                            <th style={{ padding: '5px 6px', width: '65px' }}>Mode</th>
                            <th style={{ padding: '5px 6px', width: '90px' }}>UTR / Ref</th>
                            <th style={{ padding: '5px 4px', width: '25px' }}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {pane.vendorRows.map((row, rIdx) => (
                            <tr key={row.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                              <td style={{ padding: '4px 6px', fontWeight: '700' }}>{rIdx + 1}</td>
                              <td style={{ padding: '4px 6px' }}>
                                <select
                                  style={{ width: '100%', padding: '2px 4px', fontSize: '10.5px', borderRadius: '3px', border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                                  value={row.category}
                                  onChange={(e) => handleQuadRowChange(paneIdx, row.id, 'category', e.target.value)}
                                >
                                  <option value="HSD/Pump Vendor">HSD/Pump</option>
                                  <option value="Maintenance Vendor">Maintenance</option>
                                  <option value="Tyre Vendor">Tyre</option>
                                  <option value="BATTERY Vendor">Battery</option>
                                  <option value="Toll/Other Vendor">Toll/Other</option>
                                  <option value="General Vendor">General</option>
                                </select>
                              </td>
                              <td style={{ padding: '4px 6px' }}>
                                <select
                                  style={{ width: '100%', padding: '2px 4px', fontSize: '10.5px', borderRadius: '3px', border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                                  value={row.vendorName}
                                  onChange={(e) => handleQuadRowChange(paneIdx, row.id, 'vendorName', e.target.value)}
                                >
                                  {vendorLedgers.map((v, i) => (
                                    <option key={i} value={v.name}>{v.name}</option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: '4px 6px', fontWeight: '700', color: '#ef4444' }}>
                                ₹{Number(row.outstandingBalance || 0).toLocaleString('en-IN')}
                              </td>
                              <td style={{ padding: '4px 6px' }}>
                                <input
                                  type="number"
                                  required
                                  min="1"
                                  style={{ width: '100%', padding: '2px 4px', fontSize: '11px', fontWeight: '800', color: '#059669', borderRadius: '3px', border: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}
                                  value={row.amount}
                                  onChange={(e) => handleQuadRowChange(paneIdx, row.id, 'amount', e.target.value)}
                                />
                              </td>
                              <td style={{ padding: '4px 6px' }}>
                                <select
                                  style={{ width: '100%', padding: '2px 4px', fontSize: '10.5px', borderRadius: '3px', border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                                  value={row.paymentMode}
                                  onChange={(e) => handleQuadRowChange(paneIdx, row.id, 'paymentMode', e.target.value)}
                                >
                                  <option value="NEFT">NEFT</option>
                                  <option value="RTGS">RTGS</option>
                                  <option value="IMPS">IMPS</option>
                                  <option value="UPI">UPI</option>
                                  <option value="Cheque">Cheque</option>
                                </select>
                              </td>
                              <td style={{ padding: '4px 6px' }}>
                                <input
                                  type="text"
                                  style={{ width: '100%', padding: '2px 4px', fontSize: '10.5px', borderRadius: '3px', border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                                  value={row.utr}
                                  onChange={(e) => handleQuadRowChange(paneIdx, row.id, 'utr', e.target.value)}
                                  placeholder="UTR"
                                />
                              </td>
                              <td style={{ padding: '4px 2px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveQuadVendorRow(paneIdx, row.id)}
                                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }}
                                  title="Delete row"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Screen Subtotal and Action Footer */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px', borderTop: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        Screen Total: <strong style={{ color: '#059669', fontSize: '13px' }}>₹ {paneTotal.toLocaleString('en-IN')}</strong> ({pane.vendorRows.length} vendors)
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleExecuteSinglePaneBatch(paneIdx)}
                          style={{
                            background: '#059669',
                            color: '#fff',
                            border: 'none',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Send size={11} />
                          <span>Settle Screen {paneIdx + 1}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Bottom Status Bar */}
            <div
              style={{
                padding: '10px 18px',
                borderTop: '1px solid var(--border-color)',
                background: 'var(--bg-surface)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px'
              }}
            >
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Consolidated 4-Screen Outflow:{' '}
                <strong style={{ fontSize: '15px', color: '#059669' }}>
                  ₹ {quadPanes.reduce((tot, p) => tot + p.vendorRows.reduce((sum, r) => sum + Number(r.amount || 0), 0), 0).toLocaleString('en-IN')}
                </strong>{' '}
                across {quadPanes.reduce((tot, p) => tot + p.vendorRows.length, 0)} total vendor line items.
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setIsDisburseModalOpen(false)}
                >
                  Close Console
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={handleExportAll4Panes}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <FileSpreadsheet size={14} />
                  <span>Export All 4 Vouchers</span>
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  style={{ background: '#059669' }}
                  onClick={handleExecuteAll4Panes}
                >
                  <Send size={14} />
                  <span>Execute All 4 Company Batches</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 4.5: #FOR EMI BOUNCE / DEBIT APPROVAL POPUP (PAGE 14)
          ======================================================== */}
      {selectedEmiForAction && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox} style={{ maxWidth: '520px' }}>
            <div className={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                  #FOR EMI BOUNCE / DEBIT (Page 14 Specification)
                </h2>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {selectedEmiForAction.ttNumber} &bull; {selectedEmiForAction.financerName}
                </span>
              </div>
              <button type="button" onClick={() => setSelectedEmiForAction(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleProcessEmiAction}>
              <div className={styles.modalBody}>
                <div style={{ background: 'var(--bg-app)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Monthly Installment:</span>
                    <strong style={{ fontSize: '15px', color: 'var(--text-primary)' }}>
                      ₹ {Number(selectedEmiForAction.emiAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Loan A/C:</span>
                    <span style={{ fontSize: '12px', fontWeight: '600' }}>{selectedEmiForAction.loanAccountNumber}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Paying Bank A/C:</span>
                    <span style={{ fontSize: '12px', fontWeight: '600' }}>{selectedEmiForAction.bankAccount}</span>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '13px', fontWeight: '700', display: 'block', marginBottom: '8px' }}>
                    Approval Question: Is EMI Debited or Bounced by Bank?
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div
                      onClick={() => setEmiActionType('Debit')}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: emiActionType === 'Debit' ? '2px solid #10b981' : '1px solid var(--border-color)',
                        background: emiActionType === 'Debit' ? '#ecfdf5' : 'var(--bg-app)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <CheckCircle2 size={22} style={{ color: '#10b981' }} />
                      <div>
                        <strong style={{ color: '#065f46', fontSize: '13px', display: 'block' }}>DEBITED</strong>
                        <span style={{ fontSize: '11px', color: '#047857' }}>Payment cleared OK</span>
                      </div>
                    </div>

                    <div
                      onClick={() => setEmiActionType('Bounce')}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: emiActionType === 'Bounce' ? '2px solid #ef4444' : '1px solid var(--border-color)',
                        background: emiActionType === 'Bounce' ? '#fef2f2' : 'var(--bg-app)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <AlertTriangle size={22} style={{ color: '#ef4444' }} />
                      <div>
                        <strong style={{ color: '#991b1b', fontSize: '13px', display: 'block' }}>BOUNCED</strong>
                        <span style={{ fontSize: '11px', color: '#b91c1c' }}>Hold / Insufficient</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                    {emiActionType === 'Debit' ? 'Paid From Bank Account *' : 'Bounce Fine Paid From Bank Account'}
                  </label>
                  <select
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', marginBottom: '10px' }}
                    value={emiActionBankAccount}
                    onChange={(e) => setEmiActionBankAccount(e.target.value)}
                  >
                    {selectedEmiForAction?.bankAccount && (
                      <option value={selectedEmiForAction.bankAccount}>{selectedEmiForAction.bankAccount}</option>
                    )}
                    {companyAccounts.map((acc) => {
                      const label = `${acc.bankName || 'Bank'} (A/C: ${acc.accountNumber || acc.accountNo || acc.id})`;
                      if (label === selectedEmiForAction?.bankAccount) return null;
                      return (
                        <option key={acc.id} value={label}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {emiActionType === 'Debit' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                        Months to Pay *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="24"
                        style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)' }}
                        value={emiMonthsCount}
                        onChange={(e) => setEmiMonthsCount(Math.max(1, Number(e.target.value || 1)))}
                        required
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                        Bank Transaction Reference / UTR *
                      </label>
                      <input
                        type="text"
                        style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)' }}
                        value={emiActionRef}
                        onChange={(e) => setEmiActionRef(e.target.value)}
                        placeholder="e.g. UTR-SBI-8921092"
                        required
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                          Bounce Penalty / Surcharge (₹)
                        </label>
                        <input
                          type="number"
                          placeholder="e.g. 590"
                          style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)' }}
                          value={emiBouncePenalty}
                          onChange={(e) => setEmiBouncePenalty(sanitizeNumericInput(e.target.value))}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                          Bounce Reason *
                        </label>
                        <input
                          type="text"
                          style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)' }}
                          value={emiActionReason}
                          onChange={(e) => setEmiActionReason(e.target.value)}
                          placeholder="e.g. Clearing balance insufficient at cutoff"
                          required
                        />
                      </div>
                    </div>
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '10px', fontSize: '12px', color: '#991b1b' }}>
                      <strong>⚠️ Specification Note (PDF Page 14):</strong> Marking this EMI as Bounced will keep its status as <strong>PENDING</strong> and display a red alert banner across Admin and Accounts dashboards until cleared.
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setSelectedEmiForAction(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                  style={{ background: emiActionType === 'Debit' ? '#10b981' : '#ef4444' }}
                >
                  <span>Confirm {emiActionType === 'Debit' ? 'Debit & Update Bank Ledger' : 'Bounce & Mark Pending Alert'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 4.6: + ADD VEHICLE LOAN / EMI RECORD (IMAGE 1 SPEC)
          ======================================================== */}
      {isEmiModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox} style={{ maxWidth: '680px' }}>
            <div className={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                  + Add Vehicle Loan / EMI Record
                </h2>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Tracks vehicle loans linked to financer, company hierarchy and bank accounts (Image 1 Specification)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsEmiModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEmiRecord}>
              <div className={styles.modalBody}>
                {/* Row 1: EMI ID & TT Number */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>EMI ID (Auto-generated)</label>
                    <input
                      type="text"
                      value={emiForm.emiId}
                      readOnly
                      style={{ background: 'var(--bg-app)', fontWeight: '700', color: 'var(--primary)' }}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>TT Number (Select TT Master) *</label>
                    <select
                      value={emiForm.ttNumber}
                      onChange={(e) => handleTTChangeForEmi(e.target.value)}
                      required
                    >
                      {activeTTList.map((t) => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber || t.id}>
                          {t.ttNumber || t.id} ({t.companyName || 'Fleet'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Row 2: Company & Sub-Company (Auto-fetch) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>Company (Auto-fetch)</label>
                    <input
                      type="text"
                      value={emiForm.company}
                      onChange={(e) => setEmiForm({ ...emiForm, company: e.target.value })}
                      placeholder="e.g. OMM MAA LOGIVENTURES PVT LTD"
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Sub-company (Auto-fetch)</label>
                    <input
                      type="text"
                      value={emiForm.subCompany}
                      onChange={(e) => setEmiForm({ ...emiForm, subCompany: e.target.value })}
                      placeholder="e.g. OMLV - BPCL-PARADEEP"
                    />
                  </div>
                </div>

                {/* Row 3: Financer Name & Loan Account Number */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>Financer Name (Select Financer/Vendor) *</label>
                    <input
                      type="text"
                      list="financerOptionsList"
                      value={emiForm.financerName}
                      onChange={(e) => setEmiForm({ ...emiForm, financerName: e.target.value })}
                      placeholder="Select or enter financer"
                      required
                    />
                    <datalist id="financerOptionsList">
                      <option value="Tata Motors Finance Ltd" />
                      <option value="HDFC Bank Transport Finance" />
                      <option value="Sundaram Finance Ltd" />
                      <option value="Kotak Mahindra Commercial Vehicles" />
                      <option value="ICICI Bank Commercial Vehicles" />
                      <option value="Cholamandalam Investment & Finance" />
                      <option value="State Bank of India Auto Finance" />
                      <option value="Mahindra & Mahindra Financial Services" />
                    </datalist>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Loan Account Number (Auto-fetch from Bank Master) *</label>
                    <select
                      value={emiForm.loanAccountNumber}
                      onChange={(e) => setEmiForm({ ...emiForm, loanAccountNumber: e.target.value })}
                      required
                    >
                      <option value="">
                        {companyAccounts.length > 0 ? 'Select Loan A/C from Bank Master...' : 'Add account in Bank Master first'}
                      </option>
                      {companyAccounts.map((b, bIdx) => {
                        const accNo = b.accountNumber || b.accountNo || '';
                        if (!accNo) return null;
                        return (
                          <option key={b.id || bIdx} value={accNo}>
                            {`${accNo} — ${b.bankName || b.name || 'Bank'}`}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Row 4: Loan Amount & Monthly EMI Amount */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>Loan Amount (Original Amount ₹) *</label>
                    <input
                      type="number"
                      min="1"
                      value={emiForm.loanAmount}
                      onChange={(e) => setEmiForm({ ...emiForm, loanAmount: sanitizeNumericInput(e.target.value) })}
                      placeholder="e.g. 3850000"
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>EMI Amount (Monthly Installment ₹) *</label>
                    <input
                      type="number"
                      min="1"
                      value={emiForm.emiAmount}
                      onChange={(e) => setEmiForm({ ...emiForm, emiAmount: sanitizeNumericInput(e.target.value) })}
                      placeholder="e.g. 78500"
                      required
                      style={{ fontWeight: '800', color: '#059669' }}
                    />
                  </div>
                </div>

                {/* Row 5: Total EMI & EMI Due Date */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>Total EMI (Total Installments) *</label>
                    <input
                      type="number"
                      min="1"
                      max="120"
                      value={emiForm.totalEmi}
                      onChange={(e) => setEmiForm({ ...emiForm, totalEmi: sanitizeNumericInput(e.target.value) })}
                      placeholder="e.g. 48"
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>EMI Due Date (Monthly Due Day: 1 - 31) *</label>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={emiForm.emiDueDay}
                      onChange={(e) => setEmiForm({ ...emiForm, emiDueDay: sanitizeNumericInput(e.target.value) })}
                      placeholder="e.g. 10"
                      required
                    />
                  </div>
                </div>

                {/* Row 6: Loan Start Date & Loan End Date */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>Loan Start Date (Starting Date) *</label>
                    <input
                      type="date"
                      value={emiForm.loanStartDate}
                      onChange={(e) => setEmiForm({ ...emiForm, loanStartDate: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Loan End Date (Final Installment Date) *</label>
                    <input
                      type="date"
                      value={emiForm.loanEndDate}
                      onChange={(e) => setEmiForm({ ...emiForm, loanEndDate: e.target.value })}
                      required
                    />
                  </div>
                </div>

                {/* Row 7: Status */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Status (Active / Closed) *</label>
                    <select
                      value={emiForm.status}
                      onChange={(e) => setEmiForm({ ...emiForm, status: e.target.value })}
                      required
                    >
                      <option value="Active">Active</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsEmiModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} style={{ background: '#ec4899', borderColor: '#ec4899', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Save size={15} />
                  <span>Save EMI Record</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 5: PUMP PRICE REVISION (SECTION 4.3 ALERT)
          ======================================================== */}
      {isPriceUpdateModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox}>
            <div className={styles.modalHeader}>
              <h2>Pump Vendor Price Revision (Section 4.3 Alert)</h2>
              <button type="button" onClick={() => setIsPriceUpdateModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUpdatePrice}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Petrol Pump Vendor *</label>
                  <select
                    value={priceForm.pumpVendor}
                    onChange={(e) => setPriceForm({ ...priceForm, pumpVendor: e.target.value })}
                  >
                    <option value="IOCL Paradip Terminal Pump">IOCL Paradip Terminal Pump</option>
                    <option value="BPCL Highway Oasis - Chandikhole">BPCL Highway Oasis - Chandikhole</option>
                    <option value="Reliance Fleet Petroleum Outlet">Reliance Fleet Petroleum Outlet</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Fuel Product *</label>
                  <select
                    value={priceForm.fuelType}
                    onChange={(e) => setPriceForm({ ...priceForm, fuelType: e.target.value })}
                  >
                    <option value="Diesel (HSD)">High Speed Diesel (HSD)</option>
                    <option value="Petrol (MS)">Motor Spirit Petrol (MS)</option>
                  </select>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>Current Price Per Unit (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 89.50"
                      value={priceForm.oldPpu}
                      onChange={(e) => setPriceForm({ ...priceForm, oldPpu: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>New Price Per Unit (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="e.g. 90.50"
                      value={priceForm.newPpu}
                      onChange={(e) => setPriceForm({ ...priceForm, newPpu: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>
                </div>

                <div className={styles.formGroupFull} style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11.5px', color: '#991b1b', fontWeight: '700' }}>
                    *Petrol pump vendor can change their price of petrol and diesel which gave alert to the admin.*
                  </span>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsPriceUpdateModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  Publish Price & Dispatch Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 6: VENDOR STATEMENT DOSSIER (SECTION 8.1)
          ======================================================== */}
      {viewingVendorStatement && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox} style={{ maxWidth: '820px', width: '95%' }}>
            <div className={styles.modalHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Building size={20} color="#0284c7" />
                <div>
                  <h2 style={{ margin: 0 }}>Vendor Ledger Statement &bull; {viewingVendorStatement.vendor?.name}</h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Category: {viewingVendorStatement.vendor?.category} &bull; Bank: {viewingVendorStatement.vendor?.bank}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={handleExportVendorStatementExcel}
                  style={{
                    background: '#ecfdf5',
                    color: '#059669',
                    borderColor: '#a7f3d0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: '700',
                    fontSize: '12px',
                    padding: '6px 12px'
                  }}
                  title="Export this vendor statement to Excel (.xlsx)"
                >
                  <FileSpreadsheet size={15} />
                  <span>Export Excel</span>
                </button>
                <button type="button" onClick={() => setViewingVendorStatement(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.modalBody} id="printableVendorStatement">
              <div className={styles.printableStatement}>
                <div className={styles.printableHeader}>
                  <h2>OMM MAA LOGIVENTURES PVT LTD</h2>
                  <p>OFFICIAL VENDOR FINANCIAL LEDGER STATEMENT</p>
                </div>

                <div className={styles.printableMetaGrid}>
                  <div><strong>VENDOR NAME:</strong> <span style={{ fontSize: '13.5px', fontWeight: '800', color: '#0284c7' }}>{viewingVendorStatement.vendor?.name}</span></div>
                  <div><strong>STATEMENT DATE:</strong> {new Date().toLocaleDateString('en-GB')}</div>
                  <div><strong>VENDOR CATEGORY:</strong> {viewingVendorStatement.vendor?.category || 'General'}</div>
                  <div><strong>VENDOR CODE:</strong> <code>{viewingVendorStatement.vendor?.code}</code></div>
                  <div><strong>PRIMARY BANK & A/C:</strong> {viewingVendorStatement.vendor?.bank || 'N/A'}</div>
                  <div><strong>GSTN:</strong> {viewingVendorStatement.vendor?.gstn || 'N/A'}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700' }}>TOTAL BILLS PASSED</span>
                    <div style={{ fontSize: '16px', fontWeight: '800', color: '#d97706' }}>
                      ₹ {Number(viewingVendorStatement.vendor?.totalBillsPassed || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700' }}>TOTAL DISBURSED (PAID)</span>
                    <div style={{ fontSize: '16px', fontWeight: '800', color: '#059669' }}>
                      ₹ {Number(viewingVendorStatement.vendor?.totalPaid || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700' }}>CURRENT OUTSTANDING BALANCE</span>
                    <div style={{ fontSize: '18px', fontWeight: '900', color: viewingVendorStatement.finalBalance > 0 ? '#b91c1c' : '#059669' }}>
                      ₹ {Number(viewingVendorStatement.finalBalance || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div style={{ border: '1px solid #0f172a', borderRadius: '6px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', fontSize: '11.5px', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #0f172a', textAlign: 'left' }}>
                        <th style={{ padding: '6px 8px' }}>Date</th>
                        <th style={{ padding: '6px 8px' }}>Transaction Type</th>
                        <th style={{ padding: '6px 8px' }}>Ref / Bill No</th>
                        <th style={{ padding: '6px 8px' }}>Vehicle TT</th>
                        <th style={{ padding: '6px 8px' }}>Description</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Credit (Payable ₹)</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Debit (Paid ₹)</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Running Balance (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewingVendorStatement.statement?.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                            No transactions recorded for this vendor.
                          </td>
                        </tr>
                      ) : (
                        viewingVendorStatement.statement?.map((row, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '5px 8px' }}>{row.date}</td>
                            <td style={{ padding: '5px 8px' }}>
                              <span style={{
                                fontWeight: '700',
                                fontSize: '11px',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                background: row.credit > 0 ? '#fef3c7' : '#ecfdf5',
                                color: row.credit > 0 ? '#b45309' : '#059669'
                              }}>
                                {row.type}
                              </span>
                            </td>
                            <td style={{ padding: '5px 8px', fontWeight: '700' }}>{row.refNo}</td>
                            <td style={{ padding: '5px 8px' }}>{row.ttNo || '—'}</td>
                            <td style={{ padding: '5px 8px', maxWidth: '200px' }}>{row.description}</td>
                            <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: '700', color: row.credit > 0 ? '#d97706' : '#94a3b8' }}>
                              {row.credit > 0 ? `₹ ${row.credit.toLocaleString('en-IN')}` : '—'}
                            </td>
                            <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: '700', color: row.debit > 0 ? '#059669' : '#94a3b8' }}>
                              {row.debit > 0 ? `₹ ${row.debit.toLocaleString('en-IN')}` : '—'}
                            </td>
                            <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: '800' }}>
                              ₹ {Number(row.balance).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className={styles.printableSignRow}>
                  <div>
                    <div>___________________________</div>
                    <div>Accounts Officer Sign</div>
                  </div>
                  <div>
                    <div>___________________________</div>
                    <div>Vendor Seal & Signature</div>
                  </div>
                  <div>
                    <div>___________________________</div>
                    <div>Super Admin Approval</div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.modalFooter} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleExportVendorStatementExcel}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#ecfdf5',
                  color: '#059669',
                  borderColor: '#a7f3d0',
                  fontWeight: '700'
                }}
                title="Export this vendor statement to Excel (.xlsx)"
              >
                <Download size={15} />
                <span>Export Excel</span>
              </button>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className={styles.btnSecondary} onClick={() => setViewingVendorStatement(null)}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => printElement('printableVendorStatement', `Vendor_Statement_${viewingVendorStatement.vendor?.name || 'Vendor'}`)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Printer size={14} />
                  <span>Print Official Statement</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 7: PRINT VEHICLE INDIVIDUAL LEDGER (SECTION 8.2)
          ======================================================== */}
      {viewingVehiclePrintDossier && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox} style={{ maxWidth: '780px', width: '95%' }}>
            <div className={styles.modalHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Printer size={18} color="#0284c7" />
                <h2 style={{ margin: 0 }}>Vehicle Financial Ledger Statement &bull; {viewingVehiclePrintDossier.ttNo}</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={handleExportVehicleLedgerExcel}
                  style={{
                    background: '#ecfdf5',
                    color: '#059669',
                    borderColor: '#a7f3d0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: '700',
                    fontSize: '12px',
                    padding: '6px 12px'
                  }}
                  title="Export this vehicle ledger dossier to Excel (.xlsx)"
                >
                  <FileSpreadsheet size={15} />
                  <span>Export Excel</span>
                </button>
                <button type="button" onClick={() => setViewingVehiclePrintDossier(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.modalBody} id="printableLedgerStatement">
              <div className={styles.printableStatement}>
                <div className={styles.printableHeader}>
                  <h2>OMM MAA LOGIVENTURES PVT LTD</h2>
                  <p>VEHICLE INDIVIDUAL FINANCIAL LEDGER DOSSIER (BY TO METHOD)</p>
                </div>

                <div className={styles.printableMetaGrid}>
                  <div><strong>VEHICLE TT NO:</strong> <span style={{ fontSize: '14px', fontWeight: '900', color: '#0284c7' }}>{viewingVehiclePrintDossier.ttNo}</span></div>
                  <div><strong>STATEMENT DATE:</strong> {new Date().toLocaleDateString('en-GB')}</div>
                  <div><strong>TOTAL OPERATIONAL DEBITS:</strong> <span style={{ color: '#dc2626', fontWeight: '800' }}>₹ {Number(viewingVehiclePrintDossier.totalExpenses).toLocaleString('en-IN')}</span></div>
                  <div><strong>TOTAL FREIGHT REVENUE:</strong> <span style={{ color: '#059669', fontWeight: '800' }}>₹ {Number(viewingVehiclePrintDossier.totalRevenue).toLocaleString('en-IN')}</span></div>
                  <div style={{ gridColumn: 'span 2', borderTop: '1px solid #cbd5e1', paddingTop: '6px' }}>
                    <strong>NET VEHICLE OPERATING PROFIT / SURPLUS:</strong>{' '}
                    <span style={{ fontSize: '15px', fontWeight: '900', color: viewingVehiclePrintDossier.netProfit >= 0 ? '#15803d' : '#ea580c' }}>
                      {viewingVehiclePrintDossier.netProfit >= 0 ? '+' : ''} ₹ {Number(viewingVehiclePrintDossier.netProfit).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div style={{ border: '1px solid #0f172a', borderRadius: '6px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', fontSize: '11.5px', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #0f172a', textAlign: 'left' }}>
                        <th style={{ padding: '6px 8px' }}>Date</th>
                        <th style={{ padding: '6px 8px' }}>TO Method</th>
                        <th style={{ padding: '6px 8px' }}>Description / Ref</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Debit (₹)</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Credit (₹)</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Balance (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewingVehiclePrintDossier.entries.map((r, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '5px 8px' }}>{r.date}</td>
                          <td style={{ padding: '5px 8px', fontWeight: '700' }}>{r.method}</td>
                          <td style={{ padding: '5px 8px' }}>{r.desc}</td>
                          <td style={{ padding: '5px 8px', textAlign: 'right', color: r.debit > 0 ? '#b91c1c' : '#64748b' }}>
                            {r.debit > 0 ? `₹ ${r.debit.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td style={{ padding: '5px 8px', textAlign: 'right', color: r.credit > 0 ? '#15803d' : '#64748b' }}>
                            {r.credit > 0 ? `₹ ${r.credit.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: '800' }}>
                            ₹ {Number(r.balance).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={styles.printableSignRow}>
                  <div>
                    <div>___________________________</div>
                    <div>Accounts Officer Sign</div>
                  </div>
                  <div>
                    <div>___________________________</div>
                    <div>Fleet Auditor Seal</div>
                  </div>
                  <div>
                    <div>___________________________</div>
                    <div>Super Admin Passing</div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.modalFooter} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleExportVehicleLedgerExcel}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#ecfdf5',
                  color: '#059669',
                  borderColor: '#a7f3d0',
                  fontWeight: '700'
                }}
                title="Export this vehicle ledger dossier to Excel (.xlsx)"
              >
                <Download size={15} />
                <span>Export Excel</span>
              </button>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className={styles.btnSecondary} onClick={() => setViewingVehiclePrintDossier(null)}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => printElement('printableLedgerStatement', `Vehicle_Ledger_${viewingVehiclePrintDossier.ttNo}`)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Printer size={14} />
                  <span>Print Official Vehicle Statement</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 8: BILL PHOTO / VOUCHER PROOF VIEWER
          ======================================================== */}
      {viewingProofBill && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalBox} style={{ maxWidth: '500px' }}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} color="#0284c7" />
                <h2 style={{ margin: 0 }}>Bill Proof &bull; {viewingProofBill.billNo}</h2>
              </div>
              <button type="button" onClick={() => setViewingProofBill(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody} style={{ textAlign: 'center', gap: '14px' }}>
              <div style={{ background: '#f8fafc', border: '2px dashed #cbd5e1', borderRadius: '10px', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                <FileText size={48} color="#0284c7" />
                <div style={{ fontWeight: '800', fontSize: '15px' }}>{viewingProofBill.billPhoto}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Vendor: <strong>{viewingProofBill.vendor}</strong> ({viewingProofBill.category})
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Vehicle TT: <strong>{viewingProofBill.ttNo}</strong> &bull; Amount: <strong>₹ {Number(viewingProofBill.amount).toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Managed by: {viewingProofBill.manager} &bull; Date: {viewingProofBill.date}
                </div>
              </div>
              <div style={{ fontSize: '12.5px', color: '#1e293b', background: '#f0fdf4', padding: '10px', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
                ✓ Mandatory Bill Voucher verified by Accounts Officer and synchronized with Vendor Ledger.
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.btnSecondary} onClick={() => setViewingProofBill(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
