import type { Meta, StoryObj } from '@storybook/react-vite';
import { recolorKit } from '../kit/kit';
import { Button } from '../react/button/Button';
import { Checkbox } from '../react/checkbox/Checkbox';
import { Grid, Inline } from '../react/layout/Layout';
import { Link } from '../react/link/Link';
import { DesignProvider, useKit } from '../react/provider/DesignProvider';
import { Text } from '../react/text/Text';
import { ACCENT_MATRIX } from '../tokens/accents.fixture';
import { coolGrey } from './__fixtures__/TexturePage';

const meta = { title: 'Foundations/Canvas and accent' } satisfies Meta;
export default meta;

function Matrix() {
  const base = useKit();
  return (
    <Grid minColumnWidth="13rem" style={{ inlineSize: '100%' }}>
      {ACCENT_MATRIX.map(accent => (
        <DesignProvider key={accent} kit={recolorKit(base, { accent, canvas: coolGrey })} paint scheme="inherit" style={{ padding: 'var(--able-space-lg)' }}>
          <Inline gap="md" justify="between">
            <Text role="footnote" mono>{accent}</Text>
            <Checkbox defaultSelected>Print</Checkbox>
          </Inline>
          <Inline gap="lg" style={{ marginBlockStart: 'var(--able-space-md)' }}>
            <Button variant="solid" style={{ outline: 'var(--able-focus-width) solid var(--able-color-focus-ring)', outlineOffset: 'var(--able-focus-offset)' }}>Save</Button>
            <Link href="#proof">Proof</Link>
          </Inline>
        </DesignProvider>
      ))}
    </Grid>
  );
}

/** The same cool grey canvas in both schemes. Each Save button shows the kit's focus ring. */
export const CoolGrey: StoryObj<typeof meta> = { render: () => <Matrix /> };
