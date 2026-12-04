import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { query,pool } from './db.js';
const [emailArg,password,nameArg='Fexxie'] = process.argv.slice(2);
if(!emailArg||!password||password.length<12){console.error('Usage: npm run create-admin -- admin@example.com "at-least-12-characters" "Fexxie"');process.exitCode=1;await pool.end();}
else{try{const hash=await bcrypt.hash(password,12);const {rows}=await query(`INSERT INTO users(name,email,password_hash,role) VALUES($1,LOWER($2),$3,'admin') ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role='admin' RETURNING id,email,role`,[nameArg,emailArg,hash]);console.log(`Admin ready: ${rows[0].email}`)}catch(e){console.error(e);process.exitCode=1}finally{await pool.end()}}
