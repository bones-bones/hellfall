import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { HCCard } from '@hellfall/shared/types';
import { objectNameForUpload, resolveImageUrl } from './replaceImageUtils.ts';

const singleFacedCard = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Single Card',
  image: 'https://storage.googleapis.com/bucket/single.png',
  rotated_image: 'https://lh3.googleusercontent.com/d/rotated',
} as unknown as HCCard.Any;

const multiFacedCard = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Multi Card',
  image: 'https://storage.googleapis.com/bucket/full.png',
  card_faces: [
    {
      name: 'Front',
      image: 'https://storage.googleapis.com/bucket/front.png',
    },
    {
      name: 'Back',
    },
  ],
} as unknown as HCCard.Any;

describe('resolveImageUrl', () => {
  it('reads root image when faceIndex is undefined on multi-faced cards', () => {
    assert.equal(
      resolveImageUrl(multiFacedCard, undefined, 'image'),
      'https://storage.googleapis.com/bucket/full.png'
    );
  });

  it('reads face image when faceIndex is specified', () => {
    assert.equal(
      resolveImageUrl(multiFacedCard, 0, 'image'),
      'https://storage.googleapis.com/bucket/front.png'
    );
  });

  it('does not fall back to root image when face image is missing', () => {
    assert.equal(resolveImageUrl(multiFacedCard, 1, 'image'), undefined);
    assert.equal(resolveImageUrl(multiFacedCard, 0, 'rotated_image'), undefined);
  });

  it('returns undefined for faceIndex on single-faced cards', () => {
    assert.equal(resolveImageUrl(singleFacedCard, 0, 'image'), undefined);
    assert.equal(resolveImageUrl(singleFacedCard, 1, 'image'), undefined);
    assert.equal(
      resolveImageUrl(singleFacedCard, undefined, 'rotated_image'),
      'https://lh3.googleusercontent.com/d/rotated'
    );
  });
});

describe('objectNameForUpload', () => {
  it('uses base name only for root image', () => {
    assert.equal(objectNameForUpload('My Card', 'image', undefined), 'My Card');
  });

  it('keeps face 0 distinct from root image and root rotated_image', () => {
    assert.equal(objectNameForUpload('My Card', 'image', 0), 'My Card-image-f0');
    assert.equal(objectNameForUpload('My Card', 'rotated_image', undefined), 'My Card-rotated_image');
    assert.equal(objectNameForUpload('My Card', 'rotated_image', 0), 'My Card-rotated_image-f0');
    assert.equal(objectNameForUpload('My Card', 'image', 1), 'My Card-image-f1');
  });
});
