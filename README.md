# TaniYa

![Poster ilmiah TaniYa](TaniYa%20Poster.png)

TaniYa adalah chatbot berbahasa Indonesia yang membantu pemula memulai kebun sayur di rumah. Chatbot memberikan panduan praktis untuk menanam di pot, pekarangan, dan sistem hidroponik. Pengguna dapat bertanya tentang pemilihan tanaman, media tanam, penyiraman, pemantauan, serta langkah awal membuat rencana tanam.

## Tujuan dan pengguna

TaniYa dirancang untuk membantu orang yang ingin berkebun di rumah tetapi belum mengetahui cara memulainya. Chatbot berusaha menyesuaikan saran dengan informasi yang diberikan pengguna, seperti jenis tanaman, luas lahan, metode tanam, dan kondisi lokasi. Jika informasi belum cukup, TaniYa dapat meminta rincian tambahan. Untuk pertanyaan yang membutuhkan kepastian—misalnya dosis pupuk atau keamanan pestisida—chatbot diarahkan untuk menyampaikan keterbatasan dan menyarankan verifikasi melalui label produk atau sumber tepercaya.

## Teknologi

- **Frontend:** React untuk antarmuka percakapan.
- **Backend:** FastAPI untuk menerima pesan dan mengelola proses jawaban.
- **Model bahasa:** Gemini, diakses melalui LangChain.
- **Knowledge base:** dokumen Markdown lokal dalam folder `data/knowledge/`.
- **Evaluasi:** skenario pertanyaan dan script untuk menjalankannya melalui API.

API key Gemini dibaca oleh backend dari environment variable `GEMINI_API_KEY` atau file `.env` lokal. Kunci tersebut tidak dikirim ke browser.
Sidebar menampilkan riwayat percakapan, dapat dilipat, dan menyediakan tombol untuk memulai chat baru atau menghapus obrolan. Riwayat disimpan secara lokal di browser yang digunakan dan tidak disinkronkan ke server.

## Dependensi

Dependensi backend Python tercantum di `requirements.txt`:

- `fastapi` menyediakan API, validasi request, dan middleware CORS.
- `uvicorn` menjalankan aplikasi FastAPI sebagai server ASGI.
- `langchain` dan `langchain-google-genai` menghubungkan alur percakapan dengan model Gemini.
- `google-genai` adalah SDK Google yang digunakan integrasi Gemini.
- `pydantic` memvalidasi struktur pesan dan request API; paket ini dipasang sebagai dependensi FastAPI.

Dependensi frontend dikelola terpisah melalui `frontend/package.json`:

- `react` dan `react-dom` membangun antarmuka chatbot.
- `react-markdown` dan `remark-gfm` menampilkan jawaban Markdown, termasuk format tabel dan daftar.
- `vite` dan `@vitejs/plugin-react` menjalankan server pengembangan serta proses build React.
- `tailwindcss` dan `@tailwindcss/vite` menyediakan styling antarmuka.
- `oxlint` menjalankan pemeriksaan lint.
- `@types/react` dan `@types/react-dom` menyediakan deklarasi tipe React untuk perkakas pengembangan.

Instal dependensi backend dengan `pip install -r requirements.txt` dari root proyek. Untuk frontend, jalankan `npm install` dari folder `frontend`. Dependensi eksperimen yang dipasang langsung dari notebook mungkin tidak tercantum di kedua manifest tersebut.

## Cara kerja sistem

1. Pengguna mengirim pertanyaan melalui antarmuka React.
2. Frontend mengirim pesan dan riwayat percakapan ke endpoint `POST /api/chat`.
3. Backend membandingkan kata-kata pada pertanyaan terbaru dengan judul dan isi bagian-bagian dalam dokumen knowledge base.
4. Backend memilih hingga tiga bagian dengan kecocokan kata tertinggi sebagai konteks tambahan.
5. Jika pertanyaan menyebut jenis tanaman yang didukung, backend dapat menjalankan kalkulator rencana tanam berdasarkan tanaman dan luas lahan yang terdeteksi.
6. Riwayat percakapan, konteks knowledge base, dan hasil kalkulator (jika ada) dikirim ke Gemini melalui LangChain.
7. Backend mengembalikan jawaban beserta sumber knowledge base dan informasi penggunaan kalkulator. Frontend menampilkan hasil kalkulator dalam kartu khusus yang terpisah dari jawaban chat.

### Knowledge base

