import { Hono } from 'hono';
import { lane } from '../lane.js';
import { Layout } from '../views/layout.js';
import { readNight } from './reader.js';
import type { RigConfig } from '../config.js';

export function createDigestPage(config: RigConfig) {
  const app = new Hono();

  app.get('/:night', (c) => {
    const night = c.req.param('night');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return c.notFound();

    let digest;
    try {
      digest = readNight(config.runsDir, night);
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
        return c.notFound();
      }
      throw error;
    }

    const rows = [...digest.rows].sort((a, b) => a.job.localeCompare(b.job));

    return c.html(
      <Layout title={`digest ${night}`} lane={lane()}>
        <h1>digest · {night}</h1>
        {rows.length === 0 ? (
          <p class="mute">nothing ran</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>job</th>
                <th>owner</th>
                <th>runs</th>
                <th>retries</th>
                <th>last status</th>
                <th>last error</th>
                <th>first time</th>
                <th>last time</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const marked = row.retries >= 3 || row.lastStatus === 'fail';
                return (
                  <tr class={marked ? 'warn' : undefined}>
                    <td>{marked ? '⚠ ' : ''}{row.job}</td>
                    <td>{row.owner ?? '—'}</td>
                    <td>{row.runs}</td>
                    <td>{row.retries}</td>
                    <td>{row.lastStatus}</td>
                    <td>{row.lastError ?? '—'}</td>
                    <td>{row.firstAt || '—'}</td>
                    <td>{row.lastAt || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Layout>,
    );
  });

  return app;
}
