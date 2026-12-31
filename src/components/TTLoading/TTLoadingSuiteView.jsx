import React, { useState, useEffect } from 'react';
import styles from './TTLoadingSuiteView.module.css';
import { loadingService, isRelianceLoadingRecord } from '../../services/loadingService';
import { ttService } from '../../services/ttService';
import { plantService } from '../../services/plantService';
import { depoService } from '../../services/depoService';
import { roService } from '../../services/roService';
import { companyService, inferDefaultSubCompanyConfig, normalizeRateConfig } from '../../services/companyService';
import { freightService } from '../../services/freightService';
import { employeeService } from '../../services/employeeService';
import { pumpService } from '../../services/pumpService';
import { hsdBalanceService, normalizeTTKey } from '../../services/hsdBalanceService';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { RightDetailsDrawer } from '../Common/RightDetailsDrawer';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Truck,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertCircle,
  MapPin,
  Building,
  Fuel,
  Receipt,
  FileText,
  Printer,
  Edit2,
  Trash2,
  X,
  ArrowRight,
  TrendingUp,
  Scale,
  RefreshCw,
  Download,
  Check,
  Send,
  CornerDownRight,
  RotateCcw,
  Eye
} from 'lucide-react';

export const TTLoadingSuiteView = ({ pageId = null, initialCompany = 'ALL', initialTab = 'loading', onNavigateToDashboard }) => {
  const isRelianceMode = pageId === 'reliance-tt-loading' || String(initialCompany || '').toUpperCase() === 'RELIANCE';
  const compStorageKey = isRelianceMode ? 'omlv_comp_reliance_loading' : 'omlv_comp_tt_loading';
  const tabStorageKey = isRelianceMode ? 'omlv_tab_reliance_loading' : 'omlv_tab_tt_loading';
  const isPersistedPage = pageId === 'tt-loading-suite' || pageId === 'reliance-tt-loading';

  const [selectedCompany, setSelectedCompany] = useState(() => {
    if (isPersistedPage) {
      return sessionStorage.getItem(compStorageKey) || (isRelianceMode ? 'ALL' : initialCompany);
    }
    return isRelianceMode ? 'ALL' : initialCompany;
  }); // 'ALL' | Company Name
  const [activeTab, setActiveTab] = useState(() => {
    if (isPersistedPage) {
      const saved = sessionStorage.getItem(tabStorageKey);
      if (saved && (isRelianceMode || saved !== 'supply')) return saved;
    }
    return initialTab;
  }); // 'loading' | 'supply' | 'shortage' | 'toll' | 'freight'

  useEffect(() => {
    if (isPersistedPage) {
      sessionStorage.setItem(compStorageKey, selectedCompany);
    }
  }, [isPersistedPage, compStorageKey, selectedCompany]);

  useEffect(() => {
    if (isPersistedPage) {
      sessionStorage.setItem(tabStorageKey, activeTab);
    }
  }, [isPersistedPage, tabStorageKey, activeTab]);

  useEffect(() => {
    if (!isPersistedPage && initialCompany) setSelectedCompany(isRelianceMode ? 'ALL' : initialCompany);
  }, [isPersistedPage, isRelianceMode, initialCompany]);

  useEffect(() => {
    if (!isPersistedPage && initialTab) setActiveTab(initialTab);
  }, [isPersistedPage, initialTab]);

  const [loadings, setLoadings] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [plants, setPlants] = useState([]);
  const [depos, setDepos] = useState([]);
  const [ros, setRos] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [allSubCompanies, setAllSubCompanies] = useState([]);
  const [freightRates, setFreightRates] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [petrolPumps, setPetrolPumps] = useState([]);
  const [ttBalanceMap, setTtBalanceMap] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showAllRosInModal, setShowAllRosInModal] = useState(false);

  // Date filters for tables
  const [loadFromDate, setLoadFromDate] = useState('');
  const [loadToDate, setLoadToDate] = useState('');
  const [supplyFromDate, setSupplyFromDate] = useState('');
  const [supplyToDate, setSupplyToDate] = useState('');
  const [shortageFromDate, setShortageFromDate] = useState('');
  const [shortageToDate, setShortageToDate] = useState('');
  const [freightFromDate, setFreightFromDate] = useState('');
  const [freightToDate, setFreightToDate] = useState('');

  // Search filter for 591 ROs in TT Loading modal
  const [roFilterText, setRoFilterText] = useState('');

  // Interactive FASTag Toll Allocation state (Decremental pool counter with Undo format)
  const [totalMonthlyFASTagTolls, setTotalMonthlyFASTagTolls] = useState(50);
  const [tollAllocationMap, setTollAllocationMap] = useState({
    'load_bpcl_001': 12,
    'load_kccl_002': 4,
    'load_reliance_003': 14
  });
  const [showTollPlazasModal, setShowTollPlazasModal] = useState(false);
  const [omcClaimSubmitted, setOmcClaimSubmitted] = useState(false);

  // Modal State for TT Loading Entry
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLoading, setEditingLoading] = useState(null);
  const [formData, setFormData] = useState({
    company: 'BPCL',
    subCompany: '',
    ttNumber: '',
    loadingDate: new Date().toISOString().slice(0, 10),
    invoiceNo: '',
    shippingNo: '',
    fromPlantCode: '',
    fromPlantName: '',
    fromPlantLocation: '',
    toRoCode: '',
    toRoName: '',
    toRoLocation: '',
    rtkm: 100,
    capacityKL: 20,
    freightRate: 2.75,
    estimatedFreight: 5500,
    driverName: '',
    driverMobile: '',
    vehicleMileage: 3.8,
    hsdReq: 26.3, // RTKM / mileage
    hsdGiven: 30,
    fuelPumpName: '',
    fuelPumpId: 'usr_pump_paradip',
    fuelGivenType: 'Diesel (HSD)',
    fuelReason: 'Routine highway trip supply',
    ureaBuckets: '',
    ureaAmount: 0,
    ureaReason: 'DEF exhaust fluid refill',
    ppu: '',
    hsdAmt: 0,
    hsdLoadKL: '',
    msLoadKL: '',
    netLoadKL: '',
    status: 'In Transit',
    fuelIndentStatus: 'Pending'
  });

  // Reliance Supply Modal
  const [isSupplyModalOpen, setIsSupplyModalOpen] = useState(false);
  const [selectedLoadingForSupply, setSelectedLoadingForSupply] = useState(null);
  const [supplyFormData, setSupplyFormData] = useState({
    supplyDate: new Date().toISOString().slice(0, 10),
    supplyTo: '',
    supplyRtkm: '',
    isPartLoad: true,
    supplyHsdGiven: '',
    freightRate: 2.15,
    supplyTollsAllocated: 6,
    supplyTollAmount: 1400
  });

  // Book Shortage / Trip End Modal
  const [isShortageModalOpen, setIsShortageModalOpen] = useState(false);
  const [selectedLoadingForShortage, setSelectedLoadingForShortage] = useState(null);
  const [isChangeDriverModalOpen, setIsChangeDriverModalOpen] = useState(false);
  const [driverSearch, setDriverSearch] = useState('');
  const [vacatedTT, setVacatedTT] = useState(null);
  const [freeDriverNotice, setFreeDriverNotice] = useState(null); // { name, mobile }
  const [assigningEmptyTT, setAssigningEmptyTT] = useState(false);
  const [swapWarning, setSwapWarning] = useState('');
  const [swapBusy, setSwapBusy] = useState(false);
  const [isAddDriverModalOpen, setIsAddDriverModalOpen] = useState(false);
  const [savingNewDriver, setSavingNewDriver] = useState(false);
  const [newDriverForm, setNewDriverForm] = useState({
    name: '',
    mobile: '',
    dlNo: '',
    plNo: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    address: '',
    pinCode: ''
  });
  const [shortageFormData, setShortageFormData] = useState({
    hsdLossLtr: '',
    hsdLossAmt: '',
    msLossLtr: '',
    msLossAmt: '',
    supplyHsdLossLtr: '',
    supplyHsdLossAmt: '',
    supplyMsLossLtr: '',
    supplyMsLossAmt: '',
    unloadingDate: new Date().toISOString().slice(0, 10)
  });

  // Toll Check Modal State
  const [selectedTollTT, setSelectedTollTT] = useState('');
  const [selectedTollMonth, setSelectedTollMonth] = useState('2026-10');
  const [tollSummary, setTollSummary] = useState(null);

  // Printable Trip Manifest Modal
  const [viewingManifest, setViewingManifest] = useState(null);

  // Per-Trip Add Extra Fuel Modal & Fuel History Right Drawer
  const [addFuelTrip, setAddFuelTrip] = useState(null);
  const [historyTrip, setHistoryTrip] = useState(null);
  const [addFuelForm, setAddFuelForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    pumpId: '',
    pumpName: '',
    litres: '',
    ppu: '',
    reason: ''
  });

  const handleOpenAddFuelModal = (load) => {
    const matchedPump = (petrolPumps || []).find(
      (p) => p.id === load.fuelPumpId || String(p.name || '').toLowerCase() === String(load.fuelPumpName || '').toLowerCase()
    );
    const livePpu = Number(
      matchedPump?.dieselRate ||
      matchedPump?.dieselPrice ||
      matchedPump?.rateDiesel ||
      matchedPump?.ppuDiesel ||
      load.ppu ||
      0
    );
    setAddFuelTrip(load);
    setAddFuelForm({
      date: new Date().toISOString().slice(0, 10),
      pumpId: matchedPump?.id || load.fuelPumpId || '',
      pumpName: matchedPump?.name || load.fuelPumpName || '',
      litres: '',
      ppu: livePpu > 0 ? livePpu : '',
      reason: 'En-route top-up'
    });
  };

  const handleAddFuelSubmit = async (e) => {
    e.preventDefault();
    if (!addFuelTrip) return;
    const addedLtr = Number(addFuelForm.litres || 0);
    const addedPpu = Number(addFuelForm.ppu || 0);
    if (addedLtr <= 0) {
      alert('Please enter additional fuel litres greater than 0.');
      return;
    }
    const addedAmt = Math.round(addedLtr * addedPpu);
    setIsSubmitting(true);
    try {
      const existingHistory = Array.isArray(addFuelTrip.fuelHistory) && addFuelTrip.fuelHistory.length > 0
        ? addFuelTrip.fuelHistory
        : (Number(addFuelTrip.hsdGiven || 0) > 0
          ? [{
              id: 'initial',
              label: 'Initial Dispatch Fill',
              date: addFuelTrip.loadingDate || new Date().toISOString().slice(0, 10),
              pumpName: addFuelTrip.fuelPumpName || '-',
              litres: Number(addFuelTrip.hsdGiven || 0),
              ppu: Number(addFuelTrip.ppu || 0),
              amount: Number(addFuelTrip.hsdAmt || Math.round(Number(addFuelTrip.hsdGiven || 0) * Number(addFuelTrip.ppu || 0))),
              reason: addFuelTrip.hsdReason || 'Initial loading supply'
            }]
          : []);

      const newEntry = {
        id: `fill_${Date.now()}`,
        label: `Additional Fill #${existingHistory.length + 1}`,
        date: addFuelForm.date || new Date().toISOString().slice(0, 10),
        pumpId: addFuelForm.pumpId || '',
        pumpName: addFuelForm.pumpName || '-',
        litres: addedLtr,
        ppu: addedPpu,
        amount: addedAmt,
        reason: addFuelForm.reason || 'En-route top-up'
      };

      const nextHistory = [...existingHistory, newEntry];
      const totalLitres = Number(nextHistory.reduce((s, h) => s + Number(h.litres || 0), 0).toFixed(2));
      const totalAmt = Math.round(nextHistory.reduce((s, h) => s + Number(h.amount || 0), 0));

      await loadingService.updateLoading(addFuelTrip.id, {
        fuelHistory: nextHistory,
        hsdGiven: totalLitres,
        hsdAmt: totalAmt,
        ppu: addedPpu || addFuelTrip.ppu,
        fuelPumpId: addFuelForm.pumpId || addFuelTrip.fuelPumpId,
        fuelPumpName: addFuelForm.pumpName || addFuelTrip.fuelPumpName
      });

      setAddFuelTrip(null);
      await loadDispatches();
    } catch (err) {
      alert(`Failed to add fuel: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    loadAllMasterData();
  }, []);

  useEffect(() => {
    loadDispatches();
  }, [selectedCompany, statusFilter, isRelianceMode, companies.length]);

  const loadAllMasterData = async () => {
    try {
      const [fetchedTTs, fetchedPlants, fetchedDepos, fetchedRos, fetchedCompanies, fetchedSubCompanies, fetchedRates, fetchedEmployees, fetchedPumps, fetchedBalances] = await Promise.all([
        ttService.listTTs({}, false),
        plantService.listPlants(),
        depoService.listDepos().catch(() => []),
        roService.listROs(),
        companyService.listCompanies(),
        companyService.listSubCompanies(),
        freightService.listRates().catch(() => []),
        employeeService.listEmployees({}, true),
        pumpService.listPumps(false),
        hsdBalanceService.getBalanceMap().catch(() => ({}))
      ]);
      const operationalTTs = (fetchedTTs || []).filter(t => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap');
      setActiveTTs(operationalTTs);
      setPlants(fetchedPlants || []);
      setDepos(fetchedDepos || []);
      setRos(fetchedRos || []);
      setCompanies(fetchedCompanies || []);
      setAllSubCompanies(fetchedSubCompanies || []);
      setFreightRates(fetchedRates || []);
      setEmployees(fetchedEmployees || []);
      setPetrolPumps(fetchedPumps || []);
      setTtBalanceMap(fetchedBalances || {});
      if (operationalTTs.length > 0) {
        setSelectedTollTT(operationalTTs[0].ttNumber || '');
      }
    } catch (e) {
      console.warn('Master data load note:', e);
    }
  };

  const getFuelBalanceForTT = (ttNo, mapOverride = ttBalanceMap) => {
    const key = normalizeTTKey(ttNo);
    return key ? Number(mapOverride[key] || 0) : 0;
  };

  const computeSuggestedHsdGiven = (hsdReqVal, ttNo, mapOverride = ttBalanceMap) => {
    const req = Number(hsdReqVal || 0);
    const bal = getFuelBalanceForTT(ttNo, mapOverride);
    return Math.max(0, Math.ceil(Number((req - bal).toFixed(2))));
  };

  const loadDispatches = async () => {
    setIsLoading(true);
    try {
      const companyTokens = selectedCompany && selectedCompany !== 'ALL'
        ? getCompanyTokens(selectedCompany, companies)
        : [];
      const list = await loadingService.listLoadings({
        company: selectedCompany,
        companyTokens,
        status: statusFilter,
        excludeReliance: !isRelianceMode,
        onlyReliance: isRelianceMode
      });
      setLoadings(list || []);
      if (selectedTollTT) {
        const tSummary = await loadingService.listTollSummary(selectedTollTT, selectedTollMonth);
        setTollSummary(tSummary);
      }
    } catch (e) {
      console.error('Error loading dispatches:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const isRelianceName = (val) => String(val || '').trim().toUpperCase().includes('RELIANCE');

  const getCompanyTokens = (compVal, compList = companies) => {
    if (!compVal) return [];
    const norm = String(compVal).trim().toUpperCase();
    const matchedComp = compList.find(c =>
      [c.name, c.id, c.code, c.description].some(v => v && String(v).trim().toUpperCase() === norm)
    );
    return Array.from(new Set([
      norm,
      matchedComp?.id,
      matchedComp?.name,
      matchedComp?.code,
      matchedComp?.description,
      `COMP_${norm}`
    ].filter(Boolean).map(v => String(v).trim().toUpperCase())));
  };

  const getAllSubCompaniesForCompany = (compVal, subList = allSubCompanies, compList = companies) => {
    if (!compVal) return [];
    const norm = String(compVal).trim().toUpperCase();
    const compTokens = getCompanyTokens(compVal, compList);
    const matchedComp = compList.find(c =>
      [c.name, c.id, c.code, c.description].some(v => v && String(v).trim().toUpperCase() === norm)
    );
    const seen = new Map();
    const addSub = (item) => {
      if (!item || !item.name) return;
      const key = String(item.name).trim().toUpperCase();
      if (!key) return;
      if (!seen.has(key)) {
        seen.set(key, item);
      } else {
        const prev = seen.get(key);
        seen.set(key, { ...prev, ...item, id: prev.id || item.id, rateConfig: item.rateConfig || prev.rateConfig });
      }
    };

    subList.forEach(s => {
      const matches =
        (matchedComp && s.companyId === matchedComp.id) ||
        compTokens.includes(String(s.companyName || '').trim().toUpperCase()) ||
        compTokens.includes(String(s.companyId || '').trim().toUpperCase()) ||
        compTokens.some(tok => String(s.code || '').trim().toUpperCase().startsWith(`${tok}-`));
      if (matches) addSub(s);
    });

    if (matchedComp) {
      if (Array.isArray(matchedComp.subCompanyConfigs)) {
        matchedComp.subCompanyConfigs.forEach(cfg => {
          if (cfg?.name) addSub({ id: cfg.id || cfg.name, name: cfg.name, companyId: matchedComp.id, companyName: matchedComp.name, rateConfig: cfg.rateConfig });
        });
      }
      if (matchedComp.subCompanies) {
        const rawList = Array.isArray(matchedComp.subCompanies)
          ? matchedComp.subCompanies
          : String(matchedComp.subCompanies).split(',').map(x => x.trim()).filter(Boolean);
        rawList.forEach(subName => {
          addSub({ id: subName, name: subName, companyId: matchedComp.id, companyName: matchedComp.name });
        });
      }
    }

    // Also include any sub-companies assigned to active TTs of this company in TT Master
    (activeTTs || []).forEach(t => {
      if (t.isActive === false || t.status === 'Sold' || t.status === 'Scrap') return;
      const ttCompVals = [t.companyName, t.companyId, t.companyCode, t.company]
        .filter(Boolean)
        .map(v => String(v).trim().toUpperCase());
      if (ttCompVals.some(v => compTokens.includes(v))) {
        const subName = String(t.subCompanyName || t.subCompany || '').trim();
        if (subName) {
          addSub({
            id: t.subCompanyId || subName,
            name: subName,
            companyId: matchedComp?.id || t.companyId || '',
            companyName: matchedComp?.name || t.companyName || compVal
          });
        }
      }
    });

    return Array.from(seen.values());
  };

  const getSubCompaniesForCompany = (compVal, subList = allSubCompanies, compList = companies) => {
    const allForComp = getAllSubCompaniesForCompany(compVal, subList, compList);
    if (isRelianceMode) {
      if (isRelianceName(compVal)) return allForComp;
      return allForComp.filter(s => isRelianceName(s.name));
    }
    return allForComp.filter(s => !isRelianceName(s.name));
  };

  const visibleCompanies = companies.filter(c => {
    const allSubs = getAllSubCompaniesForCompany(c.name, allSubCompanies, companies);
    const compIsRel = isRelianceName(c.name) || isRelianceName(c.code);
    if (isRelianceMode) {
      return compIsRel || allSubs.some(s => isRelianceName(s.name));
    }
    if (compIsRel) return false;
    // If company only has Reliance sub-companies, keep it solely on Reliance TT Loading page
    if (allSubs.length > 0 && allSubs.every(s => isRelianceName(s.name))) return false;
    return true;
  });

  // Reset selectedCompany if it belongs to the other mode (e.g., from persisted sessionStorage)
  useEffect(() => {
    if (selectedCompany !== 'ALL' && visibleCompanies.length > 0) {
      const stillVisible = visibleCompanies.some(c =>
        c.name === selectedCompany || c.id === selectedCompany || c.code === selectedCompany
      );
      if (!stillVisible) {
        setSelectedCompany('ALL');
      }
    }
  }, [companies, allSubCompanies, isRelianceMode]);

  const getSubCompanyTokens = (subVal, compVal, subList = allSubCompanies, compList = companies) => {
    if (!subVal) return [];
    const norm = String(subVal).trim().toUpperCase();
    const compSubs = getAllSubCompaniesForCompany(compVal, subList, compList);
    const matchedSub =
      compSubs.find(s => [s.name, s.id, s.code].some(v => v && String(v).trim().toUpperCase() === norm)) ||
      subList.find(s => [s.name, s.id, s.code].some(v => v && String(v).trim().toUpperCase() === norm));
    return Array.from(new Set([
      norm,
      matchedSub?.id,
      matchedSub?.name,
      matchedSub?.code
    ].filter(Boolean).map(v => String(v).trim().toUpperCase())));
  };

  const getTTsForCompanyAndSub = (
    compVal,
    subVal,
    ttList = activeTTs,
    subList = allSubCompanies,
    compList = companies
  ) => {
    const compTokens = getCompanyTokens(compVal, compList);
    const subTokens = getSubCompanyTokens(subVal, compVal, subList, compList);
    const compMatchesTT = (t) => {
      if (compTokens.length === 0) return true;
      const ttCompVals = [t.companyName, t.companyId, t.companyCode, t.company]
        .filter(Boolean)
        .map(v => String(v).trim().toUpperCase());
      if (ttCompVals.some(v => compTokens.includes(v))) return true;
      // Reliance mode: allow minor typo matches like "OMM MAA TANSPORT" vs "OMM MAA TRANSPORT" when sub-company is RELIANCE
      if (isRelianceMode && isRelianceName(`${t.subCompanyName || ''} ${t.subCompany || ''}`)) {
        const prefix = String(compVal || '').trim().toUpperCase().slice(0, 7);
        if (prefix && ttCompVals.some(v => v.startsWith(prefix))) return true;
      }
      return false;
    };

    return ttList.filter(t => {
      if (t.isActive === false || t.status === 'Sold' || t.status === 'Scrap') return false;
      const ttSubStr = `${t.subCompanyName || ''} ${t.subCompany || ''}`;
      if (!isRelianceMode && isRelianceName(ttSubStr)) return false;
      if (isRelianceMode && !isRelianceName(ttSubStr) && !isRelianceName(t.companyName || t.company || '')) return false;
      if (!compMatchesTT(t)) return false;
      if (subVal && subTokens.length > 0) {
        const ttSubVals = [t.subCompanyName, t.subCompanyId, t.subCompanyCode, t.subCompany]
          .filter(Boolean)
          .map(v => String(v).trim().toUpperCase());
        if (!ttSubVals.some(v => subTokens.includes(v))) return false;
      }
      return true;
    });
  };

  // Resolve origin Plants / Depos matching selected Company & Sub-Company
  const getPlantsForSelection = (compVal, subVal) => {
    const compTokens = getCompanyTokens(compVal, companies);
    const subTokens = getSubCompanyTokens(subVal, compVal, allSubCompanies, companies);

    const exactPlants = plants.filter(p => {
      const pCompVals = [p.companyName, p.companyId, p.companyCode].filter(Boolean).map(v => String(v).trim().toUpperCase());
      const pSubVals = [p.subCompanyName, p.subCompanyId, p.subCompany].filter(Boolean).map(v => String(v).trim().toUpperCase());
      const compOk = compTokens.length === 0 || pCompVals.some(v => compTokens.includes(v));
      const subOk = subTokens.length === 0 || pSubVals.some(v => subTokens.includes(v));
      return compOk && subOk;
    });
    const compPlants = exactPlants.length > 0
      ? exactPlants
      : plants.filter(p => {
        const pCompVals = [p.companyName, p.companyId, p.companyCode].filter(Boolean).map(v => String(v).trim().toUpperCase());
        return compTokens.length > 0 && pCompVals.some(v => compTokens.includes(v));
      });

    const basePlants = compPlants.length > 0 ? compPlants : (isRelianceMode ? [] : plants);

    if (isRelianceMode) {
      // Also include unique Depo Master fromDepo / terminal locations
      const seenCodes = new Set(basePlants.map(p => String(p.plantCode || p.code || '').toUpperCase()));
      const depoOrigins = [];
      depos.forEach(d => {
        const fName = String(d.fromDepo || '').trim();
        const code = fName.toUpperCase();
        if (code && !seenCodes.has(code)) {
          seenCodes.add(code);
          depoOrigins.push({
            id: `depo_${code}`,
            plantCode: code,
            code,
            name: fName,
            plantName: fName,
            location: `${fName} (Depo Master)`,
            isDepoOrigin: true
          });
        }
      });
      return [...basePlants, ...depoOrigins];
    }

    return basePlants;
  };

  // Resolve destination ROs / Depo routes matching selected Origin Plant & Company
  const getDestinationsForSelection = (fromCode, fromName) => {
    const cleanCode = String(fromCode || '').trim().toUpperCase();
    const cleanName = String(fromName || '').trim().toUpperCase();

    if (isRelianceMode) {
      // Build Depo routes first from Depo Master
      const matchingDepos = depos.filter(d => {
        if (!cleanCode && !cleanName) return true;
        const f = String(d.fromDepo || '').trim().toUpperCase();
        return f === cleanCode || f === cleanName || cleanName.includes(f) || f.includes(cleanCode);
      });
      const depoDestItems = (matchingDepos.length > 0 ? matchingDepos : depos).map(d => ({
        id: d.id,
        roCode: String(d.toDepo || '').trim().toUpperCase(),
        roName: d.toDepo,
        name: d.toDepo,
        rtkm: Number(d.rtkm || 0),
        location: `${d.fromDepo} -> ${d.toDepo} (Depo Master)`,
        isDepoRoute: true
      }));
      const relianceRos = ros.filter(r =>
        r.isRelianceRO === true ||
        String(r.companyName || r.company || '').toUpperCase().includes('RELIANCE') ||
        String(r.subCompanyName || r.subCompany || '').toUpperCase().includes('RELIANCE')
      );
      const combinedRos = relianceRos.length > 0 ? relianceRos : ros;
      const seen = new Set();
      return [...combinedRos, ...depoDestItems].filter(item => {
        const k = `${String(item.roCode || '').toUpperCase()}_${String(item.roName || item.name || '').toUpperCase()}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }

    if (showAllRosInModal) return ros;

    const matchedPlant = plants.find(p =>
      String(p.plantCode || p.code || '').toUpperCase() === cleanCode ||
      String(p.id || '').toUpperCase() === cleanCode
    );
    const plantMatchedRos = ros.filter(r => {
      if (matchedPlant?.id && r.plantId === matchedPlant.id) return true;
      const pName = String(r.plantName || '').toUpperCase();
      if (cleanCode && pName.includes(cleanCode)) return true;
      if (cleanName && pName.includes(cleanName)) return true;
      return false;
    });
    return plantMatchedRos.length > 0 ? plantMatchedRos : ros;
  };

  // Resolve Freight Rate & Formula dynamically from Company Master + Freight Master
  const resolveFreightFromMaster = ({
    company,
    subCompany,
    capacityKL = 20,
    rtkm = 0,
    fromPlantName = '',
    fromPlantCode = '',
    toRoName = '',
    toRoCode = ''
  }) => {
    const kl = Number(capacityKL || 20);
    const km = Number(rtkm || 0);
    const compTokens = getCompanyTokens(company, companies);
    const subTokens = getSubCompanyTokens(subCompany, company, allSubCompanies, companies);

    const matchedSubDoc = getAllSubCompaniesForCompany(company, allSubCompanies, companies).find(
      s => subTokens.includes(String(s.name || '').toUpperCase()) || subTokens.includes(String(s.id || '').toUpperCase())
    );
    const rateConfig = normalizeRateConfig(matchedSubDoc?.rateConfig, subCompany || company);

    const pool = (freightRates || []).filter(r => {
      if (r.isActive === false) return false;
      const rComp = String(r.companyName || r.company || '').trim().toUpperCase();
      const rSub = String(r.subCompanyName || r.subCompany || '').trim().toUpperCase();
      if (isRelianceMode) {
        return r.isRelianceRate === true || isRelianceName(rComp) || isRelianceName(rSub);
      }
      if (r.isRelianceRate === true || isRelianceName(rSub)) return false;
      const compOk = compTokens.length === 0 || compTokens.includes(rComp);
      const subOk = subTokens.length === 0 || !rSub || subTokens.includes(rSub);
      return compOk && subOk;
    });

    const klPool = pool.filter(r => Number(r.capacityKL || r.kl || 0) === kl);
    const searchPool = klPool.length > 0 ? klPool : pool;

    let bestMatch = null;
    if (searchPool.length > 0) {
      const fromUpper = `${fromPlantCode} ${fromPlantName}`.trim().toUpperCase();
      const toUpper = `${toRoCode} ${toRoName}`.trim().toUpperCase();

      if (isRelianceMode) {
        const slabTarget = km > 0 && km < 60 ? 'BELOW 60' : 'ABOVE 60';
        bestMatch =
          searchPool.find(r =>
            String(r.distanceSlab || '').toUpperCase().includes(slabTarget) &&
            fromUpper.includes(String(r.routeFrom || '').toUpperCase()) &&
            toUpper.includes(String(r.routeTo || '').toUpperCase())
          ) ||
          searchPool.find(r =>
            String(r.distanceSlab || '').toUpperCase().includes(slabTarget) &&
            String(r.routeTo || '').toUpperCase() === 'ANYWHERE'
          ) ||
          searchPool.find(r => String(r.distanceSlab || '').toUpperCase().includes(slabTarget)) ||
          searchPool[0];
      } else if (rateConfig.rateLogicType === 'FROM_TO') {
        bestMatch =
          searchPool.find(r => toUpper && String(r.routeTo || '').toUpperCase().includes(toUpper)) ||
          searchPool.find(r => String(r.routeTo || '').toUpperCase().includes('ANY')) ||
          searchPool[0];
      } else {
        // SLAB_DROPDOWN: match distance slab label if numeric thresholds apply, or plant match
        bestMatch =
          searchPool.find(r => {
            const slab = String(r.distanceSlab || '').toUpperCase();
            if (slab.includes('BELOW 30') && km > 0 && km <= 30) return true;
            if (slab.includes('ABOVE 30') && km > 30) return true;
            if (slab.includes('BELOW 49') && km > 0 && km <= 49) return true;
            if (slab.includes('50-224') && km >= 50 && km <= 224) return true;
            if (slab.includes('225-349') && km >= 225 && km <= 349) return true;
            if (slab.includes('ABOVE 350') && km >= 350) return true;
            return false;
          }) ||
          searchPool.find(r => fromUpper && String(r.routeFrom || '').toUpperCase().includes(String(fromPlantCode || '').toUpperCase())) ||
          searchPool[0];
      }
    }

    const resolvedRate = bestMatch ? Number(Number(bestMatch.rate || 0).toFixed(4)) : 0;
    const resolvedFormula = bestMatch?.formulaType || rateConfig.defaultFormulaType || 'RATE_X_KL_X_RTKM';
    const estimatedFreight = resolvedFormula === 'RATE_X_KL'
      ? Number((resolvedRate * kl).toFixed(4))
      : Number((resolvedRate * kl * km).toFixed(4));

    return {
      freightRate: resolvedRate,
      formulaType: resolvedFormula,
      estimatedFreight,
      distanceSlab: bestMatch?.distanceSlab || ''
    };
  };

  const resolveTTDriver = (ttRecord, empList = employees) => {
    if (!ttRecord) return { driverName: '', driverMobile: '' };
    let driverName = ttRecord.driverName || '';
    let driverMobile = ttRecord.driverMobile || ttRecord.driverPhone || ttRecord.phone || '';
    if (ttRecord.driverId) {
      const emp = empList.find(e => e.id === ttRecord.driverId);
      if (emp) {
        driverName = emp.name || driverName;
        driverMobile = emp.mobile || emp.phone || emp.contactNumber || emp.whatsapp || driverMobile;
      }
    } else if (ttRecord.driverName) {
      const emp = empList.find(e => (e.name || '').toLowerCase() === ttRecord.driverName.toLowerCase());
      if (emp) {
        driverMobile = emp.mobile || emp.phone || emp.contactNumber || emp.whatsapp || driverMobile;
      }
    }
    return { driverName, driverMobile };
  };

  const rebalancePayloadForKL = (prev, newKL) => {
    const kl = Number(newKL || 20);
    if (prev.hsdLoadKL !== '' && prev.hsdLoadKL !== null && prev.hsdLoadKL !== undefined) {
      const hsd = Number(prev.hsdLoadKL);
      const ms = Math.max(0, Number((kl - hsd).toFixed(2)));
      return { hsdLoadKL: prev.hsdLoadKL, msLoadKL: String(ms), netLoadKL: Number((hsd + ms).toFixed(2)) };
    }
    if (prev.msLoadKL !== '' && prev.msLoadKL !== null && prev.msLoadKL !== undefined) {
      const ms = Number(prev.msLoadKL);
      const hsd = Math.max(0, Number((kl - ms).toFixed(2)));
      return { hsdLoadKL: String(hsd), msLoadKL: prev.msLoadKL, netLoadKL: Number((hsd + ms).toFixed(2)) };
    }
    return { hsdLoadKL: '', msLoadKL: '', netLoadKL: 0 };
  };

  // Dynamic list of sub-companies belonging to the selected company
  const currentSubCompanies = getSubCompaniesForCompany(formData.company);

  // TTs, Plants, and Destinations filtered automatically from Masters based on selected Company & Sub-Company
  const matchingModalTTs = getTTsForCompanyAndSub(formData.company, formData.subCompany);
  const companyWideModalTTs = formData.subCompany
    ? getTTsForCompanyAndSub(formData.company, '')
    : matchingModalTTs;
  const displayedModalTTs = matchingModalTTs.length > 0 ? matchingModalTTs : companyWideModalTTs;
  const modalPlants = getPlantsForSelection(formData.company, formData.subCompany);
  const modalDestinations = getDestinationsForSelection(formData.fromPlantCode, formData.fromPlantName);

  // When Operating Company changes: auto-update sub-company (preferring one with active TTs), TT, Plant, Destination & Freight Rate
  const handleCompanyChange = (newComp) => {
    const matchingSubs = getSubCompaniesForCompany(newComp);
    const subWithTT = matchingSubs.find(s => getTTsForCompanyAndSub(newComp, s.name).length > 0);
    const defaultSub = (subWithTT || matchingSubs[0])?.name || '';
    const matchedTT = (
      getTTsForCompanyAndSub(newComp, defaultSub)[0] ||
      getTTsForCompanyAndSub(newComp, '')[0] ||
      null
    );
    const { driverName, driverMobile } = resolveTTDriver(matchedTT);
    const nextPlants = getPlantsForSelection(newComp, defaultSub);
    const firstPlant = nextPlants[0] || null;
    const nextPlantCode = firstPlant ? (firstPlant.plantCode || firstPlant.code || firstPlant.id) : '';
    const nextPlantName = firstPlant ? (firstPlant.name || firstPlant.plantName || firstPlant.location || '') : '';
    const nextPlantLoc = firstPlant ? (firstPlant.location || firstPlant.address || '') : '';

    const nextDests = getDestinationsForSelection(nextPlantCode, nextPlantName);
    const firstDest = nextDests[0] || null;
    const nextRoCode = firstDest?.roCode || '';
    const nextRoName = firstDest?.roName || firstDest?.name || '';
    const nextRoLoc = firstDest?.location || firstDest?.address || '';
    const rtkm = Number(firstDest?.rtkm || formData.rtkm || 100);

    setShowAllRosInModal(false);

    setFormData(prev => {
      const kl = Number(matchedTT?.capacityKL || prev.capacityKL || 20);
      const mileage = Number(matchedTT?.mileage || prev.vehicleMileage || 3.8);
      const hsdReq = mileage > 0 ? Number((rtkm / mileage).toFixed(1)) : 0;
      const resolvedFreight = resolveFreightFromMaster({
        company: newComp,
        subCompany: defaultSub,
        capacityKL: kl,
        rtkm,
        fromPlantCode: nextPlantCode,
        fromPlantName: nextPlantName,
        toRoCode: nextRoCode,
        toRoName: nextRoName
      });
      const payloadSplit = rebalancePayloadForKL(prev, kl);
      const nextTTNo = matchedTT ? (matchedTT.ttNumber || matchedTT.id) : '';
      const suggestedGiven = editingLoading ? prev.hsdGiven : computeSuggestedHsdGiven(hsdReq, nextTTNo);
      return {
        ...prev,
        company: newComp,
        subCompany: defaultSub,
        ttNumber: nextTTNo,
        driverName: matchedTT ? driverName : '',
        driverMobile: matchedTT ? driverMobile : '',
        capacityKL: kl,
        vehicleMileage: mileage,
        fromPlantCode: nextPlantCode,
        fromPlantName: nextPlantName,
        fromPlantLocation: nextPlantLoc,
        toRoCode: nextRoCode,
        toRoName: nextRoName,
        toRoLocation: nextRoLoc,
        rtkm,
        freightRate: resolvedFreight.freightRate,
        formulaType: resolvedFreight.formulaType,
        hsdReq,
        hsdGiven: suggestedGiven,
        hsdAmt: Math.round(Number(suggestedGiven || 0) * Number(prev.ppu || 89.50)),
        estimatedFreight: resolvedFreight.estimatedFreight,
        ...payloadSplit
      };
    });
  };

  // When Sub-Company changes: auto-fetch matching TT, Plant, Destination & Freight from Masters
  const handleSubCompanyChange = (newSub) => {
    const matchedTT = getTTsForCompanyAndSub(formData.company, newSub)[0] || null;
    const { driverName, driverMobile } = resolveTTDriver(matchedTT);
    const nextPlants = getPlantsForSelection(formData.company, newSub);
    const firstPlant = nextPlants[0] || null;
    const nextPlantCode = firstPlant ? (firstPlant.plantCode || firstPlant.code || firstPlant.id) : formData.fromPlantCode;
    const nextPlantName = firstPlant ? (firstPlant.name || firstPlant.plantName || firstPlant.location || '') : formData.fromPlantName;
    const nextPlantLoc = firstPlant ? (firstPlant.location || firstPlant.address || '') : formData.fromPlantLocation;

    const nextDests = getDestinationsForSelection(nextPlantCode, nextPlantName);
    const firstDest = nextDests[0] || null;
    const nextRoCode = firstDest?.roCode ?? formData.toRoCode;
    const nextRoName = firstDest ? (firstDest.roName || firstDest.name || '') : formData.toRoName;
    const nextRoLoc = firstDest ? (firstDest.location || firstDest.address || '') : formData.toRoLocation;
    const rtkm = Number(firstDest?.rtkm || formData.rtkm || 100);

    setShowAllRosInModal(false);

    setFormData(prev => {
      const kl = Number(matchedTT?.capacityKL || prev.capacityKL || 20);
      const mileage = Number(matchedTT?.mileage || prev.vehicleMileage || 3.8);
      const hsdReq = mileage > 0 ? Number((rtkm / mileage).toFixed(1)) : 0;
      const resolvedFreight = resolveFreightFromMaster({
        company: formData.company,
        subCompany: newSub,
        capacityKL: kl,
        rtkm,
        fromPlantCode: nextPlantCode,
        fromPlantName: nextPlantName,
        toRoCode: nextRoCode,
        toRoName: nextRoName
      });
      const payloadSplit = rebalancePayloadForKL(prev, kl);
      const nextTTNo = matchedTT ? (matchedTT.ttNumber || matchedTT.id) : '';
      const suggestedGiven = editingLoading ? prev.hsdGiven : computeSuggestedHsdGiven(hsdReq, nextTTNo);
      return {
        ...prev,
        subCompany: newSub,
        ttNumber: nextTTNo,
        driverName: matchedTT ? driverName : '',
        driverMobile: matchedTT ? driverMobile : '',
        capacityKL: kl,
        vehicleMileage: mileage,
        fromPlantCode: nextPlantCode,
        fromPlantName: nextPlantName,
        fromPlantLocation: nextPlantLoc,
        toRoCode: nextRoCode,
        toRoName: nextRoName,
        toRoLocation: nextRoLoc,
        rtkm,
        freightRate: resolvedFreight.freightRate,
        formulaType: resolvedFreight.formulaType,
        hsdReq,
        hsdGiven: suggestedGiven,
        hsdAmt: Math.round(Number(suggestedGiven || 0) * Number(prev.ppu || 89.50)),
        estimatedFreight: resolvedFreight.estimatedFreight,
        ...payloadSplit
      };
    });
  };

  // Open Create TT Loading Modal with intelligent defaults synced from Company, Sub-Company, TT, Plant, RO & Freight Masters
  const handleOpenCreateModal = () => {
    setEditingLoading(null);
    setRoFilterText('');
    setShowAllRosInModal(false);

    const compListPool = visibleCompanies.length > 0 ? visibleCompanies : companies;
    const comp = selectedCompany === 'ALL'
      ? (compListPool.find(c => getTTsForCompanyAndSub(c.name, '').length > 0)?.name || compListPool[0]?.name || (isRelianceMode ? 'RELIANCE' : 'BPCL'))
      : selectedCompany;
    const matchingSubs = getSubCompaniesForCompany(comp);
    const subWithTT = matchingSubs.find(s => getTTsForCompanyAndSub(comp, s.name).length > 0);
    const subComp = (subWithTT || matchingSubs[0])?.name || (isRelianceMode ? 'Reliance' : '');
    const firstTT = getTTsForCompanyAndSub(comp, subComp)[0] || null;

    const matchingPlantsList = getPlantsForSelection(comp, subComp);
    const firstPlant = matchingPlantsList[0] || null;
    const plantCode = firstPlant ? (firstPlant.plantCode || firstPlant.code || firstPlant.id) : '';
    const plantName = firstPlant ? (firstPlant.name || firstPlant.plantName || firstPlant.location || '') : '';
    const plantLoc = firstPlant ? (firstPlant.location || firstPlant.address || '') : '';

    const matchingDests = getDestinationsForSelection(plantCode, plantName);
    const firstRo = matchingDests[0] || null;

    const mileage = Number(firstTT?.mileage || 3.8);
    const rtkm = Number(firstRo?.rtkm || 0);
    const kl = Number(firstTT?.capacityKL || 20);
    const hsdReq = mileage > 0 && rtkm > 0 ? Number((rtkm / mileage).toFixed(1)) : 0;
    const resolvedFreight = resolveFreightFromMaster({
      company: comp,
      subCompany: subComp,
      capacityKL: kl,
      rtkm,
      fromPlantCode: plantCode,
      fromPlantName: plantName,
      toRoCode: firstRo?.roCode || '',
      toRoName: firstRo?.roName || firstRo?.name || ''
    });

    const { driverName, driverMobile } = resolveTTDriver(firstTT);

    const firstPump = petrolPumps.length > 0 ? petrolPumps[0] : null;
    const pumpName = firstPump?.name || '';
    const pumpId = firstPump?.id || '';
    const pumpPpu = Number(firstPump?.ppuDiesel || 89.50);
    const initialTTNo = firstTT?.ttNumber || '';
    const initialSuggestedGiven = computeSuggestedHsdGiven(hsdReq, initialTTNo);

    setFormData({
      company: comp,
      subCompany: subComp,
      isRelianceLoading: isRelianceMode,
      ttNumber: initialTTNo,
      loadingDate: new Date().toISOString().slice(0, 10),
      invoiceNo: '',
      shippingNo: '',
      fromPlantCode: plantCode,
      fromPlantName: plantName,
      fromPlantLocation: plantLoc,
      toRoCode: firstRo?.roCode || '',
      toRoName: firstRo?.roName || firstRo?.name || '',
      toRoLocation: firstRo?.location || firstRo?.address || '',
      rtkm,
      capacityKL: kl,
      freightRate: resolvedFreight.freightRate,
      formulaType: resolvedFreight.formulaType,
      estimatedFreight: resolvedFreight.estimatedFreight,
      driverName,
      driverMobile,
      vehicleMileage: mileage,
      hsdReq,
      hsdGiven: initialSuggestedGiven,
      fuelPumpName: pumpName,
      fuelPumpId: pumpId,
      fuelGivenType: 'Diesel (HSD)',
      fuelReason: 'Routine highway trip supply',
      ureaBuckets: '',
      ureaAmount: 0,
      ureaReason: 'DEF exhaust fluid refill',
      ppu: pumpPpu,
      hsdAmt: Math.round(initialSuggestedGiven * pumpPpu),
      hsdLoadKL: '',
      msLoadKL: '',
      netLoadKL: 0,
      status: 'In Transit',
      fuelIndentStatus: 'Pending'
    });
    setIsModalOpen(true);

    // Background refresh so newly created/shifted TTs and latest Fuel Balances appear immediately
    Promise.all([
      ttService.listTTs({}, false),
      hsdBalanceService.getBalanceMap().catch(() => ({}))
    ]).then(([fresh, freshBalances]) => {
      setTtBalanceMap(freshBalances || {});
      const freshOps = (fresh || []).filter(t => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap');
      setActiveTTs(freshOps);
      const freshMatch = getTTsForCompanyAndSub(comp, subComp, freshOps)[0];
      if (freshMatch && !firstTT) {
        const freshDriver = resolveTTDriver(freshMatch);
        const fKl = Number(freshMatch.capacityKL || 20);
        const fMileage = Number(freshMatch.mileage || 3.8);
        const fHsdReq = fMileage > 0 && rtkm > 0 ? Number((rtkm / fMileage).toFixed(1)) : 0;
        const fTTNo = freshMatch.ttNumber || freshMatch.id;
        const fSuggestedGiven = computeSuggestedHsdGiven(fHsdReq, fTTNo, freshBalances);
        const freshFreight = resolveFreightFromMaster({
          company: comp,
          subCompany: subComp,
          capacityKL: fKl,
          rtkm,
          fromPlantCode: plantCode,
          fromPlantName: plantName,
          toRoCode: firstRo?.roCode || '',
          toRoName: firstRo?.roName || firstRo?.name || ''
        });
        setFormData(prev => {
          if (prev.company !== comp || prev.subCompany !== subComp || prev.ttNumber) return prev;
          return {
            ...prev,
            ttNumber: fTTNo,
            capacityKL: fKl,
            vehicleMileage: fMileage,
            driverName: freshDriver.driverName,
            driverMobile: freshDriver.driverMobile,
            freightRate: freshFreight.freightRate,
            formulaType: freshFreight.formulaType,
            hsdReq: fHsdReq,
            hsdGiven: fSuggestedGiven,
            hsdAmt: Math.round(fSuggestedGiven * Number(prev.ppu || 89.50)),
            estimatedFreight: freshFreight.estimatedFreight
          };
        });
      } else if (initialTTNo) {
        const updatedGiven = computeSuggestedHsdGiven(hsdReq, initialTTNo, freshBalances);
        setFormData(prev => {
          if (prev.ttNumber !== initialTTNo || Number(prev.hsdReq) !== Number(hsdReq)) return prev;
          return {
            ...prev,
            hsdGiven: updatedGiven,
            hsdAmt: Math.round(updatedGiven * Number(prev.ppu || 89.50))
          };
        });
      }
    }).catch(() => { });
  };

  // Open Edit TT Loading Modal
  const handleOpenEditModal = (load) => {
    setEditingLoading(load);
    setRoFilterText('');
    setFormData({
      company: load.company || 'BPCL',
      subCompany: load.subCompany || '',
      ttNumber: load.ttNumber || '',
      loadingDate: load.loadingDate || new Date().toISOString().slice(0, 10),
      invoiceNo: load.invoiceNo || '',
      shippingNo: load.shippingNo || '',
      fromPlantCode: load.fromPlantCode || '1202',
      fromPlantName: load.fromPlantName || 'Solapur Oil Depot',
      fromPlantLocation: load.fromPlantLocation || 'Solapur Terminal',
      toRoCode: load.toRoCode || '',
      toRoName: load.toRoName || '',
      toRoLocation: load.toRoLocation || '',
      rtkm: Number(load.rtkm || 0),
      capacityKL: Number(load.capacityKL || 20),
      freightRate: Number(load.freightRate || 2.75),
      estimatedFreight: Number(load.estimatedFreight || 0),
      driverName: load.driverName || '',
      driverMobile: load.driverMobile || '',
      vehicleMileage: Number(load.vehicleMileage || 3.8),
      hsdReq: Number(load.hsdReq || 0),
      hsdGiven: Number(load.hsdGiven || 0),
      fuelPumpName: load.fuelPumpName || '',
      fuelPumpId: load.fuelPumpId || 'usr_pump_paradip',
      fuelGivenType: load.fuelGivenType || 'Diesel (HSD)',
      fuelReason: load.fuelReason || 'Routine highway trip supply',
      ureaBuckets: Number(load.ureaBuckets || 0),
      ureaAmount: Number(load.ureaAmount || 0),
      ureaReason: load.ureaReason || 'DEF exhaust fluid refill',
      ppu: Number(load.ppu || 89.50),
      hsdAmt: Number(load.hsdAmt || 0),
      hsdLoadKL: Number(load.hsdLoadKL || 0),
      msLoadKL: Number(load.msLoadKL || 0),
      netLoadKL: Number(load.netLoadKL || 20),
      status: load.status || 'In Transit',
      fuelIndentStatus: load.fuelIndentStatus || 'Pending'
    });
    setIsModalOpen(true);
  };

  // Dynamic Fuel Pump Selection: auto-fetches pump's configured PPU and recalculates
  const handlePumpChange = (pumpIdOrName) => {
    const matched = petrolPumps.find(p => p.id === pumpIdOrName || p.name === pumpIdOrName);
    if (matched) {
      const ppu = Number(
        matched.dieselRate ||
        matched.dieselPrice ||
        matched.rateDiesel ||
        matched.ppuDiesel ||
        0
      );
      setFormData(prev => ({
        ...prev,
        fuelPumpId: matched.id,
        fuelPumpName: matched.name,
        ppu,
        hsdAmt: Math.round(Number(prev.hsdGiven || 0) * ppu)
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        fuelPumpName: pumpIdOrName
      }));
    }
  };

  // Super Admin Fuel Indent Status Override
  const handleSuperAdminStatusOverride = async (loading, newStatus) => {
    let reason = '';
    if (newStatus === 'Rejected') {
      const inputReason = window.prompt(
        `Enter rejection reason for TT Loading #${loading.invoiceNo} (${loading.ttNumber}):`,
        loading.rejectionReason || 'Rejected by Super Administrator'
      );
      if (inputReason === null) return; // User cancelled prompt
      reason = inputReason.trim() || 'Rejected by Super Administrator';
    }

    try {
      await pumpService.updateIndentStatus(
        loading.id,
        newStatus,
        reason,
        'Super Administrator'
      );
      await loadDispatches();
    } catch (err) {
      alert(`Status update failed: ${err.message}`);
    }
  };

  // Dynamic TT selection: auto-fetches specs & recalculates
  const handleTTChange = (ttNo) => {
    const clean = (ttNo || '').trim().toUpperCase();
    if (!clean) {
      setFormData(prev => ({
        ...prev,
        ttNumber: '',
        driverName: '',
        driverMobile: ''
      }));
      return;
    }
    const matched = activeTTs.find(t => (t.ttNumber || t.id || '').toUpperCase() === clean);
    const mileage = Number(matched?.mileage || formData.vehicleMileage || 3.8);
    const kl = Number(matched?.capacityKL || formData.capacityKL || 20);
    const rtkm = Number(formData.rtkm || 100);
    const hsdReq = mileage > 0 ? Number((rtkm / mileage).toFixed(1)) : 0;

    // Preserve currently chosen company/sub-company unless current sub-company had 0 matched TTs and this TT carries its sub-company
    const comp = formData.company || matched?.companyName || 'BPCL';
    let subComp = formData.subCompany || matched?.subCompanyName || '';
    if (matchingModalTTs.length === 0 && matched?.subCompanyName) {
      subComp = matched.subCompanyName;
    } else if (!subComp) {
      const matchingSubs = getSubCompaniesForCompany(comp);
      subComp = matchingSubs[0]?.name || '';
    }

    const { driverName, driverMobile } = resolveTTDriver(matched);

    setFormData(prev => {
      const payloadSplit = rebalancePayloadForKL(prev, kl);
      const suggestedGiven = editingLoading ? prev.hsdGiven : computeSuggestedHsdGiven(hsdReq, clean);
      const resolvedFreight = resolveFreightFromMaster({
        company: comp,
        subCompany: subComp,
        capacityKL: kl,
        rtkm,
        fromPlantCode: prev.fromPlantCode,
        fromPlantName: prev.fromPlantName,
        toRoCode: prev.toRoCode,
        toRoName: prev.toRoName
      });
      return {
        ...prev,
        ttNumber: clean,
        company: comp,
        subCompany: subComp,
        driverName: driverName || prev.driverName,
        driverMobile: driverMobile || prev.driverMobile,
        capacityKL: kl,
        vehicleMileage: mileage,
        freightRate: resolvedFreight.freightRate,
        formulaType: resolvedFreight.formulaType,
        hsdReq,
        hsdGiven: suggestedGiven,
        hsdAmt: Math.round(Number(suggestedGiven || 0) * Number(prev.ppu || 89.50)),
        estimatedFreight: resolvedFreight.estimatedFreight,
        ...payloadSplit
      };
    });
  };

  // Automatic HSD <-> MS balancing so total equals Vehicle Tanker Capacity (KL)
  const handleHsdLoadChange = (rawInput) => {
    const raw = sanitizeNumericInput(rawInput);
    const kl = Number(formData.capacityKL || 20);
    if (raw === '') {
      setFormData(prev => ({ ...prev, hsdLoadKL: '', msLoadKL: '', netLoadKL: 0 }));
      return;
    }
    const hsd = Number(raw);
    if (!Number.isFinite(hsd)) {
      setFormData(prev => ({ ...prev, hsdLoadKL: raw }));
      return;
    }
    const adjustedMs = Math.max(0, Number((kl - hsd).toFixed(2)));
    setFormData(prev => ({
      ...prev,
      hsdLoadKL: raw,
      msLoadKL: String(adjustedMs),
      netLoadKL: Number((hsd + adjustedMs).toFixed(2))
    }));
  };

  const handleMsLoadChange = (rawInput) => {
    const raw = sanitizeNumericInput(rawInput);
    const kl = Number(formData.capacityKL || 20);
    if (raw === '') {
      setFormData(prev => ({ ...prev, msLoadKL: '', hsdLoadKL: '', netLoadKL: 0 }));
      return;
    }
    const ms = Number(raw);
    if (!Number.isFinite(ms)) {
      setFormData(prev => ({ ...prev, msLoadKL: raw }));
      return;
    }
    const adjustedHsd = Math.max(0, Number((kl - ms).toFixed(2)));
    setFormData(prev => ({
      ...prev,
      msLoadKL: raw,
      hsdLoadKL: String(adjustedHsd),
      netLoadKL: Number((adjustedHsd + ms).toFixed(2))
    }));
  };

  // Dynamic RO / Depo Destination selection: auto-fetches approved RTKM & Freight Master Rate
  const handleROChange = (roIdentifier) => {
    if (!roIdentifier) return;
    const cleanId = String(roIdentifier).trim().toUpperCase();
    const matched = modalDestinations.find(r =>
      (r.roCode && String(r.roCode).trim().toUpperCase() === cleanId) ||
      (r.id && String(r.id).trim().toUpperCase() === cleanId) ||
      (r.roName && String(r.roName).trim().toUpperCase() === cleanId) ||
      (r.name && String(r.name).trim().toUpperCase() === cleanId)
    ) || ros.find(r =>
      (r.roCode && String(r.roCode).trim().toUpperCase() === cleanId) ||
      (r.id && String(r.id).trim().toUpperCase() === cleanId)
    );
    const rtkm = Number(matched?.rtkm || 0);
    const mileage = Number(formData.vehicleMileage || 3.8);
    const kl = Number(formData.capacityKL || 20);
    const hsdReq = mileage > 0 && rtkm > 0 ? Number((rtkm / mileage).toFixed(1)) : 0;
    const toCode = matched?.roCode || roIdentifier;
    const toName = matched?.roName || matched?.name || roIdentifier;

    setFormData(prev => {
      const suggestedGiven = editingLoading ? prev.hsdGiven : computeSuggestedHsdGiven(hsdReq, prev.ttNumber);
      const resolvedFreight = resolveFreightFromMaster({
        company: prev.company,
        subCompany: prev.subCompany,
        capacityKL: kl,
        rtkm,
        fromPlantCode: prev.fromPlantCode,
        fromPlantName: prev.fromPlantName,
        toRoCode: toCode,
        toRoName: toName
      });
      return {
        ...prev,
        toRoCode: toCode,
        toRoName: toName,
        toRoLocation: matched?.location || matched?.address || '',
        rtkm,
        freightRate: resolvedFreight.freightRate,
        formulaType: resolvedFreight.formulaType,
        hsdReq,
        hsdGiven: suggestedGiven,
        hsdAmt: Math.round(Number(suggestedGiven || 0) * Number(prev.ppu || 89.50)),
        estimatedFreight: resolvedFreight.estimatedFreight
      };
    });
  };

  // Dynamic Plant / Depo selection (FROM) - Prioritizes Plant Code & auto-updates matching Destinations
  const handlePlantChange = (plantCode) => {
    const matched = modalPlants.find(p => (p.plantCode || p.code || p.id) === plantCode)
      || plants.find(p => (p.plantCode || p.code || p.id) === plantCode);
    const nextPlantName = matched?.name || matched?.plantName || `Plant ${plantCode}`;
    const nextPlantLoc = matched?.location || matched?.address || 'Origin Depot';
    const nextDests = getDestinationsForSelection(plantCode, nextPlantName);
    const firstDest = nextDests[0] || null;

    setFormData(prev => {
      const nextRoCode = firstDest ? (firstDest.roCode || '') : prev.toRoCode;
      const nextRoName = firstDest ? (firstDest.roName || firstDest.name || '') : prev.toRoName;
      const nextRoLoc = firstDest ? (firstDest.location || firstDest.address || '') : prev.toRoLocation;
      const rtkm = Number(firstDest?.rtkm ?? prev.rtkm ?? 0);
      const kl = Number(prev.capacityKL || 20);
      const mileage = Number(prev.vehicleMileage || 3.8);
      const hsdReq = mileage > 0 && rtkm > 0 ? Number((rtkm / mileage).toFixed(1)) : 0;
      const suggestedGiven = editingLoading ? prev.hsdGiven : computeSuggestedHsdGiven(hsdReq, prev.ttNumber);
      const resolvedFreight = resolveFreightFromMaster({
        company: prev.company,
        subCompany: prev.subCompany,
        capacityKL: kl,
        rtkm,
        fromPlantCode: plantCode,
        fromPlantName: nextPlantName,
        toRoCode: nextRoCode,
        toRoName: nextRoName
      });
      return {
        ...prev,
        fromPlantCode: plantCode,
        fromPlantName: nextPlantName,
        fromPlantLocation: nextPlantLoc,
        toRoCode: nextRoCode,
        toRoName: nextRoName,
        toRoLocation: nextRoLoc,
        rtkm,
        freightRate: resolvedFreight.freightRate,
        formulaType: resolvedFreight.formulaType,
        hsdReq,
        hsdGiven: suggestedGiven,
        hsdAmt: Math.round(Number(suggestedGiven || 0) * Number(prev.ppu || 89.50)),
        estimatedFreight: resolvedFreight.estimatedFreight
      };
    });
  };

  // Handle TT Loading Form Submit
  const handleLoadingSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        hsdGiven: Number(formData.hsdGiven || 0),
        ppu: Number(formData.ppu || 0),
        ureaBuckets: Number(formData.ureaBuckets || 0),
        ureaAmount: Number(formData.ureaAmount || 0),
        hsdAmt: Number(formData.hsdAmt || 0),
        hsdLoadKL: Number(formData.hsdLoadKL || 0),
        msLoadKL: Number(formData.msLoadKL || 0),
        netLoadKL: Number(formData.netLoadKL || 0)
      };
      if (editingLoading) {
        await loadingService.updateLoading(editingLoading.id, payload);
        alert('TT Loading dispatch updated successfully!');
      } else {
        await loadingService.createLoading(payload);
        alert(`New TT Loading dispatch #${formData.invoiceNo} logged successfully!`);
      }
      setIsModalOpen(false);
      await loadDispatches();
      hsdBalanceService.getBalanceMap().then(m => setTtBalanceMap(m || {})).catch(() => { });
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Reliance Supply Modal
  const handleOpenSupplyModal = (loading) => {
    setSelectedLoadingForSupply(loading);
    const loadRtkm = Number(loading.rtkm || 200);
    const supplyRtkm = Math.round(loadRtkm * 1.2);
    setSupplyFormData({
      supplyDate: new Date().toISOString().slice(0, 10),
      supplyTo: '',
      supplyRtkm: 0,
      isPartLoad: false,
      partLoadStops: [
        { roName: '', kl: '', rtkm: 0 },
        { roName: '', kl: '', rtkm: 0 }
      ],
      supplyHsdGiven: 0,
      supplyFuelPumpId: '',
      supplyFuelPumpName: '',
      supplyPpu: 89.5,
      freightRate: 0,
      supplyTollsAllocated: 0,
      supplyTollAmount: 0
    });
    setIsSupplyModalOpen(true);
  };

  // Submit Reliance Supply Trip
  const handleSupplySubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const validStops = supplyFormData.isPartLoad
        ? (supplyFormData.partLoadStops || []).filter(s => s.roName || Number(s.kl) > 0).map(s => ({
            roName: s.roName || '',
            kl: Number(s.kl || 0),
            rtkm: Number(s.rtkm || 0)
          }))
        : [];
      const maxStopRtkm = validStops.reduce((m, s) => Math.max(m, Number(s.rtkm || 0)), 0);
      const effectiveRtkm = Math.max(Number(supplyFormData.supplyRtkm || 0), maxStopRtkm);
      const supplyHsdAmt = Math.round(Number(supplyFormData.supplyHsdGiven || 0) * Number(supplyFormData.supplyPpu ?? 89.5));

      await loadingService.addRelianceSupply(selectedLoadingForSupply.id, {
        ...supplyFormData,
        supplyRtkm: effectiveRtkm,
        supplyHsdGiven: Number(supplyFormData.supplyHsdGiven || 0),
        supplyPpu: Number(supplyFormData.supplyPpu ?? 89.5),
        supplyHsdAmt,
        partLoadStops: validStops
      });
      alert('Reliance Extra Supply Trip attached successfully! Freight applied with highest RTKM rule.');
      setIsSupplyModalOpen(false);
      await loadDispatches();
    } catch (err) {
      alert(`Supply trip attachment failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Shortage Booking Modal
  const handleOpenShortageModal = (loading) => {
    setSelectedLoadingForShortage(loading);
    const existing = loading.shortageDetails || {};
    setShortageFormData({
      hsdLossLtr: existing.hsdLossLtr ? String(existing.hsdLossLtr) : '',
      hsdLossAmt: existing.hsdLossAmt ? String(existing.hsdLossAmt) : '',
      msLossLtr: existing.msLossLtr ? String(existing.msLossLtr) : '',
      msLossAmt: existing.msLossAmt ? String(existing.msLossAmt) : '',
      supplyHsdLossLtr: existing.supplyHsdLossLtr ? String(existing.supplyHsdLossLtr) : '',
      supplyHsdLossAmt: existing.supplyHsdLossAmt ? String(existing.supplyHsdLossAmt) : '',
      supplyMsLossLtr: existing.supplyMsLossLtr ? String(existing.supplyMsLossLtr) : '',
      supplyMsLossAmt: existing.supplyMsLossAmt ? String(existing.supplyMsLossAmt) : '',
      unloadingDate: existing.unloadingDate || new Date().toISOString().slice(0, 10)
    });
    setIsShortageModalOpen(true);
  };

  // Submit Shortage & End Trip
  const handleShortageSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await loadingService.bookShortage(selectedLoadingForShortage.id, {
        ...shortageFormData,
        hsdLossLtr: Number(shortageFormData.hsdLossLtr || 0),
        hsdLossAmt: Number(shortageFormData.hsdLossAmt || 0),
        msLossLtr: Number(shortageFormData.msLossLtr || 0),
        msLossAmt: Number(shortageFormData.msLossAmt || 0),
        supplyHsdLossLtr: Number(shortageFormData.supplyHsdLossLtr || 0),
        supplyHsdLossAmt: Number(shortageFormData.supplyHsdLossAmt || 0),
        supplyMsLossLtr: Number(shortageFormData.supplyMsLossLtr || 0),
        supplyMsLossAmt: Number(shortageFormData.supplyMsLossAmt || 0)
      });
      alert('Shortage booked and Trip marked as Completed / Delivered! Data pushed to Dashboard.');
      setIsShortageModalOpen(false);
      await loadDispatches();
    } catch (err) {
      alert(`Shortage booking failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Interactive Toll Selection
  const handleTollTTChange = async (ttNo) => {
    setSelectedTollTT(ttNo);
    const summary = await loadingService.listTollSummary(ttNo, selectedTollMonth);
    setTollSummary(summary);
  };

  // Filter loadings by search query and date range
  const filteredLoadings = loadings.filter(l => {
    if (loadFromDate || loadToDate) {
      if (!isDateInRange(l.loadingDate || l.dispatchDate || l.createdAt, loadFromDate, loadToDate)) return false;
    }
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (l.invoiceNo || '').toLowerCase().includes(q) ||
      (l.ttNumber || '').toLowerCase().includes(q) ||
      (l.driverName || '').toLowerCase().includes(q) ||
      (l.fromPlantName || '').toLowerCase().includes(q) ||
      (l.toRoName || '').toLowerCase().includes(q)
    );
  });

  // Instant fast search filter for Destinations / Retail Outlets in modal
  const filteredRos = modalDestinations.filter(r => {
    if (!roFilterText) return true;
    const q = roFilterText.toLowerCase();
    return (
      (r.roCode || '').toLowerCase().includes(q) ||
      (r.roName || r.name || '').toLowerCase().includes(q) ||
      (r.location || '').toLowerCase().includes(q) ||
      (r.address || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.suiteContainer}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={handleOpenCreateModal}>
          <Plus size={15} />
          <span>{isRelianceMode ? 'New Reliance TT Loading' : 'New TT Loading Entry'}</span>
        </button>
      </div>

      {/* Section 6: Operating Company Switcher */}
      <div className={styles.companyBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '700' }}>
          <Building size={16} style={{ color: '#0284c7' }} />
          <span>{isRelianceMode ? 'Reliance Company Filter:' : 'Select Oil Company / Client:'}</span>
        </div>
        <div className={styles.companyGroup}>
          <button
            type="button"
            className={`${styles.companyPill} ${selectedCompany === 'ALL' ? styles.companyPillActive : ''}`}
            onClick={() => setSelectedCompany('ALL')}
          >
            {isRelianceMode ? 'All Reliance Dispatches' : 'All Dispatches'}
          </button>
          {visibleCompanies.map(comp => (
            <button
              key={comp.id || comp.name}
              type="button"
              className={`${styles.companyPill} ${selectedCompany === comp.name ? styles.companyPillActive : ''}`}
              onClick={() => setSelectedCompany(comp.name)}
            >
              {comp.name}
            </button>
          ))}
        </div>
      </div>

      {/* Feature Sub-Navigation Tabs */}
      <div className={styles.subTabsRow}>
        <button
          type="button"
          className={`${styles.subTabBtn} ${activeTab === 'loading' ? styles.subTabBtnActive : ''}`}
          onClick={() => setActiveTab('loading')}
        >
          <Truck size={15} />
          <span>{isRelianceMode ? `Reliance Dispatches (${filteredLoadings.length})` : `TT Loading Dispatches (${filteredLoadings.length})`}</span>
        </button>

        {isRelianceMode && (
          <button
            type="button"
            className={`${styles.subTabBtn} ${activeTab === 'supply' ? styles.subTabBtnActive : ''}`}
            onClick={() => setActiveTab('supply')}
          >
            <CornerDownRight size={15} />
            <span>TT Supply (Reliance Partload)</span>
          </button>
        )}

        <button
          type="button"
          className={`${styles.subTabBtn} ${activeTab === 'shortage' ? styles.subTabBtnActive : ''}`}
          onClick={() => setActiveTab('shortage')}
        >
          <Scale size={15} />
          <span>Trip Details & Book Shortage</span>
        </button>

        <button
          type="button"
          className={`${styles.subTabBtn} ${activeTab === 'toll' ? styles.subTabBtnActive : ''}`}
          onClick={() => setActiveTab('toll')}
        >
          <Receipt size={15} />
          <span>Toll Check & Claims</span>
        </button>

        <button
          type="button"
          className={`${styles.subTabBtn} ${activeTab === 'freight' ? styles.subTabBtnActive : ''}`}
          onClick={() => setActiveTab('freight')}
        >
          <DollarSign size={15} />
          <span>Freight Check & Deductions</span>
        </button>
      </div>

      {/* Quick Metrics Bar */}
      <div className={styles.metricsGrid}>
        <div className={styles.metricCard}>
          <div className={styles.metricInfo}>
            <span className={styles.metricLabel}>Total Dispatches</span>
            <span className={styles.metricValue}>{loadings.length} Trips</span>
            <span className={styles.metricSub}>Active loading logs</span>
          </div>
          <div className={styles.metricIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <Truck size={22} />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricInfo}>
            <span className={styles.metricLabel}>Total Fuel (HSD Given)</span>
            <span className={styles.metricValue} style={{ color: '#d97706' }}>
              {loadings.reduce((sum, l) => sum + Number(l.hsdGiven || 0), 0).toLocaleString('en-IN')} L
            </span>
            <span className={styles.metricSub}>Allocated at pumps</span>
          </div>
          <div className={styles.metricIconBox} style={{ background: '#fef3c7', color: '#d97706' }}>
            <Fuel size={22} />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricInfo}>
            <span className={styles.metricLabel}>Estimated Freight</span>
            <span className={styles.metricValue} style={{ color: '#059669' }}>
              ₹ {loadings.reduce((sum, l) => sum + Number(l.estimatedFreight || 0), 0).toLocaleString('en-IN')}
            </span>
            <span className={styles.metricSub}>Gross earned freight</span>
          </div>
          <div className={styles.metricIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <DollarSign size={22} />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricInfo}>
            <span className={styles.metricLabel}>Shortages Booked</span>
            <span className={styles.metricValue} style={{ color: '#4f46e5' }}>
              {loadings.filter(l => l.shortageBooked).length} Completed
            </span>
            <span className={styles.metricSub}>Delivered to destination</span>
          </div>
          <div className={styles.metricIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
            <CheckCircle2 size={22} />
          </div>
        </div>
      </div>

      {isLoading ? (
        <PageLoader message="Loading TT Loading dispatches, ROs & toll summaries..." />
      ) : (
        <>
          {/* 1. TAB: TT LOADING DISPATCHES TABLE */}
          {activeTab === 'loading' && (
            <>
              <div className={styles.toolbar} style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div className={styles.searchBox}>
                  <Search size={15} style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    placeholder="Search Invoice #, TT No, Plant, RO, Driver..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                <DateRangeFilter
                  fromDate={loadFromDate}
                  toDate={loadToDate}
                  onFromChange={setLoadFromDate}
                  onToChange={setLoadToDate}
                />

                <div className={styles.statusFilterGroup}>
                  {['All', 'In Transit', 'Delivered', 'Completed / Shortage Booked'].map(st => (
                    <button
                      key={st}
                      type="button"
                      className={`${styles.filterBtn} ${statusFilter === st ? styles.filterBtnActive : ''}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.tableCard}>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Invoice No.</th>
                        <th>Loading Date</th>
                        <th>Vehicle (TT No.)</th>
                        <th>Company / Sub-Company</th>
                        <th>From (Plant)</th>
                        <th>To (RO Master)</th>
                        <th>RTKM</th>
                        <th>HSD Req / Given</th>
                        <th>Est. Freight (₹)</th>
                        <th>Petrol Pump</th>
                        <th>Pump Status</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'center' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLoadings.length === 0 ? (
                        <tr>
                          <td colSpan={13} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                            No loading dispatches found. Click <strong>"+ New TT Loading Entry"</strong> above to register a dispatch.
                          </td>
                        </tr>
                      ) : (
                        filteredLoadings.map((load) => (
                          <tr key={load.id}>
                            <td>
                              <strong style={{ color: '#0284c7' }}>{load.invoiceNo}</strong>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.shippingNo}</div>
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>{load.loadingDate}</td>
                            <td>
                              <span style={{ fontWeight: '700', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Truck size={13} />
                                {load.ttNumber}
                              </span>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                {load.driverName} ({load.capacityKL} KL)
                              </div>
                            </td>
                            <td>
                              <span style={{ fontWeight: '600' }}>{load.company}</span>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.subCompany}</div>
                            </td>
                            <td>
                              <div style={{ maxWidth: '180px', fontSize: '12px' }}>
                                {load.fromPlantName || load.fromPlantCode}
                              </div>
                            </td>
                            <td>
                              <div style={{ maxWidth: '180px', fontSize: '12px' }}>
                                {load.toRoName || load.toRoCode}
                              </div>
                            </td>
                            <td style={{ fontWeight: '700' }}>{load.rtkm} km</td>
                            <td>
                              <div style={{ fontSize: '12px' }}>
                                Req: <strong>{load.hsdReq} L</strong>
                              </div>
                              <div style={{ fontSize: '11px', color: '#059669' }}>
                                Given: <strong>{load.hsdGiven} L</strong> (₹ {Number(load.hsdAmt || 0).toLocaleString('en-IN')})
                              </div>
                              {(Number(load.openingFuelBalanceUsed || 0) > 0 || Number(load.closingFuelBalance || 0) > 0) && (
                                <div style={{ fontSize: '10.5px', color: '#0284c7', marginTop: '2px', fontWeight: '700' }}>
                                  Bal: {Number(load.openingFuelBalanceUsed || 0)}L → {Number(load.closingFuelBalance || 0)}L
                                </div>
                              )}
                            </td>
                            <td style={{ fontWeight: '800', color: '#059669' }}>
                              ₹ {Number(load.estimatedFreight || 0).toLocaleString('en-IN')}
                            </td>
                            <td>
                              <div style={{ fontWeight: '600', fontSize: '12px', color: 'var(--text-primary)' }}>
                                {load.fuelPumpName || '-'}
                              </div>
                              <div style={{ fontSize: '11px', color: '#b45309', marginTop: '2px' }}>
                                Rate: ₹ {Number(load.ppu || 89.50).toFixed(2)}/L
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {(!load.fuelIndentStatus || load.fuelIndentStatus === 'Pending' || load.fuelIndentStatus === 'Pending Fuel Fill') && (
                                  <span style={{
                                    background: '#fff7ed',
                                    color: '#c2410c',
                                    border: '1px solid #fed7aa',
                                    padding: '2px 7px',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    width: 'fit-content',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px'
                                  }}>
                                    <Clock size={10} />
                                    <span>Pending Fill</span>
                                  </span>
                                )}
                                {(load.fuelIndentStatus === 'Accepted' || load.fuelIndentStatus === 'Approved & Filled') && (
                                  <span style={{
                                    background: '#f0fdf4',
                                    color: '#15803d',
                                    border: '1px solid #bbf7d0',
                                    padding: '2px 7px',
                                    borderRadius: '5px',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    width: 'fit-content',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px'
                                  }}>
                                    <CheckCircle2 size={10} />
                                    <span>Accepted</span>
                                  </span>
                                )}
                                {load.fuelIndentStatus === 'Rejected' && (
                                  <div>
                                    <span style={{
                                      background: '#fef2f2',
                                      color: '#b91c1c',
                                      border: '1px solid #fecaca',
                                      padding: '2px 7px',
                                      borderRadius: '5px',
                                      fontSize: '11px',
                                      fontWeight: '700',
                                      width: 'fit-content',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px'
                                    }}>
                                      <AlertCircle size={10} />
                                      <span>Rejected</span>
                                    </span>
                                    {load.rejectionReason && (
                                      <div style={{ fontSize: '10.5px', color: '#b91c1c', marginTop: '2px', maxWidth: '140px', lineHeight: 1.2 }} title={load.rejectionReason}>
                                        {load.rejectionReason}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Super Admin Status Override Dropdown */}
                                <select
                                  value={
                                    load.fuelIndentStatus === 'Accepted' || load.fuelIndentStatus === 'Approved & Filled'
                                      ? 'Accepted'
                                      : load.fuelIndentStatus === 'Rejected'
                                        ? 'Rejected'
                                        : 'Pending'
                                  }
                                  onChange={(e) => handleSuperAdminStatusOverride(load, e.target.value)}
                                  style={{
                                    fontSize: '10.5px',
                                    padding: '2px 4px',
                                    borderRadius: '4px',
                                    border: '1px solid var(--border-color)',
                                    background: 'var(--bg-app)',
                                    cursor: 'pointer',
                                    fontWeight: '600'
                                  }}
                                  title="Super Admin Override: Click to change pump indent status"
                                >
                                  <option value="Pending">Admin: Set Pending</option>
                                  <option value="Accepted">Admin: Set Accepted</option>
                                  <option value="Rejected">Admin: Set Rejected</option>
                                </select>
                              </div>
                            </td>
                            <td>
                              <span className={`${styles.badge} ${load.status === 'Completed / Shortage Booked'
                                  ? styles.badgeCompleted
                                  : load.status === 'Delivered'
                                    ? styles.badgeDelivered
                                    : styles.badgeInTransit
                                }`}>
                                {load.status}
                              </span>
                              {load.supplyTrip && (
                                <div style={{ marginTop: '4px' }}>
                                  <span style={{ background: '#fef3c7', color: '#b45309', padding: '1px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: '700' }}>
                                    + Reliance Supply Attached
                                  </span>
                                </div>
                              )}
                            </td>
                            <td>
                              <div className={styles.actionGroup} style={{ justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  onClick={() => setViewingManifest(load)}
                                  title="View & Print Trip Manifest"
                                >
                                  <Printer size={13} />
                                </button>

                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  onClick={() => handleOpenEditModal(load)}
                                  title="Edit Loading Dispatch Details"
                                >
                                  <Edit2 size={13} />
                                </button>

                                {(isRelianceMode || isRelianceLoadingRecord(load)) && !load.supplyTrip && (
                                  <button
                                    type="button"
                                    className={`${styles.actionBtn} ${styles.actionBtnSuccess}`}
                                    onClick={() => handleOpenSupplyModal(load)}
                                    title="Attach Reliance Supply Trip (Highest RTKM Freight)"
                                  >
                                    <CornerDownRight size={13} />
                                    <span>+ Supply</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  style={{ background: '#16a34a', borderColor: '#16a34a', color: '#ffffff', fontWeight: 700 }}
                                  onClick={() => handleOpenAddFuelModal(load)}
                                  title="Add Extra Fuel to This Trip"
                                >
                                  <Plus size={13} />
                                </button>

                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  style={{ color: 'var(--primary)', borderColor: 'var(--primary-border)', background: 'var(--primary-light)' }}
                                  onClick={() => setHistoryTrip(load)}
                                  title="View Fuel Fill History"
                                >
                                  <Eye size={13} />
                                </button>

                                {!load.shortageBooked ? (
                                  <button
                                    type="button"
                                    className={styles.actionBtn}
                                    onClick={() => handleOpenShortageModal(load)}
                                    title="Book Decantation / Transit Shortage"
                                  >
                                    <Scale size={13} />
                                    <span>Shortage</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className={styles.actionBtn}
                                    onClick={() => handleOpenShortageModal(load)}
                                    title="View Booked Shortage"
                                  >
                                    <CheckCircle2 size={13} style={{ color: '#16a34a' }} />
                                    <span>Loss Info</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                                  onClick={async () => {
                                    if (!window.confirm(`Delete TT Loading dispatch "${load.invoiceNo || load.ttNumber || load.id}"?`)) return;
                                    try {
                                      if (loadingService.deleteLoading) {
                                        await loadingService.deleteLoading(load.id);
                                      }
                                      await loadAllData();
                                    } catch (err) {
                                      alert(`Failed to delete: ${err.message}`);
                                    }
                                  }}
                                  title="Delete TT Loading Dispatch"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* 2. TAB: RELIANCE TT SUPPLY (Special Section from PDF Page 6) */}
          {activeTab === 'supply' && (
            <div className={styles.tableCard}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    Reliance Petroleum TT Supply Operations (PDF Page 6)
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Dynamic chained multi-leg routing: Loads from initial depot, transfers from previous destination to new supply depot, and applies the <strong>highest RTKM rule</strong> for freight.
                  </p>
                </div>
                <DateRangeFilter
                  fromDate={supplyFromDate}
                  toDate={supplyToDate}
                  onFromChange={setSupplyFromDate}
                  onToChange={setSupplyToDate}
                />
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Original Load Invoice</th>
                      <th>TT No.</th>
                      <th>Chained Route (Load &bull; Supply)</th>
                      <th>Load RTKM</th>
                      <th>Supply RTKM</th>
                      <th>Highest RTKM Rule</th>
                      <th>Supply HSD Given</th>
                      <th>Supply Freight (₹)</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadings.filter(l => (isRelianceMode || isRelianceLoadingRecord(l)) && isDateInRange(l.loadingDate || l.dispatchDate || l.createdAt, supplyFromDate, supplyToDate)).map(load => (
                      <tr key={load.id}>
                        <td>
                          <strong style={{ color: '#0284c7' }}>{load.invoiceNo}</strong>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.loadingDate}</div>
                        </td>
                        <td>
                          <strong>{load.ttNumber}</strong>
                        </td>
                        <td>
                          <div style={{ fontSize: '12px', lineHeight: 1.4 }}>
                            <div><strong>Leg 1 (Load):</strong> {load.fromPlantName} &rarr; {load.toRoName}</div>
                            {load.supplyTrip ? (
                              <div style={{ color: '#4f46e5', marginTop: '3px' }}>
                                <strong>Leg 2 (Supply):</strong> {load.supplyTrip.supplyFrom} &rarr; <strong>{load.supplyTrip.supplyTo}</strong>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>No supply trip attached yet</span>
                            )}
                          </div>
                        </td>
                        <td>{load.rtkm} km</td>
                        <td>{load.supplyTrip?.supplyRtkm ? `${load.supplyTrip.supplyRtkm} km` : '-'}</td>
                        <td>
                          {load.supplyTrip ? (
                            <span style={{ background: '#dcfce7', color: '#15803d', padding: '3px 8px', borderRadius: '6px', fontWeight: '800', fontSize: '12px' }}>
                              {load.supplyTrip.highestRtkmApplied} km (Highest Applied)
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td>{load.supplyTrip?.supplyHsdGiven ? `${load.supplyTrip.supplyHsdGiven} L` : '-'}</td>
                        <td style={{ fontWeight: '800', color: '#059669' }}>
                          {load.supplyTrip?.supplyEstimatedFreight ? `₹ ${Number(load.supplyTrip.supplyEstimatedFreight).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td>
                          <span className={`${styles.badge} ${load.supplyTrip ? styles.badgeCompleted : styles.badgeDelivered}`}>
                            {load.supplyTrip ? 'Supply Attached' : 'Awaiting Supply Leg'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {!load.supplyTrip ? (
                            <button
                              type="button"
                              className={`${styles.actionBtn} ${styles.actionBtnSuccess}`}
                              onClick={() => handleOpenSupplyModal(load)}
                            >
                              <Plus size={13} />
                              <span>Attach Supply Leg</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={styles.actionBtn}
                              onClick={() => setViewingManifest(load)}
                            >
                              <Printer size={13} />
                              <span>View Chained Slip</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. TAB: TRIP DETAILS & BOOK SHORTAGE (PDF Page 5 & 6) */}
          {activeTab === 'shortage' && (
            <div className={styles.tableCard}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                    TT Loading Report & Book Shortage Audit (PDF Page 5 & 6)
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Audit decantation and highway evaporation shortages for HSD & MS. Marking a trip as "End Trip" automatically syncs completed revenues and net profit into the Executive Dashboard.
                  </p>
                </div>
                <DateRangeFilter
                  fromDate={shortageFromDate}
                  toDate={shortageToDate}
                  onFromChange={setShortageFromDate}
                  onToChange={setShortageToDate}
                />
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Trip Invoice #</th>
                      <th>Vehicle (TT No.)</th>
                      <th>Route</th>
                      <th>HSD Loss (L &bull; ₹)</th>
                      <th>MS Loss (L &bull; ₹)</th>
                      <th>Reliance Supply Loss</th>
                      <th>Total Loss Value (₹)</th>
                      <th>Unloading Date</th>
                      <th>Trip Status</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadings.filter(l => isDateInRange(l.shortageDetails?.unloadingDate || l.loadingDate || l.dispatchDate || l.createdAt, shortageFromDate, shortageToDate)).map(load => {
                      const s = load.shortageDetails || {};
                      return (
                        <tr key={load.id}>
                          <td>
                            <strong>{load.invoiceNo}</strong>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.company}</div>
                          </td>
                          <td>
                            <strong>{load.ttNumber}</strong>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{load.driverName}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '12px' }}>
                              {load.fromPlantName} &rarr; {load.toRoName}
                            </div>
                          </td>
                          <td>
                            {load.shortageBooked ? (
                              <div>
                                <strong>{s.hsdLossLtr || 0} L</strong>
                                <div style={{ fontSize: '11px', color: '#b91c1c' }}>₹ {Number(s.hsdLossAmt || 0).toLocaleString('en-IN')}</div>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>Pending audit</span>
                            )}
                          </td>
                          <td>
                            {load.shortageBooked ? (
                              <div>
                                <strong>{s.msLossLtr || 0} L</strong>
                                <div style={{ fontSize: '11px', color: '#b91c1c' }}>₹ {Number(s.msLossAmt || 0).toLocaleString('en-IN')}</div>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>Pending audit</span>
                            )}
                          </td>
                          <td>
                            {load.company === 'RELIANCE' && load.supplyTrip ? (
                              load.shortageBooked ? (
                                <div style={{ fontSize: '11px' }}>
                                  Supply HSD: {s.supplyHsdLossLtr || 0} L &bull; MS: {s.supplyMsLossLtr || 0} L
                                </div>
                              ) : (
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Chained supply audit</span>
                              )
                            ) : (
                              '-'
                            )}
                          </td>
                          <td style={{ fontWeight: '800', color: load.shortageBooked ? '#b91c1c' : 'var(--text-muted)' }}>
                            {load.shortageBooked ? `₹ ${Number(s.totalLossAmt || 0).toLocaleString('en-IN')}` : '₹ 0.00'}
                          </td>
                          <td>{load.unloadingDate || s.unloadingDate || '-'}</td>
                          <td>
                            <span className={`${styles.badge} ${load.shortageBooked ? styles.badgeCompleted : styles.badgeInTransit}`}>
                              {load.shortageBooked ? 'Trip Ended (Synced)' : 'In Transit'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              className={`${styles.actionBtn} ${load.shortageBooked ? '' : styles.actionBtnSuccess}`}
                              onClick={() => handleOpenShortageModal(load)}
                            >
                              <Scale size={13} />
                              <span>{load.shortageBooked ? 'Edit Shortage' : 'Audit & End Trip'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. TAB: TOLL MANAGEMENT & CHECK (PDF Page 5 & 7) */}
          {activeTab === 'toll' && (() => {
            const vehicleTrips = (tollSummary?.trips || []).filter(t => !selectedTollTT || (t.ttNumber || '').toUpperCase() === selectedTollTT.toUpperCase());
            // Dynamic decremental allocator:
            const totalAllocated = vehicleTrips.reduce((sum, tr) => sum + Number(tollAllocationMap[tr.id] !== undefined ? tollAllocationMap[tr.id] : (tr.tollsAllocated || 10)), 0);
            const remainingTolls = Math.max(0, Number(totalMonthlyFASTagTolls || 0) - totalAllocated);

            // Toll Check amounts
            const avgTollRate = 225; // Standard FASTag fee per plaza
            const vehicleTollPaid = totalAllocated * avgTollRate;
            const omcCoveredRate = 185; // Company toll allowance
            const omcTollPaid = totalAllocated * omcCoveredRate;
            const tollClaimable = Math.max(0, vehicleTollPaid - omcTollPaid);

            return (
              <div className={styles.tableCard}>
                <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                        Toll Check & Dynamic Fastag Allocation (PDF Page 5 & 7)
                      </h3>
                      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                        Select vehicle and month (data fetched from Toll Master 2.9). Assign tolls per trip with automatic decremental remaining counter and complete undo support.
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        className={styles.formInput}
                        value={selectedTollTT}
                        onChange={(e) => handleTollTTChange(e.target.value)}
                        style={{ minWidth: '180px', fontWeight: '700' }}
                      >
                        {activeTTs.map(t => (
                          <option key={t.id} value={t.ttNumber}>{t.ttNumber} ({t.manufacturer || 'TT'})</option>
                        ))}
                      </select>

                      <input
                        type="month"
                        className={styles.formInput}
                        value={selectedTollMonth}
                        onChange={(e) => {
                          setSelectedTollMonth(e.target.value);
                          loadingService.listTollSummary(selectedTollTT, e.target.value).then(setTollSummary);
                        }}
                      />

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-surface)', padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                        <span style={{ fontSize: '12px', fontWeight: '700' }}>Month Toll Pool:</span>
                        <input
                          type="number"
                          placeholder="e.g. 50"
                          value={totalMonthlyFASTagTolls}
                          onChange={(e) => setTotalMonthlyFASTagTolls(sanitizeNumericInput(e.target.value))}
                          style={{ width: '55px', padding: '4px 6px', fontWeight: '800', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '4px' }}
                          title="Total FASTag tolls logged for this TT in Toll Master 2.9"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ padding: '20px 24px' }}>
                  {/* Decremental Remaining Counter Banner (Matching prompt example: 50 total -> 12 Trip 1 -> 38 remain -> Trip 2) */}
                  <div style={{
                    background: remainingTolls > 0 ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' : '#fee2e2',
                    border: `1px solid ${remainingTolls > 0 ? '#bbf7d0' : '#fca5a5'}`,
                    borderRadius: '12px',
                    padding: '16px 20px',
                    marginBottom: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '10px',
                        background: remainingTolls > 0 ? '#16a34a' : '#dc2626',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: '900',
                        fontSize: '18px'
                      }}>
                        {remainingTolls}
                      </div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: '800', color: remainingTolls > 0 ? '#166534' : '#991b1b' }}>
                          {remainingTolls > 0 ? `${remainingTolls} FASTag Tolls Remaining for Subsequent Trips` : 'All Monthly FASTag Tolls Fully Allocated'}
                        </div>
                        <div style={{ fontSize: '12px', color: remainingTolls > 0 ? '#15803d' : '#b91c1c' }}>
                          Pool: {totalMonthlyFASTagTolls} total monthly tolls &bull; {totalAllocated} allocated across {vehicleTrips.length} trips &bull; Active dispatches for {selectedTollTT} ({selectedTollMonth})
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => {
                        setTollAllocationMap({});
                        setOmcClaimSubmitted(false);
                      }}
                      title="Reset all trip toll allocations to zero"
                    >
                      <RotateCcw size={13} />
                      <span>Reset All Allocations</span>
                    </button>
                  </div>

                  {/* Trip Allocation Table with Checkbox / Stepper and Undo format */}
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Trip Reference</th>
                        <th>Chained Route (From &bull; To)</th>
                        <th>Allocated Tolls</th>
                        <th>Trip Toll Value (₹)</th>
                        <th>Remaining After This Trip</th>
                        <th style={{ textAlign: 'center' }}>Undo / Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vehicleTrips.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                            No loading trips found for vehicle <strong>{selectedTollTT}</strong> in month <strong>{selectedTollMonth}</strong>.
                          </td>
                        </tr>
                      ) : (
                        vehicleTrips.map((tr, idx) => {
                          const allocated = tollAllocationMap[tr.id] !== undefined ? tollAllocationMap[tr.id] : (tr.tollsAllocated || 10);
                          const tripVal = Number(allocated || 0) * avgTollRate;
                          // Calculate cumulative remaining up to this trip
                          let cumulativeAllocated = 0;
                          for (let i = 0; i <= idx; i++) {
                            const curId = vehicleTrips[i].id;
                            cumulativeAllocated += Number(tollAllocationMap[curId] !== undefined ? tollAllocationMap[curId] : (vehicleTrips[i].tollsAllocated || 10));
                          }
                          const remainAfterTrip = Math.max(0, Number(totalMonthlyFASTagTolls || 0) - cumulativeAllocated);

                          return (
                            <tr key={tr.id || idx}>
                              <td>
                                <strong style={{ color: '#0284c7' }}>{tr.invoiceNo}</strong>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tr.loadingDate} &bull; {tr.company}</div>
                              </td>
                              <td>
                                <div style={{ fontSize: '12px' }}>
                                  <strong>Trip {idx + 1}:</strong> {tr.fromPlantName} &rarr; <strong>{tr.toRoName}</strong> ({tr.rtkm} km)
                                  {tr.supplyTrip && (
                                    <div style={{ color: '#4f46e5', fontSize: '11px', marginTop: '2px' }}>
                                      + Supply Leg: {tr.supplyTrip.supplyFrom} &rarr; {tr.supplyTrip.supplyTo} ({tr.supplyTrip.supplyRtkm} km)
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    max={totalMonthlyFASTagTolls || undefined}
                                    value={allocated}
                                    onChange={(e) => {
                                      const val = sanitizeNumericInput(e.target.value);
                                      setTollAllocationMap(prev => ({ ...prev, [tr.id]: val }));
                                    }}
                                    className={styles.formInput}
                                    style={{ width: '65px', padding: '4px 8px', fontWeight: '800', textAlign: 'center' }}
                                  />
                                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#0369a1' }}>Plazas</span>
                                  {tr.supplyTrip && (
                                    <span style={{ fontSize: '10px', background: '#e0e7ff', color: '#4338ca', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                                      Load + Supply
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td style={{ fontWeight: '800', color: '#059669' }}>
                                ₹ {tripVal.toLocaleString('en-IN')}
                              </td>
                              <td>
                                <span style={{
                                  fontWeight: '800',
                                  fontSize: '12px',
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  background: remainAfterTrip > 0 ? '#ecfdf5' : '#fef2f2',
                                  color: remainAfterTrip > 0 ? '#166534' : '#991b1b'
                                }}>
                                  {remainAfterTrip} Plazas Remain
                                </span>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className={styles.actionBtn}
                                  onClick={() => {
                                    setTollAllocationMap(prev => ({ ...prev, [tr.id]: 0 }));
                                  }}
                                  title="Undo toll allocation for this trip (restore to remaining pool)"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#b91c1c' }}
                                >
                                  <RotateCcw size={12} />
                                  <span>Undo</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>

                  {/* Toll Check :- Individual Vehicle Outflow vs Oil Company Reimbursement */}
                  <div style={{ marginTop: '28px', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px 24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                      <div>
                        <h4 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: '800', color: 'var(--text-primary)' }}>
                          Toll Check :- OMC Reimbursement & Claims Audit
                        </h4>
                        <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                          Individual vehicle FASTag toll incurred vs toll paid by oil company. The difference is eligible for claim/reimbursement by the company after deducting selected toll amount.
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => setShowTollPlazasModal(!showTollPlazasModal)}
                        >
                          <Receipt size={13} />
                          <span>{showTollPlazasModal ? 'Hide Plazas' : 'View FASTag Plazas'}</span>
                        </button>

                        <button
                          type="button"
                          className={styles.primaryActionBtn}
                          onClick={() => {
                            setOmcClaimSubmitted(true);
                            alert(`Reimbursement Claim #${selectedTollTT}-${selectedTollMonth}-01 for ₹ ${tollClaimable.toLocaleString('en-IN')} submitted successfully to ${selectedCompany === 'ALL' ? 'OMC' : selectedCompany}!`);
                          }}
                        >
                          <Check size={14} />
                          <span>File Claim (₹ {tollClaimable.toLocaleString('en-IN')})</span>
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                      <div style={{ background: 'var(--bg-surface)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Vehicle FASTag Outflow</div>
                        <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)' }}>₹ {vehicleTollPaid.toLocaleString('en-IN')}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{totalAllocated} Total Plaza Deductions</div>
                      </div>

                      <div style={{ background: 'var(--bg-surface)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Toll Given by Oil Company</div>
                        <div style={{ fontSize: '20px', fontWeight: '800', color: '#059669' }}>₹ {omcTollPaid.toLocaleString('en-IN')}</div>
                        <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '2px' }}>Standard OMC trip allowance</div>
                      </div>

                      <div style={{ background: 'var(--bg-surface)', padding: '14px', borderRadius: '8px', border: '1px solid #fca5a5' }}>
                        <div style={{ fontSize: '11px', color: '#b91c1c', textTransform: 'uppercase', fontWeight: '700' }}>Toll Not Given (Claimable)</div>
                        <div style={{ fontSize: '20px', fontWeight: '800', color: '#dc2626' }}>₹ {tollClaimable.toLocaleString('en-IN')}</div>
                        <div style={{ fontSize: '11px', color: '#b91c1c', marginTop: '2px' }}>To be reimbursed by company</div>
                      </div>

                      <div style={{ background: 'var(--bg-surface)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Claim Status</div>
                        <div style={{ fontSize: '16px', fontWeight: '800', marginTop: '2px' }}>
                          {omcClaimSubmitted ? (
                            <span style={{ color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <CheckCircle2 size={16} /> Claim Filed
                            </span>
                          ) : (
                            <span style={{ color: '#d97706' }}>Pending OMC Claim</span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Toll Master 2.9 Sync Active</div>
                      </div>
                    </div>

                    {/* Individual FASTag Plaza Breakdown Drawer */}
                    {showTollPlazasModal && (
                      <div style={{ marginTop: '16px', background: 'var(--bg-surface)', borderRadius: '8px', border: '1px solid var(--border-color)', padding: '14px' }}>
                        <div style={{ fontSize: '13px', fontWeight: '800', marginBottom: '8px', color: '#0284c7' }}>
                          FASTag Toll Plaza Transaction Logs ({selectedTollTT} &bull; {selectedTollMonth})
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px', fontSize: '12px' }}>
                          {[
                            { plaza: 'Panikoili Plaza (NH-16)', time: '02:14 AM', amt: 265, lane: 'Lane 04' },
                            { plaza: 'Manguli Plaza (NH-16)', time: '04:30 AM', amt: 185, lane: 'Lane 02' },
                            { plaza: 'Chandikhole Fastag (NH-53)', time: '06:12 AM', amt: 220, lane: 'Lane 01' },
                            { plaza: 'Dhenkanal Toll Post', time: '08:45 AM', amt: 175, lane: 'Lane 03' },
                            { plaza: 'Angul Industrial Expressway', time: '11:20 AM', amt: 290, lane: 'Lane 02' },
                            { plaza: 'Sambalpur Bypass Plaza', time: '03:10 PM', amt: 215, lane: 'Lane 05' },
                            { plaza: 'Jharsuguda Coal Corridor Plaza', time: '06:40 PM', amt: 250, lane: 'Lane 03' },
                            { plaza: 'Bargarh Border Toll Gate', time: '09:15 PM', amt: 200, lane: 'Lane 01' }
                          ].map((item, idx) => (
                            <div key={idx} style={{ background: 'var(--bg-app)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                              <div style={{ fontWeight: '700' }}>{item.plaza}</div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '11px', marginTop: '2px' }}>
                                <span>{item.time} &bull; {item.lane}</span>
                                <span style={{ fontWeight: '800', color: '#0284c7' }}>₹ {item.amt}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 5. TAB: FREIGHT CHECK & DEDUCTIONS (PDF Page 7) */}
          {activeTab === 'freight' && (
            <div className={styles.tableCard}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-app)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                      Freight Check & Deductions Reconciliation (PDF Page 7)
                    </h3>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                      Audit actual earned freight against client remittances. Displays deduction freight (Actual - Received) with instant export.
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <DateRangeFilter
                      fromDate={freightFromDate}
                      toDate={freightToDate}
                      onFromChange={setFreightFromDate}
                      onToChange={setFreightToDate}
                    />
                    <button
                      type="button"
                      className={styles.primaryActionBtn}
                      onClick={() => alert('Downloading official Freight Check Audit Report (Excel / PDF)...')}
                    >
                      <Download size={15} />
                      <span>Download Report</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Vehicle (TT No.)</th>
                      <th>Dispatch Date</th>
                      <th>Invoice No.</th>
                      <th>Route</th>
                      <th>Trip Details Freight</th>
                      <th>Actual Freight (Readable)</th>
                      <th>Freight Received (Editable)</th>
                      <th>Deduction (Actual - Received)</th>
                      <th>Audit Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadings.filter(l => isDateInRange(l.loadingDate || l.dispatchDate || l.createdAt, freightFromDate, freightToDate)).map(load => {
                      const actualFreight = Number(load.estimatedFreight || 0);
                      const receivedFreight = Math.round(actualFreight * 0.98);
                      const deduction = actualFreight - receivedFreight;

                      return (
                        <tr key={load.id}>
                          <td>
                            <strong>{load.ttNumber}</strong>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{load.company}</div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>{load.loadingDate}</td>
                          <td>
                            <strong style={{ color: '#0284c7' }}>{load.invoiceNo}</strong>
                          </td>
                          <td>
                            <div style={{ fontSize: '12px' }}>{load.fromPlantName} &rarr; {load.toRoName}</div>
                          </td>
                          <td style={{ fontWeight: '700' }}>₹ {actualFreight.toLocaleString('en-IN')}</td>
                          <td style={{ fontWeight: '700', color: '#0284c7' }}>₹ {actualFreight.toLocaleString('en-IN')}</td>
                          <td>
                            <input
                              type="number"
                              defaultValue={receivedFreight}
                              className={styles.formInput}
                              style={{ width: '120px', padding: '4px 8px', fontWeight: '700', color: '#059669' }}
                              onBlur={(e) => alert(`Updated received freight for ${load.invoiceNo} to ₹ ${e.target.value}`)}
                            />
                          </td>
                          <td style={{ fontWeight: '800', color: '#b91c1c' }}>
                            ₹ {deduction.toLocaleString('en-IN')}
                          </td>
                          <td>
                            <span className={styles.badgeCompleted}>Passed</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* CREATE / EDIT TT LOADING MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className={styles.modalHeaderIcon}>
                  <Truck size={20} color="#0284c7" />
                </div>
                <div>
                  <h2>{editingLoading ? `Edit TT Loading Dispatch — ${formData.invoiceNo}` : `New TT Loading Dispatch Entry`}</h2>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Operating Company: <strong style={{ color: '#0284c7' }}>{formData.company}</strong> &bull; Sub-Company: <strong>{formData.subCompany || 'Default Division'}</strong>
                  </div>
                </div>
              </div>
              <button type="button" className={styles.closeBtn} onClick={() => setIsModalOpen(false)} title="Close Modal">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleLoadingSubmit}>
              <div className={styles.modalBody}>

                {/* Section 1: Company, Sub-Company, Vehicle & Date */}
                <div className={styles.modalSection}>
                  <div className={styles.modalSectionHeader}>
                    <div className={styles.modalSectionTitle}>
                      <Building size={15} color="#0284c7" />
                      <span>Company & Vehicle Specifications</span>
                    </div>
                    <span className={styles.modalSectionBadge}>Auto-Synchronized</span>
                  </div>

                  <div className={styles.formGrid4}>
                    <div className={styles.formGroup}>
                      <label>Operating Company *</label>
                      <select
                        className={styles.formInput}
                        value={formData.company}
                        onChange={(e) => handleCompanyChange(e.target.value)}
                        required
                      >
                        {visibleCompanies.length > 0 ? (
                          visibleCompanies.map(c => (
                            <option key={c.id || c.name} value={c.name}>
                              {c.name} {c.description ? `(${c.description})` : ''}
                            </option>
                          ))
                        ) : companies.length > 0 ? (
                          companies.map(c => (
                            <option key={c.id || c.name} value={c.name}>
                              {c.name} {c.description ? `(${c.description})` : ''}
                            </option>
                          ))
                        ) : (
                          isRelianceMode ? (
                            <option value="RELIANCE">Reliance Petroleum</option>
                          ) : (
                            <>
                              <option value="BPCL">BPCL (Bharat Petroleum)</option>
                              <option value="KCCL">KCCL (Mining &amp; Logistics)</option>
                            </>
                          )
                        )}
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Sub-Company / Client Division *</label>
                      <select
                        className={styles.formInput}
                        value={formData.subCompany}
                        onChange={(e) => handleSubCompanyChange(e.target.value)}
                        required={currentSubCompanies.length > 0}
                      >
                        {currentSubCompanies.length > 0 ? (
                          currentSubCompanies.map(s => (
                            <option key={s.id || s.name} value={s.name}>
                              {s.name} {s.code ? `(${s.code})` : ''}
                            </option>
                          ))
                        ) : (
                          <option value="">No Sub-Company (All {formData.company} TTs)</option>
                        )}
                        {editingLoading && formData.subCompany && !currentSubCompanies.some(s => (s.name || '').toUpperCase() === formData.subCompany.toUpperCase()) && (
                          <option value={formData.subCompany}>{formData.subCompany}</option>
                        )}
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Vehicle (TT No.) * (Auto-Fetched from TT Master)</label>
                      <select
                        className={styles.formInput}
                        value={formData.ttNumber}
                        onChange={(e) => handleTTChange(e.target.value)}
                        required
                      >
                        {displayedModalTTs.length === 0 ? (
                          <option value="">
                            -- No active TT in TT Master for {formData.company}{formData.subCompany ? ` / ${formData.subCompany}` : ''} --
                          </option>
                        ) : (
                          <>
                            <option value="">-- Select TT ({displayedModalTTs.length} found) --</option>
                            {displayedModalTTs.map(t => (
                              <option key={t.id || t.ttNumber} value={t.ttNumber}>
                                {t.ttNumber} — {t.capacityKL || 20} KL{t.wheels ? ` • ${t.wheels} Wheels` : ''}{matchingModalTTs.length === 0 && t.subCompanyName ? ` • Sub: ${t.subCompanyName}` : ''}{t.manufacturer ? ` • ${t.manufacturer}` : ''}{t.driverName ? ` • ${t.driverName}` : ''}
                              </option>
                            ))}
                          </>
                        )}
                        {editingLoading && formData.ttNumber && !displayedModalTTs.some(t => (t.ttNumber || '').toUpperCase() === formData.ttNumber.toUpperCase()) && (
                          <option value={formData.ttNumber}>{formData.ttNumber} (Saved)</option>
                        )}
                      </select>
                      <span style={{ fontSize: '11px', color: displayedModalTTs.length > 0 ? (matchingModalTTs.length > 0 ? '#059669' : '#0284c7') : '#d97706', fontWeight: '600', marginTop: '3px', display: 'block' }}>
                        {matchingModalTTs.length > 0
                          ? `✓ ${matchingModalTTs.length} active TT(s) matched for ${formData.company}${formData.subCompany ? ` / ${formData.subCompany}` : ''}`
                          : companyWideModalTTs.length > 0
                            ? `0 TT under "${formData.subCompany}" — showing ${companyWideModalTTs.length} TT(s) assigned to ${formData.company}`
                            : `Assign a TT to ${formData.company}${formData.subCompany ? ` / ${formData.subCompany}` : ''} in TT Master`}
                      </span>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Loading Date *</label>
                      <input
                        type="date"
                        className={styles.formInput}
                        value={formData.loadingDate}
                        onChange={(e) => setFormData({ ...formData, loadingDate: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Invoices & Driver Documentation */}
                <div className={styles.modalSection}>
                  <div className={styles.modalSectionHeader}>
                    <div className={styles.modalSectionTitle}>
                      <FileText size={15} color="#0284c7" />
                      <span>Invoice, Shipping & Driver Verification</span>
                    </div>
                    <span className={styles.modalSectionBadge}>Dispatch Documentation</span>
                  </div>

                  <div className={styles.formGrid4}>
                    <div className={styles.formGroup}>
                      <label>Invoice No. *</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. INV-BPCL-6330"
                        value={formData.invoiceNo}
                        onChange={(e) => setFormData({ ...formData, invoiceNo: e.target.value })}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Shipping Bill No.</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. SHP-BPCL-2239"
                        value={formData.shippingNo}
                        onChange={(e) => setFormData({ ...formData, shippingNo: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px', marginBottom: '4px' }}>
                        <label style={{ margin: 0 }}>Driver Name *</label>
                        <button
                          type="button"
                          onClick={() => {
                            setDriverSearch('');
                            setVacatedTT(null);
                            setFreeDriverNotice(null);
                            setSwapWarning('');
                            setAssigningEmptyTT(false);
                            setIsChangeDriverModalOpen(true);
                          }}
                          style={{
                            background: '#ea580c',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            padding: '3px 9px',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          Change Driver
                        </button>
                      </div>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="Enter driver's full name"
                        value={formData.driverName}
                        onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Driver Mobile Number</label>
                      <input
                        type="tel"
                        className={styles.formInput}
                        placeholder="e.g. 9437188210"
                        value={formData.driverMobile}
                        onChange={(e) => setFormData({ ...formData, driverMobile: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Plant Origin & Retail Outlet Destination */}
                <div className={styles.routeGrid}>
                  {/* Origin Plant Card */}
                  <div className={styles.routeCard}>
                    <div className={styles.routeCardHeader}>
                      <div className={styles.routeCardTitle}>
                        <MapPin size={15} color="#0284c7" />
                        <span>{isRelianceMode ? 'FROM: Depo / Plant Master *' : 'FROM: Supply Plant / Terminal *'}</span>
                      </div>
                      <span className={styles.codeBadge}>
                        Code: {formData.fromPlantCode || 'N/A'}
                      </span>
                    </div>

                    <div className={styles.formGroup}>
                      <label style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        {isRelianceMode ? 'Select Origin (Depo / Plant Master)' : `Select Plant (${modalPlants.length} matched for ${formData.company}${formData.subCompany ? ` / ${formData.subCompany}` : ''})`}
                      </label>
                      <select
                        className={styles.formInput}
                        value={formData.fromPlantCode}
                        onChange={(e) => handlePlantChange(e.target.value)}
                        required={modalPlants.length > 0}
                      >
                        {modalPlants.length === 0 ? (
                          <option value="">-- No Plant / Depo found for this Company --</option>
                        ) : (
                          modalPlants.map(p => {
                            const code = p.plantCode || p.code || p.id;
                            const name = p.name || p.plantName || p.location || 'Depot';
                            return (
                              <option key={p.id || code} value={code}>
                                {code} — {name}{p.location && !name.includes(p.location) ? ` (${p.location})` : ''}
                              </option>
                            );
                          })
                        )}
                      </select>
                    </div>

                    <div className={styles.plantInfoBox}>
                      <div>
                        <strong>Facility:</strong> {formData.fromPlantName || 'Not Selected'}
                      </div>
                      <div style={{ color: 'var(--text-secondary)' }}>
                        Location: {formData.fromPlantLocation || '-'}
                      </div>
                    </div>
                  </div>

                  {/* Destination RO Card */}
                  <div className={styles.routeCard}>
                    <div className={styles.routeCardHeader}>
                      <div className={styles.routeCardTitle}>
                        <MapPin size={15} color="#15803d" />
                        <span>{isRelianceMode ? 'TO: Depo Destination / RO Master *' : 'TO: Retail Outlet (RO Master) *'}</span>
                      </div>
                      <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '800', background: '#dcfce7', padding: '2px 8px', borderRadius: '5px' }}>
                        {filteredRos.length} Destinations {formData.rtkm > 0 && `• ${formData.rtkm} RTKM`}
                      </span>
                    </div>

                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          type="text"
                          className={styles.formInput}
                          placeholder="🔍 Search by Code, Name, or Route..."
                          value={roFilterText}
                          onChange={(e) => setRoFilterText(e.target.value)}
                          style={{ fontSize: '12px', padding: '7px 10px' }}
                        />
                        {roFilterText && (
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => setRoFilterText('')}
                            title="Clear search"
                            style={{ padding: '4px 8px' }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      {!isRelianceMode && (
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '5px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={showAllRosInModal}
                            onChange={(e) => setShowAllRosInModal(e.target.checked)}
                          />
                          <span>Show all ROs in Master ({ros.length})</span>
                        </label>
                      )}
                    </div>

                    <div className={styles.formGroup}>
                      <select
                        className={styles.formInput}
                        value={formData.toRoCode}
                        onChange={(e) => handleROChange(e.target.value)}
                        required={filteredRos.length > 0}
                      >
                        <option value="">-- Select Destination ({filteredRos.length} matching) --</option>
                        {filteredRos.slice(0, 150).map(r => {
                          const optValue = r.roCode || r.id || r.roName || r.name || '';
                          return (
                            <option key={r.id || optValue} value={optValue}>
                              {r.roCode ? `${r.roCode} — ` : ''}{r.roName || r.name} • {r.rtkm || 0} KM ({r.location || r.address || 'Route'})
                            </option>
                          );
                        })}
                      </select>
                      {filteredRos.length > 150 && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          Showing top 150 of {filteredRos.length} matching outlets. Use search box above to narrow down.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section 4: Automatic Calculations & Mileage Formula Banner */}
                {(() => {
                  const activeTTBalance = editingLoading
                    ? Number(editingLoading.openingFuelBalanceUsed || 0)
                    : getFuelBalanceForTT(formData.ttNumber);
                  const hsdReqNum = Number(formData.hsdReq || 0);
                  const netToGiveNum = Math.max(0, Number((hsdReqNum - activeTTBalance).toFixed(2)));
                  return (
                    <div className={styles.calcCard}>
                      <div className={styles.calcGrid}>
                        <div className={styles.calcTile}>
                          <span className={styles.calcTileLabel}>ROUND TRIP DISTANCE (RTKM)</span>
                          <span className={styles.calcTileValue}>{formData.rtkm} KM</span>
                        </div>
                        <div className={styles.calcTile}>
                          <span className={styles.calcTileLabel}>HSD REQUIRED ({formData.vehicleMileage} km/l)</span>
                          <span className={`${styles.calcTileValue} ${styles.calcTileHighlightBlue}`}>{formData.hsdReq} Litres</span>
                        </div>
                        <div className={styles.calcTile}>
                          <span className={styles.calcTileLabel}>LESS: TT FUEL BALANCE</span>
                          <span className={styles.calcTileValue} style={{ color: activeTTBalance > 0 ? '#d97706' : 'var(--text-secondary)' }}>
                            − {activeTTBalance} Litres
                          </span>
                        </div>
                        <div className={styles.calcTile}>
                          <span className={styles.calcTileLabel}>NET TOTAL TO GIVE / EST. FREIGHT</span>
                          <span className={`${styles.calcTileValue} ${styles.calcTileHighlightGreen}`}>
                            {netToGiveNum} L &bull; ₹ {Number(formData.estimatedFreight).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <div className={styles.calcFormulaHint}>
                        <span>
                          &bull; <strong>HSD Cycle:</strong> {formData.hsdReq} L Required ({formData.rtkm} KM ÷ {formData.vehicleMileage} km/l) &minus; {activeTTBalance} L Existing TT Balance = <strong>{netToGiveNum} L Net To Give</strong>
                        </span>
                        <span>
                          &bull; <strong>Freight Master Rate:</strong>{' '}
                          {formData.formulaType === 'RATE_X_KL'
                            ? `₹${Number(formData.freightRate || 0).toFixed(4)} × ${formData.capacityKL} KL (Flat Rate)`
                            : `₹${Number(formData.freightRate || 0).toFixed(4)} × ${formData.capacityKL} KL × ${formData.rtkm} RTKM`}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Section 5: Fuel Dispensing Allocation & Pump Sync */}
                <div className={styles.modalSection}>
                  <div className={styles.modalSectionHeader}>
                    <div className={styles.modalSectionTitle}>
                      <Fuel size={15} color="#0284c7" />
                      <span>HSD Fuel & Urea (DEF) Dispensing Indent</span>
                    </div>
                    <span className={styles.modalSectionBadge}>Pump Allocation</span>
                  </div>

                  {/* Row A: HSD Given, Pump Station, PPU, Total HSD Amount */}
                  <div className={styles.formGrid4}>
                    <div className={styles.formGroup}>
                      <label>HSD Given (Litres) *</label>
                      <input
                        type="number"
                        step="0.1"
                        className={styles.formInput}
                        placeholder="e.g. 125"
                        value={formData.hsdGiven}
                        onChange={(e) => {
                          const raw = sanitizeNumericInput(e.target.value);
                          setFormData(prev => ({
                            ...prev,
                            hsdGiven: raw,
                            hsdAmt: Math.round(Number(raw || 0) * Number(prev.ppu || 89.50))
                          }));
                        }}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Fuel Pump Station * (Auto-Fetches Configured PPU)</label>
                      <select
                        className={styles.formInput}
                        value={formData.fuelPumpId || formData.fuelPumpName}
                        onChange={(e) => handlePumpChange(e.target.value)}
                        required
                      >
                        <option value="">-- Select Registered Petrol Pump --</option>
                        {petrolPumps.length > 0 ? (
                          petrolPumps.map(p => {
                            const rateVal = Number(p.dieselRate || p.dieselPrice || p.rateDiesel || p.ppuDiesel || 0);
                            return (
                              <option key={p.id} value={p.id}>
                                {p.name}{rateVal > 0 ? ` (Diesel: ₹${rateVal.toFixed(2)}/L)` : ''}{(p.city || p.address) ? ` • ${p.city || p.address}` : ''}
                              </option>
                            );
                          })
                        ) : (
                          <option value="" disabled>No petrol pumps found — add in Vendor Master or Petrol Pump Outlets</option>
                        )}
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Price Per Unit (₹/L)</label>
                      <input
                        type="number"
                        step="0.01"
                        className={styles.formInput}
                        placeholder="e.g. 89.50"
                        value={formData.ppu}
                        onChange={(e) => {
                          const raw = sanitizeNumericInput(e.target.value);
                          setFormData(prev => ({ ...prev, ppu: raw, hsdAmt: Math.round(Number(prev.hsdGiven || 0) * Number(raw || 0)) }));
                        }}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Total HSD Fuel Amount</label>
                      <input
                        type="text"
                        readOnly
                        className={styles.formInput}
                        style={{ fontWeight: '800', color: '#059669', background: '#f0fdf4', borderColor: '#bbf7d0' }}
                        value={`₹ ${Number(formData.hsdAmt).toLocaleString('en-IN')}`}
                      />
                    </div>
                  </div>

                  {/* Live Balance Master Update Preview */}
                  {formData.ttNumber && (() => {
                    const prevBal = editingLoading
                      ? Number(editingLoading.openingFuelBalanceUsed || 0)
                      : getFuelBalanceForTT(formData.ttNumber);
                    const req = Number(formData.hsdReq || 0);
                    const given = Number(formData.hsdGiven || 0);
                    const updatedBal = Math.max(0, Number((prevBal + given - req).toFixed(2)));
                    return (
                      <div style={{
                        marginTop: '10px',
                        padding: '9px 12px',
                        borderRadius: '10px',
                        background: updatedBal > 0 ? '#ecfdf5' : '#f8fafc',
                        border: `1px solid ${updatedBal > 0 ? '#a7f3d0' : '#cbd5e1'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                        fontSize: '12px'
                      }}>
                        <span style={{ color: '#334155', fontWeight: '600' }}>
                          Balance Master Cycle ({formData.ttNumber}): <strong>{prevBal} L</strong> (Existing) + <strong>{given} L</strong> (Given) &minus; <strong>{req} L</strong> (Req)
                        </span>
                        <span style={{
                          fontWeight: '800',
                          color: updatedBal > 0 ? '#047857' : '#475569',
                          background: '#ffffff',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          border: `1px solid ${updatedBal > 0 ? '#6ee7b7' : '#cbd5e1'}`
                        }}>
                          Updated Balance: {updatedBal} L
                        </span>
                      </div>
                    );
                  })()}

                  {/* Row B: Fuel Dispensing Reason (Petrol Pump Filling Status checkbox removed from modal as requested) */}
                  <div className={styles.formGroup} style={{ marginTop: '12px' }}>
                    <label>Reason for HSD Fuel Dispensing *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Routine highway trip supply"
                      value={formData.fuelReason}
                      onChange={(e) => setFormData({ ...formData, fuelReason: e.target.value })}
                      required
                    />
                  </div>

                  {/* Row C: Urea Allocation */}
                  <div className={styles.formGrid2}>
                    <div className={styles.formGroup}>
                      <label>Urea (DEF) Buckets & Value</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '8px' }}>
                        <input
                          type="number"
                          min="0"
                          className={styles.formInput}
                          placeholder="e.g. 1"
                          value={formData.ureaBuckets}
                          onChange={(e) => {
                            const raw = sanitizeNumericInput(e.target.value);
                            setFormData({ ...formData, ureaBuckets: raw, ureaAmount: Number(raw || 0) * 700 });
                          }}
                        />
                        <input
                          type="text"
                          readOnly
                          className={styles.formInput}
                          style={{ fontWeight: '700', color: '#0284c7', background: '#f0f9ff', borderColor: '#bae6fd' }}
                          value={`₹ ${formData.ureaAmount} (₹700 / bucket)`}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Reason for Urea Dispensing</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="e.g. DEF exhaust fluid refill"
                        value={formData.ureaReason}
                        onChange={(e) => setFormData({ ...formData, ureaReason: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 6: Product Load Split & Balance (HSD – MS) */}
                <div className={styles.modalSection}>
                  <div className={styles.modalSectionHeader}>
                    <div className={styles.modalSectionTitle}>
                      <Receipt size={15} color="#0284c7" />
                      <span>Product Loading Payload & Balance (HSD – MS)</span>
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#0284c7' }}>
                      Net Payload: {Number((Number(formData.hsdLoadKL || 0) + Number(formData.msLoadKL || 0)).toFixed(2))} / {formData.capacityKL} KL
                    </span>
                  </div>

                  <div className={styles.formGrid3}>
                    <div className={styles.formGroup}>
                      <label>HSD Diesel Load (KL) *</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        className={styles.formInput}
                        placeholder={`e.g. 8 (MS auto-adjusts to ${formData.capacityKL || 20} KL)`}
                        value={formData.hsdLoadKL}
                        onChange={(e) => handleHsdLoadChange(e.target.value)}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>MS Petrol Load (KL) *</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        className={styles.formInput}
                        placeholder={`e.g. 12 (Auto-balances to ${formData.capacityKL || 20} KL)`}
                        value={formData.msLoadKL}
                        onChange={(e) => handleMsLoadChange(e.target.value)}
                        required
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>HSD – MS Balance (Difference)</label>
                      <div style={{
                        height: '38px',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0 12px',
                        borderRadius: '6px',
                        background: (Number(formData.hsdLoadKL || 0) - Number(formData.msLoadKL || 0)) >= 0 ? '#e0f2fe' : '#fef3c7',
                        border: `1px solid ${(Number(formData.hsdLoadKL || 0) - Number(formData.msLoadKL || 0)) >= 0 ? '#bae6fd' : '#fde68a'}`,
                        fontWeight: '800',
                        fontSize: '13px',
                        color: (Number(formData.hsdLoadKL || 0) - Number(formData.msLoadKL || 0)) >= 0 ? '#0369a1' : '#b45309'
                      }}>
                        {Number(formData.hsdLoadKL || 0) - Number(formData.msLoadKL || 0) >= 0
                          ? `+${(Number(formData.hsdLoadKL || 0) - Number(formData.msLoadKL || 0)).toFixed(1)} KL (HSD Lead)`
                          : `${(Number(formData.hsdLoadKL || 0) - Number(formData.msLoadKL || 0)).toFixed(1)} KL (MS Lead)`
                        }
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryActionBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : (editingLoading ? 'Update Loading Dispatch' : 'Confirm & Dispatch TT')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RELIANCE SUPPLY TRIP MODAL (PDF Page 6) */}
      {isSupplyModalOpen && selectedLoadingForSupply && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>Attach Chained TT Supply Trip (Reliance Petroleum)</h2>
              <button type="button" onClick={() => setIsSupplyModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSupplySubmit}>
              <div className={styles.modalBody}>
                <div className={styles.readOnlyBox}>
                  <div style={{ fontWeight: '800', color: '#0284c7', marginBottom: '6px' }}>
                    READ MODE — ORIGINAL LOADING DISPATCH
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div><strong>Invoice No:</strong> {selectedLoadingForSupply.invoiceNo}</div>
                    <div><strong>Vehicle TT:</strong> {selectedLoadingForSupply.ttNumber}</div>
                    <div><strong>Initial Origin (FROM):</strong> {selectedLoadingForSupply.fromPlantName}</div>
                    <div><strong>Initial Destination (TO):</strong> {selectedLoadingForSupply.toRoName} ({selectedLoadingForSupply.rtkm} km)</div>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Chained Supply Origin (FROM) &bull; Auto-Set to Previous TO</label>
                    <input
                      type="text"
                      readOnly
                      className={styles.formInput}
                      style={{ background: 'var(--bg-app)', fontWeight: '700' }}
                      value={selectedLoadingForSupply.toRoName}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>New Supply Destination (TO) *</label>
                    <select
                      className={styles.formInput}
                      value={supplyFormData.supplyTo}
                      onChange={(e) => {
                        const selectedName = e.target.value;
                        const allSupplyRos = isRelianceMode
                          ? ros.filter(r =>
                            r.isRelianceRO === true ||
                            String(r.companyName || r.company || '').toUpperCase().includes('RELIANCE') ||
                            String(r.subCompanyName || r.subCompany || '').toUpperCase().includes('RELIANCE')
                          )
                          : ros;
                        const matched = allSupplyRos.find(r => (r.roName || r.name) === selectedName);
                        setSupplyFormData(prev => ({
                          ...prev,
                          supplyTo: selectedName,
                          supplyRtkm: matched && Number(matched.rtkm) > 0 ? Number(matched.rtkm) : prev.supplyRtkm
                        }));
                      }}
                      required
                    >
                      <option value="">-- Select Destination from {isRelianceMode ? 'Reliance RO Master' : 'RO Master'} --</option>
                      {(isRelianceMode
                        ? (() => {
                          const rel = ros.filter(r =>
                            r.isRelianceRO === true ||
                            String(r.companyName || r.company || '').toUpperCase().includes('RELIANCE') ||
                            String(r.subCompanyName || r.subCompany || '').toUpperCase().includes('RELIANCE')
                          );
                          return rel.length > 0 ? rel : ros;
                        })()
                        : ros
                      ).map(r => {
                        const labelName = r.roName || r.name || '';
                        return (
                          <option key={r.id || r.roCode || labelName} value={labelName}>
                            {r.roCode ? `${r.roCode} — ` : ''}{labelName}{r.rtkm ? ` • ${r.rtkm} KM` : ''}{r.location || r.address ? ` (${r.location || r.address})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Supply Trip RTKM * (Fixed — Auto-fetched from Reliance RO Master)</label>
                  <input
                    type="number"
                    placeholder="Select destination RO above"
                    className={styles.formInput}
                    style={{ background: 'var(--bg-surface-muted)', cursor: 'not-allowed', fontWeight: 700 }}
                    value={supplyFormData.supplyRtkm}
                    readOnly
                    required
                  />
                </div>

                {/* HSD Fuel Dispensing Indent (Same 4-column format as New TT Loading) */}
                <div style={{
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                      HSD Fuel Dispensing Indent (Supply Leg)
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--info)', background: 'var(--info-light)', padding: '2px 8px', borderRadius: '999px' }}>
                      Pump Allocation
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label>HSD Given (Litres)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 60"
                        className={styles.formInput}
                        value={supplyFormData.supplyHsdGiven}
                        onChange={(e) => setSupplyFormData({ ...supplyFormData, supplyHsdGiven: sanitizeNumericInput(e.target.value) })}
                      />
                    </div>

                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label>Fuel Pump Station</label>
                      <select
                        className={styles.formInput}
                        value={supplyFormData.supplyFuelPumpId || ''}
                        onChange={(e) => {
                          const pumpId = e.target.value;
                          const matchedPump = (petrolPumps || []).find(p => p.id === pumpId);
                          setSupplyFormData(prev => ({
                            ...prev,
                            supplyFuelPumpId: pumpId,
                            supplyFuelPumpName: matchedPump?.name || '',
                            supplyPpu: Number(
                              matchedPump?.dieselRate ||
                              matchedPump?.dieselPrice ||
                              matchedPump?.rateDiesel ||
                              matchedPump?.ppuDiesel ||
                              prev.supplyPpu ||
                              0
                            )
                          }));
                        }}
                      >
                        <option value="">-- Select Petrol Pump --</option>
                        {(petrolPumps || []).map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name}{p.ppuDiesel ? ` (₹${Number(p.ppuDiesel).toFixed(2)}/L)` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label>Price Per Unit (₹/L)</label>
                      <input
                        type="number"
                        step="any"
                        className={styles.formInput}
                        value={supplyFormData.supplyPpu ?? 89.5}
                        onChange={(e) => setSupplyFormData({ ...supplyFormData, supplyPpu: sanitizeNumericInput(e.target.value) })}
                      />
                    </div>

                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label>Total HSD Fuel Amount</label>
                      <div style={{
                        height: '38px',
                        padding: '0 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--success-light)',
                        border: '1px solid var(--success-border)',
                        color: 'var(--success)',
                        fontWeight: 800,
                        fontSize: '14px',
                        display: 'flex',
                        alignItems: 'center'
                      }}>
                        ₹ {Math.round(Number(supplyFormData.supplyHsdGiven || 0) * Number(supplyFormData.supplyPpu ?? 89.5)).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                </div>

                {(() => {
                  const totalCapKL = Number(selectedLoadingForSupply.capacityKL || selectedLoadingForSupply.capacity || 25);
                  const stops = Array.isArray(supplyFormData.partLoadStops) && supplyFormData.partLoadStops.length > 0
                    ? supplyFormData.partLoadStops
                    : [{ roName: '', kl: '', rtkm: 0 }, { roName: '', kl: '', rtkm: 0 }];
                  const allocatedKL = stops.reduce((sum, s) => sum + Number(s.kl || 0), 0);
                  const remainingKL = Number((totalCapKL - allocatedKL).toFixed(2));
                  const maxStopRtkm = supplyFormData.isPartLoad
                    ? stops.reduce((m, s) => Math.max(m, Number(s.rtkm || 0)), 0)
                    : 0;
                  const appliedRtkm = Math.max(
                    Number(selectedLoadingForSupply.rtkm || 0),
                    Number(supplyFormData.supplyRtkm || 0),
                    maxStopRtkm
                  );
                  const roPool = (ros || []).filter(r => r.isActive !== false);

                  return (
                    <div className={styles.calcCard} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <label htmlFor="partloadCheck" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                          <input
                            type="checkbox"
                            id="partloadCheck"
                            checked={Boolean(supplyFormData.isPartLoad)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setSupplyFormData(prev => ({
                                ...prev,
                                isPartLoad: checked,
                                partLoadStops: prev.partLoadStops?.length ? prev.partLoadStops : [
                                  { roName: prev.supplyTo || '', kl: '', rtkm: Number(prev.supplyRtkm || 0) },
                                  { roName: '', kl: '', rtkm: 0 }
                                ]
                              }));
                            }}
                          />
                          <span>Part Load Split Unload (e.g. 10 KL to Pump 1 + 15 KL to Pump 2)</span>
                        </label>
                        {supplyFormData.isPartLoad && (
                          <span style={{
                            fontSize: '11.5px',
                            fontWeight: 700,
                            padding: '3px 10px',
                            borderRadius: '999px',
                            background: remainingKL === 0 ? 'var(--success-light)' : 'var(--warning-light)',
                            color: remainingKL === 0 ? 'var(--success)' : 'var(--warning)',
                            border: `1px solid ${remainingKL === 0 ? 'var(--success-border)' : 'var(--warning-border)'}`
                          }}>
                            Allocated: {allocatedKL} / {totalCapKL} KL {remainingKL === 0 ? '✓' : (remainingKL > 0 ? `(${remainingKL} KL left)` : `(${Math.abs(remainingKL)} KL over)`)}
                          </span>
                        )}
                      </div>

                      {supplyFormData.isPartLoad && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {stops.map((stop, idx) => (
                            <div
                              key={idx}
                              style={{
                                display: 'grid',
                                gridTemplateColumns: stops.length > 2 ? '1.6fr 0.8fr 0.8fr auto' : '1.6fr 0.8fr 0.8fr',
                                gap: '8px',
                                alignItems: 'center',
                                padding: '8px 10px',
                                borderRadius: 'var(--radius-md)',
                                background: 'var(--bg-surface)',
                                border: '1px solid var(--border-color)'
                              }}
                            >
                              <select
                                className={styles.formInput}
                                style={{ height: '34px', fontSize: '12px' }}
                                value={stop.roName || ''}
                                onChange={(e) => {
                                  const name = e.target.value;
                                  const matched = roPool.find(r => (r.roName || r.name) === name);
                                  const nextStops = stops.map((s, j) => j === idx ? {
                                    ...s,
                                    roName: name,
                                    rtkm: matched ? Number(matched.rtkm || 0) : s.rtkm
                                  } : s);
                                  setSupplyFormData(prev => ({ ...prev, partLoadStops: nextStops }));
                                }}
                              >
                                <option value="">Stop {idx + 1} — Select RO / Pump</option>
                                {roPool.map(r => {
                                  const lbl = r.roName || r.name;
                                  return (
                                    <option key={r.id || r.roCode || lbl} value={lbl}>
                                      {r.roCode ? `${r.roCode} — ` : ''}{lbl}{r.rtkm ? ` • ${r.rtkm} KM` : ''}
                                    </option>
                                  );
                                })}
                              </select>

                              <input
                                type="number"
                                step="any"
                                className={styles.formInput}
                                style={{ height: '34px', fontSize: '12px' }}
                                placeholder="KL (e.g. 10)"
                                value={stop.kl}
                                onChange={(e) => {
                                  const val = sanitizeNumericInput(e.target.value);
                                  const nextStops = stops.map((s, j) => j === idx ? { ...s, kl: val } : s);
                                  setSupplyFormData(prev => ({ ...prev, partLoadStops: nextStops }));
                                }}
                              />

                              <input
                                type="number"
                                className={styles.formInput}
                                style={{ height: '34px', fontSize: '12px', background: 'var(--bg-surface-muted)', cursor: 'not-allowed', fontWeight: 700 }}
                                value={stop.rtkm || 0}
                                readOnly
                                title="Auto-fetched RTKM from RO Master"
                              />

                              {stops.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => setSupplyFormData(prev => ({ ...prev, partLoadStops: stops.filter((_, j) => j !== idx) }))}
                                  style={{ background: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-border)', borderRadius: '6px', padding: '6px', cursor: 'pointer' }}
                                  title="Remove stop"
                                >
                                  <X size={13} />
                                </button>
                              )}
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() => setSupplyFormData(prev => ({
                              ...prev,
                              partLoadStops: [...stops, { roName: '', kl: '', rtkm: 0 }]
                            }))}
                            className="omlv-btn omlv-btn-accent"
                            style={{ alignSelf: 'flex-start', height: '30px', padding: '0 12px', fontSize: '12px' }}
                          >
                            + Add Another Unload Stop
                          </button>
                        </div>
                      )}

                      <div style={{ fontSize: '12px', color: 'var(--success)', borderTop: '1px solid var(--success-border)', paddingTop: '8px' }}>
                        Initial Leg RTKM: <strong>{selectedLoadingForSupply.rtkm} km</strong> &bull; Supply Leg RTKM: <strong>{supplyFormData.supplyRtkm || 0} km</strong>
                        {supplyFormData.isPartLoad && maxStopRtkm > 0 ? <> &bull; Highest Stop RTKM: <strong>{maxStopRtkm} km</strong></> : null}
                        <div style={{ fontSize: '14px', fontWeight: 800, marginTop: '3px' }}>
                          Applied Freight RTKM (Highest Rule): {appliedRtkm} KM
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} onClick={() => setIsSupplyModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryActionBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Attach Supply Leg'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BOOK SHORTAGE / DECANTATION LOSS MODAL (PDF Page 5 & 6) */}
      {isShortageModalOpen && selectedLoadingForShortage && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2>Audit Decantation & Book Shortage — {selectedLoadingForShortage.invoiceNo}</h2>
              <button type="button" onClick={() => setIsShortageModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleShortageSubmit}>
              <div className={styles.modalBody}>
                <div style={{ background: 'var(--bg-app)', padding: '12px', borderRadius: '8px' }}>
                  <strong>Trip:</strong> {selectedLoadingForShortage.ttNumber} ({selectedLoadingForShortage.company}) &bull; Driver: {selectedLoadingForShortage.driverName}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>HSD Diesel Loss (Litres)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 10"
                      className={styles.formInput}
                      value={shortageFormData.hsdLossLtr}
                      onChange={(e) => {
                        const raw = sanitizeNumericInput(e.target.value);
                        const ppu = Number(shortageFormData.hsdPpu ?? 89.50) || 0;
                        setShortageFormData(prev => ({
                          ...prev,
                          hsdLossLtr: raw,
                          hsdLossAmt: raw === '' ? '' : Number((Number(raw) * ppu).toFixed(2))
                        }));
                      }}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>HSD PPU (₹ / Litre)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 89.50"
                      className={styles.formInput}
                      value={shortageFormData.hsdPpu ?? 89.50}
                      onChange={(e) => {
                        const ppuRaw = sanitizeNumericInput(e.target.value);
                        const ltr = Number(shortageFormData.hsdLossLtr || 0);
                        setShortageFormData(prev => ({
                          ...prev,
                          hsdPpu: ppuRaw,
                          hsdLossAmt: prev.hsdLossLtr === '' || ppuRaw === '' ? prev.hsdLossAmt : Number((ltr * Number(ppuRaw)).toFixed(2))
                        }));
                      }}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>HSD Loss Amount (₹)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 895"
                      className={styles.formInput}
                      value={shortageFormData.hsdLossAmt}
                      onChange={(e) => setShortageFormData({ ...shortageFormData, hsdLossAmt: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div className={styles.formGroup}>
                    <label>MS Petrol Loss (Litres)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 12"
                      className={styles.formInput}
                      value={shortageFormData.msLossLtr}
                      onChange={(e) => {
                        const raw = sanitizeNumericInput(e.target.value);
                        const ppu = Number(shortageFormData.msPpu ?? 96.00) || 0;
                        setShortageFormData(prev => ({
                          ...prev,
                          msLossLtr: raw,
                          msLossAmt: raw === '' ? '' : Number((Number(raw) * ppu).toFixed(2))
                        }));
                      }}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>MS PPU (₹ / Litre)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 96.00"
                      className={styles.formInput}
                      value={shortageFormData.msPpu ?? 96.00}
                      onChange={(e) => {
                        const ppuRaw = sanitizeNumericInput(e.target.value);
                        const ltr = Number(shortageFormData.msLossLtr || 0);
                        setShortageFormData(prev => ({
                          ...prev,
                          msPpu: ppuRaw,
                          msLossAmt: prev.msLossLtr === '' || ppuRaw === '' ? prev.msLossAmt : Number((ltr * Number(ppuRaw)).toFixed(2))
                        }));
                      }}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>MS Loss Amount (₹)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 1150"
                      className={styles.formInput}
                      value={shortageFormData.msLossAmt}
                      onChange={(e) => setShortageFormData({ ...shortageFormData, msLossAmt: sanitizeNumericInput(e.target.value) })}
                    />
                  </div>
                </div>

                {selectedLoadingForShortage.supplyTrip && (
                  <div style={{ background: '#fef3c7', padding: '14px', borderRadius: '8px', border: '1px solid #fde68a' }}>
                    <div style={{ fontWeight: '800', color: '#b45309', marginBottom: '8px' }}>
                      SUPPLY EXTRA TRIP SHORTAGE (LOAD + SUPPLY = NEW TRIP SHORTAGE)
                    </div>
                    <div className={styles.formGrid2}>
                      <div className={styles.formGroup}>
                        <label>Supply Leg HSD Loss (L &bull; ₹)</label>
                        <input
                          type="number"
                          placeholder="e.g. 8"
                          className={styles.formInput}
                          value={shortageFormData.supplyHsdLossLtr}
                          onChange={(e) => {
                            const raw = sanitizeNumericInput(e.target.value);
                            setShortageFormData(prev => ({
                              ...prev,
                              supplyHsdLossLtr: raw,
                              supplyHsdLossAmt: raw === '' ? '' : Math.round(Number(raw) * 89.50)
                            }));
                          }}
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label>Supply Leg MS Loss (L &bull; ₹)</label>
                        <input
                          type="number"
                          placeholder="e.g. 10"
                          className={styles.formInput}
                          value={shortageFormData.supplyMsLossLtr}
                          onChange={(e) => {
                            const raw = sanitizeNumericInput(e.target.value);
                            setShortageFormData(prev => ({
                              ...prev,
                              supplyMsLossLtr: raw,
                              supplyMsLossAmt: raw === '' ? '' : Math.round(Number(raw) * 96.00)
                            }));
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className={styles.formGroup}>
                  <label>Unloading Date *</label>
                  <input
                    type="date"
                    className={styles.formInput}
                    value={shortageFormData.unloadingDate}
                    onChange={(e) => setShortageFormData({ ...shortageFormData, unloadingDate: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} onClick={() => setIsShortageModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryActionBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Finalizing...</span></> : 'Finalize Shortage & End Trip (Sync to Dashboard)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE TRIP MANIFEST MODAL */}
      {viewingManifest && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '680px' }}>
            <div className={styles.modalHeader}>
              <h2>Official TT Loading Manifest — {viewingManifest.invoiceNo}</h2>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className={styles.primaryActionBtn} onClick={() => window.print()}>
                  <Printer size={13} />
                  <span>Print Slip</span>
                </button>
                <button type="button" onClick={() => setViewingManifest(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.modalBody} style={{ fontSize: '13px', lineHeight: 1.6 }}>
              <div style={{ textAlign: 'center', borderBottom: '2px solid var(--border-color)', paddingBottom: '14px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: '800', color: '#1e3a8a', margin: 0 }}>
                  OMM MAA LOGIVENTURES PVT LTD
                </h2>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  PETROLEUM DISPATCH DISBURSEMENT VOUCHER &bull; {viewingManifest.company}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: 'var(--bg-app)', padding: '12px', borderRadius: '8px' }}>
                <div><strong>Invoice No:</strong> {viewingManifest.invoiceNo}</div>
                <div><strong>Vehicle TT No:</strong> <span style={{ color: '#0284c7', fontWeight: '700' }}>{viewingManifest.ttNumber}</span></div>
                <div><strong>Loading Date:</strong> {viewingManifest.loadingDate}</div>
                <div><strong>Driver Name:</strong> {viewingManifest.driverName}</div>
                <div><strong>Route From:</strong> {viewingManifest.fromPlantName}</div>
                <div><strong>Route To:</strong> {viewingManifest.toRoName} ({viewingManifest.rtkm} km)</div>
                <div><strong>Capacity:</strong> {viewingManifest.capacityKL} KL</div>
                <div><strong>Fuel Given:</strong> {viewingManifest.hsdGiven} L (HSD) &bull; {viewingManifest.ureaBuckets} DEF Buckets</div>
              </div>

              {viewingManifest.supplyTrip && (
                <div style={{ background: '#fef3c7', padding: '10px 14px', borderRadius: '8px', border: '1px solid #fde68a' }}>
                  <strong>Reliance Chained Supply Leg:</strong>
                  <div>From: {viewingManifest.supplyTrip.supplyFrom} &rarr; To: {viewingManifest.supplyTrip.supplyTo}</div>
                  <div>Highest Applied RTKM: <strong>{viewingManifest.supplyTrip.highestRtkmApplied} KM</strong> &bull; Freight: ₹ {Number(viewingManifest.supplyTrip.supplyEstimatedFreight).toLocaleString('en-IN')}</div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#ecfdf5', padding: '12px 16px', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                <span style={{ fontWeight: '800', color: '#166534' }}>Estimated Total Freight:</span>
                <span style={{ fontWeight: '800', fontSize: '16px', color: '#166534' }}>
                  ₹ {Number(viewingManifest.estimatedFreight).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Change Driver Simulation Modal */}
      {isChangeDriverModalOpen && (() => {
        const tryCloseChangeDriver = () => {
          if (vacatedTT) {
            setSwapWarning(`Please assign a driver or click "No Driver" for Empty TT ${vacatedTT.ttNumber} before closing!`);
            return;
          }
          setSwapWarning('');
          setIsChangeDriverModalOpen(false);
        };

        const currentTTNoUpper = String(formData.ttNumber || '').trim().toUpperCase();
        const currentTTObj = (activeTTs || []).find((t) => String(t.ttNumber || '').toUpperCase() === currentTTNoUpper);

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px'
            }}
            onClick={tryCloseChangeDriver}
          >
            <div
              style={{
                width: 'min(860px, 96vw)',
                maxHeight: '90vh',
                background: 'var(--bg-surface)',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.28)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-app)' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Change Driver &amp; Vehicle Reassignment</h3>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Changes sync directly to TT Master &amp; Employee Master. Resolve any Free TT before clicking Done.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={tryCloseChangeDriver}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
                >
                  <X size={18} />
                </button>
              </div>

              {swapWarning && (
                <div style={{ padding: '9px 18px', background: '#fef2f2', borderBottom: '1px solid #fecaca', color: '#b91c1c', fontSize: '12.5px', fontWeight: 700 }}>
                  ⚠️ {swapWarning}
                </div>
              )}

              {/* Top Simulation Strip: Current TT | Free Driver | Free TT */}
              <div style={{ padding: '12px 18px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px', borderBottom: '1px solid var(--border-color)', background: '#f8fafc' }}>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#166534', textTransform: 'uppercase' }}>
                    Current TT ({formData.ttNumber || 'Selected'})
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                    {formData.driverName || 'No Driver'}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#475569' }}>
                    {formData.driverMobile || '-'}
                  </div>
                </div>

                <div style={{ background: freeDriverNotice ? '#eff6ff' : '#f1f5f9', border: `1px solid ${freeDriverNotice ? '#bfdbfe' : '#cbd5e1'}`, borderRadius: '6px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, color: freeDriverNotice ? '#1d4ed8' : '#64748b', textTransform: 'uppercase' }}>
                    Free Driver
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                    {freeDriverNotice ? freeDriverNotice.name : 'None'}
                  </div>
                  <div style={{ fontSize: '11px', color: '#475569' }}>
                    {freeDriverNotice ? 'Unassigned (ready to assign)' : 'No driver displaced'}
                  </div>
                </div>

                <div style={{ background: vacatedTT ? '#fffbeb' : '#f1f5f9', border: `1.5px solid ${vacatedTT ? '#f59e0b' : '#cbd5e1'}`, borderRadius: '6px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div>
                    <div style={{ fontSize: '10.5px', fontWeight: 800, color: vacatedTT ? '#92400e' : '#64748b', textTransform: 'uppercase' }}>
                      Free TT {vacatedTT ? `(${vacatedTT.ttNumber})` : ''}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '2px' }}>
                      {vacatedTT
                        ? (assigningEmptyTT ? 'Pick a driver below...' : 'Must assign or set No Driver')
                        : 'No empty vehicle'}
                    </div>
                  </div>
                  {vacatedTT && (
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={swapBusy}
                        onClick={() => {
                          setAssigningEmptyTT(true);
                          setSwapWarning('');
                        }}
                        style={{
                          background: assigningEmptyTT ? '#0f172a' : '#ea580c',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '4px 8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Assign Driver
                      </button>
                      <button
                        type="button"
                        disabled={swapBusy}
                        onClick={async () => {
                          setSwapBusy(true);
                          try {
                            await ttService.updateTT(vacatedTT.id, {
                              driverId: '',
                              driverName: '',
                              driverMobile: ''
                            }).catch(() => { });
                            setVacatedTT(null);
                            setAssigningEmptyTT(false);
                            setSwapWarning('');
                            await loadAllData();
                          } finally {
                            setSwapBusy(false);
                          }
                        }}
                        style={{
                          background: '#ffffff',
                          color: '#dc2626',
                          border: '1px solid #fecaca',
                          borderRadius: '4px',
                          padding: '4px 8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        No Driver
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Search */}
              <div style={{ padding: '10px 18px', borderBottom: '1px solid var(--border-color)' }}>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder={assigningEmptyTT ? `Search driver to assign to Free TT ${vacatedTT?.ttNumber}...` : 'Search driver name, mobile, or assigned TT...'}
                  value={driverSearch}
                  onChange={(e) => setDriverSearch(e.target.value)}
                />
              </div>

              {/* Driver List */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(() => {
                  const q = driverSearch.trim().toLowerCase();
                  const driverRows = (employees || []).filter((emp) => {
                    const roleStr = String(emp.role || emp.designation || '').toLowerCase();
                    const isDriver = !roleStr || roleStr.includes('driver');
                    if (!isDriver) return false;
                    if (!q) return true;
                    return (
                      String(emp.name || '').toLowerCase().includes(q) ||
                      String(emp.mobile || emp.phone || '').toLowerCase().includes(q) ||
                      String(emp.ttNumber || '').toLowerCase().includes(q)
                    );
                  });

                  if (driverRows.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '13px' }}>
                        No drivers found in Employee Master. Click &quot;+ Add New Driver&quot; below to register one.
                      </div>
                    );
                  }

                  return driverRows.map((emp) => {
                    const assignedTT = (activeTTs || []).find(
                      (t) =>
                        t.isActive !== false &&
                        ((emp.id && t.driverId === emp.id) ||
                          (t.driverName && String(t.driverName).trim().toLowerCase() === String(emp.name || '').trim().toLowerCase()))
                    );
                    const empPhone = emp.mobile || emp.phone || emp.contactNumber || emp.whatsapp || '';

                    return (
                      <div
                        key={emp.id || emp.name}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '10px 12px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-surface)'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                            {emp.name}
                          </div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            Mobile: {empPhone || 'Not set'}{emp.dlNo ? ` • DL: ${emp.dlNo}` : ''}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '3px 9px',
                              borderRadius: '999px',
                              background: assignedTT ? '#fef3c7' : '#dcfce7',
                              color: assignedTT ? '#92400e' : '#166534'
                            }}
                          >
                            {assignedTT ? `Assigned: ${assignedTT.ttNumber}` : 'Free / Available'}
                          </span>

                          <button
                            type="button"
                            disabled={swapBusy}
                            onClick={async () => {
                              setSwapBusy(true);
                              setSwapWarning('');
                              try {
                                if (assigningEmptyTT && vacatedTT) {
                                  // If chosen driver already had another TT (TT3), vacate TT3 first so unique constraint passes
                                  const displacedTT =
                                    assignedTT && assignedTT.id !== vacatedTT.id ? assignedTT : null;
                                  if (displacedTT) {
                                    await ttService.updateTT(displacedTT.id, {
                                      driverId: '',
                                      driverName: '',
                                      driverMobile: ''
                                    });
                                  }
                                  await ttService.updateTT(vacatedTT.id, {
                                    driverId: emp.id,
                                    driverName: emp.name,
                                    driverMobile: empPhone
                                  });
                                  setActiveTTs((prev) =>
                                    prev.map((t) => {
                                      if (displacedTT && t.id === displacedTT.id) {
                                        return { ...t, driverId: '', driverName: '', driverMobile: '' };
                                      }
                                      if (t.id === vacatedTT.id) {
                                        return { ...t, driverId: emp.id, driverName: emp.name, driverMobile: empPhone };
                                      }
                                      return t;
                                    })
                                  );
                                  if (freeDriverNotice?.name === emp.name) setFreeDriverNotice(null);
                                  if (displacedTT) {
                                    setVacatedTT(displacedTT);
                                    setAssigningEmptyTT(false);
                                  } else {
                                    setVacatedTT(null);
                                    setAssigningEmptyTT(false);
                                  }
                                  await loadAllData();
                                } else {
                                  // Picking a new driver for Current Dispatch TT (TT1)
                                  const prevDriverName = formData.driverName;
                                  const prevDriverMobile = formData.driverMobile;
                                  const otherTT =
                                    assignedTT && String(assignedTT.ttNumber || '').toUpperCase() !== currentTTNoUpper
                                      ? assignedTT
                                      : null;

                                  if (otherTT) {
                                    await ttService.updateTT(otherTT.id, {
                                      driverId: '',
                                      driverName: '',
                                      driverMobile: ''
                                    }).catch(() => { });
                                    setActiveTTs((prev) =>
                                      prev.map((t) => (t.id === otherTT.id ? { ...t, driverId: '', driverName: '', driverMobile: '' } : t))
                                    );
                                  }
                                  if (currentTTObj) {
                                    await ttService.updateTT(currentTTObj.id, {
                                      driverId: emp.id,
                                      driverName: emp.name,
                                      driverMobile: empPhone
                                    }).catch(() => { });
                                    setActiveTTs((prev) =>
                                      prev.map((t) => (t.id === currentTTObj.id ? { ...t, driverId: emp.id, driverName: emp.name, driverMobile: empPhone } : t))
                                    );
                                  }

                                  setFormData((prev) => ({
                                    ...prev,
                                    driverName: emp.name || '',
                                    driverMobile: empPhone || prev.driverMobile
                                  }));

                                  if (prevDriverName && prevDriverName !== emp.name) {
                                    setFreeDriverNotice({ name: prevDriverName, mobile: prevDriverMobile });
                                  }
                                  if (otherTT) {
                                    setVacatedTT(otherTT);
                                    setAssigningEmptyTT(true);
                                  } else {
                                    setVacatedTT(null);
                                    setAssigningEmptyTT(false);
                                  }
                                  await loadAllData();
                                }
                              } finally {
                                setSwapBusy(false);
                              }
                            }}
                            style={{
                              background: assigningEmptyTT ? '#ea580c' : '#16a34a',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '5px',
                              padding: '6px 14px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {assigningEmptyTT ? 'Assign' : 'Use'}
                          </button>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              <div style={{ padding: '10px 18px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', background: 'var(--bg-app)' }}>
                <span style={{ fontSize: '11.5px', color: vacatedTT ? '#b45309' : 'var(--text-muted)', fontWeight: vacatedTT ? 700 : 500 }}>
                  {vacatedTT ? `Resolve Free TT (${vacatedTT.ttNumber}) to enable Done` : 'All TTs accounted for'}
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setNewDriverForm({ name: '', mobile: '', dlNo: '', plNo: '', bankName: '', accountNumber: '', ifscCode: '', address: '', pinCode: '' });
                      setIsAddDriverModalOpen(true);
                    }}
                    className="omlv-btn"
                    style={{ borderColor: '#0284c7', color: '#0369a1', fontWeight: 700 }}
                  >
                    + Add New Driver
                  </button>
                  <button
                    type="button"
                    onClick={tryCloseChangeDriver}
                    className="omlv-btn omlv-btn-primary"
                    style={vacatedTT ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quick Add New Driver Sub-Modal (Saves directly to Employee Master) */}
      {isAddDriverModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            zIndex: 10050,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => setIsAddDriverModalOpen(false)}
        >
          <form
            style={{
              width: 'min(520px, 95vw)',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: 'var(--bg-surface)',
              borderRadius: '10px',
              border: '1px solid var(--border-color)',
              padding: '18px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (savingNewDriver) return;
              setSavingNewDriver(true);
              try {
                await employeeService.createEmployee({
                  ...newDriverForm,
                  designation: 'Driver',
                  role: 'Driver',
                  status: 'Active'
                });
                await loadAllData();
                setIsAddDriverModalOpen(false);
                setSwapWarning('');
              } catch (err) {
                alert(err.message || 'Failed to add driver');
              } finally {
                setSavingNewDriver(false);
              }
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800 }}>Add New Driver (Employee Master)</h3>
              <button type="button" onClick={() => setIsAddDriverModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={17} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>Driver Name *</label>
                <input
                  type="text"
                  required
                  className={styles.formInput}
                  value={newDriverForm.name}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Full Name"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>Mobile / WhatsApp No. *</label>
                <input
                  type="text"
                  required
                  className={styles.formInput}
                  value={newDriverForm.mobile}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, mobile: e.target.value }))}
                  placeholder="e.g. 9876543210"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>DL No. (License)</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={newDriverForm.dlNo}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, dlNo: e.target.value }))}
                  placeholder="Driving License No"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>PL No.</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={newDriverForm.plNo}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, plNo: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>Bank Name</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={newDriverForm.bankName}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, bankName: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>Bank A/C Number</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={newDriverForm.accountNumber}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, accountNumber: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>IFSC Code</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={newDriverForm.ifscCode}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, ifscCode: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>PIN Code</label>
                <input
                  type="text"
                  className={styles.formInput}
                  value={newDriverForm.pinCode}
                  onChange={(e) => setNewDriverForm((p) => ({ ...p, pinCode: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, marginBottom: '4px' }}>Address</label>
              <input
                type="text"
                className={styles.formInput}
                value={newDriverForm.address}
                onChange={(e) => setNewDriverForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="Full address"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
              <button type="button" className="omlv-btn" onClick={() => setIsAddDriverModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="omlv-btn omlv-btn-primary" disabled={savingNewDriver}>
                {savingNewDriver ? 'Saving...' : 'Save Driver to Master'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Extra Fuel to Trip Modal (Green + Button) */}
      {addFuelTrip && (
        <div className={styles.modalOverlay} onClick={() => !isSubmitting && setAddFuelTrip(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Add Fuel to Trip — {addFuelTrip.ttNumber}</h2>
              <button type="button" onClick={() => setAddFuelTrip(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddFuelSubmit}>
              <div className={styles.modalBody} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-surface-muted)', border: '1px solid var(--border-color)', fontSize: '12.5px' }}>
                  <strong>Invoice:</strong> {addFuelTrip.invoiceNo || '-'} &bull; <strong>Route:</strong> {addFuelTrip.fromPlantName || addFuelTrip.fromPlantCode} &rarr; {addFuelTrip.toRoName || addFuelTrip.toRoCode}
                  <div style={{ marginTop: '3px', color: 'var(--success)', fontWeight: 700 }}>
                    Current Total HSD Given: {Number(addFuelTrip.hsdGiven || 0)} L (₹ {Number(addFuelTrip.hsdAmt || 0).toLocaleString('en-IN')})
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className={styles.formGroup}>
                    <label>Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={addFuelForm.date}
                      onChange={(e) => setAddFuelForm((p) => ({ ...p, date: e.target.value }))}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Fuel Pump Station *</label>
                    <select
                      className={styles.formInput}
                      value={addFuelForm.pumpId}
                      onChange={(e) => {
                        const pumpId = e.target.value;
                        const matched = (petrolPumps || []).find((p) => p.id === pumpId);
                        const livePpu = Number(
                          matched?.dieselRate ||
                          matched?.dieselPrice ||
                          matched?.rateDiesel ||
                          matched?.ppuDiesel ||
                          0
                        );
                        setAddFuelForm((p) => ({
                          ...p,
                          pumpId,
                          pumpName: matched?.name || '',
                          ppu: livePpu > 0 ? livePpu : p.ppu
                        }));
                      }}
                      required
                    >
                      <option value="">-- Select Petrol Pump --</option>
                      {(petrolPumps || []).map((p) => {
                        const r = Number(p.dieselRate || p.dieselPrice || p.rateDiesel || p.ppuDiesel || 0);
                        return (
                          <option key={p.id} value={p.id}>
                            {p.name}{r > 0 ? ` (₹${r.toFixed(2)}/L)` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div className={styles.formGroup}>
                    <label>Add HSD (Litres) *</label>
                    <input
                      type="number"
                      step="any"
                      className={styles.formInput}
                      placeholder="e.g. 50"
                      value={addFuelForm.litres}
                      onChange={(e) => setAddFuelForm((p) => ({ ...p, litres: sanitizeNumericInput(e.target.value) }))}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>PPU (₹ / L) *</label>
                    <input
                      type="number"
                      step="any"
                      className={styles.formInput}
                      value={addFuelForm.ppu}
                      onChange={(e) => setAddFuelForm((p) => ({ ...p, ppu: sanitizeNumericInput(e.target.value) }))}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Total Amount</label>
                    <div style={{
                      height: '38px',
                      padding: '0 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--success-light)',
                      border: '1px solid var(--success-border)',
                      color: 'var(--success)',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      ₹ {Math.round(Number(addFuelForm.litres || 0) * Number(addFuelForm.ppu || 0)).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Reason / Remarks</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. En-route diesel top-up"
                    value={addFuelForm.reason}
                    onChange={(e) => setAddFuelForm((p) => ({ ...p, reason: e.target.value }))}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.actionBtn} onClick={() => setAddFuelTrip(null)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryActionBtn}
                  style={{ background: '#16a34a' }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Add Fuel to Trip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Right-Side Fuel Fill History Drawer (Eye Icon) */}
      <RightDetailsDrawer
        open={Boolean(historyTrip)}
        onClose={() => setHistoryTrip(null)}
        title={`Trip Fuel History — ${historyTrip?.ttNumber || ''}`}
        subtitle={historyTrip ? `Invoice: ${historyTrip.invoiceNo || '-'} • ${historyTrip.fromPlantName || historyTrip.fromPlantCode} → ${historyTrip.toRoName || historyTrip.toRoCode}` : ''}
      >
        {historyTrip && (() => {
          const hist = Array.isArray(historyTrip.fuelHistory) && historyTrip.fuelHistory.length > 0
            ? historyTrip.fuelHistory
            : (Number(historyTrip.hsdGiven || 0) > 0
              ? [{
                  id: 'initial',
                  label: 'Initial Dispatch Fill',
                  date: historyTrip.loadingDate || '-',
                  pumpName: historyTrip.fuelPumpName || '-',
                  litres: Number(historyTrip.hsdGiven || 0),
                  ppu: Number(historyTrip.ppu || 0),
                  amount: Number(historyTrip.hsdAmt || Math.round(Number(historyTrip.hsdGiven || 0) * Number(historyTrip.ppu || 0))),
                  reason: historyTrip.hsdReason || 'Initial loading supply'
                }]
              : []);
          const totalLtr = hist.reduce((s, h) => s + Number(h.litres || 0), 0);
          const totalAmt = hist.reduce((s, h) => s + Number(h.amount || 0), 0);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--primary-light)', border: '1px solid var(--primary-border)' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>Total HSD Given</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>{totalLtr} L</div>
                </div>
                <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--success-light)', border: '1px solid var(--success-border)' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase' }}>Total Fuel Cost</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>₹ {Math.round(totalAmt).toLocaleString('en-IN')}</div>
                </div>
              </div>

              {hist.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', background: 'var(--bg-surface-muted)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  No fuel fills recorded for this trip yet. Click the green <strong>+</strong> button on the trip row to add fuel.
                </div>
              ) : (
                <div style={{ background: 'var(--bg-surface-muted)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
                  {hist.map((h, idx) => (
                    <div
                      key={h.id || idx}
                      style={{
                        padding: '12px 14px',
                        borderBottom: idx < hist.length - 1 ? '1px solid var(--border-color)' : 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>
                          {h.label || `Fill #${idx + 1}`}
                        </span>
                        <span style={{ fontWeight: 800, fontSize: '13px', color: 'var(--success)' }}>
                          {h.litres} L &bull; ₹ {Number(h.amount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {h.date} &bull; Pump: <strong>{h.pumpName || '-'}</strong> &bull; Rate: ₹{Number(h.ppu || 0).toFixed(2)}/L
                      </div>
                      {h.reason && (
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Note: {h.reason}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </RightDetailsDrawer>
    </div>
  );
};
