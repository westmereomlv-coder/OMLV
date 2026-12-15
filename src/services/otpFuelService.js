import { dbHelper } from './dbHelper.js';
import { whatsappApiMasterService } from './whatsappApiMasterService.js';

const CARDS_COLLECTION = 'otpFuelCards';
const RECHARGES_COLLECTION = 'otpCardRecharges';
const OTP_FUEL_COLLECTION = 'otpFuelEntries';

const round2 = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
};

export const otpFuelService = {
  // ==========================================
  // 1. CARD MASTER
  // ==========================================
  listCards: async () => {
    const list = (await dbHelper.list(CARDS_COLLECTION)) || [];
    return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  },

  getCard: async (cardId) => {
    if (!cardId) return null;
    return dbHelper.get(CARDS_COLLECTION, cardId);
  },

  createCard: async ({
    cardNumber,
    cardName,
    issuer = 'Fleet Fuel Card',
    companyName = '',
    status = 'Active',
    notes = '',
    createdBy = 'Admin'
  }) => {
    const cleanNumber = String(cardNumber || '').trim();
    const cleanName = String(cardName || '').trim();
    if (!cleanNumber) throw new Error('Card Number is required');
    if (!cleanName) throw new Error('Card Name is required');

    const existing = await otpFuelService.listCards();
    const normNew = cleanNumber.replace(/\s+/g, '').toUpperCase();
    if (existing.some((c) => String(c.cardNumber || '').replace(/\s+/g, '').toUpperCase() === normNew)) {
      throw new Error(`Card Number "${cleanNumber}" already exists in Card Master.`);
    }

    const now = new Date().toISOString();
    const docId = `card_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const newCard = {
      id: docId,
      cardNumber: cleanNumber,
      cardName: cleanName,
      issuer: String(issuer || 'Fleet Fuel Card').trim(),
      companyName: String(companyName || '').trim(),
      balance: 0, // Default balance = 0 as requested
      totalRecharged: 0,
      totalSpent: 0,
      status: status || 'Active',
      notes: String(notes || '').trim(),
      createdBy,
      createdAt: now,
      updatedAt: now
    };

    await dbHelper.create(CARDS_COLLECTION, newCard, docId);
    return newCard;
  },

  updateCard: async (cardId, updates) => {
    if (!cardId) throw new Error('Card ID is required');
    const existing = await dbHelper.get(CARDS_COLLECTION, cardId);
    if (!existing) throw new Error('Card not found');

    const cleanNumber = updates.cardNumber !== undefined ? String(updates.cardNumber).trim() : existing.cardNumber;
    const cleanName = updates.cardName !== undefined ? String(updates.cardName).trim() : existing.cardName;
    if (!cleanNumber) throw new Error('Card Number is required');
    if (!cleanName) throw new Error('Card Name is required');

    const allCards = await otpFuelService.listCards();
    const normNew = cleanNumber.replace(/\s+/g, '').toUpperCase();
    if (
      allCards.some(
        (c) => c.id !== cardId && String(c.cardNumber || '').replace(/\s+/g, '').toUpperCase() === normNew
      )
    ) {
      throw new Error(`Another card already uses Card Number "${cleanNumber}".`);
    }

    const payload = {
      cardNumber: cleanNumber,
      cardName: cleanName,
      issuer: updates.issuer !== undefined ? String(updates.issuer).trim() : existing.issuer,
      companyName: updates.companyName !== undefined ? String(updates.companyName).trim() : existing.companyName,
      status: updates.status !== undefined ? updates.status : existing.status,
      notes: updates.notes !== undefined ? String(updates.notes).trim() : existing.notes,
      updatedAt: new Date().toISOString()
    };

    await dbHelper.update(CARDS_COLLECTION, cardId, payload);
    return { ...existing, ...payload };
  },

  deleteCard: async (cardId) => {
    return dbHelper.delete(CARDS_COLLECTION, cardId);
  },

  // ==========================================
  // 2. CARD RECHARGES & HISTORY (ADD + EDIT)
  // ==========================================
  listRecharges: async (cardId = '') => {
    const list = (await dbHelper.list(RECHARGES_COLLECTION)) || [];
    return list
      .filter((r) => !cardId || r.cardId === cardId)
      .sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
  },

  addRecharge: async ({
    cardId,
    date = new Date().toISOString().slice(0, 10),
    amount,
    bankAccountId = '',
    bankName = '',
    accountNumber = '',
    ifscCode = '',
    paymentMode = 'NEFT / Bank Transfer',
    referenceNo = '',
    remarks = '',
    rechargedBy = 'Admin'
  }) => {
    if (!cardId) throw new Error('Card selection is required');
    const card = await dbHelper.get(CARDS_COLLECTION, cardId);
    if (!card) throw new Error('Selected Card not found');

    const amt = round2(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new Error('Recharge Amount must be greater than ₹0');
    }
    if (!String(bankName || '').trim() && !String(accountNumber || '').trim()) {
      throw new Error('Paying Bank / Account Details are required');
    }

    const prevBal = round2(card.balance || 0);
    const newBal = round2(prevBal + amt);
    const now = new Date().toISOString();
    const rechargeId = `rchg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const record = {
      id: rechargeId,
      cardId: card.id,
      cardNumber: card.cardNumber,
      cardName: card.cardName,
      date,
      amount: amt,
      bankAccountId,
      bankName: String(bankName || '').trim(),
      accountNumber: String(accountNumber || '').trim(),
      ifscCode: String(ifscCode || '').trim().toUpperCase(),
      paymentMode: paymentMode || 'NEFT / Bank Transfer',
      referenceNo: String(referenceNo || '').trim(),
      remarks: String(remarks || '').trim(),
      balanceBefore: prevBal,
      balanceAfter: newBal,
      rechargedBy,
      createdAt: now,
      updatedAt: now
    };

    await dbHelper.create(RECHARGES_COLLECTION, record, rechargeId);
    await dbHelper.update(
      CARDS_COLLECTION,
      card.id,
      {
        balance: newBal,
        totalRecharged: round2(Number(card.totalRecharged || 0) + amt),
        lastRechargeAt: now,
        lastRechargeAmount: amt,
        updatedAt: now
      },
      { silent: true }
    );

    return { record, newBalance: newBal };
  },

  updateRecharge: async (rechargeId, updates) => {
    const existing = await dbHelper.get(RECHARGES_COLLECTION, rechargeId);
    if (!existing) throw new Error('Recharge entry not found');

    const card = await dbHelper.get(CARDS_COLLECTION, existing.cardId);
    if (!card) throw new Error('Linked Card not found');

    const newAmt = updates.amount !== undefined ? round2(updates.amount) : round2(existing.amount);
    if (!Number.isFinite(newAmt) || newAmt <= 0) {
      throw new Error('Recharge Amount must be greater than ₹0');
    }

    const delta = round2(newAmt - round2(existing.amount));
    const newCardBalance = round2(Number(card.balance || 0) + delta);
    const newTotalRecharged = round2(Number(card.totalRecharged || 0) + delta);
    const now = new Date().toISOString();

    const updatedPayload = {
      date: updates.date !== undefined ? updates.date : existing.date,
      amount: newAmt,
      bankAccountId: updates.bankAccountId !== undefined ? updates.bankAccountId : existing.bankAccountId,
      bankName: updates.bankName !== undefined ? String(updates.bankName).trim() : existing.bankName,
      accountNumber: updates.accountNumber !== undefined ? String(updates.accountNumber).trim() : existing.accountNumber,
      ifscCode: updates.ifscCode !== undefined ? String(updates.ifscCode).trim().toUpperCase() : existing.ifscCode,
      paymentMode: updates.paymentMode !== undefined ? updates.paymentMode : existing.paymentMode,
      referenceNo: updates.referenceNo !== undefined ? String(updates.referenceNo).trim() : existing.referenceNo,
      remarks: updates.remarks !== undefined ? String(updates.remarks).trim() : existing.remarks,
      balanceAfter: round2(Number(existing.balanceAfter || 0) + delta),
      updatedAt: now
    };

    await dbHelper.update(RECHARGES_COLLECTION, rechargeId, updatedPayload);
    await dbHelper.update(
      CARDS_COLLECTION,
      card.id,
      {
        balance: newCardBalance,
        totalRecharged: Math.max(0, newTotalRecharged),
        updatedAt: now
      },
      { silent: true }
    );

    return { ...existing, ...updatedPayload, newCardBalance };
  },

  deleteRecharge: async (rechargeId) => {
    const existing = await dbHelper.get(RECHARGES_COLLECTION, rechargeId);
    if (!existing) throw new Error('Recharge entry not found');

    const card = await dbHelper.get(CARDS_COLLECTION, existing.cardId);
    if (card) {
      const amt = round2(existing.amount);
      await dbHelper.update(
        CARDS_COLLECTION,
        card.id,
        {
          balance: round2(Number(card.balance || 0) - amt),
          totalRecharged: Math.max(0, round2(Number(card.totalRecharged || 0) - amt)),
          updatedAt: new Date().toISOString()
        },
        { silent: true }
      );
    }

    return dbHelper.delete(RECHARGES_COLLECTION, rechargeId);
  },

  // ==========================================
  // 3. OTP FUEL ENTRIES (DEDUCTS FROM CARD BALANCE)
  // ==========================================
  listOtpFuelEntries: async () => {
    const list = (await dbHelper.list(OTP_FUEL_COLLECTION)) || [];
    return list.sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
  },

  createOtpFuelEntry: async ({
    date = new Date().toISOString().slice(0, 10),
    company = '',
    subCompany = '',
    ttNumber,
    driverName = '',
    cardId,
    amount,
    ppu,
    litres,
    otpCode = '',
    pumpName = '',
    remarks = '',
    createdBy = 'Admin'
  }) => {
    const cleanTT = String(ttNumber || '').trim().toUpperCase();
    if (!cleanTT) throw new Error('TT No. is required');
    if (!cardId) throw new Error('Please select a Fuel Card');

    const card = await dbHelper.get(CARDS_COLLECTION, cardId);
    if (!card) throw new Error('Selected Fuel Card not found in Card Master');

    const numAmt = round2(amount);
    const numPpu = round2(ppu);
    const numLitres = round2(litres);

    if (!Number.isFinite(numAmt) || numAmt <= 0) throw new Error('Fuel Amount (₹) must be greater than 0');
    if (!Number.isFinite(numPpu) || numPpu <= 0) throw new Error('PPU (₹/L) must be greater than 0');
    if (!Number.isFinite(numLitres) || numLitres <= 0) throw new Error('Litre (L) must be greater than 0');

    const cardBalBefore = round2(card.balance || 0);
    const cardBalAfter = round2(cardBalBefore - numAmt);
    const now = new Date().toISOString();
    const entryId = `otpfuel_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const entry = {
      id: entryId,
      date,
      company: String(company || '').trim(),
      subCompany: String(subCompany || '').trim(),
      ttNumber: cleanTT,
      driverName: String(driverName || '').trim(),
      cardId: card.id,
      cardNumber: card.cardNumber,
      cardName: card.cardName,
      cardBalanceBefore: cardBalBefore,
      cardBalanceAfter: cardBalAfter,
      amount: numAmt,
      ppu: numPpu,
      litres: numLitres,
      otpCode: String(otpCode || '').trim(),
      pumpName: String(pumpName || '').trim(),
      remarks: String(remarks || '').trim(),
      createdBy,
      createdAt: now,
      updatedAt: now
    };

    await dbHelper.create(OTP_FUEL_COLLECTION, entry, entryId);
    await dbHelper.update(
      CARDS_COLLECTION,
      card.id,
      {
        balance: cardBalAfter,
        totalSpent: round2(Number(card.totalSpent || 0) + numAmt),
        updatedAt: now
      },
      { silent: true }
    );

    // Direct Ledger Posting (No passing required for OTP Fuel)
    try {
      const creditBillId = `CRD-${entryId}`;
      await dbHelper.create(
        'creditBills',
        {
          id: creditBillId,
          billNo: entry.otpCode || entryId,
          date: entry.date,
          description: `OTP Fuel ${entry.litres}L @ ₹${entry.ppu}/L (${entry.cardName || entry.cardNumber})`,
          ttNo: entry.ttNumber,
          manager: entry.createdBy,
          amount: entry.amount,
          vendor: entry.pumpName || entry.cardName || 'OTP Fuel Card',
          category: 'OTP Fuel',
          ledgerSync: 'Direct Posted',
          createdAt: now
        },
        creditBillId,
        { silent: true }
      );
    } catch (err) {
      console.warn('[otpFuelService] Direct ledger sync note:', err);
    }

    whatsappApiMasterService.sendModuleNotification(
      'otp-hsd',
      `⛽ *OTP - HSD Fueling Alert*\nTT No. *${entry.ttNumber}* has fuelled *${entry.litres} L* (₹${Number(entry.amount || 0).toLocaleString('en-IN')}) through OTP by Card *${entry.cardName || entry.cardNumber || entry.cardId}*`,
      [],
      {
        variables: {
          ttNumber: entry.ttNumber,
          litres: `${entry.litres} L`,
          amount: `₹${Number(entry.amount || 0).toLocaleString('en-IN')}`,
          cardName: entry.cardName || '-',
          cardNumber: entry.cardNumber || entry.cardId || '-',
          company: entry.company || '-',
          pumpName: entry.pumpName || '-'
        }
      }
    ).catch(() => {});

    return entry;
  },

  updateOtpFuelEntry: async (entryId, updates) => {
    const existing = await dbHelper.get(OTP_FUEL_COLLECTION, entryId);
    if (!existing) throw new Error('OTP Fuel entry not found');

    const oldAmt = round2(existing.amount);
    const newAmt = updates.amount !== undefined ? round2(updates.amount) : oldAmt;
    const newPpu = updates.ppu !== undefined ? round2(updates.ppu) : round2(existing.ppu);
    const newLitres = updates.litres !== undefined ? round2(updates.litres) : round2(existing.litres);

    if (!Number.isFinite(newAmt) || newAmt <= 0) throw new Error('Amount must be greater than 0');
    if (!Number.isFinite(newPpu) || newPpu <= 0) throw new Error('PPU must be greater than 0');
    if (!Number.isFinite(newLitres) || newLitres <= 0) throw new Error('Litre must be greater than 0');

    const newCardId = updates.cardId || existing.cardId;
    const now = new Date().toISOString();
    let newCard = await dbHelper.get(CARDS_COLLECTION, newCardId);
    if (!newCard) throw new Error('Selected Card not found');

    let cardBalBefore = existing.cardBalanceBefore;
    let cardBalAfter = existing.cardBalanceAfter;

    if (newCardId === existing.cardId) {
      const diff = round2(newAmt - oldAmt);
      if (diff !== 0) {
        const updatedBal = round2(Number(newCard.balance || 0) - diff);
        cardBalAfter = round2(Number(existing.cardBalanceBefore || 0) - newAmt);
        await dbHelper.update(
          CARDS_COLLECTION,
          newCard.id,
          {
            balance: updatedBal,
            totalSpent: Math.max(0, round2(Number(newCard.totalSpent || 0) + diff)),
            updatedAt: now
          },
          { silent: true }
        );
      }
    } else {
      // Refund old card and debit new card
      const oldCard = await dbHelper.get(CARDS_COLLECTION, existing.cardId);
      if (oldCard) {
        await dbHelper.update(
          CARDS_COLLECTION,
          oldCard.id,
          {
            balance: round2(Number(oldCard.balance || 0) + oldAmt),
            totalSpent: Math.max(0, round2(Number(oldCard.totalSpent || 0) - oldAmt)),
            updatedAt: now
          },
          { silent: true }
        );
      }
      newCard = await dbHelper.get(CARDS_COLLECTION, newCardId);
      cardBalBefore = round2(newCard.balance || 0);
      cardBalAfter = round2(cardBalBefore - newAmt);
      await dbHelper.update(
        CARDS_COLLECTION,
        newCard.id,
        {
          balance: cardBalAfter,
          totalSpent: round2(Number(newCard.totalSpent || 0) + newAmt),
          updatedAt: now
        },
        { silent: true }
      );
    }

    const payload = {
      ...updates,
      ttNumber: updates.ttNumber ? String(updates.ttNumber).trim().toUpperCase() : existing.ttNumber,
      cardId: newCard.id,
      cardNumber: newCard.cardNumber,
      cardName: newCard.cardName,
      cardBalanceBefore: cardBalBefore,
      cardBalanceAfter: cardBalAfter,
      amount: newAmt,
      ppu: newPpu,
      litres: newLitres,
      updatedAt: now
    };

    await dbHelper.update(OTP_FUEL_COLLECTION, entryId, payload);
    return { ...existing, ...payload };
  },

  deleteOtpFuelEntry: async (entryId) => {
    const existing = await dbHelper.get(OTP_FUEL_COLLECTION, entryId);
    if (!existing) throw new Error('OTP Fuel entry not found');

    const card = await dbHelper.get(CARDS_COLLECTION, existing.cardId);
    if (card) {
      const amt = round2(existing.amount);
      await dbHelper.update(
        CARDS_COLLECTION,
        card.id,
        {
          balance: round2(Number(card.balance || 0) + amt),
          totalSpent: Math.max(0, round2(Number(card.totalSpent || 0) - amt)),
          updatedAt: new Date().toISOString()
        },
        { silent: true }
      );
    }

    return dbHelper.delete(OTP_FUEL_COLLECTION, entryId);
  }
};
