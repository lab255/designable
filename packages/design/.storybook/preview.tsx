import type { Decorator, Preview } from '@storybook/react-vite';
import { createKit, LANGUAGES, PURPOSES, type Language, type Purpose, type Scheme } from '../src/index';
import { DesignProvider } from '../src/react/index';
import '../src/styles/index.css';
import './preview.css';

/**
 * Every story renders inside a kit chosen from the toolbar: the two dials,
 * the scheme and the accent. "All six" lays the story out under every
 * combination at once, which is how parameterisation is reviewed.
 */
const withKit: Decorator = (Story, context) => {
  const { language, purpose, scheme, accent, kits, corners, relief, radius } = context.globals as {
    corners: 'round' | 'squircle';
    relief: 'kit' | 'inset' | 'flat' | 'pop';
    radius: string;
    language: Language;
    purpose: Purpose;
    scheme: Scheme | 'kit';
    accent: string;
    kits: 'one' | 'all';
  };
  const fullscreen = context.parameters.layout === 'fullscreen';
  const shape = {
    ...(corners === 'squircle' ? { corners } : {}),
    ...(relief && relief !== 'kit' ? { relief } : {}),
    ...(String(radius ?? 'kit') !== 'kit' && String(radius) !== '' ? { radius: String(radius) === 'pill' ? ('pill' as const) : Number(radius) } : {}),
  };
  const pick = (l: Language, p: Purpose) => createKit({ language: l, purpose: p, ...(accent ? { accent } : {}), ...shape });
  const resolve = (kit: ReturnType<typeof createKit>): Scheme => (scheme === 'kit' ? kit.web.scheme : scheme);

  if (kits === 'all' && !fullscreen) {
    return (
      <div className="sb-matrix">
        {LANGUAGES.flatMap((l) =>
          PURPOSES.map((p) => {
            const kit = pick(l, p);
            return (
              <DesignProvider key={`${l}-${p}`} kit={kit} scheme={resolve(kit)} paint className="sb-cell">
                <div className="sb-cell-name">{l} · {p}</div>
                <Story />
              </DesignProvider>
            );
          }),
        )}
      </div>
    );
  }

  const kit = pick(language, purpose);
  return (
    <DesignProvider kit={kit} scheme={resolve(kit)} paint className={fullscreen ? 'sb-full' : 'sb-single'}>
      <Story />
    </DesignProvider>
  );
};

const preview: Preview = {
  decorators: [withKit],
  globalTypes: {
    language: {
      description: 'Design language',
      toolbar: {
        title: 'Language',
        icon: 'component',
        items: [
          { value: 'technical', title: 'Technical (square)' },
          { value: 'friendly', title: 'Friendly (rounded)' },
        ],
        dynamicTitle: true,
      },
    },
    purpose: {
      description: 'Purpose',
      toolbar: {
        title: 'Purpose',
        icon: 'browser',
        items: [
          { value: 'marketing', title: 'Marketing' },
          { value: 'product', title: 'Product' },
          { value: 'machine', title: 'Machine' },
        ],
        dynamicTitle: true,
      },
    },
    scheme: {
      description: 'Colour scheme',
      toolbar: {
        title: 'Scheme',
        icon: 'mirror',
        items: [
          { value: 'kit', title: 'Kit default' },
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
          { value: 'auto', title: 'System' },
        ],
        dynamicTitle: true,
      },
    },
    accent: {
      description: 'Accent seed',
      toolbar: {
        title: 'Accent',
        icon: 'paintbrush',
        items: [
          { value: '', title: 'Able blue' },
          { value: '#1F9E8F', title: 'Teal' },
          { value: '#E8590C', title: 'Tangerine' },
          { value: '#7C3AED', title: 'Violet' },
          { value: '#B3261E', title: 'Ink red' },
          { value: '#111827', title: 'Graphite' },
        ],
        dynamicTitle: true,
      },
    },
    radius: {
      description: 'Corner radius of a control',
      toolbar: {
        title: 'Radius',
        icon: 'grow',
        items: [
          { value: 'kit', title: 'Radius: kit' },
          { value: '0', title: '0' },
          { value: '4', title: '4' },
          { value: '8', title: '8' },
          { value: '12', title: '12' },
          { value: '16', title: '16' },
          { value: '24', title: '24' },
          { value: 'pill', title: 'Pill' },
        ],
        dynamicTitle: true,
      },
    },
    corners: {
      description: 'Corner geometry',
      toolbar: {
        title: 'Corners',
        icon: 'box',
        items: [
          { value: 'round', title: 'Round corners' },
          { value: 'squircle', title: 'Squircle' },
        ],
        dynamicTitle: true,
      },
    },
    relief: {
      description: 'How controls sit on the surface',
      toolbar: {
        title: 'Relief',
        icon: 'stacked',
        items: [
          { value: 'kit', title: 'Relief: kit' },
          { value: 'inset', title: 'Inset' },
          { value: 'flat', title: 'Flat' },
          { value: 'pop', title: 'Pop' },
        ],
        dynamicTitle: true,
      },
    },
    kits: {
      description: 'Show one kit or all six',
      toolbar: {
        title: 'Kits',
        icon: 'grid',
        items: [
          { value: 'one', title: 'One kit' },
          { value: 'all', title: 'All six' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { language: 'friendly', purpose: 'product', scheme: 'light', accent: '', kits: 'one', radius: 'kit', corners: 'round', relief: 'kit' },
  parameters: {
    layout: 'centered',
    controls: { expanded: true, sort: 'requiredFirst' },
    options: {
      storySort: {
        order: ['Welcome', 'Foundations', 'Components', 'Patterns', 'Marketing', 'Machine', 'Journeys', '*'],
      },
    },
    // React Aria's live region keeps a spoken message for seconds, after the control that named it may be gone.
    a11y: { test: 'error', context: { exclude: ['[data-live-announcer]'] } },
  },
  tags: ['autodocs'],
};

export default preview;
