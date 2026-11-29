import type { HCCard } from '@hellfall/shared/types';

export function cardImageUrl(card: HCCard.Any): string {
  if ('card_faces' in card && card.layout === 'meld_part' && card.card_faces[0]?.image) {
    return card.card_faces[0].image;
  }
  return card.image ?? '';
}
