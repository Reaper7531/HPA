"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ configured, error }: { configured: boolean; error?: string }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error: authError } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/assess` } });
    setMessage(authError ? authError.message : "Your sign in link is on its way. You can close this window.");
    setBusy(false);
  }
  async function google() {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback?next=/assess` } });
  }
  return <main className="auth-page"><section className="auth-panel"><Link className="brand auth-brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><div className="eyebrow"><span className="eyebrow-line"/>A PRACTICE THAT ADDS UP</div><h1>Make room<br/><em>to grow.</em></h1><p className="auth-copy">Sign in to see the shape of your days, and keep building a life that feels like yours.</p>{error && <div className="auth-error">That sign in link expired or could not be verified. Request a new one.</div>}{!configured ? <div className="auth-notice"><strong>Authentication is not configured yet.</strong><span>Add the Supabase URL and publishable key to <code>.env.local</code> to enable sign in. The dashboard demo is still available.</span></div> : <><form className="auth-form" onSubmit={submit}><label htmlFor="email">EMAIL ADDRESS</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/><button className="add-button auth-submit" disabled={busy}>{busy ? "Sending link…" : "Email me a sign in link"}<span>↗</span></button></form><div className="auth-divider"><span/>OR<span/></div><button className="google-button" onClick={google}><span className="google-g">G</span>Continue with Google</button>{message && <p className="auth-message" role="status">{message}</p>}</>}<Link className="demo-link" href="/">Explore the demo <span>↗</span></Link><footer>NO STREAKS TO PROTECT. JUST ROOM TO BEGIN AGAIN.</footer></section></main>;
}
