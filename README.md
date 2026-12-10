# Keuangan Multi-Rekening (GitHub Pages + Google Sheets)

Halaman web ini dihosting di GitHub Pages. Data tersimpan di Google Sheet milik Anda
dan diakses lewat Apps Script (`Code.gs`) yang dilindungi PIN.

## 1. Apps Script (sekali saja)
1. Ganti isi `Code.gs` dengan versi terbaru. File HTML lama di Apps Script boleh dihapus.
2. Jalankan fungsi `setupDatabase` sekali, lalu setujui izin.
3. Buka **Project Settings (ikon roda gigi) -> Script properties -> Add script property**
   - Property: `APP_PIN`
   - Value: PIN/kata sandi pilihan Anda (disarankan 8 karakter atau lebih)
4. **Deploy -> New deployment -> Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Salin **Web app URL** (berakhiran `/exec`).
5. Setelah mengubah kode di kemudian hari: **Manage deployments -> Edit -> New version**.

## 2. GitHub Pages
1. Buat repository baru di GitHub (boleh Public).
2. Unggah semua file di folder ini: `index.html`, `input.html`, `database.html`,
   `laporan.html`, `api.js`, `config.js`.
3. Buka `config.js`, ganti `API_URL` dengan URL Web App dari langkah 1.4.
4. **Settings -> Pages -> Build and deployment -> Deploy from a branch -> main / (root) -> Save**.
5. Tunggu 1-2 menit, lalu buka `https://NAMA-ANDA.github.io/NAMA-REPO/`.

## 3. Memakai
- Pertama kali dibuka, aplikasi meminta PIN. PIN disimpan di browser perangkat itu.
- Tombol gembok di header menghapus PIN dari perangkat tersebut.
- Di HP: buka lewat Chrome/Safari, lalu **Tambahkan ke layar utama**.
