import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required');
if (!key.startsWith('sb_publishable_')) throw new Error('Expected a Supabase publishable key');
mkdirSync('dist', { recursive: true });
for (const file of ['index.html', 'styles.css', 'app.js', 'layout.js'])
  copyFileSync(file, `dist/${file}`);
writeFileSync('dist/config.js', `window.SUPABASE_CONFIG = ${JSON.stringify({ url, key })};\n`);
