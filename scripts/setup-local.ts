import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Client } from 'pg';

const rootDir = process.cwd();
const envPath = path.join(rootDir, '.env');
const envExamplePath = path.join(rootDir, '.env.example');

if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  fs.copyFileSync(envExamplePath, envPath);
  console.log('✓ Fichier .env créé à partir de .env.example');
}

dotenv.config({ path: envPath });

function getTargetConfig() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    const parsed = new URL(databaseUrl);
    const dbName = parsed.pathname.replace(/^\/+/, '') || 'oni_dashboard';
    return {
      databaseUrl,
      dbName,
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port || 5432),
      user: decodeURIComponent(parsed.username || 'postgres'),
      password: decodeURIComponent(parsed.password || ''),
    };
  }

  return {
    databaseUrl: undefined,
    dbName: process.env.SQL_DB_NAME || process.env.PGDATABASE || 'oni_dashboard',
    host: process.env.SQL_HOST || process.env.PGHOST || 'localhost',
    port: Number(process.env.SQL_PORT || process.env.PGPORT || 5432),
    user: process.env.SQL_USER || process.env.PGUSER || 'postgres',
    password: process.env.SQL_PASSWORD ?? process.env.PGPASSWORD ?? '',
  };
}

async function ensureDatabaseExists() {
  const cfg = getTargetConfig();
  if (!/^[a-zA-Z0-9_]+$/.test(cfg.dbName)) {
    throw new Error(
      `Nom de base de données invalide "${cfg.dbName}". Utilisez uniquement lettres, chiffres et underscores.`
    );
  }

  const targetClient = new Client(
    cfg.databaseUrl
      ? { connectionString: cfg.databaseUrl }
      : {
          host: cfg.host,
          port: cfg.port,
          user: cfg.user,
          password: cfg.password,
          database: cfg.dbName,
        }
  );

  try {
    await targetClient.connect();
    await targetClient.end();
    console.log(`✓ Connexion PostgreSQL réussie sur "${cfg.dbName}"`);
    return;
  } catch (err) {
    await targetClient.end().catch(() => {});
    const pgCode =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (pgCode !== '3D000') {
      throw err;
    }

    console.log(`• Base "${cfg.dbName}" absente, création automatique...`);
    let adminConnectionString: string | undefined;
    if (cfg.databaseUrl) {
      const adminUrl = new URL(cfg.databaseUrl);
      adminUrl.pathname = '/postgres';
      adminConnectionString = adminUrl.toString();
    }

    const adminClient = new Client(
      adminConnectionString
        ? { connectionString: adminConnectionString }
        : {
            host: cfg.host,
            port: cfg.port,
            user: cfg.user,
            password: cfg.password,
            database: 'postgres',
          }
    );

    await adminClient.connect();
    try {
      await adminClient.query(`CREATE DATABASE "${cfg.dbName}"`);
      console.log(`✓ Base PostgreSQL "${cfg.dbName}" créée`);
    } finally {
      await adminClient.end();
    }
  }
}

async function main() {
  try {
    await ensureDatabaseExists();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('✗ Impossible de joindre PostgreSQL :', message);
    console.error(
      '  Astuce 1 (Docker) : lancez `docker compose up -d postgres` puis relancez `npm run setup:local`.'
    );
    console.error(
      '  Astuce 2 (Local)  : vérifiez que le service PostgreSQL est démarré et que .env correspond à vos identifiants.'
    );
    process.exit(1);
  }

  const { ensureSeeded, isMemoryFallbackActive } = await import(
    '../src/db/oniRepository.ts'
  );
  const { createPool } = await import('../src/db/index.ts');

  await ensureSeeded();
  if (isMemoryFallbackActive()) {
    console.error('✗ PostgreSQL indisponible : bascule en mémoire détectée.');
    process.exit(1);
  }

  const pool = createPool();
  const counts = await pool.query(
    `SELECT
      (SELECT count(*)::int FROM departements) AS departements,
      (SELECT count(*)::int FROM communes) AS communes,
      (SELECT count(*)::int FROM bureaus) AS bureaus`
  );
  await pool.end();

  const row = counts.rows[0] ?? {};
  console.log(
    `✓ Schéma PostgreSQL et données ONI initialisés (${row.departements ?? 0} départements, ${row.communes ?? 0} communes, ${row.bureaus ?? 0} bureaux).`
  );
  console.log('✓ Prêt ! Démarrez avec : npm run dev  (ou  npm run build && npm start)');
}

main().catch((err) => {
  console.error('Erreur setup-local :', err);
  process.exit(1);
});
