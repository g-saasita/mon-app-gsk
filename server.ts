import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { mkdirSync } from 'fs';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import twilio from 'twilio';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const databasePath = process.env.DATABASE_PATH || 'gsk_logistics.db';
if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_PATH) {
  throw new Error('DATABASE_PATH must point to a persistent volume in production');
}
mkdirSync(path.dirname(path.resolve(databasePath)), { recursive: true });

const db = new Database(databasePath);
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'gsk-secret-key-2026');
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT DEFAULT 'logistics', -- 'logistics', 'transport', 'events'
    logo_url TEXT,
    tax_id TEXT,
    head_office TEXT,
    main_contact TEXT,
    address TEXT,
    account_holder_1 TEXT,
    account_holder_2 TEXT,
    id_card_url TEXT,
    license_url TEXT,
    main_delivery_city TEXT,
    contact_info TEXT,
    twilio_sid TEXT,
    twilio_auth_token TEXT,
    twilio_phone_number TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    company_id INTEGER,
    status TEXT DEFAULT 'active',
    full_name TEXT,
    permissions TEXT DEFAULT '{}',
    FOREIGN KEY (company_id) REFERENCES companies(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    recipient_id INTEGER,
    content TEXT,
    parcel_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (recipient_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS city_addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER,
    city TEXT NOT NULL,
    address TEXT,
    contact TEXT,
    FOREIGN KEY (company_id) REFERENCES companies(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS parcels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    withdrawal_code TEXT UNIQUE,
    withdrawal_authorized INTEGER DEFAULT 0,
    sender_name TEXT,
    sender_contact TEXT,
    receiver_name TEXT,
    receiver_contact TEXT,
    details TEXT,
    price REAL,
    currency TEXT,
    destination_city TEXT,
    status TEXT DEFAULT 'depot',
    payment_status TEXT DEFAULT 'due',
    payment_method TEXT,
    photo_url TEXT,
    loading_photo_url TEXT,
    delivery_slip_url TEXT,
    tracking_confirmed_at DATETIME,
    arrival_confirmed_at DATETIME,
    estimated_arrival_at DATETIME,
    lat REAL,
    lng REAL,
    collection_id INTEGER,
    company_id INTEGER,
    agent_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id),
    FOREIGN KEY (agent_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS parcel_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parcel_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    agent_id INTEGER,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parcel_id) REFERENCES parcels(id),
    FOREIGN KEY (agent_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    company_id INTEGER,
    agency_name TEXT,
    driver_name TEXT,
    vehicle_plate TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id)
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER,
    parcel_id INTEGER,
    collection_id INTEGER,
    agent_id INTEGER,
    type TEXT CHECK(type IN ('income', 'expense')) NOT NULL,
    amount REAL NOT NULL,
    currency TEXT NOT NULL,
    description TEXT,
    category TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id),
    FOREIGN KEY (parcel_id) REFERENCES parcels(id),
    FOREIGN KEY (collection_id) REFERENCES collections(id),
    FOREIGN KEY (agent_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER,
    user_id INTEGER,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    company_id INTEGER,
    event_name TEXT,
    departure_city TEXT,
    destination_city TEXT,
    departure_time DATETIME,
    passenger_name TEXT,
    passenger_contact TEXT,
    price REAL,
    currency TEXT,
    status TEXT DEFAULT 'valid',
    type TEXT NOT NULL,
    qr_code TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id)
  );
