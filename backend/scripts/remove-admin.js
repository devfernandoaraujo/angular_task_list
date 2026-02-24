/**
 * One-off script to remove admin role from a user.
 * 
 * Usage:
 *   node scripts/remove-admin.js <userEmail>
 */
require('dotenv').config();

const { getFirebaseApp, getAuth } = require('../src/config/firebase');

const email = process.argv[2];

if (!email) {
  console.error('Usage: node scripts/remove-admin.js <userEmail>');
  process.exit(1);
}

async function removeAdminRole(email) {
  getFirebaseApp();
  const auth = getAuth();

  try {
    const user = await auth.getUserByEmail(email);
    await auth.setCustomUserClaims(user.uid, { role: 'user' });
    console.log(`✅ Admin role removed from ${email}`);
  } catch (err) {
    console.error('❌ Failed:', err.message);
    process.exit(1);
  }
}

removeAdminRole(email).then(() => process.exit(0));