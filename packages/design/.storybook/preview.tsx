import type { Decorator, Preview } from '@storybook/react-vite';
import { createKit, LANGUAGES, PURPOSES, type AbleKit, type Typeface, type Language, type Purpose, type Scheme } from '../src/index';
import { DesignProvider } from '../src/react/index';
import '../src/styles/index.css';
import './preview.css';
import { KitPreviewContext } from '../src/react/provider/DesignProvider';
import { typeCss, typeFamilies } from './able-type';

// Storybook's preview page sets <base target="_parent">, so a link inside a
// story, even one to a heading on the same page, would replace the page
// around it (the manager, or the whole review board). Stories keep their
// links to themselves.
if (typeof document !== 'undefined') document.querySelector('base[target="_parent"]')?.setAttribute('target', '_self');

// On the review board many stories sit in one scrolling page. A story that
// focuses something (a play function, autofocus, a dialog opening) would make
// the browser scroll the board to that tile. Focus still moves; the board
// does not.
if (typeof window !== 'undefined' && window.parent !== window && new URLSearchParams(location.search).has('board')) {
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options) { focus.call(this, { ...options, preventScroll: true }); };
  const svgFocus = SVGElement.prototype.focus;
  SVGElement.prototype.focus = function (options) { svgFocus.call(this, { ...options, preventScroll: true }); };
  const into = Element.prototype.scrollIntoView;
  // scrollIntoView also walks up into the board: keep it inside this frame.
  Element.prototype.scrollIntoView = function (arg) {
    const top = window.parent.document.scrollingElement?.scrollTop;
    const boxes = [...window.parent.document.querySelectorAll('*')].filter((el) => el.scrollHeight > el.clientHeight).map((el) => [el, el.scrollTop] as const);
    into.call(this, arg as ScrollIntoViewOptions);
    for (const [el, y] of boxes) el.scrollTop = y;
    if (top != null && window.parent.document.scrollingElement) window.parent.document.scrollingElement.scrollTop = top;
  };
  // Following a link to a heading in the story scrolls the frames around it
  // too. Scroll the story alone.
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    const id = link ? decodeURIComponent(link.hash.slice(1)) : '';
    const heading = id ? document.getElementById(id) : null;
    if (event.defaultPrevented || !heading) return;
    event.preventDefault();
    history.replaceState(history.state, '', `#${encodeURIComponent(id)}`);
    const margin = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
    window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - margin });
  });
}

/**
 * Every story renders inside a kit chosen from the toolbar: the two dials,
 * the scheme and the accent. "All six" lays the story out under every
 * combination at once, which is how parameterisation is reviewed.
 */
const withKit: Decorator = (Story, context) => {
  const { language, purpose, scheme, accent, kits, corners, relief, radius, press, spinner, fonts } = context.globals as {
    fonts: Typeface;
    press: 'kit' | 'none' | 'subtle' | 'firm' | 'exaggerated';
    spinner: 'kit' | 'ring' | 'dots' | 'slashes';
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
    ...(press && press !== 'kit' ? { press } : {}),
    ...(spinner && spinner !== 'kit' ? { spinner } : {}),
    ...(String(radius ?? 'kit') !== 'kit' && String(radius) !== '' ? { radius: String(radius) === 'pill' ? ('pill' as const) : Number(radius) } : {}),
  };
  const pick = (l: Language, p: Purpose) => createKit({ language: l, purpose: p, typeface: fonts, ...(accent ? { accent } : {}), ...shape });
  const resolve = (kit: ReturnType<typeof createKit>): Scheme => (scheme === 'kit' ? kit.web.scheme : scheme);

  // Some stories bring a whole kit of their own. Keep its other settings,
  // and let specimens that explicitly select a face keep that choice.
  const preview = (kit: AbleKit) => {
    if (kit.web.typeface) return kit;
    const { web } = createKit({ language: kit.language, purpose: kit.purpose, typeface: fonts });
    return { ...kit, web: {
      ...kit.web, typeface: fonts, fonts: { ...web.fonts, mono: kit.web.fonts.mono },
      display: { ...kit.web.display, tracking: web.display.tracking },
    } };
  };
  const story = fonts && fonts !== 'system'
    ? <KitPreviewContext.Provider value={preview}><Story /></KitPreviewContext.Provider>
    : <Story />;

  if (kits === 'all' && !fullscreen) {
    return (
      <div className="sb-matrix">
        {LANGUAGES.flatMap((l) =>
          PURPOSES.map((p) => {
            const kit = pick(l, p);
            return (
              <DesignProvider key={`${l}-${p}`} kit={kit} scheme={resolve(kit)} paint className="sb-cell">
                <div className="sb-cell-name">{l} · {p}</div>
                {story}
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
      {story}
    </DesignProvider>
  );
};

// A late swap changes control widths even with font-display: block. Let the
// preview own loading and wait for just the faces this story will use.
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = typeCss;
  document.head.append(style);
}

const preview: Preview = {
  loaders: [async ({ globals, parameters }) => {
    const font = globals.fonts as Typeface;
    const faces = parameters.specimen === 'all' ? Object.values(typeFamilies)
      : font && font !== 'system' && typeFamilies[font] ? [typeFamilies[font]]
      : parameters.specimen ? [typeFamilies.able] : [];
    await Promise.all(faces.flatMap(family => [`16px "${family}"`, `italic 16px "${family}"`]).map(face => document.fonts.load(face)));
    return {};
  }],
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
    press: {
      description: 'How much a control gives when pressed',
      toolbar: {
        title: 'Press',
        icon: 'button',
        items: [
          { value: 'kit', title: 'Press: kit' },
          { value: 'none', title: 'Press: none' },
          { value: 'subtle', title: 'Press: subtle' },
          { value: 'firm', title: 'Press: firm' },
          { value: 'exaggerated', title: 'Press: exaggerated' },
        ],
        dynamicTitle: true,
      },
    },
    spinner: {
      description: 'How busy indicators are drawn',
      toolbar: {
        title: 'Spinner',
        icon: 'sync',
        items: [
          { value: 'kit', title: 'Spinner: kit' },
          { value: 'ring', title: 'Ring' },
          { value: 'dots', title: 'Dots' },
          { value: 'slashes', title: 'Slashes' },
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
    fonts: {
      description: 'Typeface',
      toolbar: {
        title: 'Typeface',
        icon: 'paragraph' as const,
        items: [
          { value: 'system', title: 'System fonts' },
          { value: 'able', title: 'Able' },
          { value: 'able-luxe', title: 'Able Luxe' },
          { value: 'able-technical', title: 'Able Technical' },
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
  initialGlobals: { language: 'friendly', purpose: 'product', scheme: 'light', accent: '', kits: 'one', radius: 'kit', corners: 'round', relief: 'kit', press: 'kit', spinner: 'kit', fonts: 'system' },
  parameters: {
    layout: 'centered',
    controls: { expanded: true, sort: 'requiredFirst' },
    options: {
      storySort: {
        order: ['Welcome', 'Foundations', 'Typography', 'Components', 'Patterns', 'Marketing', 'Machine', 'Agent', 'Journeys', '*'],
      },
    },
    // React Aria's live region keeps a spoken message for seconds, after the control that named it may be gone.
    a11y: { test: 'error', context: { exclude: ['[data-live-announcer]'] } },
  },
  tags: ['autodocs'],
};

export default preview;
