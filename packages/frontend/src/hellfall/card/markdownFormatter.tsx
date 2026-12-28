import { ReactNode } from 'react';
import {
  ParserState,
  ParsedNode,
  ParseFunction,
  OutputFunction,
  parserFor,
  Rule,
  reactFor,
  ruleOutput,
} from 'simple-markdown';
import { pipMap } from '@hellfall/shared/utils';
import { stringToMana } from '../stringToMana.tsx';
import { createStyles } from '@workday/canvas-kit-styling';
import { createStyledIntrinsic } from '../../styling';

// Helper function to check if a character is escaped
const isEscaped = (source: string, index: number): boolean => {
  let backslashCount = 0;
  let pos = index - 1;
  while (pos >= 0 && source[pos] === '\\') {
    backslashCount++;
    pos--;
  }
  return backslashCount % 2 === 1;
};
const boldRegex = /^\*\*([\s\S]+?)\*\*(?!\*)/;
const underlineRegex = /^__([\s\S]+?)__(?!_)/;
const strikethroughRegex = /^~~([\s\S]+?)~~/;
const plaintextRegex = /^[\s\S]+?(?=(?<!\\)(?:[*_~]|:\w+:|$))/;
const emojiRegex = /^:(\w+):/;
const captureRegex = /\\([*_~])/g;
const italicStarRegex = /^\*([\s\S]+?)\*(?!\*)/;
const italicUndercoreRegex = /^_([\s\S]+?)_(?!_)/;

