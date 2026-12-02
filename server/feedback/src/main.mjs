import { loadConfig } from './config.mjs';
import { createFeedbackStore } from './db.mjs';
import { createFeedbackApp } from './app.mjs';

const config = loadConfig(process.env);
if (config.hashSaltEphemeral) {
  console.warn(
    '[tide-feedback] FEEDBACK_HASH_SALT is not set; using an ephemeral random salt for this process.'
  );
}

const store = createFeedbackStore(config.dbPath);
const server = createFeedbackApp({ store, config });

server.listen(config.port, config.host, () => {
  console.log(`[tide-feedback] listening on http://${config.host}:${config.port}`);
});

function shutdown(signal) {
  console.log(`[tide-feedback] received ${signal}, shutting down...`);
  server.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
