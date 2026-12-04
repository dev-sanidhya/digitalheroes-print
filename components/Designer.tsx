"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import DesignSvg from "./DesignSvg";
import { ConfigPanel, PriceCard } from "./ConfigPanel";
import { FONTS } from "@/lib/fonts";
import { adaptDesign, clampDesign, clampElement, printArea, uid } from "@/lib/geometry";
import { clampSelection, defaultSelection, effectiveShape } from "@/lib/pricing";
import { imageSize, uploadFile } from "@/lib/upload";
import type { Design, DesignElement, Product, Selection, Template } from "@/lib/types";

export interface SavedDesign { id: string; name: string; design: Design; config: Selection | null; csv_path: string | null; csv_rows: number | null }
export interface ReviseOrder { id: string; ref: string; design: Design; selection: Selection; csv_path: string | null; csv_rows: number | null }
interface CsvState { path?: string; name: string; headers: string[]; rows: Record<string, string>[]; total: number }

const SWATCHES = ["#111111", "#ffffff", "#1b2a2a", "#6ea57f", "#cf6a2b", "#f2c230", "#d9b76a", "#c0392b", "#2c5aa0"];
const DEFAULT_FIELDS = ["number", "name", "class"];

export default function Designer({ product, templates, saved, revise, loggedIn, isAdmin }: {
  product: Product; templates: Template[]; saved?: SavedDesign | null; revise?: ReviseOrder | null; loggedIn: boolean; isAdmin: boolean;
}) {
  const router = useRouter();
  const cfg = product.config;
  const svgRef = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState<Selection | null>(null);
  const [design, setDesign] = useState<Design | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [localUrls, setLocalUrls] = useState<Record<string, string>>({});
  const [csv, setCsv] = useState<CsvState | null>(null);
  const [rowIdx, setRowIdx] = useState(0);
  const [overflow, setOverflow] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; s: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(saved?.name ?? "My design");
  const [savedId, setSavedId] = useState<string | null>(saved?.id ?? null);
  const past = useRef<Design[]>([]), future = useRef<Design[]>([]);
  const drag = useRef<null | { mode: "move" | "resize" | "rotate"; id: string; sx: number; sy: number; orig: DesignElement }>(null);
  const [tab, setTab] = useState<"add" | "templates" | "data">("add");

  // ---------- init: revise > saved design > resumed draft > template from configurator
  useEffect(() => {
    const flash = (m: string) => setMsg({ t: "ok", s: m });
    if (revise) {
      setSel(revise.selection); setDesign(revise.design);
      if (revise.csv_path) setCsv({ path: revise.csv_path, name: "attached.csv", headers: [], rows: [], total: revise.csv_rows ?? 0 });
      return;
    }
    if (saved?.design) {
      const s = saved.config ?? defaultSelection(cfg);
      setSel(s); setDesign(saved.design);
      if (saved.csv_path) setCsv({ path: saved.csv_path, name: "attached.csv", headers: [], rows: [], total: saved.csv_rows ?? 0 });
      return;
    }
    let s: Selection = defaultSelection(cfg), tplId: string | undefined;
    try {
      const c = JSON.parse(sessionStorage.getItem(`dh:cfg:${product.slug}`) ?? "null");
      if (c?.sel) { s = c.sel; tplId = c.tpl; }
      const d = JSON.parse(localStorage.getItem(`dh:draft:${product.slug}`) ?? "null");
      if (d?.design && d?.source !== "upload") { setSel(d.sel); setDesign(d.design); if (d.csv) setCsv(d.csv); flash("Restored your unsaved draft."); return; }
    } catch {}
    s = clampSelection(cfg, s);
    const t = templates.find((x) => x.id === tplId) ?? templates[0];
    setSel(s);
    setDesign(t ? adaptDesign(t.design, s.w, s.h) : { v: 1, w: s.w, h: s.h, bg: cfg.bg_default ?? "#ffffff", elements: [] });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shape = sel ? effectiveShape(cfg, sel) : cfg.print.shape;
  const area = useMemo(() => (design ? printArea(cfg, design.w, design.h, shape) : null), [design?.w, design?.h, shape, cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const el = design?.elements.find((e) => e.id === selected) ?? null;
  const fields = csv?.headers.length ? csv.headers : DEFAULT_FIELDS;
  const values: Record<string, string> = useMemo(() => {
    const row = csv?.rows[rowIdx];
    if (row) { const o: Record<string, string> = {}; for (const [k, v] of Object.entries(row)) { o[k] = v; o[k.toLowerCase()] = v; } return o; }
    return { number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" };
  }, [csv, rowIdx]);

  // ---------- history
  const commit = useCallback((next: Design, record = true) => {
    setDesign((cur) => { if (record && cur) { past.current.push(cur); if (past.current.length > 60) past.current.shift(); future.current = []; } return next; });
  }, []);
  const patch = (id: string, p: Partial<DesignElement>, record = true) => {
    if (!design || !area) return;
    commit({ ...design, elements: design.elements.map((e) => (e.id === id ? clampElement({ ...e, ...p }, area) : e)) }, record);
  };
  const undo = () => { const p = past.current.pop(); if (p && design) { future.current.push(design); setDesign(p); } };
  const redo = () => { const n = future.current.pop(); if (n && design) { past.current.push(design); setDesign(n); } };

  // keyboard: delete / undo / nudge
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.metaKey || e.ctrlKey) && e.key === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (selected && (e.key === "Delete" || e.key === "Backspace")) remove();
      else if (selected && el && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const d = e.shiftKey ? 2 : 0.5;
        patch(selected, { x: el.x + (e.key === "ArrowRight" ? d : e.key === "ArrowLeft" ? -d : 0), y: el.y + (e.key === "ArrowDown" ? d : e.key === "ArrowUp" ? -d : 0) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---------- selection changes re-fit the whole design to the new print area
  const onSelection = (s: Selection) => {
    if (!design) return;
    const cl = clampSelection(cfg, s);
    const sh = effectiveShape(cfg, cl);
    const adapted = adaptDesign(design, cl.w, cl.h);
    setSel(s);
    commit(clampDesign(adapted, printArea(cfg, cl.w, cl.h, sh)));
  };

  // ---------- adding things
  const addText = (text = "Your text", extra: Partial<DesignElement> = {}) => {
    if (!design || !area) return;
    const w = area.w * 0.7, h = Math.min(area.h * 0.35, 14 + design.h * 0.05);
    const e: DesignElement = { id: uid(), type: "text", x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h, rotation: 0, text, font: "grotesk", size: Math.max(8, design.h * 0.2), color: isDark(design.bg) ? "#ffffff" : "#111111", align: "center", tracking: 0, fit: { mode: "shrink", min: 4, max: 200 }, ...extra };
    commit({ ...design, elements: [...design.elements, clampElement(e, area)] });
    setSelected(e.id);
  };
  const addRect = () => {
    if (!design || !area) return;
    const e: DesignElement = { id: uid(), type: "rect", x: area.x, y: area.y + area.h * 0.7, w: area.w, h: area.h * 0.2, rotation: 0, fill: "#6ea57f", radius: 0 };
    commit({ ...design, elements: [...design.elements, clampElement(e, area)] });
    setSelected(e.id);
  };
  const flash = (t: "ok" | "err", s: string) => { setMsg({ t, s }); if (t === "ok") setTimeout(() => setMsg((m) => (m?.s === s ? null : m)), 3500); };

  async function addImage(file: File) {
    if (!design || !area) return;
    if (!loggedIn) return flash("err", "Please sign in to upload a logo - your files are stored against your account.");
    if (!/\.(png|jpe?g|svg|webp)$/i.test(file.name)) return flash("err", "Logos must be PNG, JPG, SVG or WEBP.");
    setBusy(true);
    try {
      const url = URL.createObjectURL(file);
      const { w, h } = await imageSize(url);
      const path = await uploadFile(file);
      setLocalUrls((m) => ({ ...m, [path]: url }));
      const ratio = w / h;
      let ew = area.w * 0.5, eh = ew / ratio;
      if (eh > area.h * 0.6) { eh = area.h * 0.6; ew = eh * ratio; }
      const e: DesignElement = { id: uid(), type: "image", x: area.x + (area.w - ew) / 2, y: area.y + (area.h - eh) / 2, w: ew, h: eh, rotation: 0, path, ratio };
      commit({ ...design, elements: [...design.elements, clampElement(e, area)] });
      setSelected(e.id);
    } catch (e) { flash("err", (e as Error).message); }
    setBusy(false);
  }

  async function loadCsv(file: File) {
    if (!loggedIn) return flash("err", "Please sign in to upload a CSV.");
    setBusy(true);
    try {
      const text = await file.text();
      const p = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
      if (!p.data.length || !p.meta.fields?.length) throw new Error("That CSV has no rows or no header line.");
      if (p.data.length > 500) throw new Error("CSV merge handles up to 500 rows per order - split larger files.");
      const path = await uploadFile(file);
      setCsv({ path, name: file.name, headers: p.meta.fields, rows: p.data, total: p.data.length });
      setRowIdx(0);
      flash("ok", `${p.data.length} rows loaded - one artwork file will be produced per row.`);
    } catch (e) { flash("err", (e as Error).message); }
    setBusy(false);
  }

  const remove = () => { if (design && selected) { commit({ ...design, elements: design.elements.filter((e) => e.id !== selected) }); setSelected(null); } };
  const duplicate = () => {
    if (!design || !el || !area) return;
    const c = clampElement({ ...el, id: uid(), x: el.x + 3, y: el.y + 3 }, area);
    commit({ ...design, elements: [...design.elements, c] }); setSelected(c.id);
  };
  const reorder = (dir: 1 | -1) => {
    if (!design || !selected) return;
    const a = [...design.elements], i = a.findIndex((e) => e.id === selected), j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; commit({ ...design, elements: a });
  };

  // ---------- pointer interaction (in mm)
  const toMm = (e: React.PointerEvent) => {
    const svg = svgRef.current!; const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse()); return { x: p.x, y: p.y };
  };
  const startDrag = (e: React.PointerEvent, mode: "move" | "resize" | "rotate", elx: DesignElement) => {
    e.stopPropagation(); svgRef.current?.setPointerCapture(e.pointerId);
    const p = toMm(e); setSelected(elx.id);
    drag.current = { mode, id: elx.id, sx: p.x, sy: p.y, orig: elx };
    if (design) { past.current.push(design); future.current = []; }
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || !design || !area) return;
    const p = toMm(e), o = d.orig;
    let next: DesignElement = o;
    if (d.mode === "move") next = { ...o, x: o.x + (p.x - d.sx), y: o.y + (p.y - d.sy) };
    else if (d.mode === "rotate") {
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      let a = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      a = ((a % 360) + 360) % 360;
      for (const s of [0, 90, 180, 270, 360]) if (Math.abs(a - s) < 4) a = s % 360;
      next = { ...o, rotation: Math.round(a * 10) / 10 };
    } else {
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2, r = (-o.rotation * Math.PI) / 180;
      const dx = p.x - cx, dy = p.y - cy;
      const lx = dx * Math.cos(r) - dy * Math.sin(r), ly = dx * Math.sin(r) + dy * Math.cos(r);
      let w = Math.max(3, Math.abs(lx) * 2), h = Math.max(2, Math.abs(ly) * 2);
      if (o.type === "image" && o.ratio) { w = Math.max(w, h * o.ratio); h = w / o.ratio; }
      next = { ...o, x: cx - w / 2, y: cy - h / 2, w, h };
    }
    setDesign({ ...design, elements: design.elements.map((x) => (x.id === d.id ? clampElement(next, area) : x)) });
  };
  const endDrag = () => { drag.current = null; };

  // ---------- save / continue
  const readiness = design ? design.elements.length > 0 && overflow.length === 0 : false;
  async function saveDesign() {
    if (!loggedIn) { router.push(`/login?next=${encodeURIComponent(`/design/${product.slug}`)}`); return; }
    if (!design || !sel) return;
    setBusy(true);
    const r = await fetch("/api/designs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: savedId, product_id: product.id, name, source: "designer", design, config: sel, csv_path: csv?.path, csv_rows: csv?.total }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return flash("err", j.error);
    setSavedId(j.design.id); flash("ok", "Design saved to your account.");
  }
  async function saveTemplate() {
    if (!design) return;
    const nm = prompt("Template name?"); if (!nm) return;
    const r = await fetch("/api/admin/templates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ product_id: product.id, name: nm, design }) });
    flash(r.ok ? "ok" : "err", r.ok ? "Template added to this product." : (await r.json()).error);
  }
  async function next() {
    if (!design || !sel) return;
    if (!readiness) return flash("err", overflow.length ? "Some text does not fit its box. Enlarge the box or lower the minimum size." : "Add some artwork first.");
    if (revise) {
      setBusy(true);
      const r = await fetch(`/api/orders/${revise.id}/revise`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ design, csv_path: csv?.path, csv_rows: csv?.total }) });
      const j = await r.json(); setBusy(false);
      if (!r.ok) return flash("err", j.error);
      router.push(`/orders/${revise.id}?revised=${j.version}`); return;
    }
    localStorage.setItem(`dh:draft:${product.slug}`, JSON.stringify({ source: "designer", design, sel: clampSelection(cfg, sel), csv, savedId, name }));
    router.push(`/checkout?product=${product.slug}`);
  }

  if (!design || !sel || !area) return <div className="grid h-96 place-items-center text-[#777]">Loading designer…</div>;
  const hr = Math.max(design.w, design.h) / 60;
  const bleed = cfg.print.bleed;
  const usesTokens = design.elements.some((e) => e.type === "text" && /\{\{/.test(e.text ?? ""));

  return (
    <div className="mx-auto max-w-[1500px] px-3 py-4 md:px-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Link href={`/products/${product.slug}`} className="eyebrow hover:underline">← Configure</Link>
        <h1 className="text-xl font-bold">{revise ? `Revise ${revise.ref}` : product.name}</h1>
        {!revise && <input className="input !w-48 !py-1.5" value={name} onChange={(e) => setName(e.target.value)} aria-label="Design name" />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button className="btn btn-ghost btn-sm" onClick={undo} disabled={!past.current.length}>↶ Undo</button>
          <button className="btn btn-ghost btn-sm" onClick={redo} disabled={!future.current.length}>↷ Redo</button>
          {!revise && <button className="btn btn-ghost btn-sm" onClick={saveDesign} disabled={busy}>Save design</button>}
          {isAdmin && <button className="btn btn-ghost btn-sm" onClick={saveTemplate}>Save as template</button>}
          <button className="btn btn-primary" onClick={next} disabled={busy}>{revise ? "Submit revision →" : "Continue to checkout →"}</button>
        </div>
      </div>
      {msg && <div role="status" className={`mb-3 rounded-lg px-3 py-2 text-sm ${msg.t === "ok" ? "bg-sage-soft text-sage-dark" : "bg-[#fdecea] text-[#b3261e]"}`}>{msg.s}</div>}
      {overflow.length > 0 && <div className="mb-3 rounded-lg bg-copper-soft px-3 py-2 text-sm text-copper-dark">⚠ {overflow.length} text box{overflow.length > 1 ? "es" : ""} cannot fit its content even at the minimum size - enlarge the box or shorten the text.</div>}

      <div className="grid gap-4 lg:grid-cols-[250px_1fr_300px]">
        {/* tools */}
        <aside className="card order-2 space-y-4 p-4 lg:order-1">
          <div className="flex gap-1 rounded-lg bg-sage-soft p-1 text-xs font-semibold">
            {(["add", "templates", ...(cfg.variable_data ? ["data"] : [])] as const).map((t) => (
              <button key={t} onClick={() => setTab(t as typeof tab)} className={`flex-1 rounded-md px-2 py-1.5 capitalize ${tab === t ? "bg-ink text-cream" : ""}`}>{t === "data" ? "Variable data" : t}</button>
            ))}
          </div>
          {tab === "add" && (
            <div className="space-y-2">
              <button className="btn btn-dark w-full" onClick={() => addText()}>＋ Add text</button>
              <label className="btn btn-ghost w-full cursor-pointer">＋ Upload logo / image
                <input type="file" accept=".png,.jpg,.jpeg,.svg,.webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addImage(f); e.target.value = ""; }} />
              </label>
              <button className="btn btn-ghost w-full" onClick={addRect}>＋ Add bar / shape</button>
              <div className="pt-2">
                <div className="label">Background</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SWATCHES.map((c) => <button key={c} aria-label={`Background ${c}`} onClick={() => commit({ ...design, bg: c })} className={`h-6 w-6 rounded-full border ${design.bg === c ? "ring-2 ring-copper ring-offset-1" : ""}`} style={{ background: c }} />)}
                  <input type="color" aria-label="Custom background" value={design.bg} onChange={(e) => commit({ ...design, bg: e.target.value }, false)} className="h-6 w-8 cursor-pointer rounded" />
                </div>
              </div>
              <ul className="space-y-1 border-t border-line pt-3 text-xs text-[#666b61]">
                <li><span className="font-semibold text-sage-dark">Green dashed</span> = print area. Artwork is locked inside it.</li>
                <li><span className="font-semibold text-[#c0392b]">Red dashed</span> = bleed. Magenta = cut line.</li>
              </ul>
            </div>
          )}
          {tab === "templates" && (
            <div className="grid grid-cols-2 gap-2">
              {templates.map((t) => (
                <button key={t.id} className="card overflow-hidden p-1.5 text-left hover:border-copper" onClick={() => { if (confirm("Replace your current design with this template?")) { commit(clampDesign(adaptDesign(t.design, design.w, design.h), area)); setSelected(null); } }}>
                  <DesignSvg design={t.design} shape={shape} radius={cfg.print.radius} bleed={bleed} values={values} className="h-16 w-full" />
                  <div className="mt-1 truncate text-[11px] font-semibold">{t.name}</div>
                </button>
              ))}
            </div>
          )}
          {tab === "data" && (
            <div className="space-y-3 text-sm">
              <p className="text-xs text-[#666b61]">Use <code className="rounded bg-sage-soft px-1">{"{{field}}"}</code> in text boxes. Upload a CSV and we generate one artwork file per row on the server.</p>
              <label className="btn btn-ghost w-full cursor-pointer">{csv ? "Replace CSV" : "Upload CSV"}
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadCsv(f); e.target.value = ""; }} />
              </label>
              {csv && (
                <div className="rounded-lg bg-sage-soft p-3 text-xs">
                  <b>{csv.name}</b> - {csv.total} rows
                  {csv.rows.length > 0 && (
                    <div className="mt-2 flex items-center gap-2">
                      <button className="btn btn-ghost btn-sm" onClick={() => setRowIdx((i) => Math.max(0, i - 1))}>‹</button>
                      <span>Preview row {rowIdx + 1}/{csv.rows.length}</span>
                      <button className="btn btn-ghost btn-sm" onClick={() => setRowIdx((i) => Math.min(csv.rows.length - 1, i + 1))}>›</button>
                    </div>
                  )}
                </div>
              )}
              <div className="label">Insert field</div>
              <div className="flex flex-wrap gap-1.5">
                {fields.map((f) => (
                  <button key={f} className="badge cursor-pointer !normal-case" onClick={() => el?.type === "text" ? patch(el.id, { text: `${el.text ?? ""}{{${f}}}` }) : addText(`{{${f}}}`, { font: "bebas", size: 120, fit: { mode: "fill", min: 8, max: 400 } })}>{`{{${f}}}`}</button>
                ))}
              </div>
              {usesTokens && !csv && <p className="text-xs text-copper-dark">Preview shows sample values. Upload a CSV before checkout to merge real data.</p>}
            </div>
          )}
        </aside>

        {/* canvas */}
        <section className="order-1 lg:order-2">
          <div className="card grain grid place-items-center p-3 md:p-6" style={{ background: "#14162a" }}>
            <DesignSvg design={design} shape={shape} radius={cfg.print.radius} bleed={bleed} values={values} localUrls={localUrls} svgRef={svgRef}
              onOverflow={setOverflow} className="max-h-[68vh] w-full cursor-default">
              {/* guides */}
              <rect x={-bleed + 0.2} y={-bleed + 0.2} width={design.w + 2 * bleed - 0.4} height={design.h + 2 * bleed - 0.4} fill="none" stroke="#e5484d" strokeWidth={hr * 0.12} strokeDasharray={`${hr * 0.5} ${hr * 0.4}`} pointerEvents="none" />
              <rect x={area.x} y={area.y} width={area.w} height={area.h} fill="none" stroke="#3dd68c" strokeWidth={hr * 0.12} strokeDasharray={`${hr * 0.5} ${hr * 0.4}`} pointerEvents="none" />
              <CutShape shape={shape} w={design.w} h={design.h} r={cfg.print.radius} sw={hr * 0.1} />
              {/* hit areas */}
              <rect x={-bleed} y={-bleed} width={design.w + 2 * bleed} height={design.h + 2 * bleed} fill="transparent" onPointerDown={() => setSelected(null)} onPointerMove={onMove} onPointerUp={endDrag} />
              {design.elements.map((e) => !e.locked && (
                <rect key={e.id} x={e.x} y={e.y} width={e.w} height={e.h} fill="transparent" style={{ cursor: "move" }}
                  transform={`rotate(${e.rotation} ${e.x + e.w / 2} ${e.y + e.h / 2})`} onPointerDown={(ev) => startDrag(ev, "move", e)} onPointerMove={onMove} onPointerUp={endDrag} />
              ))}
              {el && !el.locked && (
                <g transform={`rotate(${el.rotation} ${el.x + el.w / 2} ${el.y + el.h / 2})`} pointerEvents="none">
                  <rect x={el.x} y={el.y} width={el.w} height={el.h} fill="none" stroke={overflow.includes(el.id) ? "#e5484d" : "#cf6a2b"} strokeWidth={hr * 0.16} />
                  <line x1={el.x + el.w / 2} y1={el.y} x2={el.x + el.w / 2} y2={el.y - hr * 3} stroke="#cf6a2b" strokeWidth={hr * 0.12} />
                </g>
              )}
              {el && !el.locked && (() => {
                const cx = el.x + el.w / 2, cy = el.y + el.h / 2, r = (el.rotation * Math.PI) / 180;
                const rp = (x: number, y: number) => ({ x: cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), y: cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r) });
                const rot = rp(cx, el.y - hr * 3), rs = rp(el.x + el.w, el.y + el.h);
                return (<>
                  <circle cx={rot.x} cy={rot.y} r={hr * 1.1} fill="#fff" stroke="#cf6a2b" strokeWidth={hr * 0.16} style={{ cursor: "grab" }} onPointerDown={(ev) => startDrag(ev, "rotate", el)} onPointerMove={onMove} onPointerUp={endDrag} />
                  <rect x={rs.x - hr} y={rs.y - hr} width={hr * 2} height={hr * 2} fill="#cf6a2b" stroke="#fff" strokeWidth={hr * 0.12} style={{ cursor: "nwse-resize" }} onPointerDown={(ev) => startDrag(ev, "resize", el)} onPointerMove={onMove} onPointerUp={endDrag} />
                </>);
              })()}
            </DesignSvg>
            <p className="mt-3 text-center font-mono text-[11px] text-cream/60">{design.w} x {design.h} mm trim - {bleed} mm bleed - drag to move, ◻ resize, ○ rotate - arrow keys nudge</p>
          </div>
          <details className="card mt-4 p-4">
            <summary className="cursor-pointer font-semibold">Size, material &amp; price</summary>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <ConfigPanel cfg={cfg} value={sel} onChange={onSelection} lockQty={!!csv} />
              <PriceCard cfg={cfg} value={csv ? { ...sel, qty: Math.max(sel.qty, csv.total) } : sel} />
            </div>
          </details>
        </section>

        {/* properties */}
        <aside className="card order-3 space-y-4 p-4">
          {!el && <p className="text-sm text-[#666b61]">Select an element on the canvas to edit it. Everything stays inside the print area, so nothing unprintable can reach production.</p>}
          {el?.locked && <p className="text-sm text-[#666b61]">This is a locked template element.</p>}
          {el && !el.locked && (
            <>
              <div className="flex items-center justify-between"><span className="badge">{el.type}</span>
                <div className="flex gap-1"><button className="btn btn-ghost btn-sm" onClick={() => reorder(1)} title="Bring forward">↑</button><button className="btn btn-ghost btn-sm" onClick={() => reorder(-1)} title="Send back">↓</button><button className="btn btn-ghost btn-sm" onClick={duplicate}>⧉</button><button className="btn btn-ghost btn-sm !text-[#b3261e]" onClick={remove}>✕</button></div></div>
              {el.type === "text" && (
                <>
                  <div><label className="label">Text</label><textarea className="input" rows={2} value={el.text} onChange={(e) => patch(el.id, { text: e.target.value }, false)} onBlur={() => design && past.current.push(design)} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="label">Font</label><select className="input" value={el.font} onChange={(e) => patch(el.id, { font: e.target.value as never })}>{FONTS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select></div>
                    <div><label className="label">Size (pt)</label><input type="number" className="input" value={Math.round((el.size ?? 12) * 10) / 10} min={1} onChange={(e) => patch(el.id, { size: +e.target.value }, false)} /></div>
                  </div>
                  <div className="rounded-lg bg-sage-soft p-3">
                    <label className="label">Fitting rule</label>
                    <select className="input mb-2" value={el.fit?.mode ?? "none"} onChange={(e) => patch(el.id, { fit: { min: el.fit?.min ?? 4, max: el.fit?.max ?? 200, ...el.fit, mode: e.target.value as never } })}>
                      <option value="shrink">Shrink to fit</option><option value="fill">Fill the box</option><option value="none">Fixed size</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <div><label className="label">Min pt</label><input type="number" className="input" value={Math.round((el.fit?.min ?? 4) * 10) / 10} onChange={(e) => patch(el.id, { fit: { mode: el.fit?.mode ?? "shrink", max: el.fit?.max ?? 200, min: +e.target.value } }, false)} /></div>
                      <div><label className="label">Max pt</label><input type="number" className="input" value={Math.round((el.fit?.max ?? 200) * 10) / 10} onChange={(e) => patch(el.id, { fit: { mode: el.fit?.mode ?? "shrink", min: el.fit?.min ?? 4, max: +e.target.value } }, false)} /></div>
                    </div>
                  </div>
                  <div><label className="label">Tracking ({el.tracking ?? 0})</label><input type="range" min={-50} max={400} value={el.tracking ?? 0} className="w-full accent-[#cf6a2b]" onChange={(e) => patch(el.id, { tracking: +e.target.value }, false)} /></div>
                  <div className="flex gap-1">{(["left", "center", "right"] as const).map((a) => <button key={a} className={`btn btn-sm flex-1 ${el.align === a ? "btn-dark" : "btn-ghost"}`} onClick={() => patch(el.id, { align: a })}>{a}</button>)}</div>
                  <ColorRow value={el.color ?? "#111111"} onChange={(c) => patch(el.id, { color: c }, false)} />
                </>
              )}
              {el.type === "rect" && <ColorRow value={el.fill ?? "#6ea57f"} onChange={(c) => patch(el.id, { fill: c }, false)} />}
              <div className="grid grid-cols-2 gap-2">
                {(["w", "h"] as const).map((k) => (<div key={k}><label className="label">{k === "w" ? "Width" : "Height"} mm</label><input type="number" className="input" value={Math.round(el[k] * 10) / 10} onChange={(e) => patch(el.id, { [k]: Math.max(1, +e.target.value) } as never, false)} /></div>))}
                <div><label className="label">Rotation °</label><input type="number" className="input" value={Math.round(el.rotation)} onChange={(e) => patch(el.id, { rotation: +e.target.value }, false)} /></div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function CutShape({ shape, w, h, r, sw }: { shape: string; w: number; h: number; r: number; sw: number }) {
  const common = { fill: "none", stroke: "#ff00ff", strokeWidth: sw, pointerEvents: "none" as const };
  if (shape === "circle") return <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2} {...common} />;
  return <rect x={0} y={0} width={w} height={h} rx={shape === "rounded" ? Math.min(r, w / 2, h / 2) : 0} {...common} />;
}

function ColorRow({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div><label className="label">Colour</label>
      <div className="flex flex-wrap items-center gap-1.5">
        {SWATCHES.map((c) => <button key={c} aria-label={c} onClick={() => onChange(c)} className={`h-6 w-6 rounded-full border ${value.toLowerCase() === c ? "ring-2 ring-copper ring-offset-1" : ""}`} style={{ background: c }} />)}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-6 w-8 cursor-pointer rounded" aria-label="Custom colour" />
      </div>
    </div>
  );
}

function isDark(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return false;
  const n = parseInt(m[1], 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) < 110;
}
