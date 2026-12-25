# TaniYa chatbot

The project includes a React chat interface and a FastAPI backend. The backend calls Gemini through LangChain; the browser never receives the Gemini API key.

## Run locally

1. Add `GEMINI_API_KEY=your-key` to the root `.env` file.
2. Install the Python requirements into your virtual environment:

   ```powershell
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

3. Start the API from the project root:

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn api:app --reload
   ```

4. In a second terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open the local URL printed by Vite (usually `http://localhost:5173`).

The chat is account-free and its history exists only in the current browser session. The React development server proxies `/api` requests to the local FastAPI server.

Run BE : .\.venv\Scripts\python.exe -m uvicorn api:app --reload
Run FE : CD frontend, npm run dev

## Improvement chatbot

- Knowledge base lokal di `data/knowledge/` digunakan untuk retrieval sebelum model menjawab.
- Tool `planting_plan` menghitung estimasi kapasitas tanam dari jenis tanaman, metode, dan luas lahan.
- API mengembalikan `sources`, `tool_used`, dan `tool_result` agar alur pengambilan jawaban dapat ditunjukkan.
- Skenario uji untuk enam kategori rubrik tersedia di `data/evaluation_cases.json`.

## Jalankan evaluasi

1. Jalankan backend dan pastikan `GEMINI_API_KEY` sudah tersedia.
2. Jalankan:

   ```powershell
   .\.venv\Scripts\python.exe evaluate_chatbot.py
   ```

3. Ringkasan respons akan tersimpan di `data/evaluation_results.json`.
