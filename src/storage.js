import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
const hasS3=Boolean(process.env.S3_ENDPOINT&&process.env.S3_ACCESS_KEY_ID&&process.env.S3_SECRET_ACCESS_KEY);
const s3=hasS3?new S3Client({region:process.env.S3_REGION||'auto',endpoint:process.env.S3_ENDPOINT,credentials:{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}}):null;
const safeName=(name='file')=>name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-|-$/g,'').slice(-120)||'file';
const looksLikeStoredGalleryKey=(url)=>{try{return /^\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}-/i.test(decodeURIComponent(new URL(url).pathname.replace(/^\/+/,'')))}catch{return false}};
export async function storeFile(file,{privateObject=false}={}){
 const key=`${new Date().toISOString().slice(0,10)}/${randomUUID()}-${safeName(file.originalname)}`;
 if(s3){const bucket=privateObject?process.env.S3_PRIVATE_BUCKET:process.env.S3_BUCKET;if(!bucket)throw new Error(privateObject?'S3_PRIVATE_BUCKET is required for private client files.':'S3_BUCKET is required for public portfolio images.');await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:file.buffer,ContentType:file.mimetype,...(privateObject?{}:{CacheControl:'public, max-age=31536000, immutable'})}));return `s3://${bucket}/${key}`}
 if(process.env.NODE_ENV==='production')throw new Error('Persistent image storage is not configured. Set up S3-compatible storage before accepting uploads.');
 const directory=path.resolve(process.env.LOCAL_UPLOAD_DIR||'./uploads');await fs.mkdir(directory,{recursive:true});const filename=`${randomUUID()}-${safeName(file.originalname)}`;await fs.writeFile(path.join(directory,filename),file.buffer);return `/uploads/${filename}`;
}
export const localUploadsDirectory=()=>path.resolve(process.env.LOCAL_UPLOAD_DIR||'./uploads');
export function galleryImageUrl(req,url,id){
 if(url.startsWith('s3://'))return `${req.protocol}://${req.get('host')}/api/gallery/${id}/image`;
 if(url.startsWith('/uploads/'))return `${req.protocol}://${req.get('host')}${url}`;
 const base=String(process.env.S3_PUBLIC_BASE_URL||'').replace(/\/$/,'');
 if(base&&url.startsWith(`${base}/`))return `${req.protocol}://${req.get('host')}/api/gallery/${id}/image`;
 if(looksLikeStoredGalleryKey(url))return `${req.protocol}://${req.get('host')}/api/gallery/${id}/image`;
 try{if(/\.r2\.dev$/i.test(new URL(url).hostname))return `${req.protocol}://${req.get('host')}/api/gallery/${id}/image`}catch{}
 return url;
}
function objectKeyFromGalleryUrl(url){
 if(url.startsWith('s3://')){const parts=url.slice(5).split('/');const bucket=parts.shift();if(bucket!==process.env.S3_BUCKET)throw new Error('Gallery image points outside the configured public bucket.');return parts.join('/')}
 const parsed=new URL(url);
 const base=String(process.env.S3_PUBLIC_BASE_URL||'').replace(/\/$/,'');
 let pathname=parsed.pathname;
 if(base){try{const configured=new URL(base);if(configured.hostname===parsed.hostname&&pathname.startsWith(configured.pathname.replace(/\/$/,'')+'/'))pathname=pathname.slice(configured.pathname.replace(/\/$/,'').length)}catch{}}
 const key=decodeURIComponent(pathname.replace(/^\/+/,''));
 if(!key||key.split('/').some(part=>part==='.'||part==='..'))throw new Error('Gallery image object key is invalid.');
 return key;
}
export async function getGalleryObject(url){
 if(url.startsWith('/uploads/'))return null;
 if(!s3||!process.env.S3_BUCKET)throw new Error('Cloudflare R2 image storage is not configured on Render.');
 const key=objectKeyFromGalleryUrl(url);
 return s3.send(new GetObjectCommand({Bucket:process.env.S3_BUCKET,Key:key}));
}
export async function deleteGalleryObject(url){
 if(url.startsWith('/uploads/')){const name=path.basename(url);await fs.rm(path.join(localUploadsDirectory(),name),{force:true});return}
 const base=String(process.env.S3_PUBLIC_BASE_URL||'').replace(/\/$/,'');
 if(!url.startsWith('s3://')&&!(base&&url.startsWith(`${base}/`))&&!looksLikeStoredGalleryKey(url)&&!/\.r2\.dev/i.test(url))return;
 if(!s3||!process.env.S3_BUCKET)return;
 const key=objectKeyFromGalleryUrl(url);
 await s3.send(new DeleteObjectCommand({Bucket:process.env.S3_BUCKET,Key:key}));
}
export async function resolveFileUrl(req,url){if(url.startsWith('s3://')){if(!s3)throw new Error('Private file storage is not configured.');const [, , bucket, ...keyParts]=url.split('/');return getSignedUrl(s3,new GetObjectCommand({Bucket:bucket,Key:keyParts.join('/')}),{expiresIn:900})}return url.startsWith('/uploads/')?`${req.protocol}://${req.get('host')}${url}`:url}
