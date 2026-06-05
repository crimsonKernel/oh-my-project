from ohmyproduct.settings import settings


class ModelRouteError(Exception):
    pass


_OPENAI_COMPATIBLE_PREFIXED = (
    "openai/",
    "azure/",
    "anthropic/",
    "gemini/",
    "vertex_ai/",
    "bedrock/",
    "ollama/",
)


ROLE_TEMPERATURES = {
    "desire": 0.5,
    "pain_primary": 0.2,
    "pain_second": 0.2,
    "feedback": 0.0,
    "summarizer": 0.3,
}

# Static provider map for heterogeneity check (D1).
# pain_second now differentiates from pain_primary via prompt, not provider —
# both routes use the OpenAI-compatible relay so D1 collapses to identity-by-model.
ROLE_PROVIDERS = {
    "desire": "openai",
    "pain_primary": "openai",
    "pain_second": "openai",
    "feedback": "openai",
    "summarizer": "openai",
}


def get_model(role: str) -> tuple[str, dict]:
    """Return (litellm_model_str, extra_kwargs) for a role.

    Model names are entirely config-driven via OMP_LLM_MODEL_* env vars.
    pain_second falls back to pain_primary's model when unset, since
    differentiation is prompt-based.
    """
    base_url = settings.llm_base_url
    api_key = settings.llm_api_key

    role_model_map = {
        "desire": settings.llm_model_desire,
        "pain_primary": settings.llm_model_pain,
        "pain_second": settings.llm_model_pain_second or settings.llm_model_pain,
        "feedback": settings.llm_model_feedback,
        "summarizer": settings.llm_model_pain,
    }

    if role not in role_model_map:
        raise ModelRouteError(f"No route for role: {role}")

    model = role_model_map[role]
    if not model:
        raise ModelRouteError(
            f"No model configured for role {role}. Set OMP_LLM_MODEL_* env var."
        )
    if base_url and "/" not in model and not model.startswith(_OPENAI_COMPATIBLE_PREFIXED):
        # LiteLLM can route bare OpenAI model IDs through its default provider
        # path, which has shown intermittent empty-stream parsing failures
        # against OpenAI-compatible relays. An explicit provider prefix keeps
        # the custom base_url path stable while preserving env-friendly model
        # names like `gpt-5.4`.
        model = f"openai/{model}"

    kwargs: dict = {}
    if base_url:
        kwargs["base_url"] = base_url
    if api_key:
        kwargs["api_key"] = api_key
    elif settings.openai_api_key:
        kwargs["api_key"] = settings.openai_api_key

    return model, kwargs
