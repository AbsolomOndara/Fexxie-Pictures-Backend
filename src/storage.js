import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
const hasS3=Boolean(process.env.S3_ENDPOINT&&process.env.S3_ACCESS_KEY_ID&&process.env.S3_SECRET_ACCESS_KEY);
const s3=hasS3?new S3Client({region:process.env.S3_REGION||'auto',endpoint:process.env.S3_ENDPOINT,credentials:{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}}):null;
const safeName=(name='file')=>name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-|-$/g,'').slice(-120)||'file';
export async function storeFile(file,{privateObject=false}={}){
 const key=`${new Date().toISOString().slice(0,10)}/${randomUUID()}-${safeName(file.originalname)}`;
 if(s3){const bucket=privateObject?process.env.S3_PRIVATE_BUCKET:process.env.S3_BUCKET;if(!bucket)throw new Error(privateObject?'S3_PRIVATE_BUCKET is required for private client files.':'S3_BUCKET is required for public portfolio images.');const base=(process.env.S3_PUBLIC_BASE_URL||'').replace(/\/$/,'');if(!privateObject&&!base)throw new Error('S3_PUBLIC_BASE_URL is required for public gallery uploads.');await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:file.buffer,ContentType:file.mimetype,...(privateObject?{}:{CacheControl:'public, max-age=31536000, immutable'})}));if(privateObject)return `s3://${bucket}/${key}`;return `${base}/${key}`}
 if(process.env.NODE_ENV==='production')throw new Error('Persistent image storage is not configured. Set up S3-compatible storage before accepting uploads.');
 const directory=path.resolve(process.env.LOCAL_UPLOAD_DIR||'./uploads');await fs.mkdir(directory,{recursive:true});const filename=`${randomUUID()}-${safeName(file.originalname)}`;await fs.writeFile(path.join(directory,filename),file.buffer);return `/uploads/${filename}`;
}
export const localUploadsDirectory=()=>path.resolve(process.env.LOCAL_UPLOAD_DIR||'./uploads');
export async function resolveFileUrl(req,url){if(url.startsWith('s3://')){if(!s3)throw new Error('Private file storage is not configured.');const [, , bucket, ...keyParts]=url.split('/');return getSignedUrl(s3,new GetObjectCommand({Bucket:bucket,Key:keyParts.join('/')}),{expiresIn:900})}return url.startsWith('/uploads/')?`${req.protocol}://${req.get('host')}${url}`:url}
