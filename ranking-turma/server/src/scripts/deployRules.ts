// ─────────────────────────────────────────────────────────────────────────────
// deployRules.ts — Publica firestore.rules diretamente no projeto Firebase
// Usa firebase-admin/security-rules com as credenciais já configuradas no servidor
// ─────────────────────────────────────────────────────────────────────────────

import 'dotenv/config';
import { existsSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { getSecurityRules } from 'firebase-admin/security-rules';
import { getFirebaseApp, initFirebase } from '../storage/firebase.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main(): Promise<void> {
  const rulesPath = resolve(__dirname, '../../../../firestore.rules');
  if (!existsSync(rulesPath)) {
    throw new Error(`Arquivo firestore.rules não encontrado em: ${rulesPath}`);
  }

  const source = readFileSync(rulesPath, 'utf-8');

  const status = await initFirebase();
  const app = getFirebaseApp();
  if (!status.enabled || !app) {
    throw new Error(
      `Firebase não conectado (${status.error ?? 'verifique serviceAccountKey.json ou .env'}).`
    );
  }

  console.log(`[Firebase Rules] Publicando ${rulesPath} no projeto "${status.projectId}"...`);
  const ruleset = await getSecurityRules(app).releaseFirestoreRulesetFromSource(source);

  console.log(`✅ Firestore Security Rules publicadas com sucesso!`);
  console.log(`   Projeto: ${status.projectId}`);
  console.log(`   Ruleset: ${ruleset.name}`);
  console.log(`   Criado em: ${ruleset.createTime}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Erro ao publicar firestore.rules:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
