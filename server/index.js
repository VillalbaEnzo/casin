// Tout en un, sans Docker : pages, API et tables multijoueur dans un seul processus.
import { fileURLToPath } from 'node:url';
import express from 'express';
try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); } catch { /* .env facultatif */ }
process.env.PUBLIC_URL ||= process.env.RENDER_EXTERNAL_URL || ''; // Render fournit l'adresse du site
const { app } = await import('./app.js'), { attach } = await import('./game/hub.js');
const port = Number(process.env.PORT) || 3000, host = process.env.HOST || '127.0.0.1';
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url)), { cacheControl: true, maxAge: 0 }));
const srv = app.listen(port, host, () => console.log(`\n  Casin est ouvert : http://localhost:${port}\n  (Ctrl+C pour fermer)\n`));
srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Le port ${port} est déjà pris. Essaie : PORT=3001 npm start` : e); process.exit(1); });
attach(srv);
