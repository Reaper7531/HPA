"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/client";

export function AssessmentForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<Record<PillarKey, number>>({ health: 50, body: 50, intelligence: 50, focus: 50, relationships: 50, wealth: 50 });
  const [saving, setSaving] = useState(false);
  const pillar = PILLARS[index];
  async function next() {
    if (index < PILLARS.length - 1) { setIndex((value) => value + 1); return; }
    const supabase = createClient();
    if (!supabase) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").upsert({ user_id: userId, assessment_scores: scores, assessment_at: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onConflict: "user_id" });
    setSaving(false);
    if (!error) router.push("/");
  }
  return <main className="assessment-page"><div className="assessment-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><span>STARTING POINT <b>· {index + 1} OF 6</b></span></div><section className="assessment-body"><div className="eyebrow"><span className="eyebrow-line"/>YOUR STARTING POINT</div><div className="assessment-progress">{PILLARS.map((item, itemIndex) => <span key={item.key} className={itemIndex <= index ? "filled" : ""} style={itemIndex <= index ? { backgroundColor: item.color } : undefined}/>)}</div><div className="assessment-kicker">PILLAR 0{index + 1}</div><h1>How are things<br/><em>with {pillar.name.toLowerCase()}?</em></h1><p className="assessment-copy">There’s no right score. Use your own sense of how this part of life feels today.</p><div className="rating-display"><strong>{scores[pillar.key]}</strong><span>/ 100</span></div><label className="sr-only" htmlFor="pillar-score">Rate {pillar.name} from 0 to 100</label><input id="pillar-score" className="score-slider" type="range" min="0" max="100" step="1" value={scores[pillar.key]} style={{ accentColor: pillar.color }} onChange={(event) => setScores((current) => ({ ...current, [pillar.key]: Number(event.target.value) }))}/><div className="slider-hints"><span>NEEDS CARE</span><span>FEELS STRONG</span></div><div className="assessment-areas">{pillar.areas.map((area) => <span key={area}>{area}</span>)}</div><div className="assessment-actions"><button className="back-action" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>← Back</button><button className="add-button assessment-next" disabled={saving} onClick={next}>{saving ? "Saving…" : index === 5 ? "See your starting shape" : "Next pillar"}<span>↗</span></button></div></section><footer className="assessment-footer">A SNAPSHOT, NOT A SCORECARD.</footer></main>;
}
