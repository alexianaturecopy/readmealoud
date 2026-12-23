// Read It To Me — text or photo → translated → read aloud. Plain script, no build step.
{
  // [code, native name, English name, photo-reading (OCR) code]
  const LANGS = [
    ['en', 'English', 'English', 'eng'],
    ['zh-CN', '中文（简体）', 'Chinese (Simplified)', 'chi_sim'],
    ['zh-TW', '中文（繁體）', 'Chinese (Traditional)', 'chi_tra'],
    ['es', 'Español', 'Spanish', 'spa'],
    ['fr', 'Français', 'French', 'fra'],
    ['de', 'Deutsch', 'German', 'deu'],
    ['it', 'Italiano', 'Italian', 'ita'],
    ['pt', 'Português', 'Portuguese', 'por'],
    ['ru', 'Русский', 'Russian', 'rus'],
    ['ja', '日本語', 'Japanese', 'jpn'],
    ['ko', '한국어', 'Korean', 'kor'],
    ['ar', 'العربية', 'Arabic', 'ara'],
    ['hi', 'हिन्दी', 'Hindi', 'hin'],
    ['vi', 'Tiếng Việt', 'Vietnamese', 'vie'],
    ['th', 'ไทย', 'Thai', 'tha'],
    ['id', 'Bahasa Indonesia', 'Indonesian', 'ind'],
    ['ms', 'Bahasa Melayu', 'Malay', 'msa'],
    ['tl', 'Filipino', 'Filipino', 'tgl'],
    ['tr', 'Türkçe', 'Turkish', 'tur'],
    ['nl', 'Nederlands', 'Dutch', 'nld'],
    ['pl', 'Polski', 'Polish', 'pol'],
    ['el', 'Ελληνικά', 'Greek', 'ell'],
    ['he', 'עברית', 'Hebrew', 'heb'],
    ['sv', 'Svenska', 'Swedish', 'swe'],
    ['uk', 'Українська', 'Ukrainian', 'ukr'],
  ];
  const byCode = Object.fromEntries(LANGS.map((l) => [l[0], l]));
  const $ = (id) => document.getElementById(id);
  const S = window.speechSynthesis;

  // ---------- Small storage helpers (may be unavailable in private mode) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  // ---------- Pick the person's language from their phone ----------
  function deviceLang() {
    for (const raw of navigator.languages || [navigator.language || 'en']) {
      const l = raw.toLowerCase();
      if (l.startsWith('zh')) return /tw|hk|mo|hant/.test(l) ? 'zh-TW' : 'zh-CN';
      if (l.startsWith('fil')) return 'tl';
      if (l === 'iw' || l.startsWith('iw-')) return 'he';
      const base = l.split('-')[0];
      if (byCode[base]) return base;
    }
    return 'en';
  }

  let target = store.get('target', deviceLang());
  if (!byCode[target]) target = 'en';
  let rate = store.get('rate', 1);
  let lastSpoken = { text: '', lang: '' };

  // ---------- Fill the language pickers ----------
  const opts = (sel) => LANGS.map(([c, n, e]) => `<option value="${c}"${c === sel ? ' selected' : ''}>${n}${n !== e ? ' — ' + e : ''}</option>`).join('');
  $('target').innerHTML = opts(target);
  $('ocrLang').innerHTML = opts(store.get('ocrLang', 'en'));
  $('rate').value = rate;
  $('rateVal').textContent = Number(rate).toFixed(1);

  // ---------- Interface words in the person's own language ----------
  const UI = {
    tagline: 'Text or photo → hear it in your language',
    lblMy: 'My language',
    tCamera: 'Take a photo',
    tGallery: 'Choose a picture',
    tOcrLang: 'Text in the photo is in',
    tPaste: 'Paste',
    tClear: 'Clear',
    readIn: 'Read aloud',
    btnOriginal: 'Read it as it is (no translation)',
    tAgain: 'Read again',
    tCopy: 'Copy',
    resultLabel: 'Translation',
    placeholder: 'Paste or type any text here…',
    translating: 'Translating…',
    reading: 'Reading aloud…',
    noText: 'Paste some text or take a photo first.',
    scanning: 'Reading the photo…',
    scanned: 'Done. Check the text, then tap the big button.',
    noTextInPhoto: 'No text found. Try a closer, sharper photo, or pick the photo\'s language below.',
    failed: 'Could not translate right now. Check your internet connection.',
  };
  let ui = { ...UI };

  async function localiseUI() {
    if (target === 'en') { ui = { ...UI }; return applyUI(); }
    const cacheKey = 'ui:' + target;
    const cached = store.get(cacheKey, null);
    if (cached && Object.keys(cached).length === Object.keys(UI).length) { ui = cached; return applyUI(); }
    applyUI(); // show English straight away, swap when ready
    try {
      const keys = Object.keys(UI);
      const joined = keys.map((k) => UI[k]).join('\n');
      const { text } = await translate(joined, target);
      const lines = text.split('\n').map((s) => s.trim());
      if (lines.length === keys.length) {
        ui = Object.fromEntries(keys.map((k, i) => [k, lines[i] || UI[k]]));
        store.set(cacheKey, ui);
        applyUI();
      }
    } catch { /* stay in English */ }
  }

  function applyUI() {
    for (const id of ['tagline', 'lblMy', 'tCamera', 'tGallery', 'tOcrLang', 'tPaste', 'tClear', 'btnOriginal', 'tAgain', 'tCopy', 'resultLabel']) {
      if ($(id)) $(id).textContent = ui[id];
    }
    $('text').placeholder = ui.placeholder;
    $('goLabel').textContent = `${ui.readIn} · ${byCode[target][1]}`;
    document.documentElement.lang = target;
  }

  // ---------- Translation: Google's free endpoint, then MyMemory as a backup ----------
  function split(text, max) {
    const out = [];
    let cur = '';
    for (const s of text.match(/[^.!?。！？\n]+[.!?。！？]*\s*|\n+/g) || [text]) {
      if (cur && (cur + s).length > max) { out.push(cur); cur = ''; }
      cur += s;
    }
    if (cur.trim()) out.push(cur);
    return out.flatMap((c) => { const p = []; for (let i = 0; i < c.length; i += max) p.push(c.slice(i, i + max)); return p; });
  }

  async function timed(url, ms = 12000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try { return await fetch(url, { signal: ctrl.signal }); } finally { clearTimeout(t); }
  }

  async function google(text, tl) {
    let out = '', src = '';
    for (const piece of split(text, 1200)) {
      const res = await timed('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl='
        + encodeURIComponent(tl) + '&q=' + encodeURIComponent(piece));
      if (!res.ok) throw new Error('google ' + res.status);
      const d = await res.json();
      out += (d[0] || []).map((s) => (s && s[0]) || '').join('');
      if (!src && typeof d[2] === 'string') src = d[2];
    }
    return { text: out, src };
  }

  // Rough guess of the source language from its alphabet (MyMemory needs one).
  function guessSource(t) {
    if (/[\u3040-\u30ff]/.test(t)) return 'ja';
    if (/[\uac00-\ud7af]/.test(t)) return 'ko';
    if (/[\u4e00-\u9fff]/.test(t)) return 'zh-CN';
    if (/[\u0600-\u06ff]/.test(t)) return 'ar';
    if (/[\u0590-\u05ff]/.test(t)) return 'he';
    if (/[\u0e00-\u0e7f]/.test(t)) return 'th';
    if (/[\u0900-\u097f]/.test(t)) return 'hi';
    if (/[\u0370-\u03ff]/.test(t)) return 'el';
    if (/[\u0400-\u04ff]/.test(t)) return 'ru';
    return 'en';
  }

  async function mymemory(text, tl) {
    const src = guessSource(text);
    if (src === tl) return { text, src };
    let out = '';
    for (const piece of split(text, 450)) {
      const res = await timed('https://api.mymemory.translated.net/get?langpair=' + src + '|' + tl + '&q=' + encodeURIComponent(piece));
      if (!res.ok) throw new Error('mymemory ' + res.status);
      const d = await res.json();
      if (d.responseStatus && Number(d.responseStatus) !== 200) throw new Error('mymemory ' + d.responseStatus);
      out += (d.responseData?.translatedText || '') + ' ';
    }
    return { text: out.trim(), src };
  }

  async function translate(text, tl) {
    const errors = [];
    for (const fn of [google, mymemory]) {
      try {
        const r = await fn(text, tl);
        if (r.text && r.text.trim()) return r;
        errors.push(fn.name + ': empty');
      } catch (e) { errors.push(e.message); }
    }
    throw new Error(errors.join('; '));
  }

  // ---------- Speaking with the phone's own voices ----------
  let voices = [];
  const loadVoices = () => { voices = S ? S.getVoices() : []; };
  loadVoices();
  if (S && 'onvoiceschanged' in S) S.onvoiceschanged = loadVoices;

  function pickVoice(lang) {
    if (!lang) return null;
    const norm = (v) => v.lang.replace('_', '-').toLowerCase();
    const want = lang.toLowerCase();
    const base = want.split('-')[0];
    const alt = { 'zh-cn': ['zh-cn', 'cmn-cn', 'zh-hans'], 'zh-tw': ['zh-tw', 'zh-hk', 'cmn-tw', 'zh-hant'], he: ['he', 'iw'], tl: ['fil', 'tl'], ms: ['ms'], id: ['id', 'in'] }[want] || [want];
    return voices.find((v) => alt.includes(norm(v)))
      || voices.find((v) => alt.some((a) => norm(v).startsWith(a)))
      || voices.find((v) => norm(v).startsWith(base + '-') || norm(v) === base)
      || null;
  }

  function speak(text, lang) {
    if (!S) { status('This browser cannot read aloud.'); return; }
    S.cancel();
    loadVoices();
    const voice = pickVoice(lang);
    const chunks = split(text, 200).filter((c) => c.trim());
    chunks.forEach((c, i) => {
      const u = new SpeechSynthesisUtterance(c);
      if (lang) u.lang = lang;
      if (voice) u.voice = voice;
      u.rate = Number(rate) || 1;
      if (i === chunks.length - 1) u.onend = u.onerror = () => setSpeaking(false);
      S.speak(u);
    });
    lastSpoken = { text, lang };
    setSpeaking(true);
    status(ui.reading + (lang && !voice && voices.length ? `  (no ${byCode[lang]?.[2] || lang} voice on this phone — it may sound wrong)` : ''));
  }

  // iPhones only allow speech that starts from a tap. Speaking a silent space during the tap
  // "unlocks" audio so the real speech can start a moment later, after translating.
  function unlock() {
    try { if (S) { S.cancel(); S.speak(new SpeechSynthesisUtterance(' ')); } } catch {}
  }

  let speaking = false;
  function setSpeaking(on) {
    speaking = on;
    $('btnGo').classList.toggle('stop', on);
    $('goLabel').textContent = on ? 'Stop' : `${ui.readIn} · ${byCode[target][1]}`;
    $('btnGo').firstChild.textContent = on ? '⏹ ' : '🔊 ';
  }

  // ---------- Main actions ----------
  const status = (msg) => { $('status').textContent = msg || ''; };

  async function readTranslated() {
    if (speaking) { S && S.cancel(); setSpeaking(false); status(''); return; }
    const text = $('text').value.trim();
    if (!text) { status(ui.noText); $('text').focus(); return; }
    unlock();
    status(ui.translating);
    try {
      const r = await translate(text, target);
      showResult(r.text);
      speak(r.text, target);
    } catch (e) {
      status(ui.failed);
      console.warn(e);
    }
  }

  async function readOriginal() {
    const text = $('text').value.trim();
    if (!text) { status(ui.noText); return; }
    unlock();
    let lang = guessSource(text);
    try { lang = (await google(text.slice(0, 300), 'en')).src || lang; } catch {}
    if (lang === 'zh-TW' || lang === 'zh-CN' || lang === 'zh') lang = /[\u4e00-\u9fff]/.test(text) ? (lang === 'zh-TW' ? 'zh-TW' : 'zh-CN') : lang;
    speak(text, lang === 'iw' ? 'he' : lang);
  }

  function showResult(t) {
    $('resultCard').hidden = false;
    $('result').textContent = t;
    $('result').lang = target;
    $('result').dir = (target === 'ar' || target === 'he') ? 'rtl' : 'ltr';
  }

  // ---------- Photo → text (runs on the phone with Tesseract) ----------
  let tessLoading = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    if (!tessLoading) {
      tessLoading = new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        s.onload = ok;
        s.onerror = () => { tessLoading = null; fail(new Error('Could not load the photo reader')); };
        document.head.appendChild(s);
      });
    }
    return tessLoading;
  }

  async function shrink(file, max = 1800) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  let lastImage = null;
  async function scan(file) {
    if (!file) return;
    lastImage = file;
    $('ocrRow').style.display = 'flex';
    const lang = byCode[$('ocrLang').value]?.[3] || 'eng';
    const bar = $('bar'), fill = $('barFill');
    bar.style.display = 'block'; fill.style.width = '5%';
    status(ui.scanning);
    let worker;
    try {
      const [canvas] = await Promise.all([shrink(file), loadTesseract()]);
      worker = await window.Tesseract.createWorker(lang, 1, {
        logger: (m) => { if (m.status === 'recognizing text') fill.style.width = Math.round(10 + m.progress * 90) + '%'; },
      });
      const { data } = await worker.recognize(canvas);
      const text = (data.text || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (!text) { status(ui.noTextInPhoto); return; }
      $('text').value = text;
      status(ui.scanned);
      $('btnGo').classList.remove('pulse'); void $('btnGo').offsetWidth; $('btnGo').classList.add('pulse');
      $('btnGo').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      status(e.message || ui.failed);
    } finally {
      bar.style.display = 'none';
      try { worker && await worker.terminate(); } catch {}
    }
  }

  // ---------- Wire up ----------
  $('btnGo').onclick = readTranslated;
  $('btnOriginal').onclick = readOriginal;
  $('btnAgain').onclick = () => { unlock(); if (lastSpoken.text) speak(lastSpoken.text, lastSpoken.lang); };
  $('btnCopy').onclick = async () => { try { await navigator.clipboard.writeText($('result').textContent); status('✓'); } catch {} };
  $('btnCamera').onclick = () => $('fileCamera').click();
  $('btnGallery').onclick = () => $('fileGallery').click();
  $('fileCamera').onchange = (e) => { scan(e.target.files[0]); e.target.value = ''; };
  $('fileGallery').onchange = (e) => { scan(e.target.files[0]); e.target.value = ''; };
  $('ocrLang').onchange = () => { store.set('ocrLang', $('ocrLang').value); if (lastImage) scan(lastImage); };
  $('btnPaste').onclick = async () => {
    try { $('text').value = await navigator.clipboard.readText(); status(''); }
    catch { $('text').focus(); status('Long-press in the box and tap Paste.'); }
  };
  $('btnClear').onclick = () => { $('text').value = ''; $('resultCard').hidden = true; status(''); $('text').focus(); };
  $('target').onchange = () => {
    target = $('target').value;
    store.set('target', target);
    localiseUI();
    if (speaking) { S.cancel(); setSpeaking(false); }
  };
  $('rate').oninput = () => { rate = Number($('rate').value); $('rateVal').textContent = rate.toFixed(1); store.set('rate', rate); };

  // Share this app with friends
  const appUrl = location.href.split(/[?#]/)[0];
  $('myUrl').textContent = appUrl;
  $('btnShare').onclick = async () => {
    try { await navigator.share({ title: 'Read It To Me', text: 'Take a photo or paste text and hear it in your own language:', url: appUrl }); }
    catch { try { await navigator.clipboard.writeText(appUrl); status('Link copied.'); } catch {} }
  };
  $('btnQr').onclick = () => {
    const box = $('qr');
    const draw = () => {
      const qr = window.qrcode(0, 'M');
      qr.addData(appUrl);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
      box.hidden = false;
    };
    if (window.qrcode) return draw();
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
    s.onload = draw;
    document.head.appendChild(s);
  };

  // Text shared from another app (Android "Share" → Read It To Me) arrives in the address.
  const params = new URLSearchParams(location.search);
  const shared = [params.get('text'), params.get('title'), params.get('url')].filter(Boolean).join('\n').trim();
  if (shared) {
    $('text').value = shared;
    history.replaceState(null, '', appUrl);
    $('btnGo').classList.add('pulse');
  }

  localiseUI();

  // Works offline for opening (translation still needs internet).
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
