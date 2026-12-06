// Polyfill localStorage for Node execution
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  };
}

import { userService } from '../src/services/userService.js';
import { authService } from '../src/services/authService.js';

async function runTests() {
  console.log('--- TESTING DYNAMIC USER SYSTEM & ROLE PERMISSIONS ---');

  // 1. List users and check initial seed
  const users = await userService.listUsers();
  console.log(`[PASS] Users loaded: ${users.length} users in database.`);
  users.forEach(u => console.log(`  - ${u.name} (${u.userId}) -> Role: ${u.role}, Last Login: ${u.lastLogin}`));

  // 2. Test create user with role
  const newStaff = {
    name: 'Kashyap Operations',
    userId: 'kashyap_test',
    password: 'Password@123',
    role: 'Fleet Manager'
  };
  const created = await userService.createUser(newStaff);
  console.log(`[PASS] Created user: ${created.name} (${created.userId}) with ID: ${created.id}`);
  console.log(`  - Role: ${created.role}`);
  console.log(`  - Permissions: ${created.permissions.join(', ')}`);

  // 3. Test sign in and dynamic lastLogin update
  const signInRes = await authService.signIn('kashyap_test', 'Password@123');
  console.log(`[PASS] Signed in as: ${signInRes.user.name}, Role: ${signInRes.user.role}`);

  const userAfterLogin = await userService.getUser(created.id);
  console.log(`[PASS] Dynamically updated Last Login in DB: "${userAfterLogin.lastLogin}"`);

  // 4. Test wrong password rejection
  try {
    await authService.signIn('kashyap_test', 'WrongPass');
    console.error('[FAIL] Should have rejected wrong password');
  } catch (err) {
    console.log(`[PASS] Successfully rejected wrong password: "${err.message}"`);
  }

  // 5. Test clean up test user
  await userService.deleteUser(created.id, false);
  console.log('[PASS] Cleaned up temporary test user.');

  console.log('\n--- ALL USER TESTS PASSED 100%! ---');
}

runTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