// Create rules with escaped character support
const createRules = (invertedItalics: boolean = false): Record<string, Rule> => {
  const baseRules: Record<string, Rule> = {
    // Discord-style emoji pips (:urabrask_hit:)
    emoji: {
      order: 0,
      match: (source: string) => {
        const match = emojiRegex.exec(source);
        if (match && !isEscaped(source, match.index)) {
          const pip = pipMap.get(match[1]);
          if (pip?.filename.includes('emoji')) {
            return match;
          }
        }
        return null;
      },
      parse: (capture: RegExpExecArray): ParsedNode => {
        return {
          content: capture[0],
        };
      },
      react: (node: ParsedNode, _output: OutputFunction, state?: ParserState): React.ReactNode => {
        return <span key={state?.key}>{stringToMana(node.content as string)}</span>;
      },
    },

    // Strong/bold formatting (**text**)
    strong: {
      order: 1,
      match: (source: string) => {
        // Check for **
        const match = boldRegex.exec(source);
        if (match && !isEscaped(source, match.index)) {
          return match;
        }
        return null;
      },
      parse: (capture: RegExpExecArray, parse: ParseFunction, state?: ParserState): ParsedNode => {
        return {
          content: parse(capture[1], state),
        };
      },
      react: (node: ParsedNode, output: OutputFunction, state?: ParserState): React.ReactNode => {
        return <strong key={state?.key}>{output(node.content as ParsedNode[], state)}</strong>;
      },
    },

    // Underline formatting (__text__)
    under: {
      order: 1,
      match: (source: string) => {
        // Check for __
        const match = underlineRegex.exec(source);
        if (match && !isEscaped(source, match.index)) {
          return match;
        }
        return null;
      },
      parse: (capture: RegExpExecArray, parse: ParseFunction, state?: ParserState): ParsedNode => {
        return {
          content: parse(capture[1], state),
        };
      },
      react: (node: ParsedNode, output: OutputFunction, state?: ParserState): React.ReactNode => {
        return <u key={state?.key}>{output(node.content as ParsedNode[], state)}</u>;
      },
    },

    // Strikethrough formatting (~~text~~)
    del: {
      order: 3,
      match: (source: string) => {
        const match = strikethroughRegex.exec(source);
        if (match && !isEscaped(source, match.index)) {
          return match;
        }
        return null;
      },
      parse: (capture: RegExpExecArray, parse: ParseFunction, state?: ParserState): ParsedNode => {
        return {
          content: parse(capture[1], state),
        };
      },
      react: (node: ParsedNode, output: OutputFunction, state?: ParserState): React.ReactNode => {
        return (
          <del
            key={state?.key}
            style={{ textDecorationThickness: '0.1em', textDecorationSkipInk: 'none' }}
          >
            {output(node.content as ParsedNode[], state)}
          </del>
        );
      },
    },

    // Plain text (fallback) - handle escaped characters
    text: {
      order: 999,
      match: (source: string) => {
        // Match until we hit a formatting character that's not escaped
        const match = plaintextRegex.exec(source);
        return match;
      },
      parse: (capture: RegExpExecArray): ParsedNode => {
        // Unescape any escaped characters
        let content = capture[0];
        content = content.replace(captureRegex, '$1');
        return {
          content,
        };
      },
      react: (node: ParsedNode, _output: OutputFunction, state?: ParserState): React.ReactNode => {
        return state?.setDangerously ? (
          <span
            key={state?.key}
            dangerouslySetInnerHTML={{ __html: stringToMana(node.content as string) }}
          />
        ) : (
          <span key={state?.key}>{stringToMana(node.content as string)}</span>
        );
      },
    },
  };

  // Define emphasis rules based on inverted italics mode
  if (invertedItalics) {
    // In inverted italics mode:
    // - Default text is italic
    // - *text* makes text non-italic (remove italics)
    return {
      ...baseRules,
      em: {
        order: 2,
        match: (source: string) => {
          // Check for *
          let match = italicStarRegex.exec(source);
          if (match && !isEscaped(source, match.index)) {
            return match;
          }
          // Check for _
          match = italicUndercoreRegex.exec(source);
          if (match && !isEscaped(source, match.index)) {
            return match;
          }
          return null;
        },
        parse: (
          capture: RegExpExecArray,
          parse: ParseFunction,
          state?: ParserState
        ): ParsedNode => {
          return {
            content: parse(capture[1], state),
          };
        },
        react: (node: ParsedNode, output: OutputFunction, state?: ParserState): React.ReactNode => {
          // In inverted italics, *text* should be non-italic
          return (
            <span key={state?.key} style={{ fontStyle: 'normal' }}>
              {output(node.content as ParsedNode[], state)}
            </span>
          );
        },
      } satisfies Rule,
    };
  } else {
    // Normal mode: *text* makes text italic
    return {
      ...baseRules,
      em: {
        order: 2,
        match: (source: string) => {
          // Check for *
          let match = italicStarRegex.exec(source);
          if (match && !isEscaped(source, match.index)) {
            return match;
          }
          // Check for _
          match = italicUndercoreRegex.exec(source);
          if (match && !isEscaped(source, match.index)) {
            return match;
          }
          return null;
        },
        parse: (
          capture: RegExpExecArray,
          parse: ParseFunction,
          state?: ParserState
        ): ParsedNode => {
          return {
            content: parse(capture[1], state),
          };
        },
        react: (node: ParsedNode, output: OutputFunction, state?: ParserState): React.ReactNode => {
          if (state?.useItalicFont) {
            return (
              <em
                key={state?.key}
                style={{ fontFamily: '"MPlantin", Georgia, "Times New Roman", serif' }}
              >
                {output(node.content as ParsedNode[], state)}
              </em>
            );
          }
          return <em key={state?.key}>{output(node.content as ParsedNode[], state)}</em>;
        },
      } satisfies Rule,
    };
  }
};

