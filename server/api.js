// Service API seul (conteneur `api`) : comptes et progression.
import { app } from './app.js';
const port = Number(process.env.PORT) || 3001;
app.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`API sur le port ${port}`));
