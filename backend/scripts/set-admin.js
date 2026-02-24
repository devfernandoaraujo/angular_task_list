/**
 * One-off script to grant admin role to a user via Firebase custom claims.
 * 
 * Usage:
 *   node scripts/set-admin.js <userEmail>
 * 
 * Example:
 *   node scripts/set-admin.js admin@example.com
 */
require('dotenv').config();

const { getFirebaseApp, getAuth } = require('../src/config/firebase');

const email = process.argv[2];

if (!email) {
  console.error('Usage: node scripts/set-admin.js <userEmail>');
  process.exit(1);
}

async function setAdminRole(email) {
  getFirebaseApp();
  const auth = getAuth();

  try {
    // Look up the user by email
    const user = await auth.getUserByEmail(email);
    console.log(`Found user: ${user.uid} (${user.email})`);

    // Set custom claim — this is what hasAdminClaim() checks in Firestore rules
    // and what requireRole('admin') checks in the backend middleware
    await auth.setCustomUserClaims(user.uid, { role: 'admin' });

    console.log(`✅ Admin role granted to ${email}`);
    console.log('The user must sign out and sign back in for the new claim to take effect.');

  } catch (err) {
    console.error('❌ Failed:', err.message);
    process.exit(1);
  }
}

setAdminRole(email).then(() => process.exit(0));