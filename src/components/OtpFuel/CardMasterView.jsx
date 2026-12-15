import React, { useState, useEffect, useMemo } from 'react';
import styles from './OtpFuelViews.module.css';
import { otpFuelService } from '../../services/otpFuelService';
import { companyService } from '../../services/companyService';
import { ledgerService } from '../../services/ledgerService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import {
  CreditCard,
  Plus,
  Search,
  RefreshCw,
  Wallet,
  History,
  Edit2,
  Trash2,
  X,
  Building2,
  ArrowUpRight,
  Fuel
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

const CARD_THEMES = [
  styles.themeNavy,
  styles.themeEmerald,
  styles.themeTeal,
  styles.themePlum,
  styles.themeSlate
];

export const CardMasterView = ({ currentUser }) => {
  const [cards, setCards] = useState([]);
  const [recharges, setRecharges] = useState([]);
  const [otpEntries, setOtpEntries] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Add / Edit Card Modal
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [cardForm, setCardForm] = useState({
    cardNumber: '',
    cardName: '',
    issuer: 'BPCL SmartFleet',
    companyName: '',
    status: 'Active',
    notes: ''
  });
  const [isSavingCard, setIsSavingCard] = useState(false);

  // Recharge Modal (supports New Recharge & Edit existing Recharge)
  const [rechargeCard, setRechargeCard] = useState(null);
  const [editingRecharge, setEditingRecharge] = useState(null);
  const [rechargeForm, setRechargeForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    amount: '',
    bankAccountId: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    paymentMode: 'NEFT / RTGS',
    referenceNo: '',
    remarks: ''
  });
  const [isSavingRecharge, setIsSavingRecharge] = useState(false);

  // History Modal per Card
  const [historyCard, setHistoryCard] = useState(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [cardList, rchgList, entryList, compList, bankList] = await Promise.all([
        otpFuelService.listCards(),
        otpFuelService.listRecharges(),
        otpFuelService.listOtpFuelEntries(),
        companyService.listCompanies().catch(() => []),
        ledgerService.listCompanyAccounts().catch(() => [])
      ]);
      setCards(cardList || []);
      setRecharges(rchgList || []);
      setOtpEntries(entryList || []);
      setCompanies(compList || []);
      setBankAccounts(bankList || []);
    } catch (err) {
      console.error('Card Master load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredCards = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter((c) =>
      `${c.cardName} ${c.cardNumber} ${c.issuer} ${c.companyName} ${c.notes}`.toLowerCase().includes(q)
    );
  }, [cards, searchTerm]);

  const stats = useMemo(() => {
    const totalCards = cards.length;
    const totalBalance = Number(
      cards.reduce((s, c) => s + Number(c.balance || 0), 0).toFixed(2)
    );
    const totalRecharged = Number(
      cards.reduce((s, c) => s + Number(c.totalRecharged || 0), 0).toFixed(2)
    );
    const totalSpent = Number(
      cards.reduce((s, c) => s + Number(c.totalSpent || 0), 0).toFixed(2)
    );
    return { totalCards, totalBalance, totalRecharged, totalSpent };
  }, [cards]);

  const openAddCardModal = () => {
    setEditingCard(null);
    setCardForm({
      cardNumber: '',
      cardName: '',
      issuer: 'BPCL SmartFleet',
      companyName: '',
      status: 'Active',
      notes: ''
    });
    setIsCardModalOpen(true);
  };

  const openEditCardModal = (card) => {
    setEditingCard(card);
    setCardForm({
      cardNumber: card.cardNumber || '',
      cardName: card.cardName || '',
      issuer: card.issuer || 'Fleet Fuel Card',
      companyName: card.companyName || '',
      status: card.status || 'Active',
      notes: card.notes || ''
    });
    setIsCardModalOpen(true);
  };

  const handleSaveCard = async (e) => {
    e.preventDefault();
    setIsSavingCard(true);
    try {
      if (editingCard) {
        await otpFuelService.updateCard(editingCard.id, cardForm);
      } else {
        await otpFuelService.createCard({
          ...cardForm,
          createdBy: currentUser?.name || currentUser?.userId || 'Admin'
        });
      }
      setIsCardModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save card');
    } finally {
      setIsSavingCard(false);
    }
  };

  const handleDeleteCard = async (card) => {
    if (!window.confirm(`Delete card "${card.cardName} (${card.cardNumber})"?`)) return;
    try {
      await otpFuelService.deleteCard(card.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete card');
    }
  };

  const initRechargeFormFromBank = (bank = null) => ({
    date: new Date().toISOString().slice(0, 10),
    amount: '',
    bankAccountId: bank?.id || '',
    bankName: bank?.bankName || bank?.name || '',
    accountNumber: bank?.accountNumber || bank?.accountNo || '',
    ifscCode: bank?.ifscCode || bank?.ifsc || '',
    paymentMode: 'NEFT / RTGS',
    referenceNo: '',
    remarks: ''
  });

  const openRechargeModal = (card, rechargeToEdit = null) => {
    setRechargeCard(card);
    if (rechargeToEdit) {
      setEditingRecharge(rechargeToEdit);
      setRechargeForm({
        date: rechargeToEdit.date || new Date().toISOString().slice(0, 10),
        amount: String(rechargeToEdit.amount || ''),
        bankAccountId: rechargeToEdit.bankAccountId || '',
        bankName: rechargeToEdit.bankName || '',
        accountNumber: rechargeToEdit.accountNumber || '',
        ifscCode: rechargeToEdit.ifscCode || '',
        paymentMode: rechargeToEdit.paymentMode || 'NEFT / RTGS',
        referenceNo: rechargeToEdit.referenceNo || '',
        remarks: rechargeToEdit.remarks || ''
      });
    } else {
      setEditingRecharge(null);
      const firstBank = bankAccounts[0] || null;
      setRechargeForm(initRechargeFormFromBank(firstBank));
    }
  };

  const handleBankSelect = (bankId) => {
    if (!bankId || bankId === 'MANUAL') {
      setRechargeForm((prev) => ({
        ...prev,
        bankAccountId: '',
        bankName: bankId === 'MANUAL' ? '' : prev.bankName,
        accountNumber: bankId === 'MANUAL' ? '' : prev.accountNumber,
        ifscCode: bankId === 'MANUAL' ? '' : prev.ifscCode
      }));
      return;
    }
    const matched = bankAccounts.find((b) => b.id === bankId || b.accountNumber === bankId);
    if (matched) {
      setRechargeForm((prev) => ({
        ...prev,
        bankAccountId: matched.id || bankId,
        bankName: matched.bankName || matched.name || '',
        accountNumber: matched.accountNumber || matched.accountNo || '',
        ifscCode: matched.ifscCode || matched.ifsc || ''
      }));
    }
  };

  const handleSaveRecharge = async (e) => {
    e.preventDefault();
    if (!rechargeCard) return;
    setIsSavingRecharge(true);
    try {
      if (editingRecharge) {
        await otpFuelService.updateRecharge(editingRecharge.id, rechargeForm);
      } else {
        await otpFuelService.addRecharge({
          cardId: rechargeCard.id,
          ...rechargeForm,
          rechargedBy: currentUser?.name || currentUser?.userId || 'Admin'
        });
      }
      setEditingRecharge(null);
      setRechargeCard(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save recharge');
    } finally {
      setIsSavingRecharge(false);
    }
  };

  const handleDeleteRecharge = async (rchg) => {
    if (!window.confirm(`Delete recharge of ₹${Number(rchg.amount || 0).toLocaleString('en-IN')}? Card balance will adjust accordingly.`)) return;
    try {
      await otpFuelService.deleteRecharge(rchg.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete recharge');
    }
  };

  const cardRechargesForModal = useMemo(() => {
    if (!rechargeCard) return [];
    return recharges.filter((r) => r.cardId === rechargeCard.id);
  }, [recharges, rechargeCard]);

  const historyCardRecharges = useMemo(() => {
    if (!historyCard) return [];
    return recharges.filter((r) => r.cardId === historyCard.id);
  }, [recharges, historyCard]);

  const historyCardEntries = useMemo(() => {
    if (!historyCard) return [];
    return otpEntries.filter((e) => e.cardId === historyCard.id);
  }, [otpEntries, historyCard]);

  const rechargePreviewNewBalance = useMemo(() => {
    if (!rechargeCard) return 0;
    const curr = Number(rechargeCard.balance || 0);
    const amt = Number(rechargeForm.amount || 0);
    if (editingRecharge) {
      return Number((curr + (amt - Number(editingRecharge.amount || 0))).toFixed(2));
    }
    return Number((curr + amt).toFixed(2));
  }, [rechargeCard, rechargeForm.amount, editingRecharge]);

  return (
    <div className={styles.otpPage}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={openAddCardModal}>
          <Plus size={15} />
          <span>Add New Card</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="Card Master — Summary"
        subtitle="Fuel wallet balances, recharges & spend"
      >
      {/* KPI Strip */}
      <div className={styles.kpiGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Registered Cards</div>
            <div className={styles.kpiValue}>{stats.totalCards}</div>
            <div className={styles.kpiSub}>Fleet Wallet Cards</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <CreditCard size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Live Card Balance</div>
            <div className={styles.kpiValue}>₹ {stats.totalBalance.toLocaleString('en-IN')}</div>
            <div className={styles.kpiSub}>Available across all cards</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <Wallet size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Recharged</div>
            <div className={styles.kpiValue}>₹ {stats.totalRecharged.toLocaleString('en-IN')}</div>
            <div className={styles.kpiSub}>{recharges.length} recharge txn(s)</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <ArrowUpRight size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total OTP Fuel Used</div>
            <div className={styles.kpiValue}>₹ {stats.totalSpent.toLocaleString('en-IN')}</div>
            <div className={styles.kpiSub}>{otpEntries.length} fuel fill(s)</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#f3e8ff', color: '#7e22ce' }}>
            <Fuel size={20} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Search & Refresh Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.searchWrap}>
          <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search Card Name, Card Number, Issuer, Company..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button type="button" className={styles.secondaryBtn} onClick={loadData}>
          <RefreshCw size={14} />
          <span>Refresh Cards</span>
        </button>
      </div>

      {/* Visual Company-Style Card Grid (Not a List Table) */}
      {isLoading ? (
        <div className={styles.toolbarCard} style={{ justifyContent: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          Loading Fuel Cards &amp; Balances...
        </div>
      ) : filteredCards.length === 0 ? (
        <div className={styles.toolbarCard} style={{ flexDirection: 'column', padding: '44px 20px', textAlign: 'center' }}>
          <CreditCard size={36} color="#0284c7" />
          <div style={{ fontSize: '16px', fontWeight: '800' }}>No Fuel Cards Found</div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '420px' }}>
            Click <strong>Add New Card</strong> above to register your first OTP Fuel Card (starts with ₹0 balance ready for recharge).
          </div>
          <button type="button" className={styles.submitBtn} onClick={openAddCardModal}>
            + Add First Fuel Card
          </button>
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {filteredCards.map((card, idx) => {
            const cardRecharges = recharges.filter((r) => r.cardId === card.id);
            const cardEntries = otpEntries.filter((e) => e.cardId === card.id);
            const themeClass = CARD_THEMES[idx % CARD_THEMES.length];

            return (
              <div key={card.id} className={styles.fleetCardWrap}>
                {/* Upper Metallic Fleet Card Face */}
                <div className={`${styles.fleetCardFace} ${themeClass}`}>
                  <div className={styles.faceTopRow}>
                    <div className={styles.chipAndIssuer}>
                      <div className={styles.cardChip} />
                      <span className={styles.issuerPill}>{card.issuer || 'Fleet Card'}</span>
                    </div>
                    <span className={`${styles.statusBadge} ${card.status === 'Blocked' ? styles.statusBlocked : styles.statusActive}`}>
                      {card.status || 'Active'}
                    </span>
                  </div>

                  <div>
                    <div className={styles.cardNameMain}>{card.cardName}</div>
                    <div className={styles.cardNumberMain}>{card.cardNumber}</div>
                  </div>

                  <div className={styles.faceBottomRow}>
                    <div>
                      <div className={styles.balanceLabel}>Available Card Balance</div>
                      <div className={styles.balanceAmount}>
                        ₹ {Number(card.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    {card.companyName && (
                      <div style={{ fontSize: '11px', opacity: 0.88, textAlign: 'right' }}>
                        <Building2 size={11} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                        {card.companyName}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Stats & Recent Recharges Preview */}
                <div className={styles.fleetCardBody}>
                  <div className={styles.cardStatsMiniGrid}>
                    <div className={styles.miniStatBox}>
                      <div className={styles.miniStatLabel}>Recharged</div>
                      <div className={styles.miniStatVal} style={{ color: '#059669' }}>
                        ₹ {Number(card.totalRecharged || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className={styles.miniStatBox}>
                      <div className={styles.miniStatLabel}>Fuel Spent</div>
                      <div className={styles.miniStatVal} style={{ color: '#d97706' }}>
                        ₹ {Number(card.totalSpent || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className={styles.miniStatBox}>
                      <div className={styles.miniStatLabel}>Entries</div>
                      <div className={styles.miniStatVal}>
                        {cardRecharges.length} R / {cardEntries.length} F
                      </div>
                    </div>
                  </div>

                  <div className={styles.recentRechargesBox}>
                    <div className={styles.recentRechargesTitle}>
                      <span>Recent Recharge History</span>
                      <span>{cardRecharges.length} total</span>
                    </div>
                    {cardRecharges.length === 0 ? (
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        No recharges yet (Default balance ₹0). Click Recharge below.
                      </div>
                    ) : (
                      cardRecharges.slice(0, 2).map((r) => (
                        <div key={r.id} className={styles.recentRechargeItem}>
                          <div>
                            <strong style={{ color: '#059669' }}>+₹{Number(r.amount || 0).toLocaleString('en-IN')}</strong>
                            <span style={{ color: 'var(--text-secondary)', marginLeft: '6px' }}>{r.date}</span>
                          </div>
                          <div style={{ color: 'var(--text-muted)', maxWidth: '155px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {r.bankName}{r.accountNumber ? ` (${r.accountNumber.slice(-4)})` : ''}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className={styles.fleetCardFooter}>
                  <button
                    type="button"
                    className={styles.rechargeBtn}
                    onClick={() => openRechargeModal(card, null)}
                  >
                    <Plus size={14} />
                    <span>Recharge</span>
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setHistoryCard(card)}
                    title="View Recharge & OTP Fuel History"
                  >
                    <History size={13} />
                    <span>History ({cardRecharges.length})</span>
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => openEditCardModal(card)}
                    title="Edit Card Details"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    style={{ color: '#dc2626' }}
                    onClick={() => handleDeleteCard(card)}
                    title="Delete Card"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Card Modal */}
      {isCardModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsCardModalOpen(false)}>
          <div className={styles.modalCard} style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>{editingCard ? 'Edit Fuel Card' : 'Add New Fuel Card (Card Master)'}</h3>
              <button type="button" className={styles.secondaryBtn} onClick={() => setIsCardModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveCard}>
              <div className={styles.modalBody}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Card Name *</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. BPCL SmartFleet Card 1 / OMLV Main Card"
                    value={cardForm.cardName}
                    onChange={(e) => setCardForm((prev) => ({ ...prev, cardName: e.target.value }))}
                    required
                    autoFocus
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Card Number *</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. 7000 4481 2290 1104"
                    value={cardForm.cardNumber}
                    onChange={(e) => setCardForm((prev) => ({ ...prev, cardNumber: e.target.value }))}
                    required
                  />
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Issuer / Network</label>
                    <select
                      className={styles.fieldInput}
                      value={cardForm.issuer}
                      onChange={(e) => setCardForm((prev) => ({ ...prev, issuer: e.target.value }))}
                    >
                      <option value="BPCL SmartFleet">BPCL SmartFleet</option>
                      <option value="IOCL XTRAPOWER">IOCL XTRAPOWER</option>
                      <option value="HPCL DriveTrack">HPCL DriveTrack</option>
                      <option value="Reliance Fleet Card">Reliance Fleet Card</option>
                      <option value="Bank / Corporate Card">Bank / Corporate Card</option>
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Linked Company (Optional)</label>
                    <select
                      className={styles.fieldInput}
                      value={cardForm.companyName}
                      onChange={(e) => setCardForm((prev) => ({ ...prev, companyName: e.target.value }))}
                    >
                      <option value="">-- Shared Across All Companies --</option>
                      {companies.map((c) => (
                        <option key={c.id || c.name} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {editingCard && (
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Card Status</label>
                    <select
                      className={styles.fieldInput}
                      value={cardForm.status}
                      onChange={(e) => setCardForm((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="Active">Active</option>
                      <option value="Blocked">Blocked / Inactive</option>
                    </select>
                  </div>
                )}

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Notes (Optional)</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. Primary OTP highway fuel wallet"
                    value={cardForm.notes}
                    onChange={(e) => setCardForm((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                </div>

                {!editingCard && (
                  <div className={styles.previewBox}>
                    <span>Default Opening Balance:</span>
                    <strong>₹ 0 (Use Recharge button on card after adding)</strong>
                  </div>
                )}
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsCardModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSavingCard}>
                  {isSavingCard ? 'Saving...' : editingCard ? 'Update Card' : 'Save Card (₹0 Default)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recharge Card Modal (Supports New Recharge + Editing Existing Recharges) */}
      {rechargeCard && (
        <div
          className={styles.modalBackdrop}
          onClick={() => {
            setRechargeCard(null);
            setEditingRecharge(null);
          }}
        >
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>
                  {editingRecharge ? 'Edit Card Recharge Entry' : `Recharge Card — ${rechargeCard.cardName}`}
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Card No: <strong>{rechargeCard.cardNumber}</strong> &bull; Current Balance:{' '}
                  <strong style={{ color: '#059669' }}>₹ {Number(rechargeCard.balance || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setRechargeCard(null);
                  setEditingRecharge(null);
                }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveRecharge}>
              <div className={styles.modalBody}>
                {editingRecharge && (
                  <div className={styles.previewBox} style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af' }}>
                    <span>Editing recharge from <strong>{editingRecharge.date}</strong> (₹{Number(editingRecharge.amount).toLocaleString('en-IN')})</span>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => openRechargeModal(rechargeCard, null)}
                    >
                      Switch to New Recharge
                    </button>
                  </div>
                )}

                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Recharge Date *</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={rechargeForm.date}
                      onChange={(e) => setRechargeForm((prev) => ({ ...prev, date: e.target.value }))}
                      required
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Recharge Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      className={styles.fieldInput}
                      placeholder="e.g. 25000"
                      value={rechargeForm.amount}
                      onChange={(e) => setRechargeForm((prev) => ({ ...prev, amount: sanitizeNumericInput(e.target.value) }))}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {/* Paying Bank Account (Fetched from Bank Master) */}
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Select Paying Bank Account (From Bank Master) *</label>
                  <select
                    className={styles.fieldInput}
                    value={rechargeForm.bankAccountId}
                    onChange={(e) => handleBankSelect(e.target.value)}
                    required
                  >
                    <option value="">-- Select Paying Bank Account --</option>
                    {bankAccounts.map((b) => {
                      const optVal = b.id || b.accountNumber;
                      return (
                        <option key={optVal} value={optVal}>
                          {b.bankName} — A/C {b.accountNumber}{b.ifscCode ? ` (${b.ifscCode})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Payment Mode *</label>
                    <select
                      className={styles.fieldInput}
                      value={rechargeForm.paymentMode}
                      onChange={(e) => setRechargeForm((prev) => ({ ...prev, paymentMode: e.target.value }))}
                    >
                      <option value="NEFT / RTGS">NEFT / RTGS</option>
                      <option value="IMPS">IMPS</option>
                      <option value="UPI">UPI</option>
                      <option value="Net Banking">Net Banking</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Cash Deposit">Cash Deposit</option>
                    </select>
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>UTR / Transaction Ref No.</label>
                    <input
                      type="text"
                      className={styles.fieldInput}
                      placeholder="e.g. UTR9281726311"
                      value={rechargeForm.referenceNo}
                      onChange={(e) => setRechargeForm((prev) => ({ ...prev, referenceNo: e.target.value }))}
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Remarks (Optional)</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. Weekly fleet diesel card top-up"
                    value={rechargeForm.remarks}
                    onChange={(e) => setRechargeForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  />
                </div>

                <div className={styles.previewBox}>
                  <span>
                    Updated Card Balance Preview ({rechargeCard.cardName}):
                  </span>
                  <strong style={{ fontSize: '14px' }}>
                    ₹ {rechargePreviewNewBalance.toLocaleString('en-IN')}
                  </strong>
                </div>

                {/* Quick Edit of Existing Recharges inside Recharge Modal */}
                {cardRechargesForModal.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                      Past Recharges on This Card ({cardRechargesForModal.length}) — Click Edit to Modify
                    </div>
                    <div style={{ maxHeight: '165px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {cardRechargesForModal.map((r) => (
                        <div key={r.id} className={styles.historyRowCard}>
                          <div style={{ fontSize: '12px' }}>
                            <strong style={{ color: '#059669' }}>+₹{Number(r.amount || 0).toLocaleString('en-IN')}</strong>
                            <span style={{ marginLeft: '8px', fontWeight: '600' }}>{r.date}</span>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                              {r.bankName} ({r.accountNumber}) &bull; {r.paymentMode}{r.referenceNo ? ` • ${r.referenceNo}` : ''}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className={styles.secondaryBtn}
                              style={{ padding: '4px 9px', fontSize: '11px' }}
                              onClick={() => openRechargeModal(rechargeCard, r)}
                            >
                              <Edit2 size={11} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className={styles.secondaryBtn}
                              style={{ padding: '4px 8px', color: '#dc2626' }}
                              onClick={() => handleDeleteRecharge(r)}
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    setRechargeCard(null);
                    setEditingRecharge(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSavingRecharge}>
                  {isSavingRecharge ? 'Saving...' : editingRecharge ? 'Update Recharge Entry' : 'Confirm & Recharge Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Recharge & Deduction History Modal */}
      {historyCard && (
        <div className={styles.modalBackdrop} onClick={() => setHistoryCard(null)}>
          <div className={styles.modalCard} style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Card History — {historyCard.cardName}</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {historyCard.cardNumber} &bull; Live Balance: <strong>₹ {Number(historyCard.balance || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className={styles.submitBtn}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  onClick={() => {
                    const target = historyCard;
                    setHistoryCard(null);
                    openRechargeModal(target, null);
                  }}
                >
                  + New Recharge
                </button>
                <button type="button" className={styles.secondaryBtn} onClick={() => setHistoryCard(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className={styles.modalBody}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: '800', textTransform: 'uppercase', color: '#059669', marginBottom: '8px' }}>
                  Recharge Credits ({historyCardRecharges.length})
                </div>
                {historyCardRecharges.length === 0 ? (
                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', padding: '10px 0' }}>No recharges recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    {historyCardRecharges.map((r) => (
                      <div key={r.id} className={styles.historyRowCard}>
                        <div style={{ fontSize: '12.5px' }}>
                          <strong style={{ color: '#059669' }}>+₹ {Number(r.amount || 0).toLocaleString('en-IN')}</strong>
                          <span style={{ marginLeft: '8px', fontWeight: '700' }}>{r.date}</span>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            From: {r.bankName} — A/C {r.accountNumber}{r.ifscCode ? ` (${r.ifscCode})` : ''} &bull; {r.paymentMode}{r.referenceNo ? ` • Ref: ${r.referenceNo}` : ''}
                          </div>
                          {r.remarks && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.remarks}</div>}
                        </div>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={() => {
                            const target = historyCard;
                            setHistoryCard(null);
                            openRechargeModal(target, r);
                          }}
                        >
                          <Edit2 size={12} />
                          <span>Edit</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                <div style={{ fontSize: '12px', fontWeight: '800', textTransform: 'uppercase', color: '#d97706', marginBottom: '8px' }}>
                  OTP Fuel Deductions ({historyCardEntries.length})
                </div>
                {historyCardEntries.length === 0 ? (
                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', padding: '10px 0' }}>No OTP fuel fills charged to this card yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    {historyCardEntries.map((ent) => (
                      <div key={ent.id} className={styles.historyRowCard}>
                        <div style={{ fontSize: '12.5px' }}>
                          <strong style={{ color: '#dc2626' }}>−₹ {Number(ent.amount || 0).toLocaleString('en-IN')}</strong>
                          <span style={{ marginLeft: '8px', fontWeight: '700' }}>{ent.ttNumber}</span>
                          <span style={{ marginLeft: '6px', color: 'var(--text-secondary)' }}>({ent.litres} L @ ₹{ent.ppu}/L)</span>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {ent.date} &bull; {ent.company}{ent.subCompany ? ` / ${ent.subCompany}` : ''}{ent.otpCode ? ` • OTP: ${ent.otpCode}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