Dokumen lokal saat ini meliputi:

- `data/knowledge/menanam-sayuran-rumahan.md`
- `data/knowledge/hidroponik-pemula.md`
- `data/knowledge/jadwal-tanam.md`

Pencarian menggunakan pencocokan kata sederhana, bukan embedding atau vector database. Karena itu, retrieval dapat melewatkan dokumen yang maknanya relevan tetapi menggunakan kata berbeda. Konteks lokal membantu mengarahkan jawaban, namun model masih dapat menggunakan pengetahuan umumnya.

### Kalkulator rencana tanam

Kalkulator backend mengenali sejumlah nama tanaman dan mengambil informasi luas lahan dari pertanyaan. Untuk pertanyaan yang cocok, kalkulator menghasilkan perkiraan kapasitas tanam, jarak tanam, metode, dan waktu pemeriksaan berikutnya. Pengenalan informasi ini menggunakan pola teks yang ditentukan di backend; hasilnya merupakan estimasi awal, bukan rekomendasi agronomi yang berlaku untuk semua varietas dan kondisi.

## Pengujian

Contoh pertanyaan dan perilaku jawaban yang diharapkan tersimpan di `data/evaluation_cases.json`. Skenario mencakup pertanyaan dasar, pertanyaan dengan konteks, percakapan lanjutan, pertanyaan ambigu, pertanyaan di luar pertanian rumahan, dan pertanyaan yang membutuhkan pengakuan keterbatasan.

Script `evaluate_chatbot.py` mengirim skenario tersebut ke backend dan menyimpan respons ke `data/evaluation_results.json`. Script menjalankan setiap skenario sebagai satu pertanyaan baru; percakapan lanjutan perlu dicoba secara langsung melalui antarmuka. Status sukses hanya menunjukkan permintaan berhasil memperoleh respons, bukan bahwa isi jawabannya sudah dinilai benar. Tinjau respons secara manual.

## Menjalankan secara lokal

### Persiapan

Pastikan Python, Node.js, dan npm sudah tersedia. Atur `GEMINI_API_KEY` pada environment backend atau simpan secara lokal dalam file `.env` di root project. Jangan membagikan atau mengunggah file `.env` yang berisi kredensial.

### Backend

Dari root project, instal dependensi dan jalankan API:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn api:app --reload
```

API berjalan di `http://127.0.0.1:8000`. Endpoint `http://127.0.0.1:8000/api/health` dapat digunakan untuk memeriksa statusnya.

### Frontend

Buka terminal kedua:

```powershell
cd frontend
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173`. Saat development, Vite meneruskan request `/api` ke backend FastAPI.

### Menjalankan skenario evaluasi

Dengan backend aktif dan API key tersedia, jalankan dari root project:

```powershell
.\.venv\Scripts\python.exe evaluate_chatbot.py
```

Script memerlukan akses jaringan untuk menghubungi model Gemini.

## Deploy ke Vercel

`vercel.json` mengonfigurasi Vercel Services (Beta) untuk membangun frontend Vite dari `frontend/` dan backend FastAPI dari root repository. Permintaan `/api/*` diteruskan ke backend; rute lainnya dilayani frontend pada domain yang sama.

1. Push repository ke GitHub, lalu import repository tersebut sebagai project baru di Vercel.
2. Pastikan **Root Directory** project adalah root repository dan Vercel Services tersedia/aktif untuk project.
3. Tambahkan environment variable `GEMINI_API_KEY` di **Project Settings → Environment Variables** untuk environment yang akan digunakan. Jangan menambahkan awalan `VITE_` atau menyimpan key di repository.
4. Deploy project. Uji `https://<domain>/api/health` dan buka `https://<domain>` untuk mencoba chatbot.

Vercel Services saat ini berstatus Beta. Detail konfigurasi layanan dan routing berada di [`vercel.json`](vercel.json).

## Struktur project

```text
api.py                         Backend API, retrieval, dan kalkulator rencana tanam
evaluate_chatbot.py            Script untuk menjalankan skenario evaluasi
data/evaluation_cases.json     Pertanyaan uji dan perilaku yang diharapkan
data/evaluation_results.json   Hasil eksekusi skenario
data/knowledge/                Dokumen panduan pertanian lokal
frontend/src/App.jsx            Antarmuka percakapan React
requirements.txt               Dependensi Python
frontend/package.json          Dependensi dan perintah frontend
```
