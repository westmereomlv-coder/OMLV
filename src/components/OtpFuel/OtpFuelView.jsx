import React, { useState, useEffect, useMemo } from 'react';
import styles from './OtpFuelViews.module.css';
import { otpFuelService } from '../../services/otpFuelService';
import { companyService } from '../../services/companyService';
import { ttService } from '../../services/ttService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Fuel,
  Plus,
  Search,
  RefreshCw,
  CreditCard,
  Truck,
  Edit2,
  Trash2,
  X,
  KeyRound,
  Wallet,
  Building2,
  Droplet
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

const formatCleanCalc = (num) => {
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(Number(num.toFixed(2)));
};

export const OtpFuelView = ({ currentUser }) => {
  const [entries, setEntries] = useState([]);
  const [cards, setCards] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [subCompanies, setSubCompanies] = useState([]);
  const [tts, setTts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCardFilter, setSelectedCardFilter] = useState('ALL');
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().slice(0, 10),
    company: '',
    subCompany: '',
    ttNumber: '',
    cardId: '',
    amount: '',
    ppu: '',
    litre: '',
    pumpName: '',
    remarks: ''
  });
  // Tracks last 2 user-edited fields among ['amount', 'ppu', 'litre'] so the 3rd auto-calculates cleanly
  const [editedOrder, setEditedOrder] = useState([]);
  const [autoField, setAutoField] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [entryList, cardList, compList, subList, ttList] = await Promise.all([
        otpFuelService.listOtpFuelEntries(),
        otpFuelService.listCards(),
        companyService.listCompanies().catch(() => []),
        companyService.listSubCompanies().catch(() => []),
        ttService.listTTs({}, false).catch(() => [])
      ]);
      setEntries(entryList || []);
      setCards(cardList || []);
      setCompanies(compList || []);
      setSubCompanies(subList || []);
      setTts((ttList || []).filter((t) => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap'));
    } catch (err) {
      console.error('OTP Fuel load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getSubCompaniesForComp = (compName) => {
    if (!compName) return subCompanies;
    const norm = String(compName).trim().toUpperCase();
    const matchedComp = companies.find(
      (c) => [c.name, c.id, c.code].some((v) => v && String(v).trim().toUpperCase() === norm)
    );
    return subCompanies.filter(
      (s) =>
        (matchedComp && s.companyId === matchedComp.id) ||
        String(s.companyName || '').trim().toUpperCase() === norm ||
        String(s.companyId || '').trim().toUpperCase() === norm
    );
  };

  const getTTsForCompanySub = (compName, subName) => {
    const normComp = String(compName || '').trim().toUpperCase();
    const normSub = String(subName || '').trim().toUpperCase();
    const matchedComp = companies.find(
      (c) => [c.name, c.id, c.code].some((v) => v && String(v).trim().toUpperCase() === normComp)
    );
    const compTokens = Array.from(
      new Set([normComp, matchedComp?.id, matchedComp?.name, matchedComp?.code].filter(Boolean).map((v) => String(v).trim().toUpperCase()))
    );

    return tts.filter((t) => {
      if (normComp) {
        const ttComp = [t.companyName, t.companyId, t.companyCode, t.company]
          .filter(Boolean)
          .map((v) => String(v).trim().toUpperCase());
        if (!ttComp.some((v) => compTokens.includes(v))) return false;
      }
      if (normSub) {
        const ttSub = [t.subCompanyName, t.subCompanyId, t.subCompanyCode, t.subCompany]
          .filter(Boolean)
          .map((v) => String(v).trim().toUpperCase());
        if (!ttSub.includes(normSub)) return false;
      }
      return true;
    });
  };

  const modalSubCompanies = getSubCompaniesForComp(formData.company);

  const matchedModalTTs = getTTsForCompanySub(formData.company, formData.subCompany);
  const modalTTs = matchedModalTTs.length > 0 ? matchedModalTTs : tts;

  const cardMap = useMemo(() => {
    const map = {};
    cards.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [cards]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedCardFilter !== 'ALL' && e.cardId !== selectedCardFilter) return false;
      if (selectedCompanyFilter !== 'ALL' && String(e.company || '').toUpperCase() !== selectedCompanyFilter.toUpperCase()) return false;
      if (!isDateInRange(e.date || e.createdAt, fromDate, toDate)) return false;
      if (q) {
        const hay = `${e.ttNumber} ${e.company} ${e.subCompany} ${e.cardName} ${e.cardNumber} ${e.driverName} ${e.otpCode} ${e.pumpName} ${e.remarks}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedCardFilter, selectedCompanyFilter, fromDate, toDate, searchTerm]);

  const stats = useMemo(() => {
    const totalLitres = Number(filteredEntries.reduce((s, e) => s + Number(e.litres || 0), 0).toFixed(2));
    const totalAmount = Number(filteredEntries.reduce((s, e) => s + Number(e.amount || 0), 0).toFixed(2));
    const avgPpu = totalLitres > 0 ? Number((totalAmount / totalLitres).toFixed(2)) : 0;
    return {
      count: filteredEntries.length,
      totalLitres,
      totalAmount,
      avgPpu
    };
  }, [filteredEntries]);

  const activeCards = useMemo(() => cards.filter((c) => c.status !== 'Blocked'), [cards]);

  const openAddModal = () => {
    setEditingEntry(null);
    const defaultComp = companies[0]?.name || '';
    const defaultSubs = getSubCompaniesForComp(defaultComp);
    const defaultSub = defaultSubs[0]?.name || '';
    const matchedTTs = getTTsForCompanySub(defaultComp, defaultSub);
    const defaultTT = matchedTTs[0] || tts[0] || null;
    const defaultCard = activeCards[0] || cards[0] || null;

    setFormData({
      date: new Date().toISOString().slice(0, 10),
      company: defaultComp,
      subCompany: defaultSub,
      ttNumber: defaultTT?.ttNumber || '',
      cardId: defaultCard?.id || '',
      amount: '',
      ppu: '',
      litre: '',
      pumpName: '',
      remarks: ''
    });
    setEditedOrder([]);
    setAutoField(null);
    setIsModalOpen(true);
  };

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setFormData({
      date: entry.date || new Date().toISOString().slice(0, 10),
      company: entry.company || '',
      subCompany: entry.subCompany || '',
      ttNumber: entry.ttNumber || '',
      cardId: entry.cardId || '',
      amount: String(entry.amount || ''),
      ppu: String(entry.ppu || ''),
      litre: String(entry.litres || ''),
      pumpName: entry.pumpName || '',
      remarks: entry.remarks || ''
    });
    setEditedOrder(['amount', 'ppu']);
    setAutoField('litre');
    setIsModalOpen(true);
  };

  const handleModalCompanyChange = (nextComp) => {
    const subs = getSubCompaniesForComp(nextComp);
    const nextSub = subs[0]?.name || '';
    const matchingTTs = getTTsForCompanySub(nextComp, nextSub);
    const firstTT = matchingTTs[0] || null;
    setFormData((prev) => ({
      ...prev,
      company: nextComp,
      subCompany: nextSub,
      ttNumber: firstTT ? firstTT.ttNumber : ''
    }));
  };

  const handleModalSubCompanyChange = (nextSub) => {
    const matchingTTs = getTTsForCompanySub(formData.company, nextSub);
    const firstTT = matchingTTs[0] || null;
    setFormData((prev) => ({
      ...prev,
      subCompany: nextSub,
      ttNumber: firstTT ? firstTT.ttNumber : prev.ttNumber
    }));
  };

  const handleModalTTChange = (ttNo) => {
    const matched = tts.find((t) => (t.ttNumber || '').toUpperCase() === (ttNo || '').toUpperCase());
    setFormData((prev) => ({
      ...prev,
      ttNumber: ttNo,
      company: prev.company || matched?.companyName || '',
      subCompany: prev.subCompany || matched?.subCompanyName || ''
    }));
  };

  /**
   * 3-Way Auto-Calculation Engine (Amount, PPU, Litre):
   * - Amount + PPU -> calculates Litre
   * - Amount + Litre -> calculates PPU
   * - Litre + PPU -> calculates Amount
   */
  const handleTripletChange = (field, rawInput) => {
    const clean = sanitizeNumericInput(rawInput);
    const nextForm = { ...formData, [field]: clean };

    if (clean === '') {
      const remaining = editedOrder.filter((f) => f !== field);
      setEditedOrder(remaining);
      setAutoField(null);
      setFormData(nextForm);
      return;
    }

    const prevWithoutCurrent = editedOrder.filter((f) => f !== field);
    let partner = prevWithoutCurrent[prevWithoutCurrent.length - 1] || null;

    if (!partner) {
      // Fallback: pick whichever other field already holds a positive numeric value (excluding previous autoField if possible)
      const candidates = ['amount', 'ppu', 'litre'].filter(
        (f) => f !== field && Number(nextForm[f]) > 0
      );
      partner = candidates.find((c) => c !== autoField) || candidates[0] || null;
    }

    const nextOrder = partner ? [partner, field] : [field];
    setEditedOrder(nextOrder);

    if (nextOrder.length === 2) {
      const target = ['amount', 'ppu', 'litre'].find((f) => !nextOrder.includes(f));
      const amtNum = Number(nextForm.amount);
      const ppuNum = Number(nextForm.ppu);
      const litNum = Number(nextForm.litre);

      if (target === 'litre' && amtNum > 0 && ppuNum > 0) {
        nextForm.litre = formatCleanCalc(amtNum / ppuNum);
        setAutoField('litre');
      } else if (target === 'ppu' && amtNum > 0 && litNum > 0) {
        nextForm.ppu = formatCleanCalc(amtNum / litNum);
        setAutoField('ppu');
      } else if (target === 'amount' && litNum > 0 && ppuNum > 0) {
        nextForm.amount = formatCleanCalc(litNum * ppuNum);
        setAutoField('amount');
      } else {
        setAutoField(null);
      }
    } else {
      setAutoField(null);
    }

    setFormData(nextForm);
  };

  const handleSubmitEntry = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        date: formData.date,
        company: formData.company,
        subCompany: formData.subCompany,
        ttNumber: formData.ttNumber,
        cardId: formData.cardId,
        amount: Number(formData.amount || 0),
        ppu: Number(formData.ppu || 0),
        litres: Number(formData.litre || 0),
        pumpName: formData.pumpName,
        remarks: formData.remarks,
        createdBy: currentUser?.name || currentUser?.userId || 'Admin'
      };

      if (editingEntry) {
        await otpFuelService.updateOtpFuelEntry(editingEntry.id, payload);
      } else {
        await otpFuelService.createOtpFuelEntry(payload);
      }

      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save OTP Fuel entry');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = async (entry) => {
    if (!window.confirm(`Delete OTP Fuel entry for ${entry.ttNumber} (₹${Number(entry.amount).toLocaleString('en-IN')})? Card balance will be refunded.`)) return;
    try {
      await otpFuelService.deleteOtpFuelEntry(entry.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete OTP Fuel entry');
    }
  };

  const selectedModalCard = formData.cardId ? cardMap[formData.cardId] || null : null;
  const effectiveAvailableBalance = useMemo(() => {
    if (!selectedModalCard) return 0;
    const baseBal = Number(selectedModalCard.balance || 0);
    if (editingEntry && editingEntry.cardId === selectedModalCard.id) {
      return Number((baseBal + Number(editingEntry.amount || 0)).toFixed(2));
    }
    return baseBal;
  }, [selectedModalCard, editingEntry]);

  const projectedAfterEntry = Number(
    (effectiveAvailableBalance - Number(formData.amount || 0)).toFixed(2)
  );

  return (
    <div className={styles.otpPage}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={openAddModal}>
          <Plus size={15} />
          <span>Add OTP Fuel Entry</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="OTP Fuel — Summary & Card Balances"
        subtitle="Live card master balances & fuel spend KPIs"
        width="min(560px, 94vw)"
      >
      {/* Live Card Master Wallets Strip */}
      {cards.length > 0 && (
        <div>
          <div style={{ fontSize: '11.5px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
            Card Master Live Balances (Click Card to Filter)
          </div>
          <div className={styles.walletStrip}>
            <button
              type="button"
              className={`${styles.walletPillCard} ${selectedCardFilter === 'ALL' ? styles.walletPillActive : ''}`}
              onClick={() => setSelectedCardFilter('ALL')}
            >
              <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-secondary)' }}>ALL FUEL CARDS</span>
              <strong style={{ fontSize: '16px', color: '#0f766e' }}>
                ₹ {cards.reduce((s, c) => s + Number(c.balance || 0), 0).toLocaleString('en-IN')}
              </strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{cards.length} Card(s) in Card Master</span>
            </button>

            {cards.map((c) => {
              const isSelected = selectedCardFilter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`${styles.walletPillCard} ${isSelected ? styles.walletPillActive : ''}`}
                  onClick={() => setSelectedCardFilter(isSelected ? 'ALL' : c.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-primary)' }}>{c.cardName}</span>
                    <CreditCard size={13} color="#0284c7" />
                  </div>
                  <strong style={{ fontSize: '16px', color: Number(c.balance) >= 0 ? '#059669' : '#dc2626' }}>
                    ₹ {Number(c.balance || 0).toLocaleString('en-IN')}
                  </strong>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                    {c.cardNumber}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>OTP Fuel Entries</div>
            <div className={styles.kpiValue}>{stats.count}</div>
            <div className={styles.kpiSub}>Filtered card transactions</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <KeyRound size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Litres Filled</div>
            <div className={styles.kpiValue}>{stats.totalLitres.toLocaleString('en-IN')} L</div>
            <div className={styles.kpiSub}>Diesel via OTP cards</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <Droplet size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total OTP Fuel Spend</div>
            <div className={styles.kpiValue}>₹ {stats.totalAmount.toLocaleString('en-IN')}</div>
            <div className={styles.kpiSub}>Deducted from Card Balances</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <Wallet size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Average PPU Rate</div>
            <div className={styles.kpiValue}>₹ {stats.avgPpu.toFixed(2)} / L</div>
            <div className={styles.kpiSub}>Weighted fuel rate</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <Fuel size={20} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Filters Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.searchWrap}>
          <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search TT No, Company, Card, Pump, Remarks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <select
            className={styles.fieldInput}
            style={{ width: 'auto', minWidth: '155px' }}
            value={selectedCompanyFilter}
            onChange={(e) => setSelectedCompanyFilter(e.target.value)}
          >
            <option value="ALL">All Companies</option>
            {companies.map((c) => (
              <option key={c.id || c.name} value={c.name}>{c.name}</option>
            ))}
          </select>

          <DateRangeFilter
            fromDate={fromDate}
            toDate={toDate}
            onFromChange={setFromDate}
            onToChange={setToDate}
            onClear={() => {
              setFromDate('');
              setToDate('');
            }}
          />

          <button type="button" className={styles.secondaryBtn} onClick={loadData}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Card-Style Grid of OTP Fuel Entries */}
      {isLoading ? (
        <div className={styles.toolbarCard} style={{ justifyContent: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          Loading OTP Fuel Entries...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className={styles.toolbarCard} style={{ flexDirection: 'column', padding: '44px 20px', textAlign: 'center' }}>
          <Fuel size={36} color="#059669" />
          <div style={{ fontSize: '16px', fontWeight: '800' }}>No OTP Fuel Entries Yet</div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '420px' }}>
            Click <strong>Add OTP Fuel Entry</strong> above to log diesel filled via Card Master with automatic Litre / PPU calculation.
          </div>
          <button type="button" className={styles.submitBtn} onClick={openAddModal}>
            + Add OTP Fuel Entry
          </button>
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {filteredEntries.map((entry) => (
            <div key={entry.id} className={styles.fuelEntryCard}>
              {/* Header */}
              <div className={styles.entryCardHeader}>
                <div>
                  <span className={styles.ttPill}>
                    <Truck size={13} />
                    <span>{entry.ttNumber}</span>
                  </span>
                  <div style={{ fontSize: '12px', fontWeight: '700', marginTop: '6px', color: 'var(--text-primary)' }}>
                    <Building2 size={12} style={{ verticalAlign: 'middle', marginRight: '4px', color: '#0284c7' }} />
                    {entry.company || 'Unassigned'}
                    {entry.subCompany ? ` • ${entry.subCompany}` : ''}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--text-primary)' }}>{entry.date}</div>
                </div>
              </div>

              {/* Amount / PPU / Litre Figures */}
              <div className={styles.fuelFiguresGrid}>
                <div className={styles.figureBox}>
                  <div className={styles.figureLabel}>Litre Filled</div>
                  <div className={styles.figureVal} style={{ color: '#0284c7' }}>
                    {Number(entry.litres || 0)} L
                  </div>
                </div>
                <div className={styles.figureBox}>
                  <div className={styles.figureLabel}>PPU Rate</div>
                  <div className={styles.figureVal}>
                    ₹ {Number(entry.ppu || 0).toFixed(2)}
                  </div>
                </div>
                <div className={styles.figureBox}>
                  <div className={styles.figureLabel}>Amount (₹)</div>
                  <div className={styles.figureVal} style={{ color: '#059669' }}>
                    ₹ {Number(entry.amount || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Card Balance Deduction Strip */}
              <div className={styles.cardDeductionStrip}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CreditCard size={14} />
                  <strong>{entry.cardName}</strong>
                  <span style={{ opacity: 0.78, fontSize: '11px' }}>({entry.cardNumber})</span>
                </div>
                {entry.cardBalanceAfter !== undefined && (
                  <span style={{ fontWeight: '800' }}>
                    Bal: ₹{Number(entry.cardBalanceBefore || 0).toLocaleString('en-IN')} → ₹{Number(entry.cardBalanceAfter || 0).toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              {(entry.pumpName || entry.remarks) && (
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  {entry.pumpName ? <strong>{entry.pumpName}</strong> : null}
                  {entry.pumpName && entry.remarks ? ' • ' : ''}
                  {entry.remarks}
                </div>
              )}

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '10px' }}>
                <button type="button" className={styles.secondaryBtn} onClick={() => openEditModal(entry)}>
                  <Edit2 size={12} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{ color: '#dc2626' }}
                  onClick={() => handleDeleteEntry(entry)}
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit OTP Fuel Entry Modal */}
      {isModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>
                  {editingEntry ? 'Edit OTP Fuel Entry' : 'Add OTP Fuel Entry'}
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Enter any 2 of Amount, PPU, or Litre — the 3rd calculates automatically
                </div>
              </div>
              <button type="button" className={styles.secondaryBtn} onClick={() => setIsModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitEntry}>
              <div className={styles.modalBody}>
                {/* Step 1: Company & Sub-Company Dropdowns (above TT No.) */}
                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Company *</label>
                    <select
                      className={styles.fieldInput}
                      value={formData.company}
                      onChange={(e) => handleModalCompanyChange(e.target.value)}
                      required
                    >
                      <option value="">-- Select Company --</option>
                      {companies.map((c) => (
                        <option key={c.id || c.name} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Sub-Company</label>
                    <select
                      className={styles.fieldInput}
                      value={formData.subCompany}
                      onChange={(e) => handleModalSubCompanyChange(e.target.value)}
                    >
                      <option value="">-- Select Sub-Company --</option>
                      {modalSubCompanies.map((s) => (
                        <option key={s.id || s.name} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Step 2: TT No. & Date */}
                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>TT No. (Vehicle) *</label>
                    <select
                      className={styles.fieldInput}
                      value={formData.ttNumber}
                      onChange={(e) => handleModalTTChange(e.target.value)}
                      required
                    >
                      <option value="">-- Select TT No. ({modalTTs.length}) --</option>
                      {modalTTs.map((t) => (
                        <option key={t.id || t.ttNumber} value={t.ttNumber}>
                          {t.ttNumber}{t.subCompanyName ? ` • ${t.subCompanyName}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Fuel Fill Date *</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={formData.date}
                      onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                {/* Step 3: Select Card (Shows Balance per Card from Card Master) */}
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Select Card (From Card Master) *</label>
                  <select
                    className={styles.fieldInput}
                    value={formData.cardId}
                    onChange={(e) => setFormData((prev) => ({ ...prev, cardId: e.target.value }))}
                    required
                  >
                    <option value="">-- Select OTP Fuel Card --</option>
                    {activeCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.cardName} ({c.cardNumber}) — Balance: ₹ {Number(c.balance || 0).toLocaleString('en-IN')}
                      </option>
                    ))}
                  </select>
                  {cards.length === 0 && (
                    <span style={{ fontSize: '11.5px', color: '#dc2626' }}>
                      No cards found in Card Master. Please add &amp; recharge a card in OTP &rarr; Card Master first.
                    </span>
                  )}
                </div>

                {/* Step 4: Amount, PPU & Litre 3-Way Smart Auto-Calculator */}
                <div className={styles.formGrid3}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>
                      <span>Amount (₹) *</span>
                      {autoField === 'amount' && <span className={styles.autoBadge}>Auto</span>}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={styles.fieldInput}
                      placeholder="e.g. 9000"
                      value={formData.amount}
                      onChange={(e) => handleTripletChange('amount', e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>
                      <span>PPU (₹ / Litre) *</span>
                      {autoField === 'ppu' && <span className={styles.autoBadge}>Auto</span>}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={styles.fieldInput}
                      placeholder="e.g. 90"
                      value={formData.ppu}
                      onChange={(e) => handleTripletChange('ppu', e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>
                      <span>Litre (L) *</span>
                      {autoField === 'litre' && <span className={styles.autoBadge}>Auto</span>}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={styles.fieldInput}
                      placeholder="e.g. 100"
                      value={formData.litre}
                      onChange={(e) => handleTripletChange('litre', e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Selected Card Live Balance Preview */}
                {selectedModalCard && (
                  <div className={`${styles.previewBox} ${projectedAfterEntry < 0 ? styles.warningBox : ''}`}>
                    <span>
                      <strong>{selectedModalCard.cardName}</strong> Available: <strong>₹ {effectiveAvailableBalance.toLocaleString('en-IN')}</strong>
                      {Number(formData.amount || 0) > 0 && ` − ₹ ${Number(formData.amount).toLocaleString('en-IN')}`}
                    </span>
                    <strong>
                      {projectedAfterEntry < 0
                        ? `⚠️ Balance After: −₹ ${Math.abs(projectedAfterEntry).toLocaleString('en-IN')}`
                        : `Balance After: ₹ ${projectedAfterEntry.toLocaleString('en-IN')}`}
                    </strong>
                  </div>
                )}

                {/* Optional Metadata */}
                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Petrol Pump / Station</label>
                    <input
                      type="text"
                      className={styles.fieldInput}
                      placeholder="Optional pump name"
                      value={formData.pumpName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, pumpName: e.target.value }))}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Remarks (Optional)</label>
                    <input
                      type="text"
                      className={styles.fieldInput}
                      placeholder="e.g. OTP fuel refill en route to depot"
                      value={formData.remarks}
                      onChange={(e) => setFormData((prev) => ({ ...prev, remarks: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSaving || activeCards.length === 0}>
                  {isSaving ? 'Saving...' : editingEntry ? 'Update OTP Fuel Entry' : 'Confirm & Deduct From Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
