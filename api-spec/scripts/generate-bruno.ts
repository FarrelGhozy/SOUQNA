import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '../..');
const SPEC_ROOT = join(ROOT, 'api-spec');
const OPENAPI_PATH = join(SPEC_ROOT, 'openapi.yaml');
const BRUNO_DIR = join(SPEC_ROOT, 'bruno');

const openapi = Bun.YAML.parse(readFileSync(OPENAPI_PATH, 'utf8')) as Record<string, any>;

const HTTP_STATUS_TEXT: Record<string, string> = {
  '200': 'OK',
  '201': 'Created',
  '204': 'No Content',
  '400': 'Bad Request',
  '401': 'Unauthorized',
  '403': 'Forbidden',
  '404': 'Not Found',
  '409': 'Conflict',
  '422': 'Unprocessable Entity',
  '429': 'Too Many Requests',
  '500': 'Internal Server Error',
};

interface ResolvedExampleEntry {
  statusNum: number;
  statusCode: string;
  name: string;
  description: string;
  body: unknown;
}

function resolveJsonRef(ref: string): any {
  if (!ref.startsWith('#/')) return null;
  const parts = ref.slice(2).split('/');
  let cur: any = openapi;
  for (const p of parts) {
    cur = cur?.[p];
  }
  return cur ?? null;
}

function buildSampleFromSchema(
  schema: any,
  depth = 0,
  visitedRefs = new Set<string>()
): any {
  if (!schema || depth > 8) return null;
  if (schema.$ref) {
    if (visitedRefs.has(schema.$ref)) return null;
    const nextVisited = new Set(visitedRefs);
    nextVisited.add(schema.$ref);
    return buildSampleFromSchema(resolveJsonRef(schema.$ref), depth + 1, nextVisited);
  }
  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.allOf)) {
    const merged: Record<string, any> = {};
    for (const part of schema.allOf) {
      const sample = buildSampleFromSchema(part, depth + 1, visitedRefs);
      if (sample && typeof sample === 'object' && !Array.isArray(sample)) {
        Object.assign(merged, sample);
      }
    }
    return merged;
  }
  if (schema.type === 'array') {
    const item = buildSampleFromSchema(schema.items, depth + 1, visitedRefs);
    return item !== null ? [item] : [];
  }
  if (schema.type === 'object' || schema.properties) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries<any>(schema.properties || {})) {
      out[k] = buildSampleFromSchema(v, depth + 1, visitedRefs);
    }
    return out;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];
  if (schema.type === 'integer' || schema.type === 'number') return 0;
  if (schema.type === 'boolean') return true;
  if (schema.format === 'date-time') return '2026-11-14T09:00:00.000Z';
  if (schema.nullable) return null;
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

  const normSegs = norm.split('/').filter(Boolean);
  for (const [pKey, methods] of Object.entries<any>(paths)) {
    if (!methods?.[m]) continue;
    const keySegs = pKey.split('/').filter(Boolean);
    if (keySegs.length !== normSegs.length) continue;
    const match = keySegs.every(
      (seg, i) => seg === normSegs[i] || (seg.startsWith('{') && normSegs[i].startsWith('{'))
    );
    if (match) return { pathKey: pKey, op: methods[m] };
  }
  return null;
}

function extractResponseEntries(op: any): ResolvedExampleEntry[] {
  const responses = op.responses || {};
  const orderedCodes = Object.keys(responses).sort((a, b) => Number(a) - Number(b));
  const entries: ResolvedExampleEntry[] = [];

  for (const code of orderedCodes) {
    const rawResp = responses[code];
    const resolved = rawResp?.$ref ? resolveJsonRef(rawResp.$ref) : rawResp;
    if (!resolved) continue;

    const desc = String(resolved.description || HTTP_STATUS_TEXT[code] || code);
    const jsonContent = resolved.content?.['application/json'];
    if (!jsonContent) continue;

    if (jsonContent.examples && typeof jsonContent.examples === 'object') {
      const named = Object.entries<any>(jsonContent.examples);
      named.forEach(([key, exObj], idx) => {
        const rawSummary = String(exObj?.summary || key).trim();
        const label = rawSummary.replace(new RegExp(`^${code}\\s+`), '');
        const exampleName = named.length === 1 && idx === 0 ? `${code} Response` : `${code} Response (${label})`;
        entries.push({
          statusNum: Number(code),
          statusCode: code,
          name: exampleName,
          description: String(exObj?.description || exObj?.summary || desc),
          body: exObj?.value ?? null,
        });
      });
      continue;
    }

    const body =
      jsonContent.example !== undefined
        ? jsonContent.example
        : jsonContent.schema
          ? buildSampleFromSchema(jsonContent.schema)
          : null;

    entries.push({
      statusNum: Number(code),
      statusCode: code,
      name: `${code} Response`,
      description: desc,
      body,
    });
  }

  return entries;
}

