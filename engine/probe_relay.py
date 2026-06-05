"""Direct probe to relay — bypass litellm, use raw httpx, 30s hard timeout.
Streams progress to stdout with flush after every line."""
import sys, time, json, httpx

KEY = "sk-O1PqYtafUgxnRCqlPWfKwi4RSkc3zgkfMhsBUR1oukpN4bUK"
BASE = "https://aigc.x-see.cn/v1"
HEADERS = {"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}

def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)

def probe_chat(model: str, with_temp: bool, with_json: bool) -> None:
    label = f"{model} temp={with_temp} json={with_json}"
    body = {"model": model, "messages": [{"role": "user", "content": "Reply with the single word: OK"}]}
    if with_temp:
        body["temperature"] = 0.2
    if with_json:
        body["response_format"] = {"type": "json_object"}
        body["messages"][0]["content"] = 'Reply with this exact JSON: {"status":"ok"}'
    log(f"POST {label} ...")
    t0 = time.time()
    try:
        with httpx.Client(timeout=httpx.Timeout(30.0, connect=10.0)) as c:
            r = c.post(f"{BASE}/chat/completions", headers=HEADERS, json=body)
        dt = time.time() - t0
        log(f"  status={r.status_code} elapsed={dt:.1f}s")
        if r.status_code == 200:
            j = r.json()
            content = j.get("choices", [{}])[0].get("message", {}).get("content", "")
            log(f"  content={content[:80]!r}")
        else:
            log(f"  body={r.text[:200]!r}")
    except Exception as e:
        dt = time.time() - t0
        log(f"  EXCEPTION elapsed={dt:.1f}s {type(e).__name__}: {str(e)[:200]}")

def list_models() -> None:
    log("GET /v1/models ...")
    t0 = time.time()
    try:
        with httpx.Client(timeout=httpx.Timeout(15.0, connect=10.0)) as c:
            r = c.get(f"{BASE}/models", headers=HEADERS)
        dt = time.time() - t0
        log(f"  status={r.status_code} elapsed={dt:.1f}s")
        if r.status_code == 200:
            j = r.json()
            ids = [m.get("id") for m in j.get("data", [])][:30]
            log(f"  count={len(j.get('data', []))} sample={ids}")
        else:
            log(f"  body={r.text[:300]!r}")
    except Exception as e:
        dt = time.time() - t0
        log(f"  EXCEPTION elapsed={dt:.1f}s {type(e).__name__}: {str(e)[:200]}")

if __name__ == "__main__":
    list_models()
    for m in ["gpt-5.4-mini", "gpt-5.4", "gpt-5.5", "gpt-5.3-codex"]:
        probe_chat(m, with_temp=False, with_json=False)
    log("--- now with json mode ---")
    for m in ["gpt-5.4-mini", "gpt-5.4"]:
        probe_chat(m, with_temp=False, with_json=True)
    log("--- now with temperature (should fail for gpt-5*) ---")
    probe_chat("gpt-5.4-mini", with_temp=True, with_json=False)
    log("DONE")
