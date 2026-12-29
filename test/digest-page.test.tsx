import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const config = { adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir: 'runs' };
const scratchDirs: string[] = [];

function makeRunsDir() {
  const dir = mkdtempSync(join(process.cwd(), '.test-runs-'));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('digest page', () => {
  it('renders rows sorted by job and marks failures and repeated retries', async () => {
    const res = await createApp(config).request('/digest/2026-10-28');
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(html.indexOf('digest/render')).toBeLessThan(html.indexOf('fixtures/refresh'));
    expect(html.indexOf('fixtures/refresh')).toBeLessThan(html.indexOf('lane/sync'));
    expect(html.indexOf('lane/sync')).toBeLessThan(html.indexOf('notes/backup'));
    expect(html).toMatch(/<tr class="warn"><td>⚠ fixtures\/refresh<\/td>/);
    expect(html).toMatch(/<tr class="warn"><td>⚠ notes\/backup<\/td>/);
    expect(html).toContain('—');
  });

  it('returns 404 when the night file is missing', async () => {
    const runsDir = makeRunsDir();
    const res = await createApp({ ...config, runsDir }).request('/digest/2026-10-28');

    expect(res.status).toBe(404);
  });

  it('renders an empty file as nothing ran', async () => {
    const runsDir = makeRunsDir();
    writeFileSync(join(runsDir, '2026-10-28.jsonl'), '');
    const res = await createApp({ ...config, runsDir }).request('/digest/2026-10-28');
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(html).toContain('nothing ran');
  });

  it('renders valid rows when the night also contains a malformed line', async () => {
    const runsDir = makeRunsDir();
    writeFileSync(join(runsDir, '2026-10-28.jsonl'), '{bad line\n{"at":"2026-10-28T23:00:00+01:00","job":"nightly","status":"ok","owner":null}\n');
    const res = await createApp({ ...config, runsDir }).request('/digest/2026-10-28');
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(html).toContain('nightly');
    expect(html).toContain('—');
  });
});
