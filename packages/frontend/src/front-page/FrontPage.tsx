import { Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createStyles } from '@workday/canvas-kit-styling';
import type { FrontPageConfig } from '@hellfall/shared/utils';
import { useAuth } from '../auth';
import { getAuthApiUrl } from '../auth/getAuthApiUrl';
import { SuspenseLoadingCube } from '../SuspenseLoadingCube';
import { SearchBar } from '../hellfall/search-controls/SearchBar';
import {
  createStyledButton,
  createStyledDiv,
  createStyledHeading,
  createStyledSpan,
} from '../styling';
import { FrontPageCards } from './FrontPageCards';
import { fetchTodayFrontPage } from './frontPageApi';

export function FrontPage() {
  const { user, loginUrl } = useAuth();
  const [date, setDate] = useState<string>('');
  const [frontPage, setFrontPage] = useState<FrontPageConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(getAuthApiUrl()));
  const [themeVisible, setThemeVisible] = useState(false);

  useEffect(() => {
    document.title = 'Hellfall';
  }, []);

  useEffect(() => {
    if (!getAuthApiUrl()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchTodayFrontPage()
      .then(result => {
        if (cancelled) return;
        setDate(result.date);
        setFrontPage(result.frontPage);
        setError(null);
      })
      .catch(err => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Page>
      <BrandBlock>
        <BrandHeading size="large">{"it's hellfall"}</BrandHeading>
        <Tagline>Hellscube card search</Tagline>
      </BrandBlock>

      <SearchBar />

      <Links>
        <Link to="/advanced">Advanced Search</Link>
        {' · '}
        <Link to="/syntax">Syntax</Link>
        {' · '}
        <Link to="/themes">Past themes</Link>
        {' · '}
        {user ? (
          <Link to="/front-page/submit">Submit a front page</Link>
        ) : loginUrl ? (
          <a href={loginUrl}>Log in to submit</a>
        ) : (
          <Link to="/login">Log in to submit</Link>
        )}
        {user?.isAdmin ? (
          <>
            {' · '}
            <Link to="/front-page/admin">Front page admin</Link>
          </>
        ) : null}
      </Links>

      <Featured>
        {loading ? (
          <Status>Loading today’s front page…</Status>
        ) : error ? (
          <Status>{error}</Status>
        ) : frontPage ? (
          <Suspense fallback={<SuspenseLoadingCube />}>
            {themeVisible ? (
              <HideThemeBtn
                type="button"
                aria-expanded={true}
                aria-controls="front-page-theme"
                onClick={() => setThemeVisible(false)}
              >
                Hide theme
              </HideThemeBtn>
            ) : (
              <ShowThemeBtn
                type="button"
                aria-expanded={false}
                aria-controls="front-page-theme"
                onClick={() => setThemeVisible(true)}
              >
                Show theme
              </ShowThemeBtn>
            )}
            <FrontPageCards frontPage={frontPage} showTheme={themeVisible} />
            {date ? <Status>Featured {date}</Status> : null}
          </Suspense>
        ) : (
          <Status>
            No front page queued for today.
            {user ? (
              <>
                {' '}
                <Link to="/front-page/submit">Submit one</Link>
              </>
            ) : null}
          </Status>
        )}
      </Featured>
    </Page>
  );
}

const pageStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  padding: '24px 16px 48px',
  gap: '20px',
});
const Page = createStyledDiv(pageStyles, 'FrontPage');

const brandStyles = createStyles({
  textAlign: 'center',
});
const BrandBlock = createStyledDiv(brandStyles, 'FrontPageBrand');

const brandHeadingStyles = createStyles({
  margin: '0',
  color: '#6b3fa0',
});
const BrandHeading = createStyledHeading(brandHeadingStyles, 'FrontPageBrandHeading');

const taglineStyles = createStyles({
  marginTop: '4px',
  color: '#444',
});
const Tagline = createStyledSpan(taglineStyles, 'FrontPageTagline');

const linksStyles = createStyles({
  textAlign: 'center',
  fontSize: '0.95rem',
});
const Links = createStyledDiv(linksStyles, 'FrontPageLinks');

const featuredStyles = createStyles({
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  marginTop: '12px',
});
const Featured = createStyledDiv(featuredStyles, 'FrontPageFeatured');

const statusStyles = createStyles({
  color: '#555',
  textAlign: 'center',
  padding: '12px',
});
const Status = createStyledSpan(statusStyles, 'FrontPageStatus');

const showThemeStyles = createStyles({
  backgroundColor: '#C690FF',
  border: '1px solid #9b6ad0',
  color: '#1a1a1a',
  padding: '8px 16px',
  cursor: 'pointer',
  fontSize: '1rem',
  marginBottom: '8px',
});
const ShowThemeBtn = createStyledButton(showThemeStyles, 'FrontPageShowTheme');

const hideThemeStyles = createStyles({
  background: '#fff',
  border: '1px solid #ccc',
  color: '#333',
  padding: '6px 12px',
  cursor: 'pointer',
  fontSize: '0.9rem',
  marginBottom: '8px',
});
const HideThemeBtn = createStyledButton(hideThemeStyles, 'FrontPageHideTheme');