function formatJsonBodyString(raw: unknown): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return JSON.stringify(JSON.parse(trimmed), null, 2);
      } catch {
        // Biarkan apa adanya jika body mengandung template placeholder seperti {{var}}
        return raw;
      }
    }
    return raw;
  }
  return JSON.stringify(raw, null, 2);
}

function buildBrunoRequestClone(httpBlock: Record<string, any>) {
  const req: Record<string, any> = {
    url: httpBlock.url,
    method: httpBlock.method,
  };
  if (Array.isArray(httpBlock.headers) && httpBlock.headers.length > 0) {
    req.headers = structuredClone(httpBlock.headers);
  }
  if (Array.isArray(httpBlock.params) && httpBlock.params.length > 0) {
    req.params = structuredClone(httpBlock.params);
  }
  if (httpBlock.body) {
    const clonedBody = structuredClone(httpBlock.body);
    if (clonedBody.type === 'json' && typeof clonedBody.data === 'string') {
      clonedBody.data = formatJsonBodyString(clonedBody.data);
    }
    req.body = clonedBody;
  }
  return req;
}

function buildExamplesArray(httpBlock: Record<string, any>, entries: ResolvedExampleEntry[]) {
  return entries.map((entry) => ({
    name: entry.name,
    description: entry.description,
    request: buildBrunoRequestClone(httpBlock),
    response: {
      status: entry.statusNum,
      statusText: HTTP_STATUS_TEXT[entry.statusCode] || entry.statusCode,
      headers: [
        {
          name: 'Content-Type',
          value: 'application/json',
        },
      ],
      body: {
        type: 'json',
        data: JSON.stringify(entry.body, null, 2),
      },
    },
  }));
}

function buildDocsMarkdown(
  method: string,
  pathKey: string,
  op: any,
  entries: ResolvedExampleEntry[]
): string {
  const lines: string[] = [];
  const isAuthed = Array.isArray(op.security) && op.security.length > 0;
  lines.push(`## ${op.summary || `${method.toUpperCase()} ${pathKey}`}`);
  lines.push('');
  lines.push(
    `- **Endpoint:** \`${method.toUpperCase()} ${pathKey === '/health' ? '/health' : `/api/v1${pathKey}`}\``
  );
  lines.push(
    `- **Autentikasi:** ${isAuthed ? 'Bearer JWT (`Authorization: Bearer {{accessToken}}`)' : 'Publik (tanpa token)'}`
  );
  if (op.description) {
    lines.push('');
    lines.push(String(op.description).trim());
  }

  if (entries.length > 0) {
    lines.push('');
    lines.push('### Daftar Kode Response');
    lines.push('| HTTP | Kode (`code`) | Keterangan |');
    lines.push('|---|---|---|');
    for (const entry of entries) {
      const bodyObj = entry.body && typeof entry.body === 'object' ? (entry.body as Record<string, any>) : null;
      const errCode = bodyObj?.code ? `\`${String(bodyObj.code)}\`` : entry.statusNum < 400 ? '— (`success`)' : '—';
      lines.push(`| \`${entry.statusCode}\` | ${errCode} | ${entry.description} |`);
    }

    const successEntries = entries.filter((e) => e.statusNum >= 200 && e.statusNum < 300);
    for (const entry of successEntries) {
      lines.push('');
      lines.push(`### Contoh Response Sukses (\`${entry.name}\`)`);
      lines.push('```json');
      lines.push(JSON.stringify(entry.body, null, 2));
      lines.push('```');
    }

    const errorEntries = entries.filter((e) => e.statusNum >= 400);
    for (const entry of errorEntries) {
      lines.push('');
      lines.push(`### Contoh Response Error (\`${entry.name}\`)`);
      lines.push('```json');
      lines.push(JSON.stringify(entry.body, null, 2));
      lines.push('```');
    }
  }

  return lines.join('\n');
}

