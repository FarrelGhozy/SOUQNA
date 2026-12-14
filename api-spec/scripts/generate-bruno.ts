import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '../..');
const SPEC_ROOT = join(ROOT, 'api-spec');
const OPENAPI_PATH = join(SPEC_ROOT, 'openapi.yaml');
const BRUNO_DIR = join(SPEC_ROOT, 'bruno');
const LEGACY_BRUNO_DIR = join(ROOT, 'backend', 'bruno-collection');

const openapi = Bun.YAML.parse(readFileSync(OPENAPI_PATH, 'utf8')) as Record<string, any>;

function resolveJsonRef(ref: string): any {
  if (!ref.startsWith('#/')) return null;
  const parts = ref.slice(2).split('/');
  let cur: any = openapi;
  for (const p of parts) {
    cur = cur?.[p];
  }
  return cur ?? null;
}

function buildSampleFromSchema(schema: any, depth = 0): any {
  if (!schema || depth > 4) return null;
  if (schema.$ref) return buildSampleFromSchema(resolveJsonRef(schema.$ref), depth + 1);
  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.allOf)) {
    const merged: Record<string, any> = {};
    for (const part of schema.allOf) {
      const sample = buildSampleFromSchema(part, depth + 1);
      if (sample && typeof sample === 'object' && !Array.isArray(sample)) {
        Object.assign(merged, sample);
      }
    }
    return merged;
  }
  if (schema.type === 'array') {
    const item = buildSampleFromSchema(schema.items, depth + 1);
    return item !== null ? [item] : [];
  }
  if (schema.type === 'object' || schema.properties) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries<any>(schema.properties || {})) {
      out[k] = buildSampleFromSchema(v, depth + 1);
    }
    return out;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];
  if (schema.type === 'integer' || schema.type === 'number') return 0;
  if (schema.type === 'boolean') return true;
  if (schema.format === 'date-time') return '2026-11-14T09:00:00.000Z';
  return '';
}

function normalizeUrlToPath(url: string): string {
  return url
    .replace('{{baseUrl}}', '')
    .replace('{{apiBaseUrl}}', '')
    .replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '{$1}')
    .replace(/\{cartItemId\}/g, '{id}')
    .replace(/\{orderId\}/g, '{id}')
    .replace(/\{checkoutId\}/g, '{id}')
    .replace(/\{conversationId\}/g, '{id}')
    .replace(/\{orderItemId\}/g, '{id}')
    .replace(/\{voucherId\}/g, '{id}')
    .replace(/\{userId\}/g, '{id}')
    .replace(/\{variantId\}/g, '{id}')
    .replace(/\{storeId\}/g, '{id}')
    .replace(/\{productId\}/g, '{id}');
}

function findOperation(method: string, url: string): { pathKey: string; op: any } | null {
  const m = method.toLowerCase();
  const norm = normalizeUrlToPath(url);
  const paths = openapi.paths || {};
  if (paths[norm]?.[m]) return { pathKey: norm, op: paths[norm][m] };

  // Fallback pencocokan pola path berparameter
  const normSegs = norm.split('/').filter(Boolean);
  for (const [pKey, methods] of Object.entries<any>(paths)) {
    if (!methods?.[m]) continue;
    const keySegs = pKey.split('/').filter(Boolean);
    if (keySegs.length !== normSegs.length) continue;
    const match = keySegs.every((seg, i) => seg === normSegs[i] || (seg.startsWith('{') && normSegs[i].startsWith('{')));
    if (match) return { pathKey: pKey, op: methods[m] };
  }
  return null;
}

function getResponseExample(respSpec: any): any {
  const resolved = respSpec?.$ref ? resolveJsonRef(respSpec.$ref) : respSpec;
  const jsonContent = resolved?.content?.['application/json'];
  if (!jsonContent) return null;
  if (jsonContent.example !== undefined) return jsonContent.example;
  if (jsonContent.schema) return buildSampleFromSchema(jsonContent.schema);
  return null;
}

