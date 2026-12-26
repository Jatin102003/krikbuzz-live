import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';

let mongodProcess = null;
let memoryServer = null;
let tempDbPath = null;

const LOCAL_MONGOD_CANDIDATES = [
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  'mongod',
];

async function startLocalMongod(binaryPath) {
  tempDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'krikbuzz-test-db-'));
  const port = 27018 + Math.floor(Math.random() * 1000);

  mongodProcess = spawn(
    binaryPath,
    ['--dbpath', tempDbPath, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'],
    { stdio: 'ignore' }
  );

  const uri = `mongodb://127.0.0.1:${port}/krikbuzz_test`;
  const deadline = Date.now() + 15000;

  while (Date.now() < deadline) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 1000 });
      return uri;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error('Timed out waiting for local mongod to start');
}

export async function connectTestDB() {
  if (mongoose.connection.readyState === 1) return;

  if (process.env.TEST_MONGODB_URI) {
    await mongoose.connect(process.env.TEST_MONGODB_URI);
    return;
  }

  for (const candidate of LOCAL_MONGOD_CANDIDATES) {
    if (candidate === 'mongod' || fs.existsSync(candidate)) {
      try {
        await startLocalMongod(candidate);
        return;
      } catch {
        if (mongodProcess) {
          mongodProcess.kill();
          mongodProcess = null;
        }
      }
    }
  }

  // Lazy-import fallback only when no local mongod binary is installed.
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri());
}

export async function clearTestDB() {
  if (mongoose.connection.readyState !== 1) return;
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function disconnectTestDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  if (mongodProcess) {
    mongodProcess.kill();
    mongodProcess = null;
  }
  if (tempDbPath && fs.existsSync(tempDbPath)) {
    try {
      fs.rmSync(tempDbPath, { recursive: true, force: true });
    } catch {
      // Ignore Windows file-lock race on temp cleanup.
    }
    tempDbPath = null;
  }
}
