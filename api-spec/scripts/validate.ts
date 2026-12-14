import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SPEC_ROOT = resolve(import.meta.dir, '..');
const OPENAPI_PATH = join(SPEC_ROOT, 'openapi.yaml');
const BRUNO_DIR = join(SPEC_ROOT, 'bruno');

const errors: string[] = [];

const openapiRaw = readFileSync(OPENAPI_PATH, 'utf8');
const openapi = Bun.YAML.parse(openapiRaw) as Record<string, any>;

if (!openapi || openapi.openapi !== '3.1.0') {
  errors.push('openapi.yaml harus menggunakan versi OpenAPI 3.1.0.');
}

// 1. Pastikan tidak ada $ref eksternal agar kompatibel 100% dengan Bruno OpenAPI Import
const refMatches = [...openapiRaw.matchAll(/\$ref:\s*["']?([^"'\s\n]+)/g)].map((m) => m[1]);
for (const ref of refMatches) {
  if (!ref.startsWith('#/')) {
    errors.push(`Ditemukan $ref eksternal yang tidak kompatibel dengan Bruno Import: ${ref}`);
  } else {
    const parts = ref.slice(2).split('/');
    let cur: any = openapi;
    for (const p of parts) cur = cur?.[p];
    if (!cur) errors.push(`Referensi internal tidak ditemukan: ${ref}`);
  }
}

// 2. Pastikan seluruh endpoint di openapi.yaml terpetakan di api-spec/bruno/
const openApiOps = new Set<string>();
const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete']);
for (const [pKey, methods] of Object.entries<any>(openapi.paths || {})) {
  for (const [m, op] of Object.entries<any>(methods || {})) {
    if (!httpMethods.has(m)) continue;
    openApiOps.add(`${m.toUpperCase()} ${pKey}`);
    if (!op.responses || Object.keys(op.responses).length === 0) {
      errors.push(`Endpoint ${m.toUpperCase()} ${pKey} tidak memiliki responses.`);
    }
  }
}

const brunoOps = new Set<string>();
let brunoFileCount = 0;

function normalizeBrunoUrl(url: string): string {
  const pathOnly = url
    .replace('{{baseUrl}}', '')
    .replace('{{apiBaseUrl}}', '')
    .replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '{id}');
  // Samakan parameter {id} untuk pencocokan
  return pathOnly.replace(/\{[^}]+\}/g, '{param}');
}

function normalizeOpenApiPath(p: string): string {
  return p.replace(/\{[^}]+\}/g, '{param}');
}

function scanBruno(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'environments') scanBruno(full);
      continue;
    }
    if (!entry.name.endsWith('.yml') || entry.name === 'opencollection.yml' || entry.name === 'folder.yml') {
      continue;
    }
    brunoFileCount++;
    const req = Bun.YAML.parse(readFileSync(full, 'utf8')) as Record<string, any>;
    if (!req.http?.method || !req.http?.url) {
      errors.push(`File Bruno tidak valid: ${full}`);
      continue;
    }
    if (!req.docs || typeof req.docs !== 'string' || !req.docs.includes('Contoh Response')) {
      errors.push(`File Bruno belum memiliki dokumentasi contoh response: ${full}`);
    }
    if (!Array.isArray(req.runtime?.assertions) || req.runtime.assertions.length === 0) {
      errors.push(`File Bruno belum memiliki runtime.assertions: ${full}`);
    }
    brunoOps.add(`${String(req.http.method).toUpperCase()} ${normalizeBrunoUrl(req.http.url)}`);
  }
}

scanBruno(BRUNO_DIR);

for (const opKey of openApiOps) {
  const [method, pathKey] = opKey.split(' ');
  const normalized = `${method} ${normalizeOpenApiPath(pathKey)}`;
  if (!brunoOps.has(normalized)) {
    errors.push(`Endpoint OpenAPI belum ada di koleksi Bruno api-spec/bruno/: ${opKey}`);
  }
}

if (errors.length > 0) {
  console.error('Validasi api-spec GAGAL:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}

console.log(`Validasi api-spec LOLOS: ${openApiOps.size} endpoint OpenAPI, ${brunoFileCount} file request Bruno.`);
