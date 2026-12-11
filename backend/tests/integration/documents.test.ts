import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '../../src/database/prisma.js';
import {
  listPendingDeletions,
  REMOVED_ANSWER,
  retryPendingDeletions,
} from '../../src/services/deletion.service.js';
import { cleanUpObsoleteVersions } from '../../src/services/processing.service.js';
import { storedFilePath } from '../../src/services/storage.service.js';
import * as app from '../helpers/app.js';
import * as pinecone from '../helpers/fake-pinecone.js';
import { makeDocx, makePdf, pdfLines } from '../helpers/files.js';

vi.mock('../../src/database/pinecone.js', () => import('../helpers/fake-pinecone.js'));
vi.mock('../../src/services/ai/llm.provider.js', () => ({
  getLlmProvider: () => ({ generateJson: app.generateJson }),
}));

let alice: app.Agent;

beforeEach(async () => {
  pinecone.reset();
  app.generateJson.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await app.resetDatabase();
  alice = await app.signUp('alice@example.com');
});

describe('upload', () => {
  it('processes PDF, DOCX and TXT files uploaded together', async () => {
    const res = await alice
      .post('/api/documents')
      .attach('files', makePdf([pdfLines('One'), pdfLines('Two')]), 'a.pdf')
      .attach('files', await makeDocx(['Word text']), 'b.docx')
      .attach('files', Buffer.from('Plain text'), 'தமிழ்.txt')
      .expect(201);
    expect(res.body.data.rejected).toEqual([]);
    await app.processAll();

    const { body } = await alice.get('/api/documents').expect(200);
    const documents = body.data.documents as { title: string; versions: unknown[] }[];
    expect(documents.map(({ title }) => title).sort()).toEqual(['a.pdf', 'b.docx', 'தமிழ்.txt']);
    for (const document of documents) {
      expect(document.versions).toEqual([
        expect.objectContaining({ status: 'READY', isCurrent: true, versionNumber: 1 }),
      ]);
    }
    expect(JSON.stringify(body)).not.toContain('storageKey');
  });

  it('stores vectors with everything needed to isolate and cite them', async () => {
    const document = await app.uploadAndProcess(
      alice,
      'a.pdf',
      makePdf([pdfLines('One'), pdfLines('Two')]),
    );
    const user = await prisma.user.findFirstOrThrow();
    const metadata = [...pinecone.stored.values()].map((vector) => vector.metadata);
    expect(metadata).toEqual(
      [1, 2].map((pageNumber) => ({
        userId: user.id,
        documentId: document.id,
        documentVersionId: document.versions[0]?.id,
        chunkId: expect.any(String),
        pageNumber,
      })),
    );
  });

  it('accepts the valid files and explains the rejected ones', async () => {
    const res = await alice
      .post('/api/documents')
      .attach('files', Buffer.from('ok'), 'good.txt')
      .attach('files', Buffer.from('MZ'), 'fake.pdf')
      .expect(201);
    expect(res.body.data.documents).toHaveLength(1);
    expect(res.body.data.rejected).toEqual([
      { fileName: 'fake.pdf', message: expect.stringContaining('not really a PDF') },
    ]);
  });

  it.each([
    ['virus.exe', Buffer.from('MZ'), 415, 'UNSUPPORTED_FILE_TYPE'],
    ['empty.txt', Buffer.alloc(0), 422, 'EMPTY_FILE'],
    ['big.txt', Buffer.alloc(1024 * 1024 + 1, 'x'), 413, 'FILE_TOO_LARGE'],
  ])('rejects %s', async (name, content, status, code) => {
    const res = await alice.post('/api/documents').attach('files', content, name).expect(status);
    expect(res.body.error.code).toBe(code);
    expect(await prisma.document.count()).toBe(0);
  });

  it('rejects a request without files', async () => {
    const res = await alice.post('/api/documents').expect(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });

  it('cannot be tricked into writing outside the storage folder', async () => {
    const { title } = await app.upload(alice, '../../evil.txt', 'text');
    expect(title).toBe('evil.txt');
    const version = await prisma.documentVersion.findFirstOrThrow();
    const user = await prisma.user.findFirstOrThrow();
    expect(version.storageKey).toMatch(new RegExp(`^${user.id}/[0-9a-f-]{36}\\.txt$`));
    expect(() => storedFilePath('../../evil.txt')).toThrow('Invalid storage key');
  });
});

describe('processing failures', () => {
  it('are recorded and can be retried', async () => {
    pinecone.failing.embed = true;
    const failed = await app.uploadAndProcess(alice, 'a.txt', 'Some text');
    const version = failed.versions[0]!;
    expect(version).toMatchObject({
      status: 'FAILED',
      isCurrent: false,
      errorMessage: 'The embedding service is currently unavailable',
    });

    pinecone.failing.embed = false;
    const retry = `/api/documents/${failed.id}/versions/${version.id}/retry`;
    await alice.post(retry).expect(200);
    await app.processAll();
    const fixed = await app.getDocument(alice, failed.id);
    expect(fixed.versions[0]).toMatchObject({ status: 'READY', errorMessage: null });

    const again = await alice.post(retry).expect(409);
    expect(again.body.error.code).toBe('CANNOT_RETRY');
  });

  it('do not leave duplicate vectors after a retry', async () => {
    pinecone.failing.upsert = true;
    const { id, versions } = await app.uploadAndProcess(alice, 'a.txt', 'Some text');
    pinecone.failing.upsert = false;
    await alice.post(`/api/documents/${id}/versions/${versions[0]?.id}/retry`).expect(200);
    await app.processAll();
    expect(pinecone.stored.size).toBe(1);
  });

  it('explain an unreadable file', async () => {
    const { versions } = await app.uploadAndProcess(alice, 'a.pdf', makePdf([[]]));
    expect(versions[0]).toMatchObject({
      status: 'FAILED',
      errorMessage: expect.stringContaining('No readable text'),
    });
  });
});

describe.each([
  ['stores vectors', false],
  ['embeds its text itself', true],
])('retry, with an index that %s', (_kind, embedsText) => {
  beforeEach(() => {
    pinecone.mode.embedsText = embedsText;
  });

  /** A document whose processing failed after its vectors were written. */
  async function failedDocument() {
    pinecone.failing.upsert = true;
    const { id, versions } = await app.uploadAndProcess(alice, 'a.txt', 'Leave is 12 days');
    pinecone.failing.upsert = false;
    const versionId = versions[0]!.id;
    return { id, versionId, retry: `/api/documents/${id}/versions/${versionId}/retry` };
  }

  it('processes the stored file again as the same version', async () => {
    const { id, versionId, retry } = await failedDocument();
    const before = await prisma.documentVersion.findUniqueOrThrow({ where: { id: versionId } });

    const res = await alice.post(retry).expect(200);
    expect(res.body.data.document.versions).toMatchObject([
      { id: versionId, status: 'PENDING', errorMessage: null },
    ]);
    await app.processAll();

    expect((await app.getDocument(alice, id)).versions).toMatchObject([
      { id: versionId, versionNumber: 1, status: 'READY', isCurrent: true, errorMessage: null },
    ]);
    const after = await prisma.documentVersion.findUniqueOrThrow({ where: { id: versionId } });
    expect(after.storageKey).toBe(before.storageKey);
  });

  it('leaves one Pinecone record per chunk, even after several failures', async () => {
    const { retry } = await failedDocument();
    pinecone.failing.upsert = true;
    for (let i = 0; i < 2; i++) {
      await alice.post(retry).expect(200);
      await app.processAll();
    }
    pinecone.failing.upsert = false;
    await alice.post(retry).expect(200);
    await app.processAll();

    const chunks = await prisma.documentChunk.findMany();
    expect(chunks).toHaveLength(1);
    expect([...pinecone.stored.values()].map(({ metadata }) => metadata.chunkId)).toEqual(
      chunks.map(({ id }) => id),
    );
  });

  it('makes the document answer questions', async () => {
    const { id, retry } = await failedDocument();
    await alice.post(retry).expect(200);
    await app.processAll();
    app.answerWith('12 days');
    const answer = await app.ask(alice, await app.startChat(alice, id), 'How long is leave?');
    expect(answer.kind).toBe('answer');
  });

  it('shows the new error when it fails again', async () => {
    const { id, retry } = await failedDocument();
    pinecone.failing.delete = true;
    await alice.post(retry).expect(200);
    await app.processAll();
    expect((await app.getDocument(alice, id)).versions).toMatchObject([
      { status: 'FAILED', errorMessage: 'Document search is currently unavailable' },
    ]);
  });

  it('queues the file once when clicked twice', async () => {
    const { retry } = await failedDocument();
    const responses = await Promise.all([alice.post(retry), alice.post(retry)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    await app.processAll();
    expect(await prisma.documentVersion.count()).toBe(1);
    expect(pinecone.stored.size).toBe(1);
  });

  it('does not touch other documents', async () => {
    const other = await app.uploadAndProcess(alice, 'b.txt', 'Parking is on level 2');
    const { retry } = await failedDocument();
    await alice.post(retry).expect(200);
    await app.processAll();
    expect(await app.getDocument(alice, other.id)).toEqual(other);
    expect(pinecone.stored.size).toBe(2);
  });

  it('is refused for a failed version that was replaced', async () => {
    const { id, retry } = await failedDocument();
    await alice
      .post(`/api/documents/${id}/versions`)
      .attach('file', Buffer.from('New text'), 'v2.txt')
      .expect(201);
    await alice.post(retry).expect(409);
  });
});

describe('retry', () => {
  it('explains when the stored file is gone', async () => {
    pinecone.failing.embed = true;
    const { id, versions } = await app.uploadAndProcess(alice, 'a.txt', 'text');
    pinecone.failing.embed = false;
    const { storageKey } = await prisma.documentVersion.findFirstOrThrow();
    await rm(storedFilePath(storageKey));
    await alice.post(`/api/documents/${id}/versions/${versions[0]!.id}/retry`).expect(200);
    await app.processAll();
    expect((await app.getDocument(alice, id)).versions[0]).toMatchObject({
      status: 'FAILED',
      errorMessage: expect.stringContaining('missing'),
    });
  });
});

describe('versions', () => {
  const replace = (id: string, content: string) =>
    alice.post(`/api/documents/${id}/versions`).attach('file', Buffer.from(content), 'v2.txt');

  it('switch only after the new version is processed', async () => {
    const { id } = await app.uploadAndProcess(alice, 'policy.txt', 'Leave is 12 days');
    await replace(id, 'Leave is 20 days').expect(201);

    const current = async () =>
      (await app.getDocument(alice, id)).versions.find(({ isCurrent }) => isCurrent)?.versionNumber;
    expect(await current()).toBe(1);
    await app.processAll();
    expect(await current()).toBe(2);
  });

  it('never answer from an outdated version', async () => {
    const { id } = await app.uploadAndProcess(alice, 'policy.txt', 'Leave is 12 days');
    const chat = await app.startChat(alice, id);
    await replace(id, 'Leave is 20 days');
    await app.processAll();

    // The old vectors still exist here, because cleanup has not run yet.
    expect(pinecone.stored.size).toBe(2);
    app.answerWith('20 days');
    const answer = await app.ask(alice, chat, 'How long is leave?');
    expect(app.sentPassages().map(({ text }) => text)).toEqual(['Leave is 20 days']);
    expect(answer.citations[0]?.versionNumber).toBe(2);
  });

  it('ignore a stale vector even if the vector search returns it', async () => {
    const { id } = await app.uploadAndProcess(alice, 'policy.txt', 'Leave is 12 days');
    const chat = await app.startChat(alice, id);
    const old = [...pinecone.stored.values()][0]!;
    await replace(id, 'Leave is 20 days');
    await app.processAll();

    const { versions } = await app.getDocument(alice, id);
    old.metadata.documentVersionId = versions[0]!.id;
    app.answerWith('20 days');
    await app.ask(alice, chat, 'How long is leave?');
    expect(app.sentPassages().map(({ text }) => text)).toEqual(['Leave is 20 days']);
  });

  it('keep the previous version when the new one fails', async () => {
    const { id } = await app.uploadAndProcess(alice, 'policy.txt', 'Leave is 12 days');
    const chat = await app.startChat(alice, id);
    pinecone.failing.embed = true;
    await replace(id, 'Leave is 20 days');
    await app.processAll();
    pinecone.failing.embed = false;
    await cleanUpObsoleteVersions();

    const { versions } = await app.getDocument(alice, id);
    expect(versions).toMatchObject([
      { versionNumber: 2, status: 'FAILED', isCurrent: false },
      { versionNumber: 1, status: 'READY', isCurrent: true },
    ]);
    app.answerWith('12 days');
    expect((await app.ask(alice, chat, 'How long is leave?')).kind).toBe('answer');
  });

  it('have their obsolete vectors and text cleaned up', async () => {
    const { id } = await app.uploadAndProcess(alice, 'policy.txt', 'Leave is 12 days');
    await replace(id, 'Leave is 20 days');
    await app.processAll();
    await cleanUpObsoleteVersions();
    expect(pinecone.stored.size).toBe(1);
    expect((await prisma.documentChunk.findMany()).map(({ content }) => content)).toEqual([
      'Leave is 20 days',
    ]);
  });

  it('get different numbers when uploaded at the same time', async () => {
    const { id } = await app.uploadAndProcess(alice, 'policy.txt', 'one');
    await Promise.all([replace(id, 'two').expect(201), replace(id, 'three').expect(201)]);
    const { versions } = await app.getDocument(alice, id);
    expect(versions.map(({ versionNumber }) => versionNumber)).toEqual([3, 2, 1]);
  });
});

describe('deletion', () => {
  it('removes vectors, text, files and records', async () => {
    const { id } = await app.uploadAndProcess(alice, 'a.txt', 'Secret text');
    const { storageKey } = await prisma.documentVersion.findFirstOrThrow();
    expect(existsSync(storedFilePath(storageKey))).toBe(true);

    const res = await alice.delete(`/api/documents/${id}`).expect(200);
    expect(res.body.data.status).toBe('deleted');

    expect(existsSync(storedFilePath(storageKey))).toBe(false);
    expect(pinecone.stored.size).toBe(0);
    expect(await prisma.document.count()).toBe(0);
    expect(await prisma.documentVersion.count()).toBe(0);
    expect(await prisma.documentChunk.count()).toBe(0);
    await alice.get(`/api/documents/${id}`).expect(404);
  });

  it('removes answers that quoted the document, and keeps the others', async () => {
    const secret = await app.uploadAndProcess(alice, 'secret.txt', 'The code is 4711');
    const other = await app.uploadAndProcess(alice, 'other.txt', 'The office opens at nine');
    const chat = await app.startChat(alice, secret.id, other.id);
    app.answerWith('4711');
    await app.ask(alice, chat, 'What is the code?');
    app.answerWith('nine');
    await app.ask(alice, chat, 'When does the office open?');

    await alice.delete(`/api/documents/${secret.id}`).expect(200);
    const messages = await app.getMessages(alice, chat);
    expect(messages.map(({ kind }) => kind)).toEqual(['question', 'removed', 'question', 'answer']);
    expect(messages[1]?.content).toBe(REMOVED_ANSWER);
    expect(JSON.stringify(messages)).not.toContain('4711');

    const session = await alice.get(`/api/chats/${chat}`);
    expect(session.body.data.session.documents).toEqual([{ id: other.id, title: 'other.txt' }]);
  });

  it('reports pending cleanup, hides the document at once, and finishes later', async () => {
    const { id } = await app.uploadAndProcess(alice, 'a.txt', 'Secret text');
    const chat = await app.startChat(alice, id);
    pinecone.failing.delete = true;

    const res = await alice.delete(`/api/documents/${id}`).expect(202);
    expect(res.body.data.status).toBe('cleanup_pending');
    expect(pinecone.stored.size).toBe(1);

    const list = await alice.get('/api/documents').expect(200);
    expect(list.body.data.documents).toEqual([]);
    expect(list.body.data.pendingDeletions).toMatchObject([{ id, title: 'a.txt' }]);
    const answer = await alice.post(`/api/chats/${chat}/messages`).send({ question: 'Secret?' });
    expect(answer.body.error.code).toBe('NO_READY_DOCUMENTS');

    pinecone.failing.delete = false;
    await retryPendingDeletions();
    expect(pinecone.stored.size).toBe(0);
    const user = await prisma.user.findFirstOrThrow();
    expect(await listPendingDeletions(user.id)).toEqual([]);
  });

  it('works while a file is waiting to be processed', async () => {
    const { id } = await app.upload(alice, 'a.txt', 'text');
    await alice.delete(`/api/documents/${id}`).expect(200);
    await app.processAll();
    expect(pinecone.stored.size).toBe(0);
  });

  it('waits for processing that is already running', async () => {
    const { id } = await app.upload(alice, 'a.txt', 'text');
    await prisma.documentVersion.updateMany({ data: { status: 'PROCESSING' } });
    await alice.delete(`/api/documents/${id}`).expect(202);
  });
});

describe('isolation between users', () => {
  it("hides another user's documents completely", async () => {
    const { id, versions } = await app.uploadAndProcess(alice, 'a.txt', 'Alice text');
    const versionId = versions[0]!.id;
    const bob = await app.signUp('bob@example.com');

    expect((await bob.get('/api/documents')).body.data.documents).toEqual([]);
    const attempts = [
      bob.get(`/api/documents/${id}`),
      bob.delete(`/api/documents/${id}`),
      bob.get(`/api/documents/${id}/versions/${versionId}/file`),
      bob.post(`/api/documents/${id}/versions/${versionId}/retry`),
      bob.post(`/api/documents/${id}/versions`).attach('file', Buffer.from('x'), 'x.txt'),
      bob.post('/api/chats').send({ documentIds: [id] }),
    ];
    const missing = await bob.get(`/api/documents/${randomUUID()}`).expect(404);
    for (const attempt of attempts) {
      const res = await attempt;
      expect(res.status).toBe(404);
      expect(res.body).toEqual(missing.body);
    }
    expect((await app.getDocument(alice, id)).versions).toHaveLength(1);
  });

  it('serves a file only to its owner', async () => {
    const { id, versions } = await app.uploadAndProcess(alice, "it's a.txt", 'Alice text');
    const res = await alice.get(`/api/documents/${id}/versions/${versions[0]?.id}/file`);
    expect(res.status).toBe(200);
    expect(res.text).toBe('Alice text');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});
