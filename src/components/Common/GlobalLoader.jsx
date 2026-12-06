import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { loadingTracker } from '../../services/loadingTracker';
import styles from './GlobalLoader.module.css';

export const GlobalLoader = () => {
  const [state, setState] = useState(() => loadingTracker.getSnapshot());

  useEffect(() => {
    return loadingTracker.subscribe(setState);
  }, []);

  if (!state.isBusy) return null;

  return (
    <>
      {/* Top thin animated progress bar for every read and write */}
      <div className={styles.topBarTrack} aria-hidden="true">
        <div className={styles.topBarRunner} />
      </div>

      {/* Subtle corner badge when fetching/loading records */}
      {state.readCount > 0 && !state.isActionBusy && (
        <div className={styles.readPill} role="status" aria-live="polite">
          <Loader2 size={15} className="omlv-spin" />
          <span>Loading data...</span>
        </div>
      )}

      {/* Blocking action card when creating, updating, deleting, approving, etc. */}
      {state.isActionBusy && (
        <div className={styles.actionBackdrop} role="status" aria-live="assertive">
          <div className={styles.actionCard}>
            <div className={styles.ringWrap}>
              <Loader2 size={26} className="omlv-spin" />
            </div>
            <div className={styles.actionTitle}>
              {state.currentActionLabel || 'Processing...'}
            </div>
            <div className={styles.actionSub}>
              Please wait while syncing changes with database...
            </div>
          </div>
        </div>
      )}
    </>
  );
};

