"""Probe through the engine's actual llm.client.invoke path.
Streams progress to stdout (unbuffered)."""
import sys, os, time, asyncio

# Set env exactly like the E2E test does
os.environ["OMP_LLM_BASE_URL"] = "https://aigc.x-see.cn/v1"
os.environ["OMP_LLM_API_KEY"] = "sk-O1PqYtafUgxnRCqlPWfKwi4RSkc3zgkfMhsBUR1oukpN4bUK"
os.environ["OMP_OPENAI_API_KEY"] = "sk-O1PqYtafUgxnRCqlPWfKwi4RSkc3zgkfMhsBUR1oukpN4bUK"
os.environ["OMP_LLM_MODEL_DESIRE"] = "gpt-5.4"
os.environ["OMP_LLM_MODEL_PAIN"] = "gpt-5.4-mini"
os.environ["OMP_LLM_MODEL_FEEDBACK"] = "gpt-5.4-mini"
os.environ["OMP_LLM_MODEL_PAIN_SECOND"] = "gpt-5.5"

def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)

async def main():
    log("import settings + models + client")
    from ohmyproduct.settings import get_settings
    s = get_settings()
    log(f"  base_url={s.llm_base_url!r} key_prefix={s.llm_api_key[:10]!r}")
    log(f"  model_desire={s.llm_model_desire!r} pain={s.llm_model_pain!r} ps={s.llm_model_pain_second!r}")

    from ohmyproduct.llm.models import get_model, ROLE_PROVIDERS, ROLE_TEMPERATURES
    for role in ["desire", "pain_primary", "pain_second", "feedback"]:
        m, kw = get_model(role)
        log(f"  role={role} model={m!r} kwargs_keys={list(kw.keys())}")

    from ohmyproduct.llm import client
    for role in ["desire", "pain_primary", "pain_second", "feedback"]:
        log(f"  invoking role={role} ...")
        t0 = time.time()
        try:
            out = await client.invoke(role, [{"role": "user", "content": 'Reply with this exact JSON: {"role":"' + role + '"}'}])
            dt = time.time() - t0
            log(f"  OK elapsed={dt:.1f}s out={out[:80]!r}")
        except Exception as e:
            dt = time.time() - t0
            log(f"  FAIL elapsed={dt:.1f}s {type(e).__name__}: {str(e)[:200]}")
    log("DONE")

asyncio.run(main())
