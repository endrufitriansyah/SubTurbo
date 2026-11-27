# SubTurbo - Transkripsi Audio & Video ke Subtitle (Groq Whisper)

Aplikasi web modern berbasis serverless untuk mentranskripsi audio dan video ke subtitle (`.SRT`, `.VTT`) serta dokumen teks (`.TXT`) secara otomatis dan super cepat menggunakan **Groq Whisper Large v3 Turbo** API.

---

## 🌟 Fitur Utama

- **UI Dark Mode Modern & Responsif**: Tampilan bersih, elegan dengan Tailwind CSS yang nyaman diakses lewat desktop maupun smartphone.
- **Drag & Drop / File Picker**: Mendukung format file audio/video (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.mp4`) dengan validasi otomatis batas 25 MB.
- **Pilihan Bahasa**: Mendukung Bahasa Indonesia (`id`), Bahasa Inggris (`en`), dan Deteksi Otomatis (`auto`).
- **Aman (Serverless Proxy)**: `GROQ_API_KEY` disimpan aman di backend serverless Vercel (`api/transcribe.js`), tidak pernah terekspos di browser client.
- **Pemutar Audio Pratinjau Mini**: Memutar file audio langsung di browser untuk mencocokkan hasil transkripsi dan subtitle.
- **Dua Tampilan Hasil**:
  - *Teks Transkripsi (Editable)*: Area textarea yang dapat disunting langsung sebelum disalin atau diunduh.
  - *Daftar Segmen & Timestamp*: Timestamp interaktif yang dapat diklik untuk melompat ke waktu pemutaran yang sesuai.
- **3 Format Ekspor Client-Side**:
  - **`.SRT`**: SubRip Subtitle standar untuk YouTube, Premiere Pro, CapCut, DaVinci Resolve.
  - **`.VTT`**: WebVTT untuk video HTML5 web.
  - **`.TXT`**: Transkrip teks bersih tanpa format timestamp.
- **Fitur Salin Cepat**: Tombol satu-klik untuk menyalin seluruh teks hasil transkripsi.

---

## 📁 Struktur Direktori

```text
├── api/
│   ├── transcribe.js    # Vercel Serverless Function (Proxy Groq Whisper STT)
│   └── tts.js           # Vercel Serverless Function (Proxy Gemini TTS)
├── index.html           # Frontend SPA (HTML5, Tailwind CDN, Vanilla JS)
├── package.json         # Konfigurasi dependensi (formidable) & ESM
├── .env.example         # Template environment variable
├── .gitignore           # File yang diabaikan Git
└── README.md            # Dokumentasi panduan instalasi dan deployment
```

---

## 🚀 Panduan Menjalankan Secara Lokal

### 1. Prasyarat
- **Node.js** (versi 18 ke atas)
- **Vercel CLI** (opsional tapi disarankan untuk pengujian fungsi `/api` secara lokal)

### 2. Dapatkan API Key Groq Gratis
1. Buka [Groq Console](https://console.groq.com/keys).
2. Buat akun dan buat **API Key** baru (format biasanya diawali `gsk_...`).

### 3. Konfigurasi Environment Variable
Salin template `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
Buka file `.env` dan masukkan API Key Anda:
```env
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
GEMINI_API_KEY=AIza_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 4. Instalasi Dependensi
```bash
npm install
```

### 5. Jalankan Server Lokal
Gunakan Vercel CLI untuk menjalankan serverless functions dan frontend secara lokal:
```bash
npx vercel dev
```
Buka browser di `http://localhost:3000`.

---

## ☁️ Panduan Deploy ke Vercel

### Metode 1: Menggunakan Vercel Dashboard & GitHub (Disarankan)
1. Inisialisasi git dan push proyek ini ke repositori GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: inisialisasi aplikasi transkripsi subtitle Groq"
   git branch -M main
   git remote add origin <URL_REPOSITORY_ANDA>
   git push -u origin main
   ```
2. Buka [Vercel Dashboard](https://vercel.com) dan klik **Add New... > Project**.
3. Import repositori GitHub Anda.
4. Pada bagian **Environment Variables**, tambahkan:
   - **Key**: `GROQ_API_KEY`
   - **Value**: `gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx`
5. Klik **Deploy**. Selesai! Web Anda akan live dengan URL `https://nama-proyek.vercel.app`.

### Metode 2: Menggunakan Vercel CLI Langsung
1. Jalankan perintah deploy dari terminal:
   ```bash
   npx vercel
   ```
2. Tambahkan environment variable ke Vercel:
   ```bash
   npx vercel env add GROQ_API_KEY
   ```
   (Pilih Production, Preview, dan Development, lalu paste API Key Anda).
3. Deploy ke production:
   ```bash
   npx vercel --prod
   ```