function needsYamlQuotes(str: string): boolean {
  if (str === '') return true;
  if (str.trim() !== str) return true;
  if (/^(true|false|null|~|yes|no|on|off)$/i.test(str)) return true;
  if (/^[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/.test(str)) return true;
  if (/[:#{}[\],&*!|>'"%@`?]/.test(str)) return true;
  if (str.startsWith('-')) return true;
  return false;
}

function serializeYamlValue(value: unknown, indent = 0): string {
  const pad = ' '.repeat(indent);

  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);

  if (typeof value === 'string') {
    if (value.includes('\n')) {
      const blockPad = ' '.repeat(indent + 2);
      const bodyLines = value
        .replace(/\r\n/g, '\n')
        .replace(/\n+$/, '')
        .split('\n')
        .map((line) => (line === '' ? '' : `${blockPad}${line}`));
      return `|-\n${bodyLines.join('\n')}`;
    }
    return needsYamlQuotes(value) ? JSON.stringify(value) : value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const lines: string[] = [];
    for (const item of value) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const objEntries = Object.entries(item as Record<string, unknown>).filter(([, v]) => v !== undefined);
        if (objEntries.length === 0) {
          lines.push(`${pad}- {}`);
          continue;
        }
        const [firstKey, firstVal] = objEntries[0]!;
        const firstRendered = serializeYamlValue(firstVal, indent + 2);
        const firstIsBlock =
          (typeof firstVal === 'string' && firstVal.includes('\n')) ||
          (typeof firstVal === 'object' && firstVal !== null && firstRendered.includes('\n'));

        if (firstIsBlock) {
          const scalarStr = serializeYamlValue(firstVal, indent + 2);
          if (typeof firstVal === 'string') {
            lines.push(`${pad}- ${firstKey}: ${scalarStr}`);
          } else {
            lines.push(`${pad}- ${firstKey}:\n${scalarStr}`);
          }
        } else {
          lines.push(`${pad}- ${firstKey}: ${firstRendered}`);
        }

        for (let i = 1; i < objEntries.length; i++) {
          const [k, v] = objEntries[i]!;
          lines.push(serializeKeyValue(k, v, indent + 2));
        }
      } else {
        lines.push(`${pad}- ${serializeYamlValue(item, indent + 2)}`);
      }
    }
    return lines.join('\n');
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return '{}';
    return entries.map(([k, v]) => serializeKeyValue(k, v, indent)).join('\n');
  }

  return JSON.stringify(value);
}

function serializeKeyValue(key: string, val: unknown, indent: number): string {
  const pad = ' '.repeat(indent);
  const safeKey = needsYamlQuotes(key) ? JSON.stringify(key) : key;

  if (val === null || val === undefined || typeof val === 'boolean' || typeof val === 'number') {
    return `${pad}${safeKey}: ${val ?? 'null'}`;
  }

  if (typeof val === 'string') {
    return `${pad}${safeKey}: ${serializeYamlValue(val, indent)}`;
  }

  if (Array.isArray(val)) {
    if (val.length === 0) return `${pad}${safeKey}: []`;
    return `${pad}${safeKey}:\n${serializeYamlValue(val, indent + 2)}`;
  }

  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return `${pad}${safeKey}: {}`;
    return `${pad}${safeKey}:\n${serializeYamlValue(val, indent + 2)}`;
  }

  return `${pad}${safeKey}: ${JSON.stringify(val)}`;
}

