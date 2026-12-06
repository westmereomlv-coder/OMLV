import React, { useState, useEffect } from 'react';
import styles from './TTActionModal.module.css';
import { freightService } from '../../services/freightService';
import { sanitizeNumericInput, toNumber } from '../../utils/numberInput';
import { Calculator, X, CheckCircle, ArrowRight } from 'lucide-react';

export const FreightCalcModal = ({ isOpen, onClose }) => {
  const [rates, setRates] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('OMLV');
  const [selectedSubCompany, setSelectedSubCompany] = useState('Pradeep');
  const [capacityKL, setCapacityKL] = useState(12);
  const [distanceKm, setDistanceKm] = useState('');
  const [rtkm, setRtkm] = useState('');
  const [calcResult, setCalcResult] = useState(null);

  const [selectedRoute, setSelectedRoute] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    loadRates();
  }, [isOpen]);

  // Set default route when subcompany changes
  useEffect(() => {
    if (selectedSubCompany.toLowerCase() === 'reliance') {
      setSelectedRoute('GIRISOLA to ANYWHERE');
    } else if (selectedSubCompany.toLowerCase() === 'kccl') {
      setSelectedRoute('KCCL to ANY PLACE');
    } else {
      setSelectedRoute('');
    }
  }, [selectedSubCompany]);

  const loadRates = async () => {
    try {
      const all = await freightService.listRates();
      setRates(all);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCalculate = () => {
    const subLower = selectedSubCompany.toLowerCase();
    const numericDist = toNumber(distanceKm, 0);
    const numericRtkm = toNumber(rtkm, numericDist);
    
    // Find matching rate config
    const matching = rates.filter(r =>
      r.companyName === selectedCompany &&
      (r.subCompanyName.toLowerCase() === subLower ||
       (subLower.includes('pradeep') && r.subCompanyName.toLowerCase().includes('pradeep')) ||
       (subLower.includes('paradeep') && r.subCompanyName.toLowerCase().includes('pradeep')))
    );

    let applicableRate = null;

    if (subLower.includes('pradeep') || subLower.includes('paradeep')) {
      const isAbove30 = numericDist > 30;
      applicableRate = matching.find(r =>
        Number(r.capacityKL) === Number(capacityKL) &&
        (isAbove30 ? r.distanceSlab === 'ABOVE 30KM' : r.distanceSlab === 'BELOW 30KM')
      );
    } else if (subLower === 'reliance') {
      const isAbove60 = numericDist > 60;
      const targetSlab = isAbove60 ? 'ABOVE 60KM' : 'BELOW 60KM';
      applicableRate = matching.find(r => {
        const routeMatch = !selectedRoute || `${r.routeFrom} to ${r.routeTo}`.toUpperCase() === selectedRoute.toUpperCase();
        return routeMatch && r.distanceSlab === targetSlab;
      });
    } else if (subLower === 'kccl') {
      applicableRate = matching.find(r => {
        if (!selectedRoute) return true;
        const targetTo = selectedRoute.includes('LAKHANPUR') ? 'LAKHANPUR' : 'ANY PLACE';
        return r.routeTo.toUpperCase() === targetTo && (!r.capacityKL || Number(r.capacityKL) === Number(capacityKL));
      });
    } else if (subLower === 'maugalsarai') {
      applicableRate = matching.find(r =>
        Number(r.capacityKL) === Number(capacityKL) &&
        numericDist >= (r.minDistance || 0) &&
        numericDist <= (r.maxDistance || 99999)
      );
    } else {
      applicableRate = matching.find(r =>
        (!r.capacityKL || Number(r.capacityKL) === Number(capacityKL)) &&
        numericDist >= (r.minDistance || 0) &&
        numericDist <= (r.maxDistance || 99999)
      );
    }

    if (!applicableRate) {
      setCalcResult({
        error: `No rate configured for ${selectedCompany}/${selectedSubCompany} at ${capacityKL} KL for distance ${numericDist} KM${selectedRoute ? ` on route ${selectedRoute}` : ''}`
      });
      return;
    }

    const result = freightService.calculateFreight(applicableRate, {
      kl: capacityKL,
      rtkm: numericRtkm,
      distance: numericDist
    });

    setCalcResult(result);
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Calculator size={20} style={{ color: 'var(--primary)' }} />
            <div>
              <h2 className={styles.title}>Precision Freight Calculator</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Test & verify freight rates with exact decimal precision breakdown
              </div>
            </div>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.body}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Company</label>
              <select
                className={styles.formInput}
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
              >
                <option value="OMLV">OMLV</option>
                <option value="OMT">OMT</option>
                <option value="ML">ML</option>
                <option value="BG">BG</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Sub-Company</label>
              <select
                className={styles.formInput}
                value={selectedSubCompany}
                onChange={(e) => setSelectedSubCompany(e.target.value)}
              >
                <option value="Pradeep">Pradeep (Paradeep)</option>
                <option value="KCCL">KCCL</option>
                <option value="Reliance">Reliance</option>
                <option value="MAUGALSARAI">MAUGALSARAI</option>
                <option value="HCCL">HCCL</option>
              </select>
            </div>
          </div>

          {/* Route selector if Reliance or KCCL */}
          {selectedSubCompany.toLowerCase() === 'reliance' && (
            <div className={styles.formGroup} style={{ marginTop: '4px' }}>
              <label className={styles.formLabel}>Reliance Route</label>
              <select
                className={styles.formInput}
                value={selectedRoute}
                onChange={(e) => setSelectedRoute(e.target.value)}
              >
                <option value="KAKINADA to GIRISOLA">KAKINADA to GIRISOLA</option>
                <option value="GIRISOLA to ANYWHERE">GIRISOLA to ANYWHERE</option>
                <option value="VIZAK to GIRISOLA">VIZAK to GIRISOLA</option>
                <option value="VIZAK to ABANIPUR">VIZAK to ABANIPUR</option>
                <option value="ABANIPUR to ANYWHERE">ABANIPUR to ANYWHERE</option>
              </select>
            </div>
          )}

          {selectedSubCompany.toLowerCase() === 'kccl' && (
            <div className={styles.formGroup} style={{ marginTop: '4px' }}>
              <label className={styles.formLabel}>KCCL Route</label>
              <select
                className={styles.formInput}
                value={selectedRoute}
                onChange={(e) => setSelectedRoute(e.target.value)}
              >
                <option value="KCCL to ANY PLACE">KCCL to ANY PLACE (₹3250/KL)</option>
                <option value="KCCL to LAKHANPUR">KCCL to LAKHANPUR (₹2650/KL)</option>
              </select>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Capacity (KL)</label>
              <select
                className={styles.formInput}
                value={capacityKL}
                onChange={(e) => setCapacityKL(Number(e.target.value))}
              >
                {[12, 14, 20, 24, 25, 28, 29, 35].map(kl => (
                  <option key={kl} value={kl}>{kl} KL</option>
                ))}
              </select>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Distance (KM)</label>
              <input
                type="number"
                className={styles.formInput}
                placeholder="e.g. 100"
                value={distanceKm}
                onChange={(e) => setDistanceKm(sanitizeNumericInput(e.target.value))}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>RTKM</label>
              <input
                type="number"
                className={styles.formInput}
                placeholder="e.g. 100"
                value={rtkm}
                onChange={(e) => setRtkm(sanitizeNumericInput(e.target.value))}
              />
            </div>
          </div>

          <button
            type="button"
            className={styles.btnSubmit}
            style={{ width: '100%', marginTop: '6px' }}
            onClick={handleCalculate}
          >
            Calculate Freight Breakdown
          </button>

          {/* Result Card */}
          {calcResult && (
            <div style={{
              background: calcResult.error ? 'var(--danger-light)' : 'var(--success-light)',
              border: `1px solid ${calcResult.error ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
              borderRadius: 'var(--radius-md)',
              padding: '16px',
              marginTop: '10px'
            }}>
              {calcResult.error ? (
                <div style={{ color: 'var(--danger)', fontSize: '13px' }}>{calcResult.error}</div>
              ) : (
                <div>
                  <div style={{ fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)', fontWeight: '700' }}>
                    Calculation Breakdown
                  </div>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: '26px', fontWeight: '800', color: 'var(--text-primary)', margin: '6px 0' }}>
                    {calcResult.formattedAmount}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', fontFamily: 'monospace', background: 'rgba(0,0,0,0.05)', padding: '6px 10px', borderRadius: '4px' }}>
                    Formula: {calcResult.formulaStr}
                  </div>
                  <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                    Rate: <strong>{calcResult.rate}</strong> • Slab: <strong>{calcResult.distanceSlab}</strong> • Capacity: <strong>{calcResult.capacityKL} KL</strong> • RTKM: <strong>{calcResult.rtkm}</strong>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.btnSubmit} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
