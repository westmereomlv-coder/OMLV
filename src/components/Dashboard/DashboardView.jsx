import React, { useState, useEffect, useMemo, useRef } from 'react';
import styles from './DashboardView.module.css';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import {
  Truck,
  TrendingUp,
  AlertTriangle,
  FileCheck,
  Fuel,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  Database,
  Building,
  MapPin,
  Wrench,
  Package,
  Layers,
  ArrowRight,
  ExternalLink,
  Briefcase,
  PieChart,
  Calendar,
  Filter,
  CreditCard,
  FileText,
  Users,
  Receipt,
  Scale,
  Clock,
  Check,
  X,
  AlertCircle,
  BarChart3,
  ChevronRight,
  Activity,
  ArrowUpRight,
  RefreshCw,
  Search,
  LineChart,
  Droplet,
  CircleDot,
  BatteryCharging,
  BookOpen,
  Store
} from 'lucide-react';
import { dashboardService } from '../../services/dashboardService';
import { garageService } from '../../services/garageService';
import { spareService } from '../../services/spareService';
import { emiService } from '../../services/emiService';
import { pumpService } from '../../services/pumpService';
import { companyService } from '../../services/companyService';

// 11 Standardized Expense Categories specified in SRS & Dashboard PDF Page 1
const EXPENSE_HEAD_CONFIGS = [
  { id: 'fuel', name: 'Fuel', sub: 'Diesel (HSD) & AdBlue Urea', color: '#0284c7', icon: Fuel },
  { id: 'driver', name: 'Driver', sub: 'Salary, Advance & Trip Bhatta', color: '#10b981', icon: Users },
  { id: 'maintenance', name: 'Maintenance', sub: 'Garage Workshop & Spare Parts', color: '#f59e0b', icon: Wrench },
  { id: 'toll', name: 'Toll', sub: 'Parking & FASTag Plaza Tolls', color: '#8b5cf6', icon: Receipt },
  { id: 'finance', name: 'Finance', sub: 'EMI Loans, Interest & Bank Charges', color: '#ec4899', icon: CreditCard },
  { id: 'vehicle', name: 'Vehicle', sub: 'Tyre Renewal & Battery Replacements', color: '#06b6d4', icon: Truck },
  { id: 'admin', name: 'Administration', sub: 'Office Salary, Rent & Electricity', color: '#64748b', icon: Building },
  { id: 'fines', name: 'Fines', sub: 'RTO Charges, Challan, Traffic, Speed', color: '#ef4444', icon: AlertTriangle },
  { id: 'tax', name: 'Tax', sub: 'GST, TDS & Commercial Taxes', color: '#14b8a6', icon: FileCheck },
  { id: 'paperwork', name: 'Paper Work', sub: 'Statutory Documentation via Software', color: '#a855f7', icon: FileText },
  { id: 'personal', name: 'Personal', sub: 'Sundry & Managing Director Drawings', color: '#eab308', icon: DollarSign }
];

// Preset Filter Periods
const PERIOD_PRESETS = [
  { id: 'THIS_MONTH', label: 'This Month', sub: 'Oct 2026', factor: 1.0, start: '2026-10-01', end: '2026-10-31' },
  { id: 'LAST_MONTH', label: 'Last Month', sub: 'Sep 2026', factor: 0.965, start: '2026-09-01', end: '2026-09-30' },
  { id: 'LAST_3_MONTHS', label: 'Last 3 Months', sub: 'Q2 (Jul-Sep)', factor: 2.85, start: '2026-07-01', end: '2026-09-30' },
  { id: 'FISCAL_YTD', label: 'Fiscal Year YTD', sub: '2026-27', factor: 6.2, start: '2026-04-01', end: '2026-10-31' },
  { id: 'CUSTOM', label: 'Custom Range', sub: 'Date Picker', factor: 1.0, start: '2026-10-01', end: '2026-10-31' }
];

