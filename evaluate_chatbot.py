import json
from pathlib import Path
from urllib.request import Request, urlopen


API_URL = "http://127.0.0.1:8000/api/chat"
CASES_PATH = Path(__file__).with_name("data") / "evaluation_cases.json"
REPORT_PATH = Path(__file__).with_name("data") / "evaluation_results.json"


def run_case(case: dict[str, str]) -> dict[str, object]:
    payload = json.dumps({
        "messages": [{"role": "user", "content": case["question"]}],
    }).encode("utf-8")
    request = Request(API_URL, data=payload, headers={"Content-Type": "application/json"})

    try:
        with urlopen(request, timeout=60) as response:
            result = json.loads(response.read().decode("utf-8"))
        status = "success"
        error = None
    except Exception as exc:
        result = {}
        status = "error"
        error = f"{type(exc).__name__}: {exc}"

    return {
        "category": case["category"],
        "question": case["question"],
        "expected": case["expected"],
        "status": status,
        "error": error,
        "reply": result.get("reply"),
        "sources": result.get("sources", []),
        "tool_used": result.get("tool_used"),
    }


def main() -> None:
    cases = json.loads(CASES_PATH.read_text(encoding="utf-8"))
    report = [run_case(case) for case in cases]
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    success_count = sum(item["status"] == "success" for item in report)
    print(f"Hasil: {success_count}/{len(report)} skenario berhasil dijalankan.")
    print(f"Laporkan hasil di: {REPORT_PATH}")


if __name__ == "__main__":
    main()
