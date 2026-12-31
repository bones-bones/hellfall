import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isValidV4UUID } from '@hellfall/shared/utils';
import type { firestoreCard } from '@hellfall/shared/utils/firestore';
import { resolvePostcardCardId } from './postcard.ts';

describe('resolvePostcardCardId', () => {
  it('reuses a valid v4 UUID from the matched Firestore document', () => {
    const existingId = 'cca42fe3-d064-4646-8741-f2284eda29ed';
    const previous = { id: existingId } as firestoreCard;
    assert.equal(resolvePostcardCardId(previous), existingId);
  });

  it('mints a fresh UUID on create instead of reusing another card via case-insensitive HCID', () => {
    const first = resolvePostcardCardId(null);
    const second = resolvePostcardCardId(null);
    assert.ok(isValidV4UUID(first));
    assert.ok(isValidV4UUID(second));
    assert.notEqual(first, second);
  });

  it('mints a fresh UUID when previous has a non-UUID id', () => {
    const previous = { id: 'not-a-uuid' } as firestoreCard;
    const resolved = resolvePostcardCardId(previous);
    assert.ok(isValidV4UUID(resolved));
    assert.notEqual(resolved, 'not-a-uuid');
  });
});
