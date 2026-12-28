import { Link } from 'react-router-dom';
import { FC, PropsWithChildren } from 'react';
import { HCBorderColor, HCKind, HCMiscColors, SetType } from '@hellfall/shared/types';
import { looseOpList, sortTypeList } from '@hellfall/shared/filters';
import { createStyles } from '@workday/canvas-kit-styling';
import { Box } from '@workday/canvas-kit-react';

const mapListToCodeAnd = (textList: string[]) =>
  textList.map((text, i) => (
    <>
      {i == textList.length - 1 && ' and '}
      <code>{text}</code>
      {i < textList.length - 1 && ', '}
    </>
  ));
const mapListToCodeOr = (textList: string[]) =>
  textList.map((text, i) => (
    <>
      {i == textList.length - 1 && ' or '}
      <code>{text}</code>
      {i < textList.length - 1 && ', '}
    </>
  ));
export const Syntax = () => {
  return (
    <>
      <title>Search Reference | Hellfall</title>
      <BigContainer>
        <h1>Search Syntax</h1>
        <div>
          Hellfall's syntax is heavily based on that of Scryfall, so please see{' '}
          <Link to={'https://scryfall.com/docs/syntax'}>the scryfall syntax docs</Link> for a lot of
          this. This page documents the syntax that Hellfall uses that differs from that of
          scryfall. For the HTTP search API, see{' '}
          <a href="https://api.hellfall.skeleton.club/docs">api.hellfall.skeleton.club/docs</a>{' '}
          (legacy host: <a href="https://api.skeleton.club/docs">api.skeleton.club/docs</a>).
        </div>
        <h2>Colors</h2>
        <div>
          Hellscube has extra colors, so you can use <code>p</code> or <code>purple</code> to search
          for purple. You can also search for misc colors ({mapListToCodeAnd(HCMiscColors)}) using
          either their names or <code>misc</code> as a wildcard that matches all of them. You can
          also use <code>misc</code> before any color search to treat all misc colors as a single
          color (e.g. for searches against numbers of colors){' '}
        </div>
        <br />
        <div>
          You can't use <code>id:</code> as a keyword for color identity searches, since that's
          reserved for card ids.
        </div>
        <br />
        <div>
          You can use <code>indicator:</code> to search for color indicators of specific colors, and
          you can use <code>hybrid:</code> to search for color identity using based hybrid rules
          (like for HC6 draft).
        </div>
        <h2>Card Types/Text/Names</h2>
        <div>
          You can specifically search for supertypes with <code>super:</code>, main card types with{' '}
          <code>ct:</code> or <code>cardtype:</code>, and subtypes with <code>sub:</code>.{' '}
        </div>
        <br />
        <div>
          You can search for a card's id with <code>id:</code>.
        </div>
        <br />
        <div>
          Using <code>~</code> as a placeholder for the card's name doesn't work yet.
        </div>
        <br />
        <div>
          You can use <code>lore:</code> to search against a card's name, type line, oracle text,
          and flavor text
        </div>
        <br />
        <div>
          You can also use <code>printed:</code> or <code>p:</code> to search against everything in{' '}
          <code>lore:</code>, plus artist credit and mana cost. This one also searches against
          dropped faces and is useful for ransomnoting.
        </div>
        <br />
        <div>
          You can also use <code>ruling:</code> to search for rulings, and you can use{' '}
          <code>has:ruling</code> to find cards that have rulings.
        </div>
        <br />
        <div>
          You can also use everything in{' '}
          <Link to={'https://scryfall.com/docs/syntax#spells'}>
            Spells, Permanents, and Effects
          </Link>
          .
        </div>
        <h2>Tags, Creators, and Artists</h2>
        <div>
          Hellfall doesn't have art tags yet, so those don't work yet. Oracle tags do work, though,
          and can also be found with <code>tag:</code>.
        </div>
        <br />
        <div>
          The tag search works mostly like other text search filters, except that it has some
          special handling for tag notes. You can use <code>tag:x{'<'}</code> to find cards that
          have any tag note for <code>x</code>, and you can use{' '}
          <code>
            tag:x{'<'}y{'>'}
          </code>{' '}
          to search for <code>y</code> in the notes for tag <code>x</code>.
        </div>
        <br />
        <div>
          You can also use <code>tag:x{'<'}</code> or <code>tag:x{'>'}</code> to search for the
          presence or absence of a note on tag <code>x</code>, respectively.
        </div>
        <br />
        <div>
          You can also use <code>tagnote:</code> or <code>tn:</code> to search against just the tag
          notes.{' '}
        </div>
        <br />
        <div>
          You can use all the scryfall search terms for artists, and you can use{' '}
          <code>creator:</code> in the same way.
        </div>
        <br />
        <div>
          You can also search for artist notes in much the same way as for tag notes, including
          using <code>artistnote:</code> or <code>an:</code> to search against artist notes
          directly.
        </div>
        <h2>Mana Costs</h2>
        <div>
          Everything in <Link to={'https://scryfall.com/docs/syntax#mana'}>Mana Costs</Link> except{' '}
          <code>produces:</code> works.
        </div>
        <br />
        <div>
          <code>mana:</code> works in hellfall just like in scryfall, though you can use{' '}
          <code>manatext:</code> instead if you want the functionality of a regular text search
          term.
        </div>
        <br />
        <div>
          <code>devotion:</code> works in hellfall like it does in scryfall except better. You can
          use the same syntax as in scryfall, but you can also use <code>d:</code> as a shorthand,
          and you can use a specific type of devotion after the keyword (e.g.{' '}
          <code>d:dreadmaw</code> or <code>d:u/b</code>) to search for cards that give devotion to
          that.
        </div>
        <br />
        <div>
          Also, for types of devotion that cards can have more than one of, you can use an operator
          and a number after the term (e.g. <code>d:dreadmaw{'='}6</code> or <code>d:u/b:3</code>).
          You can also directly search for devotion to dreadmaw using <code>dreadmaw:</code> or{' '}
          <code>dm:</code>. (The dreadmaw search doesn't match art yet.)
        </div>
        <h2>Numbers</h2>
        <div>
          <code>manavalue:</code>, <code>power:</code>, <code>toughness:</code>, <code>pt:</code>,
          <code>loyalty:</code>, <code>defense:</code>/<code>def:</code>, and <code>cn:</code> all
          work as keywords.
        </div>
        <br />
        <div>
          You can use numeric expressions ({mapListToCodeAnd(looseOpList)}) to compare a numeric
          keyword (one of the ones listed above, or a color search keyword (
          {mapListToCodeOr(['color', 'identity', 'indicator', 'hybrid'])})) to either another
          numeric keyword or to a number.
        </div>
        <br />
        <div>
          <code>:</code> is interpreted as the default for that keyword, and <code>!:</code> as its
          inverse. You can also use these operators for any other keyword, and it will try to
          interpret them as logically as possible, though it might default to simply treating{' '}
          {mapListToCodeAnd(['<=', '=', '>='])} as equivalent to <code>:</code> and treating{' '}
          {mapListToCodeAnd(['>', '!=', '<', '!:'])} as equivalent to negating the search term.
        </div>
        <h2>Logic/Conditions</h2>
        <div>
          Although you can use <code>!</code> before a name to get the exact name, you can also use{' '}
          <code>name=</code> instead. Using <code>=</code> also works for all other text components
          of cards, as well as for <code>lore:</code>, which using <code>!</code> doesn't work for.
        </div>
        <br />
        <div>
          Everything from Scryfall's{' '}
          <Link to={'https://scryfall.com/docs/syntax#negating'}>Negating Conditions</Link> section
          applies, except that <code>include:</code> can also be inverted to turn it into{' '}
          <code>exclude:</code>, and vice versa.
        </div>
        <br />
        <div>
          You can use <code>~</code> before a search term to have that search term check against a
          card's related cards.
        </div>
        <br />
        <div>
          You can also use <code>is:</code> or <code>isrelated:</code> with{' '}
          {mapListToCodeOr([
            'draftpartner',
            'token',
            'tokenmaker',
            'meldpart',
            'meldresult',
            'meld',
            'persistent',
          ])}{' '}
          to find cards that are that, and you can use <code>has:</code> or <code>hasrelated:</code>{' '}
          with those terms to find cards that have related cards that match them.
        </div>
        <br />
        <div>
          Everything from Scryfall's{' '}
          <Link to={'https://scryfall.com/docs/syntax#or'}>Using "Or"</Link> and{' '}
          <Link to={'https://scryfall.com/docs/syntax#nesting'}>Nesting Conditions</Link> sections
          also applies.
        </div>
        <br />
        <div>
          When using <code>~</code> on parentheses <code>( )</code>, the search will look for cards
          with related cards that match the entirety of the contents of the parentheses.
        </div>
        <h2>Regular Expressions</h2>
        <div>
          Regex is almost fully implemented. Almost everything from{' '}
          <Link to={'https://scryfall.com/docs/syntax#regex'}>Regular Expressions</Link> works.
        </div>
        <br />
        <div>
          Regex search on Hellfall is heavily based on Scryfall's{' '}
          <Link to={'https://scryfall.com/docs/regular-expressions'}>version</Link> and has the same
          features and restrictions, with two key changes: using <code>~</code> as a placeholder for
          a card referring to itself doesn't work yet, and you can use <code>\smg</code> to match
          generic mana symbols and <code>\sml</code> to match colorless mana symbols.
        </div>
        <br />
        <div>
          You can use regex search for a wider variety of keywords than on Scryfall. In addition to
          all the ones that work on Scryfall, it also works with the{' '}
          {mapListToCodeAnd([
            'manatext:',
            'mt:',
            'id:',
            'lore:',
            'printed:',
            'ruling:',
            'tagnote:',
            'artistnote:',
          ])}{' '}
          keywords, as well as the keywords for parts of the type line.
        </div>
        <h2>Sets and Blocks</h2>
        <div>
          {mapListToCodeAnd(['set:', 'block:', 'group:', 'settype:'])} work. You can also use{' '}
          <code>is:</code> with set types, and the list of available set types is{' '}
          {mapListToCodeAnd(Object.values(SetType))}. <code>cube:</code> is an alias for both{' '}
          <code>set:</code> and <code>settype:</code>.
        </div>
        <br />
        <div>
          You can also use <code>in:</code>, in addition to <code>is:masterpiece</code>,{' '}
          <code>is:rebalanced</code>, <code>is:reprint</code>, and <code>is:unique</code>.
        </div>
        <br />
        <div>
          You can also use <code>st:</code> with a set type (one of{' '}
          {mapListToCodeAnd(Object.values(SetType))}), and you can also use <code>in:</code> with
          set types.
        </div>
        <br />
        <div>
          You can use <code>prints:</code> to compare the number of times a card has been printed,
          or <code>sets:</code> to do the same for the number of sets a card has been in..
        </div>
        <h2>Dates</h2>
        <div>
          Hellfall assigns dates to cards a bit differently than Scryfall does. For cards that go
          through veto polls, their dates are the date of the first version of the card to pass veto
          polls, or the date of the last version, if it was vetoed. This is determined based on the
          date of the corresponding post in <code>#veto-polls</code>. For cards that don't go
          through veto polls, their dates are the date that the first version of the card to be
          accepted was posted in the corresponding submissions channel.
        </div>
        <br />
        <div>
          Most of the stuff from <Link to={'https://scryfall.com/docs/syntax#year'}>Scryfall</Link>{' '}
          works, with the exception of using set codes as a date, since that isn't really helpful
          given how Hellfall assigns dates to cards.
        </div>
        <h2>Legality</h2>
        <div>
          To find cards with a given legality in a given format, use <code>f:</code>,{' '}
          <code>format:</code>, or <code>legal:</code> to find cards that are legal,{' '}
          <code>banned:</code> for banned, or <code>notlegal:</code> for not legal.
        </div>
        <br />
        <div>
          The current supported formats are: <code>constructed</code> (alias <code>standard</code>),{' '}
          <code>4cb</code>, and <code>commander</code>.
        </div>
        <br />
        <div>
          You can use <code>is:commander</code> to find cards that can be your commander and can use{' '}
          <code>is:partner</code> to find cards with partner mechanics, but the other{' '}
          <code>is:</code> search terms from{' '}
          <Link to={'https://scryfall.com/docs/syntax#legality'}>Scryfall</Link> haven't been
          implemented yet.
        </div>
        <h2>Watermarks, Layout, Border, Frame, Foil, & Other</h2>
        <div>The watermark searches from Scryfall work.</div>
        <br />
        <div>
          You can search for{' '}
          <Link
            to={
              'https://github.com/bones-bones/hellfall/blob/main/packages/shared/src/types/Card/values/Layout.ts'
            }
          >
            layouts
          </Link>{' '}
          using <code>is:</code> or <code>layout:</code> to find card layouts, <code>has:</code> or{' '}
          <code>facelayout:</code> to find face layouts, and <code>anylayout:</code> to find both.
          This includes all the layouts that work with{' '}
          <Link to={'https://scryfall.com/docs/syntax#faces'}>Scryfall</Link>.
        </div>
        <br />
        <div>
          You can also use <code>is:default</code> and <code>is:atypical.</code>
        </div>
        <br />
        <div>
          Use the <code>border:</code> keyword to find cards with a{' '}
          {mapListToCodeOr(Object.values(HCBorderColor))} border.
        </div>
        <br />
        <div>
          You can search for{' '}
          <Link
            to={
              'https://github.com/bones-bones/hellfall/blob/main/packages/shared/src/types/Card/values/Frame.ts'
            }
          >
            card frames
          </Link>{' '}
          or{' '}
          <Link
            to={
              'https://github.com/bones-bones/hellfall/blob/main/packages/shared/src/types/Card/values/Frame.ts'
            }
          >
            frame-effects
          </Link>{' '}
          using <code>cardframe:</code> or <code>frameeffect:</code> respectively, or you can search
          for both at once using <code>frame:</code>. This includes all the card frames and frame
          effects that work with <Link to={'https://scryfall.com/docs/syntax#faces'}>Scryfall</Link>
          .
        </div>
        <br />
        <div>
          You can search for <Link to={'https://mtg.wiki/page/Showcase'}>showcase frames</Link>{' '}
          using <code>showcase:</code>. You can also search for a plane to get all showcase frames
          from that plane.
        </div>
        <br />
        <div>
          You can also use the following with <code>is:</code>:{' '}
          {mapListToCodeAnd([
            'fullart',
            'extendedart',
            'verticalart',
            'noart',
            'showcase',
            'etched',
            'borderless',
            'colorshifted',
            'old',
            'new',
            'foil',
            'nonfoil',
          ])}
          .{' '}
        </div>
        <br />
        <div>
          You can use <code>kind:</code> (with {mapListToCodeOr(Object.values(HCKind))}) to search
          for different kinds of cards.
        </div>
        <h2>Display/Sort</h2>
        <div>
          <code>unique:</code>, <code>display:</code>, and <code>prefer:</code> are implemented now,
          but they're a bit basic for now. <code>prefer:</code> currently only takes{' '}
          {mapListToCodeAnd(['newest', 'oldest', 'default', 'typical', 'none', 'exotic'])}, while{' '}
          <code>unique:</code> can't do unique arts yet, and <code>display:full</code> is ok, but
          could be improved, especially on desktop.
        </div>
        <br />
        <div>
          Hellfall treats sort keywords a bit differently from Scryfall in order to allow sorting
          with multiple keywords at once. Because of this, the{' '}
          {mapListToCodeAnd(['sort:', 'order:', 'direction', 'dir:'])} keywords are all
          interchangeable, and can have a sorting term ({mapListToCodeOr(sortTypeList.slice(0, -1))}
          ) and/or a direction term (<code>asc</code> or <code>desc</code>). If you're using both a
          sorting term and a direction term, separate them with a comma and put the sorting term
          first. The search will try to combine them as much as possible, so you don't have to put
          both the sort and the direction in a single term, but it helps.
        </div>
        <br />
        {/* TODO: figure out how to word this better */}
        <div>
          When there are multiple sort keywords, they are applied from left to right, with later
          ones only being used to break ties. Because of this, any that can't have any effect or
          that are duplicates are ignored.
        </div>
        <br />
        <div>
          One important note is that <code>sort:set</code>, <code>sort:setnumber</code>, and
          <code>sort:setaccepted</code> all group sets differently. This is due to a combination of
          historical happenstance and how Hellscube works. In Hellfall, main cubes are broken into
          two parts that have their own accepted order, but since both halves are meant to be played
          together, each main cube has collector numbers ranging from 1 to around 720 across both
          halves. This means that <code>setnumber</code> treats main cubes as a single set. Also,
          before HC6, HCV didn't exist. Almost all the cards in HCV.1-4 were added later and consist
          of cards that were cut from those cubes after being accepted. To preserve accepted order,
          they are sorted with the half that they were cut from when using
          <code>setaccepted</code>. Also, both <code>setnumber</code> and <code>setaccepted</code>
          treat SCL as a single set. You can use <code>ao:</code> to search for accepted orders.
        </div>
        <h2>Miscellaneous</h2>
        <div>
          All the <Link to={'https://scryfall.com/docs/syntax#shortcuts'}>shorthands</Link> that
          work for Scryfall and have any cards in hellscube that match them also work in Hellfall.
        </div>
        <h2>Include/Exclude</h2>
        <div>
          Use <code>include:extras</code> to reveal all cards. You can also use{' '}
          <code>include:extracards</code> to add cards, <code>include:tokens</code> to add tokens,
          or <code>include:veto</code> to add vetoed cards. If you want to exclude cards that{' '}
          <em>aren't</em> extras, use <code>exclude:nonextras</code>.
        </div>
        <br />
        <div>
          By default, the search excludes dropped faces (those that are tokens that exist and
          similar) from searches that check for rules-related text (e.g. power, toughness, mana
          cost, oracle text, etc.), though it includes them for <code>printed:</code>. To include
          dropped faces, use <code>include:dropped</code>.
        </div>
        <h2>Not Implemented Yet</h2>
        <div>
          Everything in Games, Promos, & Spotlights and Languages (except{' '}
          {mapListToCodeAnd(['is:alchemy', 'is:rebalanced'])}){' '}
        </div>
        <h2>Won't Be Implemented</h2>
        <div>
          The following won't be implemented: <code>rarity:, is:funny</code>, all pricing searches
        </div>
      </BigContainer>
    </>
  );
};

const bigContainerE = createStyles({
  display: 'flex',
  justifyContent: 'center',
  backgroundColor: 'lightgrey',
  minHeight: '95vh',
});

const innerContainer = createStyles({
  width: '80vw',
  backgroundColor: 'white',
  padding: '20px',
});
const BigContainer: FC<PropsWithChildren> = ({ children }) => {
  return (
    <Box cs={bigContainerE}>
      <Box cs={innerContainer}>{children}</Box>
    </Box>
  );
};
