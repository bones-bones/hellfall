import type { HCCard } from '@hellfall/shared/types';

export const imageProps = [
  'image',
  'still_image',
  'rotated_image',
  'print_image',
  'rotated_print_image',
  'still_print_image',
] as const;

export type ImageProp = (typeof imageProps)[number];

export function isImageProp(value: unknown): value is ImageProp {
  return typeof value === 'string' && imageProps.includes(value as ImageProp);
}

/** Resolve the existing image URL for a specific root or face image property. */
export function resolveImageUrl(
  card: HCCard.Any,
  faceIndex: number | undefined,
  imageProp: ImageProp
): string | undefined {
  if (faceIndex == null) {
    const rootValue = (card as Record<string, unknown>)[imageProp];
    return typeof rootValue === 'string' && rootValue.trim() ? rootValue.trim() : undefined;
  }
  if ('card_faces' in card) {
    const face = card.card_faces[faceIndex];
    if (!face) return undefined;
    const faceValue = (face as Record<string, unknown>)[imageProp];
    return typeof faceValue === 'string' && faceValue.trim() ? faceValue.trim() : undefined;
  }
  return undefined;
}

/** Build a distinct GCS object name suffix for each root/face image property. */
export function objectNameForUpload(
  cardName: string,
  imageProp: ImageProp,
  faceIndex: number | undefined
): string {
  const base = cardName.trim() || 'image';
  if (imageProp === 'image' && faceIndex == null) {
    return base;
  }
  const faceSuffix = faceIndex != null ? `-f${faceIndex}` : '';
  return `${base}-${imageProp}${faceSuffix}`;
}
