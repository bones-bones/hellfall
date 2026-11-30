import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAtomValue } from 'jotai';
import { FormField } from '@workday/canvas-kit-react/form-field';
import { createStyles } from '@workday/canvas-kit-styling';
import {
  FRONT_PAGE_CARD_COUNT,
  FRONT_PAGE_THEME_MAX_LEN,
  type FrontPageConfig,
  CardMap,
  fixName,
} from '@hellfall/shared/utils';
import type { HCCard } from '@hellfall/shared/types';
import { useAuth } from '../auth';
import { getAuthApiUrl } from '../auth/getAuthApiUrl';
import { SuspenseLoadingCube } from '../SuspenseLoadingCube';
import { cardsAtom } from '../hellfall/atoms/cardsAtom';
import {
  createStyledButton,
  createStyledDiv,
  createStyledHeading,
  createStyledInput,
  createStyledLabel,
  createStyledSpan,
  createStyledImg,
} from '../styling';
import { cardImageUrl } from './cardDisplay';
import { deleteMyFrontPage, fetchMyFrontPage, saveMyFrontPage } from './frontPageApi';

const SEARCH_LIMIT = 10;

function searchCatalog(cards: CardMap, query: string, excludeIds: Set<string>): HCCard.Any[] {
  const q = fixName(query.trim());
  if (q.length < 2) return [];
  const results: HCCard.Any[] = [];
  const seen = new Set<string>();
  const exact = cards.getFromName(q);
  if (exact && !excludeIds.has(exact.id)) {
    results.push(exact);
    seen.add(exact.id);
  }
  for (const name of cards.names()) {
    if (!name.includes(q)) continue;
    const card = cards.getFromName(name);
    if (!card || excludeIds.has(card.id) || seen.has(card.id)) continue;
    results.push(card);
    seen.add(card.id);
    if (results.length >= SEARCH_LIMIT) break;
  }
  return results;
}

