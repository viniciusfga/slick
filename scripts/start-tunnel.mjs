// ─────────────────────────────────────────────────────────────────────────────
// start-tunnel.mjs — Sobe o servidor Slick + Túnel Público Cloudflare (1 comando)
// Uso: npm run tunnel
// ─────────────────────────────────────────────────────────────────────────────

import { spawn, spawnSync } from 'child_process';
import { existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = resolve(__dirname, '..');
const PORT = process.env.PORT || '3001';
const SKIP_BUILD = process.argv.includes('--no-build');

const TRYCLOUDFLARE_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

function runBuild() {
  console.log('\n[1/3] Compilando frontend e servidor...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const res = spawnSync(npmCmd, ['run', 'build'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error('\n❌ Falha ao compilar o projeto.');
    process.exit(res.status ?? 1);
  }
}

function startServer(publicUrl) {
  const serverEntry = resolve(ROOT_DIR, 'ranking-turma/server/dist/index.js');
  if (!existsSync(serverEntry)) {
    console.error(`❌ Build do servidor não encontrado em ${serverEntry}`);
    process.exit(1);
  }

  console.log('\n[3/3] Iniciando servidor com URL pública vinculada ao QR Code...');
  const server = spawn(process.execPath, [serverEntry], {
    cwd: resolve(ROOT_DIR, 'ranking-turma/server'),
    env: {
      ...process.env,
      PORT,
      PUBLIC_URL: publicUrl,
    },
    stdio: 'inherit',
  });

  setTimeout(() => {
    console.log('\n====================================================================');
    console.log('  SLICK — MODO TÚNEL PÚBLICO ATIVO (4G/5G E OUTROS WI-FI)');
    console.log('====================================================================');
    console.log(`  Painel do Professor (SEU PC):  http://localhost:${PORT}`);
    console.log(`  Modo Projetor (SEU PC):        http://localhost:${PORT}/#/projetor`);
    console.log(`  Link dos Alunos (qualquer rede): ${publicUrl}/#/entrar`);
    console.log('--------------------------------------------------------------------');
    console.log('  • O QR Code em #/lobby já aponta automaticamente para o link público.');
    console.log('  • Mantenha esta janela aberta durante a aula (Ctrl+C para encerrar).');
    console.log('====================================================================\n');
  }, 1500);

  return server;
}

if (!SKIP_BUILD) {
  runBuild();
}

console.log(`\n[2/3] Abrindo túnel Cloudflare para http://127.0.0.1:${PORT}...`);

const tunnel = spawn('cloudflared', ['tunnel', '--url', `http://127.0.0.1:${PORT}`], {
  cwd: ROOT_DIR,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverProc = null;
let tunnelUrlFound = false;

function handleTunnelOutput(chunk) {
  const text = chunk.toString('utf8');
  if (!tunnelUrlFound) {
    const match = text.match(TRYCLOUDFLARE_RE);
    if (match) {
      tunnelUrlFound = true;
      const publicUrl = match[0];
      console.log(`✅ Túnel público criado: ${publicUrl}`);
      serverProc = startServer(publicUrl);
      serverProc.on('exit', (code) => {
        if (tunnel && !tunnel.killed) tunnel.kill();
        process.exit(code ?? 0);
      });
    }
  }
}

tunnel.stdout.on('data', handleTunnelOutput);
tunnel.stderr.on('data', handleTunnelOutput);

tunnel.on('error', (err) => {
  console.error('\n❌ Não foi possível iniciar o cloudflared:', err.message);
  console.error('   Instale com: winget install Cloudflare.cloudflared');
  process.exit(1);
});

tunnel.on('exit', (code) => {
  if (!tunnelUrlFound) {
    console.error(`\n❌ cloudflared encerrou antes de gerar a URL pública (código ${code}).`);
  }
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
  }
  process.exit(code ?? 0);
});

function shutdown() {
  console.log('\nEncerrando servidor e túnel público...');
  if (serverProc && !serverProc.killed) serverProc.kill();
  if (tunnel && !tunnel.killed) tunnel.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
