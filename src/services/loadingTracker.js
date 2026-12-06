// Lightweight global reactive activity tracker for database reads and write mutations
let readCount = 0;
let activeActions = []; // Array of { id, label }
let nextActionId = 1;
const listeners = new Set();

const getSnapshot = () => ({
  readCount,
  actionCount: activeActions.length,
  actions: [...activeActions],
  isBusy: readCount > 0 || activeActions.length > 0,
  isActionBusy: activeActions.length > 0,
  currentActionLabel: activeActions.length > 0 ? activeActions[activeActions.length - 1].label : ''
});

let cachedSnapshot = getSnapshot();

const notify = () => {
  cachedSnapshot = getSnapshot();
  listeners.forEach(listener => {
    try {
      listener(cachedSnapshot);
    } catch (e) {
      console.warn('[loadingTracker] listener error:', e);
    }
  });
};

export const loadingTracker = {
  getSnapshot: () => cachedSnapshot,

  subscribe: (listener) => {
    listeners.add(listener);
    listener(cachedSnapshot);
    return () => listeners.delete(listener);
  },

  startRead: () => {
    readCount += 1;
    notify();
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      readCount = Math.max(0, readCount - 1);
      notify();
    };
  },

  startAction: (label = 'Processing...') => {
    const id = nextActionId++;
    activeActions = [...activeActions, { id, label }];
    notify();
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      activeActions = activeActions.filter(a => a.id !== id);
      notify();
    };
  },

  trackRead: async (fn) => {
    const end = loadingTracker.startRead();
    try {
      return await fn();
    } finally {
      end();
    }
  },

  trackAction: async (label, fn) => {
    const end = loadingTracker.startAction(label);
    try {
      return await fn();
    } finally {
      end();
    }
  }
};