function SubmitForm() {
  const { user, loginUrl } = useAuth();
  const cards = useAtomValue(cardsAtom);
  const [theme, setTheme] = useState('');
  const [slotIds, setSlotIds] = useState<(string | null)[]>(() =>
    Array.from({ length: FRONT_PAGE_CARD_COUNT }, () => null)
  );
  const [activeSlot, setActiveSlot] = useState(0);
  const [query, setQuery] = useState('');
  const [queued, setQueued] = useState<FrontPageConfig | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hadQueuedOnLoad, setHadQueuedOnLoad] = useState(false);

  useEffect(() => {
    document.title = 'Submit a front page | Hellfall';
  }, []);

  useEffect(() => {
    if (!user || !getAuthApiUrl()) {
      setLoaded(true);
      return;
    }
    let cancelled = false;
    fetchMyFrontPage()
      .then(result => {
        if (cancelled) return;
        setQueued(result.queued);
        setHadQueuedOnLoad(Boolean(result.queued));
        if (result.queued) {
          setTheme(result.queued.theme);
          const ids = [...result.queued.cardIds];
          while (ids.length < FRONT_PAGE_CARD_COUNT) ids.push('');
          setSlotIds(ids.slice(0, FRONT_PAGE_CARD_COUNT).map(id => id || null));
        }
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load');
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const excludeIds = useMemo(
    () => new Set(slotIds.filter((id): id is string => Boolean(id))),
    [slotIds]
  );
  const matches = useMemo(
    () => searchCatalog(cards, query, excludeIds),
    [cards, query, excludeIds]
  );

  if (!user) {
    return (
      <Page>
        <Heading size="medium">Submit a front page</Heading>
        <p>
          Discord guild members can submit a theme and six cards.
          {loginUrl ? (
            <>
              {' '}
              <a href={loginUrl}>Log in</a>
            </>
          ) : (
            <>
              {' '}
              <Link to="/login">Log in</Link>
            </>
          )}
        </p>
      </Page>
    );
  }

  if (!loaded) {
    return (
      <Page>
        <p>Loading…</p>
      </Page>
    );
  }

  const filled = slotIds.every(Boolean);
  const canSave =
    theme.trim().length > 0 && theme.trim().length <= FRONT_PAGE_THEME_MAX_LEN && filled && !busy;

  const pickCard = (card: HCCard.Any) => {
    setSlotIds(prev => {
      const next = [...prev];
      next[activeSlot] = card.id;
      return next;
    });
    setQuery('');
    setActiveSlot(prev => Math.min(prev + 1, FRONT_PAGE_CARD_COUNT - 1));
  };

  const clearSlot = (index: number) => {
    setSlotIds(prev => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
    setActiveSlot(index);
  };

  const onSave = async () => {
    if (!canSave) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const saved = await saveMyFrontPage(
        theme.trim(),
        slotIds.filter((id): id is string => Boolean(id))
      );
      setQueued(saved);
      setStatus(
        hadQueuedOnLoad || queued
          ? 'Replaced your queued front page.'
          : 'Queued for the daily rotation.'
      );
      setHadQueuedOnLoad(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteMyFrontPage();
      setQueued(null);
      setHadQueuedOnLoad(false);
      setTheme('');
      setSlotIds(Array.from({ length: FRONT_PAGE_CARD_COUNT }, () => null));
      setStatus('Removed your queued front page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <Heading size="medium">Submit a front page</Heading>
      <Nav>
        <Link to="/">Home</Link>
        {' · '}
        <Link to="/themes">Past themes</Link>
      </Nav>
      <Help>
        Pick a theme and six cards. Submissions go straight into the daily queue. You may have one
        queued config at a time (saving replaces it). After yours is shown, you can submit again.
      </Help>
      {queued ? (
        <StatusLine>
          You currently have a queued front page (“{queued.theme}”). Saving will replace it.
        </StatusLine>
      ) : (
        <StatusLine>No queued front page — you can submit one.</StatusLine>
      )}

      <FormField orientation="vertical">
        <FieldLabel htmlFor="frontpage-theme">Theme</FieldLabel>
        <ThemeInput
          id="frontpage-theme"
          value={theme}
          maxLength={FRONT_PAGE_THEME_MAX_LEN}
          onChange={e => setTheme(e.target.value)}
          placeholder="e.g. Bad Dogs of Hellscube"
        />
      </FormField>

      <Slots>
        {slotIds.map((id, index) => {
          const card = id ? cards.get(id) : null;
          return (
            <Slot
              key={index}
              role="button"
              tabIndex={0}
              data-active={activeSlot === index ? 'true' : 'false'}
              onClick={() => setActiveSlot(index)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveSlot(index);
                }
              }}
            >
              {card ? (
                <>
                  <SlotImg src={cardImageUrl(card)} alt={card.name} />
                  <SlotName>{card.name}</SlotName>
                  <ClearBtn
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      clearSlot(index);
                    }}
                  >
                    clear
                  </ClearBtn>
                </>
              ) : (
                <SlotName>Slot {index + 1} — click, then search</SlotName>
              )}
            </Slot>
          );
        })}
      </Slots>

      <FormField orientation="vertical">
        <FieldLabel htmlFor="frontpage-card-search">
          Search cards for slot {activeSlot + 1}
        </FieldLabel>
        <ThemeInput
          id="frontpage-card-search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Card name…"
        />
      </FormField>
      {matches.length > 0 ? (
        <MatchList>
          {matches.map(card => (
            <MatchItem key={card.id} type="button" onClick={() => pickCard(card)}>
              {card.name}
            </MatchItem>
          ))}
        </MatchList>
      ) : null}

      <Actions>
        <PrimaryBtn type="button" disabled={!canSave} onClick={() => void onSave()}>
          {busy ? 'Saving…' : queued ? 'Replace queued front page' : 'Queue front page'}
        </PrimaryBtn>
        {queued ? (
          <SecondaryBtn type="button" disabled={busy} onClick={() => void onDelete()}>
            Remove queued
          </SecondaryBtn>
        ) : null}
      </Actions>
      {status ? <StatusLine>{status}</StatusLine> : null}
      {error ? <ErrorLine>{error}</ErrorLine> : null}
    </Page>
  );
}

export function FrontPageSubmit() {
  if (!getAuthApiUrl()) {
    return <Navigate to="/" replace />;
  }
  return (
    <Suspense fallback={<SuspenseLoadingCube />}>
      <SubmitForm />
    </Suspense>
  );
}

const pageStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  maxWidth: '720px',
  margin: '0 auto',
  padding: '24px 16px 48px',
  gap: '12px',
});
const Page = createStyledDiv(pageStyles, 'FrontPageSubmit');

