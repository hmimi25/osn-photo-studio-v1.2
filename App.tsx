import { useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { Aperture, ImagePlus, Images, Download, WandSparkles, ShieldCheck, Facebook, CheckCircle2, LoaderCircle, X, SlidersHorizontal } from "lucide-react";

type Photo = { id: string; file: File; url: string; name: string };
type Preset = { id: string; name: string; description: string; values: { contrast: number; saturation: number; warmth: number; blue: number; brightness: number; vignette: number } };

const PRESETS: Preset[] = [
  { id: "elite-blue", name: "ELITE BLUE", description: "أزرق سينمائي وظلال عميقة", values: { contrast: 1.18, saturation: 1.04, warmth: -3, blue: 8, brightness: 1.01, vignette: 0.16 } },
  { id: "dark-elite", name: "DARK ELITE", description: "درامي وفخم", values: { contrast: 1.32, saturation: 0.88, warmth: -2, blue: 4, brightness: 0.96, vignette: 0.28 } },
  { id: "golden", name: "GOLDEN MOMENT", description: "دفء ذهبي ناعم", values: { contrast: 1.12, saturation: 1.08, warmth: 12, blue: -2, brightness: 1.04, vignette: 0.1 } },
  { id: "editorial", name: "PRO EDITORIAL", description: "ألوان واقعية ومتوازنة", values: { contrast: 1.08, saturation: 1.02, warmth: 1, blue: 0, brightness: 1.02, vignette: 0.05 } },
  { id: "film", name: "FILM 400", description: "طابع فيلم هادئ", values: { contrast: 0.96, saturation: 0.88, warmth: 5, blue: -1, brightness: 1.03, vignette: 0.12 } },
  { id: "night", name: "NIGHT STADIUM", description: "برودة ليلية", values: { contrast: 1.2, saturation: 0.96, warmth: -7, blue: 12, brightness: 0.98, vignette: 0.2 } },
  { id: "mono", name: "MONOCHROME", description: "أبيض وأسود عالي التباين", values: { contrast: 1.24, saturation: 0, warmth: 0, blue: 0, brightness: 1.02, vignette: 0.2 } },
  { id: "sport", name: "SPORT ENERGY", description: "ألوان رياضية واضحة", values: { contrast: 1.16, saturation: 1.2, warmth: 0, blue: 2, brightness: 1.02, vignette: 0.04 } },
  { id: "matte", name: "MATTE CINEMA", description: "ألوان مطفأة وناعمة", values: { contrast: 0.92, saturation: 0.84, warmth: 2, blue: 0, brightness: 1.04, vignette: 0.08 } },
  { id: "signature", name: "OSN SIGNATURE", description: "معالجة متوازنة لهوية النادي", values: { contrast: 1.15, saturation: 1.06, warmth: -1, blue: 5, brightness: 1.02, vignette: 0.12 } }
];

const COVER = "/templates/osn-training-cover.png";
const WATERMARK = "/templates/osn-photo-watermark.png";

function clamp(v: number) { return Math.max(0, Math.min(255, v)); }

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function renderPhoto(photo: Photo, preset: Preset, strength: number, overlayType: "cover" | "watermark" | "both" | "none", isCover: boolean): Promise<Blob> {
  const img = await loadImage(photo.url);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;
  const p = preset.values;
  const s = strength / 100;
  const contrast = 1 + (p.contrast - 1) * s;
  const saturation = 1 + (p.saturation - 1) * s;
  const warmth = p.warmth * s;
  const blue = p.blue * s;
  const brightness = 1 + (p.brightness - 1) * s;

  for (let i = 0; i < d.length; i += 4) {
    const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];
    const lum = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;
    let r = lum + (r0 - lum) * saturation;
    let g = lum + (g0 - lum) * saturation;
    let b = lum + (b0 - lum) * saturation;
    r = ((r - 128) * contrast + 128) * brightness + warmth;
    g = ((g - 128) * contrast + 128) * brightness + warmth * 0.18;
    b = ((b - 128) * contrast + 128) * brightness + blue - warmth * 0.35;
    d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b);
  }
  ctx.putImageData(imageData, 0, 0);

  const vignette = p.vignette * s;
  if (vignette > 0) {
    const grad = ctx.createRadialGradient(canvas.width/2, canvas.height/2, Math.min(canvas.width, canvas.height)*0.2, canvas.width/2, canvas.height/2, Math.max(canvas.width, canvas.height)*0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, `rgba(0,0,0,${vignette})`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const addOverlay = async (src: string) => {
    const overlay = await loadImage(src);
    // Fill the image while preserving the original template proportions; crop only the excess.
    const scale = Math.max(canvas.width / overlay.naturalWidth, canvas.height / overlay.naturalHeight);
    const w = overlay.naturalWidth * scale, h = overlay.naturalHeight * scale;
    ctx.drawImage(overlay, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  };

  if ((overlayType === "both" || overlayType === "cover") && isCover) await addOverlay(COVER);
  if (overlayType === "watermark" || overlayType === "both" || (overlayType === "cover" && !isCover)) await addOverlay(WATERMARK);
  if (overlayType === "none") { /* no branding overlay */ }

  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("تعذر تصدير الصورة")), "image/jpeg", 0.94));
}

