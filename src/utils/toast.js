// Lightweight global toast event bus & native alert() replacement

const listeners = new Set();
let toastCounter = 0;

const emit = (payload) => {
  const item = {
    id: `toast_${Date.now()}_${++toastCounter}`,
    type: payload.type || 'info', // 'success' | 'error' | 'warning' | 'info'
    message: String(payload.message ?? ''),
    duration: payload.duration ?? (payload.type === 'error' ? 5000 : 3500)
  };
  listeners.forEach((fn) => fn(item));
  return item.id;
};

export const toast = {
  subscribe: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  success: (message, duration) => emit({ type: 'success', message, duration }),
  error: (message, duration) => emit({ type: 'error', message, duration }),
  warning: (message, duration) => emit({ type: 'warning', message, duration }),
  info: (message, duration) => emit({ type: 'info', message, duration }),
  fromAlert: (rawMessage) => {
    const msg = String(rawMessage ?? '').trim();
    if (!msg) return;
    const lower = msg.toLowerCase();
    if (
      lower.includes('failed') ||
      lower.includes('error') ||
      lower.includes('denied') ||
      lower.includes('invalid') ||
      lower.includes('cannot ')
    ) {
      return emit({ type: 'error', message: msg, duration: 5000 });
    }
    if (
      lower.includes('please ') ||
      lower.includes('required') ||
      lower.includes('select ') ||
      lower.includes('minimum') ||
      lower.includes('warning') ||
      lower.includes('missing')
    ) {
      return emit({ type: 'warning', message: msg, duration: 4200 });
    }
    return emit({ type: 'success', message: msg, duration: 3500 });
  }
};

let isAlertInstalled = false;

export const installGlobalAlertToast = () => {
  if (typeof window === 'undefined' || isAlertInstalled) return;
  isAlertInstalled = true;
  window.alert = (msg) => {
    toast.fromAlert(msg);
  };
};