export const DashboardView = ({ onNavigate, onOpenDueModal, onSeedData }) => {
  const [metrics, setMetrics] = useState(null);
  const [garageMetrics, setGarageMetrics] = useState({ totalJobs: 0, inProgressJobs: 0, totalBilling: 0, pendingPayment: 0, passedBilling: 0 });
  const [spareMetrics, setSpareMetrics] = useState({ totalBills: 0, totalBilling: 0, pendingPayment: 0, passedBilling: 0 });
  const [emiAlerts, setEmiAlerts] = useState([]);
  const [emiMetrics, setEmiMetrics] = useState(null);
  const [pumpList, setPumpList] = useState([]);
  const [companiesList, setCompaniesList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters State
  const [selectedCompany, setSelectedCompany] = useState('ALL'); // 'ALL' | 'BPCL' | 'KCCL' | 'RELIANCE' | 'IOCL'
  const [selectedPeriod, setSelectedPeriod] = useState('THIS_MONTH');
  const [startDate, setStartDate] = useState('2026-10-01');
  const [endDate, setEndDate] = useState('2026-10-31');

  // Linear Trend Graph State (Time vs Metric)
  const [linearMetric, setLinearMetric] = useState('revenue'); // 'revenue' | 'received' | 'expense' | 'netProfit' | 'comparative'
  const [hoveredPointIndex, setHoveredPointIndex] = useState(null);

  // Collapsible Clean-View Sections (keeps Dashboard calm & uncluttered on load)
  const [showOwnerPillars, setShowOwnerPillars] = useState(false);
  const [showThreeDayTracker, setShowThreeDayTracker] = useState(false);

  // Donut & Bar Chart States
  const [selectedExpenseCat, setSelectedExpenseCat] = useState('ALL');
  const [hoveredExpenseCat, setHoveredExpenseCat] = useState(null);
  const [hoveredMonthBar, setHoveredMonthBar] = useState(null);

  // Modal for EMI Debit / Bounce Approval (PDF Page 14)
  const [selectedEmiForAction, setSelectedEmiForAction] = useState(null);
  const [emiActionType, setEmiActionType] = useState('Debit'); // 'Debit' | 'Bounce'
  const [emiActionRef, setEmiActionRef] = useState('');
  const [emiActionReason, setEmiActionReason] = useState('Clearing balance settled');
  const [emiBouncePenalty, setEmiBouncePenalty] = useState('');
  const [isSubmittingEmi, setIsSubmittingEmi] = useState(false);
  const [activeKpiModal, setActiveKpiModal] = useState(null); // 'revenue' | 'received' | 'expense' | 'credit' | 'profit' | null

  useEffect(() => {
    loadMetrics();
  }, []);

  const loadMetrics = async () => {
    setIsLoading(true);
    try {
      const [data, gMetrics, sMetrics, eAlerts, eMet, pList, cList] = await Promise.all([
        dashboardService.getDashboardMetrics(),
        garageService.getGarageMetrics(),
        spareService.getSpareMetrics(),
        emiService.getUpcomingEmiAlerts(),
        emiService.getEmiMetrics(),
        pumpService.listPumps(),
        companyService.listCompanies()
      ]);
      setMetrics(data || {});
      setGarageMetrics(gMetrics || {});
      setSpareMetrics(sMetrics || {});
      setEmiAlerts(eAlerts || []);
      setEmiMetrics(eMet || {});
      setPumpList(pList || []);
      setCompaniesList(cList || []);
    } catch (e) {
      console.warn('Dashboard metrics load error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Preset Period Change
  const handlePeriodChange = (presetId) => {
    setSelectedPeriod(presetId);
    const found = PERIOD_PRESETS.find(p => p.id === presetId);
    if (found && presetId !== 'CUSTOM') {
      setStartDate(found.start);
      setEndDate(found.end);
    }
  };

  // Calculate Period Multiplier
  const periodMultiplier = useMemo(() => {
    if (selectedPeriod === 'CUSTOM') {
      if (!startDate || !endDate) return 1.0;
      const s = new Date(startDate);
      const e = new Date(endDate);
      const diffDays = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
      return +(diffDays / 31).toFixed(2);
    }
    const found = PERIOD_PRESETS.find(p => p.id === selectedPeriod);
    return found ? found.factor : 1.0;
  }, [selectedPeriod, startDate, endDate]);

  const companyFactors = {
    ALL: { name: 'All Companies (Parent MLV)', fleetPct: 1.0 },
    BPCL: { name: 'Bharat Petroleum (BPCL)', fleetPct: 0.45 },
    KCCL: { name: 'Kashvi Consortium (KCCL)', fleetPct: 0.30 },
    RELIANCE: { name: 'Reliance Petroleum', fleetPct: 0.15 },
    IOCL: { name: 'Indian Oil (IOCL)', fleetPct: 0.10 }
  };

  const currentCompanyFactor = companyFactors[selectedCompany] || companyFactors.ALL;
  const combinedFactor = periodMultiplier;
  const pumpPending = (pumpList || []).reduce((sum, p) => sum + (Number(p.pendingAmount || p.outstanding || 0)), 0);

  // Live Dynamic Financial Numbers from database
  const liveGrossRevenue = Number(metrics?.loadings?.totalFreightRevenue || 0);
  const liveActualReceived = Number(metrics?.accounts?.totalReceived || 0);
  const liveGaragePending = Number(garageMetrics?.pendingPayment || 0);
  const liveSparePending = Number(spareMetrics?.pendingPayment || 0);
  const totalVendorRemaining = liveGaragePending + liveSparePending + pumpPending;

  // Real 11 Expense Categories
  const liveExpenses = [
    { id: 'fuel', name: 'Fuel', sub: 'Diesel (HSD) & AdBlue Urea', amount: Number(metrics?.expenses?.fuel || 0), color: '#0284c7', icon: Fuel },
    { id: 'driver', name: 'Driver', sub: 'Salary, Advance & Trip Bhatta', amount: Number(metrics?.expenses?.driver || 0), color: '#10b981', icon: Users },
    { id: 'maintenance', name: 'Maintenance', sub: 'Garage Workshop & Spare Parts', amount: Number(garageMetrics?.totalBilling || 0) + Number(spareMetrics?.totalBilling || 0), color: '#f59e0b', icon: Wrench },
    { id: 'toll', name: 'Toll', sub: 'Parking & FASTag Plaza Tolls', amount: Number(metrics?.tolls?.totalAmount || 0), color: '#8b5cf6', icon: Receipt },
    { id: 'finance', name: 'Finance', sub: 'EMI Loans, Interest & Bank Charges', amount: Number(metrics?.expenses?.finance || 0), color: '#ec4899', icon: CreditCard },
    { id: 'vehicle', name: 'Vehicle', sub: 'Tyre Renewal & Battery Replacements', amount: Number(metrics?.expenses?.vehicle || 0), color: '#06b6d4', icon: Truck },
    { id: 'admin', name: 'Administration', sub: 'Office Salary, Rent & Electricity', amount: Number(metrics?.expenses?.admin || 0), color: '#64748b', icon: Building },
    { id: 'fines', name: 'Fines', sub: 'RTO Charges, Challan, Traffic, Speed', amount: Number(metrics?.expenses?.fines || 0), color: '#ef4444', icon: AlertTriangle },
    { id: 'tax', name: 'Tax', sub: 'GST, TDS & Commercial Taxes', amount: Number(metrics?.expenses?.tax || 0), color: '#14b8a6', icon: FileCheck },
    { id: 'paperwork', name: 'Paper Work', sub: 'Statutory Documentation via Software', amount: Number(metrics?.expenses?.paperwork || 0), color: '#a855f7', icon: FileText },
    { id: 'personal', name: 'Personal', sub: 'Sundry & Managing Director Drawings', amount: Number(metrics?.expenses?.personal || 0), color: '#eab308', icon: DollarSign }
  ];

  const totalScaledExpense = liveExpenses.reduce((sum, c) => sum + c.amount, 0);

  const scaledExpenses = liveExpenses.map(cat => ({
    ...cat,
    percent: totalScaledExpense > 0 ? +((cat.amount / totalScaledExpense) * 100).toFixed(1) : 0
  }));

  const monthlyRevenue = liveGrossRevenue;
  const actualReceived = liveActualReceived;
  const netProfitLoss = monthlyRevenue - totalScaledExpense - totalVendorRemaining;

  const rawFleet = metrics?.fleet || { total: 0, active: 0, sold: 0, scrap: 0, totalCapacityKL: 0 };
  const allRecentTTs = metrics?.recentTTs || [];

  const filteredTTs = selectedCompany === 'ALL'
    ? allRecentTTs
    : allRecentTTs.filter(t => (t.companyName || '').toUpperCase().includes(selectedCompany));

  const displayFleetCount = selectedCompany === 'ALL'
    ? (rawFleet.active || 0)
    : filteredTTs.length;

  // Scaled Time-Series Points for Linear Chart
  const scaledTimelinePoints = useMemo(() => {
    if (monthlyRevenue === 0 && totalScaledExpense === 0) {
      return [
        { day: 'Day 1', fullDate: 'Current Period', revenue: 0, received: 0, expense: 0, netProfit: 0 }
      ];
    }
    return [
      { day: 'Today', fullDate: new Date().toLocaleDateString('en-GB'), revenue: +(monthlyRevenue / 100000).toFixed(2), received: +(actualReceived / 100000).toFixed(2), expense: +(totalScaledExpense / 100000).toFixed(2), netProfit: +(netProfitLoss / 100000).toFixed(2) }
    ];
  }, [monthlyRevenue, totalScaledExpense, netProfitLoss, actualReceived]);

  // Scaled Monthly Trajectory Data for Bar Chart
  const currentMonthName = new Date().toLocaleString('en-US', { month: 'short' });
  const scaledMonthlyData = [
    { month: currentMonthName, label: `${currentMonthName} 2026`, revenue: +(monthlyRevenue / 100000).toFixed(2), received: +(actualReceived / 100000).toFixed(2), expense: +(totalScaledExpense / 100000).toFixed(2) }
  ];

  // Handle EMI Approval submit (Debit or Bounce)
  const handleProcessEmiAction = async (e) => {
    e.preventDefault();
    if (!selectedEmiForAction) return;
    setIsSubmittingEmi(true);
    try {
      await emiService.processEmiApproval(selectedEmiForAction.id, {
        action: emiActionType,
        refNo: emiActionRef || (emiActionType === 'Debit' ? `UTR-${Date.now().toString().slice(-6)}` : ''),
        reason: emiActionReason,
        penalty: emiBouncePenalty
      });
      alert(
        emiActionType === 'Debit'
          ? `EMI of ₹ ${Number(selectedEmiForAction.emiAmount).toLocaleString('en-IN')} marked as DEBITED and bank ledger updated!`
          : `EMI marked as BOUNCED! Penalty ₹ ${emiBouncePenalty} added. Alert raised in Admin and Accounts dashboards.`
      );
      setSelectedEmiForAction(null);
      await loadMetrics();
    } catch (err) {
      alert(`EMI processing failed: ${err.message}`);
    } finally {
      setIsSubmittingEmi(false);
    }
  };

  // 10 Statutory Documents health check data (PDF Page 15)
  const pendingDocCategories = [
    { name: 'PUCC Certificate', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#ef4444' },
    { name: 'Safety Certificate', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#ef4444' },
    { name: 'Motor Insurance Policy', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#f59e0b' },
    { name: 'Tank Calibration', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#f59e0b' },
    { name: 'Fitness Certificate', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#06b6d4' },
    { name: 'PESO Explosives', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#10b981' },
    { name: 'State Permit', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#f97316' },
    { name: 'National Permit (NP)', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#8b5cf6' },
    { name: 'Quarter Tax', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#0284c7' },
    { name: 'FASTag Road Permit', expiring: 0, overdue: 0, criticalDays: '0 days', color: '#64748b' }
  ];

  // Ongoing Trip Details (PDF Page 1 Section 5) - Read from live loadings in transit
  const ongoingTrips = (metrics?.loadingsList || [])
    .filter(l => l.status === 'In Transit' || !l.shortageBooked)
    .slice(0, 5)
    .map(l => ({
      id: l.id,
      ttNumber: l.ttNumber,
      company: l.company || l.companyName || 'Fleet',
      route: `${l.fromPlantName || l.plantCode || 'Depot'} → ${l.toRoName || l.toRoCode || 'RO'}`,
      driver: l.driverName || 'Assigned Driver',
      rtkm: l.rtkm || 0,
      status: l.status || 'In Transit',
      progress: 60
    }));

  // SVG Donut Chart Math
  const donutRadius = 90;
  const circumference = 2 * Math.PI * donutRadius; // ~565.487
  let accumulatedOffset = 0;

  // Active Category currently displayed in donut center
  const activeDisplayCat = hoveredExpenseCat || (selectedExpenseCat !== 'ALL' ? scaledExpenses.find(c => c.id === selectedExpenseCat) : null);

  // Formatter helpers
  const formatCurrency = (val) => {
    return `₹ ${Number(val || 0).toLocaleString('en-IN')}`;
  };

  const formatLakhs = (val) => {
    const lk = (val / 100000).toFixed(2);
    return `₹ ${lk} L`;
  };

  // 12 Owner Financial Command Center Pillars (Matching TMS Master Document Image 1: Owner navigation)
  const ownerCommandPillars = [
    {
      num: '01',
      title: 'Financial Overview',
      subtitle: 'Consolidated financial position & overall P&L',
      metric: formatCurrency(monthlyRevenue),
      tag: 'Gross Billing',
      color: '#0284c7',
      icon: TrendingUp,
      path: 'account-admin-suite'
    },
    {
      num: '02',
      title: 'Income & Revenue',
      subtitle: 'Invoices, freight realization & customer collections',
      metric: formatCurrency(actualReceived),
      tag: 'Realized Cash',
      color: '#10b981',
      icon: DollarSign,
      path: 'payment-received'
    },
    {
      num: '03',
      title: 'Expense Management',
      subtitle: 'All operating costs across 11 standardized heads',
      metric: formatCurrency(totalScaledExpense),
      tag: '11 Expense Heads',
      color: '#f43f5e',
      icon: Receipt,
      path: 'driver-expense-suite'
    },
    {
      num: '04',
      title: 'Cash Flow & Banking',
      subtitle: 'Bank reconciliation, cash ledgers & liquid surplus',
      metric: formatCurrency(monthlyRevenue - totalScaledExpense),
      tag: 'Liquid Surplus',
      color: '#059669',
      icon: Scale,
      path: 'account-ledger'
    },
    {
      num: '05',
      title: 'Customer Receivables',
      subtitle: 'Client ledger balances, ageing & pending collections',
      metric: formatCurrency(Math.max(0, monthlyRevenue - actualReceived)),
      tag: 'Pending Receivables',
      color: '#8b5cf6',
      icon: Users,
      path: 'customer-master'
    },
    {
      num: '06',
      title: 'Vehicle Profitability',
      subtitle: 'Truck-by-truck trip margins & Vehicle Ledger',
      metric: monthlyRevenue > 0 ? `${((netProfitLoss / monthlyRevenue) * 100).toFixed(1)}% Margin` : '0% Margin',
      tag: `${displayFleetCount} Active TTs`,
      color: '#06b6d4',
      icon: Truck,
      path: 'vehicle-khata'
    },
    {
      num: '07',
      title: 'Vendor & Supplier Ledger',
      subtitle: 'Pumps, workshops & spare supplier credit balances',
      metric: formatCurrency(totalVendorRemaining),
      tag: 'Credit Payable',
      color: '#d97706',
      icon: Building,
      path: 'vendor-master'
    },
    {
      num: '08',
      title: 'Loans & Liabilities',
      subtitle: 'Vehicle EMIs, financer mandates & bounce alerts',
      metric: (emiMetrics?.bouncedCount || 0) > 0 ? `${emiMetrics.bouncedCount} Bounced` : `${emiAlerts.length || 4} Due`,
      tag: 'Loan Registry',
      color: '#ec4899',
      icon: CreditCard,
      path: 'emi-payment-index'
    },
    {
      num: '09',
      title: 'GST & Tax Management',
      subtitle: 'GST liabilities, TDS deductions & commercial taxes',
      metric: formatCurrency(liveExpenses.find(e => e.id === 'tax')?.amount || 0),
      tag: 'Tax Compliance',
      color: '#14b8a6',
      icon: FileCheck,
      path: 'central-passing'
    },
    {
      num: '10',
      title: 'Financial Reports',
      subtitle: 'Daily trip sheets, freight audit & shortage logs',
      metric: 'Daily Trip Sheets',
      tag: 'Shortage & Logs',
      color: '#6366f1',
      icon: BarChart3,
      path: 'tt-loading-report'
    },
    {
      num: '11',
      title: 'Audit & Approvals',
      subtitle: 'Central passing hub, workshop bills & audit trails',
      metric: 'Passing Hub Desk',
      tag: 'Approval Radar',
      color: '#f59e0b',
      icon: ShieldCheck,
      path: 'central-passing'
    },
    {
      num: '12',
      title: 'Financial Alerts',
      subtitle: '10 statutory document expiries & overdue radar',
      metric: '10 Statutory Masters',
      tag: 'Expiry Radar',
      color: '#ef4444',
      icon: AlertTriangle,
      action: 'openDueModal'
    }
  ];

  // =========================================================================
  // LINEAR TREND GRAPH (Time vs Metric) MATH & PATH GENERATION
  // =========================================================================
  const svgWidth = 920;
  const svgHeight = 240;
  const padLeft = 55;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 35;
  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  // Calculate Max Value for scaling
  const maxLinearValue = useMemo(() => {
    let max = 0;
    scaledTimelinePoints.forEach(p => {
      if (linearMetric === 'comparative') {
        max = Math.max(max, p.revenue, p.received, p.expense);
      } else {
        max = Math.max(max, p[linearMetric] || 0);
      }
    });
    return Math.max(5, Math.ceil(max * 1.25));
  }, [scaledTimelinePoints, linearMetric]);

  // Generate coordinates for a series key
  const getSeriesPoints = (key) => {
    return scaledTimelinePoints.map((pt, i) => {
      const x = padLeft + i * (chartW / (scaledTimelinePoints.length - 1));
      const val = pt[key] || 0;
      const y = (padTop + chartH) - (val / maxLinearValue) * chartH;
      return { x, y, val, pt, index: i };
    });
  };

  // Smooth Bezier Curve generator
  const createSmoothPath = (pts) => {
    if (!pts || pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let path = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 >= pts.length ? pts.length - 1 : i + 2];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return path;
  };

  // Active Line Configuration
  const metricConfigs = {
    revenue: { label: 'Gross Freight Revenue', color: '#0284c7', sub: 'Invoiced freight receivables' },
    received: { label: 'Actual Cash Received', color: '#10b981', sub: 'Realized collections in bank' },
    expense: { label: 'Expense Outflow', color: '#f43f5e', sub: 'Total 11 operational cost heads' },
    netProfit: { label: 'Net Operating Profit', color: '#059669', sub: 'Gross revenue minus operational outflow' },
    comparative: { label: 'Comparative (Revenue vs Received vs Expense)', color: '#0284c7', sub: 'Multi-series cash flow trajectory' }
  };

  const activeMetricConfig = metricConfigs[linearMetric] || metricConfigs.revenue;

  // Precomputed points for active linear metric
  const primaryPoints = useMemo(() => {
    const key = linearMetric === 'comparative' ? 'revenue' : linearMetric;
    return getSeriesPoints(key);
  }, [scaledTimelinePoints, linearMetric, maxLinearValue]);

  const receivedPoints = useMemo(() => getSeriesPoints('received'), [scaledTimelinePoints, maxLinearValue]);
  const expensePoints = useMemo(() => getSeriesPoints('expense'), [scaledTimelinePoints, maxLinearValue]);

  const primaryLinePath = useMemo(() => createSmoothPath(primaryPoints), [primaryPoints]);
  const receivedLinePath = useMemo(() => createSmoothPath(receivedPoints), [receivedPoints]);
  const expenseLinePath = useMemo(() => createSmoothPath(expensePoints), [expensePoints]);

  const areaClosedPath = useMemo(() => {
    if (primaryPoints.length === 0) return '';
    const bottomY = padTop + chartH;
    return `${primaryLinePath} L ${primaryPoints[primaryPoints.length - 1].x.toFixed(1)} ${bottomY} L ${primaryPoints[0].x.toFixed(1)} ${bottomY} Z`;
  }, [primaryLinePath, primaryPoints]);

  // Peak and Lowest Stats
  const linearStats = useMemo(() => {
    const key = linearMetric === 'comparative' ? 'revenue' : linearMetric;
    let maxPt = scaledTimelinePoints[0];
    let minPt = scaledTimelinePoints[0];
    let sum = 0;

    scaledTimelinePoints.forEach(p => {
      const v = p[key] || 0;
      sum += v;
      if (v > (maxPt[key] || 0)) maxPt = p;
      if (v < (minPt[key] || 0)) minPt = p;
    });

    const avg = +(sum / scaledTimelinePoints.length).toFixed(2);
    return { maxPt, minPt, avg, key };
  }, [scaledTimelinePoints, linearMetric]);

  // Active Hovered Point Details
  const hoveredPointData = hoveredPointIndex !== null ? scaledTimelinePoints[hoveredPointIndex] : null;

  // KPI Detail Breakdown Modal (Revenue, Received, Expense, Credit, Profit)
  const renderKpiDetailModal = () => {
    if (!activeKpiModal) return null;

    const closeModal = () => setActiveKpiModal(null);

    // Compute company-wise revenue breakdown for Gross Revenue modal
    const companyRevenueBreakdown = (() => {
      const map = {
        BPCL: { name: 'BPCL', amount: 0, count: 0, color: '#10b981' },
        KCCL: { name: 'KCCL', amount: 0, count: 0, color: '#f59e0b' },
        RELIANCE: { name: 'Reliance', amount: 0, count: 0, color: '#ec4899' },
        IOCL: { name: 'IOCL', amount: 0, count: 0, color: '#2563eb' },
        OTHERS: { name: 'Others', amount: 0, count: 0, color: '#64748b' }
      };
      (metrics?.loadingsList || []).forEach(l => {
        const comp = (l.companyName || l.company || '').toUpperCase();
        const amt = Number(l.estimatedFreight || l.freightAmount || 0);
        if (comp.includes('BPCL')) {
          map.BPCL.amount += amt;
          map.BPCL.count += 1;
        } else if (comp.includes('KCCL')) {
          map.KCCL.amount += amt;
          map.KCCL.count += 1;
        } else if (comp.includes('RELIANCE')) {
          map.RELIANCE.amount += amt;
          map.RELIANCE.count += 1;
        } else if (comp.includes('IOCL')) {
          map.IOCL.amount += amt;
          map.IOCL.count += 1;
        } else {
          map.OTHERS.amount += amt;
          map.OTHERS.count += 1;
        }
      });
      return map;
    })();

    // Compute company-wise receipts breakdown for Actual Received modal (incorporating Freight Master collections)
    const companyReceiptsBreakdown = (() => {
      const map = {
        OMLV: { name: 'OMLV', amount: 0, count: 0, color: '#2563eb' },
        OMT: { name: 'OMT (Omm Maa)', amount: 0, count: 0, color: '#10b981' },
        BPCL: { name: 'BPCL', amount: 0, count: 0, color: '#059669' },
        KCCL: { name: 'KCCL', amount: 0, count: 0, color: '#f59e0b' },
        RELIANCE: { name: 'Reliance', amount: 0, count: 0, color: '#ec4899' },
        OTHERS: { name: 'Others', amount: 0, count: 0, color: '#64748b' }
      };

      const sheetList = metrics?.accounts?.freightSheetList || [];
      if (sheetList.length > 0) {
        sheetList.forEach(r => {
          const comp = String(r.engagedIn || r.company || '').toUpperCase();
          const amt = Number(r.freight || 0);
          if (comp.includes('OMLV')) {
            map.OMLV.amount += amt;
            map.OMLV.count += 1;
          } else if (comp.includes('OMT') || comp.includes('OMM MAA')) {
            map.OMT.amount += amt;
            map.OMT.count += 1;
          } else if (comp.includes('BPCL')) {
            map.BPCL.amount += amt;
            map.BPCL.count += 1;
          } else if (comp.includes('KCCL')) {
            map.KCCL.amount += amt;
            map.KCCL.count += 1;
          } else if (comp.includes('RELIANCE')) {
            map.RELIANCE.amount += amt;
            map.RELIANCE.count += 1;
          } else {
            map.OTHERS.amount += amt;
            map.OTHERS.count += 1;
          }
        });
      } else {
        (metrics?.accounts?.paymentsList || []).forEach(p => {
          const comp = (p.customerName || p.companyName || '').toUpperCase();
          const amt = Number(p.amount || 0);
          if (comp.includes('OMLV')) {
            map.OMLV.amount += amt;
            map.OMLV.count += 1;
          } else if (comp.includes('BPCL')) {
            map.BPCL.amount += amt;
            map.BPCL.count += 1;
          } else if (comp.includes('KCCL')) {
            map.KCCL.amount += amt;
            map.KCCL.count += 1;
          } else if (comp.includes('RELIANCE')) {
            map.RELIANCE.amount += amt;
            map.RELIANCE.count += 1;
          } else {
            map.OTHERS.amount += amt;
            map.OTHERS.count += 1;
          }
        });
      }
      return map;
    })();

    return (
      <div className={styles.kpiModalOverlay} onClick={closeModal}>
        <div className={styles.kpiModalContent} onClick={(e) => e.stopPropagation()}>
          {/* 1. GROSS REVENUE DRILLDOWN */}
          {activeKpiModal === 'revenue' && (
            <>
              <div className={styles.kpiModalHeader}>
                <div className={styles.kpiModalHeaderLeft}>
                  <div className={styles.kpiModalIconBox} style={{ background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb' }}>
                    <TrendingUp size={22} />
                  </div>
                  <div>
                    <h3 className={styles.kpiModalTitle}>1. Gross Freight Revenue &amp; Billings</h3>
                    <div className={styles.kpiModalSubtitle}>
                      Invoiced freight trips from TT Loadings &amp; approved Freight Master schedules
                    </div>
                  </div>
                </div>
                <button type="button" className={styles.kpiModalCloseBtn} onClick={closeModal} title="Close Modal">
                  <X size={18} />
                </button>
              </div>

              <div className={styles.kpiModalBody}>
                <div className={styles.kpiSummaryHighlight} style={{ borderLeft: '4px solid #2563eb' }}>
                  <div>
                    <div className={styles.kpiSummaryHighlightLabel}>Total Gross Freight Revenue</div>
                    <div className={styles.kpiSummaryHighlightValue} style={{ color: '#2563eb' }}>
                      {formatCurrency(monthlyRevenue)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={styles.kpiSummaryHighlightLabel}>Total Dispatched Trips</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {(metrics?.loadingsList || []).length} Trips
                    </div>
                  </div>
                </div>

                {/* Company Breakdown Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                  {Object.values(companyRevenueBreakdown).map(c => (
                    <div
                      key={c.name}
                      style={{
                        background: 'var(--bg-app)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '8px 10px',
                        borderLeft: `3.5px solid ${c.color}`
                      }}
                    >
                      <div style={{ fontSize: '11px', fontWeight: 800, color: c.color }}>{c.name}</div>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                        {formatCurrency(c.amount)}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{c.count} trips billed</div>
                    </div>
                  ))}
                </div>

                {(metrics?.loadingsList || []).length > 0 ? (
                  <div className={styles.kpiModalTableWrapper}>
                    <table className={styles.kpiModalTable}>
                      <thead>
                        <tr>
                          <th>Loading #</th>
                          <th>Date</th>
                          <th>TT Number</th>
                          <th>Company</th>
                          <th>From Plant</th>
                          <th>Destination RO</th>
                          <th>Freight (₹)</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(metrics?.loadingsList || []).map((l, idx) => (
                          <tr key={l.id || idx}>
                            <td><strong>{l.loadingNumber || l.refNumber || `TT-LDG-${idx + 1}`}</strong></td>
                            <td>{l.date || l.loadingDate || 'Today'}</td>
                            <td><span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{l.ttNumber}</span></td>
                            <td>{l.companyName || l.company || selectedCompany}</td>
                            <td>{l.plantName || l.fromPlantName || l.fromLocation || '—'}</td>
                            <td>{l.roName || l.toRoName || l.destination || '—'}</td>
                            <td style={{ fontWeight: 800, color: '#2563eb' }}>
                              {formatCurrency(Number(l.estimatedFreight || l.freightAmount || 0))}
                            </td>
                            <td>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                                background: l.status === 'Delivered' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                                color: l.status === 'Delivered' ? '#059669' : '#2563eb'
                              }}>
                                {l.status || 'Dispatched'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className={styles.kpiModalEmptyBox}>
                    <Truck size={36} style={{ color: '#2563eb', opacity: 0.7 }} />
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>No Freight Billings Recorded Yet</strong>
                    <p style={{ margin: 0, fontSize: '12px', maxWidth: '420px', lineHeight: 1.4 }}>
                      Trip dispatches logged via &quot;+ TT Loading&quot; or Loading Suite will calculate freight billing based on approved Freight Master distance slabs and appear here.
                    </p>
                  </div>
                )}
              </div>

              <div className={styles.kpiModalFooter}>
                <button type="button" className={styles.kpiModalDismissBtn} onClick={closeModal}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.kpiModalActionBtn}
                  onClick={() => {
                    closeModal();
                    onNavigate('tt-loading-suite');
                  }}
                >
                  <Truck size={14} />
                  <span>+ Create TT Loading</span>
                </button>
              </div>
            </>
          )}

          {/* 2. ACTUAL RECEIVED DRILLDOWN */}
          {activeKpiModal === 'received' && (
            <>
              <div className={styles.kpiModalHeader}>
                <div className={styles.kpiModalHeaderLeft}>
                  <div className={styles.kpiModalIconBox} style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
                    <DollarSign size={22} />
                  </div>
                  <div>
                    <h3 className={styles.kpiModalTitle}>2. Actual Received &amp; Freight Realization</h3>
                    <div className={styles.kpiModalSubtitle}>
                      Customer bank credits, RTGS/NEFT inflows &amp; Freight Master realizations
                    </div>
                  </div>
                </div>
                <button type="button" className={styles.kpiModalCloseBtn} onClick={closeModal} title="Close Modal">
                  <X size={18} />
                </button>
              </div>

              <div className={styles.kpiModalBody}>
                <div className={styles.kpiSummaryHighlight} style={{ borderLeft: '4px solid #10b981' }}>
                  <div>
                    <div className={styles.kpiSummaryHighlightLabel}>Total Bank Realized Collections</div>
                    <div className={styles.kpiSummaryHighlightValue} style={{ color: '#10b981' }}>
                      {formatCurrency(actualReceived)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={styles.kpiSummaryHighlightLabel}>Pending Customer Receivables</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#f59e0b' }}>
                      {formatCurrency(Math.max(0, monthlyRevenue - actualReceived))}
                    </div>
                  </div>
                </div>

                {/* Company Receipts Breakdown */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                  {Object.values(companyReceiptsBreakdown).map(c => (
                    <div
                      key={c.name}
                      style={{
                        background: 'var(--bg-app)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '8px 10px',
                        borderLeft: `3.5px solid ${c.color}`
                      }}
                    >
                      <div style={{ fontSize: '11px', fontWeight: 800, color: c.color }}>{c.name}</div>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                        {formatCurrency(c.amount)}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{c.count} remittances logged</div>
                    </div>
                  ))}
                </div>

                {/* Dynamic Table: Freight Master Realizations & Bank Receipts */}
                {(metrics?.accounts?.freightSheetList || []).length > 0 ? (
                  <div className={styles.kpiModalTableWrapper}>
                    <div style={{ padding: '8px 12px', background: 'rgba(37, 99, 235, 0.08)', borderRadius: '6px', marginBottom: '8px', fontSize: '12px', fontWeight: 700, color: '#1e40af', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Freight Master Fleet Realizations &amp; Company Dispatches</span>
                      <span style={{ fontSize: '11px', background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: '4px' }}>
                        {(metrics?.accounts?.freightSheetList || []).length} Vehicles Monitored
                      </span>
                    </div>
                    <table className={styles.kpiModalTable}>
                      <thead>
                        <tr>
                          <th>SL</th>
                          <th>TT Number</th>
                          <th>Company / Client</th>
                          <th>Trips</th>
                          <th>RTKM</th>
                          <th>Capacity (KL)</th>
                          <th>Freight Received (₹)</th>
                          <th>HSD Ratio</th>
                          <th>Driver Salary (₹)</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(metrics?.accounts?.freightSheetList || []).map((r, idx) => (
                          <tr key={r.id || idx}>
                            <td><strong>{r.slNo || idx + 1}</strong></td>
                            <td><span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.ttNo}</span></td>
                            <td>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '4px',
                                fontSize: '11px',
                                fontWeight: 700,
                                background: r.engagedIn === 'OMT' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                                color: r.engagedIn === 'OMT' ? '#059669' : '#1d4ed8'
                              }}>
                                {r.engagedIn || 'OMLV'}
                              </span>
                            </td>
                            <td>{r.noOfTrips}</td>
                            <td>{r.rtkm} km</td>
                            <td>{r.kl ? `${r.kl} KL` : '—'}</td>
                            <td style={{ fontWeight: 800, color: '#10b981' }}>
                              {formatCurrency(Number(r.freight || 0))}
                            </td>
                            <td>{r.hsdRatio ? `${r.hsdRatio}%` : '—'}</td>
                            <td style={{ color: 'var(--text-secondary)' }}>{formatCurrency(Number(r.driverSalary || 0))}</td>
                            <td>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontSize: '10px',
                                fontWeight: 700,
                                background: 'rgba(16, 185, 129, 0.12)',
                                color: '#059669'
                              }}>
                                Realized
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (metrics?.accounts?.paymentsList || []).length > 0 ? (
                  <div className={styles.kpiModalTableWrapper}>
                    <table className={styles.kpiModalTable}>
                      <thead>
                        <tr>
                          <th>Voucher #</th>
                          <th>Date</th>
                          <th>Customer / Company</th>
                          <th>Payment Mode</th>
                          <th>Reference / UTR #</th>
                          <th>Realized Amount (₹)</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(metrics?.accounts?.paymentsList || []).map((p, idx) => (
                          <tr key={p.id || idx}>
                            <td><strong>{p.voucherNumber || p.receiptNumber || `RCP-${idx + 1}`}</strong></td>
                            <td>{p.date || 'Today'}</td>
                            <td>{p.customerName || p.companyName || selectedCompany}</td>
                            <td>
                              <span style={{ padding: '2px 7px', borderRadius: '6px', background: 'var(--bg-app)', border: '1px solid var(--border-color)', fontSize: '11px', fontWeight: 700 }}>
                                {p.paymentMode || 'NEFT/RTGS'}
                              </span>
                            </td>
                            <td><span style={{ fontFamily: 'monospace' }}>{p.referenceNumber || p.utrNumber || '—'}</span></td>
                            <td style={{ fontWeight: 800, color: '#10b981' }}>
                              {formatCurrency(Number(p.amount || 0))}
                            </td>
                            <td>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                                background: 'rgba(16, 185, 129, 0.12)',
                                color: '#059669'
                              }}>
                                Realized
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className={styles.kpiModalEmptyBox}>
                    <Receipt size={36} style={{ color: '#10b981', opacity: 0.7 }} />
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>No Realized Bank Receipts Found</strong>
                    <p style={{ margin: 0, fontSize: '12px', maxWidth: '420px', lineHeight: 1.4 }}>
                      Customer payments, RTGS credits, or bank remittances recorded in Accounts Hub (Section 4.1) will appear here.
                    </p>
                  </div>
                )}
              </div>

              <div className={styles.kpiModalFooter}>
                <button type="button" className={styles.kpiModalDismissBtn} onClick={closeModal}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.kpiModalActionBtn}
                  onClick={() => {
                    closeModal();
                    onNavigate('account-admin-suite');
                  }}
                >
                  <DollarSign size={14} />
                  <span>Open Accounts Hub</span>
                </button>
              </div>
            </>
          )}

          {/* 3. TOTAL EXPENSE OUTFLOW DRILLDOWN */}
          {activeKpiModal === 'expense' && (
            <>
              <div className={styles.kpiModalHeader}>
                <div className={styles.kpiModalHeaderLeft}>
                  <div className={styles.kpiModalIconBox} style={{ background: 'rgba(244, 63, 94, 0.12)', color: '#f43f5e' }}>
                    <Receipt size={22} />
                  </div>
                  <div>
                    <h3 className={styles.kpiModalTitle}>3. Total Operating Expense Outflow</h3>
                    <div className={styles.kpiModalSubtitle}>
                      Complete breakdown across all 11 standardized statutory expense categories
                    </div>
                  </div>
                </div>
                <button type="button" className={styles.kpiModalCloseBtn} onClick={closeModal} title="Close Modal">
                  <X size={18} />
                </button>
              </div>

              <div className={styles.kpiModalBody}>
                <div className={styles.kpiSummaryHighlight} style={{ borderLeft: '4px solid #f43f5e' }}>
                  <div>
                    <div className={styles.kpiSummaryHighlightLabel}>Total Operating Outflow</div>
                    <div className={styles.kpiSummaryHighlightValue} style={{ color: '#f43f5e' }}>
                      {formatCurrency(totalScaledExpense)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={styles.kpiSummaryHighlightLabel}>Active Expense Heads</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {liveExpenses.filter(e => e.amount > 0).length} of 11 Heads
                    </div>
                  </div>
                </div>

                <div className={styles.kpiModalTableWrapper}>
                  <table className={styles.kpiModalTable}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Expense Category</th>
                        <th>Description / Coverage</th>
                        <th>Amount (₹)</th>
                        <th>% Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scaledExpenses.map((cat, idx) => {
                        const Icon = cat.icon || Receipt;
                        return (
                          <tr key={cat.id}>
                            <td style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{
                                  width: '26px',
                                  height: '26px',
                                  borderRadius: '6px',
                                  background: `${cat.color}15`,
                                  color: cat.color,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}>
                                  <Icon size={14} />
                                </div>
                                <strong style={{ color: 'var(--text-primary)' }}>{cat.name}</strong>
                              </div>
                            </td>
                            <td style={{ color: 'var(--text-secondary)' }}>{cat.sub}</td>
                            <td style={{ fontWeight: 800, color: cat.amount > 0 ? cat.color : 'var(--text-muted)' }}>
                              {formatCurrency(cat.amount)}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{
                                  flex: 1,
                                  height: '6px',
                                  background: 'var(--border-color)',
                                  borderRadius: '999px',
                                  overflow: 'hidden',
                                  minWidth: '50px'
                                }}>
                                  <div style={{
                                    height: '100%',
                                    width: `${cat.percent}%`,
                                    background: cat.color,
                                    borderRadius: '999px'
                                  }} />
                                </div>
                                <span style={{ fontSize: '11px', fontWeight: 700, minWidth: '36px' }}>
                                  {cat.percent}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={styles.kpiModalFooter}>
                <button type="button" className={styles.kpiModalDismissBtn} onClick={closeModal}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.kpiModalActionBtn}
                  onClick={() => {
                    closeModal();
                    onNavigate('driver-expense-suite');
                  }}
                >
                  <Receipt size={14} />
                  <span>Open Expense Suite</span>
                </button>
              </div>
            </>
          )}

          {/* 4. CREDIT OUTSTANDING DRILLDOWN */}
          {activeKpiModal === 'credit' && (
            <>
              <div className={styles.kpiModalHeader}>
                <div className={styles.kpiModalHeaderLeft}>
                  <div className={styles.kpiModalIconBox} style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
                    <CreditCard size={22} />
                  </div>
                  <div>
                    <h3 className={styles.kpiModalTitle}>4. Vendor Credit Outstanding Radar</h3>
                    <div className={styles.kpiModalSubtitle}>
                      Payable dues across Petrol Pumps, Garage Workshops &amp; Spare Parts Suppliers
                    </div>
                  </div>
                </div>
                <button type="button" className={styles.kpiModalCloseBtn} onClick={closeModal} title="Close Modal">
                  <X size={18} />
                </button>
              </div>

              <div className={styles.kpiModalBody}>
                <div className={styles.kpiSummaryHighlight} style={{ borderLeft: '4px solid #f59e0b' }}>
                  <div>
                    <div className={styles.kpiSummaryHighlightLabel}>Total Credit Outstanding Payable</div>
                    <div className={styles.kpiSummaryHighlightValue} style={{ color: '#d97706' }}>
                      {formatCurrency(totalVendorRemaining)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={styles.kpiSummaryHighlightLabel}>Vendor Status</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: totalVendorRemaining > 0 ? '#ef4444' : '#059669' }}>
                      {totalVendorRemaining > 0 ? 'Dues Outstanding' : 'All Settled'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  {/* Petrol Pumps */}
                  <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--bg-app)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <Fuel size={18} style={{ color: '#0284c7' }} />
                      <strong style={{ fontSize: '13px' }}>Petrol Pumps (Fuel Credit)</strong>
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: '#0284c7', marginBottom: '4px' }}>
                      {formatCurrency(pumpPending)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      Terminal &amp; highway diesel (HSD) fuel credit
                    </div>
                  </div>

                  {/* Garages */}
                  <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--bg-app)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <Wrench size={18} style={{ color: '#f59e0b' }} />
                      <strong style={{ fontSize: '13px' }}>Garage Workshops</strong>
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: '#f59e0b', marginBottom: '4px' }}>
                      {formatCurrency(liveGaragePending)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      Mechanical repair &amp; labour billing dues
                    </div>
                  </div>

                  {/* Spares */}
                  <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--bg-app)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <Package size={18} style={{ color: '#8b5cf6' }} />
                      <strong style={{ fontSize: '13px' }}>Spare Parts Suppliers</strong>
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: '#8b5cf6', marginBottom: '4px' }}>
                      {formatCurrency(liveSparePending)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      Tyres, brake parts, leaf springs &amp; consumables
                    </div>
                  </div>
                </div>

                {totalVendorRemaining === 0 && (
                  <div className={styles.kpiModalEmptyBox} style={{ padding: '24px 16px' }}>
                    <CheckCircle2 size={32} style={{ color: '#10b981' }} />
                    <strong style={{ fontSize: '13.5px', color: 'var(--text-primary)' }}>Zero Outstanding Vendor Credit</strong>
                    <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      All vendor credit ledgers are fully balanced.
                    </p>
                  </div>
                )}
              </div>

              <div className={styles.kpiModalFooter}>
                <button type="button" className={styles.kpiModalDismissBtn} onClick={closeModal}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.kpiModalActionBtn}
                  onClick={() => {
                    closeModal();
                    onNavigate('vendor-master');
                  }}
                >
                  <CreditCard size={14} />
                  <span>Open Vendor Master</span>
                </button>
              </div>
            </>
          )}

          {/* 5. NET OPERATING PROFIT DRILLDOWN */}
          {activeKpiModal === 'profit' && (
            <>
              <div className={styles.kpiModalHeader}>
                <div className={styles.kpiModalHeaderLeft}>
                  <div className={styles.kpiModalIconBox} style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669' }}>
                    <Scale size={22} />
                  </div>
                  <div>
                    <h3 className={styles.kpiModalTitle}>5. Net Operating Profit &amp; P&amp;L Analysis</h3>
                    <div className={styles.kpiModalSubtitle}>
                      Consolidated operating profit equation derived from freight billing, expenses &amp; credit
                    </div>
                  </div>
                </div>
                <button type="button" className={styles.kpiModalCloseBtn} onClick={closeModal} title="Close Modal">
                  <X size={18} />
                </button>
              </div>

              <div className={styles.kpiModalBody}>
                <div className={styles.kpiSummaryHighlight} style={{ borderLeft: '4px solid #059669' }}>
                  <div>
                    <div className={styles.kpiSummaryHighlightLabel}>Net Operating Profit / (Loss)</div>
                    <div className={styles.kpiSummaryHighlightValue} style={{ color: netProfitLoss >= 0 ? '#059669' : '#ef4444' }}>
                      {netProfitLoss > 0 ? `+ ${formatCurrency(netProfitLoss)}` : formatCurrency(netProfitLoss)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={styles.kpiSummaryHighlightLabel}>Operating Margin</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: netProfitLoss >= 0 ? '#059669' : '#ef4444' }}>
                      {monthlyRevenue > 0 ? `${((netProfitLoss / monthlyRevenue) * 100).toFixed(1)}%` : '0.0%'}
                    </div>
                  </div>
                </div>

                {/* Mathematical Equation Card */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className={styles.equationRow}>
                    <span>(+) Gross Invoiced Freight Revenue</span>
                    <strong style={{ color: '#0284c7' }}>{formatCurrency(monthlyRevenue)}</strong>
                  </div>
                  <div className={styles.equationRow}>
                    <span>(-) Total Operating Expense Outflow</span>
                    <strong style={{ color: '#f43f5e' }}>- {formatCurrency(totalScaledExpense)}</strong>
                  </div>
                  <div className={styles.equationRow}>
                    <span>(-) Vendor Credit Outstanding Payable</span>
                    <strong style={{ color: '#d97706' }}>- {formatCurrency(totalVendorRemaining)}</strong>
                  </div>
                  <div className={styles.equationRowTotal}>
                    <span>(=) Net Operating Profit</span>
                    <span>{netProfitLoss > 0 ? `+ ${formatCurrency(netProfitLoss)}` : formatCurrency(netProfitLoss)}</span>
                  </div>
                </div>

                <div style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  background: 'var(--bg-app)',
                  border: '1px solid var(--border-color)',
                  fontSize: '11.5px',
                  color: 'var(--text-secondary)'
                }}>
                  <strong>Operational Health: </strong>
                  {monthlyRevenue === 0 && totalScaledExpense === 0
                    ? 'Clean slate initial state. As trips and expenses are recorded, live profit margins will be dynamically calculated.'
                    : netProfitLoss >= 0
                      ? 'Fleet is operating with positive cash profit and healthy operating margins.'
                      : 'Current period expenses or credit dues exceed recognized freight billing.'}
                </div>
              </div>

              <div className={styles.kpiModalFooter}>
                <button type="button" className={styles.kpiModalDismissBtn} onClick={closeModal}>
                  Close
                </button>
                <button
                  type="button"
                  className={styles.kpiModalActionBtn}
                  onClick={() => {
                    closeModal();
                    onNavigate('vehicle-khata');
                  }}
                >
                  <BookOpen size={14} />
                  <span>Open Vehicle Ledger</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.dashboardContainer}>
      {/* 1. UNIFIED COMMAND TOOLBAR */}
      <div className="omlv-toolbar-split">
        <div className="omlv-toolbar-left">
          <span className="omlv-pill">
            <span className={styles.statusIndicator} />
            <span>{currentCompanyFactor.name}</span>
          </span>
        </div>

        <div className="omlv-toolbar-actions">
          <button
            type="button"
            className="omlv-btn omlv-btn-primary"
            onClick={() => onNavigate('tt-loading-suite')}
            title="TT Loading & Dispatch"
          >
            <Truck size={15} />
            <span>TT Loading</span>
          </button>
          <button
            type="button"
            className="omlv-btn"
            onClick={() => onNavigate('account-admin-suite')}
            title="Accounts & Ledgers Hub"
          >
            <CreditCard size={15} />
            <span>Accounts Hub</span>
          </button>
          <button
            type="button"
            className="omlv-btn"
            onClick={() => onNavigate('fleet-supervisor-hub')}
            title="Supervisor Hub"
          >
            <Wrench size={15} />
            <span>Supervisor Hub</span>
          </button>
          <button
            type="button"
            className="omlv-btn"
            onClick={() => onNavigate('mobil-oil-hub')}
            title="Mobil / Engine Oil Stock & Consumption"
          >
            <Droplet size={15} />
            <span>Mobil Oil</span>
          </button>
          <button
            type="button"
            className="omlv-btn"
            onClick={() => onNavigate('vehicle-khata')}
            title="Vehicle Ledger"
          >
            <BookOpen size={15} />
            <span>Vehicle Ledger</span>
          </button>
          <button
            type="button"
            className="omlv-btn"
            onClick={onOpenDueModal}
            title="Vehicle Document Expiry Vault"
          >
            <ShieldCheck size={15} />
            <span>Doc Vault</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. EXECUTIVE FILTER TOOLBAR (Date Range / Period + Operating Company)      */}
      {/* ========================================================================= */}
      <section className={styles.filterCard}>
        <div className={styles.filterTopRow}>
          {/* Operating Company Filter */}
          <div className={styles.filterGroup}>
            <span className={styles.filterSectionLabel}>
              <Building size={14} className={styles.filterIcon} />
              <span>Operating Company:</span>
            </span>
            <div className={styles.pillGroup}>
              <button
                key="ALL"
                type="button"
                className={`${styles.filterPill} ${selectedCompany === 'ALL' ? styles.filterPillActive : ''}`}
                onClick={() => setSelectedCompany('ALL')}
              >
                <span>All Companies</span>
              </button>
              {companiesList.map(comp => {
                const compKey = (comp.code || comp.name || comp.id || '').toUpperCase();
                return (
                  <button
                    key={comp.id || compKey}
                    type="button"
                    className={`${styles.filterPill} ${selectedCompany === compKey ? styles.filterPillActive : ''}`}
                    onClick={() => setSelectedCompany(compKey)}
                  >
                    <span>{comp.name || comp.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Period Presets */}
          <div className={styles.filterGroup}>
            <span className={styles.filterSectionLabel}>
              <Calendar size={14} className={styles.filterIcon} />
              <span>Time Period:</span>
            </span>
            <div className={styles.pillGroup}>
              {PERIOD_PRESETS.map(p => (
                <button
                  key={p.id}
                  type="button"
                  className={`${styles.filterPill} ${selectedPeriod === p.id ? styles.filterPillActive : ''}`}
                  onClick={() => handlePeriodChange(p.id)}
                  title={p.sub}
                >
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Date Inputs & Active Period Feedback */}
        <div className={styles.filterBottomRow}>
          <div className={styles.dateInputsContainer}>
            <div className={styles.dateInputWrapper}>
              <label className={styles.dateLabel}>From Date:</label>
              <input
                type="date"
                className={styles.dateInput}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setSelectedPeriod('CUSTOM');
                }}
              />
            </div>
            <div className={styles.dateInputWrapper}>
              <label className={styles.dateLabel}>To Date:</label>
              <input
                type="date"
                className={styles.dateInput}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setSelectedPeriod('CUSTOM');
                }}
              />
            </div>
          </div>

          <div className={styles.filterSummaryText}>
            <span>Active Range: <strong>{startDate}</strong> to <strong>{endDate}</strong></span>
            <span className={styles.dotDivider}>&bull;</span>
            <span>Scaling Multiplier: <strong>{combinedFactor}x</strong></span>
            {selectedPeriod !== 'THIS_MONTH' && (
              <button
                type="button"
                className={styles.resetFilterSmallBtn}
                onClick={() => {
                  handlePeriodChange('THIS_MONTH');
                  setSelectedCompany('ALL');
                }}
              >
                <RefreshCw size={12} />
                <span>Reset to Default</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {isLoading ? (
        <PageLoader message="Loading Executive Fleet & Financial Intelligence..." />
      ) : (
        <>
          {/* ========================================================================= */}
          {/* 2.5 OWNER FINANCIAL COMMAND CENTER (12 STRATEGIC PILLARS - SHOWN AT TOP)   */}
          {/* ========================================================================= */}
          <section className={styles.ownerCommandCard}>
            <div
              className={styles.ownerCommandHeaderRow}
              onClick={() => setShowOwnerPillars(v => !v)}
              style={{ cursor: 'pointer', marginBottom: showOwnerPillars ? undefined : 0 }}
            >
              <div className={styles.ownerCommandTitleGroup}>
                <div className={styles.ownerCommandIconSquare}>
                  <Scale size={18} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 className={styles.ownerCommandHeading}>Owner Financial Command Center</h2>
                    <span className={styles.ownerSuperAdminPill}>12 PILLARS</span>
                  </div>
                  <span className={styles.ownerCommandSubtext}>
                    {showOwnerPillars ? 'Click to collapse modules' : 'Click to expand all 12 financial & compliance control shortcuts'}
                  </span>
                </div>
              </div>
              <div className={styles.ownerCommandMeta} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className={styles.ownerCommandLiveIndicator}>
                  <span className={styles.greenDot} />
                  <span>Live P&amp;L</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowOwnerPillars(v => !v); }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface-elevated)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <span>{showOwnerPillars ? 'Hide' : 'Show Modules'}</span>
                  <ChevronRight size={14} style={{ transform: showOwnerPillars ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.18s ease' }} />
                </button>
              </div>
            </div>

            {showOwnerPillars && (
            <div className={styles.ownerCommandGrid}>
              {ownerCommandPillars.map((p) => {
                const Icon = p.icon;
                return (
                  <div
                    key={p.num}
                    className={styles.ownerCommandTile}
                    onClick={() => {
                      if (p.action === 'openDueModal') onOpenDueModal();
                      else onNavigate(p.path);
                    }}
                    style={{ borderLeft: `3.5px solid ${p.color}` }}
                    title={`Open ${p.title} (${p.subtitle})`}
                  >
                    <div
                      className={styles.ownerCommandIconBox}
                      style={{ background: `${p.color}15`, color: p.color }}
                    >
                      <Icon size={18} />
                    </div>
                    <div className={styles.ownerCommandContent}>
                      <div className={styles.ownerCommandTitleRow}>
                        <span className={styles.ownerCommandTitle}>
                          <span style={{ fontFamily: 'monospace', color: p.color, marginRight: '4px', fontSize: '11px' }}>{p.num}.</span>
                          {p.title}
                        </span>
                        <span
                          className={styles.ownerCommandMetricBadge}
                          style={{ background: `${p.color}12`, color: p.color, border: `1px solid ${p.color}30` }}
                        >
                          {p.metric}
                        </span>
                      </div>
                      <div className={styles.ownerCommandSubtitleRow}>
                        <span className={styles.ownerCommandSubtitle}>{p.subtitle}</span>
                      </div>
                    </div>
                    <ChevronRight size={16} className={styles.ownerCommandArrow} style={{ color: p.color }} />
                  </div>
                );
              })}
            </div>
            )}
          </section>

          {/* ========================================================================= */}
          {/* 3. TOP 5 EXECUTIVE METRIC CARDS (Clean Thin Outlines, High Contrast)       */}
          {/* ========================================================================= */}
          <section className={styles.kpiRow}>
            {/* Metric 1: Gross Revenue */}
            <div
              className={`${styles.kpiCard} ${styles.kpiBorderRevenue}`}
              onClick={() => setActiveKpiModal('revenue')}
              style={{ cursor: 'pointer' }}
              title="Click to view Gross Freight Invoices & Trips"
            >
              <div className={styles.kpiHeaderRow}>
                <span className={styles.kpiIndexNumber}>01</span>
                <div className={styles.kpiIconBox} style={{ background: 'rgba(37, 99, 235, 0.1)', color: '#2563eb' }}>
                  <TrendingUp size={18} />
                </div>
              </div>
              <div className={styles.kpiTitle}>1. Gross Revenue</div>
              <div className={styles.kpiMainValue} style={{ color: '#2563eb' }}>
                {formatCurrency(monthlyRevenue)}
              </div>
              <div className={styles.kpiFooter}>
                <span className={styles.kpiSubtitle}>Gross freight billing across fleet</span>
              </div>
            </div>

            {/* Metric 2: Actual Amount Received */}
            <div
              className={`${styles.kpiCard} ${styles.kpiBorderReceived}`}
              onClick={() => setActiveKpiModal('received')}
              style={{ cursor: 'pointer' }}
              title="Click to view Freight Master Realizations & Bank Receipts"
            >
              <div className={styles.kpiHeaderRow}>
                <span className={styles.kpiIndexNumber}>02</span>
                <div className={styles.kpiIconBox} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                  <DollarSign size={18} />
                </div>
              </div>
              <div className={styles.kpiTitle}>2. Actual Received</div>
              <div className={styles.kpiMainValue} style={{ color: '#10b981' }}>
                {formatCurrency(actualReceived)}
              </div>
              <div className={styles.kpiFooter}>
                <span className={styles.kpiSubtitle}>Realized from Freight Master &amp; Bank</span>
              </div>
            </div>

            {/* Metric 3: Total Expense Outflow */}
            <div
              className={`${styles.kpiCard} ${styles.kpiBorderExpense}`}
              onClick={() => setActiveKpiModal('expense')}
              style={{ cursor: 'pointer' }}
              title="Click to view 11 Operating Expense Heads breakdown"
            >
              <div className={styles.kpiHeaderRow}>
                <span className={styles.kpiIndexNumber}>03</span>
                <div className={styles.kpiIconBox} style={{ background: 'rgba(244, 63, 94, 0.1)', color: '#f43f5e' }}>
                  <Receipt size={18} />
                </div>
              </div>
              <div className={styles.kpiTitle}>3. Total Expense Outflow</div>
              <div className={styles.kpiMainValue} style={{ color: '#f43f5e' }}>
                {formatCurrency(totalScaledExpense)}
              </div>
              <div className={styles.kpiFooter}>
                <span className={styles.kpiSubtitle}>11 Statutory Fleet Expense Heads</span>
              </div>
            </div>

            {/* Metric 4: Credit Outstanding */}
            <div
              className={`${styles.kpiCard} ${styles.kpiBorderCredit}`}
              onClick={() => setActiveKpiModal('credit')}
              style={{ cursor: 'pointer' }}
              title="Click to view Vendor Credit Outstanding breakdown"
            >
              <div className={styles.kpiHeaderRow}>
                <span className={styles.kpiIndexNumber}>04</span>
                <div className={styles.kpiIconBox} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}>
                  <CreditCard size={18} />
                </div>
              </div>
              <div className={styles.kpiTitle}>4. Credit Outstanding</div>
              <div className={styles.kpiMainValue} style={{ color: '#d97706' }}>
                {formatCurrency(totalVendorRemaining)}
              </div>
              <div className={styles.kpiFooter}>
                <span className={styles.kpiSubtitle}>Petrol Pumps, Spares &amp; Workshops</span>
              </div>
            </div>

            {/* Metric 5: Net Profit Margin & Active Fleet */}
            <div
              className={`${styles.kpiCard} ${styles.kpiBorderProfit}`}
              onClick={() => setActiveKpiModal('profit')}
              style={{ cursor: 'pointer' }}
              title="Click to view Net Operating P&L statement"
            >
              <div className={styles.kpiHeaderRow}>
                <span className={styles.kpiIndexNumber}>05</span>
                <div className={styles.kpiIconBox} style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669' }}>
                  <Scale size={18} />
                </div>
              </div>
              <div className={styles.kpiTitle}>5. Net Operating Profit</div>
              <div className={styles.kpiMainValue} style={{ color: netProfitLoss > 0 ? '#059669' : (netProfitLoss < 0 ? '#ef4444' : 'var(--text-primary)') }}>
                {netProfitLoss > 0 ? `+ ${formatCurrency(netProfitLoss)}` : (netProfitLoss < 0 ? `- ${formatCurrency(Math.abs(netProfitLoss))}` : '₹ 0')}
              </div>
              <div className={styles.kpiFooter}>
                <span className={styles.kpiSubtitle}>{displayFleetCount > 0 ? `${displayFleetCount} Active TTs in Fleet` : '0 Active TTs in Fleet'}</span>
              </div>
            </div>
          </section>

          {/* ========================================================================= */}
          {/* 3.5 3-DAY LIVE TT LOADING & VEHICLE DISPATCH TRACKER                     */}
          {/*     Shows loading dispatches for 2 Days Ago, Yesterday, and Today        */}
          {/* ========================================================================= */}
          {(() => {
            const todayObj = new Date();
            const trackedDays = [2, 1, 0].map(offset => {
              const d = new Date(todayObj);
              d.setDate(d.getDate() - offset);
              const yyyy = d.getFullYear();
              const mm = String(d.getMonth() + 1).padStart(2, '0');
              const dd = String(d.getDate()).padStart(2, '0');
              const isoDate = `${yyyy}-${mm}-${dd}`;
              const formatted = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
              const label = offset === 0 ? 'Today (Live)' : offset === 1 ? 'Yesterday' : '2 Days Ago';
              return { offset, isoDate, formatted, label };
            });

            const isMatchDate = (item, isoDate) => {
              const raw = item.loadingDate || item.date || item.createdAt;
              if (!raw) return false;
              if (typeof raw === 'string') {
                if (raw.startsWith(isoDate)) return true;
                const parts = raw.split(/[-/]/);
                if (parts.length === 3) {
                  if (parts[0].length === 4) {
                    const norm = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
                    return norm === isoDate;
                  } else if (parts[2].length === 4) {
                    const norm = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                    return norm === isoDate;
                  }
                }
              }
              return false;
            };

            return (
              <section className={styles.tripTrackerSection}>
                <div className={styles.tripTrackerHeader}>
                  <div className={styles.tripTrackerTitleGroup}>
                    <div className={styles.tripTrackerIconBox}>
                      <Truck size={18} />
                    </div>
                    <div>
                      <h3 className={styles.tripTrackerHeading}>
                        <span>3-Day TT Loading &amp; Vehicle Dispatch Radar</span>
                        <span className={styles.ownerSuperAdminPill}>DISPATCH TRACKER</span>
                      </h3>
                      <span className={styles.tripTrackerSubtext}>
                        Tanker truck dispatches, loaded routes &amp; active trip status for Today, Yesterday, and 2 Days Ago
                      </span>
                    </div>
                  </div>

                  <div className={styles.tripTrackerActions} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className={styles.tripTrackerNavBtn}
                      onClick={() => onNavigate('tt-loading-suite')}
                      title="Open TT Loading & Logistics Suite"
                    >
                      <Truck size={13} />
                      <span>View All TT Loadings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowThreeDayTracker(v => !v)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 11px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-surface-elevated)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      <span>{showThreeDayTracker ? 'Hide' : 'Show'}</span>
                      <ChevronRight size={14} style={{ transform: showThreeDayTracker ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.18s ease' }} />
                    </button>
                  </div>
                </div>

                {showThreeDayTracker && (
                <div className={styles.tripTrackerGrid}>
                  {trackedDays.map((day) => {
                    const dayLoadings = (metrics?.loadingsList || []).filter(l => isMatchDate(l, day.isoDate));
                    const totalDayKL = dayLoadings.reduce((sum, l) => sum + Number(l.capacityKL || l.capacity || l.kl || 24), 0);
                    const totalDayFreight = dayLoadings.reduce((sum, l) => sum + Number(l.estimatedFreight || l.freightAmount || 0), 0);
                    const isToday = day.offset === 0;

                    return (
                      <div
                        key={day.isoDate}
                        className={`${styles.tripDayCard} ${isToday ? styles.tripDayCardToday : ''}`}
                      >
                        <div className={styles.tripDayHeader}>
                          <div className={styles.tripDayDateGroup}>
                            <div className={styles.tripDayBadgeRow}>
                              <span className={`${styles.tripDayBadge} ${isToday ? styles.tripDayBadgeLive : ''}`}>
                                {isToday && <span className={styles.tripDayLivePulse} />}
                                {day.label}
                              </span>
                            </div>
                            <span className={styles.tripDayDateText}>{day.formatted}</span>
                          </div>

                          <span className={`${styles.tripDayCountPill} ${dayLoadings.length === 0 ? styles.tripDayCountPillEmpty : ''}`}>
                            {dayLoadings.length > 0 ? `${dayLoadings.length} TTs Loaded` : '0 Loaded'}
                          </span>
                        </div>

                        <div className={styles.tripDayList}>
                          {dayLoadings.length > 0 ? (
                            dayLoadings.map((load, idx) => (
                              <div key={load.id || idx} className={styles.tripVehicleItem}>
                                <div className={styles.tripVehicleTopRow}>
                                  <span className={styles.tripVehicleTTNo}>
                                    <Truck size={13} color="#2563eb" />
                                    {load.ttNumber}
                                  </span>
                                  <span className={styles.tripVehicleCompanyTag}>
                                    {load.companyName || load.company || selectedCompany || 'OMLV'}
                                  </span>
                                </div>

                                <div className={styles.tripVehicleRouteRow} title={`${load.fromPlantName || load.plantName || load.fromLocation || 'Terminal'} → ${load.toRoName || load.roName || load.destination || 'RO Outlet'}`}>
                                  <span>{load.fromPlantName || load.plantName || load.fromLocation || 'Terminal'}</span>
                                  <span className={styles.tripVehicleRouteArrow}>&rarr;</span>
                                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {load.toRoName || load.roName || load.destination || 'RO Outlet'}
                                  </span>
                                </div>

                                <div className={styles.tripVehicleBottomRow}>
                                  <span className={styles.tripVehicleCapacity}>
                                    {load.capacityKL || load.capacity || 24} KL &bull; RTKM: {load.rtkm || '-'} km
                                  </span>
                                  <span className={styles.tripVehicleFreight}>
                                    {Number(load.estimatedFreight || load.freightAmount || 0) > 0 ? formatCurrency(Number(load.estimatedFreight || load.freightAmount)) : (load.status || 'Dispatched')}
                                  </span>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className={styles.tripDayEmptyState}>
                              <Truck size={24} className={styles.tripDayEmptyIcon} />
                              <span className={styles.tripDayEmptyText}>No dispatches on this day</span>
                              <span className={styles.tripDayEmptySub}>0 vehicles recorded</span>
                            </div>
                          )}
                        </div>

                        <div className={styles.tripDayFooter}>
                          <span>Total Dispatched: <strong>{totalDayKL} KL</strong></span>
                          <span className={styles.tripDayFooterTotal}>
                            {totalDayFreight > 0 ? formatCurrency(totalDayFreight) : '₹ 0'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}
              </section>
            );
          })()}

          {/* ========================================================================= */}
          {/* 4. FULL-WIDTH INTERACTIVE TIMELINE TREND GRAPH (Linear Curve vs Time)     */}
          {/*    Metric Selector: Revenue | Received | Expense | Net Profit | Compare   */}
          {/* ========================================================================= */}
          <section className={styles.linearChartCard}>
            <div className={styles.linearChartHeader}>
              <div className={styles.linearTitleGroup}>
                <div className={styles.linearIconCircle} style={{ background: `${activeMetricConfig.color}15`, color: activeMetricConfig.color }}>
                  <Activity size={18} />
                </div>
                <div>
                  <div className={styles.linearTitleRow}>
                    <h2 className={styles.linearMainTitle}>Interactive Financial Trajectory vs Time</h2>
                    <span className={styles.linearActiveBadge} style={{ background: `${activeMetricConfig.color}18`, color: activeMetricConfig.color }}>
                      {activeMetricConfig.label}
                    </span>
                  </div>
                  <span className={styles.linearSubtitleText}>
                    {activeMetricConfig.sub} &bull; Hover anywhere over the graph to inspect exact dates and values
                  </span>
                </div>
              </div>

              {/* Metric Selector Tabs */}
              <div className={styles.linearMetricTabs}>
                {[
                  { id: 'revenue', label: 'Gross Revenue', color: '#0284c7' },
                  { id: 'received', label: 'Cash Received', color: '#10b981' },
                  { id: 'expense', label: 'Expenses Outflow', color: '#f43f5e' },
                  { id: 'netProfit', label: 'Net Profit', color: '#059669' },
                  { id: 'comparative', label: 'Comparative (All)', color: '#0284c7' }
                ].map(m => (
                  <button
                    key={m.id}
                    type="button"
                    className={`${styles.linearTabButton} ${linearMetric === m.id ? styles.linearTabActive : ''}`}
                    onClick={() => setLinearMetric(m.id)}
                    style={linearMetric === m.id ? { borderColor: m.color, color: m.color, background: `${m.color}12` } : {}}
                  >
                    <span className={styles.tabDot} style={{ background: m.color }} />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Linear SVG Chart Canvas */}
            <div className={styles.linearSvgWrapper}>
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className={styles.linearSvg}
                onMouseLeave={() => setHoveredPointIndex(null)}
              >
                <defs>
                  {/* Soft Gradient Fill Under Area */}
                  <linearGradient id="metricAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeMetricConfig.color} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={activeMetricConfig.color} stopOpacity="0.0" />
                  </linearGradient>

                  {/* Glow filter for active point */}
                  <filter id="pointGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>

                {/* Horizontal Gridlines & Y-Axis Markers */}
                {[0, 0.25, 0.5, 0.75, 1.0].map((ratio, idx) => {
                  const y = (padTop + chartH) - ratio * chartH;
                  const val = (ratio * maxLinearValue).toFixed(1);
                  return (
                    <g key={idx}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="var(--border-color)"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 10}
                        y={y + 4}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="11"
                        fontFamily="monospace"
                      >
                        ₹{val}L
                      </text>
                    </g>
                  );
                })}

                {/* Area Fill for Single Metric */}
                {linearMetric !== 'comparative' && areaClosedPath && (
                  <path
                    d={areaClosedPath}
                    fill="url(#metricAreaGradient)"
                  />
                )}

                {/* Multi-series curves if 'comparative' */}
                {linearMetric === 'comparative' ? (
                  <>
                    <path
                      d={primaryLinePath}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d={receivedLinePath}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d={expenseLinePath}
                      fill="none"
                      stroke="#f43f5e"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <path
                    d={primaryLinePath}
                    fill="none"
                    stroke={activeMetricConfig.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}

                {/* X-Axis Month Day Labels */}
                {primaryPoints.map((pt, i) => (
                  <text
                    key={i}
                    x={pt.x}
                    y={svgHeight - 12}
                    textAnchor="middle"
                    fill={hoveredPointIndex === i ? 'var(--primary)' : 'var(--text-muted)'}
                    fontSize="11"
                    fontWeight={hoveredPointIndex === i ? '700' : '500'}
                  >
                    {pt.pt.day}
                  </text>
                ))}

                {/* Data Dots */}
                {primaryPoints.map((pt, i) => {
                  const isHovered = hoveredPointIndex === i;
                  return (
                    <circle
                      key={i}
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 6 : 3.5}
                      fill={isHovered ? activeMetricConfig.color : 'var(--bg-surface)'}
                      stroke={activeMetricConfig.color}
                      strokeWidth={isHovered ? 3 : 2}
                      filter={isHovered ? 'url(#pointGlow)' : 'none'}
                      style={{ transition: 'all 0.15s ease' }}
                    />
                  );
                })}

                {/* Vertical Cursor Guideline & Highlight when Hovered */}
                {hoveredPointIndex !== null && primaryPoints[hoveredPointIndex] && (
                  <g pointerEvents="none">
                    <line
                      x1={primaryPoints[hoveredPointIndex].x}
                      y1={padTop}
                      x2={primaryPoints[hoveredPointIndex].x}
                      y2={padTop + chartH}
                      stroke={activeMetricConfig.color}
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                  </g>
                )}

                {/* Invisible Hit Columns for Effortless Hovering */}
                {primaryPoints.map((pt, i) => {
                  const colW = chartW / primaryPoints.length;
                  return (
                    <rect
                      key={i}
                      x={pt.x - colW / 2}
                      y={padTop}
                      width={colW}
                      height={chartH}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredPointIndex(i)}
                    />
                  );
                })}
              </svg>

              {/* Floating Hover Tooltip Card */}
              {hoveredPointData && hoveredPointIndex !== null && (
                <div
                  className={styles.linearTooltipBox}
                  style={{
                    left: `${(primaryPoints[hoveredPointIndex].x / svgWidth) * 100}%`,
                    top: `${(primaryPoints[hoveredPointIndex].y / svgHeight) * 100}%`
                  }}
                >
                  <div className={styles.tooltipHeaderLine}>
                    <span className={styles.tooltipDateBadge}>📅 {hoveredPointData.fullDate}</span>
                    <span className={styles.tooltipIndexTag}>Point #{hoveredPointIndex + 1}</span>
                  </div>

                  <div className={styles.tooltipMetricRow}>
                    <span className={styles.tooltipMetricLabel}>
                      {linearMetric === 'comparative' ? 'Gross Revenue:' : `${activeMetricConfig.label}:`}
                    </span>
                    <strong className={styles.tooltipMetricValue} style={{ color: activeMetricConfig.color }}>
                      ₹ {linearMetric === 'comparative' ? hoveredPointData.revenue : hoveredPointData[linearMetric]} Lakhs
                    </strong>
                  </div>

                  <div className={styles.tooltipComparativeRow}>
                    <span>Rec: <strong>₹ {hoveredPointData.received}L</strong></span>
                    <span>&bull;</span>
                    <span>Exp: <strong>₹ {hoveredPointData.expense}L</strong></span>
                    <span>&bull;</span>
                    <span style={{ color: '#059669' }}>Profit: <strong>+₹ {hoveredPointData.netProfit}L</strong></span>
                  </div>
                </div>
              )}
            </div>

            {/* Linear Graph Summary Footer Bar */}
            <div className={styles.linearFooterBar}>
              <div className={styles.linearStatBlock}>
                <span className={styles.statLabelMuted}>Peak Velocity Point:</span>
                <div className={styles.statValueBold}>
                  <span>{linearStats.maxPt.fullDate}</span>
                  <strong style={{ color: activeMetricConfig.color }}>
                    ₹ {linearStats.maxPt[linearStats.key]} Lakhs
                  </strong>
                </div>
              </div>

              <div className={styles.linearStatDivider} />

              <div className={styles.linearStatBlock}>
                <span className={styles.statLabelMuted}>Lowest Interval Point:</span>
                <div className={styles.statValueBold}>
                  <span>{linearStats.minPt.fullDate}</span>
                  <strong style={{ color: '#94a3b8' }}>
                    ₹ {linearStats.minPt[linearStats.key]} Lakhs
                  </strong>
                </div>
              </div>

              <div className={styles.linearStatDivider} />

              <div className={styles.linearStatBlock}>
                <span className={styles.statLabelMuted}>Average Run-Rate:</span>
                <div className={styles.statValueBold}>
                  <span>Daily Mean</span>
                  <strong style={{ color: '#10b981' }}>
                    ₹ {linearStats.avg} Lakhs / interval
                  </strong>
                </div>
              </div>

              <div className={styles.linearStatDivider} />

              <div className={styles.linearLegendRow}>
                {linearMetric === 'comparative' ? (
                  <>
                    <span className={styles.linearLegendItem}><span className={styles.swatchDot} style={{ background: '#0284c7' }} /> Revenue</span>
                    <span className={styles.linearLegendItem}><span className={styles.swatchDot} style={{ background: '#10b981' }} /> Received</span>
                    <span className={styles.linearLegendItem}><span className={styles.swatchDot} style={{ background: '#f43f5e' }} /> Expense</span>
                  </>
                ) : (
                  <span className={styles.linearLegendItem}>
                    <span className={styles.swatchDot} style={{ background: activeMetricConfig.color }} />
                    <span>Active Trend Line: {activeMetricConfig.label}</span>
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* ========================================================================= */}
          {/* 5. FINANCIAL INTELLIGENCE & GRAPHICAL CHARTS SECTION                      */}
          {/*    Left: Donut Chart + 11 Standardized Expense Categories (2-Col Clean)   */}
          {/*    Right: Monthly Trajectory Bar Chart                                    */}
          {/* ========================================================================= */}
          <section className={styles.chartsGrid}>
            {/* LEFT CHART: 11 Standardized Expense Categories Donut & Ranked Grid */}
            <div className={styles.chartPanel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleWrapper}>
                  <div className={styles.panelIconCircle} style={{ background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7' }}>
                    <PieChart size={18} />
                  </div>
                  <div>
                    <h2 className={styles.panelTitle}>
                      #Graph: Where The Whole Money Is Going (Total Expense)
                    </h2>
                    <span className={styles.panelSubtitle}>
                      11 Statutory Expense Headings (TMS SRS Page 1) &bull; Outflow: <strong>{formatCurrency(totalScaledExpense)}</strong>
                    </span>
                  </div>
                </div>

                <div className={styles.panelActions}>
                  {selectedExpenseCat !== 'ALL' && (
                    <button
                      type="button"
                      className={styles.resetCategoryFilterBtn}
                      onClick={() => setSelectedExpenseCat('ALL')}
                    >
                      <X size={12} />
                      <span>Show All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.textLinkButton}
                    onClick={() => onNavigate('account-admin-suite')}
                  >
                    <span>Accounts Hub &rarr;</span>
                  </button>
                </div>
              </div>

              {/* Visual Donut Chart + 11 Clean Readable Categories */}
              <div className={styles.donutLayout}>
                {/* Donut Chart SVG */}
                <div className={styles.donutVisualWrapper}>
                  <div className={styles.donutSvgContainer}>
                    <svg viewBox="0 0 280 280" className={styles.donutSvg}>
                      {/* Base Track */}
                      <circle
                        cx="140"
                        cy="140"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--border-color)"
                        strokeWidth="24"
                      />

                      {/* 11 Slices */}
                      {scaledExpenses.map((cat) => {
                        const strokeLength = (cat.percent / 100) * circumference;
                        const gap = 2;
                        const dashArray = `${Math.max(0, strokeLength - gap)} ${gap + circumference - strokeLength}`;
                        const currentOffset = -accumulatedOffset;
                        accumulatedOffset += strokeLength;

                        const isHovered = hoveredExpenseCat?.id === cat.id;
                        const isSelected = selectedExpenseCat === cat.id;
                        const isHighlighted = isHovered || isSelected;

                        return (
                          <circle
                            key={cat.id}
                            cx="140"
                            cy="140"
                            r={donutRadius}
                            fill="none"
                            stroke={cat.color}
                            strokeWidth={isHighlighted ? 32 : 24}
                            strokeDasharray={dashArray}
                            strokeDashoffset={currentOffset}
                            className={styles.donutSlice}
                            style={{
                              transformOrigin: 'center',
                              cursor: 'pointer',
                              opacity: selectedExpenseCat !== 'ALL' && !isSelected && !isHovered ? 0.35 : 1
                            }}
                            onMouseEnter={() => setHoveredExpenseCat(cat)}
                            onMouseLeave={() => setHoveredExpenseCat(null)}
                            onClick={() => setSelectedExpenseCat(selectedExpenseCat === cat.id ? 'ALL' : cat.id)}
                          />
                        );
                      })}

                      {/* Donut Center Hole Background (Adaptive to theme) */}
                      <circle cx="140" cy="140" r="68" fill="var(--bg-surface)" stroke="var(--border-color)" strokeWidth="1" />
                    </svg>

                    {/* Donut Center Dynamic Info */}
                    <div className={styles.donutCenterInfo}>
                      {activeDisplayCat ? (
                        <>
                          <span className={styles.centerCategoryLabel} style={{ color: activeDisplayCat.color }}>
                            {activeDisplayCat.name}
                          </span>
                          <span className={styles.centerAmountValue}>
                            {formatLakhs(activeDisplayCat.amount)}
                          </span>
                          <span className={styles.centerPercentBadge} style={{ background: activeDisplayCat.color, color: '#ffffff' }}>
                            {activeDisplayCat.percent}% of Outflow
                          </span>
                          <span className={styles.centerSubLabel}>
                            {activeDisplayCat.sub.split('&')[0]}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className={styles.centerCategoryLabel}>TOTAL OUTFLOW</span>
                          <span className={styles.centerAmountValue}>
                            {formatLakhs(totalScaledExpense)}
                          </span>
                          <span className={styles.centerPercentBadge} style={{ background: '#0284c7', color: '#ffffff' }}>
                            100% (11 Heads)
                          </span>
                          <span className={styles.centerSubLabel}>Hover slice for details</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* 11 Clean Readable Categories (2-Column Grid) */}
                <div className={styles.expenseCategoriesGrid}>
                  {scaledExpenses.map((cat, idx) => {
                    const Icon = cat.icon;
                    const isSelected = selectedExpenseCat === cat.id;
                    const isHovered = hoveredExpenseCat?.id === cat.id;
                    const isDimmed = selectedExpenseCat !== 'ALL' && !isSelected;

                    return (
                      <div
                        key={cat.id}
                        className={`${styles.categoryCard} ${isSelected ? styles.categoryCardActive : ''} ${isDimmed ? styles.categoryCardDimmed : ''}`}
                        onMouseEnter={() => setHoveredExpenseCat(cat)}
                        onMouseLeave={() => setHoveredExpenseCat(null)}
                        onClick={() => setSelectedExpenseCat(isSelected ? 'ALL' : cat.id)}
                        style={{ borderLeftColor: cat.color }}
                      >
                        <div className={styles.categoryCardTop}>
                          <div className={styles.categoryNameWrapper}>
                            <div className={styles.categoryIconSmall} style={{ color: cat.color, background: `${cat.color}15` }}>
                              <Icon size={13} />
                            </div>
                            <span className={styles.categoryName}>
                              {idx + 1}. {cat.name}
                            </span>
                          </div>
                          <span className={styles.categoryAmount} style={{ color: cat.color }}>
                            {formatCurrency(cat.amount)}
                          </span>
                        </div>

                        <div className={styles.categoryCardBottom}>
                          <span className={styles.categorySubText}>{cat.sub}</span>
                          <span className={styles.categorySharePill}>{cat.percent}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT CHART: Monthly Trajectory Bar Chart */}
            <div className={styles.chartPanel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleWrapper}>
                  <div className={styles.panelIconCircle} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                    <BarChart3 size={18} />
                  </div>
                  <div>
                    <h2 className={styles.panelTitle}>Monthly Financial Trajectory</h2>
                    <span className={styles.panelSubtitle}>
                      Gross Revenue vs Realized Cash vs Outflow (6-Month Trend)
                    </span>
                  </div>
                </div>

                <div className={styles.panelActions}>
                  <div className={styles.barLegendRow}>
                    <span className={styles.legendItemText}>
                      <span className={styles.legendDot} style={{ background: '#0284c7' }} /> Revenue
                    </span>
                    <span className={styles.legendItemText}>
                      <span className={styles.legendDot} style={{ background: '#10b981' }} /> Received
                    </span>
                    <span className={styles.legendItemText}>
                      <span className={styles.legendDot} style={{ background: '#f43f5e' }} /> Expense
                    </span>
                  </div>
                </div>
              </div>

              {/* SVG Grouped Bar Chart */}
              <div className={styles.barChartContainer}>
                <svg viewBox="0 0 540 210" className={styles.barSvg}>
                  {/* Y-Axis Gridlines */}
                  {[
                    { val: '₹60L', y: 30 },
                    { val: '₹45L', y: 70 },
                    { val: '₹30L', y: 110 },
                    { val: '₹15L', y: 150 },
                    { val: '₹0', y: 190 }
                  ].map((grid, i) => (
                    <g key={i}>
                      <line
                        x1="45"
                        y1={grid.y}
                        x2={525}
                        y2={grid.y}
                        stroke="var(--border-color)"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                      <text
                        x="38"
                        y={grid.y + 4}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="11"
                        fontFamily="monospace"
                      >
                        {grid.val}
                      </text>
                    </g>
                  ))}

                  {/* Monthly Group Bars */}
                  {scaledMonthlyData.map((d, index) => {
                    const groupWidth = 78;
                    const groupX = 50 + index * groupWidth;
                    const maxVal = 60; // Max 60 Lakhs
                    const chartHeight = 160;

                    const revHeight = (d.revenue / maxVal) * chartHeight;
                    const recHeight = (d.received / maxVal) * chartHeight;
                    const expHeight = (d.expense / maxVal) * chartHeight;

                    const isHovered = hoveredMonthBar === d.month;

                    return (
                      <g
                        key={d.month}
                        className={styles.barGroup}
                        onMouseEnter={() => setHoveredMonthBar(d.month)}
                        onMouseLeave={() => setHoveredMonthBar(null)}
                        style={{ cursor: 'pointer' }}
                      >
                        {/* Hover highlight background */}
                        {isHovered && (
                          <rect
                            x={groupX - 4}
                            y="20"
                            width={groupWidth - 8}
                            height="175"
                            fill="var(--primary-light)"
                            opacity="0.5"
                            rx="6"
                          />
                        )}

                        {/* Bar 1: Revenue */}
                        <rect
                          x={groupX + 4}
                          y={190 - revHeight}
                          width="16"
                          height={revHeight}
                          fill={isHovered ? '#38bdf8' : '#0284c7'}
                          rx="3"
                        />

                        {/* Bar 2: Received */}
                        <rect
                          x={groupX + 23}
                          y={190 - recHeight}
                          width="16"
                          height={recHeight}
                          fill={isHovered ? '#34d399' : '#10b981'}
                          rx="3"
                        />

                        {/* Bar 3: Expense */}
                        <rect
                          x={groupX + 42}
                          y={190 - expHeight}
                          width="16"
                          height={expHeight}
                          fill={isHovered ? '#fb7185' : '#f43f5e'}
                          rx="3"
                        />

                        {/* Month Label */}
                        <text
                          x={groupX + 31}
                          y={205}
                          textAnchor="middle"
                          fill={isHovered ? 'var(--primary)' : 'var(--text-secondary)'}
                          fontSize="12"
                          fontWeight={isHovered ? '700' : '500'}
                        >
                          {d.month}
                        </text>

                        {/* Value Badge on Hover */}
                        {isHovered && (
                          <g>
                            <rect
                              x={groupX - 12}
                              y={Math.max(5, 190 - revHeight - 24)}
                              width="86"
                              height="18"
                              rx="4"
                              fill="var(--bg-surface)"
                              stroke="var(--primary)"
                              strokeWidth="1"
                            />
                            <text
                              x={groupX + 31}
                              y={Math.max(18, 190 - revHeight - 11)}
                              textAnchor="middle"
                              fill="var(--text-primary)"
                              fontSize="10"
                              fontWeight="700"
                            >
                              Rev: ₹{d.revenue}L
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Efficiency Summary Strip */}
              <div className={styles.barSummaryStrip}>
                <div className={styles.summaryItem}>
                  <span className={styles.summaryLabel}>Cash Realization Rate</span>
                  <span className={styles.summaryValue} style={{ color: '#10b981' }}>
                    {monthlyRevenue > 0 ? `${((actualReceived / monthlyRevenue) * 100).toFixed(1)}%` : '0%'}
                  </span>
                  <span className={styles.summaryCaption}>
                    {monthlyRevenue > 0 ? `${formatCurrency(actualReceived)} / ${formatCurrency(monthlyRevenue)} collected` : '0 collections'}
                  </span>
                </div>
                <div className={styles.summaryDivider} />
                <div className={styles.summaryItem}>
                  <span className={styles.summaryLabel}>Avg Operating Surplus</span>
                  <span className={styles.summaryValue} style={{ color: '#0284c7' }}>
                    {formatCurrency(netProfitLoss)}
                  </span>
                  <span className={styles.summaryCaption}>
                    {monthlyRevenue > 0 ? (netProfitLoss >= 0 ? 'Positive cash flow' : 'Operating deficit') : 'Net balance'}
                  </span>
                </div>
                <div className={styles.summaryDivider} />
                <div className={styles.summaryItem}>
                  <span className={styles.summaryLabel}>Fuel Cost Ratio</span>
                  <span className={styles.summaryValue} style={{ color: '#d97706' }}>
                    {monthlyRevenue > 0 ? `${(((liveExpenses.find(e => e.id === 'fuel')?.amount || 0) / monthlyRevenue) * 100).toFixed(1)}%` : '0%'}
                  </span>
                  <span className={styles.summaryCaption}>
                    {monthlyRevenue > 0 ? formatCurrency(liveExpenses.find(e => e.id === 'fuel')?.amount || 0) : '0 fuel expense'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* ========================================================================= */}
          {/* 6. PRIORITY OPERATIONAL ACTION MODULES (3 Clean Cards)                     */}
          {/*    A: Petrol Pump Outstanding | B: Upcoming EMI Details | C: Vehicle Docs */}
          {/* ========================================================================= */}
          <section className={styles.actionCardsRow}>
            {/* MODULE 1: Total Outstanding Of Petrol Pump */}
            <div className={styles.actionModuleCard}>
              <div className={styles.moduleHeader}>
                <div className={styles.moduleHeaderTitle}>
                  <div className={styles.moduleIconBadge} style={{ background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7' }}>
                    <Fuel size={17} />
                  </div>
                  <div>
                    <h3 className={styles.moduleTitleText}>Total Outstanding Of Petrol Pump</h3>
                    <span className={styles.moduleSubtitleText}>Diesel (HSD) &amp; AdBlue Urea Fuel Credit</span>
                  </div>
                </div>
                <span className={styles.modulePillDanger}>
                  {formatCurrency(pumpPending)} Total
                </span>
              </div>

              <div className={styles.moduleContentList}>
                {pumpList.length === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    No petrol pump credit accounts or pending fuel bills recorded.
                  </div>
                ) : (
                  pumpList.map((p, i) => (
                    <div key={p.id || i} className={styles.moduleRowItem}>
                      <div className={styles.moduleRowLeft}>
                        <div className={styles.itemMainName}>{p.name}</div>
                        <div className={styles.itemMetaLine}>
                          <span>Location: <strong>{p.location || 'Highway'}</strong></span>
                          <span>&bull;</span>
                          <span className={styles.metaMuted}>{p.district || p.state || 'Active'}</span>
                        </div>
                      </div>
                      <div className={styles.moduleRowRight}>
                        <div className={styles.itemAmountRed}>
                          {formatCurrency(p.pendingAmount || p.outstanding || 0)}
                        </div>
                        <button
                          type="button"
                          className={styles.itemActionTextBtn}
                          onClick={() => onNavigate('account-admin-suite')}
                        >
                          Pass &amp; Pay &rarr;
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                className={styles.moduleFooterButton}
                onClick={() => onNavigate('account-admin-suite')}
              >
                <span>Open Pump Indents &amp; Price Revisions &rarr;</span>
              </button>
            </div>

            {/* MODULE 2: #Emi Upcoming EMI Details & Direct Bounce/Debit Action */}
            <div className={styles.actionModuleCard}>
              <div className={styles.moduleHeader}>
                <div className={styles.moduleHeaderTitle}>
                  <div className={styles.moduleIconBadge} style={{ background: 'rgba(236, 72, 153, 0.1)', color: '#ec4899' }}>
                    <CreditCard size={17} />
                  </div>
                  <div>
                    <h3 className={styles.moduleTitleText}>#Emi Upcoming EMI Details</h3>
                    <span className={styles.moduleSubtitleText}>Vehicle Loan Installments &amp; Clearing Status</span>
                  </div>
                </div>
                <span
                  className={styles.modulePillPink}
                  style={{
                    background: (emiMetrics?.bouncedCount || 0) > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(236, 72, 153, 0.12)',
                    color: (emiMetrics?.bouncedCount || 0) > 0 ? '#ef4444' : '#db2777'
                  }}
                >
                  {(emiMetrics?.bouncedCount || 0) > 0 ? `⚠️ ${emiMetrics.bouncedCount} Bounced Alert` : `${emiAlerts.length} Vehicles Due`}
                </span>
              </div>

              <div className={styles.moduleContentList}>
                {emiAlerts.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    No pending vehicle loan EMI alerts.
                  </div>
                ) : emiAlerts.slice(0, 3).map((emi) => {
                  const isBounced = emi.currentMonthStatus === 'Bounced';
                  return (
                    <div
                      key={emi.id}
                      className={styles.moduleRowItem}
                      style={{ borderLeft: isBounced ? '3px solid #ef4444' : '3px solid #ec4899' }}
                    >
                      <div className={styles.moduleRowLeft}>
                        <div className={styles.emiHeaderLine}>
                          <span className={styles.itemMainName}>{emi.ttNumber}</span>
                          {isBounced ? (
                            <span className={styles.bouncedBadge}>BOUNCED (+₹590)</span>
                          ) : (
                            <span className={styles.dueDayBadge}>Due Day {emi.emiDueDay}</span>
                          )}
                        </div>
                        <div className={styles.itemMetaLine}>
                          <span>{emi.financerName}</span>
                          <span>&bull;</span>
                          <span className={styles.metaMuted}>A/C: {emi.loanAccountNumber}</span>
                        </div>
                      </div>

                      <div className={styles.moduleRowRight}>
                        <div className={styles.itemAmountNormal}>
                          {formatCurrency(emi.emiAmount)}
                        </div>
                        <button
                          type="button"
                          className={isBounced ? styles.actionBounceBtn : styles.actionDebitBtn}
                          onClick={() => {
                            setSelectedEmiForAction(emi);
                            setEmiActionType(isBounced ? 'Debit' : 'Debit');
                            setEmiActionRef(`NEFT-AUTO-${Date.now().toString().slice(-5)}`);
                          }}
                          title="Process Debit or Bounce Status (PDF Page 14)"
                        >
                          Debit / Bounce ?
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className={styles.moduleFooterButton}
                onClick={() => onNavigate('account-admin-suite')}
              >
                <span>Open Complete EMI Loan Registry &rarr;</span>
              </button>
            </div>

            {/* MODULE 3: #Documents Pending Vehicle Documents */}
            <div className={styles.actionModuleCard}>
              <div className={styles.moduleHeader}>
                <div className={styles.moduleHeaderTitle}>
                  <div className={styles.moduleIconBadge} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}>
                    <ShieldCheck size={17} />
                  </div>
                  <div>
                    <h3 className={styles.moduleTitleText}>#Documents Pending Vehicle Documents</h3>
                    <span className={styles.moduleSubtitleText}>10 Statutory RTO &amp; PESO Regulatory Masters</span>
                  </div>
                </div>
                <span className={styles.modulePillAmber}>
                  10 Compliance Masters
                </span>
              </div>

              <div className={styles.moduleContentList}>
                {pendingDocCategories.slice(0, 4).map((d, i) => (
                  <div key={i} className={styles.moduleRowItem}>
                    <div className={styles.moduleRowLeft}>
                      <div className={styles.itemMainName}>{d.name}</div>
                      <div className={styles.itemMetaLine}>
                        {d.overdue > 0 ? (
                          <span className={styles.overdueAlertText}>⚠️ {d.overdue} OVERDUE NOW</span>
                        ) : (
                          <span className={styles.metaMuted}>Expiry window: {d.criticalDays}</span>
                        )}
                      </div>
                    </div>
                    <div className={styles.moduleRowRight}>
                      <span className={styles.docCountPill} style={{ background: `${d.color}15`, color: d.color, border: `1px solid ${d.color}35` }}>
                        {d.expiring} Expiring
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className={styles.moduleFooterButton}
                onClick={onOpenDueModal}
              >
                <span>Open 1mo / 15d / 10d / 5d / 2d Vault &rarr;</span>
              </button>
            </div>
          </section>

          {/* ========================================================================= */}
          {/* 7. MASTER PANEL 01 - 10 ARCHITECTURE (PDF Page 1 Image 2 & SRS Page 9)   */}
          {/* ========================================================================= */}
          <section className={styles.masterPanelCard}>
            <div className={styles.masterHeaderRow}>
              <div className={styles.masterTitleGroup}>
                <div className={styles.masterIconSquare}>
                  <Database size={16} />
                </div>
                <div>
                  <h2 className={styles.masterHeading}>MASTER PANEL (Central Database Architecture)</h2>
                  <span className={styles.masterSubtext}>
                    10 Core Registries matching TMS System Specification Page 1 &amp; Page 9
                  </span>
                </div>
              </div>
              <div className={styles.dbSyncBadge}>
                <span className={styles.greenDot} />
                <span>Central DB Connected</span>
              </div>
            </div>

            <div className={styles.masterTwoColumnGrid}>
              {[
                { num: '01', name: 'TT Master', sub: 'Vehicle database (Fleet, capacity & calibration)', path: 'tt-master', icon: Truck },
                { num: '02', name: 'Company Master', sub: 'Company hierarchy (MLV, BPCL, KCCL, Reliance, IOCL)', path: 'company-master', icon: Building },
                { num: '03', name: 'Plant Master', sub: 'Loading points & terminal infrastructure', path: 'plant-master', icon: MapPin },
                { num: '04', name: 'RO Master', sub: 'Delivery points (Retail Outlets & Consumer pumps)', path: 'ro-master', icon: Fuel },
                { num: '05', name: 'Customer Master', sub: 'Revenue parties & corporate contracting clients', path: 'customer-master', icon: Users },
                { num: '06', name: 'Employee Master', sub: 'Staff & drivers (Licensing, KYC & settlements)', path: 'employee-master', icon: Briefcase },
                { num: '07', name: 'Vendor Master', sub: 'Suppliers & pumps (Fuel, Workshop, Spares)', path: 'vendor-master', icon: Wrench },
                { num: '08', name: 'Ledger Master', sub: 'Financial accounts (Debit, Credit & Ledgers)', path: 'account-ledger', icon: Receipt },
                { num: '09', name: 'Toll Master', sub: 'Toll transactions & NHAI FASTag plaza rates', path: 'toll-master', icon: CreditCard },
                { num: '10', name: 'Freight Master', sub: 'Rate configuration & freight distance slabs', path: 'freight-master', icon: Layers }
              ].map(m => {
                const TileIcon = m.icon;
                return (
                  <div
                    key={m.num}
                    className={styles.masterTileCard}
                    onClick={() => onNavigate(m.path)}
                  >
                    <div className={styles.masterTileNumber}>{m.num}</div>
                    <div className={styles.masterTileContent}>
                      <div className={styles.masterTileNameLine}>
                        <span className={styles.masterTileTitle}>{m.name}</span>
                        <TileIcon size={14} className={styles.masterTileIcon} />
                      </div>
                      <div className={styles.masterTileDescription}>{m.sub}</div>
                    </div>
                    <ChevronRight size={16} className={styles.masterTileArrow} />
                  </div>
                );
              })}
            </div>
          </section>

          {/* ========================================================================= */}
          {/* 8. LIVE TRANSIT & FLEET MONITORING GRID                                   */}
          {/*    Left: Ongoing Trips (Section 5) | Right: Active TT Master Table        */}
          {/* ========================================================================= */}
          <section className={styles.bottomMonitorRow}>
            {/* ONGOING TRIP DETAILS (PDF Page 1 Section 5) */}
            <div className={styles.monitorCard}>
              <div className={styles.monitorCardHeader}>
                <div className={styles.monitorHeaderTitle}>
                  <Activity size={17} style={{ color: '#0284c7' }} />
                  <div>
                    <h3 className={styles.monitorHeading}>5. Trip Details (Ongoing Transit)</h3>
                    <span className={styles.monitorSubHeading}>Live petroleum tankers on transit routes</span>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.monitorActionLink}
                  onClick={() => onNavigate('tt-loading-suite')}
                >
                  <span>View Loading Suite &rarr;</span>
                </button>
              </div>

              <div className={styles.tripCardList}>
                {ongoingTrips.length === 0 ? (
                  <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    No active tanker trucks currently on transit routes. New dispatches will appear here.
                  </div>
                ) : ongoingTrips.map(tr => (
                  <div key={tr.id} className={styles.tripItemCard}>
                    <div className={styles.tripTopRow}>
                      <div className={styles.tripIdentity}>
                        <span className={styles.tripNumber}>{tr.ttNumber}</span>
                        <span className={styles.tripCompanyTag}>{tr.company}</span>
                      </div>
                      <span className={styles.transitStatusBadge}>
                        <span className={styles.greenPulse} />
                        {tr.status}
                      </span>
                    </div>

                    <div className={styles.tripRouteLine}>
                      <MapPin size={13} style={{ color: '#0284c7', flexShrink: 0 }} />
                      <span className={styles.tripRouteText}>{tr.route}</span>
                    </div>

                    {/* Progress Bar */}
                    <div className={styles.tripProgressTrack}>
                      <div
                        className={styles.tripProgressFill}
                        style={{ width: `${tr.progress}%` }}
                      />
                    </div>

                    <div className={styles.tripBottomRow}>
                      <div className={styles.tripDriverInfo}>
                        <Users size={12} />
                        <span>{tr.driver}</span>
                      </div>
                      <div className={styles.tripDistanceInfo}>
                        <span>{tr.rtkm} RTKM &bull; <strong>{tr.progress}% Covered</strong></span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ACTIVE TT MASTER REGISTRY TABLE */}
            <div className={styles.monitorCard}>
              <div className={styles.monitorCardHeader}>
                <div className={styles.monitorHeaderTitle}>
                  <Layers size={17} style={{ color: '#10b981' }} />
                  <div>
                    <h3 className={styles.monitorHeading}>Active TT Master Registry</h3>
                    <span className={styles.monitorSubHeading}>
                      {selectedCompany !== 'ALL' ? `Filtered for ${selectedCompany} fleet` : 'All registered petroleum tankers'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.monitorActionLink}
                  onClick={() => onNavigate('tt-master')}
                >
                  <span>TT Database &rarr;</span>
                </button>
              </div>

              <div className={styles.tableResponsiveWrapper}>
                <table className={styles.fleetDataTable}>
                  <thead>
                    <tr>
                      <th>TT Number (Last 6 Digits)</th>
                      <th>Company</th>
                      <th>Sub-Company</th>
                      <th>Capacity</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTTs.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                          No vehicles registered yet in TT Master. Click "TT Database &rarr;" to add a tanker truck.
                        </td>
                      </tr>
                    ) : filteredTTs.slice(0, 5).map((row, i) => {
                      const last6 = row.ttNumber ? row.ttNumber.replace(/[^a-zA-Z0-9]/g, '').slice(-6) : `TT-00${i + 1}`;
                      return (
                        <tr key={i}>
                          <td>
                            <strong className={styles.ttPrimaryNumber}>{row.ttNumber}</strong>
                            <div className={styles.ttSecondaryCode}>ID: {last6}</div>
                          </td>
                          <td>{row.companyName || 'OMLV'}</td>
                          <td>{row.subCompanyName || '-'}</td>
                          <td>{row.capacityKL ? `${row.capacityKL} KL` : '20 KL'}</td>
                          <td>
                            <span className={styles.activePillBadge}>
                              {row.status || 'Active'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ========================================================================= */}
      {/* 9. MODAL: EMI BOUNCE / DEBIT APPROVAL POPUP (PDF Page 14)                 */}
      {/* ========================================================================= */}
      {selectedEmiForAction && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modalDialogCard}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalDialogTitle}>#FOR EMI BOUNCE / DEBIT</h3>
                <span className={styles.modalDialogSubtitle}>
                  Vehicle: <strong>{selectedEmiForAction.ttNumber}</strong> &bull; {selectedEmiForAction.financerName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmiForAction(null)}
                className={styles.modalCloseButton}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleProcessEmiAction}>
              <div className={styles.modalDialogBody}>
                <div className={styles.emiDetailsReviewCard}>
                  <div className={styles.emiReviewRow}>
                    <span className={styles.reviewLabel}>Monthly Installment:</span>
                    <strong className={styles.reviewAmount}>
                      {formatCurrency(selectedEmiForAction.emiAmount)}
                    </strong>
                  </div>
                  <div className={styles.emiReviewRow}>
                    <span className={styles.reviewLabel}>Paying Bank A/C:</span>
                    <span className={styles.reviewText}>{selectedEmiForAction.bankAccount || 'SBI Corporate CA #9021'}</span>
                  </div>
                  <div className={styles.emiReviewRow}>
                    <span className={styles.reviewLabel}>Mandate Due Date:</span>
                    <span className={styles.reviewDueDate}>Day {selectedEmiForAction.emiDueDay} of month</span>
                  </div>
                </div>

                <div>
                  <label className={styles.decisionLabel}>
                    Was the EMI Debited or Bounced by Bank? (PDF Page 14 Requirement)
                  </label>
                  <div className={styles.choiceButtonRow}>
                    <div
                      className={`${styles.choiceSelectCard} ${emiActionType === 'Debit' ? styles.choiceDebitSelected : ''}`}
                      onClick={() => setEmiActionType('Debit')}
                    >
                      <CheckCircle2 size={22} style={{ color: '#10b981' }} />
                      <div>
                        <strong>DEBITED</strong>
                        <div className={styles.choiceHelpText}>Payment cleared successfully</div>
                      </div>
                    </div>

                    <div
                      className={`${styles.choiceSelectCard} ${emiActionType === 'Bounce' ? styles.choiceBounceSelected : ''}`}
                      onClick={() => setEmiActionType('Bounce')}
                    >
                      <AlertTriangle size={22} style={{ color: '#ef4444' }} />
                      <div>
                        <strong>BOUNCED</strong>
                        <div className={styles.choiceHelpText}>Insufficient balance or hold</div>
                      </div>
                    </div>
                  </div>
                </div>

                {emiActionType === 'Debit' ? (
                  <div>
                    <label className={styles.inputFieldLabel}>
                      Bank Transaction Reference / UTR Number *
                    </label>
                    <input
                      type="text"
                      className={styles.standardTextInput}
                      value={emiActionRef}
                      onChange={(e) => setEmiActionRef(e.target.value)}
                      placeholder="e.g. UTR-SBI-8921092"
                      required
                    />
                  </div>
                ) : (
                  <div>
                    <div className={styles.twoColumnFormGrid}>
                      <div>
                        <label className={styles.inputFieldLabel}>
                          Bounce Penalty / Bank Charge (₹)
                        </label>
                        <input
                          type="number"
                          className={styles.standardTextInput}
                          placeholder="e.g. 590"
                          value={emiBouncePenalty}
                          onChange={(e) => setEmiBouncePenalty(sanitizeNumericInput(e.target.value))}
                        />
                      </div>
                      <div>
                        <label className={styles.inputFieldLabel}>
                          Bounce Reason *
                        </label>
                        <input
                          type="text"
                          className={styles.standardTextInput}
                          value={emiActionReason}
                          onChange={(e) => setEmiActionReason(e.target.value)}
                          placeholder="e.g. Balance insufficient at mandate cutoff"
                          required
                        />
                      </div>
                    </div>
                    <div className={styles.bouncedAlertBox}>
                      <strong>⚠️ Specification Note (PDF Page 14):</strong> Marking this EMI as Bounced will keep its status as <strong>PENDING</strong> and display a high-priority alert banner across Admin and Accounts dashboards until cleared.
                    </div>
                  </div>
                )}

                <div className={styles.modalActionsRow}>
                  <button
                    type="button"
                    onClick={() => setSelectedEmiForAction(null)}
                    className={styles.modalCancelButton}
                    disabled={isSubmittingEmi}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={emiActionType === 'Debit' ? styles.confirmDebitButton : styles.confirmBounceButton}
                    disabled={isSubmittingEmi}
                  >
                    {isSubmittingEmi ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <ButtonSpinner />
                        <span>Processing...</span>
                      </span>
                    ) : (
                      `Confirm ${emiActionType === 'Debit' ? 'Debit & Settle' : 'Bounce & Raise Alert'}`
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KPI Detail Drilldown Modals (Gross Revenue, Actual Received, Expenses, Credit, Net Profit) */}
      {renderKpiDetailModal()}
    </div>
  );
};
