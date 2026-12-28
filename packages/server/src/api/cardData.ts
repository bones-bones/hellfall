import { env, HandlerRequest, HandlerResponse, withCors } from './lib';
import { isValidV4UUID, toPlainText } from '@hellfall/shared/utils';
import { cardMap } from './cardMap.ts';
import { Firestore } from '@google-cloud/firestore';
import {
  cardsCollection,
  firestoreDocRefToCard,
  firestoreDocToCard,
} from '@hellfall/shared/utils/firestore';
// import { getCardById } from './cardsStore.ts';

const db = new Firestore({ databaseId: env.FIRESTORE_DATABASE_ID });
const cardsCol: cardsCollection = db.collection(env.FIRESTORE_CARDS_COLLECTION);

export const getCardById = async (cardId: string) => {
  if (!isValidV4UUID(cardId)) {
    return;
  }
  const docRef = cardsCol.doc(cardId);
  return await firestoreDocRefToCard(docRef);
};

export const cardJsonHandler = async (
  req: HandlerRequest,
  res: HandlerResponse,
  cardId: string
) => {
  const headers = withCors({ 'Content-Type': 'application/json' }, req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end();
    return;
  }

  try {
    if (!isValidV4UUID(cardId)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'invalid_card_id' }));
      return;
    }

    const card = cardMap.get(cardId);

    if (!card) {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Card not found' }));
      return;
    }

    res.setHeader('Content-Disposition', `inline; filename="${cardId}.json"`);
    res.statusCode = 200;
    res.end(JSON.stringify(card.toJSON ? card.toJSON() : card, null, 2));
  } catch (error) {
    console.error('Error serving JSON:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Internal server error' }));
  }
};

export const cardTextHandler = async (
  req: HandlerRequest,
  res: HandlerResponse,
  cardId: string
) => {
  const headers = withCors({ 'Content-Type': 'text/plain; charset=utf-8' }, req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end();
    return;
  }

  try {
    if (!isValidV4UUID(cardId)) {
      res.statusCode = 400;
      res.end('invalid_card_id');
      return;
    }

    const card = cardMap.get(cardId);

    if (!card) {
      res.statusCode = 404;
      res.end('Card not found');
      return;
    }

    const plainText = toPlainText(card);

    res.setHeader('Content-Disposition', `inline; filename="${cardId}.txt"`);
    res.statusCode = 200;
    res.end(plainText);
  } catch (error) {
    console.error('Error serving text:', error);
    res.statusCode = 500;
    res.end('Internal server error');
  }
};
