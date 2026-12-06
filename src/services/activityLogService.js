import { dbHelper } from './dbHelper.js';
import { authService } from './authService.js';

export const activityLogService = {
  logActivity: async ({
    action = 'CREATE',
    module = 'System',
    title = '',
    details = '',
    count = 1,
    userName = '',
    userRole = ''
  }) => {
    try {
      const currentUser = authService.getCurrentUser();
      const resolvedUser = userName || currentUser?.name || currentUser?.displayName || 'PUPU (Admin Master)';
      const resolvedRole = userRole || currentUser?.role || 'Super Administrator';
      const nowIso = new Date().toISOString();

      const entry = await dbHelper.create('activityLogs', {
        action: String(action).toUpperCase(),
        module,
        title: title || `${action} in ${module}`,
        details,
        count: Number(count) || 1,
        userName: resolvedUser,
        userRole: resolvedRole,
        createdAt: nowIso
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('omlv-activity-logged', { detail: entry }));
      }
      return entry;
    } catch (e) {
      console.warn('[activityLogService] Could not record activity:', e.message);
      return null;
    }
  },

  listActivities: async () => {
    try {
      const list = (await dbHelper.list('activityLogs', {}, 'createdAt', 'desc')) || [];
      return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } catch (e) {
      console.warn('[activityLogService] Failed to list activities:', e.message);
      return [];
    }
  }
};
