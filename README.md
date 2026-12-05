[Atribusi/Kredit pihak ketiga](ATRIBUTION.md)
# WhatsApp Bot — Sepuh Bot

Bot WhatsApp berbasis **Node.js** menggunakan [Baileys](https://github.com/WhiskeySockets/Baileys), dilengkapi dashboard konfigurasi, downloader media, generator stiker, tools, speedtest jaringan, anti-sider grup, dan integrasi Gemini AI.

## ✨ Fitur

### 🤖 Koneksi WhatsApp
- Login menggunakan QR Code atau Pairing Code.
- Menyimpan sesi autentikasi pada folder `session_qr_stiker`.
- Mencoba menyambungkan ulang secara otomatis ketika koneksi terputus (kecuali sesi logout).
- Menggunakan Baileys dengan versi WhatsApp Web terbaru yang tersedia saat dijalankan.

### 🖥️ Dashboard
Dashboard berjalan pada port `3007` dan dapat dibuka melalui:

```text
http://localhost:3007
```

Dashboard membaca file `dashboard.html` dari folder utama proyek. Fitur backend dashboard:
- Melihat status koneksi bot dan nomor WhatsApp.
- Melihat uptime dan jumlah pesan yang diproses.
- Melihat log aktivitas terbaru (maksimal 80 entri).
- Mengubah nama paket stiker dan nama pembuat.
- Mengaktifkan atau menonaktifkan sesi AI.
- Mengaktifkan atau menonaktifkan Anti-Sider.
- Mengatur Gemini API Key dan Remove.bg API Key.
- Menyimpan konfigurasi ke `bot_config.json` agar tetap tersedia setelah bot dijalankan ulang.

Endpoint dashboard:
| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/` atau `/dashboard` | Memuat dashboard HTML |
| `GET` | `/api/state` | Mengambil status, konfigurasi, dan log |
| `POST` | `/api/config` | Memperbarui konfigurasi |

### 🎨 Stiker dan media
- Membuat stiker dari foto (`.stiker`).
- Membuat stiker bergerak dari video (`.stiker`).
- Membuat stiker Brat dengan teks dan emoji (`.brat`).
- Membuat meme dari foto dengan teks atas dan bawah (`.smeme`).
- Membuat **hybrid sound sticker** dari foto atau video menggunakan command `.saudio`.
- Mengonversi audio menjadi Opus mono 16 kHz.
- Menambahkan metadata paket dan pembuat ke stiker.
- Mengoptimalkan hasil WebP dengan pengaturan kompresi.

### 📥 TakeServer Unified Downloader
Downloader terintegrasi menggunakan TakeServer API untuk:
- TikTok
- Instagram
- YouTube
- YouTube MP3

Media dikirim sebagai foto, video, atau audio sesuai hasil API.

### 🛠️ Tools
- **QR Code:** membuat QR Code dari teks atau tautan.
- **Kalkulator:** menghitung ekspresi matematika sederhana.
- **Remove Background:** menghapus latar belakang foto menggunakan Remove.bg API.
- **Speedtest:** mengukur ping, jitter, download, dan upload melalui Cloudflare, serta menampilkan informasi ISP dan IP publik yang disamarkan.

### 👀 Anti-Sider Grup
- Mendeteksi anggota grup yang membaca pesan melalui event receipt.
- Mendukung pemetaan LID ke JID melalui metadata grup.
- Memberikan sindiran otomatis dengan variasi pesan.
- Memiliki cooldown 60 detik per anggota per grup.
- Dapat diaktifkan atau dinonaktifkan melalui dashboard.

### 🧠 Gemini AI
- Integrasi Gemini API menggunakan model `gemini-3.1-flash-lite`.
- AI dapat diaktifkan dengan `/aistart` dan dinonaktifkan dengan `/aiend`.
- Status sesi AI disimpan dalam konfigurasi.
- Pesan biasa akan diteruskan ke AI ketika sesi aktif, selama pesan tidak diawali titik (`.`).

---

## 📋 Daftar Command

Kirim command melalui akun WhatsApp bot.

| Command | Fungsi | Penggunaan |
|---|---|---|
| `.menu` / `.help` | Menampilkan menu bot | `.menu` |
| `.ping` / `p` | Mengecek respons bot | `p` |
| `.speedtest` / `.speed` | Mengukur jaringan perangkat yang menjalankan bot | `.speedtest` |
| `.stiker` / `.sticker` | Membuat stiker foto atau video | Reply foto/video lalu `.stiker` |
| `.saudio` / `.stikeraudio` | Membuat hybrid sound sticker | Reply foto/video dengan teks atau tautan audio |
| `.brat` | Membuat stiker Brat dengan teks dan emoji | `.brat tulus 😭🗿` |
| `.smeme` | Membuat meme dari foto | Reply foto: `.smeme teks atas\|teks bawah` |
| `.tiktok` / `.tikdl` / `.tt` | Mengunduh media TikTok | `.tiktok <link>` |
| `.instagram` / `.ig` | Mengunduh media Instagram | `.ig <link>` |
| `.youtube` / `.yt` / `.ytmp4` | Mengunduh media YouTube | `.yt <link>` |
| `.ytmp3` / `.yta` | Mengunduh audio YouTube | `.ytmp3 <link>` |
| `/aistart` | Mengaktifkan Gemini AI | `/aistart` |
| `/aiend` | Menonaktifkan Gemini AI | `/aiend` |
| `.qr` / `.qrcode` | Membuat QR Code | `.qr <teks>` |
| `.kalkulator` / `.hitung` | Menghitung ekspresi matematika | `.kalkulator 12*5` |
| `.removebg` / `.nobg` | Menghapus background foto | Reply foto: `.removebg` |

### Catatan penggunaan
- Untuk `.stiker`, kirim atau reply foto/video dengan command tersebut.
- Untuk `.saudio`, reply foto atau video. Pada foto, sertakan teks untuk TTS atau tautan audio. Pada video, audio dapat diambil dari video jika tidak ada input audio tambahan.
- Untuk `.smeme`, pisahkan teks atas dan bawah menggunakan karakter `|`. Contoh: `.smeme halo|dunia`.
- Untuk `.removebg`, API Key Remove.bg harus sudah diatur melalui dashboard.
- Untuk menggunakan Gemini AI, aktifkan sesi dengan `/aistart` dan pastikan API Key sudah dikonfigurasi.

---

## ⚙️ Persyaratan

Pastikan perangkat atau server memiliki:
- Node.js dengan dukungan ES Modules.
- npm.
- FFmpeg yang dapat diakses melalui PATH.
- Koneksi internet.
- Akun WhatsApp untuk menautkan bot.

## 📦 Dependency

Library utama yang digunakan:

| Package | Kegunaan |
|---|---|
| `@whiskeysockets/baileys` | Koneksi dan komunikasi WhatsApp |
| `qrcode-terminal` | Menampilkan QR Code di terminal |
| `jimp` | Pemrosesan gambar dan stiker Brat |
| `qrcode` | Membuat QR Code |
| `axios` | HTTP request dan integrasi API |
| `fluent-ffmpeg` | Konversi media menggunakan FFmpeg |
| `node-webpmux` | Mengelola metadata stiker WebP |

Modul bawaan Node.js yang digunakan antara lain `fs`, `path`, `http`, dan `readline`.

### Instalasi dependency

Install terlebih dahulu packages ini
```
npm install @yanz_tksrv/sepuhbot
```
Atau git clone packages ini
```
git clone https://github.com/antoneeh10/sepuhbot.git
cd sepuhbot
```
Cek `package.json` menggunakan `ls` (windows powershell/linux/macos) atau menggunakan `dir` (windows) <br>
Jika proyek sudah memiliki `package.json`, jalankan:

```bash
npm install --legacy-peer-deps
```

Jika belum, inisialisasi proyek dan pasang package yang digunakan:

```bash
npm init -y
npm install @whiskeysockets/baileys qrcode-terminal jimp qrcode axios fluent-ffmpeg node-webpmux
```

Pastikan proyek dikonfigurasi untuk menggunakan ES Modules, misalnya dengan menambahkan `"type": "module"` pada `package.json`.

FFmpeg juga harus diinstal secara terpisah dan tersedia melalui PATH sistem.

---

## 🚀 Instalasi dan Menjalankan

1. Clone atau salin proyek ke perangkat/server.
2. Masuk ke folder proyek.
3. Pastikan dependency Node.js dan FFmpeg sudah tersedia.
4. Pastikan file `dashboard.html` berada di folder utama proyek.
5. Jalankan file utama bot:

```bash
node bot.js
```


6. Pilih metode login melalui terminal:
   - `1` untuk QR Code.
   - `2` untuk Pairing Code.
7. Ikuti instruksi login WhatsApp.
8. Setelah terhubung, buka dashboard di `http://localhost:3007`.

Pada eksekusi pertama, bot akan membuat `bot_config.json` secara otomatis jika file tersebut belum tersedia.

---

## 🔑 Konfigurasi

Konfigurasi disimpan pada file `bot_config.json` di folder utama proyek.

Contoh struktur konfigurasi:

```json
{
  "packName": "sound sticker",
  "authorName": "yanz",
  "aiSessionActive": false,
  "antiSider": true,
  "geminiApiKey": "API_KEY_GEMINI",
  "removeBgApiKey": "API_KEY_REMOVEBG"
}
```

| Properti | Keterangan |
|---|---|
| `packName` | Nama paket stiker |
| `authorName` | Nama pembuat stiker |
| `aiSessionActive` | Status sesi Gemini AI |
| `antiSider` | Status fitur Anti-Sider |
| `geminiApiKey` | API Key Google Gemini |
| `removeBgApiKey` | API Key Remove.bg |

Konfigurasi dapat diubah melalui dashboard tanpa mengedit file secara manual.

### Layanan eksternal

| Layanan | Kegunaan |
|---|---|
| TakeServer API | Mengambil media dari TikTok, Instagram, YouTube, dan YouTube MP3 |
| Google Gemini API | Menjalankan fitur AI |
| Remove.bg API | Menghapus background foto |
| Cloudflare Speed Test | Mengukur performa jaringan |
| ipwho.is | Mengambil informasi ISP, lokasi perkiraan, dan IP publik |

---

## 📁 Struktur File

Struktur minimum yang digunakan:

```text
project/
├── index.js
├── dashboard.html
├── package.json
├── package-lock.json
├── bot_config.json          # dibuat otomatis
└── session_qr_stiker/       # data sesi WhatsApp
```

File sementara untuk pemrosesan media dibuat di folder utama dan dihapus setelah proses berhasil.

---

## 🔒 Keamanan dan Catatan

- Jangan membagikan `bot_config.json` karena berisi API Key.
- Jangan membagikan folder `session_qr_stiker` karena berisi kredensial sesi WhatsApp.
- Jangan mengunggah API Key ke repository publik.
- Dashboard pada implementasi ini mendengarkan di `0.0.0.0:3007` dan endpoint konfigurasi tidak menunjukkan mekanisme autentikasi. Batasi akses menggunakan firewall, reverse proxy dengan autentikasi, atau jaringan tepercaya sebelum mengeksposnya ke internet.
- Bot memproses pesan yang dikirim dari akun bot sendiri (`fromMe`). Gunakan command dari akun WhatsApp yang terhubung sebagai bot.
- Keberhasilan downloader bergantung pada ketersediaan TakeServer API dan dukungan platform terkait.
- Fitur tertentu membutuhkan API Key atau koneksi ke layanan eksternal.
- Penggunaan Baileys bergantung pada kompatibilitas dengan perubahan sistem WhatsApp. Gunakan dengan memahami risiko dan ketentuan layanan yang berlaku.

---

## 📝 Lisensi dan Atribusi

Lihat pada halaman License (MIT License)
Atribusi Lihat pada halaman [ATRIBUTION](ATRIBUTION.md).

## © Credits

**antoneeh10 (Ardian)** <br>
**Sepuh Bot** — Powered by TakeServer API.

Dibuat dengan Node.js, Baileys, dan berbagai library open-source.