const headingStyles = createStyles({ margin: '0' });
const Heading = createStyledHeading(headingStyles, 'FrontPageSubmitHeading');

const navStyles = createStyles({ fontSize: '0.95rem' });
const Nav = createStyledDiv(navStyles, 'FrontPageSubmitNav');

const helpStyles = createStyles({ color: '#444', fontSize: '0.95rem' });
const Help = createStyledSpan(helpStyles, 'FrontPageSubmitHelp');

const statusStyles = createStyles({ color: '#333' });
const StatusLine = createStyledSpan(statusStyles, 'FrontPageSubmitStatus');

const errorStyles = createStyles({ color: '#a00' });
const ErrorLine = createStyledSpan(errorStyles, 'FrontPageSubmitError');

const inputStyles = createStyles({ width: '100%', maxWidth: '480px' });
const ThemeInput = createStyledInput(inputStyles, 'FrontPageSubmitInput');

const slotsStyles = createStyles({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: '10px',
});
const Slots = createStyledDiv(slotsStyles, 'FrontPageSubmitSlots');

const slotStyles = createStyles({
  border: '1px solid #ccc',
  background: '#fafafa',
  padding: '8px',
  minHeight: '140px',
  cursor: 'pointer',
  textAlign: 'left',
  '&[data-active="true"]': {
    borderColor: '#C690FF',
    boxShadow: '0 0 0 2px rgba(198, 144, 255, 0.35)',
  },
});
const Slot = createStyledDiv(slotStyles, 'FrontPageSubmitSlot');

const slotImgStyles = createStyles({
  width: '100%',
  height: 'auto',
  display: 'block',
  marginBottom: '6px',
});
const SlotImg = createStyledImg(slotImgStyles, 'FrontPageSubmitSlotImg');

const fieldLabelStyles = createStyles({
  display: 'block',
  marginBottom: '4px',
  fontWeight: 600,
});
const FieldLabel = createStyledLabel(fieldLabelStyles, 'FrontPageSubmitLabel');

const slotNameStyles = createStyles({ fontSize: '0.85rem', display: 'block' });
const SlotName = createStyledSpan(slotNameStyles, 'FrontPageSubmitSlotName');

const clearStyles = createStyles({
  marginTop: '4px',
  fontSize: '0.8rem',
  background: 'transparent',
  border: 'none',
  color: '#666',
  cursor: 'pointer',
  textDecoration: 'underline',
  padding: 0,
});
const ClearBtn = createStyledButton(clearStyles, 'FrontPageSubmitClear');

const matchListStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  maxWidth: '480px',
});
const MatchList = createStyledDiv(matchListStyles, 'FrontPageSubmitMatches');

const matchItemStyles = createStyles({
  textAlign: 'left',
  padding: '6px 8px',
  border: '1px solid #ddd',
  background: '#fff',
  cursor: 'pointer',
});
const MatchItem = createStyledButton(matchItemStyles, 'FrontPageSubmitMatch');

const actionsStyles = createStyles({
  display: 'flex',
  gap: '12px',
  flexWrap: 'wrap',
  marginTop: '8px',
});
const Actions = createStyledDiv(actionsStyles, 'FrontPageSubmitActions');

const primaryStyles = createStyles({
  backgroundColor: '#C690FF',
  border: '1px solid #9b6ad0',
  color: '#1a1a1a',
  padding: '8px 14px',
  cursor: 'pointer',
  '&:disabled': { opacity: 0.5, cursor: 'not-allowed' },
});
const PrimaryBtn = createStyledButton(primaryStyles, 'FrontPageSubmitPrimary');

const secondaryStyles = createStyles({
  background: '#fff',
  border: '1px solid #ccc',
  padding: '8px 14px',
  cursor: 'pointer',
  '&:disabled': { opacity: 0.5, cursor: 'not-allowed' },
});
const SecondaryBtn = createStyledButton(secondaryStyles, 'FrontPageSubmitSecondary');
