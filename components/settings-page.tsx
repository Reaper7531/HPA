"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/client";

const grades = ["E", "D", "C", "B", "A"];
const gradeValue: Record<string, number> = { E: 10, D: 30, C: 50, B: 70, A: 90 };
const ranges = [{ value: "7d", label: "7 days" }, { value: "14d", label: "14 days" }, { value: "30d", label: "1 month" }, { value: "90d", label: "Quarter" }, { value: "180d", label: "6 months" }, { value: "365d", label: "1 year" }] as const;
export type HistoryRange = (typeof ranges)[number]["value"];
export function SettingsPage({ userId, initialTargets, initialTimezone, initialHistoryRange = "30d", initialWallpaperTheme = "instrument", hasWallpaperKey, existingPartner, local }: { userId?: string; initialTargets: Partial<Record<PillarKey, string>>; initialTimezone: string; initialHistoryRange?: HistoryRange; initialWallpaperTheme?: string; hasWallpaperKey: boolean; existingPartner?: { id: string; email: string | null; accepted: boolean }; local: boolean }) {
  const router = useRouter();
  const [targets, setTargets] = useState(initialTargets);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [historyRange, setHistoryRange] = useState<HistoryRange>(initialHistoryRange);
  const [wallpaperTheme, setWallpaperTheme] = useState(initialWallpaperTheme);
  const [season, setSeason] = useState<PillarKey[]>([]);
  const [key, setKey] = useState("");
  const [hasKey, setHasKey] = useState(hasWallpaperKey);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partner, setPartner] = useState(existingPartner);
  async function saveTargets() {
    if (!userId) { setMessage("Sign in to save settings."); return; }
    const supabase = createClient(); if (!supabase) return;
    const { error } = await supabase.from("profiles").update({ target_grades: targets, timezone, history_range: historyRange, wallpaper_theme: wallpaperTheme }).eq("user_id", userId);
    setMessage(error ? error.message : "Preferences saved.");
  }
  async function startSeason() {
    if (!userId || !season.length) return;
    const supabase = createClient(); if (!supabase) return;
    const start = new Date(); const end = new Date(start); end.setDate(end.getDate() + 90);
    const { error } = await supabase.from("seasons").insert({ user_id: userId, pillars: season, starts_on: start.toISOString().slice(0, 10), ends_on: end.toISOString().slice(0, 10) });
    setMessage(error ? error.message : "Your 90 day season has started.");
  }
  async function generateKey() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/wallpaper-key", { method: "POST" });
    const result = await response.json() as { key?: string; error?: string };
    setBusy(false);
    if (!response.ok || !result.key) { setMessage(result.error ?? "Could not create a key."); return; }
    setKey(`${window.location.origin}/wallpaper?key=${encodeURIComponent(result.key)}`); setHasKey(true); setMessage("Copy this link now. The key itself will not be shown again.");
  }
  async function revokeKey() {
    const response = await fetch("/api/wallpaper-key", { method: "DELETE" });
    if (!response.ok) { setMessage("Could not reset wallpaper key."); return; }
    setKey(""); setHasKey(false); setMessage("Wallpaper access has been reset.");
  }
  async function signOut() { const supabase = createClient(); if (supabase) await supabase.auth.signOut(); router.push("/login"); }
  async function deleteAccount() {
    if (!window.confirm("Delete your account and all associated data? This cannot be undone.")) return;
    const response = await fetch("/api/account", { method: "DELETE" });
    if (!response.ok) { const result = await response.json() as { error?: string }; setMessage(result.error ?? "Could not delete account."); return; }
    router.push("/login");
  }
  async function copyKey() { await navigator.clipboard.writeText(key); setMessage("Wallpaper link copied."); }
  async function invitePartner() {
    setBusy(true); const response = await fetch("/api/partner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: partnerEmail }) });
    const result = await response.json() as { invited?: boolean; id?: string; error?: string }; setBusy(false);
    if (!response.ok) { setMessage(result.error ?? "Could not send partner invitation."); return; }
    setPartner({ id: result.id ?? "", email: partnerEmail, accepted: false }); setPartnerEmail(""); setMessage("Invitation sent.");
  }
  async function removePartner() {
    if (!partner || !partner.id) return;
    const response = await fetch("/api/partner", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: partner.id }) });
    if (!response.ok) { setMessage("Could not remove partner connection."); return; }
    setPartner(undefined); setMessage("Partner connection removed.");
  }
  return <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><Link className="text-action" href="/">← Back to today</Link></header><section className="subpage-content settings-content"><div className="eyebrow"><span className="eyebrow-line"/>MAKE IT YOURS</div><div className="subpage-title-row"><div><h1>Settings.</h1><p className="welcome-copy">A few quiet choices that shape your practice.</p></div></div>
    <section className="settings-section"><div><div className="eyebrow">TARGET SHAPE</div><h2>Where you’d like to grow</h2><p>Targets are a direction to lean toward. They don’t change your scores.</p></div><div className="target-list">{PILLARS.map((pillar) => <label key={pillar.key}><i style={{ background: pillar.color }}/><span>{pillar.name}</span><select aria-label={`${pillar.name} target grade`} value={targets[pillar.key] ?? "C"} onChange={(event) => setTargets((current) => ({ ...current, [pillar.key]: event.target.value }))}>{grades.map((grade) => <option key={grade} value={grade}>{grade} · {gradeValue[grade]}</option>)}</select></label>)}</div><label className="timezone-setting">TIME ZONE<input value={timezone} onChange={(event) => setTimezone(event.target.value)} placeholder="America/New_York"/></label><button className="add-button settings-save" onClick={() => void saveTargets()}>Save preferences ↗</button></section>
    {!local && <section className="settings-section"><div><div className="eyebrow">90 DAY SEASON</div><h2>Choose what gets first attention</h2><p>One or two pillars can come first in suggestions. Scores stay the same.</p></div><div className="season-options">{PILLARS.map((pillar) => <button key={pillar.key} className={season.includes(pillar.key) ? "chosen" : ""} onClick={() => setSeason((current) => current.includes(pillar.key) ? current.filter((item) => item !== pillar.key) : current.length < 2 ? [...current, pillar.key] : [current[1], pillar.key])}><i style={{ background: pillar.color }}/>{pillar.name}</button>)}</div><button className="add-button settings-save" onClick={() => void startSeason()}>Begin season ↗</button></section>}
    <section className="settings-section"><div><div className="eyebrow">HISTORY & WALLPAPER</div><h2>Choose how your chart looks</h2><p>Set a default time span for the lifetime graph and choose a wallpaper palette.</p></div><div className="preference-fields"><label>HISTORY RANGE<select value={historyRange} onChange={(event) => setHistoryRange(event.target.value as HistoryRange)}>{ranges.map((range) => <option key={range.value} value={range.value}>{range.label}</option>)}</select></label><label>WALLPAPER PALETTE<select value={wallpaperTheme} onChange={(event) => setWallpaperTheme(event.target.value)}><option value="instrument">Warm instrument</option><option value="paper">Soft paper</option><option value="forest">Deep forest</option></select></label><Link className="text-action" href="/wallpaper">Preview wallpaper ↗</Link>{key && <div className="generated-key"><input readOnly aria-label="New wallpaper link" value={key}/><button onClick={() => void copyKey()}>Copy link</button></div>}<div className="settings-buttons"><button className="add-button" disabled={busy || local} onClick={() => void generateKey()}>{busy ? "Creating…" : hasKey ? "Reset wallpaper key" : "Create wallpaper key"}</button>{hasKey && !key && <button className="back-action" onClick={() => void revokeKey()}>Revoke access</button>}<button className="back-action" onClick={() => void saveTargets()}>Save preferences</button></div></div></section>
    <section className="settings-section"><div><div className="eyebrow">YOUR DATA</div><h2>Keep a copy or start fresh</h2><p>Export a JSON file or permanently remove your account and its data.</p></div><div className="settings-buttons"><a className="outlined-button" href="/api/export">Export all data ↓</a>{!local && <button className="danger-button" onClick={() => void deleteAccount()}>Delete account</button>}</div></section>
    {!local && <section className="settings-section"><div><div className="eyebrow">ACCOUNT</div><h2>Take a break</h2><p>Sign out on this device. Your practice will be here when you return.</p></div><button className="back-action" onClick={() => void signOut()}>Sign out ↗</button></section>}
    {!local && <section className="settings-section"><div><div className="eyebrow">ACCOUNTABILITY</div><h2>Share a little context</h2><p>Your partner can see your chart only. Task titles and metrics stay private.</p></div><div className="partner-settings">{partner ? <><div className="partner-status"><strong>{partner.email ?? "Partner"}</strong><span>{partner.accepted ? "Connected" : "Invitation pending"}</span></div><button className="back-action" onClick={() => void removePartner()}>Remove connection ↗</button></> : <><input type="email" value={partnerEmail} onChange={(event) => setPartnerEmail(event.target.value)} placeholder="partner@example.com" aria-label="Partner email"/><button className="add-button" disabled={busy || !partnerEmail} onClick={() => void invitePartner()}>{busy ? "Sending…" : "Invite partner ↗"}</button></>}</div></section>}
    {message && <p className="task-notice" role="status">{message}</p>}</section></main>;
}
