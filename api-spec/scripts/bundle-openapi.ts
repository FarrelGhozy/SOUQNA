import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SPEC_ROOT = resolve(import.meta.dir, '..');
const SRC_DIR = join(SPEC_ROOT, 'src');
const OUT_FILE = join(SPEC_ROOT, 'openapi.yaml');

function readYaml(filePath: string): Record<string, any> {
  const raw = readFileSync(filePath, 'utf8');
  return (Bun.YAML.parse(raw) ?? {}) as Record<string, any>;
}

const base = readYaml(join(SRC_DIR, 'base.yaml'));

// Gabungkan seluruh schema domain ke components.schemas
const schemasDir = join(SRC_DIR, 'schemas');
const schemaFiles = readdirSync(schemasDir).filter((f) => f.endsWith('.yaml')).sort();
const schemas: Record<string, unknown> = {};
for (const file of schemaFiles) {
  Object.assign(schemas, readYaml(join(schemasDir, file)));
}
base.components = base.components ?? {};
base.components.schemas = schemas;

// Gabungkan seluruh path domain secara terurut
const pathOrder = [
  'health.yaml',
  'auth.yaml',
  'uploads.yaml',
  'catalog.yaml',
  'cart-checkout.yaml',
  'orders.yaml',
  'merchant.yaml',
  'social.yaml',
  'admin.yaml',
];
const pathsDir = join(SRC_DIR, 'paths');
const extraPathFiles = readdirSync(pathsDir)
  .filter((f) => f.endsWith('.yaml') && !pathOrder.includes(f))
  .sort();

const paths: Record<string, unknown> = {};
for (const file of [...pathOrder, ...extraPathFiles]) {
  Object.assign(paths, readYaml(join(pathsDir, file)));
}
base.paths = paths;

const header = [
  '# AUTO-GENERATED FILE — JANGAN EDIT LANGSUNG.',
  '# Edit file modular di api-spec/src/, lalu jalankan: bun run api-spec/scripts/bundle-openapi.ts',
  '# Single self-contained OpenAPI 3.1.0 agar kompatibel langsung dengan Bruno OpenAPI Import & Swagger UI.',
  '',
].join('\n');

const yamlBody = Bun.YAML.stringify(base, null, 2);
writeFileSync(OUT_FILE, `${header}${yamlBody.endsWith('\n') ? yamlBody : `${yamlBody}\n`}`, 'utf8');

const endpointCount = Object.values(paths).reduce<number>((sum, methods) => {
  if (!methods || typeof methods !== 'object') return sum;
  const httpMethods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
  return sum + Object.keys(methods).filter((k) => httpMethods.includes(k)).length;
}, 0);

console.log(`Bundled ${Object.keys(schemas).length} schemas and ${endpointCount} endpoints -> ${OUT_FILE}`);
