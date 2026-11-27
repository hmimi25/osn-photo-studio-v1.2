(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // Frame templates are uploaded by the user in the interface.
  // This avoids broken hard-coded asset paths on GitHub Pages.

  const PRESETS = [
    ["elite-blue","ELITE BLUE","أزرق سينمائي وظلال عميقة",{contrast:1.18,saturation:1.04,warmth:-3,blue:8,brightness:1.01,vignette:.16}],
    ["dark-elite","DARK ELITE","درامي وفخم",{contrast:1.32,saturation:.88,warmth:-2,blue:4,brightness:.96,vignette:.28}],
    ["golden","GOLDEN MOMENT","دفء ذهبي ناعم",{contrast:1.12,saturation:1.08,warmth:12,blue:-2,brightness:1.04,vignette:.1}],
    ["editorial","PRO EDITORIAL","ألوان واقعية ومتوازنة",{contrast:1.08,saturation:1.02,warmth:1,blue:0,brightness:1.02,vignette:.05}],
    ["film","FILM 400","طابع فيلم هادئ",{contrast:.96,saturation:.88,warmth:5,blue:-1,brightness:1.03,vignette:.12}],
    ["night","NIGHT STADIUM","برودة ليلية",{contrast:1.2,saturation:.96,warmth:-7,blue:12,brightness:.98,vignette:.2}],
    ["mono","MONOCHROME","أبيض وأسود عالي التباين",{contrast:1.24,saturation:0,warmth:0,blue:0,brightness:1.02,vignette:.2}],
    ["sport","SPORT ENERGY","ألوان رياضية واضحة",{contrast:1.16,saturation:1.2,warmth:0,blue:2,brightness:1.02,vignette:.04}],
    ["matte","MATTE CINEMA","ألوان مطفأة وناعمة",{contrast:.92,saturation:.84,warmth:2,blue:0,brightness:1.04,vignette:.08}],
    ["signature","OSN SIGNATURE","معالجة متوازنة لهوية النادي",{contrast:1.15,saturation:1.06,warmth:-1,blue:5,brightness:1.02,vignette:.12}]
  ];
  let photos = [], processed = [], selectedPreset = "signature", busy = false;
  let firstFrame = null, otherFrame = null;
  const objectUrls = new Set();

  function setStatus(message, error=false) {
    $("status").textContent = message;
    $("status").classList.toggle("error", error);
  }
  function revoke(url) { if (url && objectUrls.has(url)) { URL.revokeObjectURL(url); objectUrls.delete(url); } }
  function clearProcessed() {
    processed.forEach(p => revoke(p.url));
    processed = [];
    $("results").hidden = true;
  }
  function safeName(name) { return name.replace(/[\\/:*?"<>|]/g,"_").replace(/\.[^.]+$/,""); }
  function renderPresetButtons() {
    $("presetGrid").innerHTML = "";
    PRESETS.forEach(([id,name,description]) => {
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "preset" + (id === selectedPreset ? " active" : "");
      btn.innerHTML = `<span class="swatch"></span><b>${name}</b><small>${description}</small>`;
      btn.addEventListener("click", () => { selectedPreset=id; renderPresetButtons(); });
      $("presetGrid").appendChild(btn);
    });
  }
  function renderPhotoList() {
    $("photoCount").textContent = `${photos.length} صورة`;
    $("processBtn").disabled = photos.length === 0 || busy;
    $("photoGrid").innerHTML = "";
    photos.forEach(photo => {
      const card = document.createElement("div");
      card.className = "photo-card" + (photo.id === coverId ? " selected" : "");
      const img = document.createElement("img"); img.src=photo.url; img.alt=photo.name;
      const name = document.createElement("small");
      const position = photos.indexOf(photo) === 0 ? "01 · الصورة الأولى" : `${String(photos.indexOf(photo)+1).padStart(2,"0")} · صورة ضمن الألبوم`;
      name.textContent = `${position} — ${photo.name}`;
      card.append(img,name); $("photoGrid").appendChild(card);
    });
  }
  function addPhotos(fileList) {
    const files = Array.from(fileList || []).filter(f => f.type.startsWith("image/"));
    for (const file of files) {
      const url=URL.createObjectURL(file); objectUrls.add(url);
      photos.push({id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),file,url,name:file.name});
    }
    clearProcessed(); renderPhotoList();
    if (files.length) setStatus(`تمت إضافة ${files.length} صورة. اختر الفلتر ثم ابدأ المعالجة.`);
  }
  function loadImage(src) {
    return new Promise((resolve,reject) => {
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>reject(new Error("تعذر قراءة الصورة أو القالب. استخدم JPG أو PNG أو WEBP وتأكد أن الملف غير تالف."));
      img.src=src;
    });
  }
  const clamp = n => Math.max(0,Math.min(255,n));
  async function drawOverlay(ctx, src, width, height) {
    if (!src) return;
    const overlay=await loadImage(src);
    // A frame template should cover the full photo canvas; transparent areas reveal the photo.
    ctx.drawImage(overlay,0,0,width,height);
  }
  function setFrame(which, file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("الرجاء اختيار ملف صورة صالح للقالب.", true);
      return;
    }
    const url=URL.createObjectURL(file); objectUrls.add(url);
    const target=which === "first" ? firstFrame : otherFrame;
    if (target) revoke(target.url);
    const frame={url,name:file.name};
    if (which === "first") {
      firstFrame=frame;
      $("firstFramePreview").src=url;
      $("firstFramePreviewWrap").hidden=false;
      $("firstFrameName").textContent=file.name;
    } else {
      otherFrame=frame;
      $("otherFramePreview").src=url;
      $("otherFramePreviewWrap").hidden=false;
      $("otherFrameName").textContent=file.name;
    }
    clearProcessed();
    setStatus(which === "first" ? "تم تحميل قالب الصورة الأولى." : "تم تحميل قالب بقية الصور.");
  }
  function removeFrame(which) {
    if (which === "first" && firstFrame) {
      revoke(firstFrame.url); firstFrame=null;
      $("firstFramePreview").removeAttribute("src");
      $("firstFramePreviewWrap").hidden=true;
      $("firstFrameName").textContent="لم يتم اختيار قالب بعد";
      $("firstFrameInput").value="";
    } else if (which === "other" && otherFrame) {
      revoke(otherFrame.url); otherFrame=null;
      $("otherFramePreview").removeAttribute("src");
      $("otherFramePreviewWrap").hidden=true;
      $("otherFrameName").textContent="لم يتم اختيار قالب بعد";
      $("otherFrameInput").value="";
    }
    clearProcessed();
    setStatus("تمت إزالة القالب.");
  }
  async function processPhoto(photo, preset, strength, isFirstPhoto) {
    const img=await loadImage(photo.url);
    const canvas=document.createElement("canvas");
    canvas.width=img.naturalWidth; canvas.height=img.naturalHeight;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if (!ctx) throw new Error("المتصفح لا يدعم معالجة الصور على Canvas.");
    ctx.drawImage(img,0,0);
    const imageData=ctx.getImageData(0,0,canvas.width,canvas.height), d=imageData.data, p=preset[3], s=strength/100;
    const contrast=1+(p.contrast-1)*s, saturation=1+(p.saturation-1)*s;
    const warmth=p.warmth*s, blue=p.blue*s, brightness=1+(p.brightness-1)*s;
    for(let i=0;i<d.length;i+=4){
      const r0=d[i],g0=d[i+1],b0=d[i+2],lum=.2126*r0+.7152*g0+.0722*b0;
      const r1=lum+(r0-lum)*saturation,g1=lum+(g0-lum)*saturation,b1=lum+(b0-lum)*saturation;
      d[i]=clamp(((r1-128)*contrast+128)*brightness+warmth);
      d[i+1]=clamp(((g1-128)*contrast+128)*brightness+warmth*.18);
      d[i+2]=clamp(((b1-128)*contrast+128)*brightness+blue-warmth*.35);
    }
    ctx.putImageData(imageData,0,0);
    const v=p.vignette*s;
    if(v>0){const grad=ctx.createRadialGradient(canvas.width/2,canvas.height/2,Math.min(canvas.width,canvas.height)*.2,canvas.width/2,canvas.height/2,Math.max(canvas.width,canvas.height)*.72);grad.addColorStop(0,"rgba(0,0,0,0)");grad.addColorStop(1,`rgba(0,0,0,${v})`);ctx.fillStyle=grad;ctx.fillRect(0,0,canvas.width,canvas.height);}
    // The first selected photo gets its own frame; all remaining photos share the second frame.
    const frameSrc = isFirstPhoto ? (firstFrame && firstFrame.url) : (otherFrame && otherFrame.url);
    if(frameSrc) await drawOverlay(ctx,frameSrc,canvas.width,canvas.height);
    return new Promise((resolve,reject)=>{
      try {
        canvas.toBlob(blob => {
          if (!blob || blob.size === 0) return reject(new Error("فشل تصدير الصورة. جرّب صورة أصغر أو صيغة JPG."));
          resolve(blob);
        }, "image/jpeg", .94);
      } catch (error) { reject(new Error("تعذر تصدير الصورة. قد يكون حجمها أكبر من ذاكرة المتصفح.")); }
    });
  }
  async function processAll() {
    if(busy || !photos.length) return;
    busy=true; $("processBtn").disabled=true; $("processBtn").textContent="جارٍ المعالجة...";
    clearProcessed();
    const preset=PRESETS.find(p=>p[0]===selectedPreset), strength=Number($("strength").value);
    try {
      for(let i=0;i<photos.length;i++){
        setStatus(`معالجة الصورة ${i+1} من ${photos.length}...`);
        const photo=photos[i], blob=await processPhoto(photo,preset,strength,i===0);
        const url=URL.createObjectURL(blob); objectUrls.add(url);
        processed.push({name:`${String(i+1).padStart(3,"0")}_${safeName(photo.name)}_OSN.jpg`,blob,url});
      }
      $("resultCount").textContent=`${processed.length} صورة`;
      $("resultGrid").innerHTML="";
      processed.slice(0,12).forEach(item=>{const card=document.createElement("div");card.className="photo-card";const img=document.createElement("img");img.src=item.url;const name=document.createElement("small");name.textContent=item.name;card.append(img,name);$("resultGrid").appendChild(card);});
      if(processed.length>12){const note=document.createElement("p");note.className="note";note.textContent=`تم تجهيز ${processed.length-12} صور إضافية ضمن ملف ZIP.`;$("resultGrid").appendChild(note);}
      $("results").hidden=false;
      setStatus(`اكتملت المعالجة بنجاح: ${processed.length} صورة.`);
      $("results").scrollIntoView({behavior:"smooth",block:"start"});
    } catch(err) {
      console.error("OSN Photo Studio processing error:", err);
      clearProcessed();
      setStatus(`تعذرت المعالجة: ${err && err.message ? err.message : "خطأ غير معروف"}`,true);
    }
    finally { busy=false; $("processBtn").disabled=!photos.length; $("processBtn").textContent="✦ معالجة الصور دفعة واحدة"; }
  }
  async function downloadZip() {
    if(!processed.length) return;
    if(typeof JSZip==="undefined"){setStatus("مكتبة ZIP لم تُحمّل. تحقق من اتصال الإنترنت ثم أعد تحميل الصفحة، أو نزّل الصور واحدة تلو الأخرى.",true);return;}
    try{
      const zip=new JSZip(),folder=zip.folder("OSN-Processed-Photos");
      processed.forEach(p=>folder.file(p.name,p.blob));
      folder.file("facebook-caption.txt",$("caption").value);
      setStatus("جارٍ تجهيز ملف ZIP...");
      const blob=await zip.generateAsync({type:"blob"});
      const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="OSN-Photo-Studio-Export.zip";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
      setStatus("تم تنزيل ملف الصور المضغوط.");
    }catch(err){console.error(err);setStatus("تعذر إنشاء ZIP. حاول مرة أخرى.",true);}
  }
  $("fileInput").addEventListener("change",e=>{addPhotos(e.target.files);e.target.value="";});
  $("firstFrameInput").addEventListener("change",e=>{setFrame("first",e.target.files[0]);e.target.value="";});
  $("otherFrameInput").addEventListener("change",e=>{setFrame("other",e.target.files[0]);e.target.value="";});
  $("removeFirstFrame").addEventListener("click",()=>removeFrame("first"));
  $("removeOtherFrame").addEventListener("click",()=>removeFrame("other"));
  $("strength").addEventListener("input",e=>$("strengthValue").textContent=`${e.target.value}%`);
  $("processBtn").addEventListener("click",processAll);
  $("zipBtn").addEventListener("click",downloadZip);
  $("facebookBtn").addEventListener("click",()=>setStatus("النشر المباشر غير مفعّل بعد. يلزم إعداد Meta Graph API وخادم آمن؛ لا تضع رمز الوصول داخل ملفات GitHub."));
  renderPresetButtons(); renderPhotoList();
  setStatus("التطبيق جاهز. أضف صورك للبدء.");
  window.addEventListener("error",e=>{console.error(e.error||e.message);setStatus("حدث خطأ في التطبيق. افتح Console لمعرفة التفاصيل.",true);});
  window.addEventListener("unhandledrejection",e=>{console.error(e.reason);setStatus("تعذر إكمال العملية. تحقق من الصور أو حجمها.",true);});
})();
