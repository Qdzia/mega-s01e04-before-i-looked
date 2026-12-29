import { Hono } from 'hono';
import type { RigConfig } from '../config.js';
import { readNight } from './reader.js';
import type { DigestRow } from './types.js';

export function createDigestApi(config: RigConfig) {
  const app = new Hono();

  app.get('/:night', (c) => {
    const night = c.req.param('night');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return c.notFound();

    let rows: DigestRow[];
    try {
      rows = readNight(config.runsDir, night).rows;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
        return c.json({ error: 'Night not found' }, 404);
      }
      throw error;
    }

    return c.json(rows.sort((left, right) => left.job.localeCompare(right.job)));
  });

  return app;
}
