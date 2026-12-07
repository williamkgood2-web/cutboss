#!/usr/bin/env node
/**
 * Build OneSixteenth for Capacitor offline WebView:
 * 1) vite build (Vercel/Nitro) → .vercel/output/static
 * 2) briefly serve preview, capture / HTML (full-document hydrate)
 * 3) stage cleaned HTML + static assets into www/
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'www');
const staticDir = join(root, '.vercel', 'output', 'static');
const PORT = 8099;

function run(cmd, args, env = {}) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function captureIndexHtml() {
  const child = spawn(
    'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT)],
    {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
      detached: true,
    },
  );
  const killPreview = () => {
    try {
      if (child.pid) process.kill(-child.pid, 'SIGKILL');
    } catch {
      try { child.kill('SIGKILL'); } catch {}
    }
  };
  let ready = false;
  const onData = (buf) => {
    const s = buf.toString();
    if (s.includes('Local:') || s.includes('127.0.0.1')) ready = true;
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);

  const deadline = Date.now() + 30000;
  while (!ready && Date.now() < deadline) {
    await sleep(200);
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/`);
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {
      /* not up yet */
    }
  }
  if (!ready) {
    killPreview();
    throw new Error('vite preview did not become ready in time');
  }

  const res = await fetch(`http://127.0.0.1:${PORT}/`);
  if (!res.ok) {
    killPreview();
    throw new Error(`preview returned ${res.status}`);
  }
  let html = await res.text();
  killPreview();

  html = html.replace(
    /<script[^>]*src="https:\/\/grok\.com\/grok-app-builder\/extensions\.js"[^>]*><\/script>/gi,
    '',
  );
  html = html.replace(/<title>CutBoss<\/title>/i, '<title>OneSixteenth</title>');
  return html;
}

run('npx', ['vite', 'build'], {
  CAPACITOR: '1',
  VITE_AUTH_ENABLED: 'false',
});

if (!existsSync(staticDir)) {
  console.error('Missing .vercel/output/static after build');
  process.exit(1);
}

const html = await captureIndexHtml();

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(staticDir, www, { recursive: true });
writeFileSync(join(www, 'index.html'), html);

mkdirSync(join(www, 'jobs'), { recursive: true });
writeFileSync(
  join(www, 'jobs', 'index.html'),
  `<!DOCTYPE html><html><head><meta charset="utf-8"/><script>location.replace('/' + location.search + location.hash);</script></head><body></body></html>\n`,
);

writeFileSync(
  join(www, '.capacitor-build.json'),
  JSON.stringify(
    {
      app: 'OneSixteenth',
      appId: 'com.onesixteenth.app',
      builtAt: new Date().toISOString(),
      source: '.vercel/output/static + SSR index.html',
      offline: true,
      note: 'Loads bundled SPA in WebView; does not open cutboss.grok.me',
    },
    null,
    2,
  ),
);

console.log('Capacitor www/ ready (' + (html.length / 1024).toFixed(1) + ' KB index.html)');
console.log('Next: npx cap sync android');
