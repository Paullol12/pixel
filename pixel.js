/* Pixel - a tiny neural-network chatbot, ported from the Scratch project pixel.sb3.
 * Needs pixel.json + pixel.gru next to this file.
 * Chat model: 360-unit GRU. Also: knowledge base, calculator, name memory, gibberish filter.
 * (Drawing and image recognition are not in this version.) */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ core */
  function createPixel(D, gruBuf) {
    // ---- Scratch-like helpers (Scratch compares case-insensitively) ----
    const low = s => String(s).toLowerCase();
    const isnum = s => { s = String(s); return s.trim() !== '' && !isNaN(Number(s)); };
    const eq = (a, b) => (isnum(a) && isnum(b)) ? Number(a) === Number(b) : low(a) === low(b);
    const has = (s, t) => low(s).includes(low(t));
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const pick = a => a[rnd(0, a.length - 1)];
    const lkey = x => { x = String(x); return isnum(x) ? 'n' + Number(x) : 's' + low(x); };
    const mk = arr => { const m = new Map(); arr.forEach((x, i) => { const k = lkey(x); if (!m.has(k)) m.set(k, i + 1); }); return m; };
    const inMap = (m, x) => m.has(lkey(x));

    const KEYMAP = mk(D.KEYS), STOP = mk(D.STOP), STOPW = mk(D.STOPW), PRON = mk(D.PRON);
    const BADH = mk(D.BADH), GWORD = mk(D.GWORDH), GKB = mk(D.GKB), VOC = mk(D.VOCAB), ASWM = mk(D.ASW);
    const NW = D.KEYS.length - D.AL.length, K1 = D.K1, NCUR = D.NCUR;
    const DEC = D.DEC.map(Number);
    const settings = { temp: 0.06, topk: 0, maxlen: 220, rep: 0, mem: 10 };

    // ---- GRU ----
    const NV = D.VOCAB.length, NH = 360;
    const dv = new DataView(gruBuf);
    const nW = dv.getUint32(0, true), nCB = dv.getUint32(4, true);
    const codes = new Uint8Array(gruBuf, 8, nW);
    const cb = new Float32Array(gruBuf.slice(8 + nW, 8 + nW + nCB * 4));
    const WT = new Float64Array(nW);
    { let pos = 0; D.chunks.forEach((len, ci) => { for (let i = 0; i < len; i++) WT[pos + i] = cb[ci * 93 + codes[pos + i]]; pos += len; }); }
    const oW = 0, oU = NV * 3 * NH, ob = oU + NH * 3 * NH, obhn = ob + 3 * NH, oWy = obhn + NH, oby = oWy + NH * NV;
    let H = new Float64Array(NH);
    const gu = new Float64Array(3 * NH);
    const gruReset = () => { H = new Float64Array(NH); };
    function gruStep(x) {
      const N3 = 3 * NH;
      gu.fill(0);
      for (let i = 0; i < NH; i++) {
        const hi = H[i]; if (hi === 0) continue;
        const row = oU + i * N3;
        for (let j = 0; j < N3; j++) gu[j] += hi * WT[row + j];
      }
      const wx = oW + x * N3;
      const r = new Float64Array(NH), hn = new Float64Array(NH);
      for (let j = 0; j < NH; j++) r[j] = 1 / (1 + Math.exp(-(WT[wx + j] + WT[ob + j] + gu[j])));
      for (let j = 0; j < NH; j++) {
        const z = 1 / (1 + Math.exp(-(WT[wx + NH + j] + WT[ob + NH + j] + gu[NH + j])));
        const n = Math.tanh(WT[wx + 2 * NH + j] + WT[ob + 2 * NH + j] + r[j] * (WT[obhn + j] + gu[2 * NH + j]));
        hn[j] = (1 - z) * n + z * H[j];
      }
      H = hn;
    }
    let lastBest = 0, genLow = 0;
    function gruSample() {
      const L = new Float64Array(NV);
      let m = -1e6;
      for (let j = 0; j < NV; j++) {
        let s = WT[oby + j];
        for (let i = 0; i < NH; i++) s += H[i] * WT[oWy + i * NV + j];
        L[j] = s; if (s > m) m = s;
      }
      if (settings.rep > 0) L[lastBest] -= settings.rep;
      let rank = null;
      if (settings.topk > 0) {
        rank = new Array(NV);
        for (let j = 0; j < NV; j++) { let c = 0; for (let k = 0; k < NV; k++) if (L[k] > L[j]) c++; rank[j] = c; }
      }
      let t = 0;
      for (let j = 0; j < NV; j++) {
        L[j] = Math.exp((L[j] - m) / settings.temp);
        if (rank && rank[j] > settings.topk - 1) L[j] = 0;
        t += L[j];
      }
      if (t > 1.1112) genLow++;
      if (t > 1.4286) genLow++;
      let r = Math.random() * t, best = NV - 1;
      for (let j = 0; j < NV; j++) { r -= L[j]; if (!(r > 0)) { best = j; break; } }
      lastBest = best;
      return best;
    }
    const vi = c => (VOC.get(lkey(c)) || 0) - 1; // index in VOCAB or -1

    // ---- knowledge-base string decoding ----
    const ord = ch => DEC[ch.charCodeAt(0) - 32];
    function decstr(s) {
      let out = '', j = 0;
      while (j < s.length) {
        const v = ord(s[j]); let r;
        if (v < K1) { r = v; j++; }
        else { r = K1 + (v - K1) * 93 + ord(s[j + 1]); j += 2; }
        out += D.TOK[r];
      }
      return out;
    }
    const decode = e => decstr(D.ANS[e - 1] || '');

    // ---- word hash + gibberish check ----
    function wordHash(w) {
      let h = 0; w = low(w);
      for (const c of w) h = (h * 31 + (c.charCodeAt(0) - 31)) % 1000003;
      return h;
    }
    function cleanMsg(m) {
      let e = ' ';
      for (const g of m) {
        if (/[a-z0-9]/i.test(g)) e += g; else if (e[e.length - 1] !== ' ') e += ' ';
      }
      if (e[e.length - 1] !== ' ') e += ' ';
      return e;
    }
    function isBlocked(m) {
      const e = cleanMsg(m);
      return e.trim().split(' ').some(w => w && inMap(BADH, wordHash(w)));
    }
    function gibCheck(e_m, k_q) {
      let bad = 0, n = 0, unk = 0, let_ = 0, vow = 0, sym = 0, dn = 0, tw = 0, tl = 0;
      const words = e_m.trim().split(' ').filter(Boolean);
      for (let w of words) {
        w = low(w);
        const len = w.length;
        let prev = '', run = 1, cr = 0, hv = 0, dig = 0, lt = 0, alt = 0, pt = '', lau = 0, ty = '';
        for (const c of w) {
          if ('0123456789'.includes(c)) { dig++; cr = 0; run = 1; ty = 'd'; }
          else {
            lt++;
            run = (c === prev) ? run + 1 : 1;
            if (run > 3) bad = 1;
            if ('aeiouy'.includes(c)) { hv = 1; cr = 0; vow++; } else { cr++; if (cr > 5) bad = 1; }
            if (!'haelo'.includes(c)) lau = 1;
            ty = 'l';
          }
          if (pt !== '' && pt !== ty) alt++;
          pt = ty; prev = c;
        }
        let_ += lt; tw++; tl += len;
        if (lt === 0 && dig > 0) dn++;
        if (lt > 3 && hv === 0) bad = 1;
        if (alt > 2 && len > 4) bad = 1;
        for (let k = 0; k + 4 <= len; k++) if (inMap(GKB, w.substr(k, 4))) bad = 1;
        if (len > 2 && lt > 0 && lau === 1) { n++; if (!inMap(GWORD, wordHash(w))) unk++; }
      }
      if (e_m.length < 2) { bad = 1; sym = 1; }
      if (dn > 0 && dn === tw && !/[+\-*/^=]/.test(k_q)) { bad = 1; sym = 2; }
      if (tw === 1 && tl === 1 && dn === 0) bad = 1;
      if (let_ > 7 && vow * 100 < let_ * 10) bad = 1;
      if (n > 0 && unk === n) bad = 1;
      if (n > 2 && !(unk * 100 < n * 60)) bad = 1;
      return { bad, sym };
    }

    // ---- calculator ----
    function calc(q) {
      const KNUM = [], KOP = []; let want = 1, w = '', pre = 0;
      for (let p = 0; p <= q.length; p++) {
        const t = q[p] || ''; let n = 0;
        if (t && '0123456789.'.includes(t)) n = 1;
        if (t && /[a-z]/i.test(t)) n = 2;
        if (w !== '' && n !== pre) {
          if (pre === 1) { if (want === 0) return { ok: 0 }; KNUM.push(w); want = 0; }
          else {
            let a = '';
            const lw = low(w);
            if (lw === 'plus') a = '+'; if (lw === 'minus') a = '-';
            if (lw === 'times' || lw === 'x' || lw === 'multiplied') a = '*';
            if (lw === 'divided' || lw === 'over') a = '/';
            if (a) { if (want === 1) return { ok: 0 }; KOP.push(a); want = 1; }
          }
          w = '';
        }
        if (n > 0) { w += t; pre = n; }
        else if (t === '+' || t === '-' || t === '*' || t === '/') { if (want === 1) return { ok: 0 }; KOP.push(t); want = 1; }
      }
      if (KOP.length < 1 || want === 1 || KNUM.length !== KOP.length + 1) return { ok: 0 };
      const N = KNUM.map(x => parseFloat(x) || 0);
      let p = 0;
      while (p < KOP.length) {
        if (KOP[p] === '*' || KOP[p] === '/') {
          if (KOP[p] === '*') N[p] = N[p] * N[p + 1];
          else { if (N[p + 1] === 0) return { ok: 2 }; N[p] = N[p] / N[p + 1]; }
          N.splice(p + 1, 1); KOP.splice(p, 1);
        } else p++;
      }
      let r = N[0];
      for (let i = 0; i < KOP.length; i++) r = KOP[i] === '+' ? r + N[i + 1] : r - N[i + 1];
      if (Math.round(r) !== r) r = Math.round(r * 10000) / 10000;
      return { ok: 1, r };
    }

    // ---- knowledge base ----
    let K = {}; let prevq = '', ent = 0;
    function kbStem(w) {
      const n = w.length;
      if (n > 4 && low(w.slice(-3)) === 'ies') return w.slice(0, n - 3) + 'y';
      if (n > 3 && low(w[n - 1]) === 's') {
        const t = low(w[n - 2]);
        if (!(t === 's' || t === 'u' || t === 'i')) return w.slice(0, n - 1);
      }
      return w;
    }
    function kbWords(q) {
      const KQW = []; let w = '';
      for (let p = 0; p <= q.length; p++) {
        const t = q[p] || '';
        if (t && /[a-z0-9]/i.test(t)) w += t; else if (w) { KQW.push(w); w = ''; }
      }
      const KQC = [];
      for (const x of KQW) if (!inMap(STOP, x)) { const s = kbStem(x); if (!KQC.some(y => low(y) === low(s))) KQC.push(s); }
      K.KQW = KQW; K.KQC = KQC; K.qc = Math.max(KQC.length, 1);
    }
    const kfind = s => KEYMAP.get(lkey(s)) || 0;
    function kbFind(pre, last) {
      let idx = kfind(pre + last);
      if (idx > 0 || last.length < 4) return idx;
      const n = last.length;
      if (low(last[n - 1]) === 's') {
        idx = kfind(pre + last.slice(0, n - 1)); if (idx > 0) return idx;
        if (low(last[n - 2]) === 'e') {
          idx = kfind(pre + last.slice(0, n - 2)); if (idx > 0) return idx;
          if (low(last[n - 3]) === 'i') idx = kfind(pre + last.slice(0, n - 3) + 'y');
        }
      }
      return idx;
    }
    function kbTitles() {
      const { KQW } = K; K.KCE = []; K.KCN = []; K.KCP = [];
      let n = Math.min(5, KQW.length);
      for (let rep = 0; rep < 5; rep++) {
        if (n > 0) {
          for (let p = 1; p <= KQW.length - n + 1; p++) {
            if (!inMap(STOP, KQW[p - 1]) && !inMap(STOP, KQW[p + n - 2])) {
              let pre = '', cn = 0;
              for (let i = 0; i < n - 1; i++) { pre += KQW[p - 1 + i] + ' '; if (!inMap(STOP, KQW[p - 1 + i])) cn++; }
              cn++;
              const idx = kbFind(pre, KQW[p + n - 2]);
              if (idx > 0) {
                const e = idx > NW ? Number(D.AL[idx - NW - 1]) : idx;
                if (!K.KCE.includes(e)) { K.KCE.push(e); K.KCN.push(cn); K.KCP.push(p + n - 1); }
              }
            }
          }
        }
        n--;
      }
    }
    function kbScore() {
      K.best = 0; K.bsc = -1; K.bcov = 0;
      for (let p = 0; p < K.KCE.length; p++) {
        const e = K.KCE[p];
        let out = decode(e);
        if (!(e > D.EXTRA.length)) out = out + ' ' + decstr(D.EXTRA[e - 1]);
        out = D.KEYS[e - 1] + ' ' + out;
        let m = 0; for (const c of K.KQC) if (has(out, c)) m++;
        const cov = m / K.qc;
        const sc = cov + (0.2 * K.KCN[p]) / K.qc + 0.1 * (1 - e / NW) + (0.15 * K.KCP[p]) / K.KQW.length;
        if (sc > K.bsc) { K.bsc = sc; K.bcov = cov; K.best = e; }
      }
    }
    function kbBegin(q) {
      kbWords(q); kbTitles(); kbScore();
      K.qbest = 0; K.qbj = 0; K.qpos = 1;
    }
    function kbQA(curn) {
      for (; K.qpos <= D.QK.length; K.qpos++) {
        const s = D.QK[K.qpos - 1]; let m = 0, mc = 0;
        for (let i = 1; i <= K.KQC.length; i++) {
          if (has(s, ' ' + K.KQC[i - 1] + ' ')) { m++; if (!(i > curn)) mc++; }
        }
        if (m > 0) {
          const qn = Number(D.QN[K.qpos - 1]);
          let t = qn; if (K.qc > t) t = K.qc;
          t = m / t + (0.01 * m) / qn;
          if (curn < 99) t += 0.02 * mc;
          if (t > K.qbest) { K.qbest = t; K.qbj = K.qpos; }
        }
      }
    }
    // answer-type tables (age, size, ...)
    const ASG = D.ASG.map(Number), ASXW = D.ASXW, ASXG = D.ASXG.map(Number), NUMG = new Set(D.NUMG.map(Number));
    function kbExtract(e) {
      const lead = decode(e); let full = lead;
      if (!(e > D.EXTRA.length)) { const x = decstr(D.EXTRA[e - 1]); if (x !== '') full = lead + ' ' + x; }
      const key = ' ' + D.KEYS[e - 1] + ' ';
      const KAS = [];
      for (const c of K.KQC) if (!has(key, ' ' + c + ' ')) KAS.push(c);
      const nqc = KAS.length;
      for (const c of K.KQW) {
        const l = low(c);
        if (['where', 'when', 'who', 'many', 'why'].includes(l) && !KAS.some(y => low(y) === l)) KAS.push(c);
      }
      let numq = 0;
      for (const a of KAS) { const g = ASWM.get(lkey(a)); if (g > 0 && NUMG.has(ASG[g - 1])) numq = 1; }
      const KSEN = [], KSC = [];
      let sen = '', dig = 0, nrm = ' ';
      const sentence = () => {
        nrm += ' '; let sc = 0;
        for (const a of KAS) {
          if (has(nrm, ' ' + a)) sc += 2;
          else {
            const g = ASWM.get(lkey(a));
            if (g > 0) {
              const grp = ASG[g - 1]; let h2 = 0;
              for (let j = 0; j < ASXW.length; j++) if (!h2 && ASXG[j] === grp && has(nrm, ' ' + ASXW[j])) h2 = 1;
              if (h2) sc += 1;
            }
          }
        }
        if (sc > 0 && numq === 1 && dig === 1) sc += 1;
        KSEN.push(sen); KSC.push(sc);
      };
      for (let p = 1; p <= full.length; p++) {
        const ch = full[p - 1]; sen += ch;
        if (/[a-z0-9]/i.test(ch)) { nrm += ch; if (/[0-9]/.test(ch)) dig = 1; } else nrm += ' ';
        let hit = 0;
        if ('.!?'.includes(ch) && full[p] === ' ') {
          const nx = full[p + 1] || '';
          if (nx && (/[A-Z0-9"(]/.test(nx))) hit = 1;
        }
        if (hit || p === full.length) {
          sentence(); sen = ''; dig = 0; nrm = ' ';
          if (hit) p++;
        }
      }
      let bs = 0, bi = 1;
      for (let p = 0; p < KSC.length; p++) if (KSC[p] > bs) { bs = KSC[p]; bi = p + 1; }
      if (bs === 0) {
        for (let p = 0; p < nqc; p++) if (ASWM.has(lkey(KAS[p]))) return "Hmm, I don't know that about " + D.KEYS[e - 1] + ' yet.';
      }
      if (bs === 0 || bi === 1) return lead;
      let ans = KSEN[bi - 1];
      if (ans.length < 80 && bi < KSEN.length) ans += ' ' + KSEN[bi];
      return ans;
    }
    function kbChoose() {
      if (!(K.qbest < 0.6) && (K.best === 0 || K.qbest > K.bcov + 0.0101 || (!(K.qbest < K.bcov) && (K.KQC.length > 1 || !(K.qbj > NCUR))))) {
        return { found: 1, ans: decode(NW + K.qbj), gotent: 0 };
      }
      if (K.best > 0 && !(K.bcov < 0.34)) return { found: 1, ans: kbExtract(K.best), gotent: K.best };
      return { found: 0, ans: pick(D.UNK), gotent: 0 };
    }
    function kbAsk(q) {
      const c = calc(q);
      if (c.ok === 1) return 'That is ' + c.r + '.';
      if (c.ok === 2) return "You can't divide by zero!";
      const q1 = q;
      kbBegin(q);
      const qc0 = K.KQC.length;
      const pron = K.KQW.some(w => inMap(PRON, w));
      if (pron && !(qc0 > 2) && ent > 0) return kbExtract(ent);
      let pass = 1, curn = 99, ans1 = '';
      for (;;) {
        kbQA(curn);
        const r = kbChoose();
        if (pass === 1 && prevq !== '' && pron && (r.found === 0 || !(qc0 > 2))) {
          ans1 = r.ans; pass = 2; curn = qc0; kbBegin(q1 + ' ' + prevq); continue;
        }
        if (pass === 2) return r.found === 0 ? ans1 : r.ans;
        if (r.found === 1) { prevq = q1; ent = r.gotent; }
        return r.ans;
      }
    }

    // ---- name / notes memory and small utilities ----
    let memName = '', MEMF = [];
    function strAfter(s, key) {
      let out = '', pos = 0;
      const i = low(s).indexOf(low(key));
      if (i >= 0) {
        pos = i + 1;
        out = s.slice(i + key.length);
        for (let r = 0; r < 3; r++) if (out.length > 0 && '.!? '.includes(out[out.length - 1])) out = out.slice(0, -1);
      }
      return { out, pos };
    }
    function memCheck(k_q) {
      const d = new Date();
      const c = calc(k_q);
      if (c.ok === 1) return 'That is ' + c.r + '.';
      if (c.ok === 2) return "You can't divide by zero!";
      if (has(k_q, 'what time') || has(k_q, 'the time')) return "It's " + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + ' right now.';
      if (has(k_q, 'what day') || has(k_q, "today's date") || has(k_q, 'what is the date') || has(k_q, "what's the date") || has(k_q, 'date today'))
        return 'Today is ' + D.DAYS[d.getDay()] + ', ' + D.MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + '.';
      if (has(k_q, 'flip a coin') || has(k_q, 'toss a coin')) return 'I flipped a coin... it landed on ' + pick(D.COIN) + '!';
      if (has(k_q, 'roll a di') || has(k_q, 'roll the di')) return 'You rolled a ' + rnd(1, 6) + '!';
      if (has(k_q, 'random number')) return "Here's a random number: " + rnd(1, 100) + '.';
      if (has(k_q, 'clear chat') || has(k_q, 'new chat') || has(k_q, 'clear the chat')) return { clear: true };
      const mem = settings.mem;
      if (mem > 0) {
        if (has(k_q, 'forget everything') || has(k_q, 'clear your memory') || has(k_q, 'forget about me') || has(k_q, 'forget me')) {
          MEMF = []; memName = ''; return "Done - I've forgotten everything you told me.";
        }
        if (has(k_q, "what's my name") || has(k_q, 'what is my name') || has(k_q, 'whats my name') || has(k_q, 'who am i') || has(k_q, 'do you know my name'))
          return memName === '' ? 'You haven\'t told me your name yet. Try saying "my name is ...".' : 'Your name is ' + memName + '!';
        if (has(k_q, 'my name is ') || has(k_q, 'call me ')) {
          const r = has(k_q, 'my name is ') ? strAfter(k_q, 'my name is ') : strAfter(k_q, 'call me ');
          if (r.out.length > 0) { memName = r.out; return 'Nice to meet you, ' + memName + "! I'll remember your name."; }
        }
        if (has(k_q, 'what do you remember') || has(k_q, 'what do you know about me')) {
          if (MEMF.length === 0 && memName === '') return 'I don\'t remember anything about you yet. Tell me something like "remember that my dog is called Rex".';
          let out = "Here's what I remember:";
          if (memName !== '') out += ' your name is ' + memName + '.';
          MEMF.forEach((m, i) => { out += ' (' + (i + 1) + ') ' + m + '.'; });
          return out;
        }
        if (has(k_q, 'remember')) {
          let r = strAfter(k_q, 'remember that ');
          if (r.pos === 0) {
            r = strAfter(k_q, 'remember ');
            if (r.pos > 1 && !(has(k_q, 'please remember') || has(k_q, 'pls remember'))) r.out = '';
          }
          if (r.out.length > 0 && !(has(k_q, 'do you remember') || has(k_q, 'can you remember'))) {
            MEMF.push(r.out); while (MEMF.length > mem) MEMF.shift();
            return "Got it! I'll remember: " + r.out + '.';
          }
        }
        if (MEMF.length > 0 && (has(k_q, 'my ') || has(k_q, 'do i ') || has(k_q, 'did i '))) {
          kbWords(k_q);
          const ok = w => w.length > 2 && !inMap(STOPW, w);
          const mw = K.KQW.filter(ok).length; let best = 0, bi = 0;
          MEMF.forEach((m, j) => { let sc = 0; for (const w of K.KQW) if (ok(w) && has(m, w)) sc++; if (sc > best) { best = sc; bi = j; } });
          if (best > 1 || (best > 0 && mw < 3)) return 'You told me: ' + MEMF[bi] + '.';
        }
      } else if (has(k_q, 'remember') || has(k_q, 'my name is') || has(k_q, 'my name'))
        return 'My memory is switched off right now.';
      return null;
    }

    // ---- conversation ----
    const msgs = []; // {role:'u'|'b', text}
    const CMDS = ['', 'redraw', 'again', 'ask', 'draw', 'edit', 'look'];
    function pickAlt(ans) {
      const parts = ans.split('|');
      const name = memName === '' ? 'friend' : memName;
      return pick(parts).replace(/@/g, name);
    }
    function generate(prompt) {
      gruReset(); // each message starts from a clean network state (carried-over state made answers worse)
      let s = '';
      for (const c of prompt) if (vi(c) >= 0) s += c;
      s += '|';
      for (const c of s) gruStep(vi(c));
      genLow = 0;
      let text = '', cmd = '', brace = 0, frames = 0;
      for (;;) {
        const b = gruSample(); const t = D.VOCAB[b];
        if (t === '\n' || text.length > settings.maxlen || frames > settings.maxlen + 40 || (genLow > 2 && cmd === '' && brace === 0)) break;
        if (t === '{') brace = 1; else if (t === '}') brace = 2;
        else if (brace === 1) cmd += t; else if (brace === 0) text += t;
        gruStep(b); frames++;
      }
      if (!CMDS.some(c => eq(c, cmd)) && has(cmd, 'raw')) cmd = 'draw';
      if (!CMDS.some(c => eq(c, cmd))) cmd = 'ask';
      if (genLow > 2 && cmd === '') text = pick(D.FB);
      gruStep(vi('\n'));
      return { text, cmd };
    }
    function ask(input) {
      input = String(input).trim();
      if (!input) return { text: '' };
      let k_q = input, gen_prompt = input, ctxAns = '';
      if (msgs.length >= 2) {
        const prev = msgs[msgs.length - 1].text, pu = msgs[msgs.length - 2].text;
        let offer = '';
        if (prev.includes('?')) { if (has(prev, 'fact')) offer = 'fact'; if (has(prev, 'joke')) offer = 'joke'; if (has(prev, 'draw')) offer = 'draw'; }
        const em = cleanMsg(input);
        if (offer && D.YESL.some(y => eq(em, ' ' + y + ' '))) {
          if (offer === 'draw') k_q = 'draw a ' + D.CLASSES[rnd(0, 55)];
          if (offer === 'joke') k_q = 'tell me a joke';
          if (offer === 'fact') k_q = 'tell me a fun fact';
          gen_prompt = k_q;
        }
        if (has(input, 'what did i say') || has(input, 'what did i just say') || has(input, 'what was my last message') || has(input, 'what was my last question') || has(input, 'what did i ask'))
          ctxAns = 'You said: "' + pu + '"';
        if (has(input, 'what did you say') || has(input, 'what did you just say') || has(input, 'what was your last message'))
          ctxAns = 'I said: "' + prev + '"';
      }
      msgs.push({ role: 'u', text: input });
      const done = (text, extra) => { msgs.push({ role: 'b', text }); return Object.assign({ text }, extra || {}); };
      if (isBlocked(input)) return done(pick(D.UNK));

      let ans = '', hit = 0;
      const mc = memCheck(k_q);
      if (mc && mc.clear) { msgs.length = 0; gruReset(); return { text: '', clear: true }; }
      if (typeof mc === 'string') { ans = mc; hit = 1; }
      if (ctxAns) { ans = ctxAns; hit = 1; }
      const em = cleanMsg(k_q);
      if (!hit) for (let i = 0; i < D.EXQ.length; i++) if (eq(em, ' ' + D.EXQ[i] + ' ')) { ans = D.EXA[i]; hit = 1; break; }
      if (!hit) for (let i = 0; i < D.CQ.length; i++) if (has(k_q, D.CQ[i])) { ans = D.CA[i]; hit = 1; break; }
      if (!hit) {
        const g = gibCheck(em, k_q);
        if (g.bad) { ans = g.sym === 1 ? pick(D.GSY) : g.sym === 2 ? pick(D.GNUM) : pick(D.GBR); hit = 1; }
      }
      if (hit) return done(pickAlt(ans));

      const g = generate(gen_prompt);
      if (g.cmd === '') return done(g.text);
      if (g.cmd === 'ask') return done(kbAsk(k_q));
      // drawing / editing / looking at pictures are not part of this version
      return done((g.text ? g.text + ' ' : '') + "(I can't draw in the bookmarklet version yet - the Scratch Pixel can!)");
    }
    function reset() { msgs.length = 0; gruReset(); prevq = ''; ent = 0; }
    return { ask, reset, settings, get name() { return memName; } };
  }

  /* ------------------------------------------------------------------- UI */
  function startUI(base) {
    if (root.__pixel) { root.__pixel.toggle(); return; }
    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:16px;bottom:16px;';
    const full = !!root.__PIXEL_FULL;
    if (full) host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;';
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `
<style>
*{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.p{width:${full ? '100%' : '360px'};height:${full ? '100%' : '520px'};max-height:${full ? '100%' : '80vh'};display:flex;flex-direction:column;background:#14141f;color:#eee;border-radius:${full ? '0' : '16px'};box-shadow:0 8px 40px #0008;overflow:hidden;border:1px solid #2c2c44}
.h{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#1c1c2e;border-bottom:1px solid #2c2c44}
.h b{flex:1;font-size:15px;letter-spacing:.3px}
.h button{background:none;border:0;color:#aab;font-size:18px;cursor:pointer;padding:2px 6px;border-radius:6px}
.h button:hover{background:#2c2c44;color:#fff}
.m{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
.b{max-width:85%;padding:8px 12px;border-radius:14px;font-size:14px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word}
.u{align-self:flex-end;background:#5b5bd6;color:#fff;border-bottom-right-radius:4px}
.r{align-self:flex-start;background:#26263b;border-bottom-left-radius:4px}
.s{align-self:center;font-size:12px;color:#889}
.f{display:flex;gap:8px;padding:10px;border-top:1px solid #2c2c44;background:#1c1c2e}
.f input{flex:1;background:#14141f;border:1px solid #33334d;color:#fff;border-radius:10px;padding:9px 12px;font-size:14px;outline:none}
.f input:focus{border-color:#5b5bd6}
.f button{background:#5b5bd6;color:#fff;border:0;border-radius:10px;padding:0 16px;font-size:14px;cursor:pointer}
.f button:disabled{opacity:.5;cursor:default}
</style>
<div class="p"><div class="h"><b>Pixel</b><button id="n" title="New chat">+</button>${full ? '' : '<button id="x" title="Close">×</button>'}</div>
<div class="m" id="m"></div>
<div class="f"><input id="i" placeholder="Waking up Pixel..." disabled autocomplete="off"><button id="g" disabled>Send</button></div></div>`;
    document.body.appendChild(host);
    const $ = id => sh.getElementById(id), M = $('m'), I = $('i'), G = $('g');
    const add = (cls, txt) => { const d = document.createElement('div'); d.className = 'b ' + cls; d.textContent = txt; M.appendChild(d); M.scrollTop = M.scrollHeight; return d; };
    const sys = txt => { const d = document.createElement('div'); d.className = 'b s'; d.textContent = txt; M.appendChild(d); };
    const stop = e => e.stopPropagation();
    ['keydown', 'keyup', 'keypress'].forEach(t => I.addEventListener(t, stop));
    let pixel = null, busy = false;
    const welcome = () => { M.innerHTML = ''; sys('Hi! I\'m Pixel. Ask me anything!'); };
    async function send() {
      const t = I.value.trim(); if (!t || !pixel || busy) return;
      I.value = ''; busy = true; G.disabled = true;
      add('u', t);
      const bub = add('r', '...');
      await new Promise(r => setTimeout(r, 30));
      let res;
      try { res = pixel.ask(t); } catch (e) { res = { text: 'Oops, my brain glitched: ' + e.message }; }
      if (res.clear) { welcome(); busy = false; G.disabled = false; return; }
      bub.textContent = '';
      const txt = res.text; let k = 0;
      const step = 4 + Math.floor(txt.length / 80);
      await new Promise(done => { const iv = setInterval(() => { k += step; bub.textContent = txt.slice(0, k); M.scrollTop = M.scrollHeight; if (k >= txt.length) { clearInterval(iv); done(); } }, 25); });
      busy = false; G.disabled = false; I.focus();
    }
    G.onclick = send; I.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
    $('n').onclick = () => { if (pixel) pixel.reset(); welcome(); };
    if ($('x')) $('x').onclick = () => { host.style.display = 'none'; };
    root.__pixel = { toggle() { host.style.display = host.style.display === 'none' ? '' : 'none'; if (host.style.display !== 'none') I.focus(); } };
    welcome(); sys('Loading my brain...');
    Promise.all([fetch(base + 'pixel.json').then(r => r.json()), fetch(base + 'pixel.gru').then(r => r.arrayBuffer())])
      .then(([D, gru]) => {
        pixel = createPixel(D, gru);
        I.disabled = false; G.disabled = false; I.placeholder = 'Say something...'; I.focus();
        welcome();
      })
      .catch(e => { sys('Could not load Pixel: ' + e.message + ' (the page may block loading files from GitHub)'); });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { createPixel };
  if (typeof document !== 'undefined') {
    const cs = document.currentScript;
    const base = root.__PIXEL_BASE || ((cs && cs.src) ? cs.src.replace(/[^\/]*$/, '') : '');
    if (document.body) startUI(base); else document.addEventListener('DOMContentLoaded', () => startUI(base));
  }
})(typeof window !== 'undefined' ? window : globalThis);
