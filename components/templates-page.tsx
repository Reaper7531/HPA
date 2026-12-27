"use client";

import { useState } from "react";
import Link from "next/link";
import { QUEST_TEMPLATES } from "@/lib/templates";
import { PILLAR_BY_KEY } from "@/lib/pillars";

export function TemplatesPage({ local }: { local: boolean }) {
  const [added, setAdded] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  async function add(id: string) {
    if (local) { setAdded((current) => [...current, id]); setMessage("Template saved as a demo selection. Sign in to add it to your list."); return; }
    const response = await fetch("/api/template", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { setMessage(result.error ?? "Could not add this quest."); return; }
    setAdded((current) => [...current, id]); setMessage("Added to your tasks.");
  }
  return <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><Link className="text-action" href="/">← Back to today</Link></header><section className="subpage-content"><div className="eyebrow"><span className="eyebrow-line"/>A PLACE TO BEGIN</div><div className="subpage-title-row"><div><h1>Quest templates.</h1><p className="welcome-copy">Small starting points for things that matter.</p></div></div>{message && <p className="task-notice" role="status">{message}</p>}<div className="template-list">{QUEST_TEMPLATES.map((item, index) => <article className="template-row" key={item.id}><span className="template-number">0{index + 1}</span><div className="template-main"><span className="task-tag"><i style={{ background: PILLAR_BY_KEY[item.pillar].color }}/>{PILLAR_BY_KEY[item.pillar].name}</span><h2>{item.title}</h2><p>{item.description}</p><small>First step · {item.firstStep}</small></div><div className="template-side"><span>IMPACT {item.impact}/5</span><button className="text-action" disabled={added.includes(item.id)} onClick={() => void add(item.id)}>{added.includes(item.id) ? "Added ✓" : "Add quest ↗"}</button></div></article>)}</div></section></main>;
}
