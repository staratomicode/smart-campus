import * as fs from 'fs';
import { resolve } from 'path';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const dotenv = require('dotenv');

// Load .env.local (e.g. written by `neon deploy`) before @prisma/client auto-loads apps/api/.env.
// Uses override: false so explicit environment variables (Docker, Render, CI) always take precedence.
const envLocalCandidates = [
  resolve(process.cwd(), '.env.local'),
  resolve(process.cwd(), '..', '..', '.env.local'),
  resolve(__dirname, '..', '..', '..', '.env.local'),
];

for (const candidate of envLocalCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
    break;
  }
}
