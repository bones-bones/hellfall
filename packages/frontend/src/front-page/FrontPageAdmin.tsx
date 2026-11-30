import { Suspense, useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { createStyles } from '@workday/canvas-kit-styling';
import type { FrontPageConfig } from '@hellfall/shared/utils';
import { useAuth } from '../auth';
import { getAuthApiUrl } from '../auth/getAuthApiUrl';
import { SuspenseLoadingCube } from '../SuspenseLoadingCube';
import {
  createStyledButton,
  createStyledDiv,
  createStyledHeading,
  createStyledSpan,
} from '../styling';
import { FrontPageCards } from './FrontPageCards';
import { adminRemoveFrontPage, fetchAdminFrontPages } from './frontPageApi';

function AdminBody() {
  const { user } = useAuth();
  const [queued, setQueued] = useState<FrontPageConfig[]>([]);
  const [shown, setShown] = useState<FrontPageConfig[]>([]);
  const [removed, setRemoved] = useState<FrontPageConfig[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminFrontPages();
      setQueued(data.queued);
      setShown(data.shown);
      setRemoved(data.removed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Front page admin | Hellfall';
  }, []);

  useEffect(() => {
    if (!user?.isAdmin) {
      setLoading(false);
      return;
    }
    void reload();
  }, [user, reload]);

  if (!user) {
    return (
      <Page>
        <p>
          <Link to="/login">Log in</Link> as an admin to moderate front pages.
        </p>
      </Page>
    );
  }

  if (!user.isAdmin) {
    return (
      <Page>
        <p>Admin role required.</p>
        <Link to="/">Home</Link>
      </Page>
    );
  }

  const onRemove = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await adminRemoveFrontPage(id);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remove failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Page>
      <Heading size="medium">Front page admin</Heading>
      <Nav>
        <Link to="/">Home</Link>
        {' · '}
        <Link to="/themes">Past themes</Link>
      </Nav>
      {error ? <ErrorLine>{error}</ErrorLine> : null}
      {loading ? <p>Loading…</p> : null}

      <SectionTitle size="small">Queued ({queued.length})</SectionTitle>
      {queued.length === 0 && !loading ? <Empty>No queued front pages.</Empty> : null}
      <List>
        {queued.map(fp => (
          <Row key={fp.id}>
            <Suspense fallback={<SuspenseLoadingCube />}>
              <FrontPageCards frontPage={fp} compact />
            </Suspense>
            <RemoveBtn
              type="button"
              disabled={busyId === fp.id}
              onClick={() => void onRemove(fp.id)}
            >
              {busyId === fp.id ? 'Removing…' : 'Remove'}
            </RemoveBtn>
          </Row>
        ))}
      </List>

      <SectionTitle size="small">Recently shown</SectionTitle>
      <List>
        {shown.map(fp => (
          <Row key={fp.id}>
            <Suspense fallback={<SuspenseLoadingCube />}>
              <FrontPageCards frontPage={fp} compact />
            </Suspense>
            <RemoveBtn
              type="button"
              disabled={busyId === fp.id}
              onClick={() => void onRemove(fp.id)}
            >
              {busyId === fp.id ? 'Removing…' : 'Hide / remove'}
            </RemoveBtn>
          </Row>
        ))}
      </List>

      <SectionTitle size="small">Removed</SectionTitle>
      <List>
        {removed.map(fp => (
          <Row key={fp.id}>
            <Meta>
              {fp.theme} · {fp.username} · {fp.updatedAt.slice(0, 10)}
            </Meta>
          </Row>
        ))}
      </List>
    </Page>
  );
}

export function FrontPageAdmin() {
  if (!getAuthApiUrl()) {
    return <Navigate to="/" replace />;
  }
  return (
    <Suspense fallback={<SuspenseLoadingCube />}>
      <AdminBody />
    </Suspense>
  );
}

const pageStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  maxWidth: '900px',
  margin: '0 auto',
  padding: '24px 16px 48px',
  gap: '12px',
});
const Page = createStyledDiv(pageStyles, 'FrontPageAdmin');

const headingStyles = createStyles({ margin: '0' });
const Heading = createStyledHeading(headingStyles, 'FrontPageAdminHeading');
const SectionTitle = createStyledHeading(headingStyles, 'FrontPageAdminSection');

const navStyles = createStyles({ fontSize: '0.95rem' });
const Nav = createStyledDiv(navStyles, 'FrontPageAdminNav');

const errorStyles = createStyles({ color: '#a00' });
const ErrorLine = createStyledSpan(errorStyles, 'FrontPageAdminError');

const emptyStyles = createStyles({ color: '#666' });
const Empty = createStyledSpan(emptyStyles, 'FrontPageAdminEmpty');

const listStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
});
const List = createStyledDiv(listStyles, 'FrontPageAdminList');

const rowStyles = createStyles({
  borderBottom: '1px solid #ddd',
  paddingBottom: '12px',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  alignItems: 'flex-start',
});
const Row = createStyledDiv(rowStyles, 'FrontPageAdminRow');

const metaStyles = createStyles({ color: '#444' });
const Meta = createStyledSpan(metaStyles, 'FrontPageAdminMeta');

const removeStyles = createStyles({
  background: '#fff',
  border: '1px solid #c44',
  color: '#a00',
  padding: '6px 12px',
  cursor: 'pointer',
  '&:disabled': { opacity: 0.5, cursor: 'not-allowed' },
});
const RemoveBtn = createStyledButton(removeStyles, 'FrontPageAdminRemove');
