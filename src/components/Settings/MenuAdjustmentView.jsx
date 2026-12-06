import React, { useState, useEffect } from 'react';
import styles from './MenuAdjustmentView.module.css';
import { NAVIGATION_ITEMS } from '../../data/navigation';
import { userService } from '../../services/userService';
import {
  buildAccessibleNavTree,
  loadUserMenuPreference,
  persistLocalMenuPreference
} from '../../utils/menuOrder';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Lock,
  SlidersHorizontal,
  Folder,
  CheckCircle2
} from 'lucide-react';

export const MenuAdjustmentView = ({ currentUser, onUserUpdated }) => {
  const isSuperAdmin = currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin;

  const hasAccessToItem = (itemOrId, rolesOnly) => {
    const itemId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
    const restrictedRoles = rolesOnly || itemOrId?.rolesOnly;
    if (restrictedRoles && !restrictedRoles.includes(currentUser?.role)) {
      return false;
    }
    const excludedRoles = itemOrId?.rolesExclude;
    if (excludedRoles && excludedRoles.includes(currentUser?.role)) {
      return false;
    }
    if (isSuperAdmin) return true;
    return userService.hasPermission(currentUser, itemId, 'read');
  };

  const [menuTree, setMenuTree] = useState(() => buildAccessibleNavTree(currentUser, hasAccessToItem));
  const [expandedGroups, setExpandedGroups] = useState({});
  const [dragState, setDragState] = useState(null); // { type: 'top' | 'child', id, parentId? }
  const [dropTarget, setDropTarget] = useState(null); // { type: 'top' | 'child', id, parentId? }
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Re-sync tree if logged-in user switches
  useEffect(() => {
    setMenuTree(buildAccessibleNavTree(currentUser, hasAccessToItem));
    setHasUnsavedChanges(false);
  }, [currentUser?.id, currentUser?.userId]);

  const toggleGroupExpand = (groupId) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const toggleAllGroups = (expand) => {
    const next = {};
    menuTree.forEach((g) => {
      if (g.isCategory) next[g.id] = expand;
    });
    setExpandedGroups(next);
  };

  const reorderArray = (arr, fromIndex, toIndex) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length) {
      return arr;
    }
    const copy = [...arr];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    return copy;
  };

  const moveTopGroup = (idx, direction) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= menuTree.length) return;
    setMenuTree((prev) => reorderArray(prev, idx, nextIdx));
    setHasUnsavedChanges(true);
  };

  const moveChildItem = (groupId, childIdx, direction) => {
    setMenuTree((prev) =>
      prev.map((group) => {
        if (group.id !== groupId || !Array.isArray(group.children)) return group;
        const nextIdx = childIdx + direction;
        if (nextIdx < 0 || nextIdx >= group.children.length) return group;
        return {
          ...group,
          children: reorderArray(group.children, childIdx, nextIdx)
        };
      })
    );
    setHasUnsavedChanges(true);
  };

  // Drag handlers for Top-Level Menus
  const handleTopDragStart = (e, groupId) => {
    e.stopPropagation();
    setDragState({ type: 'top', id: groupId });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', groupId);
  };

  const handleTopDragOver = (e, targetGroupId) => {
    if (!dragState || dragState.type !== 'top') return;
    e.preventDefault();
    e.stopPropagation();
    if (dragState.id !== targetGroupId) {
      setDropTarget({ type: 'top', id: targetGroupId });
    }
  };

  const handleTopDrop = (e, targetGroupId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragState || dragState.type !== 'top' || dragState.id === targetGroupId) {
      setDragState(null);
      setDropTarget(null);
      return;
    }
    setMenuTree((prev) => {
      const fromIdx = prev.findIndex((g) => g.id === dragState.id);
      const toIdx = prev.findIndex((g) => g.id === targetGroupId);
      return reorderArray(prev, fromIdx, toIdx);
    });
    setHasUnsavedChanges(true);
    setDragState(null);
    setDropTarget(null);
  };

  // Drag handlers for Submenus — STRICTLY locked inside same parentId
  const handleChildDragStart = (e, parentId, childId) => {
    e.stopPropagation();
    setDragState({ type: 'child', parentId, id: childId });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', childId);
  };

  const handleChildDragOver = (e, targetParentId, targetChildId) => {
    // Reject drop across different parent menus
    if (!dragState || dragState.type !== 'child' || dragState.parentId !== targetParentId) return;
    e.preventDefault();
    e.stopPropagation();
    if (dragState.id !== targetChildId) {
      setDropTarget({ type: 'child', parentId: targetParentId, id: targetChildId });
    }
  };

  const handleChildDrop = (e, targetParentId, targetChildId) => {
    e.preventDefault();
    e.stopPropagation();
    if (
      !dragState ||
      dragState.type !== 'child' ||
      dragState.parentId !== targetParentId ||
      dragState.id === targetChildId
    ) {
      setDragState(null);
      setDropTarget(null);
      return;
    }
    setMenuTree((prev) =>
      prev.map((group) => {
        if (group.id !== targetParentId || !Array.isArray(group.children)) return group;
        const fromIdx = group.children.findIndex((c) => c.id === dragState.id);
        const toIdx = group.children.findIndex((c) => c.id === targetChildId);
        return {
          ...group,
          children: reorderArray(group.children, fromIdx, toIdx)
        };
      })
    );
    setHasUnsavedChanges(true);
    setDragState(null);
    setDropTarget(null);
  };

  const clearDrag = () => {
    setDragState(null);
    setDropTarget(null);
  };

  const handleSaveMenuOrder = async () => {
    setIsSaving(true);
    try {
      const existingPref = loadUserMenuPreference(currentUser);
      const visibleTopIds = menuTree.map((g) => g.id);
      const hiddenTopIds = (existingPref?.topLevelOrder || NAVIGATION_ITEMS.map((i) => i.id)).filter(
        (id) => !visibleTopIds.includes(id)
      );
      const topLevelOrder = [...visibleTopIds, ...hiddenTopIds];

      const childrenOrder = { ...(existingPref?.childrenOrder || {}) };
      menuTree.forEach((group) => {
        if (!group.isCategory || !Array.isArray(group.children)) return;
        const origGroup = NAVIGATION_ITEMS.find((n) => n.id === group.id);
        const visibleChildIds = group.children.map((c) => c.id);
        const origChildIds = (origGroup?.children || []).map((c) => c.id);
        const hiddenChildIds = origChildIds.filter((cid) => !visibleChildIds.includes(cid));
        childrenOrder[group.id] = [...visibleChildIds, ...hiddenChildIds];
      });

      const nextPreference = {
        topLevelOrder,
        childrenOrder,
        updatedAt: new Date().toISOString()
      };

      persistLocalMenuPreference(currentUser, nextPreference);

      const userDocId = currentUser?.id || currentUser?.uid;
      if (userDocId) {
        try {
          await userService.updateUser(userDocId, { menuPreference: nextPreference });
        } catch (dbErr) {
          console.warn('Firestore user menuPreference sync note:', dbErr);
        }
      }

      const updatedSession = {
        ...currentUser,
        menuPreference: nextPreference
      };
      localStorage.setItem('omlv_session_user', JSON.stringify(updatedSession));
      if (onUserUpdated) {
        onUserUpdated(updatedSession);
      }

      setHasUnsavedChanges(false);
      alert('✓ Sidebar menu layout saved! Your left sidebar now reflects your custom arrangement.');
    } catch (err) {
      alert(err.message || 'Failed to save menu arrangement');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefault = async () => {
    if (!window.confirm('Reset your left sidebar menu order back to the system default?')) return;
    setIsSaving(true);
    try {
      persistLocalMenuPreference(currentUser, null);
      const userDocId = currentUser?.id || currentUser?.uid;
      if (userDocId) {
        try {
          await userService.updateUser(userDocId, { menuPreference: null });
        } catch (dbErr) {
          console.warn('Firestore user menuPreference reset note:', dbErr);
        }
      }
      const updatedSession = { ...currentUser, menuPreference: null };
      localStorage.setItem('omlv_session_user', JSON.stringify(updatedSession));
      if (onUserUpdated) onUserUpdated(updatedSession);

      setMenuTree(buildAccessibleNavTree(updatedSession, hasAccessToItem));
      setHasUnsavedChanges(false);
      alert('✓ Sidebar menu order reset to default.');
    } finally {
      setIsSaving(false);
    }
  };

  const anyExpanded = menuTree.some((g) => g.isCategory && expandedGroups[g.id]);

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar-split">
        <span className={styles.userBadge}>
          Layout for: {currentUser?.name || currentUser?.userId || 'Current User'} ({currentUser?.role || 'Staff'})
        </span>

        <div className="omlv-toolbar-actions">
          <button
            type="button"
            className="omlv-btn"
            onClick={() => toggleAllGroups(!anyExpanded)}
          >
            {anyExpanded ? 'Collapse All Submenus' : 'Expand All Submenus'}
          </button>

          <button
            type="button"
            className="omlv-btn"
            onClick={handleResetDefault}
            disabled={isSaving}
          >
            <RotateCcw size={14} />
            <span>Reset Default</span>
          </button>

          <button
            type="button"
            className="omlv-btn omlv-btn-primary"
            onClick={handleSaveMenuOrder}
            disabled={isSaving}
          >
            <Save size={15} />
            <span>{isSaving ? 'Saving...' : hasUnsavedChanges ? 'Save Menu Layout *' : 'Save Menu Layout'}</span>
          </button>
        </div>
      </div>

      {/* Strict Submenu Containment Notice */}
      <div className={styles.ruleBanner}>
        <Lock size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
        <span>
          Main menus can be placed in any order. Submenus can only be reordered inside their own parent menu (they cannot be moved into another menu).
        </span>
        {!hasUnsavedChanges && (
          <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#059669', fontSize: '11.5px' }}>
            <CheckCircle2 size={14} /> Synced
          </span>
        )}
      </div>

      {/* Interactive Drag & Drop Tree */}
      <div className={styles.listWrapper}>
        {menuTree.map((group, idx) => {
          const IconComponent =
            typeof group.icon === 'function' || (typeof group.icon === 'object' && group.icon !== null)
              ? group.icon
              : Folder;
          const isExpanded = Boolean(expandedGroups[group.id]);
          const isDragging = dragState?.type === 'top' && dragState.id === group.id;
          const isDropTarget = dropTarget?.type === 'top' && dropTarget.id === group.id;

          return (
            <div
              key={group.id}
              className={`${styles.groupCard} ${isDragging ? styles.groupCardDragging : ''} ${isDropTarget ? styles.groupCardDropTarget : ''}`}
              draggable
              onDragStart={(e) => handleTopDragStart(e, group.id)}
              onDragOver={(e) => handleTopDragOver(e, group.id)}
              onDrop={(e) => handleTopDrop(e, group.id)}
              onDragEnd={clearDrag}
            >
              <div className={styles.groupHeader}>
                <div className={styles.groupLeft}>
                  <span className={styles.dragGrip} title="Drag to reorder main menu">
                    <GripVertical size={17} />
                  </span>
                  <span className={styles.orderBadge}>#{idx + 1}</span>
                  <span className={styles.iconBox}>
                    <IconComponent size={16} />
                  </span>
                  <span className={styles.groupTitle}>{group.label}</span>
                  {group.isCategory && (
                    <span className={styles.groupMeta}>
                      ({group.children?.length || 0} Submenus)
                    </span>
                  )}
                </div>

                <div className={styles.rowControls}>
                  {group.isCategory && (
                    <button
                      type="button"
                      className={styles.expandBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleGroupExpand(group.id);
                      }}
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <span>{isExpanded ? 'Hide Submenus' : 'Adjust Submenus'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={styles.moveBtn}
                    disabled={idx === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveTopGroup(idx, -1);
                    }}
                    title="Move Up"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.moveBtn}
                    disabled={idx === menuTree.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveTopGroup(idx, 1);
                    }}
                    title="Move Down"
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>
              </div>

              {/* Nested Submenu Drag & Drop Zone (Strictly Same-Parent Scoped) */}
              {group.isCategory && isExpanded && (
                <div className={styles.subList}>
                  <div className={styles.subListHint}>
                    <Lock size={11} />
                    <span>Reorder submenus inside &ldquo;{group.label}&rdquo;:</span>
                  </div>
                  {(group.children || []).map((sub, subIdx) => {
                    const isChildDragging =
                      dragState?.type === 'child' &&
                      dragState.parentId === group.id &&
                      dragState.id === sub.id;
                    const isChildTarget =
                      dropTarget?.type === 'child' &&
                      dropTarget.parentId === group.id &&
                      dropTarget.id === sub.id;

                    return (
                      <div
                        key={sub.id}
                        className={`${styles.subCard} ${isChildDragging ? styles.subCardDragging : ''} ${isChildTarget ? styles.subCardDropTarget : ''}`}
                        draggable
                        onDragStart={(e) => handleChildDragStart(e, group.id, sub.id)}
                        onDragOver={(e) => handleChildDragOver(e, group.id, sub.id)}
                        onDrop={(e) => handleChildDrop(e, group.id, sub.id)}
                        onDragEnd={clearDrag}
                      >
                        <div className={styles.groupLeft}>
                          <span className={styles.dragGrip} title="Drag to reorder submenu">
                            <GripVertical size={15} />
                          </span>
                          <span className={styles.orderBadge}>{idx + 1}.{subIdx + 1}</span>
                          <span className={styles.subTitle}>{sub.label}</span>
                        </div>

                        <div className={styles.rowControls}>
                          <button
                            type="button"
                            className={styles.moveBtn}
                            disabled={subIdx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveChildItem(group.id, subIdx, -1);
                            }}
                            title="Move Submenu Up"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            className={styles.moveBtn}
                            disabled={subIdx === group.children.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveChildItem(group.id, subIdx, 1);
                            }}
                            title="Move Submenu Down"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