function buildDocsMarkdown(method: string, pathKey: string, op: any): string {
  const lines: string[] = [];
  const isAuthed = Array.isArray(op.security) && op.security.length > 0;
  lines.push(`## ${op.summary || `${method.toUpperCase()} ${pathKey}`}`);
  lines.push('');
  lines.push(`- **Endpoint:** \`${method.toUpperCase()} ${pathKey === '/health' ? '/health' : `/api/v1${pathKey}`}\``);
  lines.push(`- **Autentikasi:** ${isAuthed ? 'Bearer JWT (`Authorization: Bearer {{accessToken}}`)' : 'Publik (tanpa token)'}`);
  if (op.description) {
    lines.push('');
    lines.push(String(op.description).trim());
  }

  const okResp = op.responses?.['200'] || op.responses?.['201'];
  const okExample = getResponseExample(okResp);
  if (okExample) {
    lines.push('');
    lines.push('### Contoh Response Sukses (`200`)');
    lines.push('```json');
    lines.push(JSON.stringify(okExample, null, 2));
    lines.push('```');
  }

  const errorCodes = ['400', '401', '403', '404', '409', '429'].filter((c) => op.responses?.[c]);
  if (errorCodes.length > 0) {
    const firstErrCode = errorCodes[0];
    const errExample = getResponseExample(op.responses[firstErrCode]);
    if (errExample) {
      lines.push('');
      lines.push(`### Contoh Response Error (\`${firstErrCode}\`, berlaku pula untuk \`${errorCodes.join('`, `')}\`)`);
      lines.push('```json');
      lines.push(JSON.stringify(errExample, null, 2));
      lines.push('```');
    }
  }
  return lines.join('\n');
}

function sanitizeLegacyBody(dataStr: string): string {
  return dataStr
    .replaceAll('"KAMPUSHEMAT"', '"HEMAT5K"')
    .replaceAll('KAMPUSHEMAT', 'HEMAT5K');
}

function processDirectory(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      processDirectory(fullPath);
      continue;
    }
    if (!entry.name.endsWith('.yml')) continue;
    if (entry.name === 'opencollection.yml' || entry.name === 'folder.yml' || dir.endsWith('environments')) {
      continue;
    }

    const doc = (Bun.YAML.parse(readFileSync(fullPath, 'utf8')) ?? {}) as Record<string, any>;
    if (!doc.http?.method || !doc.http?.url) continue;

    // Sinkronkan body & query params agar konsisten dengan seed aktual
    if (typeof doc.http.body?.data === 'string') {
      doc.http.body.data = sanitizeLegacyBody(doc.http.body.data);
    }
    if (Array.isArray(doc.http.params)) {
      for (const param of doc.http.params) {
        if (param.name === 'sort' && param.value === 'newest') {
          param.value = 'latest';
        }
      }
    }

    const found = findOperation(doc.http.method, doc.http.url);
    if (!found) {
      throw new Error(`Endpoint Bruno tidak ditemukan di openapi.yaml: ${doc.http.method} ${doc.http.url} (${fullPath})`);
    }

    const isHealth = found.pathKey === '/health';
    const isAuthNegativeOrSkipEnvelope = isHealth;

    doc.runtime = doc.runtime ?? {};
    doc.runtime.assertions = isAuthNegativeOrSkipEnvelope
      ? [
          { expression: 'res.status', operator: 'eq', value: 200 },
          { expression: 'res.body.status', operator: 'eq', value: 'ok' },
        ]
      : [
          { expression: 'res.status', operator: 'eq', value: 200 },
          { expression: 'res.body.success', operator: 'eq', value: true },
        ];

    doc.docs = buildDocsMarkdown(doc.http.method, found.pathKey, found.op);

    const outYaml = Bun.YAML.stringify(doc, null, 2);
    writeFileSync(fullPath, outYaml.endsWith('\n') ? outYaml : `${outYaml}\n`, 'utf8');
  }
}

if (!existsSync(BRUNO_DIR)) {
  if (!existsSync(LEGACY_BRUNO_DIR)) {
    throw new Error('Direktori sumber bruno-collection tidak ditemukan untuk inisialisasi awal.');
  }
  mkdirSync(BRUNO_DIR, { recursive: true });
  cpSync(LEGACY_BRUNO_DIR, BRUNO_DIR, { recursive: true });
}

// Perbarui metadata root opencollection.yml
const rootMetaPath = join(BRUNO_DIR, 'opencollection.yml');
const rootMeta = {
  opencollection: '1.0.0',
  info: {
    name: 'SOUQNA API Specification (Bruno)',
    version: '1.0.0',
    description:
      'Koleksi resmi & panduan pengujian REST API SOUQNA (Bun + Elysia.js + MySQL 8.0), tersinkronisasi dengan api-spec/openapi.yaml.',
  },
  extensions: {
    bruno: {
      defaultEnvironment: 'Local',
    },
  },
};
writeFileSync(rootMetaPath, `${Bun.YAML.stringify(rootMeta, null, 2)}\n`, 'utf8');

processDirectory(BRUNO_DIR);
console.log(`Bruno OpenCollection disinkronkan dengan api-spec/openapi.yaml -> ${BRUNO_DIR}`);
