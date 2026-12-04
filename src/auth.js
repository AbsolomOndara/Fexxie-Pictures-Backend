import jwt from 'jsonwebtoken';
import { query } from './db.js';
export function requireAuth(req,res,next){
 const token=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):null;
 if(!token)return res.status(401).json({message:'Please sign in to continue.'});
 try{req.auth=jwt.verify(token,process.env.JWT_SECRET);next()}catch{return res.status(401).json({message:'Your session expired. Please sign in again.'})}
}
export function requireAdmin(req,res,next){if(req.auth?.role!=='admin')return res.status(403).json({message:'Studio administrator access is required.'});next()}
export async function clientFor(req,res,next){try{const {rows}=await query('SELECT id,name,email,role FROM users WHERE id=$1',[req.auth.id]);if(!rows[0])return res.status(401).json({message:'Account not found.'});req.user=rows[0];next()}catch(e){next(e)}}
export function createToken(user){return jwt.sign({id:user.id,role:user.role},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'7d'})}
