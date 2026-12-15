import { Button, ButtonLink, PageHeader, Text } from '@able.online/design/react';
import { setQuery } from '../app/router';
import { useTitle } from '../ui/Screen';

/** For an address that leads nowhere, and for a record that is gone. */
export function NotFound({ what, back }: { what?: string; back?: { href: string; label: string } }) {
  useTitle('Not found');
  return (
    <div className="ws-Page ws-NotFound">
      <Text as="p" role="overline" tone="secondary">404</Text>
      <PageHeader title={what ? `We could not find ${what}` : 'There is nothing at this address'} />
      <Text tone="secondary">
        {what ? 'It may have been deleted, or the number may be mistyped.' : 'The link may be old, or a letter may be missing. Search finds any page, order or customer.'}
      </Text>
      <div className="ws-Actions">
        <ButtonLink variant="solid" href={back?.href ?? '/'}>{back?.label ?? 'Go to the overview'}</ButtonLink>
        <Button onPress={() => setQuery({ find: '1' }, { replace: true })}>Search</Button>
      </div>
    </div>
  );
}
