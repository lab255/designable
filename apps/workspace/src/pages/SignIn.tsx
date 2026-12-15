import { useState } from 'react';
import { Banner, Button, Form, Heading, Link, PasswordField, Text, TextField } from '@able.online/design/react';
import { focusWhenDrawn } from '../app/focus';
import { navigate, useQueryParam } from '../app/router';
import { useDemo } from '../app/demo';
import { useTitle } from '../ui/Screen';

export function SignInPage() {
  useTitle('Sign in');
  const [way, setWay] = useQueryParam('way', 'password');
  const demo = useDemo();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <main className="ws-SignIn" id="main">
      <div className="ws-SignIn-card">
        <svg className="ws-Mark" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2.5 7h19M6 7v13M12 7v13M18 7v13M2.5 3.5h19" /></svg>
        <Heading level={1} role="title1">{sent ? 'Check your email' : 'Sign in to Quayside'}</Heading>
        {sent ? (
          <>
            <Text tone="secondary" role="body" as="p" aria-live="polite">We sent a link to {email}. It works once, for the next 15 minutes.</Text>
            <div className="ws-Actions"><Button variant="solid" onPress={() => navigate('/')}>Open the link (sample)</Button><Button onPress={() => setSent(false)}>Use another address</Button></div>
          </>
        ) : (
          <Form onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setWrong(false);
            await new Promise((resolve) => setTimeout(resolve, 500));
            setBusy(false);
            if (way === 'link') { setSent(true); return; }
            if (password.length < 8 || demo === 'save-fails') {
              setWrong(true);
              focusWhenDrawn(() => document.querySelector<HTMLInputElement>('[name=password]'));
              return;
            }
            navigate('/');
          }}>
            {wrong && <Banner tone="danger" title="That did not work">The email address or the password is wrong. Check both, or get a link by email.</Banner>}
            <TextField label="Email address" name="email" type="email" autoComplete="username" isRequired value={email} onChange={setEmail} errorMessage="Enter your email address, like name@marlowpike.example." />
            {way === 'password' && <PasswordField label="Password" name="password" isRequired value={password} onChange={setPassword} errorMessage="Enter your password." description="Sample: any password of 8 characters or more." />}
            <Button type="submit" variant="solid" size="large" fullWidth isPending={busy}>{way === 'link' ? 'Email me a link' : 'Sign in'}</Button>
            <Button variant="ghost" fullWidth onPress={() => { setWrong(false); setWay(way === 'link' ? 'password' : 'link'); }}>{way === 'link' ? 'Use a password instead' : 'Email me a link instead'}</Button>
          </Form>
        )}
        <Text role="callout" tone="secondary">New to Quayside? <Link href="/welcome">Set up a workspace</Link></Text>
      </div>
    </main>
  );
}
