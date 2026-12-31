'use client';

export { createKit, recolorKit, type KitColors } from '../kit/kit';
export { defineMessages, enMessages } from './messages/catalogue';
export type { MessageCatalogue, MessageNamespace, MessageKey, Strings, Messages } from './messages/catalogue';
export { MessagesProvider, useMessages, type MessagesProviderProps } from './messages/Messages';
export { DensityRegion, DesignContext, DesignProvider, KitStyle, useKit, useKitScope, useScheme, useTokens } from './provider/DesignProvider';
export { OverlayContainer, type OverlayContainerProps } from './provider/OverlayContainer';
export type { DensityRegionProps, DesignContextProps, DesignProviderProps, KitStyleProps } from './provider/DesignProvider';

/** Wrap the app in this so every link and menu item navigates with your router (`navigate`, `useHref`). */
export { RouterProvider } from 'react-aria-components';

export { cx, space } from './shared';
export type { Hue, Size, Space, Status, Tone, Variant } from './shared';

export { Text, Heading } from './text/Text';
export type { HeadingProps, TextProps, TextRole, TextTone } from './text/Text';

export { Stack, Inline, Grid, Container, Divider } from './layout/Layout';
export type { ContainerProps, DividerProps, GridProps, InlineProps, StackProps } from './layout/Layout';

export { Icon } from './icon/Icon';
export type { IconName, IconProps } from './icon/Icon';
export { icons } from './icon/icons';

export { Button, ButtonLink, ButtonSpinner } from './button/Button';
export type { ButtonLinkProps, ButtonProps, ButtonState, LongPressEvent } from './button/Button';
export { ButtonGroup } from './button/ButtonGroup';
export type { ButtonGroupProps } from './button/ButtonGroup';
export { MenuButton } from './button/MenuButton';
export type { MenuButtonProps } from './button/MenuButton';
export { SplitButton } from './button/SplitButton';
export type { SplitButtonProps } from './button/SplitButton';
export { announce } from './live-region/announce';
export { TextMorph } from './text-morph/TextMorph';
export type { TextMorphProps } from './text-morph/TextMorph';

export { FieldDescription, FieldError, FieldLabel } from './field/Field';
export type { FieldLabelProps, FieldProps } from './field/Field';
export { TextField } from './field/TextField';
export type { TextFieldProps } from './field/TextField';

export { Switch } from './switch/Switch';
export type { SwitchProps } from './switch/Switch';

export { Surface } from './surface/Surface';
export type { SurfaceProps } from './surface/Surface';
export * from './texture/Texture';

export * from './forms';
export * from './overlays';
export * from './inputs';
export * from './data';
export type { Typeface } from '../kit/typeface';
