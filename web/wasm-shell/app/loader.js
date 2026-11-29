// Seko Labs Circuit Studio WebAssembly loader, shared by /wasm/app/ and /wasm/embed/.
//
// Link parameters (after #, joined with &):
//   d=<data>       the design itself: deflate-raw + base64url of its compact JSON
//   src=<url>      or a URL of a .dez file (the host must allow CORS)
//   example=<n>    or a built-in example (0-6)
//   view=breadboard|schematic|pcb   start view
//   sim=1          start simulating
(function () {
  const EMBED = document.documentElement.dataset.mode === 'embed';
  const APP_BASE = new URL(EMBED ? '../app/' : './', location.href).href;
  const status = document.getElementById('status');
  const setStatus = (t, isError) => {
    if (!status) return;
    status.textContent = t;
    status.classList.toggle('error', !!isError);
    status.hidden = !t;
  };

  function params() {
    const out = {};
    for (const part of location.hash.replace(/^#/, '').split('&')) {
      if (!part) continue;
      const i = part.indexOf('=');
      const k = i < 0 ? part : part.slice(0, i);
      const v = i < 0 ? '' : part.slice(i + 1);
      out[k] = k === 'd' ? v : decodeURIComponent(v);
    }
    return out;
  }

  async function inflate(b64url) {
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  }

  async function designText(p) {
    if (p.d) return await inflate(p.d);
    if (p.src) {
      const r = await fetch(p.src);
      if (!r.ok) throw new Error('Could not load ' + p.src + ' (' + r.status + ')');
      return await r.text();
    }
    return null;
  }

  function postParent(payload) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, location.origin);
    }
  }

  // Same-origin postMessage bridge so Seko Labs Next.js Studio can read live
  // in-memory .dez edits or push new JSON into the running WASM canvas.
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin || !event.data || typeof event.data !== 'object') return;
    const { type, requestId, json } = event.data;
    const M = window.Module;
    if (!M || !M._de_web_get_design) return;

    if (type === 'seko:get-design') {
      const ptr = M._de_web_get_design();
      const text = ptr ? M.UTF8ToString(ptr) : null;
      if (ptr && M._free) M._free(ptr);
      postParent({ type: 'seko:design-response', requestId, json: text });
    } else if (type === 'seko:load-design' && typeof json === 'string' && M.ccall) {
      const ok = Boolean(M.ccall('de_web_load_json', 'number', ['string'], [json]));
      postParent({ type: 'seko:load-response', requestId, ok });
    }
  });

  async function start() {
    const p = params();
    let text = null;
    try {
      setStatus('Loading Seko Labs Circuit Studio…');
      text = await designText(p);
    } catch (e) {
      setStatus('Could not open the design: ' + e.message, true);
      if (EMBED) return;
    }
    const args = [];
    if (EMBED) {
      args.push('--embed');
      const keep = location.hash.replace(/^#/, '').split('&').filter(s => /^(d|src|example)=/.test(s)).join('&');
      args.push('--editor-url', new URL('../app/', location.href).href + (keep ? '#' + keep : ''));
    }
    if (p.view) args.push('--view', p.view === 'schematic' ? 'sch' : p.view);
    if (p.sim === '1') args.push('--sim');
    if (p.example !== undefined && !text) args.push('--load-example', String(parseInt(p.example, 10) || 0));

    window.Module = {
      canvas: document.getElementById('canvas'),
      locateFile: f => APP_BASE + f,
      print: t => console.log(t),
      printErr: t => console.warn(t),
      onRuntimeInitialized() {
        if (text !== null) {
          Module.FS.writeFile('/design.dez', text);
          args.push('/design.dez');
        }
        setStatus('');
        Module.callMain(args);
        // Ensure SDL3 sees exact iframe viewport dimensions and wait for first rendered frame
        requestAnimationFrame(() => {
          window.dispatchEvent(new Event('resize'));
          requestAnimationFrame(() => {
            postParent({ type: 'seko:wasm-ready' });
          });
        });
      },
    };
    const s = document.createElement('script');
    s.src = APP_BASE + 'designElectronics.js';
    s.onerror = () => setStatus('Could not load the WASM engine.', true);
    document.body.appendChild(s);
  }

  window.addEventListener('hashchange', () => location.reload());
  start();
})();