export default function App() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [coverId, setCoverId] = useState<string>("");
  const [presetId, setPresetId] = useState("signature");
  const [strength, setStrength] = useState(85);
  const [branding, setBranding] = useState<"both" | "watermark" | "none">("both");
  const [processed, setProcessed] = useState<{ name: string; blob: Blob; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [caption, setCaption] = useState("⚽ يوم تدريبي جديد مع أبطال OSN\nنربي قبل ما نعلم 💙💛\n#أولمبي_ندرومة #OSNEDROMA #OSN");
  const fileRef = useRef<HTMLInputElement>(null);
  const preset = useMemo(() => PRESETS.find(p => p.id === presetId)!, [presetId]);

  function addFiles(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files).filter(f => f.type.startsWith("image/"));
    const next = incoming.map(file => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), name: file.name }));
    setPhotos(prev => [...prev, ...next]);
    setProcessed([]);
    if (!coverId && next.length) setCoverId(next[0].id);
  }

  function removePhoto(id: string) {
    setPhotos(prev => {
      const found = prev.find(p => p.id === id);
      if (found) URL.revokeObjectURL(found.url);
      const next = prev.filter(p => p.id !== id);
      if (coverId === id) setCoverId(next[0]?.id || "");
      return next;
    });
    setProcessed([]);
  }

  async function processAll() {
    if (!photos.length) return;
    setBusy(true); setStatus("جارٍ معالجة الصور...");
    setProcessed([]);
    const results: { name: string; blob: Blob; url: string }[] = [];
    try {
      for (let i = 0; i < photos.length; i++) {
        setStatus(`معالجة الصورة ${i + 1} من ${photos.length}`);
        const photo = photos[i];
        const overlay = branding === "none" ? "none" : branding === "watermark" ? "watermark" : "both";
        const blob = await renderPhoto(photo, preset, strength, overlay, photo.id === coverId);
        results.push({ name: `${String(i + 1).padStart(3, "0")}_${photo.name.replace(/\.[^.]+$/, "")}_OSN.jpg`, blob, url: URL.createObjectURL(blob) });
      }
      setProcessed(results);
      setStatus(`اكتملت المعالجة: ${results.length} صورة`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "حدث خطأ أثناء المعالجة");
    } finally { setBusy(false); }
  }

  async function downloadZip() {
    if (!processed.length) return;
    const zip = new JSZip();
    const folder = zip.folder("OSN-Processed-Photos")!;
    processed.forEach(item => folder.file(item.name, item.blob));
    folder.file("facebook-caption.txt", caption);
    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url; a.download = "OSN-Photo-Studio-Export.zip"; a.click();
    URL.revokeObjectURL(url);
  }

  async function publishFacebook() {
    setStatus("النشر المباشر يحتاج إلى ربط آمن بـ Meta Graph API من خلال خادم خلفي. راجع README.");
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">OSN</div><div><strong>PHOTO STUDIO</strong><span>OLYMPIC SPORTS NEDROMA</span></div></div>
      <div className="top-tag">SPORTS MEDIA WORKFLOW</div>
    </header>

    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">OSN CREATIVE TOOLS</span><h1>اصنع تغطية<br/><em>بهوية النادي.</em></h1><p>معالجة سينمائية جماعية، حماية تلقائية للصور، وتجهيز ألبومك للنشر.</p></div>
      <div className="hero-emblem"><Aperture size={76}/><span>BLUE · BLACK · GOLD</span></div>
    </section>

    <section className="workspace">
      <div className="section-heading"><div><span className="step">01 / MEDIA</span><h2>اختر الصور</h2></div><span className="count">{photos.length} صورة</span></div>
      <button className="dropzone" onClick={() => fileRef.current?.click()}>
        <ImagePlus size={30}/><strong>أضف صور التدريب أو المباراة</strong><span>يمكنك اختيار عدة صور دفعة واحدة · JPG / PNG / WEBP</span>
      </button>
      <input ref={fileRef} hidden type="file" accept="image/*" multiple onChange={e => addFiles(e.target.files)}/>
      {photos.length > 0 && <div className="photo-grid">{photos.map((p, i) => <div className={`photo-card ${coverId === p.id ? "selected" : ""}`} key={p.id}>
        <img src={p.url} alt={p.name}/><button className="remove" onClick={() => removePhoto(p.id)} aria-label="حذف"><X size={14}/></button>
        <button className="cover-select" onClick={() => setCoverId(p.id)}>{coverId === p.id ? "صورة الواجهة ✓" : "تعيين كواجهة"}</button>
        <small>{p.name}</small>
      </div>)}</div>}

      <div className="section-heading"><div><span className="step">02 / COLOR</span><h2>المعالجة السينمائية</h2></div><SlidersHorizontal/></div>
      <div className="preset-grid">{PRESETS.map(p => <button key={p.id} onClick={() => setPresetId(p.id)} className={`preset ${presetId === p.id ? "active" : ""}`}><span className={`swatch ${p.id}`}></span><strong>{p.name}</strong><small>{p.description}</small></button>)}</div>
      <div className="strength-control"><label htmlFor="strength">قوة الفلتر <b>{strength}%</b></label><input id="strength" type="range" min="0" max="100" value={strength} onChange={e => setStrength(Number(e.target.value))}/></div>

      <div className="section-heading"><div><span className="step">03 / BRANDING</span><h2>حماية حقوق OSN</h2></div><ShieldCheck/></div>
      <div className="branding-options">
        <label className={branding === "both" ? "chosen" : ""}><input type="radio" checked={branding === "both"} onChange={() => setBranding("both")}/><strong>غلاف + علامة مائية</strong><small>قالب TRAINING لصورة الواجهة، والقالب الجانبي لبقية الصور</small></label>
        <label className={branding === "watermark" ? "chosen" : ""}><input type="radio" checked={branding === "watermark"} onChange={() => setBranding("watermark")}/><strong>العلامة المائية فقط</strong><small>القالب الثاني على جميع الصور</small></label>
        <label className={branding === "none" ? "chosen" : ""}><input type="radio" checked={branding === "none"} onChange={() => setBranding("none")}/><strong>بدون قوالب</strong><small>معالجة لونية فقط</small></label>
      </div>
      <p className="hint">القوالب المرفقة هي ملفات PNG الأصلية ذات الخلفية الشفافة. في وضع «غلاف + علامة مائية» يوضع غلاف TRAINING على الصورة المختارة، وتوضع العلامة المائية على بقية الصور.</p>

      <button className="primary-action" disabled={!photos.length || busy} onClick={processAll}>{busy ? <LoaderCircle className="spin"/> : <WandSparkles/>}{busy ? "جارٍ العمل..." : `عالج ${photos.length || ""} صورة دفعة واحدة`}</button>
      {status && <div className="status"><CheckCircle2 size={17}/>{status}</div>}

      {processed.length > 0 && <section className="results">
        <div className="section-heading"><div><span className="step">04 / EXPORT</span><h2>النتائج جاهزة</h2></div><span className="count">{processed.length} صورة</span></div>
        <div className="photo-grid">{processed.slice(0, 8).map((p, i) => <div className="photo-card result-card" key={p.name}><img src={p.url} alt={p.name}/><small>{p.name}</small></div>)}</div>
        {processed.length > 8 && <p className="hint">تم تجهيز {processed.length - 8} صور إضافية داخل ملف التصدير.</p>}
        <label className="caption-label">نص المنشور المقترح على Facebook</label><textarea value={caption} onChange={e => setCaption(e.target.value)} rows={4}/>
        <div className="export-actions"><button className="primary-action" onClick={downloadZip}><Download/> تحميل الصور في ZIP</button><button className="facebook-action" onClick={publishFacebook}><Facebook/> تجهيز النشر على Facebook</button></div>
      </section>}
    </section>
    <footer><span>OSN PHOTO STUDIO</span><span>نربي قبل ما نعلم · NEDROMA</span></footer>
  </main>;
}
