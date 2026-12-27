"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function MetricChart({ metrics }: { metrics: Array<{ name: string; value: number; measured_on: string }> }) {
  const firstName = metrics[0]?.name;
  const data = metrics.filter((item) => item.name === firstName).slice().sort((a, b) => a.measured_on.localeCompare(b.measured_on)).map((item) => ({ date: item.measured_on.slice(5), value: item.value }));
  if (data.length < 2) return null;
  return <div className="metric-chart" aria-label={`${firstName} trend`}><ResponsiveContainer width="100%" height={155}><LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -20 }}><XAxis dataKey="date" tick={{ fill: "#9a9284", fontSize: 9 }} axisLine={{ stroke: "#34312b" }} tickLine={false}/><YAxis tick={{ fill: "#9a9284", fontSize: 9 }} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{ background: "#1b1a17", border: "1px solid #34312b", color: "#ede6d8", fontSize: 10 }} labelStyle={{ color: "#9a9284" }}/><Line type="monotone" dataKey="value" stroke="#f06a4b" strokeWidth={2} dot={{ r: 2, fill: "#f06a4b", strokeWidth: 0 }} activeDot={{ r: 4 }}/></LineChart></ResponsiveContainer></div>;
}
