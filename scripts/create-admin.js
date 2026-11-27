/**
 * Creates an admin account in ONE command:
 *  1. Creates (or finds) the user in Firebase Authentication
 *  2. Adds them to the PostgreSQL `admins` table
 *
 * Usage (from the backend folder):
 *   node scripts/create-admin.js <email> <password> "<name>"
 *
 * Example:
 *   node scripts/create-admin.js admin@example.com MyStrongPass123 "Rahul"
 *
 * Needs backend/.env to have the Firebase Admin SDK + PostgreSQL values filled in.
 */
require('dotenv').config();
const admin = require('../src/config/firebase');
const pool = require('../src/config/db');

(async () => {
  const [email, password, name] = process.argv.slice(2);

  if (!email || !password) {
    console.log('Usage: node scripts/create-admin.js <email> <password> "<name>"');
    process.exit(1);
  }
  if (password.length < 6) {
    console.log('Password must be at least 6 characters (Firebase rule).');
    process.exit(1);
  }

  try {
    let user;
    try {
      user = await admin.auth().getUserByEmail(email); // already exists in Firebase
      console.log('Firebase user already exists, reusing:', user.uid);
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
      user = await admin.auth().createUser({ email, password });
      console.log('Firebase user created:', user.uid);
    }

    await pool.query(
      `INSERT INTO admins (firebase_uid, name, email) VALUES ($1, $2, $3)
       ON CONFLICT (firebase_uid) DO NOTHING`,
      [user.uid, name || 'Admin', email]
    );

    console.log(`Admin ready: ${email}`);
    console.log('You can now log in on the Admin Dashboard (http://localhost:3001).');
  } catch (e) {
    console.error('Failed:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
    process.exit();
  }
})();
