import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { runSeed } from './seed.js';
import { startBackupScheduler } from './services/backupService.js';

async function start() {
  await connectDatabase();
  await runSeed();
  startBackupScheduler();

  app.listen(env.port, () => {
    console.log(`[API] AREA CONNECT backend listening at http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
