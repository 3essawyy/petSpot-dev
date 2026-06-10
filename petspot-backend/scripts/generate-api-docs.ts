/**
 * generate-api-docs.ts
 *
 * Fetches the OpenAPI JSON from the running NestJS server and generates
 * a clean Markdown API reference optimised for LLM injection.
 *
 * Usage:
 *   npx ts-node scripts/generate-api-docs.ts
 *
 * Requires the server to be running on PORT (default 3000).
 */

import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';

const PORT = process.env['PORT'] ?? '3000';
const SWAGGER_JSON_URL = `http://localhost:${PORT}/api-docs-json`;
const OUTPUT_DIR = path.join(__dirname, '..', 'docs', 'api');

// ─── HTTP Helper ──────────────────────────────────────────────────────────────

function fetchJson(url: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk: string) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data) as Record<string, unknown>);
          } catch (e) {
            reject(new Error(`Failed to parse JSON from ${url}: ${String(e)}`));
          }
        });
      })
      .on('error', reject);
  });
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface OpenApiParameter {
  name: string;
  in: string;
  required?: boolean;
  schema?: { type?: string; example?: unknown; enum?: string[] };
  description?: string;
  example?: unknown;
}

interface OpenApiMediaType {
  schema?: {
    properties?: Record<string, {
      type?: string;
      example?: unknown;
      description?: string;
      enum?: string[];
      required?: string[];
      minLength?: number;
      maxLength?: number;
    }>;
    required?: string[];
    example?: unknown;
  };
  example?: unknown;
}

interface OpenApiResponse {
  description?: string;
  content?: Record<string, OpenApiMediaType>;
}

interface OpenApiOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  parameters?: OpenApiParameter[];
  requestBody?: {
    content?: Record<string, OpenApiMediaType>;
    required?: boolean;
  };
  responses?: Record<string, OpenApiResponse>;
  security?: Array<Record<string, string[]>>;
}

interface OpenApiSpec {
  info?: { title?: string; version?: string; description?: string };
  paths?: Record<string, Record<string, OpenApiOperation>>;
  tags?: Array<{ name: string; description?: string }>;
}

// ─── Formatters ───────────────────────────────────────────────────────────────

function formatExample(obj: unknown, indent = ''): string {
  if (obj === undefined || obj === null) return '';
  return JSON.stringify(obj, null, 2)
    .split('\n')
    .map((l) => indent + l)
    .join('\n');
}

function getBodyProps(
  op: OpenApiOperation,
): { name: string; type: string; required: boolean; description: string; example: string }[] {
  const content = op.requestBody?.content?.['application/json'];
  if (!content?.schema?.properties) return [];

  const requiredFields: string[] = content.schema.required ?? [];

  return Object.entries(content.schema.properties).map(([name, prop]) => ({
    name: `\`${name}\``,
    type: prop.enum ? prop.enum.map((v) => `\`${v}\``).join(' \\| ') : prop.type ?? 'any',
    required: requiredFields.includes(name),
    description: prop.description ?? '',
    example: prop.example !== undefined ? `\`${JSON.stringify(prop.example)}\`` : '',
  }));
}

function getParams(op: OpenApiOperation): string {
  if (!op.parameters?.length) return '';
  const rows = op.parameters.map((p) => {
    const required = p.required ? '✅' : '❌';
    const example = p.example !== undefined ? `\`${JSON.stringify(p.example)}\`` : '';
    return `| \`${p.name}\` | ${p.in} | ${required} | ${p.description ?? ''} | ${example} |`;
  });
  return (
    `**Parameters:**\n\n` +
    `| Name | In | Required | Description | Example |\n` +
    `|------|----|---------:|-------------|--------|\n` +
    rows.join('\n') +
    '\n'
  );
}

// ─── Main Generator ───────────────────────────────────────────────────────────

