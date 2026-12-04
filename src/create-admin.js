import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { query, pool } from './db.js';

const [emailArg, passwordArg, nameArg] = process.argv.slice(2);
const email = String(emailArg || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(passwordArg || process.env.ADMIN_PASSWORD || '');
const name = String(nameArg || process.env.ADMIN_NAME || 'Fexxie').trim().slice(0, 120);
const validEmail = /^\S+@\S+\.\S+$/.test(email);
const hasSpecialCharacter = /[^A-Za-z0-9\s]/.test(password);

try {
  if (!validEmail || !name || password.length < 12 || !hasSpecialCharacter) {
    throw new Error('Set ADMIN_EMAIL, ADMIN_NAME, and an ADMIN_PASSWORD of at least 12 characters with one special character, or pass them as command arguments.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    `INSERT INTO users(name,email,password_hash,role)
     VALUES($1,$2,$3,'admin')
     ON CONFLICT(email) DO UPDATE
       SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role='admin'
     RETURNING id,email,role`,
    [name, email, passwordHash],
  );
  console.log(`Admin account ready for ${rows[0].email}. Password stored as a bcrypt hash.`);
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
