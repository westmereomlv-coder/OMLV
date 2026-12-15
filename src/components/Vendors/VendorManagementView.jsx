import React, { useState, useEffect } from 'react';
import styles from './VendorManagementView.module.css';
import { garageService } from '../../services/garageService';
import { spareService } from '../../services/spareService';
import { pumpService } from '../../services/pumpService';
import { PageLoader } from '../Common/PageLoader';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Building,
  Wrench,
  Store,
  Fuel,
  Truck,
  DollarSign,
  Search,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  Phone,
  RefreshCw,
  Layers,
  ArrowRight,
  User,
  ShieldCheck,
  Tag
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

export const VendorManagementView = ({ currentUser, onViewVendorPortal, onNavigateToUsers }) => {
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_vendor_mgmt') || 'all');
  const [searchTerm, setSearchTerm] = useState('');
  const [vendorFromDate, setVendorFromDate] = useState('');
  const [vendorToDate, setVendorToDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_vendor_mgmt', activeTab);
  }, [activeTab]);

  // Vendor Data State
  const [garages, setGarages] = useState([]);
  const [garageJobs, setGarageJobs] = useState([]);

  const [spareVendors, setSpareVendors] = useState([]);
  const [spareSales, setSpareSales] = useState([]);

  const [pumps, setPumps] = useState([]);
  const [pumpIndents, setPumpIndents] = useState([]);

  useEffect(() => {
    loadAllVendorData();
  }, []);

  const loadAllVendorData = async () => {
    setIsLoading(true);
    try {
      const [
        fetchedGarages,
        fetchedJobs,
        fetchedSpares,
        fetchedSales,
        fetchedPumps
      ] = await Promise.all([
        garageService.listGarages(true),
        garageService.listRepairJobs(),
        spareService.listSpareVendors(true),
        spareService.listSpareSales(),
        pumpService.listPumps(true)
      ]);

      // Enrich Garages with job totals
      const enrichedGarages = (fetchedGarages || []).map(g => {
        const gJobs = (fetchedJobs || []).filter(j => j.garageId === g.id || j.garageId === g.userId);
        const totalBilled = gJobs.reduce((sum, j) => sum + (Number(j.totalAmount) || 0), 0);
        return {
          ...g,
          jobsCount: gJobs.length,
          totalBilled
        };
      });

      // Enrich Spares with sales totals
      const enrichedSpares = (fetchedSpares || []).map(s => {
        const sSales = (fetchedSales || []).filter(item => item.vendorId === s.id || item.vendorId === s.userId);
        const totalBilled = sSales.reduce((sum, item) => sum + (Number(item.totalAmount || item.amount) || 0), 0);
        return {
          ...s,
          salesCount: sSales.length,
          totalBilled
        };
      });

      // Enrich Pumps with indent totals
      const enrichedPumps = await Promise.all(
        (fetchedPumps || []).map(async (p) => {
          const metrics = await pumpService.getPumpMetrics(p.id, p.name);
          const pIndents = await pumpService.listIndents(p.id, p.name);
          return {
            ...p,
            metrics,
            indents: pIndents
          };
        })
      );

      // Collect all pump indents
      const allPIndents = enrichedPumps.flatMap(p => p.indents || []);

      setGarages(enrichedGarages);
      setGarageJobs(fetchedJobs || []);
      setSpareVendors(enrichedSpares);
      setSpareSales(fetchedSales || []);
      setPumps(enrichedPumps);
      setPumpIndents(allPIndents);
    } catch (err) {
      console.error('Failed to load vendor management data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Aggregated totals across all 3 pillars
  const totalGarageAmount = garages.reduce((sum, g) => sum + (g.totalBilled || 0), 0);
  const totalSpareAmount = spareVendors.reduce((sum, s) => sum + (s.totalBilled || 0), 0);
  const totalPumpAmount = pumps.reduce((sum, p) => sum + (p.metrics?.totalAmount || 0), 0);
  const totalPumpLitres = pumps.reduce((sum, p) => sum + (p.metrics?.totalLitresDispensed || 0), 0);
  const combinedVendorAmount = totalGarageAmount + totalSpareAmount + totalPumpAmount;
  const totalVendorCount = garages.length + spareVendors.length + pumps.length;

  // Unified Transactions Feed (Garages + Spares + Pumps)
  const unifiedTransactions = [
    ...garageJobs.map(j => ({
      id: `grg_${j.id}`,
      originalId: j.id,
      vendorType: 'Garage Workshop',
      vendorName: j.garageName || 'Auto Garage',
      vendorId: j.garageId,
      date: j.date || j.entryDate || j.createdAt?.slice(0, 10),
      ttNumber: j.ttNumber,
      billNo: j.billNo || j.jobCardNo,
      description: j.description || 'Chassis & Mechanical Repair',
      amount: Number(j.totalAmount || j.amount || 0),
      status: j.status || 'Pending Passing',
      rawVendor: garages.find(g => g.id === j.garageId || g.userId === j.garageId) || { name: j.garageName, id: j.garageId }
    })),
    ...spareSales.map(s => ({
      id: `spr_${s.id}`,
      originalId: s.id,
      vendorType: 'Spare Store',
      vendorName: s.vendorName || 'Auto Spares Depot',
      vendorId: s.vendorId,
      date: s.date || s.createdAt?.slice(0, 10),
      ttNumber: s.ttNumber,
      billNo: s.billNo || s.slipNo,
      description: s.description || s.partName || 'Replacement Spare Parts',
      amount: Number(s.totalAmount || s.amount || 0),
      status: s.status || 'Pending Passing',
      rawVendor: spareVendors.find(v => v.id === s.vendorId || v.userId === s.vendorId) || { name: s.vendorName, id: s.vendorId }
    })),
    ...pumpIndents.map(p => ({
      id: `pmp_${p.id}`,
      originalId: p.id,
      vendorType: 'Petrol Pump',
      vendorName: p.fuelPumpName || 'Terminal Fuel Outlet',
      vendorId: p.fuelPumpId,
      date: p.loadingDate || p.createdAt?.slice(0, 10),
      ttNumber: p.ttNumber,
      billNo: p.invoiceNo,
      description: `Diesel Dispensed: ${p.hsdGiven || 0} L (PPU: ₹${Number(p.ppu || 89.50).toFixed(2)}/L)`,
      amount: Number(p.hsdAmt || ((p.hsdGiven || 0) * (p.ppu || 89.50))),
      status: p.fuelIndentStatus === 'Approved & Filled' ? 'Accepted' : p.fuelIndentStatus || 'Pending',
      rawVendor: pumps.find(pump => pump.id === p.fuelPumpId || pump.name === p.fuelPumpName) || { name: p.fuelPumpName, id: p.fuelPumpId }
    }))
  ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  const filteredTransactions = unifiedTransactions.filter(item => {
    if (vendorFromDate || vendorToDate) {
      if (!isDateInRange(item.date || item.createdAt, vendorFromDate, vendorToDate)) return false;
    }
    if (activeTab === 'garages' && item.vendorType !== 'Garage Workshop') return false;
    if (activeTab === 'spares' && item.vendorType !== 'Spare Store') return false;
    if (activeTab === 'pumps' && item.vendorType !== 'Petrol Pump') return false;

    const q = searchTerm.toLowerCase();
    return (
      (item.ttNumber || '').toLowerCase().includes(q) ||
      (item.vendorName || '').toLowerCase().includes(q) ||
      (item.billNo || '').toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button
          type="button"
          className="omlv-btn"
          onClick={loadAllVendorData}
          title="Refresh All Vendor Data"
        >
          <RefreshCw size={14} />
          <span>Refresh All</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="Vendor Management — Summary"
        subtitle="Combined vendor outflow & partner counts"
      >
      {/* Top Aggregated Metric Cards */}
      <div className={styles.statsGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>TOTAL ACTIVE VENDORS</span>
            <h3>{totalVendorCount} Partners</h3>
            <p>{garages.length} Garages &bull; {spareVendors.length} Spares &bull; {pumps.length} Pumps</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#f3e8ff', color: '#7c3aed' }}>
            <Building size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>GARAGE REPAIRS</span>
            <h3 style={{ color: '#b45309' }}>₹ {totalGarageAmount.toLocaleString('en-IN')}</h3>
            <p>{garageJobs.length} mechanical repair jobs</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <Wrench size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>SPARE PARTS</span>
            <h3 style={{ color: '#4338ca' }}>₹ {totalSpareAmount.toLocaleString('en-IN')}</h3>
            <p>{spareSales.length} parts issued & billed</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
            <Store size={22} />
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>FUEL DISPENSED (PUMPS)</span>
            <h3 style={{ color: '#0284c7' }}>₹ {totalPumpAmount.toLocaleString('en-IN')}</h3>
            <p>{totalPumpLitres.toLocaleString('en-IN')} Litres HSD dispensed</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <Fuel size={22} />
          </div>
        </div>

        <div className={styles.statCard} style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', borderColor: '#cbd5e1' }}>
          <div className={styles.statInfo}>
            <span style={{ color: '#0f172a' }}>COMBINED VENDOR OUTFLOW</span>
            <h3 style={{ color: '#059669', fontSize: '24px' }}>₹ {combinedVendorAmount.toLocaleString('en-IN')}</h3>
            <p style={{ color: '#059669', fontWeight: '700' }}>Total all 3 vendor pillars</p>
          </div>
          <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <DollarSign size={22} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Category Tabs Bar */}
      <div className={styles.categoryTabs}>
        <button
          type="button"
          className={`${styles.categoryTab} ${activeTab === 'all' ? styles.categoryTabActiveAll : ''}`}
          onClick={() => setActiveTab('all')}
        >
          <Layers size={15} />
          <span>All Vendor Activity Feed ({unifiedTransactions.length})</span>
        </button>

        <button
          type="button"
          className={`${styles.categoryTab} ${activeTab === 'garages' ? styles.categoryTabActiveGarage : ''}`}
          onClick={() => setActiveTab('garages')}
        >
          <Wrench size={15} />
          <span>Garages & Workshops ({garages.length})</span>
        </button>

        <button
          type="button"
          className={`${styles.categoryTab} ${activeTab === 'spares' ? styles.categoryTabActiveSpare : ''}`}
          onClick={() => setActiveTab('spares')}
        >
          <Store size={15} />
          <span>Spare Parts Suppliers ({spareVendors.length})</span>
        </button>

        <button
          type="button"
          className={`${styles.categoryTab} ${activeTab === 'pumps' ? styles.categoryTabActivePump : ''}`}
          onClick={() => setActiveTab('pumps')}
        >
          <Fuel size={15} />
          <span>Petrol Pump Outlets ({pumps.length})</span>
        </button>
      </div>

      {/* Main Table Section */}
      <div className={styles.tableCard}>
        {/* Table Header & Controls */}
        <div className={styles.tableHeader}>
          <div className={styles.searchBox}>
            <Search size={15} color="#94a3b8" />
            <input
              type="text"
              placeholder={
                activeTab === 'garages'
                  ? 'Search garage name, contact, phone...'
                  : activeTab === 'spares'
                  ? 'Search spare store name, contact...'
                  : activeTab === 'pumps'
                  ? 'Search petrol pump, code, location...'
                  : 'Search TT No, vendor name, invoice/bill no...'
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <DateRangeFilter
            fromDate={vendorFromDate}
            toDate={vendorToDate}
            onFromChange={setVendorFromDate}
            onToChange={setVendorToDate}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {activeTab === 'garages' && (
              <button
                type="button"
                className={styles.actionBtn}
                style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}
                onClick={() => onNavigateToUsers && onNavigateToUsers('garage-users')}
              >
                <User size={13} />
                <span>Manage Garage Logins</span>
              </button>
            )}

            {activeTab === 'spares' && (
              <button
                type="button"
                className={styles.actionBtn}
                style={{ background: '#e0e7ff', color: '#4338ca', border: '1px solid #c7d2fe' }}
                onClick={() => onNavigateToUsers && onNavigateToUsers('spare-users')}
              >
                <User size={13} />
                <span>Manage Spare Logins</span>
              </button>
            )}

            {activeTab === 'pumps' && (
              <button
                type="button"
                className={styles.actionBtn}
                style={{ background: '#e0f2fe', color: '#0284c7', border: '1px solid #bae6fd' }}
                onClick={() => onNavigateToUsers && onNavigateToUsers('pump-users')}
              >
                <User size={13} />
                <span>Manage Pump Logins & PPU</span>
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <PageLoader message="Loading Garage, Spare Store & Petrol Pump command feed..." />
        ) : (
          <>
        {/* 1. ALL VENDORS ACTIVITY FEED */}
        {activeTab === 'all' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date & Ref #</th>
                  <th>Vendor Type</th>
                  <th>Partner Vendor</th>
                  <th>Vehicle (TT No.)</th>
                  <th>Description / Work Done</th>
                  <th>Amount (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Inspect Dashboard</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                      No vendor transactions found matching your search.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <strong style={{ color: '#0284c7' }}>{tx.billNo}</strong>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tx.date}</div>
                      </td>

                      <td>
                        {tx.vendorType === 'Garage Workshop' && (
                          <span className={`${styles.badge} ${styles.badgeGarage}`}>
                            <Wrench size={12} />
                            <span>Garage</span>
                          </span>
                        )}
                        {tx.vendorType === 'Spare Store' && (
                          <span className={`${styles.badge} ${styles.badgeSpare}`}>
                            <Store size={12} />
                            <span>Spare Part</span>
                          </span>
                        )}
                        {tx.vendorType === 'Petrol Pump' && (
                          <span className={`${styles.badge} ${styles.badgePump}`}>
                            <Fuel size={12} />
                            <span>Fuel Pump</span>
                          </span>
                        )}
                      </td>

                      <td>
                        <div style={{ fontWeight: '700', fontSize: '12.5px' }}>{tx.vendorName}</div>
                      </td>

                      <td>
                        <span style={{ fontWeight: '800', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Truck size={13} />
                          {tx.ttNumber}
                        </span>
                      </td>

                      <td>
                        <div style={{ maxWidth: '280px', fontSize: '12px' }}>{tx.description}</div>
                      </td>

                      <td style={{ fontWeight: '800', color: '#059669', fontSize: '13.5px' }}>
                        ₹ {Number(tx.amount).toLocaleString('en-IN')}
                      </td>

                      <td>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '5px',
                          fontSize: '11px',
                          fontWeight: '700',
                          background:
                            tx.status === 'Paid' || tx.status === 'Passed by Admin' || tx.status === 'Accepted'
                              ? '#dcfce7'
                              : tx.status === 'Rejected'
                              ? '#fef2f2'
                              : '#fff7ed',
                          color:
                            tx.status === 'Paid' || tx.status === 'Passed by Admin' || tx.status === 'Accepted'
                              ? '#15803d'
                              : tx.status === 'Rejected'
                              ? '#b91c1c'
                              : '#c2410c'
                        }}>
                          {tx.status}
                        </span>
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          style={{
                            background:
                              tx.vendorType === 'Garage Workshop'
                                ? '#fef3c7'
                                : tx.vendorType === 'Spare Store'
                                ? '#e0e7ff'
                                : '#e0f2fe',
                            color:
                              tx.vendorType === 'Garage Workshop'
                                ? '#b45309'
                                : tx.vendorType === 'Spare Store'
                                ? '#4338ca'
                                : '#0284c7',
                            border: '1px solid transparent'
                          }}
                          onClick={() => {
                            if (tx.vendorType === 'Garage Workshop') onViewVendorPortal('garage', tx.rawVendor);
                            else if (tx.vendorType === 'Spare Store') onViewVendorPortal('spare', tx.rawVendor);
                            else onViewVendorPortal('pump', tx.rawVendor);
                          }}
                          title="Open live dashboard of this vendor"
                        >
                          <ExternalLink size={12} />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 2. GARAGES DIRECTORY */}
        {activeTab === 'garages' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Workshop Details</th>
                  <th>Location & Contact</th>
                  <th>Specialization</th>
                  <th>Login User ID</th>
                  <th>Jobs Logged</th>
                  <th>Total Billed (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {garages
                  .filter(g =>
                    (g.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (g.city || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (g.contactPerson || '').toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(g => (
                    <tr key={g.id}>
                      <td>
                        <div style={{ fontWeight: '700', fontSize: '13px' }}>{g.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>GST: {g.gstn || 'N/A'}</div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                          <MapPin size={12} color="#64748b" />
                          <span>{g.city || g.address}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          <Phone size={11} color="#64748b" />
                          <span>{g.contactPerson} &bull; {g.mobile}</span>
                        </div>
                      </td>

                      <td>
                        <div style={{ maxWidth: '200px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {g.specialization || 'Heavy Tanker Maintenance'}
                        </div>
                      </td>

                      <td>
                        <span style={{ fontWeight: '700', color: '#0284c7', background: '#f8fafc', padding: '2px 6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                          {g.userId}
                        </span>
                      </td>

                      <td style={{ fontWeight: '700' }}>{g.jobsCount} Jobs</td>

                      <td style={{ fontWeight: '800', color: '#b45309', fontSize: '13.5px' }}>
                        ₹ {Number(g.totalBilled).toLocaleString('en-IN')}
                      </td>

                      <td>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '5px',
                          fontSize: '11px',
                          fontWeight: '700',
                          background: g.status === 'Active' ? '#dcfce7' : '#f1f5f9',
                          color: g.status === 'Active' ? '#15803d' : '#64748b'
                        }}>
                          {g.status || 'Active'}
                        </span>
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnInspectGarage}`}
                          onClick={() => onViewVendorPortal('garage', g)}
                          title="Open Live Garage Dashboard"
                        >
                          <ExternalLink size={12} />
                          <span>Inspect Garage</span>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. SPARE PARTS SHOPS DIRECTORY */}
        {activeTab === 'spares' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Spare Parts Depot</th>
                  <th>Location & Contact</th>
                  <th>Product Inventory</th>
                  <th>Login User ID</th>
                  <th>Part Slips</th>
                  <th>Total Billed (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {spareVendors
                  .filter(s =>
                    (s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (s.city || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (s.contactPerson || '').toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(s => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ fontWeight: '700', fontSize: '13px' }}>{s.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>GST: {s.gstn || 'N/A'}</div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                          <MapPin size={12} color="#64748b" />
                          <span>{s.city || s.address}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          <Phone size={11} color="#64748b" />
                          <span>{s.contactPerson} &bull; {s.mobile}</span>
                        </div>
                      </td>

                      <td>
                        <div style={{ maxWidth: '200px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {s.category || 'Filters, Bearings, Brake Liners, Lubricants'}
                        </div>
                      </td>

                      <td>
                        <span style={{ fontWeight: '700', color: '#4338ca', background: '#f8fafc', padding: '2px 6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                          {s.userId}
                        </span>
                      </td>

                      <td style={{ fontWeight: '700' }}>{s.salesCount} Slips</td>

                      <td style={{ fontWeight: '800', color: '#4338ca', fontSize: '13.5px' }}>
                        ₹ {Number(s.totalBilled).toLocaleString('en-IN')}
                      </td>

                      <td>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '5px',
                          fontSize: '11px',
                          fontWeight: '700',
                          background: s.status === 'Active' ? '#dcfce7' : '#f1f5f9',
                          color: s.status === 'Active' ? '#15803d' : '#64748b'
                        }}>
                          {s.status || 'Active'}
                        </span>
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnInspectSpare}`}
                          onClick={() => onViewVendorPortal('spare', s)}
                          title="Open Live Spare Dashboard"
                        >
                          <ExternalLink size={12} />
                          <span>Inspect Store</span>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. PETROL PUMPS DIRECTORY */}
        {activeTab === 'pumps' && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Petrol Pump Station</th>
                  <th>Location & Contact</th>
                  <th>Configured PPU Rates</th>
                  <th>Login User ID</th>
                  <th>Fuel Activity</th>
                  <th>Total Billed (₹)</th>
                  <th>Pending Indents</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pumps
                  .filter(p =>
                    (p.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (p.city || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                    (p.code || '').toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(p => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: '700', fontSize: '13px' }}>{p.name}</div>
                        <span style={{ background: '#e0f2fe', color: '#0284c7', padding: '1px 5px', borderRadius: '4px', fontSize: '10.5px', fontWeight: '700' }}>
                          {p.code || 'OUTLET'}
                        </span>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                          <MapPin size={12} color="#64748b" />
                          <span>{p.city || p.address}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          <Phone size={11} color="#64748b" />
                          <span>{p.contactPerson} &bull; {p.mobile}</span>
                        </div>
                      </td>

                      <td>
                        <div style={{ background: '#fef3c7', color: '#b45309', padding: '2px 6px', borderRadius: '4px', fontSize: '11.5px', fontWeight: '800', width: 'fit-content' }}>
                          Diesel: ₹ {Number(p.ppuDiesel || 89.50).toFixed(2)}/L
                        </div>
                        {p.ppuPetrol && (
                          <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Petrol: ₹ {Number(p.ppuPetrol).toFixed(2)}/L
                          </div>
                        )}
                      </td>

                      <td>
                        <span style={{ fontWeight: '700', color: '#0284c7', background: '#f8fafc', padding: '2px 6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                          {p.userId}
                        </span>
                      </td>

                      <td>
                        <div style={{ fontWeight: '700' }}>{p.metrics?.totalIndents || 0} Indents</div>
                        <div style={{ fontSize: '11px', color: '#059669' }}>
                          {Number(p.metrics?.totalLitresDispensed || 0).toLocaleString('en-IN')} L dispensed
                        </div>
                      </td>

                      <td style={{ fontWeight: '800', color: '#0284c7', fontSize: '13.5px' }}>
                        ₹ {Number(p.metrics?.totalAmount || 0).toLocaleString('en-IN')}
                      </td>

                      <td>
                        {p.metrics?.pendingCount > 0 ? (
                          <span style={{ background: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '800' }}>
                            ⚡ {p.metrics.pendingCount} Pending Fill
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>0 Pending</span>
                        )}
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnInspectPump}`}
                          onClick={() => onViewVendorPortal('pump', p)}
                          title="Open Live Petrol Pump Dashboard"
                        >
                          <ExternalLink size={12} />
                          <span>Inspect Pump</span>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
};

