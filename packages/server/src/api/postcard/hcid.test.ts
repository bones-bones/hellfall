import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HCKind } from '@hellfall/shared/types';
import type { cardsCollection } from '@hellfall/shared/utils/firestore';
import { findByNameAndSet, resolvePostcardHcid } from './hcid.ts';

type MockDoc = {
  id: string;
  data: () => Record<string, unknown>;
};

function mockCardsCollection(
  docsByQuery: (filters: { field: string; value: unknown }[]) => MockDoc[]
): cardsCollection {
  const buildQuery = (filters: { field: string; value: unknown }[] = []) => ({
    where(field: string, _op: string, value: unknown) {
      return buildQuery([...filters, { field, value }]);
    },
    limit(n: number) {
      return {
        async get() {
          const docs = docsByQuery(filters).slice(0, n);
          return { size: docs.length, docs };
        },
      };
    },
    async get() {
      const docs = docsByQuery(filters);
      return { size: docs.length, docs };
    },
  });

  return buildQuery() as unknown as cardsCollection;
}

describe('findByNameAndSet', () => {
  it('returns null when no cards match', async () => {
    const col = mockCardsCollection(() => []);
    assert.equal(await findByNameAndSet(col, 'Nerdy-Ass Dragon Whelp', 'PL1'), null);
  });

  it('returns the single matching document', async () => {
    const doc: MockDoc = { id: 'doc-1', data: () => ({ hcid: '123', name: 'Foo', set: 'PL1' }) };
    const col = mockCardsCollection(() => [doc]);
    assert.equal(await findByNameAndSet(col, 'Foo', 'PL1'), doc);
  });

  it('returns null when multiple cards share name and set', async () => {
    const docs: MockDoc[] = [
      { id: 'doc-1', data: () => ({ hcid: '101', name: 'Nerdy-Ass Dragon Whelp', set: 'PL1' }) },
      { id: 'doc-2', data: () => ({ hcid: '102', name: 'Nerdy-Ass Dragon Whelp', set: 'PL1' }) },
    ];
    const col = mockCardsCollection(() => docs);
    assert.equal(await findByNameAndSet(col, 'Nerdy-Ass Dragon Whelp', 'PL1'), null);
  });
});

describe('resolvePostcardHcid', () => {
  it('mints a new hcid when multiple Firestore cards share name and set', async () => {
    const existingDocs: MockDoc[] = [
      { id: 'doc-1', data: () => ({ hcid: '101', name: 'Nerdy-Ass Dragon Whelp', set: 'PL1' }) },
      { id: 'doc-2', data: () => ({ hcid: '102', name: 'Nerdy-Ass Dragon Whelp', set: 'PL1' }) },
    ];
    const col = mockCardsCollection(filters => {
      if (filters.some(f => f.field === 'name') && filters.some(f => f.field === 'set')) {
        return existingDocs;
      }
      return [];
    });

    const result = await resolvePostcardHcid(
      { name: 'Nerdy-Ass Dragon Whelp', set: 'PL1' },
      HCKind.Card,
      'PL1',
      col
    );
    assert.equal(result.existing, null);
    assert.match(result.hcid, /^\d+$/);
  });
});
