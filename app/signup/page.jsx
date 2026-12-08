'use client';

import { useState } from 'react';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/hooks.js';
import { AuthShell, AuthForm, Field, Link, inputClass } from '@/components/AuthForm.jsx';

export default function SignupPage() {
  const { data: config } = useFetch(() => api.authConfig());
  const [fields, setFields] = useState({ name: '', email: '', password: '', invite_code: '' });
  const set = (key) => (event) => setFields((current) => ({ ...current, [key]: event.target.value }));

  return (
    <AuthShell
      title="Create your account"
      subtitle="You get your own private workspace — nobody else sees your jobs or resume."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="text-info hover:underline">
            Sign in
          </Link>
          {" · "}
          <Link href="/guide" className="text-info hover:underline">
            How it works
          </Link>
        </>
      }
    >
      <AuthForm
        label="Create account"
        submit={() =>
          api.signup({
            name: fields.name,
            email: fields.email,
            password: fields.password,
            ...(config?.invite_required ? { invite_code: fields.invite_code } : {}),
          })
        }
      >
        <Field label="Your name">
          <input autoComplete="name" required autoFocus value={fields.name} onChange={set('name')} className={inputClass} />
        </Field>
        <Field label="Email">
          <input type="email" autoComplete="email" required value={fields.email} onChange={set('email')} className={inputClass} />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={fields.password}
            onChange={set('password')}
            className={inputClass}
          />
        </Field>
        {config?.invite_required && (
          <Field label="Invite code" hint="Ask the person who runs this site.">
            <input required value={fields.invite_code} onChange={set('invite_code')} className={inputClass} />
          </Field>
        )}
      </AuthForm>
    </AuthShell>
  );
}
