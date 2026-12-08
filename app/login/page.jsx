'use client';

import { useState } from 'react';
import { api } from '@/lib/api.js';
import { AuthShell, AuthForm, Field, Link, inputClass } from '@/components/AuthForm.jsx';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <AuthShell
      title="Sign in"
      subtitle="Your jobs, resume and applications."
      footer={
        <>
          New here?{' '}
          <Link href="/signup" className="text-info hover:underline">
            Create an account
          </Link>
          {" · "}
          <Link href="/guide" className="text-info hover:underline">
            How it works
          </Link>
        </>
      }
    >
      <AuthForm label="Sign in" submit={() => api.login(email, password)}>
        <Field label="Email">
          <input
            type="email"
            autoComplete="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
          />
        </Field>
      </AuthForm>
    </AuthShell>
  );
}
