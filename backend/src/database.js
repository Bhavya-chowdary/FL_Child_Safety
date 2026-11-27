import initSqlJs from 'sql.js';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const SQL = await initSqlJs();
const dbDir = path.resolve('database');
fs.mkdirSync(dbDir, { recursive: true });
const dbPath = path.join(dbDir, 'capstone.db');
const raw = fs.existsSync(dbPath) ? new Uint8Array(fs.readFileSync(dbPath)) : null;
const sqlite = raw ? new SQL.Database(raw) : new SQL.Database();

const persist = () => fs.writeFileSync(dbPath, Buffer.from(sqlite.export()));

sqlite.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('TEACHER','PARENT')),
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS children (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_code TEXT UNIQUE,
  name TEXT NOT NULL,
  dob TEXT,
  gender TEXT,
  class_group TEXT,
  emergency_contact TEXT,
  photograph TEXT,
  face_descriptor TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS parents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  email TEXT NOT NULL,
  mobile TEXT,
  address TEXT,
  photograph TEXT,
  face_descriptor TEXT,
  active INTEGER DEFAULT 1,
  FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS guardians (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guardian_code TEXT UNIQUE,
  name TEXT NOT NULL,
  relationship TEXT,
  mobile TEXT,
  email TEXT,
  address TEXT,
  photograph TEXT,
  face_descriptor TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS child_parent_relationships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  parent_id INTEGER NOT NULL,
  UNIQUE(child_id,parent_id),
  FOREIGN KEY(child_id) REFERENCES children(id) ON DELETE CASCADE,
  FOREIGN KEY(parent_id) REFERENCES parents(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS child_guardian_relationships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  guardian_id INTEGER NOT NULL,
  permission_status TEXT DEFAULT 'ACTIVE',
  UNIQUE(child_id,guardian_id),
  FOREIGN KEY(child_id) REFERENCES children(id) ON DELETE CASCADE,
  FOREIGN KEY(guardian_id) REFERENCES guardians(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS face_descriptors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_type TEXT NOT NULL,
  subject_id INTEGER NOT NULL,
  descriptor TEXT NOT NULL,
  photograph TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS pickup_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  person_type TEXT NOT NULL,
  person_id INTEGER,
  person_name TEXT,
  relationship TEXT,
  verification_type TEXT,
  status TEXT DEFAULT 'SUCCESSFUL',
  pickup_date TEXT,
  pickup_time TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(child_id) REFERENCES children(id)
);
CREATE TABLE IF NOT EXISTS pickup_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id INTEGER NOT NULL,
  unknown_photograph TEXT,
  status TEXT DEFAULT 'PENDING',
  approving_parent_id INTEGER,
  approval_time TEXT,
  detection_date TEXT,
  detection_time TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(child_id) REFERENCES children(id),
  FOREIGN KEY(approving_parent_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  child_id INTEGER,
  request_id INTEGER,
  title TEXT,
  message TEXT,
  email_status TEXT DEFAULT 'NOT_CONFIGURED',
  read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT,
  details TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const countStmt = sqlite.prepare('SELECT COUNT(*) AS c FROM users');
countStmt.step();
const count = countStmt.getAsObject().c;
countStmt.free();
if (!count) {
  sqlite.run('INSERT INTO users(name,email,username,password_hash,role) VALUES (?,?,?,?,?)',
    ['Demo Teacher','teacher@school.com','teacher',bcrypt.hashSync('Teacher@123',10),'TEACHER']);
  sqlite.run('INSERT INTO users(name,email,username,password_hash,role) VALUES (?,?,?,?,?)',
    ['Demo Parent','parent@gmail.com','parent',bcrypt.hashSync('Parent@123',10),'PARENT']);
}
persist();

const prepare = (sql) => ({
  get(...params) {
    const stmt = sqlite.prepare(sql);
    stmt.bind(params);
    if (!stmt.step()) { stmt.free(); return undefined; }
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  },
  all(...params) {
    const stmt = sqlite.prepare(sql);
    if (params.length) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  },
  run(...params) {
    sqlite.run(sql, params);
    const idStmt = sqlite.prepare('SELECT last_insert_rowid() AS id');
    idStmt.step();
    const id = idStmt.getAsObject().id;
    idStmt.free();
    persist();
    return { lastInsertRowid: id };
  }
});

export const db = {
  exec(sql) { sqlite.exec(sql); persist(); },
  pragma() {},
  prepare
};
