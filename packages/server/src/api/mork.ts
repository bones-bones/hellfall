import { withCors, HandlerRequest, HandlerResponse, env, requirePostcardAuth } from './lib';
import { BodyTooLargeError, readJsonBody } from './lib/readJsonBody.ts';
import { cardMap } from './cardMap.ts';
import { Firestore } from '@google-cloud/firestore';
import {
  cardsCollection,
  changesetCollection,
  firestoreDocRefToCard,
} from '@hellfall/shared/utils/firestore';
import { HCCard } from '@hellfall/shared/types';

export const commands = [
  'uuid',
  'multiple_uuid',
  'uuid_prints',
  'oracle_id',
  'multiple_oracle_id',
  'oracle_id_prints',
  'exact',
  'multiple_exact',
  'exact_prints',
  'fuzzy',
  'multiple_fuzzy',
  'fuzzy_prints',
  'info',
  'all_exist',
  'get_cache',
] as const;
export type commandType = (typeof commands)[number];
export const isCommand = (value: any): value is commandType => commands.includes(value);

const db = new Firestore({ databaseId: env.FIRESTORE_DATABASE_ID });
const changesetsCol: changesetCollection = db.collection(
  env.FIRESTORE_CHANGESETS_COLLECTION
) as changesetCollection;
const cardsCol: cardsCollection = db.collection(env.FIRESTORE_CARDS_COLLECTION);

type CommandBody = {
  command: commandType;
  card_name?: string;
  card_names?: string[];
  include_options?: boolean;
};

const jsonHeaders = (req: HandlerRequest): Record<string, string> => {
  return withCors({ 'Content-Type': 'application/json' }, req);
};

const exactCommands: commandType[] = ['exact', 'multiple_exact', 'exact_prints', 'all_exist'];
const uuidRequiredCommands: commandType[] = ['uuid', 'multiple_uuid', 'uuid_prints'];
const oracleIdRequiredCommands: commandType[] = [
  'oracle_id',
  'multiple_oracle_id',
  'oracle_id_prints',
];
const nameRequiredCommands: commandType[] = [
  'uuid',
  'exact',
  'exact_prints',
  'fuzzy',
  'fuzzy_prints',
  'info',
];
const nameListRequiredCommands: commandType[] = [
  'multiple_uuid',
  'multiple_oracle_id',
  'multiple_exact',
  'multiple_fuzzy',
  'all_exist',
];
const allPrintsCommands: commandType[] = [
  'uuid_prints',
  'oracle_id_prints',
  'exact_prints',
  'fuzzy_prints',
  'info',
];

type displayOptions = {
  full_image?: boolean;
};

const splitOptions = (cardName: string): [string, displayOptions] => {
  if (cardName.startsWith('!') && !cardName.toLowerCase().startsWith('!macro')) {
    return [cardName.slice(1), { full_image: true }];
  }
  return [cardName, {}];
};

export async function morkHandler(req: HandlerRequest, res: HandlerResponse) {
  const headers = jsonHeaders(req);
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, POST');
    res.end();
    return;
  }
  // Not currently routed in server.ts; if wired, require the same bearer as postcard.
  if (!requirePostcardAuth(req, res)) return;

  let body: CommandBody | undefined;
  try {
    body = (await readJsonBody(req)) as CommandBody;
    if (!isCommand(body.command)) {
      res.statusCode = 404;
      res.end(JSON.stringify({ ok: false, reason: 'invalid_command' }));
      return;
    }
    if (body.command == 'get_cache') {
      // Full in-memory catalog dump — never expose without auth (checked above).
      res.statusCode = 200;
      res.end(JSON.stringify(cardMap));
      return;
    }
    const getCard = uuidRequiredCommands.includes(body.command)
      ? cardMap.get
      : oracleIdRequiredCommands.includes(body.command)
      ? cardMap.getPreferredByOracleId
      : exactCommands.includes(body.command)
      ? cardMap.getFromName
      : cardMap.getFromFuzzyName;

    if (nameListRequiredCommands.includes(body.command)) {
      if (!body.card_names) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, reason: 'missing_card_names' }));
        return;
      }
      const cards: HCCard.Any[] = [];
      const optionList: displayOptions[] = [];
      if (body.include_options) {
        for (const cardName of body.card_names) {
          const [name, options] = splitOptions(cardName);
          const card = getCard(name);
          if (card) {
            cards.push(card);
            optionList.push(options);
          }
        }
      } else {
        for (const cardName of body.card_names) {
          const card = getCard(cardName);
          if (card) {
            cards.push(card);
          }
        }
      }
      // const cards = body.card_names.flatMap(card => getCard(card) ?? []);
      if (body.command == 'all_exist') {
        const ok = cards.length == body.card_names.length;
        res.statusCode = ok ? 200 : 404;
        res.end(JSON.stringify({ ok }));
        return;
      }
      res.statusCode = 200;
      if (body.include_options) {
        res.end(JSON.stringify({ data: cards, options: optionList }));
        return;
      }
      res.end(JSON.stringify({ data: cards }));
      return;
    }

    if (nameRequiredCommands.includes(body.command)) {
      if (!body.card_name) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, reason: 'missing_card_name' }));
        return;
      }
      const card = getCard(body.card_name);
      if (!card) {
        res.statusCode = 404;
        res.end(JSON.stringify({ ok: false, reason: 'card_not_found' }));
        return;
      }
      if (allPrintsCommands.includes(body.command)) {
        res.statusCode = 200;
        const out: any = { data: cardMap.getAllPrints(card.oracle_id) };
        if (body.command == 'info') {
          const dbCard = await firestoreDocRefToCard(cardsCol.doc(card.id));
          out.card = dbCard ?? card;
        }
        res.end(JSON.stringify(out));
        return;
      }
      const dbCard = await firestoreDocRefToCard(cardsCol.doc(card.id));
      const cardToUse = dbCard ?? card;
      res.statusCode = 200;
      res.end(JSON.stringify(cardToUse));
      return;
    }
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      res.statusCode = 413;
      res.end(JSON.stringify({ ok: false, reason: 'body_too_large' }));
      return;
    }
    console.error('Error processing command:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Internal server error' }));
  }
}
