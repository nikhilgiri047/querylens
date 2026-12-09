#!/usr/bin/env node
import { start } from './server.js';

const args = process.argv.slice(2);
const cmd = args[0] || 'serve';
if (cmd === 'serve') {
  const port = parseInt(args.find((a, i) => args[i - 1] === '--port') || '8130', 10);
  const host = args.find((a, i) => args[i - 1] === '--host') || '127.0.0.1';
  start(port, host);
} else if (cmd === 'seed') {
  const { seedDemo } = await import('./db.js');
  seedDemo();
  console.log('demo database seeded');
} else {
  console.log('QueryLens CLI');
  console.log('  querylens serve [--port 8130] [--host 127.0.0.1]');
  console.log('  querylens seed');
}
