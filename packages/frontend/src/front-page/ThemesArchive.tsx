import { Suspense, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createStyles } from '@workday/canvas-kit-styling';
import type { FrontPageConfig } from '@hellfall/shared/utils';
import { getAuthApiUrl } from '../auth/getAuthApiUrl';
import { SuspenseLoadingCube } from '../SuspenseLoadingCube';
import { createStyledButton, createStyledDiv, createStyledHeading } from '../styling';
import { FrontPageCards } from './FrontPageCards';
import { ARCHIVE_PAGE_SIZE, fetchFrontPageArchive } from './frontPageApi';

export function ThemesArchive() {
  const [items, setItems] = useState<FrontPageConfig[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(getAuthApiUrl()));
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const load = useCallback(async (before?: string, append = false) => {
    if (!getAuthApiUrl()) {
      setLoading(false);
      setError('Auth API URL is not configured');
      return;
    }
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const next = await fetchFrontPageArchive(before);
      setItems(prev => (append ? [...prev, ...next] : next));
      setHasMore(next.length >= ARCHIVE_PAGE_SIZE);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Past themes | Hellfall';
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const lastShownOn = items.length ? items[items.length - 1].shownOn : null;

  return (
    <Page>
      <Heading size="medium">Past themes</Heading>
      <Nav>
        <Link to="/">Home</Link>
        {' · '}
        <Link to="/search">Search</Link>
        {' · '}
        <Link to="/front-page/submit">Submit a front page</Link>
      </Nav>

      {loading ? (
        <p>Loading…</p>
      ) : error ? (
        <p>{error}</p>
      ) : items.length === 0 ? (
        <p>No past front pages yet.</p>
      ) : (
        <Suspense fallback={<SuspenseLoadingCube />}>
          <List>
            {items.map(fp => (
              <Item key={fp.id}>
                <FrontPageCards frontPage={fp} compact />
              </Item>
            ))}
          </List>
          {hasMore && lastShownOn ? (
            <LoadMore
              type="button"
              disabled={loadingMore}
              onClick={() => void load(lastShownOn, true)}
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </LoadMore>
          ) : null}
        </Suspense>
      )}
    </Page>
  );
}

const pageStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  padding: '24px 16px 48px',
  gap: '16px',
});
const Page = createStyledDiv(pageStyles, 'ThemesArchive');

const headingStyles = createStyles({ margin: '0' });
const Heading = createStyledHeading(headingStyles, 'ThemesArchiveHeading');

const navStyles = createStyles({ fontSize: '0.95rem' });
const Nav = createStyledDiv(navStyles, 'ThemesArchiveNav');

const listStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  gap: '28px',
  width: '100%',
  alignItems: 'center',
});
const List = createStyledDiv(listStyles, 'ThemesArchiveList');

const itemStyles = createStyles({
  width: '100%',
  borderBottom: '1px solid #ddd',
  paddingBottom: '16px',
});
const Item = createStyledDiv(itemStyles, 'ThemesArchiveItem');

const loadMoreStyles = createStyles({
  marginTop: '8px',
});
const LoadMore = createStyledButton(loadMoreStyles, 'ThemesArchiveLoadMore');
