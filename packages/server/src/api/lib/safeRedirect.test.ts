import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { safeRedirectUrl } from './safeRedirect.ts';

describe('safeRedirectUrl', () => {
  it('falls back when candidate is missing', () => {
    assert.equal(
      safeRedirectUrl(undefined, 'https://hellfall.skeleton.club/'),
      'https://hellfall.skeleton.club/'
    );
  });

  it('allows relative paths on the frontend origin', () => {
    process.env.FRONTEND_URL = 'https://hellfall.skeleton.club/app';
    assert.equal(safeRedirectUrl('/review'), 'https://hellfall.skeleton.club/review');
  });

  it('rejects protocol-relative URLs', () => {
    process.env.FRONTEND_URL = 'https://hellfall.skeleton.club/';
    assert.equal(safeRedirectUrl('//evil.example/phish'), 'https://hellfall.skeleton.club/');
  });

  it('rejects arbitrary absolute origins', () => {
    process.env.FRONTEND_URL = 'https://hellfall.skeleton.club/';
    assert.equal(safeRedirectUrl('https://evil.example/phish'), 'https://hellfall.skeleton.club/');
  });

  it('allows configured frontend origin', () => {
    process.env.FRONTEND_URL = 'https://hellfall.skeleton.club/';
    assert.equal(
      safeRedirectUrl('https://hellfall.skeleton.club/path'),
      'https://hellfall.skeleton.club/path'
    );
  });
});
