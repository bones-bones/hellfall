import { toSetCode } from './setDateHandling';

/**
 * This is all the precomposed characters that need special handling
 */
const specialLetters: Record<string, string> = {
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  ø: 'o',
  Ø: 'O',
  ħ: 'h',
  Ħ: 'H',
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  ß: 'ss',
  þ: 'th',
  Þ: 'Th',
  ð: 'd',
  Ð: 'D',
};

const specialLetterRegex = new RegExp(`[${Object.keys(specialLetters).join('')}]`, 'g');

const accentRegex = /[\u0300-\u036f]/g;
const singleQuoteRegex = /[‘’]/g;
const doubleQuoteRegex = /[“”]/g;
const spaceRegex = / {2,}/g;

/**
 * Normalize text (remove accents and replace smart quotes with normal quotes)
 * @param text text to normalize
 */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(specialLetterRegex, c => specialLetters[c])
    .replace(accentRegex, '')
    .replaceAll(singleQuoteRegex, "'")
    .replaceAll(doubleQuoteRegex, '"')
    .replaceAll(spaceRegex, ' ');

const openQuoteRegex = /[\s([{ “‘]/;
const minusRegex = /[/([ ]/;
const minusNumRegex = /[0-9]/;
/**
 * Format smart quotes
 * @param text - The markdown text to convert to plaintext
 * @returns Text with smart quotes inserted
 */
export const formatQuotes = (text: string): string => {
  const result: string[] = [];

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const prevChar = result.at(-1) ?? '';
    const nextChar = text[i + 1] ?? '';
    if (char === '"') {
      const isOpening =
        i === 0 || openQuoteRegex.test(prevChar) || (prevChar == 'n' && result.at(-2) == '\\');
      if (isOpening) {
        result.push('“');
      } else {
        result.push('”');
      }
    } else if (char === "'") {
      const isOpening =
        i === 0 || openQuoteRegex.test(prevChar) || (prevChar == 'n' && result.at(-2) == '\\');
      if (isOpening) {
        result.push('‘');
      } else {
        result.push('’');
      }
    } else if (char === '-') {
      const isMinus =
        i === 0 ||
        minusRegex.test(prevChar) ||
        (prevChar == 'n' && result.at(-2) == '\\') ||
        (minusNumRegex.test(prevChar) && minusNumRegex.test(nextChar));
      if (isMinus) {
        result.push('–');
      } else {
        result.push(char);
      }
    } else {
      result.push(char);
    }
  }
  return result.join('');
};

const delimiterList = [
  '**', // bold
  '__', // underline
  '~~', // strikethrough
  '*', // italics
  '_', // italics
];

const delimiterRegex = /[*_~()\\]/;
/**
 * Convert markdown text to plaintext by stripping formatting characters
 * @param text - The markdown text to convert to plaintext
 * @returns Plaintext version with formatting removed
 */
export const textPrep = (text: string, preserveCaps: boolean = false): string => {
  if (!text) return '';
  const result: string[] = [];
  let i = 0;
  const len = text.length;
  const foundDelimiter = (delimiter: string) => {
    const delimitLen = delimiter.length;

    if (!text.startsWith(delimiter, i)) return false;
    if (i + delimitLen >= len) return false;

    const end = text.indexOf(delimiter, i + delimitLen);
    if (end == -1) {
      return false;
    }
    const content = text.slice(i + delimitLen, end);
    result.push(textPrep(content));
    i = end + 2;
    return true;
  };
  while (i < len) {
    if (i == 0 && !delimiterRegex.test(text)) {
      break;
    }
    // Check for escaped characters
    if (text[i] === '\\' && i + 1 < len && '*_~()\\'.includes(text[i + 1])) {
      // Remove the backslash and keep the next character as literal
      result.push(text[i + 1]);
      i += 2;
      continue;
    }
    if (delimiterList.some(foundDelimiter)) {
      continue;
    }
    // Regular character
    result.push(text[i]);
    i++;
  }

  const normalized = normalizeText(result.length ? result.join('') : text);
  if (preserveCaps) {
    return normalized;
  }
  return normalized.toLowerCase();
};

/**
 * Fixes a name by normalizing it, making it lowercase, and trimming it
 * @param text text to fix
 */
export const fixName = (text: string) => textPrep(text.trim());

/**
 * Checks whether search text is contained in text from a card
 * @param cardText text from the card
 * @param searchText text to search for
 * @returns whether there is a match
 */
export const textContains = (cardText?: string, searchText?: string) => {
  if (!!cardText != !!searchText) {
    return false;
  }
  return Boolean(
    searchText &&
      cardText &&
      (cardText.toLowerCase().includes(searchText.toLowerCase()) ||
        textPrep(cardText).includes(textPrep(searchText)))
  );
};
/**
 * Checks whether search text contains text from a card
 * @param cardText text from the card
 * @param searchText text to search for
 * @returns whether there is a match
 */
export const textIsContainedBy = (cardText?: string, searchText?: string) =>
  textContains(searchText, cardText);
/**
 * Checks whether search text equals text from a card
 * @param cardText text from the card
 * @param searchText text to search for
 * @returns whether they are equal
 */
export const textEquals = (cardText?: string, searchText?: string) => {
  if (!!cardText != !!searchText) {
    return false;
  }
  return (
    cardText?.toLowerCase() == searchText?.toLowerCase() ||
    textPrep(cardText ?? '') == textPrep(searchText ?? '')
  );
};

/**
 * Splits a string into a list of strings based on parentheses that alternate
 * between a chunk wrapped in parentheses and one that isn't. Will ignore \( and \).
 * Correctly handles nested parens.
 * @param text text to split
 */
export const splitParens = (text: string) => {
  const chunks: string[] = [];
  let parenLevel = 0;
  let chunkStart = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] == '(' && (i == 0 || text[i - 1] != '\\')) {
      if (parenLevel == 0 && i > 0) {
        chunks.push(text.slice(chunkStart, i));
        chunkStart = i;
      }
      parenLevel++;
    } else if (text[i] == ')' && parenLevel > 0 && text[i - 1] != '\\') {
      parenLevel--;
      if (parenLevel == 0) {
        chunks.push(text.slice(chunkStart, i + 1));
        chunkStart = i + 1;
      }
    }
  }
  if (chunkStart < text.length) {
    chunks.push(text.slice(chunkStart));
  }
  return chunks;
};

/**
 * formats text containing parens so that it can handle newlines
 * @param text text containing parens
 * @returns correctly formatted text
 */
export const formatParens = (text: string) => {
  return splitParens(formatQuotes(text))
    .map(parenText => {
      if (parenText.at(0) != '(' || parenText.at(-1) != ')') {
        return parenText;
      } else {
        return parenText
          .split('\n')
          .map(line => '*' + line + '*')
          .join('\n');
      }
    })
    .join('')
    .replaceAll('\\(', '(')
    .replaceAll('\\)', ')');
};

/**
 * Preps a name for export to draftmancer/cockatrice
 * @param name name to prep
 * @returns prepped name
 */
export const toExportName = (name: string) => {
  const retName = name.replaceAll(/[[{]/g, '(').replaceAll(/[\]}]/g, ')').replaceAll(/\\/g, '');
  return retName.startsWith('  ') ? retName.trimStart() : retName;
};

/**
 * Fixes an export name to make it pasteable into cockatrice
 * @param text text to get the export name from
 */
export const toPasteableExportName = (text: string) => {
  return text
    .replaceAll(/([^/])\/([^/])/g, '$1$2')
    .replaceAll(/\((\d+)\)/g, '$1')
    .replaceAll('|', '')
    .replace(/( <HC>){2,}/, ' <HC>') // TODO: Replace this with something less hacky
    .trim()
    .replace(/^([(:#])/, '_$1');
};
/**
 * Converts mana from import from scryfall (switches notation for phyrexian mana)
 * @param text text to import
 * @returns imported text
 */
export const fromImportMana = (text: string) => {
  if (text.includes('/P}')) {
    return text
      .split(/({\w+(?:\/\w+)?\/P})/g)
      .map(subtext => (subtext.slice(-3) == '/P}' ? '{H/' + subtext.slice(1, -3) + '}' : subtext))
      .join('');
  } else {
    return text;
  }
};

const costSubstitutes: [RegExp | string, string][] = [
  ['?', '0'],
  ['9/3', '3'],
  ['-1', '0'],
  ['-2', '0'],
  ['Orange/U', 'U'],
  ['Pickle', '0'],
  ['U/BB', 'U/B'],
  ['TEMU', '0'],
  ['G/Yellow/P', 'G'],
  ['W/C/G', 'G/W'],
  ['U/W', 'W/U'],
  [/^([WUBRGC])\1\/P$/, '$1}{$1'],
  [/^P\/([WUBRGC])\1$/, '$1}{$1'],
  ['G/R', 'R/G'],
  ['W/U/B/R/G', '1'],
  ['W/U/P/B/R/G', '1'],
  ['G/X', 'X'],
  ['W/Y', 'Y'],
  ['U/Z', 'Z'],
  ['B/W', 'W/B'],
  ['B/U', 'U/B'],
  ['27', '20}{7'],
  ['69', '20}{20}{20}{9'],
  ['orangeG', 'G'],
  ['brownG', 'G'],
  ['Cross', 'W'],
  ['G/G', 'G'],
  ['U/U', 'U'],
  ['P/W', 'W'],
  ['P/G', 'G'],
  ['UFO', '1'],
  ['HU', 'U'],
  ['HG', 'G'],
  ['HB', 'B'],
  ['antiU', '1'],
  ['Sacrifice a creature:', '0'],
  ['600000', 'G}{G}{G}{G}{G}{G'],
  [/^H\/([WUBRGC](?:\/[WUBRGC])?)$/, '$1/P'],
  [/^([WUBRGC]\/[WUBRGC])\/[WUBRGC]$/, '$1'],
  [/^H\/\w+$/, 'C/P'],
  [/^Chris|Lois|Stewie|Meg|Peter$/, '0'],
  ['Blood', '0'],
  ['Discard your hand/RR', 'R}{R'],
  ['RR/Shrimp', 'R}{R'],
  [/^2\/(?![WUBRG]$)\w+$/, '2'],
  [/^[3458]\/([WUBRGC])$/, '$1'],
  [/^([0134])\/\w+$/, '$1'],
  ['5/∞', '5'],
  ['∞/U', 'U'],
  ['giftB', 'B'],
  ['Yellow/R', 'R'],
  ['Any', '1'],
  ['DevilT', '0'],
  [/^Yellow|Brown|Orange|Pink$/, '1'],
  ['Pink/G', 'G'],
];

/**
 * Preps text containing mana for export to draftmancer
 * @param text text to prep
 * @param isCost whether this is a mana cost or not
 * @returns prepped text
 */
export const toExportMana = (text: string, isCost: boolean = false) => {
  if (text.includes('{')) {
    return text
      .split(/({[\w -.?/]+})/g)
      .map(subtext => {
        if (!subtext.includes('{')) {
          return subtext;
        } else {
          for (const [rule, sub] of costSubstitutes) {
            if (typeof rule == 'string') {
              if (subtext.slice(1, -1) == rule) {
                return isCost ? '{' + sub + '}' : subtext; //.slice(1,-1)
              }
            } else {
              if (rule.test(subtext.slice(1, -1))) {
                return isCost || sub == '$1/P'
                  ? '{' + subtext.slice(1, -1).replace(rule, sub) + '}'
                  : subtext; //.slice(1,-1)
              }
            }
          }
          return subtext;
        }
      })
      .join('')
      .replaceAll(':[', ':(');
  } else {
    return text.replaceAll(':[', ':(');
  }
};
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/**
 * Checks whether a string is a valid v4 uuid
 * @param uuid string to check
 */
export const isValidV4UUID = (uuid: string): boolean => uuidRegex.test(uuid);

/**
 * Replaces the intrinsic {@linkcode unescape} function (which is deprecated)
 * @param text text to unescape
 */
export const unescapeBase64 = (text: string) =>
  text.replace(/%([0-9A-F]{2})/g, (match, p1) => String.fromCharCode(parseInt(p1, 16)));

const quoteTestRegex = /^(['"/]).*\1$/;
/**
 * Checks if text is a quoted string (i.e. starts and ends with quotation marks or slashes)
 * @param text text to check
 */
export const textIsQuote = (text: string) => quoteTestRegex.test(text) && text.at(-2) != '\\';

/**
 * Strips quotes from start and end of text if it's a quoted string (i.e. starts and ends with quotation marks)
 * @param text text to strip
 */
export const stripQuotes = (text: string) => (textIsQuote(text) ? text.slice(1, -1) : text);

const regexTest = /^\/.*\/$/;
/**
 * Checks whether a string can be used as a regex, regardless of validity
 * @param text test to check
 */
export const isRegexText = (text: string) => regexTest.test(text);

const quoteStartRegex = /^['"]/;
const quoteStripRegex = /(?<!\\)['"]/g;
const escapeStripRegex = /\\(['"])/g;
const dashRegex = /[_\-–]/g;
/**
 * Unescapes and strips text so that it can be used in comparisons
 * @param text text to unescape
 * @param isSet whether this filter is a set filter
 * @param keepDashes whether to keep dashes (for correct handling of text fields)
 */
export const unescapeText = (text: string, isSet?: boolean, keepDashes?: boolean) => {
  if (isRegexText(text)) {
    return text;
  }
  if (isSet) {
    return text
      .toUpperCase()
      .replaceAll('.', '_')
      .replace(quoteStartRegex, '')
      .replace(quoteStripRegex, '')
      .replace(escapeStripRegex, '$1');
  }
  const strippedText =
    textIsQuote(text) || keepDashes ? text.replaceAll('–', '-') : text.replace(dashRegex, '');
  return strippedText
    .toLowerCase()
    .replace(quoteStartRegex, '')
    .replace(quoteStripRegex, '')
    .replace(escapeStripRegex, '$1');
};

export const dashAsFix = (keepDashes?: boolean) => (keepDashes ? 'keep' : 'fix');
export const setAsFix = (isSet?: boolean) => (isSet ? 'set' : 'fix');
export const bothAsFix = (keepDashes?: boolean, isSet?: boolean) =>
  isSet ? 'set' : keepDashes ? 'keep' : 'fix';

export type fixValueOption = 'upper' | 'lower' | 'fix' | 'keep' | 'set';
/**
 * Fixes a value by unescaping all text; can go inside arrays, but not other objects
 * @template T type of the value to fix
 * @param value value to fix
 * @param option how to fix the text; fix does unescape; keep keeps dashes;
 * others just do the corresponding text transformation
 */
export const fixValue = <T>(value: T, option: fixValueOption = 'fix'): T => {
  if (typeof value == 'string') {
    switch (option) {
      case 'fix':
        return unescapeText(value) as T;
      case 'keep':
        return unescapeText(value, undefined, true) as T;
      case 'set':
        return (toSetCode(value) ?? '') as T;
      case 'upper':
        return value.toUpperCase() as T;
      case 'lower':
        return value.toLowerCase() as T;
    }
  }
  if (Array.isArray(value)) {
    return value.map(e => fixValue(e, option)) as T;
  }
  return value;
};

/**
 * Gets the number of matches to a regex in text. Can handle undefined regexes and multiples (adds them together)
 * @param text text to use
 * @param regex regex to use (make sure to use the global flag)
 */
export const matchCount = (text: string, regex: RegExp, ...args: (RegExp | undefined)[]) => {
  if (!regex.flags.includes('g')) {
    console.error(`You forgot the global flag on regex ${regex}`);
  }
  let total = regex ? text.match(regex)?.length ?? 0 : 0;
  for (const reg of args) {
    if (reg) {
      if (!reg.flags.includes('g')) {
        console.error(`You forgot the global flag on regex ${reg}`);
      }
      total += text.match(reg)?.length ?? 0;
    }
  }
  return total;
};
export const toTitleCase = (text: string) =>
  `${text[0]?.toUpperCase() ?? ''}${text.slice(1).toLowerCase()}`;

/**
 * splits semicolon-separated text correctly (returning `[]` on `''`, trimming, etc.)
 * @param text text to split
 */
export const semiSplit = (text: string): string[] =>
  text.trim() ? text.split(';').flatMap(t => t.trim() || []) : [];
