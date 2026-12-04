import 'dotenv/config';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { query, pool } from './db.js';
import { ensureReviewSchema } from './review-schema.js';
import { ensureGalleryCategories } from './gallery-categories.js';
const schema=await fs.readFile(new URL('./schema.sql',import.meta.url),'utf8');
try{
 await query(schema);
 await ensureReviewSchema(query);
 await ensureGalleryCategories(query);
 const defaults=[
  ['Weddings & celebrations','The big promises, the small glances, the dance floor after dark.','From KSh 35,000','Weddings'],
  ['Portraits & studio','Honest, expressive portraits made to feel like you.','From KSh 5,000','Portraits'],
  ['Brand & commercial','Visuals that make your work unmistakably yours.','Custom quotation','Commercial'],
  ['Events & sports','The atmosphere, the action, the moments that move fast.','Custom quotation','Events'],
  ['Beach & outdoor','Easygoing sessions shaped by the light and the coast.','From KSh 8,000','Outdoor'],
  ['Commercial films','Short-form films with a point of view and a pulse.','Custom quotation','Film']
 ];
 for(const row of defaults) await query(`INSERT INTO services(name,description,price,category) SELECT $1,$2,$3,$4 WHERE NOT EXISTS(SELECT 1 FROM services WHERE name=$1)`,row);
 console.log('Database schema and starter services are ready.');
}catch(error){console.error(error);process.exitCode=1}finally{await pool.end()}
