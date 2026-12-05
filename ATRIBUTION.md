# attribution

dokumen ini berisi atribusi untuk library, layanan, dan aset pihak ketiga yang digunakan atau diakses oleh proyek bot WhatsApp ini.

## 1. third-party libraries

proyek ini menggunakan beberapa package berikut:

| package | kegunaan |
|---|---|
| [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys) | koneksi WhatsApp Web dan pengiriman/penerimaan pesan |
| [qrcode-terminal](https://www.npmjs.com/package/qrcode-terminal) | menampilkan QR code di terminal |
| [jimp](https://www.npmjs.com/package/jimp) | pemrosesan dan manipulasi gambar |
| [qrcode](https://www.npmjs.com/package/qrcode) | membuat QR code |
| [axios](https://www.npmjs.com/package/axios) | HTTP client untuk request API |
| [fluent-ffmpeg](https://github.com/fluent-ffmpeg/node-fluent-ffmpeg) | integrasi FFmpeg dari Node.js |
| [node-webpmux](https://github.com/Purukitto/node-webpmux) | membaca dan memodifikasi metadata WebP |

package tersebut merupakan proyek pihak ketiga dan tetap berada di bawah lisensi masing-masing. silakan periksa berkas lisensi dari versi package yang benar-benar terpasang sebelum melakukan distribusi.

## 2. software eksternal

- [FFmpeg](https://ffmpeg.org/) — pemrosesan dan konversi media, termasuk WebP dan audio Opus.
- [Twemoji](https://github.com/jdecked/twemoji) — fallback gambar emoji melalui CDN jsDelivr. aset Twemoji memiliki ketentuan lisensi tersendiri.
- [Google Translate Text-to-Speech](https://translate.google.com/) — endpoint TTS yang digunakan oleh fitur sound sticker.

## 3. layanan dan API pihak ketiga

proyek ini mengirim request ke layanan berikut untuk menjalankan fitur tertentu:

| layanan | penggunaan |
|---|---|
| [TakeServer API](https://apis-tkzrv.takeserver.web.id/) | downloader TikTok, Instagram, YouTube, dan YouTube MP3 |
| [Google Gemini API](https://ai.google.dev/) | fitur AI chat |
| [remove.bg](https://www.remove.bg/) | menghapus latar belakang gambar |
| [ImgBB](https://imgbb.com/) | mengunggah gambar sementara untuk fitur meme |
| [MemeGen](https://memegen.link/) | membuat gambar meme |
| [Cloudflare Speed Test](https://speed.cloudflare.com/) | pengukuran ping, download, dan upload |
| [ipwho.is](https://ipwho.is/) | informasi jaringan/IP publik |
| [EmojiCDN](https://emojicdn.elk.sh/) | mengambil gambar emoji bergaya Apple |

layanan-layanan tersebut bukan bagian dari kode inti proyek dan memiliki ketentuan penggunaan, kebijakan privasi, serta batas pemakaian masing-masing. penggunaan API dapat berubah atau dihentikan sewaktu-waktu oleh penyedianya.

## 4. merek dagang

WhatsApp, Instagram, TikTok, YouTube, Google, Gemini, Cloudflare, dan nama produk atau layanan lain yang disebutkan merupakan merek dagang atau merek milik pemegang hak masing-masing.

proyek ini merupakan proyek independen dan tidak berafiliasi, disponsori, atau didukung secara resmi oleh Meta/WhatsApp maupun penyedia layanan pihak ketiga yang disebutkan.

## 5. lisensi proyek

kode asli proyek ini didistribusikan berdasarkan lisensi yang tercantum dalam [`LICENSE.md`](./LICENSE.md).

lisensi proyek ini tidak menggantikan atau mengubah lisensi, hak cipta, maupun ketentuan penggunaan komponen dan layanan pihak ketiga.

---

**catatan:** atribusi ini disusun berdasarkan integrasi yang terlihat pada source code proyek. periksa kembali dependensi dan layanan yang aktif pada versi yang akan dirilis, lalu tambahkan atau perbarui atribusi jika ada komponen baru.
