// ─────────────────────────────────────────────────────────────────────────────
// firebase.ts — Inicialização do Firebase Admin SDK e cliente Cloud Firestore
// Projeto padrão: Slick (ID: slick-quiz)
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, readFileSync } from 'fs';
import { dirname, isAbsolute, resolve } from 'path';
import { fileURLToPath } from 'url';
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export const DEFAULT_FIREBASE_PROJECT_ID = 'slick-quiz';

export const COLLECTIONS = {
  META: 'meta',
  CLASSES: 'classes',
  QUIZZES: 'quizzes',
  HISTORY: 'history',
} as const;

export type StorageDriver = 'auto' | 'firestore' | 'local';

export interface FirebaseStatus {
  enabled: boolean;
  driver: StorageDriver;
  storage: 'firestore' | 'local-json';
  projectId: string;
  credentialSource: string | null;
  emulatorHost: string | null;
  error?: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SERVER_ROOT = resolve(__dirname, '../..');

let firebaseApp: App | null = null;
let firestoreDb: Firestore | null = null;
let currentStatus: FirebaseStatus = {
  enabled: false,
  driver: 'auto',
  storage: 'local-json',
  projectId: DEFAULT_FIREBASE_PROJECT_ID,
  credentialSource: null,
  emulatorHost: null,
};

function getStorageDriver(): StorageDriver {
  const raw = (process.env.STORAGE_DRIVER ?? 'auto').trim().toLowerCase();
  if (raw === 'firestore' || raw === 'local' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

function resolveServerPath(filePath: string): string {
  return isAbsolute(filePath) ? filePath : resolve(SERVER_ROOT, filePath);
}

function parseServiceAccountJson(raw: string): ServiceAccount {
  const trimmed = raw.trim();
  const decoded = trimmed.startsWith('{')
    ? trimmed
    : Buffer.from(trimmed, 'base64').toString('utf-8');
  return JSON.parse(decoded) as ServiceAccount;
}

function loadServiceAccountFromFile(filePath: string): ServiceAccount {
  const raw = readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as ServiceAccount;
}

function resolveCredential(): {
  projectId: string;
  credential?: ReturnType<typeof cert> | ReturnType<typeof applicationDefault>;
  source: string;
} | null {
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();

  if (emulatorHost) {
    return {
      projectId: envProjectId || DEFAULT_FIREBASE_PROJECT_ID,
      source: `emulator (${emulatorHost})`,
    };
  }

  // 1. JSON inline (ou base64) em variável de ambiente
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    const sa = parseServiceAccountJson(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    const saProjectId = (sa as { project_id?: string }).project_id ?? sa.projectId;
    return {
      projectId: envProjectId || saProjectId || DEFAULT_FIREBASE_PROJECT_ID,
      credential: cert(sa),
      source: 'env:FIREBASE_SERVICE_ACCOUNT_JSON',
    };
  }

  // 2. Caminho explícito para o arquivo JSON da conta de serviço
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()) {
    const targetPath = resolveServerPath(process.env.FIREBASE_SERVICE_ACCOUNT_PATH.trim());
    if (!existsSync(targetPath)) {
      throw new Error(`Arquivo de credenciais não encontrado em FIREBASE_SERVICE_ACCOUNT_PATH: ${targetPath}`);
    }
    const sa = loadServiceAccountFromFile(targetPath);
    const saProjectId = (sa as { project_id?: string }).project_id ?? sa.projectId;
    return {
      projectId: envProjectId || saProjectId || DEFAULT_FIREBASE_PROJECT_ID,
      credential: cert(sa),
      source: `file:${targetPath}`,
    };
  }

  // 3. Variável padrão do Google Cloud SDK
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    const targetPath = resolveServerPath(process.env.GOOGLE_APPLICATION_CREDENTIALS.trim());
    if (!existsSync(targetPath)) {
      throw new Error(`Arquivo de credenciais não encontrado em GOOGLE_APPLICATION_CREDENTIALS: ${targetPath}`);
    }
    const sa = loadServiceAccountFromFile(targetPath);
    const saProjectId = (sa as { project_id?: string }).project_id ?? sa.projectId;
    return {
      projectId: envProjectId || saProjectId || DEFAULT_FIREBASE_PROJECT_ID,
      credential: cert(sa),
      source: `env:GOOGLE_APPLICATION_CREDENTIALS`,
    };
  }

  // 4. Credenciais separadas via variáveis de ambiente
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (clientEmail && privateKey) {
    return {
      projectId: envProjectId || DEFAULT_FIREBASE_PROJECT_ID,
      credential: cert({
        projectId: envProjectId || DEFAULT_FIREBASE_PROJECT_ID,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
      source: 'env:FIREBASE_CLIENT_EMAIL+FIREBASE_PRIVATE_KEY',
    };
  }

  // 5. Arquivo padrão na pasta do servidor (ranking-turma/server/serviceAccountKey.json)
  const defaultKeyPath = resolve(SERVER_ROOT, 'serviceAccountKey.json');
  if (existsSync(defaultKeyPath)) {
    const sa = loadServiceAccountFromFile(defaultKeyPath);
    const saProjectId = (sa as { project_id?: string }).project_id ?? sa.projectId;
    return {
      projectId: envProjectId || saProjectId || DEFAULT_FIREBASE_PROJECT_ID,
      credential: cert(sa),
      source: 'file:serviceAccountKey.json',
    };
  }

  return null;
}

export async function initFirebase(): Promise<FirebaseStatus> {
  const driver = getStorageDriver();
  const defaultProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || DEFAULT_FIREBASE_PROJECT_ID;
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim() || null;

  if (driver === 'local') {
    currentStatus = {
      enabled: false,
      driver,
      storage: 'local-json',
      projectId: defaultProjectId,
      credentialSource: null,
      emulatorHost,
    };
    console.log('[Firebase] STORAGE_DRIVER=local — usando apenas arquivos JSON locais.');
    return currentStatus;
  }

  try {
    let resolved = resolveCredential();

    if (!resolved) {
      if (driver === 'firestore') {
        // Tenta Application Default Credentials (ex: Cloud Run / GCE / gcloud auth)
        resolved = {
          projectId: defaultProjectId,
          credential: applicationDefault(),
          source: 'applicationDefault',
        };
      } else {
        currentStatus = {
          enabled: false,
          driver,
          storage: 'local-json',
          projectId: defaultProjectId,
          credentialSource: null,
          emulatorHost,
          error: 'Credenciais do Firebase não configuradas (usando fallback JSON local).',
        };
        console.log(
          `[Firebase] Credenciais não encontradas para o projeto "${defaultProjectId}". Rodando com fallback JSON local.`
        );
        console.log(
          `[Firebase] Para ativar o Firestore, baixe a chave de conta de serviço em:\n` +
            `           https://console.firebase.google.com/project/${defaultProjectId}/settings/serviceaccounts/adminsdk\n` +
            `           e salve como ranking-turma/server/serviceAccountKey.json (ou configure ranking-turma/server/.env).`
        );
        return currentStatus;
      }
    }

    const existingApps = getApps();
    firebaseApp =
      existingApps.length > 0
        ? existingApps[0]
        : initializeApp(
            resolved.credential
              ? { credential: resolved.credential, projectId: resolved.projectId }
              : { projectId: resolved.projectId }
          );

    const db = getFirestore(firebaseApp);
    db.settings({ ignoreUndefinedProperties: true });

    // Teste rápido de conectividade com o Cloud Firestore
    await db.collection(COLLECTIONS.META).doc('_connection_check').get();

    firestoreDb = db;
    currentStatus = {
      enabled: true,
      driver,
      storage: 'firestore',
      projectId: resolved.projectId,
      credentialSource: resolved.source,
      emulatorHost,
    };

    console.log(
      `[Firebase] Cloud Firestore conectado! Projeto: ${resolved.projectId} (${resolved.source})`
    );
    return currentStatus;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    firestoreDb = null;

    if (driver === 'firestore') {
      console.error(`[Firebase] Falha crítica ao conectar ao Cloud Firestore (${defaultProjectId}):`, message);
      throw err;
    }

    currentStatus = {
      enabled: false,
      driver,
      storage: 'local-json',
      projectId: defaultProjectId,
      credentialSource: null,
      emulatorHost,
      error: message,
    };

    console.warn(
      `[Firebase] Não foi possível conectar ao Cloud Firestore (${defaultProjectId}): ${message}\n` +
        `[Firebase] Continuando com persistência local em JSON como fallback.`
    );
    return currentStatus;
  }
}

export function getFirebaseApp(): App | null {
  return firebaseApp;
}

export function getFirestoreDb(): Firestore | null {
  return firestoreDb;
}

export function isFirestoreEnabled(): boolean {
  return firestoreDb !== null;
}

export function getFirebaseStatus(): FirebaseStatus {
  return { ...currentStatus };
}