function sanitizeLegacyBody(dataStr: string): string {
  return dataStr.replaceAll('"KAMPUSHEMAT"', '"HEMAT5K"').replaceAll('KAMPUSHEMAT', 'HEMAT5K');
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

    // Pindahkan settings ke level root OpenCollection agar tidak ganda di dalam http
    const legacyHttpSettings = doc.http.settings;
    delete doc.http.settings;

    // Sinkronkan body & query params agar konsisten dengan backend & seed aktual
    if (doc.http.body?.type === 'json' && typeof doc.http.body?.data === 'string') {
      doc.http.body.data = formatJsonBodyString(sanitizeLegacyBody(doc.http.body.data));
    }
    if (Array.isArray(doc.http.params)) {
      for (const param of doc.http.params) {
        if (param.name === 'sort' && param.value === 'newest') {
          param.value = 'latest';
        }
        if (param.name === 'status' && param.value === 'PENDING_CONFIRMATION') {
          param.value = 'pending';
        }
      }
    }

    const found = findOperation(doc.http.method, doc.http.url);
    if (!found) {
      throw new Error(`Endpoint Bruno tidak ditemukan di openapi.yaml: ${doc.http.method} ${doc.http.url} (${fullPath})`);
    }

    const folderTag = basename(dirname(fullPath));
    doc.info = {
      name: doc.info?.name || found.op.summary || `${doc.http.method} ${found.pathKey}`,
      type: 'http',
      seq: doc.info?.seq ?? 1,
      tags: [folderTag],
    };

    doc.settings = {
      encodeUrl: doc.settings?.encodeUrl ?? legacyHttpSettings?.encodeUrl ?? true,
      timeout: doc.settings?.timeout ?? legacyHttpSettings?.timeout ?? 0,
      followRedirects: doc.settings?.followRedirects ?? legacyHttpSettings?.followRedirects ?? true,
      maxRedirects: doc.settings?.maxRedirects ?? legacyHttpSettings?.maxRedirects ?? 5,
      forwardAuthorizationHeader: true,
    };

    const entries = extractResponseEntries(found.op);
    doc.examples = buildExamplesArray(doc.http, entries);

    const isHealth = found.pathKey === '/health';
    const isAuthEndpoint = found.pathKey.startsWith('/auth/');
    doc.runtime = doc.runtime ?? {};

    // Perbaiki after-response script checkout-execute sesuai shape backend aktual (checkout_id, orders[0].order_id)
    if (basename(fullPath) === 'checkout-execute.yml') {
      doc.runtime.scripts = [
        {
          type: 'after-response',
          code: [
            'const data = res.body?.data;',
            'if (res.status === 200 && data) {',
            '  if (data.checkout_id) bru.setEnvVar("checkoutId", data.checkout_id);',
            '  if (data.orders?.[0]?.order_id) bru.setEnvVar("orderId", data.orders[0].order_id);',
            '}',
          ].join('\n'),
        },
      ];
    }

    if (isHealth) {
      doc.runtime.assertions = [
        { expression: 'res.status', operator: 'eq', value: 200 },
        { expression: 'res.body.status', operator: 'eq', value: 'ok' },
      ];
    } else if (isAuthEndpoint) {
      if (found.pathKey === '/auth/sign-out') {
        doc.runtime.assertions = [
          { expression: 'res.status', operator: 'eq', value: 200 },
          { expression: 'res.body.success', operator: 'eq', value: true },
        ];
      } else if (
        found.pathKey === '/auth/request-password-reset' ||
        found.pathKey === '/auth/reset-password'
      ) {
        doc.runtime.assertions = [
          { expression: 'res.status', operator: 'eq', value: 200 },
          { expression: 'res.body.status', operator: 'eq', value: true },
        ];
      } else {
        doc.runtime.assertions = [{ expression: 'res.status', operator: 'eq', value: 200 }];
      }
    } else {
      doc.runtime.assertions = [
        { expression: 'res.status', operator: 'eq', value: 200 },
        { expression: 'res.body.success', operator: 'eq', value: true },
      ];
    }

    doc.docs = buildDocsMarkdown(doc.http.method, found.pathKey, found.op, entries);

    const orderedDoc: Record<string, unknown> = {
      info: doc.info,
      http: doc.http,
      settings: doc.settings,
      examples: doc.examples,
      runtime: doc.runtime,
      docs: doc.docs,
    };

    const outYaml = `${serializeYamlValue(orderedDoc, 0)}\n`;

    // Verifikasi round-trip parse YAML agar kompatibel 100% dengan Bruno & Bun YAML
    const reparsed = Bun.YAML.parse(outYaml) as Record<string, any>;
    if (!reparsed?.http?.url || !Array.isArray(reparsed?.examples) || reparsed.examples.length === 0) {
      throw new Error(`Round-trip YAML check gagal untuk ${fullPath}`);
    }

    writeFileSync(fullPath, outYaml, 'utf8');
  }
}

if (!existsSync(BRUNO_DIR)) {
  throw new Error(`Direktori Bruno tidak ditemukan: ${BRUNO_DIR}`);
}

const rootMetaPath = join(BRUNO_DIR, 'opencollection.yml');
const rootMeta = {
  opencollection: '1.0.0',
  info: {
    name: 'SOUQNA API Specification (Bruno)',
    version: '1.0.0',
    description:
      'Koleksi resmi & panduan pengujian REST API SOUQNA (Bun + Elysia.js + MySQL 8.0), lengkap dengan status code, contoh response sukses/error, assertions, dan sinkronisasi api-spec/openapi.yaml.',
  },
  extensions: {
    bruno: {
      defaultEnvironment: 'Local',
    },
  },
};
writeFileSync(rootMetaPath, `${serializeYamlValue(rootMeta, 0)}\n`, 'utf8');

processDirectory(BRUNO_DIR);
console.log(`Bruno OpenCollection disinkronkan dengan api-spec/openapi.yaml -> ${BRUNO_DIR}`);
