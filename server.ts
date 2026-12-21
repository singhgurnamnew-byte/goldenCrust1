import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createApiApp } from './server/api';

const port = Number(process.env.PORT ?? 3000);
const distDir = path.resolve(process.cwd(), 'dist');

const app = express();
app.use(createApiApp());
app.use(express.static(distDir));
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Golden Crust server listening on http://localhost:${port}`);
});
