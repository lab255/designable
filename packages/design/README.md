# @able.online/design

A parameterised design system for the web and Aluminium. One **kit** of about a dozen parameters decides colour, type, shape, density, depth and motion.

```tsx
import '@able.online/design/styles.css';
import { createKit } from '@able.online/design';
import { Button, DesignProvider } from '@able.online/design/react';

const kit = createKit({ language: 'friendly', purpose: 'product' });

<DesignProvider kit={kit} paint>
  <Button variant="solid">Save changes</Button>
</DesignProvider>
```

Needs React 19.

| Import | Contents |
| --- | --- |
| `@able.online/design` | Kits, tokens and resolved values. Safe on a server. |
| `@able.online/design/react` | The provider and the core components. |
| `@able.online/design/marketing` | Motion primitives and page sections. |
| `@able.online/design/machine` | Machine and equipment components. |
| `@able.online/design/aluminium` | The same kit for a native app. |
| `@able.online/design/styles.css` | All component styles. |
| `@able.online/design/layers.css`, `…/styles/*.css` | The layer order, and one stylesheet per family. |
| `@able.online/design/themes/*.css` | A static theme for each default kit. |

To add it to an app that already has its own styles, Tailwind or another component library, read [Adopting the design system](https://github.com/lab255/designable/blob/main/docs/ADOPTION.md). Changes are in the [changelog](https://github.com/lab255/designable/blob/main/CHANGELOG.md).

MIT licence.