// Helper function to parse and render a single line
const formatLine = (
  line: string,
  invertedItalics: boolean = false,
  setDangerously?: boolean,
  useItalicFont?: boolean
): ReactNode => {
  if (!line) return null;

  try {
    const rules = createRules(invertedItalics);
    const parser = parserFor(rules);
    const reactOutput = reactFor(ruleOutput(rules, 'react'));

    // Parse the line into an AST
    const parsed = parser(line, { setDangerously, useItalicFont } as ParserState);

    if (!parsed || parsed.length === 0) {
      const content = stringToMana(line);
      if (invertedItalics) {
        return (
          <em
            style={{
              fontStyle: 'italic',
              fontFamily: '"MPlantin", Georgia, "Times New Roman", serif',
            }}
          >
            {content}
          </em>
        );
      }
      return content;
    }

    // Render the parsed nodes
    const rendered = reactOutput(parsed, { setDangerously, useItalicFont } as ParserState);

    // If inverted italics mode, wrap the entire result in <em>
    if (invertedItalics) {
      return (
        <em
          style={{
            fontStyle: 'italic',
            fontFamily: '"MPlantin", Georgia, "Times New Roman", serif',
          }}
        >
          {rendered}
        </em>
      );
    }

    return rendered;
  } catch (error) {
    console.error('Error parsing markdown line:', error);
    console.error('Problematic line:', line);
    // Fallback to plain text with mana symbols
    const content = stringToMana(line);
    if (invertedItalics) {
      return (
        <em
          style={{
            fontStyle: 'italic',
            fontFamily: '"MPlantin", Georgia, "Times New Roman", serif',
          }}
        >
          {content}
        </em>
      );
    }
    return content;
  }
};

/**
 * Format text with full markdown support across multiple lines
 * Handles **bold**, *italic*, and ~~strikethrough~~ formatting
 * Use \*, \_, \~ to escape formatting characters
 * @param text - The text to format (may contain \n for line breaks)
 * @returns React nodes with formatting applied
 */
export const formatDiscordMarkdown = (
  text: string,
  textModifier?: (text: string) => string,
  setDangerously?: boolean,
  useItalicFont?: boolean
): ReactNode => {
  if (!text) return null;

  const normalized = text.replaceAll('\\n', '\n');
  const lines = textModifier
    ? normalized.split('\n').map(text => textModifier(text))
    : normalized.split('\n');

  return lines.map((line, index) => {
    const formattedLine = formatLine(line, false, setDangerously, useItalicFont);
    return (
      <MediumText key={`line-${index}`}>
        {/* {index > 0 && <br />} */}
        {formattedLine}
      </MediumText>
    );
  });
};

/**
 * Format text as inline (no line breaks) with full markdown support
 * Use \*, \_, \~ to escape formatting characters
 * @param text - The text to format
 * @returns React nodes with formatting applied
 */
export const formatDiscordMarkdownInline = (text: string): ReactNode => {
  if (!text) return null;

  const firstLine = text.replaceAll('\\n', '\n').split('\n')[0];
  return formatLine(firstLine, false);
};

/**
 * Format text with inverted italics - text is italic by default,
 * and *text* makes it normal (non-italic)
 * Use \*, \_, \~ to escape formatting characters
 * @param text - The text to format (may contain \n for line breaks)
 * @returns React nodes with inverted italics formatting
 */
export const formatDiscordMarkdownInvertedItalics = (text: string): ReactNode => {
  if (!text) return null;

  const lines = text.replaceAll('\\n', '\n').split('\n');

  return lines.map((line, index) => {
    const formattedLine = formatLine(line, true);
    return (
      <MediumText key={`line-${index}`}>
        {/* {index > 0 && <br />} */}
        {formattedLine}
      </MediumText>
    );
  });
};

/**
 * Format text as inline with inverted italics (single line)
 * Use \*, \_, \~ to escape formatting characters
 * @param text - The text to format
 * @returns React nodes with inverted italics formatting
 */
export const formatDiscordMarkdownInvertedItalicsInline = (text: string): ReactNode => {
  if (!text) return null;

  const firstLine = text.replaceAll('\\n', '\n').split('\n')[0];
  return formatLine(firstLine, true);
};
const mediumTextStyles = createStyles({
  fontSize: '18px',
  fontWeight: 'normal',
  marginBlock: '.5rem',
  lineHeight: 1.125,
});
const MediumText = createStyledIntrinsic('p', mediumTextStyles, 'MediumText');

// const italicText = createStyles({
//   fontStyle: 'italic',
//   fontFamily: '"MPlantin", Georgia, "Times New Roman", serif',
// });
