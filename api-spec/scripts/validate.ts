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

function resolveRef(ref: string): any {
  const parts = ref.slice(2).split('/');
  let cur: any = openapi;
  for (const p of parts) cur = cur?.[p];
  return cur ?? null;
}

// 1. Pastikan tidak ada $ref eksternal agar kompatibel 100% dengan Bruno OpenAPI Import
const refMatches = [...openapiRaw.matchAll(/\$ref:\s*["']?([^"'\s\n]+)/g)].map((m) => m[1]);
for (const ref of refMatches) {
  if (!ref.startsWith('#/')) {
    errors.push(`Ditemukan $ref eksternal yang tidak kompatibel dengan Bruno Import: ${ref}`);
  } else if (!resolveRef(ref)) {
    errors.push(`Referensi internal tidak ditemukan: ${ref}`);
  }
}

function normalizeBrunoUrl(url: string): string {
  const pathOnly = url
    .replace('{{baseUrl}}', '')
    .replace('{{apiBaseUrl}}', '')
    .replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '{id}');
  return pathOnly.replace(/\{[^}]+\}/g, '{param}');
}

function normalizeOpenApiPath(p: string): string {
  return p.replace(/\{[^}]+\}/g, '{param}');
}

// 2. Petakan seluruh endpoint OpenAPI beserta status codes & contoh responsenya
const openApiOps = new Map<string, Set<number>>();
const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete']);
for (const [pKey, methods] of Object.entries<any>(openapi.paths || {})) {
  for (const [m, op] of Object.entries<any>(methods || {})) {
    if (!httpMethods.has(m)) continue;
    const opKey = `${m.toUpperCase()} ${pKey}`;
    const normKey = `${m.toUpperCase()} ${normalizeOpenApiPath(pKey)}`;
    const resps = op.responses || {};
    const statusKeys = Object.keys(resps);

    if (statusKeys.length === 0) {
      errors.push(`Endpoint ${opKey} tidak memiliki responses.`);
      continue;
    }
    if (!statusKeys.includes('200') && !statusKeys.includes('201')) {
      errors.push(`Endpoint ${opKey} harus mendokumentasikan response sukses 200 atau 201.`);
    }
    if (!statusKeys.includes('500')) {
      errors.push(`Endpoint ${opKey} harus mendokumentasikan response 500 (INTERNAL_ERROR).`);
    }

    const expectedStatuses = new Set<number>();
    for (const sKey of statusKeys) {
      const rawResp = resps[sKey];
      const resolved = rawResp?.$ref ? resolveRef(rawResp.$ref) : rawResp;
      const jsonContent = resolved?.content?.['application/json'];
      if (jsonContent) {
        expectedStatuses.add(Number(sKey));
        const hasExample = jsonContent.example !== undefined;
        const hasExamples = Boolean(jsonContent.examples && Object.keys(jsonContent.examples).length > 0);
        if (hasExample && hasExamples) {
          errors.push(`Endpoint ${opKey} status ${sKey} tidak boleh mencampur 'example' dan 'examples' secara bersamaan.`);
        }
        if (!hasExample && !hasExamples) {
          errors.push(`Endpoint ${opKey} status ${sKey} belum memiliki example atau examples di OpenAPI.`);
        }
      }
    }
    openApiOps.set(normKey, expectedStatuses);
  }
}

const brunoOps = new Set<string>();
let brunoFileCount = 0;
let brunoExampleCount = 0;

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
    if (!req?.http?.method || !req?.http?.url) {
      errors.push(`File Bruno tidak valid: ${full}`);
      continue;
    }
    if (!req.docs || typeof req.docs !== 'string' || !req.docs.includes('Daftar Kode Response')) {
      errors.push(`File Bruno belum memiliki tabel Daftar Kode Response: ${full}`);
    }
    if (!Array.isArray(req.runtime?.assertions) || req.runtime.assertions.length === 0) {
      errors.push(`File Bruno belum memiliki runtime.assertions: ${full}`);
    }

    const normKey = `${String(req.http.method).toUpperCase()} ${normalizeBrunoUrl(req.http.url)}`;
    brunoOps.add(normKey);

    if (!Array.isArray(req.examples) || req.examples.length === 0) {
      errors.push(`File Bruno belum memiliki array native examples[]: ${full}`);
      continue;
    }

    const observedStatuses = new Set<number>();
    for (const ex of req.examples) {
      brunoExampleCount++;
      const status = Number(ex?.response?.status);
      if (!Number.isInteger(status) || !ex?.response?.statusText) {
        errors.push(`Contoh response tanpa status/statusText valid pada ${full} (${ex?.name})`);
        continue;
      }
      observedStatuses.add(status);

      const rawData = ex?.response?.body?.data;
      if (typeof rawData !== 'string') {
        errors.push(`Contoh response body bukan JSON string pada ${full} (${ex?.name})`);
        continue;
      }
      try {
        const parsedBody = JSON.parse(rawData);
        if (status >= 400) {
          const isAuthRoute = normKey.includes('/auth/');
          const validStandard =
            parsedBody?.success === false && typeof parsedBody?.code === 'string' && Boolean(parsedBody?.message);
          const validBetterAuth =
            isAuthRoute && typeof parsedBody?.code === 'string' && Boolean(parsedBody?.message);
          if (!validStandard && !validBetterAuth) {
            errors.push(
              `Contoh error status ${status} harus mengikuti format response error standar pada ${full} (${ex?.name})`
            );
          }
        }
      } catch {
        errors.push(`JSON contoh response tidak valid pada ${full} (${ex?.name})`);
      }
    }

    const expectedStatuses = openApiOps.get(normKey);
    if (!expectedStatuses) {
      errors.push(`Operasi Bruno tidak cocok dengan OpenAPI (${normKey}): ${full}`);
    } else {
      for (const expectedStatus of expectedStatuses) {
        if (!observedStatuses.has(expectedStatus)) {
          errors.push(`File Bruno ${full} belum menyertakan example untuk HTTP ${expectedStatus}`);
        }
      }
    }
  }
}

scanBruno(BRUNO_DIR);

for (const opKey of openApiOps.keys()) {
  if (!brunoOps.has(opKey)) {
    errors.push(`Endpoint OpenAPI belum ada di koleksi Bruno api-spec/bruno/: ${opKey}`);
  }
}

if (errors.length > 0) {
  console.error('Validasi api-spec GAGAL:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}

console.log(
  `Validasi api-spec LOLOS: ${openApiOps.size} endpoint OpenAPI, ${brunoFileCount} file request Bruno, ${brunoExampleCount} contoh response.`
);
