import { NAVIGATION_ITEMS } from '../data/navigation';

export const getUserStorageKey = (user) => {
  const idPart = user?.id || user?.uid || user?.userId || 'guest';
  return `omlv_menu_pref_${String(idPart).toLowerCase()}`;
};

export const loadUserMenuPreference = (user) => {
  if (!user) return null;
  if (user.menuPreference && Array.isArray(user.menuPreference.topLevelOrder)) {
    return user.menuPreference;
  }
  try {
    const raw = localStorage.getItem(getUserStorageKey(user));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.topLevelOrder)) return parsed;
    }
  } catch {
    // ignore storage parse error
  }
  return null;
};

export const persistLocalMenuPreference = (user, pref) => {
  try {
    if (pref) {
      localStorage.setItem(getUserStorageKey(user), JSON.stringify(pref));
    } else {
      localStorage.removeItem(getUserStorageKey(user));
    }
  } catch {
    // ignore storage error
  }
};

/**
 * Reorders items in a list according to a saved array of IDs while appending
 * any new or unrecorded items cleanly in their original sequence.
 */
const orderByIdList = (list, orderIds = []) => {
  if (!Array.isArray(list) || list.length === 0) return [];
  if (!Array.isArray(orderIds) || orderIds.length === 0) return [...list];

  const rankMap = new Map();
  orderIds.forEach((id, idx) => rankMap.set(id, idx));

  return [...list]
    .map((item, originalIdx) => ({
      item,
      originalIdx,
      rank: rankMap.has(item.id) ? rankMap.get(item.id) : orderIds.length + originalIdx
    }))
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.item);
};

/**
 * Applies a user's saved { topLevelOrder, childrenOrder } strictly preserving
 * parent-child ownership (a submenu can only ever be ordered inside its own parent).
 */
export const applyMenuPreference = (items = NAVIGATION_ITEMS, pref = null) => {
  if (!pref) return items;
  const orderedTop = orderByIdList(items, pref.topLevelOrder || []);
  const childrenMap = pref.childrenOrder || {};

  return orderedTop.map((group) => {
    if (!group.isCategory || !Array.isArray(group.children)) return group;
    const childOrderIds = childrenMap[group.id] || [];
    return {
      ...group,
      children: orderByIdList(group.children, childOrderIds)
    };
  });
};

export const buildAccessibleNavTree = (currentUser, hasAccessFn) => {
  const pref = loadUserMenuPreference(currentUser);
  const orderedBase = applyMenuPreference(NAVIGATION_ITEMS, pref);

  return orderedBase
    .map((group) => {
      if (!group.isCategory) {
        return hasAccessFn(group) ? { ...group } : null;
      }
      if (group.rolesOnly && !group.rolesOnly.includes(currentUser?.role)) {
        return null;
      }
      const accessibleChildren = (group.children || []).filter((child) => hasAccessFn(child));
      if (accessibleChildren.length === 0) return null;
      return {
        ...group,
        children: accessibleChildren
      };
    })
    .filter(Boolean);
};