`);

  // Migration: Add Twilio fields to companies if they don't exist
  try { db.prepare('ALTER TABLE companies ADD COLUMN category TEXT DEFAULT "logistics"').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN logo_url TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE notifications ADD COLUMN ticket_id INTEGER').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN twilio_sid TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN twilio_auth_token TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN twilio_phone_number TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE notifications ADD COLUMN parcel_id INTEGER').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN tax_id TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN head_office TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN main_contact TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN address TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN account_holder_1 TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN account_holder_2 TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN id_card_url TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN license_url TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE companies ADD COLUMN main_delivery_city TEXT').run(); } catch (e) {}

  // Migration: Add new fields to parcels if they don't exist
  try { db.prepare('ALTER TABLE parcels ADD COLUMN loading_photo_url TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE parcels ADD COLUMN delivery_slip_url TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE parcels ADD COLUMN tracking_confirmed_at DATETIME').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE parcels ADD COLUMN arrival_confirmed_at DATETIME').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE parcels ADD COLUMN estimated_arrival_at DATETIME').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE parcels ADD COLUMN lat REAL').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE parcels ADD COLUMN lng REAL').run(); } catch (e) {}

  // Migration: Add new fields to collections if they don't exist
  try { db.prepare('ALTER TABLE collections ADD COLUMN agency_name TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE collections ADD COLUMN driver_name TEXT').run(); } catch (e) {}
  try { db.prepare('ALTER TABLE collections ADD COLUMN vehicle_plate TEXT').run(); } catch (e) {}

  // Migration: Add collection_id to transactions
  try { db.prepare('ALTER TABLE transactions ADD COLUMN collection_id INTEGER').run(); } catch (e) {}

  // Migration: Add payment_method to parcels if it doesn't exist
  try {
    db.prepare('ALTER TABLE parcels ADD COLUMN payment_method TEXT').run();
  } catch (e) {}

  // Migration: Add recipient_id to messages if it doesn't exist
  try {
    db.prepare('ALTER TABLE messages ADD COLUMN recipient_id INTEGER').run();
  } catch (e) {}
  try {
    db.prepare('ALTER TABLE messages ADD COLUMN photo_url TEXT').run();
  } catch (e) {}

// Migrations for existing tables
try {
  db.prepare("ALTER TABLE users ADD COLUMN permissions TEXT DEFAULT '{}'").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE transactions ADD COLUMN agent_id INTEGER").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE parcels ADD COLUMN agent_id INTEGER").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE parcels ADD COLUMN withdrawal_code TEXT UNIQUE").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE parcels ADD COLUMN withdrawal_authorized INTEGER DEFAULT 0").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tickets ADD COLUMN scanned_at DATETIME").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE collections ADD COLUMN manager_name TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tickets ADD COLUMN is_special BOOLEAN DEFAULT 0").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tickets ADD COLUMN seat_number TEXT").run();
} catch (e) {}

// Seed Concepteur if not exists
const seedConcepteur = () => {
  const row = db.prepare('SELECT * FROM users WHERE role = ? LIMIT 1').get('concepteur');
  if (!row) {
    const username = process.env.INITIAL_ADMIN_USERNAME || (process.env.NODE_ENV === 'production' ? '' : 'concepteur');
    const password = process.env.INITIAL_ADMIN_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'admin123');
    if (!username || !password) {
      throw new Error('INITIAL_ADMIN_USERNAME and INITIAL_ADMIN_PASSWORD are required to initialize production');
    }
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)')
      .run(username, hash, 'concepteur', process.env.INITIAL_ADMIN_NAME || 'Concepteur GSK');
    console.log(`Initial concepteur created for username: ${username}`);
  } else {
    console.log('Concepteur user already exists');
  }
};
seedConcepteur();

const sendSMS = async (companyId: number, to: string, message: string) => {
  try {
    const company: any = db.prepare('SELECT * FROM companies WHERE id = ?').get(companyId);
    if (!company || !company.twilio_sid || !company.twilio_auth_token || !company.twilio_phone_number) {
      console.log(`Twilio not configured for company ${companyId}`);
      return;
    }

    const client = twilio(company.twilio_sid, company.twilio_auth_token);
    await client.messages.create({
      body: message,
      from: company.twilio_phone_number,
      to: to
    });
    console.log(`SMS sent to ${to} for company ${companyId}`);
  } catch (err) {
    console.error('Twilio Error:', err);
  }
};

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const normalizeOrigin = (value: string | undefined) => {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null;
    } catch {
      return null;
    }
  };
  const frontendOrigins = new Set(
    (process.env.FRONTEND_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => {
        const normalized = normalizeOrigin(origin);
        if (!normalized) throw new Error(`Invalid frontend origin: ${origin}`);
        return normalized;
      }),
  );
  if (process.env.NODE_ENV === 'production' && frontendOrigins.size === 0) {
    throw new Error('FRONTEND_ORIGINS must contain the deployed frontend origin in production');
  }

  const wss = new WebSocketServer({
    server,
    verifyClient: ({ origin }, done) => {
      const requestOrigin = normalizeOrigin(origin);
      const allowed = frontendOrigins.size === 0 && process.env.NODE_ENV !== 'production'
        ? true
        : requestOrigin !== null && frontendOrigins.has(requestOrigin);
      done(allowed, 403, 'Origin not allowed');
    },
  });

  const broadcast = (companyId: number | null, data: any) => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        const clientCompanyId = (client as any).companyId;
        // If companyId is null, broadcast to everyone (system-wide)
        // If companyId matches, broadcast to that company's users
        if (companyId === null || clientCompanyId === companyId) {
          client.send(JSON.stringify(data));
        }
      }
    });
  };

  const createNotification = (companyId: number | null, userId: number | null, type: string, title: string, content: string, parcelId: number | null = null, ticketId: number | null = null) => {
    const result = db.prepare('INSERT INTO notifications (company_id, user_id, parcel_id, ticket_id, type, title, content) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(companyId, userId, parcelId, ticketId, type, title, content);
    
    broadcast(companyId, {
      type: 'notification',
      notification: {
        id: result.lastInsertRowid,
        company_id: companyId,
        user_id: userId,
        parcel_id: parcelId,
        ticket_id: ticketId,
        type,
        title,
        content,
        is_read: 0,
        created_at: new Date().toISOString()
      }
    });
  };

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const token = url.searchParams.get('token');
    
    let user: any = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET);
        (ws as any).companyId = user.company_id;
        (ws as any).userId = user.id;
      } catch (e) {}
    }
    
    console.log(`New WS connection (User: ${user?.username || 'Anonymous'}, Company: ${user?.company_id || 'None'})`);
    ws.on('close', () => console.log('WS connection closed'));
  });

  // Check for delayed parcels every hour
  setInterval(() => {
    const delayedParcels = db.prepare(`
      SELECT p.*, c.name as company_name 
      FROM parcels p 
      JOIN companies c ON p.company_id = c.id
      WHERE p.status = 'suivi' 
      AND datetime(p.tracking_confirmed_at, '+12 hours') < datetime('now')
      AND p.id NOT IN (SELECT parcel_id FROM notifications WHERE type = 'delayed_parcel' AND parcel_id IS NOT NULL)
    `).all();

    delayedParcels.forEach((p: any) => {
      createNotification(p.company_id, null, 'delayed_parcel', 'Colis en retard', `Le colis ${p.code} est en retard de livraison (>12h en transit).`, p.id);
    });
  }, 3600000);

  app.use((req, res, next) => {
    const requestOrigin = normalizeOrigin(req.get('origin'));
    if (!requestOrigin) {
      if (req.method === 'OPTIONS') return res.sendStatus(204);
      return next();
    }
    if (frontendOrigins.size > 0 && !frontendOrigins.has(requestOrigin)) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    if (frontendOrigins.has(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });

  // Global Error Handler for JSON responses
  const errorHandler = (err: any, req: any, res: any, next: any) => {
    console.error('Server Error:', err);
    res.status(500).json({ 
      error: 'Internal Server Error', 
      message: err.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack 
    });
  };

  // Auth Middleware
  const authenticate = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      next();
    } catch (e) {
      res.status(401).json({ error: 'Invalid token' });
    }
  };

  // --- API Routes ---

  // Settings
  app.get('/api/settings', authenticate, (req: any, res) => {
    const rows = db.prepare('SELECT * FROM settings').all();
    const settings = rows.reduce((acc: any, row: any) => {
      acc[row.key] = row.value;
      return acc;
    }, {});
    res.json(settings);
  });

  app.post('/api/settings', authenticate, (req: any, res) => {
    if (req.user.role !== 'concepteur') return res.status(403).json({ error: 'Forbidden' });
    const { key, value } = req.body;
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
    res.json({ success: true });
  });

  // Auth
  app.post('/api/auth/login', (req, res, next) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    console.log(`Login attempt for username: ${username}`);
    try {
      const user: any = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!user) {
        console.log(`User not found: ${username}`);
        return res.status(401).json({ error: 'Identifiant incorrect' });
      }
      if (!bcrypt.compareSync(password, user.password_hash)) {
        console.log(`Invalid password for user: ${username}`);
        return res.status(401).json({ error: 'Mot de passe incorrect' });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Compte désactivé' });
      }
      const token = jwt.sign({ id: user.id, username: user.username, role: user.role, company_id: user.company_id }, JWT_SECRET);
      let permissions = {};
      try {
        permissions = JSON.parse(user.permissions || '{}');
      } catch (e) {
        console.error('Failed to parse permissions for user', user.username);
      }
      res.json({ token, user: { id: user.id, username: user.username, role: user.role, company_id: user.company_id, full_name: user.full_name, permissions } });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', authenticate, (req: any, res) => {
    try {
      const user: any = db.prepare('SELECT id, username, role, company_id, status, full_name, permissions FROM users WHERE id = ?').get(req.user.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      const permissions = JSON.parse(user.permissions || '{}');
      res.json({ ...user, permissions });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/auth/register-admin', (req, res, next) => {
    const { 
      username, password, full_name, company_name,
      category, logo_url,
      tax_id, head_office, main_contact, address,
      account_holder_1, account_holder_2,
      id_card_url, license_url, main_delivery_city
    } = req.body;

    if (!username || !password || !full_name || !company_name) {
      return res.status(400).json({ error: 'Tous les champs obligatoires sont requis' });
    }
    try {
      const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existingUser) {
        return res.status(400).json({ error: 'Nom d\'utilisateur déjà utilisé' });
      }

      const companyResult = db.prepare(`
        INSERT INTO companies (
          name, category, logo_url, tax_id, head_office, main_contact, address, 
          account_holder_1, account_holder_2, 
          id_card_url, license_url, main_delivery_city
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        company_name, category || 'logistics', logo_url || null, tax_id, head_office, main_contact, address,
        account_holder_1, account_holder_2,
        id_card_url, license_url, main_delivery_city
      );
      const companyId = companyResult.lastInsertRowid;

      const passwordHash = bcrypt.hashSync(password, 10);
      db.prepare(`
        INSERT INTO users (username, password_hash, role, company_id, status, full_name, permissions)
        VALUES (?, ?, 'administrateur', ?, 'pending', ?, '{}')
      `).run(username, passwordHash, companyId, full_name);

      res.json({ success: true, message: 'Demande d\'inscription envoyée. En attente de validation par le concepteur.' });
    } catch (err) {
      next(err);
    }
  });

  // User Management
  app.get('/api/users', authenticate, (req: any, res) => {
    let users;
    if (req.user.role === 'concepteur' || req.user.role === 'assistant_concepteur') {
      // Concepteur sees everyone, including soft-deleted
      users = db.prepare('SELECT id, username, role, company_id, status, full_name, permissions FROM users').all();
    } else if (['administrateur', 'sous_administrateur', 'superviseur'].includes(req.user.role)) {
      // Admins only see active/inactive users of their company, not deleted ones
      users = db.prepare('SELECT id, username, role, company_id, status, full_name, permissions FROM users WHERE company_id = ? AND status != "deleted"').all(req.user.company_id);
    } else {
      return res.status(403).json({ error: 'Forbidden' });
    }
    users.forEach((u: any) => u.permissions = JSON.parse(u.permissions || '{}'));
    res.json(users);
  });

  app.post('/api/users', authenticate, (req: any, res) => {
    const { username, password, role, company_id, full_name, permissions } = req.body;
    
    // Authorization check
    if (req.user.role === 'agent') return res.status(403).json({ error: 'Forbidden' });
    
    const targetCompanyId = (req.user.role === 'concepteur' || req.user.role === 'assistant_concepteur') ? company_id : req.user.company_id;
    const hash = bcrypt.hashSync(password, 10);
    const perms = JSON.stringify(permissions || {});
    
    try {
      const result = db.prepare('INSERT INTO users (username, password_hash, role, company_id, full_name, permissions) VALUES (?, ?, ?, ?, ?, ?)')
        .run(username, hash, role, targetCompanyId, full_name, perms);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.patch('/api/users/:id', authenticate, (req: any, res) => {
    const { status, permissions, role, password } = req.body;
    const { id } = req.params;
    
    // Authorization check: Concepteur can modify anyone, others only their company
    if (req.user.role !== 'concepteur' && req.user.role !== 'assistant_concepteur') {
      const targetUser: any = db.prepare('SELECT company_id FROM users WHERE id = ?').get(id);
      if (!targetUser || targetUser.company_id !== req.user.company_id) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    }

    let query = 'UPDATE users SET id = id';
    let params: any[] = [];
    if (status) { query += ', status = ?'; params.push(status); }
    if (permissions) { query += ', permissions = ?'; params.push(JSON.stringify(permissions)); }
    if (role) { query += ', role = ?'; params.push(role); }
    if (password) {
      const hash = bcrypt.hashSync(password, 10);
      query += ', password_hash = ?';
      params.push(hash);
    }
    
    query += ' WHERE id = ?';
    params.push(id);
    
    db.prepare(query).run(...params);
    res.json({ success: true });
  });

  app.delete('/api/users/:id', authenticate, (req: any, res) => {
    const { id } = req.params;
    const { permanent } = req.query;
    
    // Authorization check: Only Concepteur can delete users
    if (req.user.role !== 'concepteur') return res.status(403).json({ error: 'Forbidden' });
    
    try {
      if (permanent === 'true') {
        db.prepare('DELETE FROM users WHERE id = ?').run(id);
      } else {
        db.prepare('UPDATE users SET status = "deleted" WHERE id = ?').run(id);
      }
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.patch('/api/users/:id/status', authenticate, (req: any, res) => {
    const { status } = req.body;
    const { id } = req.params;
    
    // Authorization check
    const targetUser: any = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    if (req.user.role === 'concepteur' || req.user.role === 'assistant_concepteur') {
      // Concepteur can change any user status
    } else if (['administrateur', 'sous_administrateur'].includes(req.user.role)) {
      // Admin can only change status of users in their own company
      if (targetUser.company_id !== req.user.company_id) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    } else {
      return res.status(403).json({ error: 'Forbidden' });
    }

    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
    res.json({ success: true });
  });

  // Company Management
  app.post('/api/companies', authenticate, (req: any, res) => {
    if (req.user.role !== 'concepteur') return res.status(403).json({ error: 'Forbidden' });
    const { 
      name, contact_info, twilio_sid, twilio_auth_token, twilio_phone_number,
      tax_id, head_office, main_contact, address,
      account_holder_1, account_holder_2,
      id_card_url, license_url, main_delivery_city
    } = req.body;
    const result = db.prepare(`
      INSERT INTO companies (
        name, contact_info, twilio_sid, twilio_auth_token, twilio_phone_number,
        tax_id, head_office, main_contact, address,
        account_holder_1, account_holder_2,
        id_card_url, license_url, main_delivery_city
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name, contact_info, twilio_sid, twilio_auth_token, twilio_phone_number,
      tax_id, head_office, main_contact, address,
      account_holder_1, account_holder_2,
      id_card_url, license_url, main_delivery_city
    );
    res.json({ id: result.lastInsertRowid });
  });

  app.patch('/api/companies/:id', authenticate, (req: any, res) => {
    const { id } = req.params;
    if (req.user.role !== 'concepteur' && (req.user.role !== 'administrateur' || req.user.company_id !== parseInt(id))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { name, contact_info, twilio_sid, twilio_auth_token, twilio_phone_number } = req.body;
    
    let query = 'UPDATE companies SET id = id';
    let params: any[] = [];
    if (name !== undefined) { query += ', name = ?'; params.push(name); }
    if (contact_info !== undefined) { query += ', contact_info = ?'; params.push(contact_info); }
    if (twilio_sid !== undefined) { query += ', twilio_sid = ?'; params.push(twilio_sid); }
    if (twilio_auth_token !== undefined) { query += ', twilio_auth_token = ?'; params.push(twilio_auth_token); }
    if (twilio_phone_number !== undefined) { query += ', twilio_phone_number = ?'; params.push(twilio_phone_number); }
    
    query += ' WHERE id = ?';
    params.push(id);
    
    db.prepare(query).run(...params);
    res.json({ success: true });
  });

  app.get('/api/companies', authenticate, (req: any, res) => {
    if (req.user.role === 'concepteur' || req.user.role === 'assistant_concepteur') {
      const companies = db.prepare('SELECT * FROM companies').all();
      return res.json(companies);
    } else if (req.user.role === 'administrateur') {
      const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.user.company_id);
      return res.json(company ? [company] : []);
    }
    res.status(403).json({ error: 'Forbidden' });
  });

  // Parcel Management
  app.post('/api/parcels', authenticate, (req: any, res) => {
    const { sender_name, sender_contact, receiver_name, receiver_contact, details, price, currency, destination_city, payment_method } = req.body;
    const code = 'GSK-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const withdrawal_code = 'RET-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const company_id = req.user.company_id;
    const agent_id = req.user.id;

    const result = db.prepare(`
      INSERT INTO parcels (code, withdrawal_code, sender_name, sender_contact, receiver_name, receiver_contact, details, price, currency, destination_city, company_id, agent_id, payment_method)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(code, withdrawal_code, sender_name, sender_contact, receiver_name, receiver_contact, details, price, currency, destination_city, company_id, agent_id, payment_method);

    // If paid, record transaction
    if (req.body.payment_status === 'paid') {
      db.prepare('INSERT INTO transactions (company_id, parcel_id, agent_id, type, amount, currency, description, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(company_id, result.lastInsertRowid, agent_id, 'income', price, currency, `Facturation colis ${code}`, 'Facturation');
      db.prepare('UPDATE parcels SET payment_status = ? WHERE id = ?').run('paid', result.lastInsertRowid);
    }

    res.json({ id: result.lastInsertRowid, code, withdrawal_code });

    createNotification(company_id, null, 'system', 'Nouveau Colis', `Un nouveau colis ${code} a été enregistré pour ${receiver_name}.`);

    // Send SMS Notification
    if (receiver_contact) {
      const company: any = db.prepare('SELECT name FROM companies WHERE id = ?').get(company_id);
      const companyName = company?.name || 'GSK LOGISTICS';
      const msg = `${companyName}: Votre colis ${code} est enregistré. Code retrait: ${withdrawal_code}. Destination: ${destination_city}.`;
      sendSMS(company_id, receiver_contact, msg);
    }
  });

  app.post('/api/parcels/bulk-arrive', authenticate, (req: any, res) => {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: 'Invalid IDs' });
    
    const arrival_confirmed_at = new Date().toISOString();
    const stmt = db.prepare("UPDATE parcels SET status = 'livrable', arrival_confirmed_at = ? WHERE id = ? AND status != 'retire'");
    
    db.transaction(() => {
      for (const id of ids) {
        stmt.run(arrival_confirmed_at, id);
        
        // Trigger notification for each parcel
        const parcel: any = db.prepare('SELECT code, company_id FROM parcels WHERE id = ?').get(id);
        if (parcel) {
          createNotification(parcel.company_id, null, 'parcel_arrival', 'Colis arrivé', `Le colis ${parcel.code} est arrivé au dépôt de destination.`, id);
        }
      }
    })();
    
    res.json({ success: true });
  });

  app.get('/api/parcels', authenticate, (req: any, res) => {
    let parcels;
    if (req.user.role === 'concepteur' || req.user.role === 'assistant_concepteur') {
      parcels = db.prepare('SELECT * FROM parcels').all();
    } else if (req.user.role === 'agent') {
      parcels = db.prepare('SELECT * FROM parcels WHERE company_id = ? AND agent_id = ?').all(req.user.company_id, req.user.id);
    } else {
      parcels = db.prepare('SELECT * FROM parcels WHERE company_id = ?').all(req.user.company_id);
    }
    res.json(parcels);
  });

  app.patch('/api/parcels/:id/status', authenticate, (req: any, res) => {
    const { status, photo_url, loading_photo_url, delivery_slip_url, tracking_confirmed_at, arrival_confirmed_at, withdrawal_authorized, lat, lng } = req.body;
    const { id } = req.params;
    
    // Fetch current status to check for change
    const oldParcel: any = db.prepare('SELECT status FROM parcels WHERE id = ?').get(id);
    const statusChanged = status && oldParcel && oldParcel.status !== status;

    let queryFields = ['status = ?', 'updated_at = CURRENT_TIMESTAMP'];
    let params = [status];

    if (photo_url !== undefined) {
      queryFields.push('photo_url = ?');
      params.push(photo_url);
    }
    if (loading_photo_url !== undefined) {
      queryFields.push('loading_photo_url = ?');
      params.push(loading_photo_url);
    }
    if (delivery_slip_url !== undefined) {
      queryFields.push('delivery_slip_url = ?');
      params.push(delivery_slip_url);
    }
    if (tracking_confirmed_at !== undefined) {
      queryFields.push('tracking_confirmed_at = ?');
      params.push(tracking_confirmed_at);
    }
    if (arrival_confirmed_at !== undefined) {
      queryFields.push('arrival_confirmed_at = ?');
      params.push(arrival_confirmed_at);
    }
    if (withdrawal_authorized !== undefined) {
      queryFields.push('withdrawal_authorized = ?');
      params.push(withdrawal_authorized ? 1 : 0);
    }
    if (lat !== undefined) {
      queryFields.push('lat = ?');
      params.push(lat);
    }
    if (lng !== undefined) {
      queryFields.push('lng = ?');
      params.push(lng);
    }

    const query = `UPDATE parcels SET ${queryFields.join(', ')} WHERE id = ?`;
    params.push(id);

    db.prepare(query).run(...params);

    // Record history if status changed
    if (statusChanged) {
      db.prepare('INSERT INTO parcel_status_history (parcel_id, status, agent_id) VALUES (?, ?, ?)')
        .run(id, status, req.user.id);

      const parcel: any = db.prepare('SELECT code, company_id FROM parcels WHERE id = ?').get(id);
      if (status === 'livrable') {
        createNotification(parcel.company_id, null, 'system', 'Colis Arrivé', `Le colis ${parcel.code} est arrivé à destination et est prêt pour le retrait.`);
      } else if (status === 'retire') {
        createNotification(parcel.company_id, null, 'system', 'Colis Retiré', `Le colis ${parcel.code} a été retiré avec succès.`);
      }
    }

    res.json({ success: true });

    // Send SMS Notification on status change
    if (statusChanged) {
      const parcel: any = db.prepare('SELECT * FROM parcels WHERE id = ?').get(id);
      if (parcel && parcel.receiver_contact) {
        const company: any = db.prepare('SELECT name FROM companies WHERE id = ?').get(parcel.company_id);
        const companyName = company?.name || 'GSK LOGISTICS';
        let msg = '';
        if (status === 'embarque') msg = `${companyName}: Votre colis ${parcel.code} est en cours de transport vers ${parcel.destination_city}.`;
        else if (status === 'livrable') msg = `${companyName}: Votre colis ${parcel.code} est arrivé à ${parcel.destination_city}. Vous pouvez le retirer avec le code: ${parcel.withdrawal_code}.`;
        else if (status === 'retire') msg = `${companyName}: Votre colis ${parcel.code} a été retiré avec succès. Merci de votre confiance!`;
        
        if (msg) sendSMS(parcel.company_id, parcel.receiver_contact, msg);
      }
    }
  });

  app.get('/api/parcels/:id/history', authenticate, (req: any, res) => {
    const { id } = req.params;
    const history = db.prepare(`
      SELECT h.*, u.full_name as agent_name 
      FROM parcel_status_history h
      LEFT JOIN users u ON h.agent_id = u.id
      WHERE h.parcel_id = ?
      ORDER BY h.created_at DESC
    `).all(id);
    res.json(history);
  });

  // City Addresses
  app.get('/api/city-addresses', authenticate, (req: any, res) => {
    const company_id = req.user.company_id;
    const addresses = db.prepare('SELECT * FROM city_addresses WHERE company_id = ?').all(company_id);
    res.json(addresses);
  });

  app.post('/api/city-addresses', authenticate, (req: any, res) => {
    if (req.user.role === 'agent') return res.status(403).json({ error: 'Forbidden' });
    const { city, address, contact } = req.body;
    const company_id = req.user.company_id;
    const result = db.prepare('INSERT INTO city_addresses (company_id, city, address, contact) VALUES (?, ?, ?, ?)')
      .run(company_id, city, address, contact);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete('/api/city-addresses/:id', authenticate, (req: any, res) => {
    if (req.user.role === 'agent') return res.status(403).json({ error: 'Forbidden' });
    const { id } = req.params;
    db.prepare('DELETE FROM city_addresses WHERE id = ?').run(id);
    res.json({ success: true });
  });

  app.post('/api/collections', authenticate, (req: any, res) => {
    const { parcel_ids, agency_name, driver_name, vehicle_plate, estimated_arrival_at, manager_name } = req.body;
    const code = 'COLL-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const company_id = req.user.company_id;

    const result = db.prepare(`
      INSERT INTO collections (code, company_id, agency_name, driver_name, vehicle_plate, manager_name) 
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(code, company_id, agency_name, driver_name, vehicle_plate, manager_name);
    
    const collectionId = result.lastInsertRowid;

    const updateParcel = db.prepare('UPDATE parcels SET collection_id = ?, status = "embarque", estimated_arrival_at = ? WHERE id = ?');
    for (const pid of parcel_ids) {
      updateParcel.run(collectionId, estimated_arrival_at, pid);
      
      // Send SMS for each parcel in collection
      const parcel: any = db.prepare('SELECT * FROM parcels WHERE id = ?').get(pid);
      if (parcel && parcel.receiver_contact) {
        const company: any = db.prepare('SELECT name FROM companies WHERE id = ?').get(company_id);
        const companyName = company?.name || 'GSK LOGISTICS';
        const msg = `${companyName}: Votre colis ${parcel.code} est en cours de transport vers ${parcel.destination_city}. Arrivée prévue: ${estimated_arrival_at || 'bientôt'}.`;
        sendSMS(company_id, parcel.receiver_contact, msg);
      }
    }

    res.json({ id: collectionId, code });
  });

  app.get('/api/collections', authenticate, (req: any, res) => {
    const company_id = req.user.company_id;
    let collections;
    if (['concepteur', 'assistant_concepteur'].includes(req.user.role)) {
      collections = db.prepare('SELECT * FROM collections').all();
    } else {
      collections = db.prepare('SELECT * FROM collections WHERE company_id = ?').all(company_id);
    }
    res.json(collections);
  });

  app.post('/api/collections/:id/arrive', authenticate, (req: any, res) => {
    const { id } = req.params;
    const { lat, lng } = req.body;
    const arrival_confirmed_at = new Date().toISOString();
    
    db.prepare(`
      UPDATE parcels 
      SET status = 'livrable', arrival_confirmed_at = ?, lat = ?, lng = ? 
      WHERE collection_id = ? AND status != 'retire'
    `).run(arrival_confirmed_at, lat || null, lng || null, id);
    
    res.json({ success: true });
  });

  // Financials
  app.get('/api/financials/summary', authenticate, (req: any, res) => {
    const company_id = req.user.company_id;
    if (!company_id && !['concepteur', 'assistant_concepteur'].includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });

    let query = 'SELECT type, amount, currency, agent_id FROM transactions';
    let params: any[] = [];
    
    if (['concepteur', 'assistant_concepteur'].includes(req.user.role)) {
      // No filter
    } else if (req.user.role === 'agent') {
      query += ' WHERE company_id = ? AND agent_id = ?';
      params.push(company_id, req.user.id);
    } else {
      query += ' WHERE company_id = ?';
      params.push(company_id);
    }

    const transactions = db.prepare(query).all(...params);
    res.json(transactions);
  });

  app.get('/api/transactions', authenticate, (req: any, res) => {
    const company_id = req.user.company_id;
    let transactions;
    if (['concepteur', 'assistant_concepteur'].includes(req.user.role)) {
      transactions = db.prepare('SELECT * FROM transactions').all();
    } else if (req.user.role === 'agent') {
      transactions = db.prepare('SELECT * FROM transactions WHERE company_id = ? AND agent_id = ?').all(company_id, req.user.id);
    } else {
      transactions = db.prepare('SELECT * FROM transactions WHERE company_id = ?').all(company_id);
    }
    res.json(transactions);
  });

  app.post('/api/transactions', authenticate, (req: any, res) => {
    const { type, amount, currency, description, category, parcel_id, collection_id } = req.body;
    const company_id = req.user.company_id;
    const agent_id = req.user.id;
    const result = db.prepare('INSERT INTO transactions (company_id, parcel_id, collection_id, agent_id, type, amount, currency, description, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(company_id, parcel_id || null, collection_id || null, agent_id, type, amount, currency, description, category);
    
    createNotification(company_id, null, 'new_transaction', 'Nouvelle Transaction', `Une nouvelle transaction de ${amount} ${currency} (${type}) a été enregistrée.`);
    
    res.json({ id: result.lastInsertRowid });
  });

  // Tickets API
  app.get('/api/tickets', authenticate, (req: any, res) => {
    const company_id = req.user.company_id;
    let tickets;
    if (['concepteur', 'assistant_concepteur'].includes(req.user.role)) {
      tickets = db.prepare('SELECT * FROM tickets').all();
    } else {
      // Hide special tickets from billing agents (can_facturer)
      const isBillingAgent = req.user.role === 'agent' && req.user.permissions?.can_facturer;
      if (isBillingAgent) {
        tickets = db.prepare('SELECT * FROM tickets WHERE company_id = ? AND is_special = 0').all(company_id);
      } else {
        tickets = db.prepare('SELECT * FROM tickets WHERE company_id = ?').all(company_id);
      }
    }
    res.json(tickets);
  });

  app.patch('/api/tickets/:id/status', authenticate, (req: any, res) => {
    const { status, scanned_at } = req.body;
    const { id } = req.params;
    
    let queryFields = ['status = ?', 'updated_at = CURRENT_TIMESTAMP'];
    let params = [status];

    if (scanned_at !== undefined) {
      queryFields.push('scanned_at = ?');
      params.push(scanned_at);
    }

    const query = `UPDATE tickets SET ${queryFields.join(', ')} WHERE id = ?`;
    params.push(id);

    db.prepare(query).run(...params);
    res.json({ success: true });
  });

  app.post('/api/tickets', authenticate, (req: any, res) => {
    const { 
      event_name, departure_city, destination_city, 
      departure_time, passenger_name, passenger_contact, 
      price, currency, type, is_special, seat_number 
    } = req.body;
    const company_id = req.user.company_id;
    const code = 'T-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const qr_code = code;

    const result = db.prepare(`
      INSERT INTO tickets (
        code, company_id, event_name, departure_city, destination_city, 
        departure_time, passenger_name, passenger_contact, 
        price, currency, type, qr_code, is_special, seat_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      code, company_id, event_name || null, departure_city || null, destination_city || null, 
      departure_time || null, passenger_name, passenger_contact, 
      price, currency, type, qr_code, is_special ? 1 : 0, seat_number || null
    );

    // Automatic Notification
    const company: any = db.prepare('SELECT name FROM companies WHERE id = ?').get(company_id);
    const companyName = company?.name || 'GSK';
    let msg = '';
    if (type === 'passenger') {
      msg = `${companyName}: Votre billet pour ${destination_city} est confirmé. Départ: ${departure_time}. Code: ${code}`;
    } else {
      msg = `${companyName}: Votre billet pour l'événement ${event_name} est confirmé. Date: ${departure_time}. Code: ${code}`;
    }
    
    if (passenger_contact) {
      sendSMS(company_id, passenger_contact, msg);
    }

    createNotification(company_id, null, 'new_ticket', 'Nouveau Billet', `Un nouveau billet (${type}) a été émis pour ${passenger_name}.`, null, result.lastInsertRowid);

    res.json({ id: result.lastInsertRowid, code });
  });

  // Notifications API
  app.get('/api/notifications', authenticate, (req: any, res) => {
    const company_id = req.user.company_id;
    let query = 'SELECT * FROM notifications';
    let params: any[] = [];

    if (!['concepteur', 'assistant_concepteur'].includes(req.user.role)) {
      query += ' WHERE company_id = ?';
      params.push(company_id);
    }
    
    query += ' ORDER BY created_at DESC LIMIT 50';
    const notifications = db.prepare(query).all(...params);
    res.json(notifications);
  });

  app.patch('/api/notifications/:id/read', authenticate, (req: any, res) => {
    const { id } = req.params;
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ success: true });
  });

  // Chat
  app.get('/api/messages', authenticate, (req: any, res) => {
    const messages = db.prepare(`
      SELECT m.*, u.full_name, u.role, r.full_name as recipient_name
      FROM messages m 
      JOIN users u ON m.user_id = u.id 
      LEFT JOIN users r ON m.recipient_id = r.id
      ORDER BY m.created_at ASC
    `).all();
    res.json(messages);
  });

  app.post('/api/messages', authenticate, (req: any, res) => {
    const { content, parcel_id, recipient_id, photo_url } = req.body;
    const user_id = req.user.id;
    const result = db.prepare('INSERT INTO messages (user_id, recipient_id, content, parcel_id, photo_url) VALUES (?, ?, ?, ?, ?)')
      .run(user_id, recipient_id || null, content || null, parcel_id || null, photo_url || null);
    
    const message = {
      id: result.lastInsertRowid,
      user_id,
      recipient_id: recipient_id || null,
      content: content || null,
      parcel_id: parcel_id || null,
      photo_url: photo_url || null,
      created_at: new Date().toISOString(),
      full_name: req.user.full_name,
      role: req.user.role
    };

    broadcast(req.user.company_id, {
      type: 'chat_message',
      message
    });

    res.json({ id: result.lastInsertRowid });
  });

  // Apply error handler
  app.use(errorHandler);

  // 404 for API routes
  app.all(['/api', '/api/*'], (req, res) => {
    res.status(404).json({ error: 'API route not found', path: req.path });
  });

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
