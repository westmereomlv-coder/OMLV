import { dbHelper, generateId } from './dbHelper.js';
import { ttService } from './ttService.js';

export const DEFAULT_EMIS = [];

export const emiService = {
  initSeeds: async () => {
    const existing = await dbHelper.list('emis');
    if (existing.length === 0) {
      for (const e of DEFAULT_EMIS) {
        await dbHelper.create('emis', e, e.id);
      }
    }
  },

  listEmis: async (filters = {}) => {
    await emiService.initSeeds();
    let list = await dbHelper.list('emis');
    if (filters.status && filters.status !== 'All') {
      list = list.filter(e => e.status === filters.status);
    }
    if (filters.ttNumber) {
      list = list.filter(e => e.ttNumber.toLowerCase().includes(filters.ttNumber.toLowerCase()));
    }
    if (filters.company && filters.company !== 'All') {
      list = list.filter(e => e.company === filters.company);
    }
    return list;
  },

  getEmi: async (id) => {
    await emiService.initSeeds();
    return dbHelper.get('emis', id);
  },

  createEmi: async (data) => {
    await emiService.initSeeds();
    const id = generateId('emi');
    const autoEmiId = data.emiId || `EMI-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const newRecord = {
      ...data,
      id,
      emiId: autoEmiId,
      totalEmi: Number(data.totalEmi || 48),
      emisPaid: Number(data.emisPaid || 0),
      loanAmount: Number(data.loanAmount || 0),
      emiAmount: Number(data.emiAmount || 0),
      emiDueDay: Number(data.emiDueDay || 10),
      status: data.status || 'Active',
      reminderDays: data.reminderDays || [15, 7, 3, 1],
      currentMonthStatus: 'Upcoming',
      bounceCount: 0,
      bouncePenalty: 0,
      history: []
    };
    return dbHelper.create('emis', newRecord, id);
  },

  updateEmi: async (id, updates) => {
    return dbHelper.update('emis', id, updates);
  },

  // Process EMI Debit or Bounce action with Bank Account & Fine tracking
  processEmiApproval: async (
    id,
    { action, date, refNo, reason, penalty = 590, bankAccountId = '', bankAccountLabel = '', monthsCount = 1 }
  ) => {
    const emi = await emiService.getEmi(id);
    if (!emi) throw new Error('EMI record not found');

    const actionDate = date || new Date().toISOString().slice(0, 10);
    const monthKey = actionDate.slice(0, 7);
    const effectiveAccountLabel = bankAccountLabel || emi.bankAccount || '';
    const digitsMatch = String(effectiveAccountLabel).match(/\d{4,}/);
    const last4 = digitsMatch ? digitsMatch[0].slice(-4) : '';

    // Helper to deduct from selected company bank account if matched
    const deductFromBankAccount = async (deductAmt) => {
      if (!deductAmt || deductAmt <= 0) return;
      try {
        const bankAccounts = (await dbHelper.list('companyBankAccounts', {}, 'createdAt', 'desc', { silent: true })) || [];
        const matched = bankAccounts.find(
          (b) =>
            (bankAccountId && b.id === bankAccountId) ||
            (effectiveAccountLabel &&
              ((b.accountNumber && effectiveAccountLabel.includes(String(b.accountNumber))) ||
                (b.bankName && effectiveAccountLabel.toLowerCase().includes(b.bankName.toLowerCase()))))
        );
        if (matched) {
          const curBal = Number(matched.currentBalance !== undefined ? matched.currentBalance : (matched.balance || 0));
          const nextBal = Number((curBal - Number(deductAmt)).toFixed(2));
          await dbHelper.update(
            'companyBankAccounts',
            matched.id,
            { currentBalance: nextBal, balance: nextBal, updatedAt: new Date().toISOString() },
            { silent: true }
          );
        }
      } catch (err) {
        console.warn('[emiService] Bank account deduction note:', err);
      }
    };

    if (action === 'Debit') {
      const mCount = Math.max(1, Number(monthsCount || 1));
      const newPaidCount = (emi.emisPaid || 0) + mCount;
      const amt = Number(emi.emiAmount || 0) * mCount;
      await deductFromBankAccount(amt);

      const historyItem = {
        month: monthKey,
        status: 'Debited',
        amount: amt,
        date: actionDate,
        bankAccount: effectiveAccountLabel,
        last4,
        refNo: refNo || `AUTO-${Date.now().toString().slice(-6)}`,
        notes: `EMI debited from ${effectiveAccountLabel || 'Company Bank Account'}`
      };

      try {
        const billId = `CRD-EMI-${id}-${Date.now().toString().slice(-4)}`;
        await dbHelper.create(
          'creditBills',
          {
            id: billId,
            billNo: historyItem.refNo,
            date: actionDate,
            description: `EMI Debit - ${emi.ttNumber} (${emi.financerName}) ${last4 ? `[A/C ****${last4}]` : ''}`,
            ttNo: emi.ttNumber || '',
            amount: amt,
            vendor: emi.financerName || 'Financer',
            category: 'EMI Debit',
            bankAccount: effectiveAccountLabel,
            ledgerSync: 'Synced',
            createdAt: new Date().toISOString()
          },
          billId,
          { silent: true }
        );
      } catch (e) {
        console.warn('[emiService] EMI debit ledger log warning:', e);
      }

      const updates = {
        currentMonthStatus: 'Debited',
        emisPaid: newPaidCount,
        lastActionDate: actionDate,
        lastPaymentAccount: effectiveAccountLabel,
        status: newPaidCount >= (emi.totalEmi || 48) ? 'Closed' : emi.status,
        history: [historyItem, ...(emi.history || [])]
      };
      return dbHelper.update('emis', id, updates);
    } else if (action === 'Bounce') {
      const fineAmt = Number(penalty || 0);
      if (fineAmt > 0) {
        await deductFromBankAccount(fineAmt);
        try {
          const fineId = `CRD-EMIFINE-${id}-${Date.now().toString().slice(-4)}`;
          await dbHelper.create(
            'creditBills',
            {
              id: fineId,
              billNo: refNo || `BOUNCE-${Date.now().toString().slice(-5)}`,
              date: actionDate,
              description: `EMI Bounce Fine - ${emi.ttNumber} (${emi.financerName}) ${last4 ? `[A/C ****${last4}]` : ''}`,
              ttNo: emi.ttNumber || '',
              amount: fineAmt,
              vendor: emi.financerName || 'Bank / Financer',
              category: 'EMI Bounce Fine',
              bankAccount: effectiveAccountLabel,
              ledgerSync: 'Synced',
              createdAt: new Date().toISOString()
            },
            fineId,
            { silent: true }
          );
        } catch (e) {
          console.warn('[emiService] EMI bounce fine ledger warning:', e);
        }
      }

      const historyItem = {
        month: monthKey,
        status: 'Bounced',
        amount: Number(emi.emiAmount || 0),
        date: actionDate,
        penalty: fineAmt,
        bankAccount: effectiveAccountLabel,
        last4,
        reason: reason || 'EMI mandate bounced / insufficient funds'
      };
      const updates = {
        currentMonthStatus: 'Bounced',
        bounceCount: (emi.bounceCount || 0) + 1,
        bouncePenalty: (emi.bouncePenalty || 0) + fineAmt,
        lastActionDate: actionDate,
        lastBounceAccount: effectiveAccountLabel,
        history: [historyItem, ...(emi.history || [])]
      };
      return dbHelper.update('emis', id, updates);
    }
  },

  // Get upcoming EMI alerts for Admin and Accounts dashboards
  getUpcomingEmiAlerts: async () => {
    await emiService.initSeeds();
    const all = await dbHelper.list('emis');
    const today = new Date();
    const currentDay = today.getDate();
    const currentMonthStr = today.toISOString().slice(0, 7);

    return all.filter(e => e.status === 'Active').map(e => {
      const dueDay = Number(e.emiDueDay || 10);
      const daysUntilDue = dueDay - currentDay;
      const isDueSoon = daysUntilDue >= 0 && daysUntilDue <= 15;
      const isOverdue = daysUntilDue < 0 && e.currentMonthStatus !== 'Debited';
      const isBounced = e.currentMonthStatus === 'Bounced';

      return {
        ...e,
        dueDay,
        dueDateFormatted: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`,
        daysUntilDue,
        isDueSoon,
        isOverdue,
        isBounced,
        alertType: isBounced ? 'BOUNCED' : isOverdue ? 'OVERDUE' : isDueSoon ? 'UPCOMING' : 'SCHEDULED'
      };
    });
  },

  getEmiMetrics: async () => {
    await emiService.initSeeds();
    const all = await dbHelper.list('emis');
    const active = all.filter(e => e.status === 'Active');
    const totalMonthlyEmi = active.reduce((sum, e) => sum + Number(e.emiAmount || 0), 0);
    const totalLoanOutstanding = active.reduce((sum, e) => {
      const remaining = Math.max(0, (e.totalEmi || 48) - (e.emisPaid || 0));
      return sum + (remaining * Number(e.emiAmount || 0));
    }, 0);
    const bouncedCount = active.filter(e => e.currentMonthStatus === 'Bounced').length;
    const upcomingCount = active.filter(e => e.currentMonthStatus === 'Upcoming').length;

    return {
      totalVehiclesOnEmi: active.length,
      totalMonthlyEmi,
      totalLoanOutstanding,
      bouncedCount,
      upcomingCount
    };
  }
};

