// Copie complète et cohérente de la base dans data/export.db (le journal WAL est intégré).
import { rmSync } from 'node:fs';
import { db } from './db.js';
rmSync('data/export.db', { force: true });
db.prepare('VACUUM INTO ?').run('data/export.db');
console.log('Base copiée dans data/export.db');
