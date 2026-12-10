/* ============================================================
 *  api.js — pengganti google.script.run untuk GitHub Pages
 *  - Memanggil Apps Script (Code.gs) lewat fetch POST
 *  - Meminta PIN sekali, lalu menyimpannya di browser ini
 *  - Tampilan halaman tidak perlu diubah: tetap memakai
 *    google.script.run.withSuccessHandler(...).namaFungsi(...)
 * ============================================================ */
(function () {
  'use strict';

  var PIN_KEY = 'keuangan_pin';
  var memoryPin = '';

  function storeGet() { try { return localStorage.getItem(PIN_KEY) || ''; } catch (e) { return ''; } }
  function storeSet(v) { try { localStorage.setItem(PIN_KEY, v); } catch (e) { /* mode privat: simpan di memori saja */ } }
  function storeDel() { try { localStorage.removeItem(PIN_KEY); } catch (e) { /* abaikan */ } }
  function getPin() { return memoryPin || storeGet(); }

  function apiUrl() {
    var u = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
    if (!/^https:\/\/script\.google\.com\/.+\/exec/.test(u)) {
      throw new Error('API_URL belum diisi di config.js. Tempel URL Web App Apps Script (berakhiran /exec).');
    }
    return u;
  }

  /* ---------- Layar PIN ---------- */
  var askPromise = null;

  function askPin(message) {
    if (askPromise) return askPromise;
    askPromise = new Promise(function (resolve) {
      var wrap = document.createElement('div');
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:20px;' +
        'background:linear-gradient(135deg,#1e1b4b,#4f46e5 55%,#7c3aed);font-family:"Plus Jakarta Sans",system-ui,sans-serif;';
      wrap.innerHTML =
        '<form style="width:100%;max-width:360px;background:#fff;border-radius:28px;padding:28px 24px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5);text-align:center">' +
          '<div style="width:56px;height:56px;border-radius:20px;margin:0 auto 14px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:1.1rem;background:linear-gradient(135deg,#4f46e5,#7c3aed);box-shadow:0 12px 24px -10px #4f46e5">Rp</div>' +
          '<div style="font-weight:800;font-size:1.25rem;letter-spacing:-.02em;color:#0f172a">Keuangan Saya</div>' +
          '<div style="font-size:.82rem;color:#64748b;margin:4px 0 18px">Masukkan PIN untuk membuka data Anda</div>' +
          '<input id="pinInput" type="password" inputmode="text" autocomplete="current-password" placeholder="PIN" aria-label="PIN" ' +
            'style="width:100%;box-sizing:border-box;text-align:center;font-size:1.1rem;font-weight:700;letter-spacing:.2em;padding:.8rem 1rem;border:1.5px solid #e2e8f0;border-radius:16px;background:#f8fafc;outline:none">' +
          '<div id="pinMsg" style="min-height:20px;margin-top:10px;font-size:.8rem;font-weight:600;color:#e11d48"></div>' +
          '<button type="submit" style="width:100%;margin-top:6px;padding:.85rem;border:none;border-radius:16px;color:#fff;font-weight:800;font-size:.95rem;cursor:pointer;background:linear-gradient(135deg,#4f46e5,#7c3aed);box-shadow:0 12px 24px -12px #4f46e5">Buka</button>' +
        '</form>';
      document.body.appendChild(wrap);
      var input = wrap.querySelector('#pinInput');
      wrap.querySelector('#pinMsg').textContent = message || '';
      setTimeout(function () { input.focus(); }, 50);
      wrap.querySelector('form').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var v = input.value.trim();
        if (!v) { wrap.querySelector('#pinMsg').textContent = 'PIN wajib diisi.'; return; }
        memoryPin = v;
        wrap.remove();
        askPromise = null;
        resolve(v);
      });
    });
    return askPromise;
  }

  /* ---------- Panggilan API ---------- */
  function rawCall(fn, args) {
    return fetch(apiUrl(), {
      method: 'POST',
      // text/plain agar tidak memicu preflight CORS (Apps Script tidak mendukung OPTIONS)
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ pin: getPin(), fn: fn, args: args || [] }),
      redirect: 'follow'
    }).then(function (res) {
      if (!res.ok) throw new Error('Server mengembalikan status ' + res.status + '.');
      return res.text();
    }).then(function (txt) {
      var j;
      try { j = JSON.parse(txt); } catch (e) {
        throw new Error('Respons server tidak valid. Pastikan deploy Web App diatur "Who has access: Anyone" dan URL berakhiran /exec.');
      }
      return j;
    });
  }

  function call(fn, args, attempt) {
    attempt = attempt || 0;
    if (!getPin()) {
      return askPin().then(function () { return call(fn, args, attempt); });
    }
    return rawCall(fn, args).then(function (j) {
      if (j && j.ok) return j.data;
      if (j && j.code === 'AUTH') {
        storeDel(); memoryPin = '';
        return askPin(attempt > 0 ? 'PIN salah. Coba lagi.' : 'PIN salah atau belum diisi.').then(function (pin) {
          return call(fn, args, attempt + 1);
        });
      }
      throw new Error((j && j.error) || 'Terjadi kesalahan di server.');
    });
  }

  /* PIN disimpan hanya setelah terbukti benar (panggilan berhasil) */
  function callAndRemember(fn, args) {
    return call(fn, args).then(function (data) {
      if (memoryPin) storeSet(memoryPin);
      return data;
    });
  }

  function runner(ok, fail) {
    var target = {
      withSuccessHandler: function (f) { return runner(f, fail); },
      withFailureHandler: function (f) { return runner(ok, f); }
    };
    return new Proxy(target, {
      get: function (t, key) {
        if (key in t) return t[key];
        if (typeof key !== 'string') return undefined;
        return function () {
          var args = Array.prototype.slice.call(arguments);
          callAndRemember(key, args).then(function (data) {
            if (ok) ok(data);
          }, function (err) {
            var e = err instanceof Error ? err : new Error(String(err));
            if (/Failed to fetch|NetworkError|Load failed/i.test(e.message)) {
              e = new Error('Tidak bisa terhubung ke server. Periksa internet atau URL di config.js.');
            }
            if (fail) fail(e); else console.error(e);
          });
        };
      }
    });
  }

  window.google = { script: { run: runner(null, null) } };

  /* Tombol kunci (keluar): hapus PIN dari browser ini lalu muat ulang */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#btnLock');
    if (!b) return;
    storeDel(); memoryPin = '';
    location.reload();
  });

  /* Daftarkan service worker agar bisa dipasang sebagai aplikasi (PWA) */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* abaikan: tetap berfungsi sebagai situs biasa */ });
    });
  }
})();
