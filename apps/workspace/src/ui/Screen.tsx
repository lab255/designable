import { useEffect, type ReactNode } from 'react';
import { Banner, Button, ButtonLink, ErrorState, Icon, PageHeader as Header, PermissionState, type PageHeaderProps } from '@able.online/design/react';
import { useDemo, useScreen, type Screen as ScreenInfo } from '../app/demo';

/** `Page · Section · Product`, per the information-architecture contract. */
export function useTitle(...parts: Array<string | undefined>) {
  const title = [...parts.filter(Boolean), 'Quayside'].join(' · ');
  useEffect(() => {
    document.title = title;
  }, [title]);
}

/** The package's header, without its actions for someone who may not see the page. */
export function PageHeader({ actions, ...rest }: PageHeaderProps) {
  const denied = useDemo() === 'denied';
  return <Header {...rest} actions={denied ? undefined : actions} />;
}

/**
 * The frame every page shares: its header always shows, so people know where
 * they are, and the body is the data or the reason there is none.
 */
export function Screen({ id, what, header, skeleton, grants = 'Maren Visser or another admin', children }: {
  id: string;
  /** What the page shows, as it reads in "We could not load your orders". */
  what: string;
  header: ReactNode;
  skeleton: ReactNode;
  /** Who can give access. */
  grants?: string;
  children: (screen: ScreenInfo) => ReactNode;
}) {
  const screen = useScreen(id);
  return (
    <div className="ws-Page">
      {header}
      {screen.phase === 'loading' && skeleton}
      {screen.phase === 'error' && (
        <ErrorState title={`We could not load ${what}`} action={
          <Button variant="solid" isPending={screen.retrying} onPress={screen.retry} iconStart={<Icon name="retry" />}>Try again</Button>
        }>
          The server took too long to answer. Nothing you have saved is affected.
        </ErrorState>
      )}
      {screen.phase === 'denied' && (
        <PermissionState title={`You do not have access to ${what}`} action={<ButtonLink href="/people?role=admin">See who the admins are</ButtonLink>}>
          Your role is Viewer. {grants} can change it.
        </PermissionState>
      )}
      {screen.phase === 'ready' && children(screen)}
    </div>
  );
}

/** One region failed while the rest of the page works. */
export function RegionError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="ws-RegionError">
      <Banner tone="warning" title={`We could not load ${what}`}>
        The rest of this page is up to date. <Button size="small" variant="link" onPress={onRetry}>Try again</Button>
      </Banner>
    </div>
  );
}
