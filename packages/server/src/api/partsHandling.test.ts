import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CollectionReference } from '@google-cloud/firestore';
import { HCCard, HCObject, HCKind, HCLayout, HCRarity, HCImageStatus, SetCode } from '@hellfall/shared/types';
import {
  CardMap,
  cardToRelatedCard,
  cleanParts,
  createAllPartsChange,
  updateParts,
} from '@hellfall/shared/utils';
import { applyFromCollection, cardToFirestore } from '@hellfall/shared/utils/firestore';

function makeCard(
  overrides: Partial<HCCard.AnySingleFaced> & { id: string; name: string }
): HCCard.AnySingleFaced {
  return {
    object: HCObject.ObjectType.Card,
    kind: HCKind.Card,
    oracle_id: `oracle-${overrides.id}`,
    hcid: overrides.hcid ?? overrides.id,
    set: (overrides.set ?? 'HLC') as SetCode,
    collector_number: overrides.collector_number ?? '1',
    layout: HCLayout.Normal,
    rarity: HCRarity.Common,
    mana_cost: '{R}',
    mana_value: 1,
    colors: ['R'],
    type_line: overrides.type_line ?? 'Enchantment — Saga',
    oracle_text: '',
    image: 'https://example.com/card.png',
    image_status: HCImageStatus.HighRes,
    creators: ['Test'],
    legalities: {
      standard: 'legal',
      '4cb': 'not_legal',
      commander: 'legal',
    },
    ...overrides,
  } as HCCard.AnySingleFaced;
}

function makeToken(
  overrides: Partial<HCCard.AnySingleFaced> & { id: string; name: string }
): HCCard.AnySingleFaced {
  return makeCard({
    kind: HCKind.Token,
    set: 'HCT' as SetCode,
    type_line: 'Token Creature — Goblin',
    image: 'https://example.com/token.png',
    ...overrides,
  });
}

function mockCardsCollection(initialDocs: HCCard.Any[]) {
  const store = new Map<string, Record<string, unknown>>(
    initialDocs.map(card => [card.id, cardToFirestore(card) as Record<string, unknown>])
  );
  const writes = new Map<string, Record<string, unknown>>();

  const col = {
    doc(id: string) {
      return {
        async get() {
          const data = store.get(id);
          return {
            id,
            exists: data !== undefined,
            data: () => (data ? structuredClone(data) : undefined),
          };
        },
        async set(data: Record<string, unknown>) {
          store.set(id, structuredClone(data));
          writes.set(id, structuredClone(data));
        },
      };
    },
    where(field: string, _op: string, value: unknown) {
      const query = (filters: [string, unknown][]) => ({
        where(f: string, _o: string, v: unknown) {
          return query([...filters, [f, v]]);
        },
        limit(n: number) {
          return {
            async get() {
              const docs = [...store.entries()]
                .filter(([, d]) => filters.every(([f, v]) => d[f] === v))
                .slice(0, n)
                .map(([id, d]) => ({
                  id,
                  exists: true,
                  data: () => structuredClone(d),
                }));
              return { size: docs.length, docs };
            },
          };
        },
      });
      return query([[field, value]]);
    },
  } as unknown as CollectionReference;

  return { col, store, writes };
}

describe('updateParts bidirectional token linking', () => {
  it('links token_maker back onto the token and survives cleanParts', () => {
    const card = makeCard({ id: 'card-1', name: 'History of Mono Red, I Guess' });
    const token = makeToken({ id: 'token-1', name: 'Goblin' });
    const tokenPart = cardToRelatedCard(token, 'token');
    tokenPart.count = '2';
    card.all_parts = [tokenPart];

    const relateds = new CardMap([token]);
    updateParts(card, relateds, { bidirectionalTokens: true });
    cleanParts(card, relateds);

    assert.equal(card.all_parts?.length, 1);
    assert.equal(card.all_parts[0].id, token.id);
    assert.equal(card.all_parts[0].component, 'token');
    assert.equal(card.all_parts[0].count, '2');

    assert.equal(token.all_parts?.length, 1);
    assert.equal(token.all_parts[0].id, card.id);
    assert.equal(token.all_parts[0].component, 'token_maker');
    assert.equal(token.all_parts[0].count, '2');
  });

  it('sets persistent on both sides when the maker card has persistent-tokens', () => {
    const card = makeCard({
      id: 'card-1',
      name: 'Persistent Maker',
      tags: ['persistent-tokens'],
    });
    const token = makeToken({ id: 'token-1', name: 'Goblin' });
    card.all_parts = [cardToRelatedCard(token, 'token')];

    const relateds = new CardMap([token]);
    updateParts(card, relateds, { bidirectionalTokens: true });
    cleanParts(card, relateds);

    assert.equal(card.all_parts?.[0].persistent, true);
    assert.equal(token.all_parts?.[0].persistent, true);
  });

  it('does not overwrite an existing token_maker when bidirectionalTokens is omitted', () => {
    const card = makeCard({ id: 'card-1', name: 'History of Mono Red, I Guess' });
    const token = makeToken({ id: 'token-1', name: 'Goblin' });
    const existingMaker = cardToRelatedCard(card, 'token_maker');
    existingMaker.count = '3';
    token.all_parts = [existingMaker];
    card.all_parts = [cardToRelatedCard(token, 'token')];

    const relateds = new CardMap([token]);
    updateParts(card, relateds);

    assert.equal(token.all_parts?.[0].count, '3');
  });
});

describe('applyFromCollection token linking', () => {
  it('persists bidirectional token links when adding a token to a card', async () => {
    const card = makeCard({ id: 'card-1', name: 'History of Mono Red, I Guess' });
    const token = makeToken({ id: 'token-1', name: 'Goblin' });
    const { col, writes } = mockCardsCollection([card, token]);

    const tokenPart = cardToRelatedCard(token, 'token');
    const change = createAllPartsChange('add', undefined, tokenPart);

    await applyFromCollection(card, [change], col);

    assert.equal(card.all_parts?.length, 1);
    assert.equal(card.all_parts[0].id, token.id);
    assert.equal(card.all_parts[0].component, 'token');

    const writtenToken = writes.get(token.id) as { all_parts?: HCCard.Any['all_parts'] };
    assert.ok(writtenToken);
    assert.equal(writtenToken.all_parts?.length, 1);
    assert.equal(writtenToken.all_parts[0].id, card.id);
    assert.equal(writtenToken.all_parts[0].component, 'token_maker');
  });
});
