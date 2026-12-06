import { DatabaseSync } from 'node:sqlite';

export const STATUSES = ['Open', 'Planned', 'In Progress', 'Released', 'Declined'];

export class Store {
  constructor(path) {
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS suggestions (
        id INTEGER PRIMARY KEY, author TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Open', message TEXT, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS votes (
        suggestion INTEGER REFERENCES suggestions(id) ON DELETE CASCADE,
        user TEXT NOT NULL, value INTEGER NOT NULL CHECK(value IN (-1,1)),
        PRIMARY KEY(suggestion,user));
      CREATE TABLE IF NOT EXISTS tickets (
        id INTEGER PRIMARY KEY, owner TEXT NOT NULL, subject TEXT NOT NULL, detail TEXT NOT NULL,
        channel TEXT, status TEXT NOT NULL DEFAULT 'creating', created INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS active_ticket ON tickets(owner) WHERE status IN ('creating','open');
      CREATE TABLE IF NOT EXISTS welcomes (
        user TEXT NOT NULL, joined INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(user,joined));
      CREATE TABLE IF NOT EXISTS member_roles (
        user TEXT NOT NULL, joined INTEGER NOT NULL, jam INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(user,joined));
      CREATE TABLE IF NOT EXISTS champions (
        id INTEGER PRIMARY KEY, user TEXT NOT NULL, jam TEXT NOT NULL, place INTEGER NOT NULL CHECK(place IN (1,2,3)),
        game TEXT, created INTEGER NOT NULL);`);
  }
  get(key) { return this.db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value; }
  set(key, value) { this.db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(key, String(value)); }
  suggestion(id) { return this.db.prepare('SELECT * FROM suggestions WHERE id=?').get(id); }
  createSuggestion(author, title, detail, now = Date.now()) {
    validateText(title,detail);
    const recent = this.db.prepare('SELECT created FROM suggestions WHERE author=? ORDER BY created DESC LIMIT 1').get(author);
    if (recent && now - recent.created < 60_000) throw new Error('Please wait one minute between suggestions.');
    const r = this.db.prepare('INSERT INTO suggestions(author,title,detail,created) VALUES (?,?,?,?)').run(author,title,detail,now);
    return this.suggestion(Number(r.lastInsertRowid));
  }
  publishSuggestion(id, message) { this.db.prepare('UPDATE suggestions SET message=? WHERE id=?').run(message,id); }
  discardSuggestion(id) { this.db.prepare('DELETE FROM suggestions WHERE id=? AND message IS NULL').run(id); }
  vote(id, user, value) {
    if (![1,-1,0].includes(value)) throw new Error('Invalid vote.');
    if (!this.suggestion(id)?.message) throw new Error('This suggestion is unavailable.');
    if (value === 0) this.db.prepare('DELETE FROM votes WHERE suggestion=? AND user=?').run(id,user);
    else this.db.prepare('INSERT INTO votes VALUES (?,?,?) ON CONFLICT(suggestion,user) DO UPDATE SET value=excluded.value').run(id,user,value);
    return this.counts(id);
  }
  counts(id) {
    const r = this.db.prepare('SELECT SUM(value=1) AS yes, SUM(value=-1) AS no FROM votes WHERE suggestion=?').get(id);
    return {yes:r.yes ?? 0, no:r.no ?? 0};
  }
  status(id, status) {
    if (!STATUSES.includes(status)) throw new Error('Invalid status.');
    this.db.prepare('UPDATE suggestions SET status=? WHERE id=?').run(status,id);
  }
  activeTicket(owner) { return this.db.prepare("SELECT * FROM tickets WHERE owner=? AND status IN ('creating','open')").get(owner); }
  ticket(id) { return this.db.prepare('SELECT * FROM tickets WHERE id=?').get(id); }
  reserveTicket(owner, subject, detail) {
    validateText(subject,detail);
    if(this.activeTicket(owner)) throw new Error('You already have an open ticket.');
    const last=this.db.prepare('SELECT created FROM tickets WHERE owner=? ORDER BY created DESC LIMIT 1').get(owner);
    if(last && Date.now()-last.created<60_000) throw new Error('Please wait one minute before opening another ticket.');
    const r=this.db.prepare('INSERT INTO tickets(owner,subject,detail,created) VALUES (?,?,?,?)').run(owner,subject,detail,Date.now());
    return this.ticket(Number(r.lastInsertRowid));
  }
  openTicket(id, channel) { this.db.prepare("UPDATE tickets SET status='open',channel=? WHERE id=?").run(channel,id); }
  finishTicket(id, status='closed') { this.db.prepare('UPDATE tickets SET status=? WHERE id=?').run(status,id); }
  tickets() { return this.db.prepare("SELECT * FROM tickets WHERE status IN ('open','creating')").all(); }
  queueWelcome(user, joined) { this.db.prepare('INSERT OR IGNORE INTO welcomes(user,joined) VALUES (?,?)').run(user,joined); }
  pendingWelcomes() { return this.db.prepare('SELECT * FROM welcomes WHERE sent=0').all(); }
  welcomeSent(user,joined) { this.db.prepare('UPDATE welcomes SET sent=1 WHERE user=? AND joined=?').run(user,joined); }
  queueRoles(user, joined, jam=false) { this.db.prepare('INSERT OR IGNORE INTO member_roles(user,joined,jam) VALUES (?,?,?)').run(user,joined,jam?1:0); }
  pendingRoles() { return this.db.prepare('SELECT * FROM member_roles WHERE done=0').all(); }
  rolesDone(user,joined) { this.db.prepare('UPDATE member_roles SET done=1 WHERE user=? AND joined=?').run(user,joined); }
  addChampion(user, jam, place, game=null) {
    if(![1,2,3].includes(place)) throw new Error('Place must be 1, 2 or 3.');
    if(!jam.trim() || jam.length>100) throw new Error('Please enter the jam name (1–100 characters).');
    if(this.db.prepare('SELECT 1 FROM champions WHERE user=? AND jam=? AND place=?').get(user,jam.trim(),place)) throw new Error('This champion is already recorded.');
    const r=this.db.prepare('INSERT INTO champions(user,jam,place,game,created) VALUES (?,?,?,?,?)').run(user,jam.trim(),place,game,Date.now());
    return this.db.prepare('SELECT * FROM champions WHERE id=?').get(Number(r.lastInsertRowid));
  }
  championCount(user) { return this.db.prepare('SELECT COUNT(*) AS n FROM champions WHERE user=?').get(user).n; }
  close() { this.db.close(); }
}

export function validateText(title,detail) {
  if(title.trim().length<3 || title.length>100 || detail.trim().length<10 || detail.length>2000) throw new Error('Please enter a title (3–100 characters) and a description (10–2000 characters).');
}

// Serialize changes to a single Discord message/channel to avoid stale vote counts and duplicate tickets.
export class Locks {
  pending = new Map();
  async run(key, fn) {
    const previous = this.pending.get(key) ?? Promise.resolve();
    const next = previous.catch(()=>{}).then(fn);
    this.pending.set(key,next);
    try { return await next; } finally { if(this.pending.get(key)===next) this.pending.delete(key); }
  }
}
