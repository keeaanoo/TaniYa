# Perubahan Project TaniYa

Dokumen ini merangkum perubahan yang diterapkan untuk meningkatkan implementasi chatbot TaniYa agar lebih sesuai dengan rubrik penilaian UAS.

## Ringkasan Improvement

Project dikembangkan dari chatbot generatif sederhana menjadi chatbot pertanian rumahan dengan tiga peningkatan utama:

1. Retrieval knowledge base lokal.
2. Tool perencanaan tanam.
3. Data serta script evaluasi untuk enam kategori pengujian rubrik.

## Knowledge Base dan RAG Sederhana

Sumber pengetahuan disimpan dalam format Markdown pada folder `data/knowledge/`:

- `menanam-sayuran-rumahan.md`
- `hidroponik-pemula.md`
- `jadwal-tanam.md`

Backend memuat seluruh bagian knowledge base sebagai chunk. Saat pengguna mengirim pertanyaan, backend melakukan pencocokan kata penting antara pertanyaan dan isi knowledge base. Maksimal tiga chunk paling relevan kemudian dimasukkan ke konteks prompt model sebagai referensi.

Respons API sekarang juga mengembalikan daftar sumber yang digunakan, sehingga pengguna dapat melihat asal pengetahuan yang mendukung jawaban.

## Tool Perencanaan Tanam

Backend memiliki tool `planting_plan` yang menerima informasi dari pertanyaan pengguna, terutama:

- Jenis tanaman.
- Metode tanam.
- Luas lahan.

Contoh hasil tool:

- Jenis tanaman.
- Metode pekarangan atau hidroponik.
- Luas lahan dalam meter persegi.
- Estimasi jumlah tanaman.
- Jarak tanam yang direkomendasikan.
- Waktu pengecekan berikutnya.

Apabila pertanyaan menyebut tanaman yang didukung dan informasi yang cukup, hasil tool dimasukkan ke konteks model. Informasi penggunaan tool ditampilkan pada antarmuka React.

## Integrasi Frontend

Frontend [App.jsx](frontend/src/App.jsx) diperbarui untuk menampilkan:

- Nama sumber knowledge base.
- Indikator bahwa tool rencana tanam digunakan.
- Respons model dalam format Markdown.

## Evaluasi Sesuai Rubrik

File `data/evaluation_cases.json` berisi enam kategori pengujian:

1. Basic Information Query.
2. Contextual Question.
3. Multi-turn Conversation.
4. Ambiguous Question.
5. Out-of-Domain Question.
6. Knowledge Limitation.

Setiap skenario memuat pertanyaan, kategori, dan hasil yang diharapkan.

Script `evaluate_chatbot.py` mengirim seluruh skenario ke endpoint `/api/chat` dan menyimpan hasil ke `data/evaluation_results.json`.

## Penanganan Error

Perubahan backend mencakup:

- Respons HTTP 502 jika model AI gagal memproses permintaan.
- Pesan error yang dapat ditampilkan oleh frontend.
- Validasi bahwa pesan terakhir adalah pertanyaan user.
- Konfigurasi CORS yang mendukung URL frontend melalui environment variable `FRONTEND_URL`.
- Dukungan penyajian build frontend melalui FastAPI apabila folder `frontend/dist` tersedia.

## Keamanan Kredensial

API key tetap dibaca dari environment variable atau file `.env` pada server. Kredensial tidak dikirim ke frontend atau disimpan pada source code React.

## Cara Menjalankan Evaluasi

Pastikan API sudah berjalan dan `GEMINI_API_KEY` tersedia, kemudian jalankan:

```powershell
.\.venv\Scripts\python.exe evaluate_chatbot.py
```

Ringkasan evaluasi tersimpan pada:

```text
data/evaluation_results.json
```
