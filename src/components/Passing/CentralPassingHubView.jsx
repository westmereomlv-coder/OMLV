import React, { useState, useEffect } from 'react';
import styles from './CentralPassingHubView.module.css';
import { garageService } from '../../services/garageService';
import { spareService } from '../../services/spareService';
import { pumpService } from '../../services/pumpService';
import { passingService } from '../../services/passingService';
import { dbHelper } from '../../services/dbHelper';
import { TableLoaderRow, ButtonSpinner } from '../Common/PageLoader';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Wrench,
  Store,
  Fuel,
  CircleDot,
  BatteryCharging,
  Check,
  X,
  Clock
} from 'lucide-react';

export const CentralPassingHubView = () => {
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('omlv_tab_passing') || 'garage');
  const [garageJobs, setGarageJobs] = useState([]);
  const [spareSales, setSpareSales] = useState([]);
  const [pumpRequests, setPumpRequests] = useState([]);
  const [tyreRequests, setTyreRequests] = useState([]);
  const [batteryRequests, setBatteryRequests] = useState([]);
  const [priceRevisions, setPriceRevisions] = useState([]);
  const [kycRequests, setKycRequests] = useState([]);
  const [passingFromDate, setPassingFromDate] = useState('');
  const [passingToDate, setPassingToDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [passingId, setPassingId] = useState(null);

  useEffect(() => {
    sessionStorage.setItem('omlv_tab_passing', activeTab);
  }, [activeTab]);

  useEffect(() => {
    loadAllPending();
  }, []);

  const loadAllPending = async () => {
    setIsLoading(true);
    try {
      const [gList, sList, pList, tList, bList, revList, kycList] = await Promise.all([
        garageService.listRepairJobs ? garageService.listRepairJobs().catch(() => []) : [],
        spareService.listSpareSales ? spareService.listSpareSales().catch(() => []) : [],
        pumpService.listFuelRequests ? pumpService.listFuelRequests().catch(() => []) : [],
        passingService.listPassingRequests({ moduleType: 'Tyre' }).catch(() => []),
        passingService.listPassingRequests({ moduleType: 'Battery' }).catch(() => []),
        pumpService.listPriceRevisions ? pumpService.listPriceRevisions().catch(() => []) : [],
        passingService.listPassingRequests({ moduleType: 'KYC' }).catch(() => [])
      ]);
      setGarageJobs(gList || []);
      setSpareSales(sList || []);
      setPumpRequests(pList || []);
      setTyreRequests(tList || []);
      setBatteryRequests(bList || []);
      setPriceRevisions(revList || []);
      setKycRequests(kycList || []);
    } catch (e) {
      console.warn('Error loading passing hub items:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePassGarageBill = async (job) => {
    setPassingId(job.id);
    try {
      await garageService.updateRepairJob(job.id, {
        status: 'Passed by Admin',
        paymentStatus: 'Approved',
        passedAt: new Date().toISOString()
      });

      const amt = Number(job.amount || job.totalAmount || 0);
      if (amt > 0) {
        const creditBillId = `CRD-GRG-${job.id}`;
        await dbHelper.create(
          'creditBills',
          {
            id: creditBillId,
            billNo: job.billNo || job.jobCardNo || job.id,
            date: job.date || job.entryDate || new Date().toISOString().slice(0, 10),
            description: job.description || job.workDone || 'Garage Repair & Labour',
            ttNo: job.ttNumber || '',
            manager: job.manager || 'Client Admin',
            amount: amt,
            vendorId: job.garageId || '',
            vendor: job.garageName || 'Garage Workshop',
            category: 'Garage',
            ledgerSync: 'Synced',
            createdAt: new Date().toISOString()
          },
          creditBillId,
          { silent: true }
        );
      }

      setGarageJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, status: 'Passed by Admin', paymentStatus: 'Approved' } : j))
      );
      alert(`Garage Bill #${job.billNo || job.id} passed and posted to Ledger & Vendor Balance.`);
    } catch (err) {
      alert(`Passing failed: ${err.message}`);
    } finally {
      setPassingId(null);
    }
  };

  const handlePassSpareBill = async (sale) => {
    setPassingId(sale.id);
    try {
      await spareService.updateSpareSale(sale.id, {
        status: 'Passed by Admin',
        billingStatus: 'Billed',
        passedAt: new Date().toISOString()
      });

      const amt = Number(sale.amount || sale.totalAmount || 0);
      if (amt > 0) {
        const creditBillId = `CRD-SPR-${sale.id}`;
        await dbHelper.create(
          'creditBills',
          {
            id: creditBillId,
            billNo: sale.billNo || sale.slipNo || sale.id,
            date: sale.date || new Date().toISOString().slice(0, 10),
            description: sale.description || sale.partName || 'Spare Parts Supply',
            ttNo: sale.ttNumber || '',
            manager: sale.manager || 'Client Admin',
            amount: amt,
            vendorId: sale.vendorId || '',
            vendor: sale.vendorName || 'Spare Parts Store',
            category: 'Spare',
            ledgerSync: 'Synced',
            createdAt: new Date().toISOString()
          },
          creditBillId,
          { silent: true }
        );
      }

      setSpareSales((prev) =>
        prev.map((s) => (s.id === sale.id ? { ...s, status: 'Passed by Admin', billingStatus: 'Billed' } : s))
      );
      alert(`Spare Parts Bill #${sale.billNo || sale.id} passed and posted to Ledger & Vendor Balance.`);
    } catch (err) {
      alert(`Passing failed: ${err.message}`);
    } finally {
      setPassingId(null);
    }
  };

  const handlePassPumpRequest = async (req) => {
    if (!req.vendorConfirmed && req.status === 'Awaiting confirmation') {
      alert('Petrol Pump must confirm / accept this fuel entry first before Client Passing.');
      return;
    }
    setPassingId(req.id);
    try {
      await pumpService.passFuelSupply(req.id, 'Super Administrator');
      setPumpRequests((prev) =>
        prev.map((p) => (p.id === req.id ? { ...p, status: 'Passed', adminPassed: true } : p))
      );
      alert(`Fuel entry #${req.requestNo || req.id} passed and posted to Pump Vendor Ledger.`);
    } catch (err) {
      alert(`Passing failed: ${err.message}`);
    } finally {
      setPassingId(null);
    }
  };

  const handleApproveAssetPassing = async (req, moduleType) => {
    setPassingId(req.id);
    try {
      await passingService.approvePassingRequest(req.id, 'Super Administrator');
      const setter = moduleType === 'Tyre' ? setTyreRequests : setBatteryRequests;
      setter((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: 'Passed' } : r)));
    } catch (err) {
      alert(`Approval failed: ${err.message}`);
    } finally {
      setPassingId(null);
    }
  };

  const handleRejectAssetPassing = async (req, moduleType) => {
    const reason = window.prompt('Reason for rejecting this change:', 'Needs verification');
    if (reason === null) return;
    setPassingId(req.id);
    try {
      await passingService.rejectPassingRequest(req.id, reason || 'Rejected by Client');
      const setter = moduleType === 'Tyre' ? setTyreRequests : setBatteryRequests;
      setter((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: 'Rejected', rejectionReason: reason } : r)));
    } catch (err) {
      alert(`Rejection failed: ${err.message}`);
    } finally {
      setPassingId(null);
    }
  };

  const pendingGarage = garageJobs.filter((j) => j.status !== 'Passed by Admin' && j.status !== 'Paid');
  const pendingSpare = spareSales.filter((s) => s.status !== 'Passed by Admin' && s.status !== 'Paid');
  const pendingPump = pumpRequests.filter((p) => !p.adminPassed && p.status !== 'Passed' && p.status !== 'Rejected');
  const pendingTyre = tyreRequests.filter((t) => (t.status || 'Pending Passing') === 'Pending Passing');
  const pendingBattery = batteryRequests.filter((b) => (b.status || 'Pending Passing') === 'Pending Passing');

  const renderAssetTable = (items, moduleType) => {
    const filtered = items.filter((item) => isDateInRange(item.date || item.createdAt, passingFromDate, passingToDate));
    return (
      <div className={styles.tableCard}>
        <div
          className={styles.tableHeaderBar}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}
        >
          <strong>
            {moduleType} Changes &amp; Lifecycle Passing ({filtered.length} Entries)
          </strong>
          <DateRangeFilter
            fromDate={passingFromDate}
            toDate={passingToDate}
            onFromChange={setPassingFromDate}
            onToChange={setPassingToDate}
          />
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Action</th>
                <th>Serial No</th>
                <th>Brand / Model</th>
                <th>Vehicle TT</th>
                <th>Details</th>
                <th>Amount (₹)</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Client Passing</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableLoaderRow colSpan={9} message={`Loading ${moduleType.toLowerCase()} passing queue...`} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                    No {moduleType.toLowerCase()} change records awaiting passing.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{item.date || '-'}</td>
                    <td>
                      <strong>{item.actionType}</strong>
                    </td>
                    <td>
                      <code>{item.srNo || '-'}</code>
                    </td>
                    <td>{item.brandModel || '-'}</td>
                    <td>
                      <strong style={{ color: '#0284c7' }}>{item.ttNumber || '-'}</strong>
                    </td>
                    <td style={{ maxWidth: '220px', fontSize: '12px' }}>{item.details || '-'}</td>
                    <td style={{ fontWeight: '800', color: '#059669' }}>
                      {Number(item.amount || 0) > 0 ? `₹ ${Number(item.amount).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td>
                      <span
                        className={
                          item.status === 'Passed'
                            ? styles.badgePassed
                            : item.status === 'Rejected'
                              ? styles.rejectBtn
                              : styles.badgePending
                        }
                      >
                        {item.status || 'Pending Passing'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {(item.status || 'Pending Passing') === 'Pending Passing' ? (
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className={styles.passBtn}
                            disabled={passingId === item.id}
                            onClick={() => handleApproveAssetPassing(item, moduleType)}
                          >
                            {passingId === item.id ? <ButtonSpinner size={13} /> : <Check size={13} />}
                            <span>Pass</span>
                          </button>
                          <button
                            type="button"
                            className={styles.rejectBtn}
                            disabled={passingId === item.id}
                            onClick={() => handleRejectAssetPassing(item, moduleType)}
                          >
                            <X size={13} />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '12px', color: item.status === 'Passed' ? '#16a34a' : '#dc2626', fontWeight: '700' }}>
                          {item.status === 'Passed' ? 'Passed' : 'Rejected'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {/* Tabs */}
      <div className={styles.tabsBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'garage' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('garage')}
        >
          <Wrench size={15} />
          <span>1. Garage Bills</span>
          {pendingGarage.length > 0 && <span className={styles.tabBadge}>{pendingGarage.length}</span>}
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'spare' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('spare')}
        >
          <Store size={15} />
          <span>2. Spare Parts Bills</span>
          {pendingSpare.length > 0 && <span className={styles.tabBadge}>{pendingSpare.length}</span>}
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'pump' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('pump')}
        >
          <Fuel size={15} />
          <span>3. Petrol Pump Fuel</span>
          {pendingPump.length > 0 && <span className={styles.tabBadge}>{pendingPump.length}</span>}
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'tyre' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('tyre')}
        >
          <CircleDot size={15} />
          <span>4. Tyre Changes</span>
          {pendingTyre.length > 0 && <span className={styles.tabBadge}>{pendingTyre.length}</span>}
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'battery' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('battery')}
        >
          <BatteryCharging size={15} />
          <span>5. Battery Changes</span>
          {pendingBattery.length > 0 && <span className={styles.tabBadge}>{pendingBattery.length}</span>}
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'pump-price' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('pump-price')}
        >
          <Fuel size={15} />
          <span>6. Pump Price Change</span>
          {priceRevisions.filter((r) => r.status === 'Pending Admin Approval').length > 0 && (
            <span className={styles.tabBadge}>
              {priceRevisions.filter((r) => r.status === 'Pending Admin Approval').length}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'kyc' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('kyc')}
        >
          <Check size={15} />
          <span>7. KYC Updates</span>
          {kycRequests.filter((k) => k.status !== 'Passed').length > 0 && (
            <span className={styles.tabBadge}>
              {kycRequests.filter((k) => k.status !== 'Passed').length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: GARAGE REPAIR BILLS */}
      {activeTab === 'garage' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <strong>Garage Workshop Repair Bills ({garageJobs.length} Submissions)</strong>
            <DateRangeFilter
              fromDate={passingFromDate}
              toDate={passingToDate}
              onFromChange={setPassingFromDate}
              onToChange={setPassingToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Bill / Invoice #</th>
                  <th>Workshop Name</th>
                  <th>Vehicle TT</th>
                  <th>Date</th>
                  <th>Description / Jobs</th>
                  <th>Claimed Amount (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Client Passing</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <TableLoaderRow colSpan={8} message="Loading garage repair bills..." />
                ) : garageJobs.filter((job) => isDateInRange(job.date || job.entryDate || job.createdAt, passingFromDate, passingToDate)).length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No garage repair bills submitted matching selected date range.
                    </td>
                  </tr>
                ) : (
                  garageJobs
                    .filter((job) => isDateInRange(job.date || job.entryDate || job.createdAt, passingFromDate, passingToDate))
                    .map((job) => (
                      <tr key={job.id}>
                        <td>
                          <strong style={{ color: '#d97706' }}>{job.billNo || job.jobCardNo || job.id}</strong>
                        </td>
                        <td>{job.garageName || 'Workshop'}</td>
                        <td>
                          <strong style={{ color: '#0284c7' }}>{job.ttNumber}</strong>
                        </td>
                        <td>{job.date || job.entryDate || '-'}</td>
                        <td>
                          <div style={{ maxWidth: '240px', fontSize: '12px' }}>
                            {job.description || job.workDone || 'Mechanical repair work'}
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: '#059669', fontSize: '13.5px' }}>
                            ₹ {Number(job.amount || job.totalAmount || 0).toLocaleString('en-IN')}
                          </strong>
                        </td>
                        <td>
                          <span className={job.status === 'Passed by Admin' || job.status === 'Paid' ? styles.badgePassed : styles.badgePending}>
                            {job.status || 'Pending Passing'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {job.status !== 'Passed by Admin' && job.status !== 'Paid' ? (
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                              <button
                                type="button"
                                className={styles.passBtn}
                                disabled={passingId === job.id}
                                onClick={() => handlePassGarageBill(job)}
                              >
                                {passingId === job.id ? <ButtonSpinner size={13} /> : <Check size={13} />}
                                <span>{passingId === job.id ? 'Passing...' : 'Pass & Confirm'}</span>
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: '700' }}>Passed to Ledger</span>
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

      {/* TAB 2: SPARE PARTS BILLS */}
      {activeTab === 'spare' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <strong>Spare Parts Store Invoices ({spareSales.length} Invoices)</strong>
            <DateRangeFilter
              fromDate={passingFromDate}
              toDate={passingToDate}
              onFromChange={setPassingFromDate}
              onToChange={setPassingToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Store Invoice #</th>
                  <th>Store Name</th>
                  <th>Vehicle TT</th>
                  <th>Date</th>
                  <th>Supplied Parts</th>
                  <th>Total Claimed (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Client Passing</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <TableLoaderRow colSpan={8} message="Loading spare parts invoices..." />
                ) : spareSales.filter((sale) => isDateInRange(sale.date || sale.createdAt, passingFromDate, passingToDate)).length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No spare parts invoices found matching selected date range.
                    </td>
                  </tr>
                ) : (
                  spareSales
                    .filter((sale) => isDateInRange(sale.date || sale.createdAt, passingFromDate, passingToDate))
                    .map((sale) => (
                      <tr key={sale.id}>
                        <td>
                          <strong style={{ color: '#4f46e5' }}>{sale.billNo || sale.slipNo || sale.id}</strong>
                        </td>
                        <td>{sale.vendorName || 'Spare Store'}</td>
                        <td>
                          <strong style={{ color: '#0284c7' }}>{sale.ttNumber}</strong>
                        </td>
                        <td>{sale.date || '-'}</td>
                        <td>
                          <div style={{ maxWidth: '240px', fontSize: '12px' }}>
                            {sale.items && sale.items.length > 1
                              ? `${sale.items.length} parts: ${sale.items.map((i) => i.partName).join(', ')}`
                              : sale.description || 'Spare parts supply'}
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: '#059669', fontSize: '13.5px' }}>
                            ₹ {Number(sale.amount || sale.totalAmount || 0).toLocaleString('en-IN')}
                          </strong>
                        </td>
                        <td>
                          <span className={sale.status === 'Passed by Admin' || sale.status === 'Paid' ? styles.badgePassed : styles.badgePending}>
                            {sale.status || 'Pending Passing'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {sale.status !== 'Passed by Admin' && sale.status !== 'Paid' ? (
                            <button
                              type="button"
                              className={styles.passBtn}
                              disabled={passingId === sale.id}
                              onClick={() => handlePassSpareBill(sale)}
                            >
                              {passingId === sale.id ? <ButtonSpinner size={13} /> : <Check size={13} />}
                              <span>{passingId === sale.id ? 'Passing...' : 'Pass & Confirm'}</span>
                            </button>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: '700' }}>Passed to Ledger</span>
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

      {/* TAB 3: PETROL PUMP FUEL */}
      {activeTab === 'pump' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderBar} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <strong>Petrol Pump Fuel Entries (Pump Accept &rarr; Client Passing &rarr; Ledger)</strong>
            <DateRangeFilter
              fromDate={passingFromDate}
              toDate={passingToDate}
              onFromChange={setPassingFromDate}
              onToChange={setPassingToDate}
            />
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Request #</th>
                  <th>Date</th>
                  <th>Petrol Pump</th>
                  <th>Vehicle TT</th>
                  <th>HSD Litres</th>
                  <th>PPU (₹/L)</th>
                  <th>Total (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Client Passing</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <TableLoaderRow colSpan={9} message="Loading petrol pump fuel entries..." />
                ) : pumpRequests.filter((p) => isDateInRange(p.date || p.createdAt, passingFromDate, passingToDate)).length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No petrol pump fuel requests found.
                    </td>
                  </tr>
                ) : (
                  pumpRequests
                    .filter((p) => isDateInRange(p.date || p.createdAt, passingFromDate, passingToDate))
                    .map((p) => {
                      const isPassed = p.adminPassed || p.status === 'Passed';
                      const isAwaitingPump = !p.vendorConfirmed && p.status === 'Awaiting confirmation';
                      return (
                        <tr key={p.id}>
                          <td>
                            <strong style={{ color: '#0284c7' }}>{p.requestNo || p.id}</strong>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>{p.date || p.createdAt?.slice(0, 10)}</td>
                          <td>{p.pumpName || 'Petrol Pump'}</td>
                          <td>
                            <strong>{p.ttNumber}</strong>
                          </td>
                          <td>{p.actualLitres || p.requestedHsd || 0} L</td>
                          <td>₹ {Number(p.ppuDiesel || 0).toFixed(2)}</td>
                          <td style={{ fontWeight: '800', color: '#059669' }}>
                            ₹ {Number(p.totalBill || 0).toLocaleString('en-IN')}
                          </td>
                          <td>
                            <span className={isPassed ? styles.badgePassed : styles.badgePending}>
                              {p.status || 'Awaiting confirmation'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {isPassed ? (
                              <span style={{ color: '#16a34a', fontWeight: '700' }}>Passed to Ledger</span>
                            ) : isAwaitingPump ? (
                              <span style={{ fontSize: '12px', color: '#d97706', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Clock size={12} /> Awaiting Pump OK
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={styles.passBtn}
                                disabled={passingId === p.id}
                                onClick={() => handlePassPumpRequest(p)}
                              >
                                {passingId === p.id ? <ButtonSpinner size={13} /> : <Check size={13} />}
                                <span>{passingId === p.id ? 'Passing...' : 'Pass & Post to Ledger'}</span>
                              </button>
                            )}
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

      {/* TAB 4: TYRE CHANGES */}
      {activeTab === 'tyre' && renderAssetTable(tyreRequests, 'Tyre')}

      {/* TAB 5: BATTERY CHANGES */}
      {activeTab === 'battery' && renderAssetTable(batteryRequests, 'Battery')}

      {/* TAB 6: PETROL PUMP PRICE CHANGE APPROVAL DESK (PAGE 12) */}
      {activeTab === 'pump-price' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeader}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
                Petrol Pump Price Change Alert &amp; Approval Desk (Page 12)
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Pump vendor submits new price &bull; Old price retained in history &bull; Admin approves new rate
              </span>
            </div>
          </div>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Vendor / Pump Name</th>
                  <th>Previous Diesel (₹)</th>
                  <th>New Diesel (₹)</th>
                  <th>Previous Urea (₹)</th>
                  <th>New Urea (₹)</th>
                  <th>Changed By</th>
                  <th>Change Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {priceRevisions.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No petrol pump price revision requests found.
                    </td>
                  </tr>
                ) : (
                  priceRevisions.map((rev) => (
                    <tr key={rev.id}>
                      <td style={{ fontWeight: 700 }}>{rev.vendor || rev.pumpName}</td>
                      <td>₹ {Number(rev.prevDiesel || 0).toFixed(2)}</td>
                      <td style={{ fontWeight: 800, color: '#0284c7' }}>₹ {Number(rev.newDiesel || 0).toFixed(2)}</td>
                      <td>₹ {Number(rev.prevUrea || 0).toFixed(2)}</td>
                      <td style={{ fontWeight: 800, color: '#0284c7' }}>₹ {Number(rev.newUrea || 0).toFixed(2)}</td>
                      <td style={{ fontSize: '12px' }}>{rev.changedBy || '-'}</td>
                      <td style={{ fontSize: '12px' }}>{rev.changeDate || '-'}</td>
                      <td>{rev.status}</td>
                      <td>
                        {rev.status === 'Pending Admin Approval' ? (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className={styles.passBtn}
                              onClick={async () => {
                                await pumpService.approvePriceRevision(rev.id, currentUser?.name || 'Super Admin');
                                await loadAllPending();
                              }}
                            >
                              <Check size={13} />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await pumpService.rejectPriceRevision(rev.id, currentUser?.name || 'Super Admin');
                                await loadAllPending();
                              }}
                              style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', padding: '5px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Archived</span>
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

      {/* TAB 7: KYC UPDATES */}
      {activeTab === 'kyc' && (
        <div className={styles.tableCard}>
          <div className={styles.tableHeader}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
                Vendor &amp; Workshop KYC Update Passing
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                All KYC profile updates require SuperAdmin Passing approval
              </span>
            </div>
          </div>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Vendor / Workshop</th>
                  <th>Portal Type</th>
                  <th>Description</th>
                  <th>Requested By</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {kycRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No KYC update requests pending.
                    </td>
                  </tr>
                ) : (
                  kycRequests.map((k) => (
                    <tr key={k.id}>
                      <td style={{ fontWeight: 700 }}>{k.vendorName || '-'}</td>
                      <td style={{ textTransform: 'uppercase', fontSize: '11.5px', fontWeight: 700 }}>{k.portalType || 'kyc'}</td>
                      <td style={{ fontSize: '12px' }}>{k.description || 'KYC Profile Updated'}</td>
                      <td style={{ fontSize: '12px' }}>{k.requestedBy || '-'}</td>
                      <td>{k.status}</td>
                      <td>
                        {k.status !== 'Passed' ? (
                          <button
                            type="button"
                            className={styles.passBtn}
                            onClick={async () => {
                              const approvalData = {
                                status: 'Verified',
                                adminSuggestions: '',
                                verifiedBy: currentUser?.name || 'Super Administrator'
                              };
                              if (k.portalType === 'garage' && k.referenceId) {
                                await garageService.verifyGarageProfile(k.referenceId, approvalData).catch(() => {});
                              } else if (k.referenceId) {
                                await spareService.verifySpareProfile(k.referenceId, approvalData).catch(() => {});
                              }
                              await passingService.passRequest(k.id, currentUser?.name || 'Super Admin');
                              await loadAllPending();
                            }}
                          >
                            <Check size={13} />
                            <span>Pass KYC</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: '11.5px', color: '#16a34a', fontWeight: 700 }}>Passed</span>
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
    </div>
  );
};
