// PDF on Deck's phone app (the `Mobile` export), drawn with Deck's phone kit: the PDFs opened lately and those in the
// PC's Downloads, and a PDF read on the phone, its pages drawn by PDF.js at the phone's width as they scroll into view,
// with zoom and a page count. The file is read from the PC; editing it is the PC's.
import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Minus, Plus } from "lucide-react";
import { fsHomeDir, fsList, fsReadBytes } from "deck-plugin-sdk/bridge";
import { Group, Row, Stack, useNav } from "deck-plugin-sdk/mobile";
import { useRecent, rememberRecent } from "../recent";

type Doc = { numPages: number; getPage(n: number): Promise<any> };
const nameOf = (p: string) => p.split(/[\\/]/).pop() ?? p;
const dirOf = (p: string) => p.replace(/[\\/][^\\/]*$/, "");

/** One page, drawn when it first comes near the screen, at the width it is shown and the phone's pixel density. */
function Page({ doc, n, width }: { doc: Doc; n: number; width: number }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);
  const [near, setNear] = useState(n <= 2);
  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near || !width) return;
    let task: any, gone = false;
    void doc.getPage(n).then((page) => {
      if (gone) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = window.devicePixelRatio || 1, vp = page.getViewport({ scale: (width / base.width) * dpr });
      const c = canvas.current!;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      task = page.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c });
      return task.promise;
    }).catch((e: unknown) => { if (!gone) console.warn("[pdf] drawing a page failed", e); });
    return () => { gone = true; task?.cancel?.(); };
  }, [near, width, n]);
  return (
    <div ref={box} className="mx-auto mb-3 bg-white shadow" style={{ width, height: width * ratio }}>
      <canvas ref={canvas} style={{ width: "100%", height: "100%", display: "block" }} />
    </div>
  );
}

function Reader({ path }: { path: string }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let task: { promise: Promise<unknown>; destroy(): Promise<void> } | null = null, gone = false;
    (async () => {
      const [{ loadDocument }, bytes] = await Promise.all([import("../pdfjs"), fsReadBytes(path)]);
      if (gone) return;
      task = loadDocument(bytes);
      const d = await task.promise as Doc;
      if (gone) return;
      setDoc(d);
      void rememberRecent(path);
    })().catch((e) => { if (!gone) setErr(String((e as Error)?.message ?? e)); });
    return () => { gone = true; void task?.destroy(); };
  }, [path]);
  useEffect(() => { const el = scroller.current; if (el) setWidth(Math.round((el.clientWidth - 24) * zoom)); }, [zoom, doc]);
  const btn = "grid shrink-0 place-items-center rounded-full bg-panel text-text-secondary shadow-lg active:bg-white/10";
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto px-3 py-3">
        {err ? <p className="mx-2 mt-3 text-[14px] text-[rgb(var(--tone-red-400))]">{err}</p>
          : !doc ? <p className="mx-2 mt-3 flex items-center gap-2 text-[14px] text-text-muted"><Loader2 size={16} className="animate-spin" />Reading the PDF from the PC…</p>
          : width > 0 && Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} n={i + 1} width={width} />)}
      </div>
      {doc && (
        <div className="absolute bottom-4 right-4 flex items-center gap-2" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <span className="rounded-full bg-panel px-3 py-2 text-[13px] text-text-muted shadow-lg">{doc.numPages} page{doc.numPages === 1 ? "" : "s"}</span>
          <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))} className={btn} style={{ width: 44, height: 44 }}><Minus size={19} /></button>
          <button aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.5))} className={btn} style={{ width: 44, height: 44 }}><Plus size={19} /></button>
        </div>
      )}
    </div>
  );
}

function Home() {
  const nav = useNav();
  const recent = useRecent();
  const [downloads, setDownloads] = useState<{ path: string; mtimeMs: number }[]>([]);
  useEffect(() => {
    fsHomeDir().then((h) => fsList(`${h}/Downloads`)).then((es) => setDownloads(es.filter((e) => !e.dir && /\.pdf$/i.test(e.name))
      .sort((a, b) => (b.mtimeMs ?? 0) - (a.mtimeMs ?? 0)).slice(0, 30)), (e) => console.warn("[pdf] reading Downloads failed", e));
  }, []);
  const open = (p: string) => nav.push(<Reader path={p} />, nameOf(p));
  const rows = (list: string[]) => list.map((p) => <Row key={p} icon={<FileText size={19} />} label={<span className="block truncate">{nameOf(p)}</span>} note={<span className="block truncate">{dirOf(p)}</span>} onClick={() => open(p)} />);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-8">
      <Group title="Recent">{recent.length ? rows(recent) : <p className="px-4 py-3 text-[14px] text-text-muted">Nothing opened yet.</p>}</Group>
      {downloads.length > 0 && <Group title="In Downloads">{rows(downloads.map((d) => d.path))}</Group>}
    </div>
  );
}

export function Mobile() {
  return <div className="flex h-full min-h-0 flex-col bg-app text-text-primary"><Stack root={<Home />} /></div>;
}
