import { Link, useNavigate } from 'react-router-dom';
import { createStyles } from '@workday/canvas-kit-styling';
import type { FrontPageCardPreview, FrontPageConfig } from '@hellfall/shared/utils';
import { createStyledDiv, createStyledHeading, createStyledSpan } from '../styling';
import { GridEntry } from '../hellfall/display/GridEntry';

function previewForId(
  frontPage: FrontPageConfig,
  id: string,
  index: number
): FrontPageCardPreview | undefined {
  const byIndex = frontPage.cards?.[index];
  if (byIndex && byIndex.id === id) return byIndex;
  return frontPage.cards?.find(card => card.id === id);
}

export function FrontPageCards({
  frontPage,
  compact,
  showTheme = true,
}: {
  frontPage: FrontPageConfig;
  compact?: boolean;
  /** When false, hide the theme title so visitors can guess. Cards stay visible. */
  showTheme?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <Block>
      <ThemeRegion id="front-page-theme" hidden={!showTheme}>
        <ThemeHeading size={compact ? 'small' : 'medium'}>{frontPage.theme}</ThemeHeading>
      </ThemeRegion>
      <Meta>
        by {frontPage.username}
        {frontPage.shownOn ? <> · {frontPage.shownOn}</> : null}
      </Meta>
      <Grid data-compact={compact ? 'true' : 'false'}>
        {frontPage.cardIds.map((id, index) => {
          const card = previewForId(frontPage, id, index);
          if (!card || !card.image) {
            return (
              <Missing key={id}>
                <Link to={`/card/${encodeURIComponent(card?.hcid || id)}`}>
                  {card?.name || 'Unknown card'}
                </Link>
              </Missing>
            );
          }
          return (
            <GridEntry
              key={id}
              id={card.hcid}
              name={card.name}
              url={card.image}
              compact={compact}
              onClick={() => {
                navigate(`/card/${encodeURIComponent(card.hcid)}`);
              }}
            />
          );
        })}
      </Grid>
    </Block>
  );
}

const blockStyles = createStyles({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
});
const Block = createStyledDiv(blockStyles, 'FrontPageCardsBlock');

const themeRegionStyles = createStyles({
  '&[hidden]': {
    display: 'none',
  },
});
const ThemeRegion = createStyledDiv(themeRegionStyles, 'FrontPageThemeRegion');

const themeStyles = createStyles({
  margin: '0',
  textAlign: 'center',
});
const ThemeHeading = createStyledHeading(themeStyles, 'FrontPageTheme');

const metaStyles = createStyles({
  color: '#555',
  fontSize: '0.95rem',
});
const Meta = createStyledSpan(metaStyles, 'FrontPageMeta');

const gridStyles = createStyles({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
  gap: '12px',
  width: '100%',
  maxWidth: '1100px',
  padding: '8px 16px 24px',
  boxSizing: 'border-box',
  '&[data-compact="true"]': {
    gridTemplateColumns: 'repeat(6, minmax(0, 80px))',
    justifyContent: 'center',
    maxWidth: '560px',
    gap: '8px',
    padding: '4px 0 12px',
  },
  '@media (max-width: 900px)': {
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  },
  '@media (max-width: 520px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
});
const Grid = createStyledDiv(gridStyles, 'FrontPageGrid');

const missingStyles = createStyles({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '120px',
  border: '1px dashed #bbb',
  padding: '8px',
  textAlign: 'center',
  fontSize: '0.85rem',
});
const Missing = createStyledDiv(missingStyles, 'FrontPageMissing');