function generateMarkdown(spec: OpenApiSpec): Map<string, string> {
  const tagDocs = new Map<string, string[]>();

  const paths = spec.paths ?? {};

  for (const [rawPath, methods] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (!operation || typeof operation !== 'object') continue;

      const tag = operation.tags?.[0] ?? 'General';
      if (!tagDocs.has(tag)) tagDocs.set(tag, []);

      const lines: string[] = [];
      const requiresAuth = Boolean(operation.security?.length);

      lines.push(`---\n`);
      lines.push(`### \`${method.toUpperCase()} ${rawPath}\``);
      if (operation.summary) lines.push(`**${operation.summary}**\n`);
      if (requiresAuth) {
        lines.push(`> 🔒 **Auth Required** — \`Authorization: Bearer <access_token>\`\n`);
      } else {
        lines.push(`> 🔓 **Public** — No authentication required\n`);
      }
      if (operation.description) {
        lines.push(operation.description.replace(/\\n/g, '\n') + '\n');
      }

      // Parameters
      const paramsSection = getParams(operation);
      if (paramsSection) lines.push(paramsSection);

      // Request body
      const bodyProps = getBodyProps(operation);
      if (bodyProps.length) {
        lines.push(`**Request Body** (\`application/json\`):\n`);
        lines.push(`| Field | Type | Required | Description | Example |`);
        lines.push(`|-------|------|:--------:|-------------|---------|`);
        for (const p of bodyProps) {
          const req = p.required ? '✅' : '❌';
          lines.push(`| ${p.name} | ${p.type} | ${req} | ${p.description} | ${p.example} |`);
        }
        lines.push('');

        // Top-level example if present
        const exampleBody = operation.requestBody?.content?.['application/json']?.schema?.example;
        if (exampleBody) {
          lines.push(`**Example Request:**\n\`\`\`json\n${formatExample(exampleBody)}\n\`\`\`\n`);
        }
      }

      // Responses
      const responses = operation.responses ?? {};
      for (const [statusCode, resp] of Object.entries(responses)) {
        const description = resp.description ?? '';
        const exampleData =
          resp.content?.['application/json']?.example ??
          resp.content?.['application/json']?.schema?.example;

        const emoji = statusCode.startsWith('2') ? '✅' : statusCode.startsWith('4') ? '⚠️' : '❌';
        lines.push(`**${emoji} ${statusCode} — ${description}**`);
        if (exampleData !== undefined) {
          lines.push(`\`\`\`json\n${formatExample(exampleData)}\n\`\`\``);
        }
        lines.push('');
      }

      tagDocs.get(tag)!.push(lines.join('\n'));
    }
  }

  // Build per-tag markdown files
  const result = new Map<string, string>();

  for (const [tag, sections] of tagDocs.entries()) {
    const fileName = tag.toLowerCase().replace(/\s+/g, '-');
    const header = [
      `# ${tag} API Reference`,
      ``,
      `> Generated from OpenAPI spec — do not edit manually.`,
      `> Base URL: \`/api/v1\``,
      ``,
      `## Endpoints`,
      ``,
    ].join('\n');
    result.set(fileName, header + sections.join('\n'));
  }

  return result;
}

// ─── Entry Point ──────────────────────────────────────────────────────────────

async function main() {
  console.log(`🔍 Fetching OpenAPI spec from ${SWAGGER_JSON_URL}...`);

  let spec: OpenApiSpec;
  try {
    spec = (await fetchJson(SWAGGER_JSON_URL)) as OpenApiSpec;
  } catch (e) {
    console.error(`❌ Could not reach server. Make sure it is running on port ${PORT}.`);
    console.error(`   Run: npm run dev`);
    process.exit(1);
  }

  console.log(`✅ Spec fetched. Title: "${spec.info?.title}" v${spec.info?.version}`);

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`📁 Created output directory: ${OUTPUT_DIR}`);
  }

  const docs = generateMarkdown(spec);

  for (const [fileName, content] of docs.entries()) {
    const filePath = path.join(OUTPUT_DIR, `${fileName}-api.md`);
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log(`📝 Written: ${filePath}`);
  }

  console.log(`\n🎉 Done! Generated ${docs.size} file(s) in ${OUTPUT_DIR}`);
}

main().catch((e: unknown) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
