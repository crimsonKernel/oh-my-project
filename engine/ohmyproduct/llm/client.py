import asyncio
from .models import get_model, ModelRouteError, ROLE_TEMPERATURES, ROLE_PROVIDERS

RETRY_DELAYS = [60, 300, 900, 3600, 21600]


def _supports_temperature(model: str) -> bool:
    """gpt-5 family (incl. gpt-5-codex and relay-specific variants like
    gpt-5.2/5.3/5.4/5.5) only accepts temperature=1, so we omit the kwarg
    entirely and let the server use its default."""
    if not model:
        return True
    bare = model.split("/", 1)[1] if "/" in model else model
    return not bare.lower().startswith("gpt-5")


async def invoke(
    role: str,
    messages: list[dict],
    run_used: set[str] | None = None,
    temperature: float | None = None,
    json_mode: bool = True,
) -> str:
    model, kwargs = get_model(role)

    provider = ROLE_PROVIDERS.get(role, "openai")
    key = f"{provider}:{model}"
    if run_used is not None:
        if key in run_used:
            raise ModelRouteError(f"Duplicate model+provider in one run: {key}")
        run_used.add(key)

    temp = temperature if temperature is not None else ROLE_TEMPERATURES.get(role, 0.7)

    call_kwargs = dict(kwargs)
    response_format = {"type": "json_object"} if json_mode and provider != "anthropic" else None

    last_err: Exception | None = None
    for attempt, delay in enumerate(RETRY_DELAYS):
        try:
            if provider != "openai":
                raise ModelRouteError(f"Unsupported provider for packaged engine: {provider}")
            from openai import AsyncOpenAI

            client = AsyncOpenAI(
                api_key=call_kwargs.get("api_key"),
                base_url=call_kwargs.get("base_url") or None,
                timeout=60,
            )
            request_model = model.split("/", 1)[1] if model.startswith("openai/") else model
            request_kwargs = {}
            if response_format:
                request_kwargs["response_format"] = response_format
            if _supports_temperature(request_model):
                request_kwargs["temperature"] = temp
            resp = await client.chat.completions.create(
                model=request_model,
                messages=messages,
                **request_kwargs,
            )
            return resp.choices[0].message.content or ""
        except Exception as e:
            last_err = e
            if attempt < len(RETRY_DELAYS) - 1:
                await asyncio.sleep(delay)
    raise last_err  # type: ignore[misc]


def invoke_sync(role: str, messages: list[dict], **kwargs) -> str:
    """Sync wrapper for non-async callers."""
    return asyncio.run(invoke(role, messages, **kwargs))
