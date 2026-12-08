import test from 'node:test';
import assert from 'node:assert/strict';
import { isOriginAllowed } from './corsOrigin';
import { isSqlUnavailableError } from '../db/memoryFallback';

const baseAllowed = new Set<string>([
  'https://ais-dev-2a5kubessqr6lwaamhkka2-267539901818.us-east1.run.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

test('allows missing origin (navigation / server-to-server healthcheck)', () => {
  assert.equal(
    isOriginAllowed({ origin: undefined, allowedOrigins: baseAllowed }),
    true
  );
});

test('allows multi-label published Cloud Run URLs (.us-east1.run.app)', () => {
  assert.equal(
    isOriginAllowed({
      origin: 'https://ais-pre-2a5kubessqr6lwaamhkka2-267539901818.us-east1.run.app',
      allowedOrigins: baseAllowed,
    }),
    true
  );
  assert.equal(
    isOriginAllowed({
      origin: 'https://oni-dashboard-abc123.a.run.app',
      allowedOrigins: baseAllowed,
    }),
    true
  );
});

test('allows same-host requests matching forwarded host header', () => {
  assert.equal(
    isOriginAllowed({
      origin: 'https://dashboard.oni.gouv.ht',
      requestHost: 'dashboard.oni.gouv.ht',
      allowedOrigins: baseAllowed,
    }),
    true
  );
});

test('allows AI Studio and Firebase hosting origins', () => {
  assert.equal(
    isOriginAllowed({
      origin: 'https://aistudio.google.com',
      allowedOrigins: baseAllowed,
    }),
    true
  );
  assert.equal(
    isOriginAllowed({
      origin: 'https://manifest-app-6rwfn.web.app',
      allowedOrigins: baseAllowed,
    }),
    true
  );
});

test('rejects untrusted or spoofed origins without throwing', () => {
  assert.equal(
    isOriginAllowed({
      origin: 'https://evil.example.com',
      requestHost: 'ais-pre-example.us-east1.run.app',
      allowedOrigins: baseAllowed,
    }),
    false
  );
  assert.equal(
    isOriginAllowed({
      origin: 'https://run.app.attacker.com',
      allowedOrigins: baseAllowed,
    }),
    false
  );
  assert.equal(
    isOriginAllowed({
      origin: 'http://ais-pre-example.us-east1.run.app',
      allowedOrigins: baseAllowed,
    }),
    false
  );
  assert.equal(
    isOriginAllowed({
      origin: 'not-a-valid-url',
      allowedOrigins: baseAllowed,
    }),
    false
  );
});

test('isSqlUnavailableError detects direct, nested, and AggregateError connection failures', () => {
  const connRefused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), {
    code: 'ECONNREFUSED',
  });
  const aggErr = new AggregateError([connRefused], '');
  assert.equal(isSqlUnavailableError(aggErr), true);

  const timeoutErr = Object.assign(new Error('Connection terminated due to connection timeout'), {
    code: 'ETIMEDOUT',
  });
  assert.equal(isSqlUnavailableError(timeoutErr), true);

  const syntaxErr = Object.assign(new Error('syntax error at or near "FROM"'), {
    code: '42601',
  });
  assert.equal(isSqlUnavailableError(syntaxErr), false);
});
