import React, { useState, useEffect, useMemo } from 'react';
import styles from './MinakiAgroView.module.css';
import { dbHelper } from '../../services/dbHelper';

const formatINR = (val) => `₹ ${Number(val || 0).toLocaleString('en-IN')}`;

export const MinakiAgroView = () => {
  const [activeTab, setActiveTab] = useState('purchase');
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [advances, setAdvances] = useState([]);

  const [purchaseForm, setPurchaseForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Feed',
    bags: [{ bagName: '', noOfBags: '', pricePerBag: '' }],
    description: '',
    amount: '',
    notes: ''
  });

  const [saleForm, setSaleForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    partyName: '',
    pieces: '',
    totalWeight: '',
    ratePerKg: '',
    amountReceived: '',
    discountReason: ''
  });

  const [staffForm, setStaffForm] = useState({
    name: '',
    monthlySalary: ''
  });

  const [advanceForm, setAdvanceForm] = useState({
    staffId: '',
    date: new Date().toISOString().slice(0, 10),
    amount: '',
    notes: ''
  });

  const loadAll = async () => {
    const [p, s, st, adv] = await Promise.all([
      dbHelper.list('agroPurchases').catch(() => []),
      dbHelper.list('agroSales').catch(() => []),
      dbHelper.list('agroStaff').catch(() => []),
      dbHelper.list('agroAdvances').catch(() => [])
    ]);
    setPurchases(p || []);
    setSales(s || []);
    setStaffList(st || []);
    setAdvances(adv || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Auto calculations for Sale
  const piecesNum = Number(saleForm.pieces || 0);
  const weightNum = Number(saleForm.totalWeight || 0);
  const rateNum = Number(saleForm.ratePerKg || 0);
  const avgWeight = piecesNum > 0 ? weightNum / piecesNum : 0;
  const totalSaleAmount = weightNum * rateNum;
  const receivedNum = Number(saleForm.amountReceived || 0);
  const saleDifference = totalSaleAmount - receivedNum;
  const needsDiscountReason = totalSaleAmount > 0 && saleForm.amountReceived !== '' && Math.abs(saleDifference) > 0.01;

  const feedTotalAmount = (purchaseForm.bags || []).reduce(
    (sum, b) => sum + Number(b.noOfBags || 0) * Number(b.pricePerBag || 0),
    0
  );

  const handleBagChange = (idx, field, val) => {
    setPurchaseForm((prev) => ({
      ...prev,
      bags: prev.bags.map((b, i) => (i === idx ? { ...b, [field]: val } : b))
    }));
  };

  const handleAddBagRow = () => {
    setPurchaseForm((prev) => ({
      ...prev,
      bags: [...prev.bags, { bagName: '', noOfBags: '', pricePerBag: '' }]
    }));
  };

  const handleRemoveBagRow = (idx) => {
    setPurchaseForm((prev) => ({
      ...prev,
      bags: prev.bags.filter((_, i) => i !== idx)
    }));
  };

  const handleAddPurchase = async (e) => {
    e.preventDefault();
    const isFeed = purchaseForm.category === 'Feed';
    const validBags = (purchaseForm.bags || []).filter(
      (b) => b.bagName.trim() && Number(b.noOfBags) > 0 && Number(b.pricePerBag) > 0
    );
    const finalAmt = isFeed ? feedTotalAmount : Number(purchaseForm.amount || 0);
    const finalDesc = isFeed
      ? validBags.map((b) => `${b.bagName.trim()} (${b.noOfBags} × ₹${b.pricePerBag})`).join(', ')
      : purchaseForm.description.trim();

    if (!finalDesc || finalAmt <= 0) return;

    await dbHelper.create('agroPurchases', {
      date: purchaseForm.date,
      category: purchaseForm.category,
      bags: isFeed ? validBags : [],
      description: finalDesc,
      amount: finalAmt,
      notes: purchaseForm.notes.trim(),
      createdAt: new Date().toISOString()
    });
    setPurchaseForm({
      date: new Date().toISOString().slice(0, 10),
      category: purchaseForm.category,
      bags: [{ bagName: '', noOfBags: '', pricePerBag: '' }],
      description: '',
      amount: '',
      notes: ''
    });
    await loadAll();
  };

  const handleAddSale = async (e) => {
    e.preventDefault();
    if (weightNum <= 0 || rateNum <= 0) return;
    if (needsDiscountReason && !saleForm.discountReason.trim()) {
      alert('Validation required: Please enter a reason (e.g. Discount) for the amount difference.');
      return;
    }
    await dbHelper.create('agroSales', {
      date: saleForm.date,
      partyName: saleForm.partyName.trim() || 'Direct Sale',
      pieces: piecesNum,
      totalWeight: weightNum,
      avgWeight: Number(avgWeight.toFixed(2)),
      ratePerKg: rateNum,
      totalAmount: Number(totalSaleAmount.toFixed(2)),
      amountReceived: receivedNum,
      difference: Number(saleDifference.toFixed(2)),
      discountReason: saleForm.discountReason.trim(),
      createdAt: new Date().toISOString()
    });
    setSaleForm({
      date: new Date().toISOString().slice(0, 10),
      partyName: '',
      pieces: '',
      totalWeight: '',
      ratePerKg: '',
      amountReceived: '',
      discountReason: ''
    });
    await loadAll();
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!staffForm.name.trim() || Number(staffForm.monthlySalary) <= 0) return;
    await dbHelper.create('agroStaff', {
      name: staffForm.name.trim(),
      monthlySalary: Number(staffForm.monthlySalary),
      salaryStatus: 'Pending',
      createdAt: new Date().toISOString()
    });
    setStaffForm({ name: '', monthlySalary: '' });
    await loadAll();
  };

  const handleAddAdvance = async (e) => {
    e.preventDefault();
    if (!advanceForm.staffId || Number(advanceForm.amount) <= 0) return;
    await dbHelper.create('agroAdvances', {
      staffId: advanceForm.staffId,
      date: advanceForm.date,
      amount: Number(advanceForm.amount),
      notes: advanceForm.notes.trim(),
      createdAt: new Date().toISOString()
    });
    setAdvanceForm({ staffId: '', date: new Date().toISOString().slice(0, 10), amount: '', notes: '' });
    await loadAll();
  };

  const handleMarkSalaryCleared = async (staff) => {
    const nextStatus = staff.salaryStatus === 'Cleared' ? 'Pending' : 'Cleared';
    await dbHelper.update('agroStaff', staff.id, {
      salaryStatus: nextStatus,
      clearedAt: nextStatus === 'Cleared' ? new Date().toISOString() : ''
    });
    await loadAll();
  };

  const totalPurchaseAmt = useMemo(() => purchases.reduce((s, p) => s + Number(p.amount || 0), 0), [purchases]);
  const totalSalesAmt = useMemo(() => sales.reduce((s, x) => s + Number(x.amountReceived || 0), 0), [sales]);
  const totalAdvAmt = useMemo(() => advances.reduce((s, a) => s + Number(a.amount || 0), 0), [advances]);

  return (
    <div className={styles.container}>
      <div className={styles.headerCard}>
        <div>
          <h2 className={styles.title}>Minaki Agro Agency — Standalone Tracker</h2>
          <p className={styles.subtitle}>
            Separate Purchase, Weight-Based Sales &amp; Staff Salary/Advance module (isolated from Transport &amp; OMLV Accounts)
          </p>
        </div>
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Total Purchases</div>
          <div className={styles.kpiValue}>{formatINR(totalPurchaseAmt)}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Total Sales Received</div>
          <div className={styles.kpiValue} style={{ color: '#15803d' }}>{formatINR(totalSalesAmt)}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Staff Count</div>
          <div className={styles.kpiValue}>{staffList.length}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Total Staff Advances</div>
          <div className={styles.kpiValue} style={{ color: '#b45309' }}>{formatINR(totalAdvAmt)}</div>
        </div>
      </div>

      <div className={styles.tabBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'purchase' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('purchase')}
        >
          1. Purchase Tracker
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'sale' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('sale')}
        >
          2. Sale (Weight &amp; Discount)
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'staff' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('staff')}
        >
          3. Staff Salary &amp; Advance
        </button>
      </div>

      {activeTab === 'purchase' && (
        <div className={styles.card}>
          <form onSubmit={handleAddPurchase}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>Date</label>
                <input type="date" className={styles.input} value={purchaseForm.date} onChange={(e) => setPurchaseForm({ ...purchaseForm, date: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Category *</label>
                <select className={styles.input} value={purchaseForm.category} onChange={(e) => setPurchaseForm({ ...purchaseForm, category: e.target.value })}>
                  <option value="Feed">Feed</option>
                  <option value="Others">Others</option>
                </select>
              </div>
              {purchaseForm.category === 'Feed' ? (
                <div className={styles.field}>
                  <label className={styles.label}>Total Purchase Amount (₹)</label>
                  <input type="text" className={styles.input} value={formatINR(feedTotalAmount)} readOnly />
                </div>
              ) : (
                <>
                  <div className={styles.field}>
                    <label className={styles.label}>Item / Work Description *</label>
                    <input type="text" className={styles.input} placeholder="e.g. Agro Stock / Maintenance" value={purchaseForm.description} onChange={(e) => setPurchaseForm({ ...purchaseForm, description: e.target.value })} required />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>Amount (₹) *</label>
                    <input type="number" className={styles.input} placeholder="e.g. 25000" value={purchaseForm.amount} onChange={(e) => setPurchaseForm({ ...purchaseForm, amount: e.target.value })} required />
                  </div>
                </>
              )}
              <div className={styles.field}>
                <label className={styles.label}>Notes</label>
                <input type="text" className={styles.input} placeholder="Optional" value={purchaseForm.notes} onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })} />
              </div>
            </div>

            {purchaseForm.category === 'Feed' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                {purchaseForm.bags.map((bag, bIdx) => {
                  const rowTotal = Number(bag.noOfBags || 0) * Number(bag.pricePerBag || 0);
                  return (
                    <div key={bIdx} className={styles.formGrid} style={{ marginBottom: 0, alignItems: 'end' }}>
                      <div className={styles.field}>
                        <label className={styles.label}>Bag Name *</label>
                        <input
                          type="text"
                          className={styles.input}
                          placeholder="e.g. Starter / Grower Feed"
                          value={bag.bagName}
                          onChange={(e) => handleBagChange(bIdx, 'bagName', e.target.value)}
                          required
                        />
                      </div>
                      <div className={styles.field}>
                        <label className={styles.label}>No. of Bags *</label>
                        <input
                          type="number"
                          className={styles.input}
                          placeholder="e.g. 50"
                          value={bag.noOfBags}
                          onChange={(e) => handleBagChange(bIdx, 'noOfBags', e.target.value)}
                          required
                        />
                      </div>
                      <div className={styles.field}>
                        <label className={styles.label}>Price per Bag (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          className={styles.input}
                          placeholder="e.g. 1500"
                          value={bag.pricePerBag}
                          onChange={(e) => handleBagChange(bIdx, 'pricePerBag', e.target.value)}
                          required
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#15803d' }}>
                          {formatINR(rowTotal)}
                        </span>
                        {bIdx === purchaseForm.bags.length - 1 && (
                          <button type="button" className={styles.btnSecondary} onClick={handleAddBagRow} title="Add another bag">
                            + Add Bag
                          </button>
                        )}
                        {purchaseForm.bags.length > 1 && (
                          <button type="button" className={styles.btnSecondary} style={{ color: '#dc2626' }} onClick={() => handleRemoveBagRow(bIdx)}>
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button type="submit" className={styles.btnPrimary}>+ Add Purchase</button>
          </form>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Item / Work Description</th>
                  <th>Notes</th>
                  <th>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td>{p.date}</td>
                    <td><strong>{p.description}</strong></td>
                    <td>{p.notes || '-'}</td>
                    <td><strong>{formatINR(p.amount)}</strong></td>
                  </tr>
                ))}
                {purchases.length === 0 && (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>No purchases recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'sale' && (
        <div className={styles.card}>
          <form onSubmit={handleAddSale}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>Date</label>
                <input type="date" className={styles.input} value={saleForm.date} onChange={(e) => setSaleForm({ ...saleForm, date: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Buyer / Party Name</label>
                <input type="text" className={styles.input} placeholder="Party name" value={saleForm.partyName} onChange={(e) => setSaleForm({ ...saleForm, partyName: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>No. of Pieces *</label>
                <input type="number" className={styles.input} placeholder="e.g. 100" value={saleForm.pieces} onChange={(e) => setSaleForm({ ...saleForm, pieces: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Total Weight (kg) *</label>
                <input type="number" step="0.01" className={styles.input} placeholder="e.g. 2050" value={saleForm.totalWeight} onChange={(e) => setSaleForm({ ...saleForm, totalWeight: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Avg Weight (kg/piece)</label>
                <input type="text" className={styles.input} value={avgWeight.toFixed(2)} readOnly />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Rate per kg (₹) *</label>
                <input type="number" step="0.01" className={styles.input} placeholder="e.g. 100" value={saleForm.ratePerKg} onChange={(e) => setSaleForm({ ...saleForm, ratePerKg: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Calculated Total (₹)</label>
                <input type="text" className={styles.input} value={formatINR(totalSaleAmount)} readOnly />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Amount Received (₹) *</label>
                <input type="number" step="0.01" className={styles.input} placeholder="e.g. 200000" value={saleForm.amountReceived} onChange={(e) => setSaleForm({ ...saleForm, amountReceived: e.target.value })} required />
              </div>
              {needsDiscountReason && (
                <div className={styles.field}>
                  <label className={styles.label} style={{ color: '#dc2626' }}>
                    Difference ({formatINR(saleDifference)}) — Validation / Reason *
                  </label>
                  <input
                    type="text"
                    className={styles.input}
                    style={{ borderColor: '#dc2626' }}
                    placeholder="e.g. Discount"
                    value={saleForm.discountReason}
                    onChange={(e) => setSaleForm({ ...saleForm, discountReason: e.target.value })}
                    required
                  />
                </div>
              )}
            </div>
            <button type="submit" className={styles.btnPrimary}>+ Save Sale Entry</button>
          </form>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Party</th>
                  <th>Pieces</th>
                  <th>Total Wt (kg)</th>
                  <th>Avg Wt</th>
                  <th>Rate/kg</th>
                  <th>Total (₹)</th>
                  <th>Received (₹)</th>
                  <th>Reason / Discount</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td>{s.date}</td>
                    <td><strong>{s.partyName}</strong></td>
                    <td>{s.pieces}</td>
                    <td>{s.totalWeight}</td>
                    <td>{s.avgWeight}</td>
                    <td>{formatINR(s.ratePerKg)}</td>
                    <td>{formatINR(s.totalAmount)}</td>
                    <td style={{ color: '#15803d', fontWeight: 700 }}>{formatINR(s.amountReceived)}</td>
                    <td>{s.discountReason ? `${s.discountReason} (${formatINR(s.difference)})` : 'Exact'}</td>
                  </tr>
                ))}
                {sales.length === 0 && (
                  <tr><td colSpan={9} style={{ textAlign: 'center', color: '#64748b' }}>No sales recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'staff' && (
        <div className={styles.card}>
          <div className={styles.formGrid}>
            <form onSubmit={handleAddStaff} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className={styles.field}>
                <label className={styles.label}>Add Staff Name *</label>
                <input type="text" className={styles.input} placeholder="e.g. Ramesh" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Fixed Monthly Salary (₹) *</label>
                <input type="number" className={styles.input} placeholder="e.g. 10000" value={staffForm.monthlySalary} onChange={(e) => setStaffForm({ ...staffForm, monthlySalary: e.target.value })} required />
              </div>
              <button type="submit" className={styles.btnPrimary}>+ Add Staff</button>
            </form>

            <form onSubmit={handleAddAdvance} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className={styles.field}>
                <label className={styles.label}>Select Staff for Advance *</label>
                <select className={styles.input} value={advanceForm.staffId} onChange={(e) => setAdvanceForm({ ...advanceForm, staffId: e.target.value })} required>
                  <option value="">-- Select Staff --</option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Advance Amount (₹) *</label>
                <input type="number" className={styles.input} placeholder="e.g. 5000" value={advanceForm.amount} onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })} required />
              </div>
              <button type="submit" className={styles.btnPrimary}>+ Record Advance</button>
            </form>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Staff Name</th>
                  <th>Monthly Salary</th>
                  <th>Total Advance Taken</th>
                  <th>Remaining Balance</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((st) => {
                  const taken = advances
                    .filter((a) => a.staffId === st.id)
                    .reduce((s, a) => s + Number(a.amount || 0), 0);
                  const remaining = Number(st.monthlySalary || 0) - taken;
                  return (
                    <tr key={st.id}>
                      <td><strong>{st.name}</strong></td>
                      <td>{formatINR(st.monthlySalary)}</td>
                      <td style={{ color: '#b45309', fontWeight: 700 }}>{formatINR(taken)}</td>
                      <td style={{ fontWeight: 800 }}>{formatINR(remaining)}</td>
                      <td>
                        <span className={st.salaryStatus === 'Cleared' ? styles.badgeGreen : styles.badgeAmber}>
                          {st.salaryStatus || 'Pending'}
                        </span>
                      </td>
                      <td>
                        <button type="button" className={styles.btnSecondary} onClick={() => handleMarkSalaryCleared(st)}>
                          {st.salaryStatus === 'Cleared' ? 'Reopen' : 'Clear / Pay Final'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {staffList.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#64748b' }}>No staff added yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
