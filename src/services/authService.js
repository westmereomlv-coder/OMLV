import { auth, isFirebaseConfigured } from '../config/firebase.js';
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut
} from 'firebase/auth';
import { userService } from './userService.js';

export const authService = {
  getCurrentUser: () => {
    try {
      const stored = localStorage.getItem('omlv_session_user');
      if (stored) {
        return JSON.parse(stored);
      }
      return null;
    } catch {
      return null;
    }
  },

  signIn: async (userId, password) => {
    if (!userId || !password) {
      throw new Error('Please enter both User ID and Password.');
    }

    const cleanId = userId.trim();
    const cleanPass = password.trim();

    // 1. Verify against dynamic users in database
    const allUsers = await userService.listUsers(true);
    const matched = allUsers.find(u =>
      (u.userId && u.userId.toLowerCase() === cleanId.toLowerCase()) ||
      (u.name && u.name.toLowerCase() === cleanId.toLowerCase())
    );

    if (matched) {
      if (matched.status === 'Inactive' || matched.isActive === false) {
        throw new Error('This user account is deactivated. Please contact Super Administrator.');
      }
      if (matched.password && matched.password !== cleanPass) {
        throw new Error('Incorrect password. Please verify your credentials.');
      }

      // Record successful login timestamp in the database!
      const updated = await userService.recordLogin(matched.id);

      const sessionUser = {
        uid: matched.id,
        id: matched.id,
        userId: matched.userId,
        name: matched.name,
        displayName: matched.name,
        role: matched.role,
        portalType: matched.portalType || null,
        pumpId: matched.pumpId || null,
        companyName: matched.companyName || null,
        permissions: userService.normalizeUserPermissions(matched.permissions, matched.role),
        menuPreference: matched.menuPreference || null,
        lastLogin: updated?.lastLogin || 'Just now',
        isSuperAdmin: matched.role === 'Super Administrator'
      };

      localStorage.setItem('omlv_session_user', JSON.stringify(sessionUser));
      return { success: true, user: sessionUser };
    }

    // 2. Direct default login for PUPU
    if (cleanId.toUpperCase() === 'PUPU' && cleanPass === 'PUPU@7777') {
      const admin = await userService.ensureDefaultAdmin();
      const updated = await userService.recordLogin(admin.id);
      const sessionUser = {
        uid: admin.id,
        id: admin.id,
        userId: 'PUPU',
        name: 'PUPU (Admin Master)',
        displayName: 'PUPU',
        role: 'Super Administrator',
        permissions: userService.getDefaultPermissionsForRole('Super Administrator'),
        menuPreference: admin.menuPreference || null,
        lastLogin: updated?.lastLogin || 'Just now',
        isSuperAdmin: true
      };
      localStorage.setItem('omlv_session_user', JSON.stringify(sessionUser));
      return { success: true, user: sessionUser };
    }

    // 3. Firebase Auth fallback if configured
    if (isFirebaseConfigured && auth) {
      try {
        const userCred = await signInWithEmailAndPassword(auth, cleanId, cleanPass);
        const sessionUser = {
          uid: userCred.user.uid,
          id: userCred.user.uid,
          userId: cleanId,
          name: userCred.user.displayName || cleanId,
          displayName: userCred.user.displayName || cleanId,
          role: 'Super Administrator',
          permissions: userService.getDefaultPermissionsForRole('Super Administrator'),
          lastLogin: 'Just now',
          isSuperAdmin: true
        };
        localStorage.setItem('omlv_session_user', JSON.stringify(sessionUser));
        return { success: true, user: sessionUser };
      } catch (err) {
        throw new Error(err.message || 'Firebase authentication failed');
      }
    }

    throw new Error(`User ID "${cleanId}" not found in system.`);
  },

  signOut: async () => {
    if (isFirebaseConfigured && auth) {
      try {
        await firebaseSignOut(auth);
      } catch (e) {
        console.warn('Firebase signout warning:', e);
      }
    }
    localStorage.removeItem('omlv_session_user');
    return { success: true };
  }
};
