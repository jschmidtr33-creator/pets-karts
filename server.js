import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const dist = path.join(__dirname, 'dist');

app.disable('x-powered-by');
app.get('/health', (_req, res) => res.json({ ok: true, game: 'Race Karts' }));
app.use(express.static(dist, { maxAge: '7d', index: false, setHeaders: (res, file) => { if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Race Karts corriendo en el puerto ${port}`));
