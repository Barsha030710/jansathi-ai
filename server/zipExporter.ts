import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.next',
  '.cache',
  '.aistudio',
  'coverage',
]);

const EXCLUDED_FILES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.DS_Store',
  'jansathi-ai.zip',
]);

function collectFiles(rootDir: string, currentDir: string, zip: JSZip, prefixFolder: string): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    if (EXCLUDED_DIRS.has(entry.name) || EXCLUDED_FILES.has(entry.name)) {
      continue;
    }
    // Skip any other .env.* secret files except .env.example
    if (entry.name.startsWith('.env') && entry.name !== '.env.example') {
      continue;
    }

    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(rootDir, fullPath).split(path.sep).join('/');

    if (entry.isDirectory()) {
      collectFiles(rootDir, fullPath, zip, prefixFolder);
    } else if (entry.isFile()) {
      const content = fs.readFileSync(fullPath);
      zip.file(`${prefixFolder}/${relativePath}`, content);
    }
  }
}

export async function buildProjectZipBuffer(rootDir: string): Promise<Buffer> {
  const zip = new JSZip();
  collectFiles(rootDir, rootDir, zip, 'jansathi-ai');
  return zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
