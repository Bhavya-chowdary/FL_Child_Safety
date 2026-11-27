import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { db } from './database.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));
const uploadsDir = path.resolve('uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

const upload = multer({ storage: multer.diskStorage({
  destination: uploadsDir,
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
}), limits: { fileSize: 10 * 1024 * 1024 } });

const auth = (roles = []) => (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'change-this-local-demo-secret');
    if (roles.length && !roles.includes(payload.role)) return res.status(403).json({ message: 'Forbidden' });
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
};

const sendEmail = async ({ to, subject, html, attachment }) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) return 'NOT_CONFIGURED';
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD }
  });
  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to, subject, html,
    ...(attachment ? { attachments: [{ filename: 'unknown-person.jpg', path: path.resolve(attachment) }] } : {})
  });
  return 'SENT';
};

app.post('/api/auth/login', (req, res) => {
  const { email, password, role } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').get(email);
  if (!user || !bcrypt.compareSync(password || '', user.password_hash) || (role && user.role !== role)) {
    return res.status(401).json({ message: 'Incorrect email, password, or login type' });
  }
  const token = jwt.sign({ id: user.id, role: user.role, name: user.name, email: user.email }, process.env.JWT_SECRET || 'change-this-local-demo-secret', { expiresIn: '12h' });
  res.json({ token, user: { id: user.id, role: user.role, name: user.name, email: user.email } });
});

app.get('/api/auth/me', auth(), (req, res) => res.json({ user: req.user }));

const saveDataImage = (dataUrl) => {
  if (!dataUrl?.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:image\/([a-z]+);base64,(.+)$/);
  if (!match) return null;
  const filename = `capture-${Date.now()}-${Math.random().toString(16).slice(2)}.${match[1]}`;
  fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(match[2], 'base64'));
  return `/uploads/${filename}`;
};

