import { link, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadFile, loadFiles, uploadBudget } from '../src/write/files.js';

let directory: string;
let uploads: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'coverflex-upload-'));
  uploads = join(directory, 'uploads');
  await mkdir(uploads);
  await writeFile(join(uploads, 'invoice.pdf'), 'allowed attachment');
  await writeFile(join(directory, 'not-staged.pdf'), 'not an attachment');
  vi.stubEnv('COVERFLEX_UPLOAD_DIR', uploads);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

it('reads regular files from staging and disables local paths when staging is unset', async () => {
  await expect(loadFile({ path: 'invoice.pdf' }, 'invoice')).resolves.toMatchObject({
    filename: 'invoice.pdf', data: Buffer.from('allowed attachment'),
  });
  vi.stubEnv('COVERFLEX_UPLOAD_DIR', undefined);
  await expect(loadFile({ path: 'invoice.pdf' }, 'invoice')).rejects.toThrow(/disabled/);
  await expect(loadFile({ filename: 'upload.pdf', base64: 'YWJj' }, 'invoice'))
    .resolves.toMatchObject({ data: Buffer.from('abc') });
});

it('rejects paths outside staging, symbolic links, and hard links', async () => {
  for (const path of ['../not-staged.pdf', join(directory, 'not-staged.pdf')]) {
    await expect(loadFile({ path }, 'invoice')).rejects.toThrow(/inside COVERFLEX_UPLOAD_DIR/);
  }
  await symlink('../not-staged.pdf', join(uploads, 'linked.pdf'));
  await expect(loadFile({ path: 'linked.pdf' }, 'invoice')).rejects.toThrow(/Symbolic links/);
  await link(join(directory, 'not-staged.pdf'), join(uploads, 'hardlink.pdf'));
  await expect(loadFile({ path: 'hardlink.pdf' }, 'invoice')).rejects.toThrow(/hard links/);
});

it('enforces count, per-file and combined decoded byte limits before sending', async () => {
  const tiny = { filename: 'test.pdf', base64: 'YWJj' };
  await expect(loadFiles(Array(9).fill(tiny), 'files')).rejects.toThrow(/8 attachments/);
  await expect(loadFile({ ...tiny, base64: '+'.repeat(15 * 1024 * 1024) }, 'invoice')).rejects.toThrow(/10 MiB/);
  await expect(loadFile({ ...tiny, base64: 'abcd!?' }, 'invoice')).rejects.toThrow(/valid base64/);

  const budget = uploadBudget();
  const part = { ...tiny, base64: Buffer.alloc(8 * 1024 * 1024).toString('base64') };
  await loadFiles([part], 'files[]', budget);
  await loadFiles([part], 'support_files[]', budget);
  await expect(loadFiles([part], 'support_files[]', budget)).rejects.toThrow(/20 MiB/);
});
