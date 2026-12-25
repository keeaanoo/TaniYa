import os
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from pydantic import BaseModel, Field


env_path = Path(__file__).with_name(".env")
if env_path.is_file():
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.lstrip().startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())

SYSTEM_PROMPT = """Anda adalah asisten pertanian rumahan untuk pemula di Indonesia.
Bantu pengguna menanam sayuran di rumah, baik dengan hidroponik maupun di pekarangan.
Berikan panduan yang praktis, bertahap, dan menggunakan bahasa sederhana.
Tanyakan kondisi penting seperti lokasi, luas lahan, paparan matahari, tanaman yang ingin ditanam,
serta anggaran jika informasi itu diperlukan.
Jangan mengarang dosis pupuk atau pestisida. Jika informasi belum cukup atau perlu verifikasi,
katakan dengan jelas dan sarankan sumber pertanian tepercaya."""

app = FastAPI(title="TaniYa Chat API")

allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
configured_origin = os.getenv("FRONTEND_URL")
if configured_origin:
    allowed_origins.append(configured_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=30)


@dataclass(frozen=True)
class KnowledgeChunk:
    source: str
    title: str
    text: str


def load_knowledge_chunks() -> list[KnowledgeChunk]:
    knowledge_dir = Path(__file__).with_name("data") / "knowledge"
    chunks: list[KnowledgeChunk] = []
    if not knowledge_dir.is_dir():
        return chunks

    for path in sorted(knowledge_dir.glob("*.md")):
        title = ""
        source = path.stem
        section_text: list[str] = []
        for raw_line in path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if line.startswith("# "):
                title = line.removeprefix("# ").strip()
            elif line.startswith("## "):
                if section_text:
                    chunks.append(KnowledgeChunk(source=source, title=title, text="\n".join(section_text).strip()))
                section_text = [line.removeprefix("## ").strip()]
            elif line:
                section_text.append(line)
        if section_text:
            chunks.append(KnowledgeChunk(source=source, title=title, text="\n".join(section_text).strip()))
    return chunks


@lru_cache
def get_knowledge_chunks() -> tuple[KnowledgeChunk, ...]:
    return tuple(load_knowledge_chunks())


def normalize(text: str) -> set[str]:
    words = re.findall(r"[A-Za-z0-9]+", text.lower())
    stop_words = {
        "dan", "yang", "untuk", "dari", "dengan", "atau", "saya", "cara", "berapa",
        "bagaimana", "apakah", "bisa", "ingin", "di", "ke", "ke", "nya", "the", "a",
    }
    return {word for word in words if len(word) > 2 and word not in stop_words}


def retrieve_knowledge(query: str, limit: int = 3) -> list[KnowledgeChunk]:
    query_words = normalize(query)
    if not query_words:
        return []
    scored: list[tuple[int, KnowledgeChunk]] = []
    for chunk in get_knowledge_chunks():
        chunk_words = normalize(f"{chunk.title} {chunk.text}")
        score = len(query_words & chunk_words)
        if score:
            scored.append((score, chunk))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [chunk for _, chunk in scored[:limit]]


def build_planting_plan(query: str) -> dict[str, object] | None:
    crop_match = re.search(
        r"\b(sawi|bayam|kangkung|selada|tomat|cabai|cabai|cabe|mentimun|timun|kailan|pakcoy)\b",
        query.lower(),
    )
    if not crop_match:
        return None

    crop = crop_match.group(1).replace("cabe", "cabai").replace("timun", "mentimun")
    method = "hidroponik" if "hidroponik" in query.lower() else "pekarangan"
    area_match = re.search(r"(\d+(?:[.,]\d+)?)\s*(m2|meter persegi|m²)", query.lower())
    area_m2 = float(area_match.group(1).replace(",", ".")) if area_match else 1.0
    area_m2 = max(0.5, area_m2)

    spacing_m = 0.25
    planting_capacity = max(1, int(area_m2 / (spacing_m * spacing_m)))
    return {
        "crop": crop,
        "method": method,
        "area_m2": round(area_m2, 2),
        "estimated_plants": planting_capacity,
        "recommended_spacing_cm": 25,
        "next_check": "5-7 hari setelah semai",
    }


@lru_cache
def get_chat_model() -> ChatGoogleGenerativeAI:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in the server environment.",
        )
    return ChatGoogleGenerativeAI(
        model="models/gemini-3.5-flash-lite",
        google_api_key=api_key,
    )


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/chat")
async def chat(request: ChatRequest) -> dict[str, object]:
    if request.messages[-1].role != "user":
        raise HTTPException(status_code=400, detail="The last message must be from the user.")

    user_query = request.messages[-1].content
    chunks = retrieve_knowledge(user_query)
    planting_plan = build_planting_plan(user_query)

    history = [
        HumanMessage(content=message.content)
        if message.role == "user"
        else AIMessage(content=message.content)
        for message in request.messages
    ]

    context = ""
    if chunks:
        context = "\n\nKonteks pengetahuan lokal:\n" + "\n\n".join(
            f"[Sumber: {chunk.source} - {chunk.title}]\n{chunk.text}" for chunk in chunks
        )

    tool_context = ""
    if planting_plan:
        tool_context = "\n\nHasil tool perencanaan lokal:\n" + str(planting_plan)

    try:
        response = await get_chat_model().ainvoke([
            SystemMessage(content=SYSTEM_PROMPT + context + tool_context),
            *history,
        ])
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Model AI tidak dapat menjawab sementara. Silakan coba lagi. ({type(exc).__name__})",
        ) from exc

    source_ids = sorted({f"{chunk.source}: {chunk.title}" for chunk in chunks})
    return {
        "reply": response.text,
        "sources": source_ids,
        "tool_used": "planting_plan" if planting_plan else None,
        "tool_result": planting_plan,
    }


frontend_dist = Path(__file__).with_name("frontend") / "dist"
if (frontend_dist / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=frontend_dist / "assets"), name="frontend-assets")

    @app.get("/", include_in_schema=False)
    def frontend_index() -> FileResponse:
        return FileResponse(frontend_dist / "index.html")