app.post('/api/children', auth(['TEACHER']), (req, res) => {
  const b = req.body;
  if (!b.name || !b.descriptor) return res.status(400).json({ message: 'Child name and registered face are required' });
  const photograph = saveDataImage(b.photograph);
  const childCode = b.childCode || `CH-${Date.now().toString().slice(-8)}`;
  const result = db.prepare('INSERT INTO children(child_code,name,dob,gender,class_group,emergency_contact,photograph,face_descriptor) VALUES (?,?,?,?,?,?,?,?)')
    .run(childCode,b.name,b.dob,b.gender,b.class_group,b.emergency_contact,photograph,JSON.stringify(b.descriptor));
  db.prepare('INSERT INTO face_descriptors(subject_type,subject_id,descriptor,photograph) VALUES (?,?,?,?)')
    .run('CHILD',result.lastInsertRowid,JSON.stringify(b.descriptor),photograph);
  db.prepare('INSERT INTO audit_logs(user_id,action,details) VALUES (?,?,?)').run(req.user.id,'REGISTER_CHILD',`Registered ${b.name}`);
  res.status(201).json(db.prepare('SELECT * FROM children WHERE id=?').get(result.lastInsertRowid));
});
app.get('/api/children', auth(['TEACHER','PARENT']), (req, res) => {
  if (req.user.role === 'PARENT') {
    const rows = db.prepare(`
      SELECT c.* FROM children c JOIN child_parent_relationships r ON r.child_id=c.id
      JOIN parents p ON p.id=r.parent_id WHERE p.user_id=? AND c.active=1
    `).all(req.user.id);
    return res.json(rows);
  }
  res.json(db.prepare('SELECT * FROM children ORDER BY id DESC').all());
});
app.patch('/api/children/:id/status', auth(['TEACHER']), (req, res) => {
  db.prepare('UPDATE children SET active=? WHERE id=?').run(req.body.active ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

app.post('/api/parents', auth(['TEACHER']), (req, res) => {
  const b = req.body;
  if (!b.name || !b.email || !b.password || !b.childIds?.length || !b.descriptor) return res.status(400).json({ message: 'Complete parent details, child selection, and face registration are required' });
  if (db.prepare('SELECT id FROM users WHERE email=?').get(b.email)) return res.status(409).json({ message: 'Email already registered' });
  const passwordHash = bcrypt.hashSync(b.password,10);
  const userResult = db.prepare('INSERT INTO users(name,email,username,password_hash,role) VALUES (?,?,?,?,?)')
    .run(b.name,b.email,b.username || b.email,passwordHash,'PARENT');
  const photograph = saveDataImage(b.photograph);
  const parentResult = db.prepare('INSERT INTO parents(user_id,name,relationship,email,mobile,address,photograph,face_descriptor) VALUES (?,?,?,?,?,?,?,?)')
    .run(userResult.lastInsertRowid,b.name,b.relationship,b.email,b.mobile,b.address,photograph,JSON.stringify(b.descriptor));
  const link = db.prepare('INSERT OR IGNORE INTO child_parent_relationships(child_id,parent_id) VALUES (?,?)');
  b.childIds.forEach(id => link.run(id,parentResult.lastInsertRowid));
  db.prepare('INSERT INTO face_descriptors(subject_type,subject_id,descriptor,photograph) VALUES (?,?,?,?)')
    .run('PARENT',parentResult.lastInsertRowid,JSON.stringify(b.descriptor),photograph);
  res.status(201).json(db.prepare('SELECT * FROM parents WHERE id=?').get(parentResult.lastInsertRowid));
});
app.get('/api/parents', auth(['TEACHER','PARENT']), (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, GROUP_CONCAT(c.name) as children
    FROM parents p LEFT JOIN child_parent_relationships r ON r.parent_id=p.id
    LEFT JOIN children c ON c.id=r.child_id GROUP BY p.id ORDER BY p.id DESC
  `).all();
  res.json(rows);
});

app.post('/api/guardians', auth(['TEACHER']), (req, res) => {
  const b = req.body;
  if (!b.name || !b.childIds?.length || !b.descriptor) return res.status(400).json({ message: 'Guardian name, child selection, and face are required' });
  const photograph = saveDataImage(b.photograph);
  const code = `GU-${Date.now().toString().slice(-8)}`;
  const result = db.prepare('INSERT INTO guardians(guardian_code,name,relationship,mobile,email,address,photograph,face_descriptor) VALUES (?,?,?,?,?,?,?,?)')
    .run(code,b.name,b.relationship,b.mobile,b.email,b.address,photograph,JSON.stringify(b.descriptor));
  const link = db.prepare('INSERT INTO child_guardian_relationships(child_id,guardian_id,permission_status) VALUES (?,?,?)');
  b.childIds.forEach(id => link.run(id,result.lastInsertRowid,b.permissionStatus || 'ACTIVE'));
  db.prepare('INSERT INTO face_descriptors(subject_type,subject_id,descriptor,photograph) VALUES (?,?,?,?)')
    .run('GUARDIAN',result.lastInsertRowid,JSON.stringify(b.descriptor),photograph);
  res.status(201).json(db.prepare('SELECT * FROM guardians WHERE id=?').get(result.lastInsertRowid));
});
app.get('/api/guardians', auth(['TEACHER','PARENT']), (req, res) => {
  if (req.user.role === 'PARENT') {
    return res.json(db.prepare(`
      SELECT g.*, c.name as child_name,c.id as child_id,r.permission_status
      FROM guardians g JOIN child_guardian_relationships r ON r.guardian_id=g.id
      JOIN children c ON c.id=r.child_id JOIN child_parent_relationships cp ON cp.child_id=c.id
      JOIN parents p ON p.id=cp.parent_id WHERE p.user_id=? ORDER BY g.id DESC
    `).all(req.user.id));
  }
  res.json(db.prepare(`
    SELECT g.*, GROUP_CONCAT(c.name) as children
    FROM guardians g LEFT JOIN child_guardian_relationships r ON r.guardian_id=g.id
    LEFT JOIN children c ON c.id=r.child_id GROUP BY g.id ORDER BY g.id DESC
  `).all());
});
app.patch('/api/guardians/:id/permission', auth(['TEACHER']), (req,res) => {
  db.prepare('UPDATE child_guardian_relationships SET permission_status=? WHERE guardian_id=?')
    .run(req.body.permissionStatus,req.params.id);
  res.json({ ok:true });
});

const euclidean = (a,b) => Math.sqrt(a.reduce((sum,v,i)=>sum+(v-b[i])*(v-b[i]),0));
app.post('/api/scan', auth(['TEACHER']), (req,res) => {
  const descriptor = req.body.descriptor;
  if (!Array.isArray(descriptor)) return res.status(400).json({ message:'Face descriptor required' });
  const threshold = Number(process.env.FACE_MATCH_THRESHOLD || 0.45);
  let best = null;
  for (const row of db.prepare('SELECT * FROM face_descriptors').all()) {
    if (!row.descriptor) continue;
    const known = JSON.parse(row.descriptor);
    const distance = euclidean(descriptor,known);
    if (distance < threshold && (!best || distance < best.distance)) best = { ...row,distance };
  }
  if (!best) return res.json({ type:'UNKNOWN',descriptor });
  if (best.subject_type === 'PARENT') {
    const parent = db.prepare('SELECT * FROM parents WHERE id=? AND active=1').get(best.subject_id);
    if (!parent) return res.json({ type:'UNKNOWN',descriptor });
    const links = db.prepare('SELECT c.* FROM children c JOIN child_parent_relationships r ON r.child_id=c.id WHERE r.parent_id=? AND c.active=1').all(parent.id);
    return res.json({ type:'PARENT',person:parent,children:links,distance:best.distance });
  }
  if (best.subject_type === 'GUARDIAN') {
    const guardian = db.prepare('SELECT * FROM guardians WHERE id=? AND active=1').get(best.subject_id);
    const links = db.prepare('SELECT c.*,r.permission_status FROM children c JOIN child_guardian_relationships r ON r.child_id=c.id WHERE r.guardian_id=? AND c.active=1').all(guardian.id);
    return res.json({ type:'GUARDIAN',person:guardian,children:links,distance:best.distance });
  }
  res.json({ type:'UNKNOWN',descriptor });
});

app.post('/api/pickups', auth(['TEACHER']), (req,res) => {
  const { childId,personType,personId,personName,relationship,verificationType,requestId } = req.body;
  if (!childId) return res.status(400).json({ message:'Child is required' });
  if (personType === 'GUARDIAN') {
    const permission = db.prepare('SELECT permission_status FROM child_guardian_relationships WHERE child_id=? AND guardian_id=?').get(childId,personId);
    if (!permission || permission.permission_status !== 'ACTIVE') return res.status(403).json({ message:'Guardian permission is not active' });
  }
  if (personType === 'APPROVED_UNKNOWN' && requestId) {
    const request = db.prepare('SELECT * FROM pickup_requests WHERE id=? AND child_id=?').get(requestId,childId);
    if (!request || request.status !== 'APPROVED') return res.status(403).json({ message:'A database approval is required' });
  }
  const now = new Date();
  const date = now.toISOString().slice(0,10);
  const time = now.toTimeString().slice(0,8);
  const result = db.prepare('INSERT INTO pickup_records(child_id,person_type,person_id,person_name,relationship,verification_type,status,pickup_date,pickup_time) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(childId,personType,personId||null,personName||'Unknown Person',relationship||'Unknown',verificationType||'Face Recognition','SUCCESSFUL',date,time);
  if (requestId) db.prepare('UPDATE pickup_requests SET status=? WHERE id=?').run('COMPLETED',requestId);
  res.status(201).json(db.prepare('SELECT * FROM pickup_records WHERE id=?').get(result.lastInsertRowid));
});
app.get('/api/pickups', auth(['TEACHER','PARENT']), (req,res) => {
  if (req.user.role === 'PARENT') {
    return res.json(db.prepare(`
      SELECT p.* ,c.name as child_name FROM pickup_records p JOIN children c ON c.id=p.child_id
      JOIN child_parent_relationships r ON r.child_id=c.id JOIN parents pa ON pa.id=r.parent_id
      WHERE pa.user_id=? ORDER BY p.id DESC
    `).all(req.user.id));
  }
  res.json(db.prepare(`SELECT p.*,c.name as child_name,c.child_code FROM pickup_records p JOIN children c ON c.id=p.child_id ORDER BY p.id DESC`).all());
});

app.post('/api/pickup-requests', auth(['TEACHER']), async (req,res) => {
  const b=req.body;
  if (!b.childId) return res.status(400).json({ message:'Select the child being requested' });
  const unknownPhotograph=saveDataImage(b.photograph);
  const now=new Date();
  const date=now.toISOString().slice(0,10);
  const time=now.toTimeString().slice(0,8);
  const result=db.prepare('INSERT INTO pickup_requests(child_id,unknown_photograph,status,detection_date,detection_time) VALUES (?,?,?,?,?)')
    .run(b.childId,unknownPhotograph,'PENDING',date,time);
  const child=db.prepare('SELECT * FROM children WHERE id=?').get(b.childId);
  const parents=db.prepare('SELECT u.id,u.email,p.name FROM users u JOIN parents p ON p.user_id=u.id JOIN child_parent_relationships r ON r.parent_id=p.id WHERE r.child_id=?').all(b.childId);
  let emailStatus='NOT_CONFIGURED';
  for (const parent of parents) {
    db.prepare('INSERT INTO notifications(user_id,child_id,request_id,title,message,email_status) VALUES (?,?,?,?,?,?)')
      .run(parent.id,b.childId,result.lastInsertRowid,'NEW PICKUP APPROVAL REQUEST',`An unregistered person was detected attempting to collect ${child.name}.`,emailStatus);
  }
  for (const parent of parents) {
    try {
      emailStatus=awaitEmailStatus(parent.email,child,date,time,unknownPhotograph);
      db.prepare('UPDATE notifications SET email_status=? WHERE request_id=? AND user_id=?').run(emailStatus,result.lastInsertRowid,parent.id);
    } catch { emailStatus='FAILED'; }
  }
  res.status(201).json(db.prepare('SELECT * FROM pickup_requests WHERE id=?').get(result.lastInsertRowid));
});
async function awaitEmailStatus(email,child,date,time,photograph) {
  return sendEmail({
    to:email,
    subject:'URGENT: Child Pickup Authorization Required',
    html:`<p>Dear Parent,</p><p>An unregistered person has been detected attempting to collect your child.</p><p><b>Child Name:</b> ${child.name}<br><b>Detection Date:</b> ${date}<br><b>Detection Time:</b> ${time}</p><p>Please log in to your Parent Dashboard and approve or reject this request.</p><p>Your child will not be released without your authorization.</p>`,
    attachment: photograph ? path.resolve(photograph.replace(/^\/uploads\//,'uploads/')) : null
  });
}
app.get('/api/pickup-requests', auth(['TEACHER','PARENT']), (req,res) => {
  if (req.user.role==='PARENT') {
    return res.json(db.prepare(`
      SELECT r.*,c.name as child_name,c.photograph as child_photograph
      FROM pickup_requests r JOIN children c ON c.id=r.child_id
      JOIN child_parent_relationships cp ON cp.child_id=c.id JOIN parents p ON p.id=cp.parent_id
      WHERE p.user_id=? ORDER BY r.id DESC
    `).all(req.user.id));
  }
  res.json(db.prepare('SELECT r.*,c.name as child_name,c.photograph as child_photograph FROM pickup_requests r JOIN children c ON c.id=r.child_id ORDER BY r.id DESC').all());
});
app.patch('/api/pickup-requests/:id/:action',auth(['PARENT']),async(req,res)=>{
  const action=req.params.action.toUpperCase();
  if(!['APPROVE','REJECT'].includes(action)) return res.status(400).json({message:'Invalid action'});
  const request=db.prepare('SELECT * FROM pickup_requests WHERE id=?').get(req.params.id);
  if(!request || request.status!=='PENDING') return res.status(400).json({message:'Request is no longer pending'});
  const linked=db.prepare(`
    SELECT 1 FROM child_parent_relationships r JOIN parents p ON p.id=r.parent_id
    WHERE r.child_id=? AND p.user_id=?
  `).get(request.child_id,req.user.id);
  if(!linked) return res.status(403).json({message:'This request does not belong to your children'});
  const status=action==='APPROVE'?'APPROVED':'REJECTED';
  db.prepare('UPDATE pickup_requests SET status=?,approving_parent_id=?,approval_time=? WHERE id=?')
    .run(status,req.user.id,new Date().toISOString(),req.params.id);
  db.prepare('INSERT INTO audit_logs(user_id,action,details) VALUES (?,?,?)').run(req.user.id,action,`Pickup request ${req.params.id}`);
  res.json(db.prepare('SELECT * FROM pickup_requests WHERE id=?').get(req.params.id));
});

app.get('/api/notifications',auth(),(req,res)=>{
  if(req.user.role==='PARENT') return res.json(db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC').all(req.user.id));
  res.json(db.prepare('SELECT * FROM notifications ORDER BY id DESC').all());
});

app.get('/api/dashboard',auth(),(req,res)=>{
  if(req.user.role==='PARENT'){
    const childCount=db.prepare(`SELECT COUNT(DISTINCT c.id) c FROM children c JOIN child_parent_relationships r ON r.child_id=c.id JOIN parents p ON p.id=r.parent_id WHERE p.user_id=?`).get(req.user.id).c;
    const successful=db.prepare(`SELECT COUNT(*) c FROM pickup_records p JOIN children c ON c.id=p.child_id JOIN child_parent_relationships r ON r.child_id=c.id JOIN parents pa ON pa.id=r.parent_id WHERE pa.user_id=? AND p.status='SUCCESSFUL'`).get(req.user.id).c;
    const pending=db.prepare(`SELECT COUNT(*) c FROM pickup_requests r JOIN children c ON c.id=r.child_id JOIN child_parent_relationships cp ON cp.child_id=c.id JOIN parents pa ON pa.id=cp.parent_id WHERE pa.user_id=? AND r.status='PENDING'`).get(req.user.id).c;
    const rejected=db.prepare(`SELECT COUNT(*) c FROM pickup_requests r JOIN children c ON c.id=r.child_id JOIN child_parent_relationships cp ON cp.child_id=c.id JOIN parents pa ON pa.id=cp.parent_id WHERE pa.user_id=? AND r.status='REJECTED'`).get(req.user.id).c;
    const children=db.prepare(`SELECT c.* FROM children c JOIN child_parent_relationships r ON r.child_id=c.id JOIN parents p ON p.id=r.parent_id WHERE p.user_id=?`).all(req.user.id);
    return res.json({stats:{children:childCount,successful,pending,rejected},children});
  }
  const stats={
    children:db.prepare('SELECT COUNT(*) c FROM children WHERE active=1').get().c,
    parents:db.prepare('SELECT COUNT(*) c FROM parents WHERE active=1').get().c,
    guardians:db.prepare('SELECT COUNT(*) c FROM guardians WHERE active=1').get().c,
    successful:db.prepare("SELECT COUNT(*) c FROM pickup_records WHERE status='SUCCESSFUL'").get().c,
    pending:db.prepare("SELECT COUNT(*) c FROM pickup_requests WHERE status='PENDING'").get().c,
    rejected:db.prepare("SELECT COUNT(*) c FROM pickup_requests WHERE status='REJECTED'").get().c
  };
  const recentPickups=db.prepare('SELECT p.*,c.name as child_name FROM pickup_records p JOIN children c ON c.id=p.child_id ORDER BY p.id DESC LIMIT 6').all();
  const pendingRequests=db.prepare('SELECT r.*,c.name as child_name FROM pickup_requests r JOIN children c ON c.id=r.child_id WHERE r.status=? ORDER BY r.id DESC LIMIT 6').all('PENDING');
  res.json({stats,recentPickups,pendingRequests});
});

app.get('/api/reports',auth(['TEACHER','PARENT']),(req,res)=>{
  const daily=db.prepare(`SELECT pickup_date as name,COUNT(*) as value FROM pickup_records GROUP BY pickup_date ORDER BY pickup_date DESC LIMIT 7`).all().reverse();
  const weekly=db.prepare(`SELECT strftime('%W',pickup_date) as name,COUNT(*) as value FROM pickup_records GROUP BY name ORDER BY name DESC LIMIT 8`).all().reverse();
  const status=db.prepare(`SELECT status as name,COUNT(*) as value FROM pickup_records GROUP BY status`).all();
  res.json({daily,weekly,status});
});

app.listen(process.env.PORT || 5000, () => {
  console.log(`Child Security API running on http://localhost:${process.env.PORT || 5000}`);
});
