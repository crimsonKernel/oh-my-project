from pathlib import Path
from pydantic_settings import BaseSettings
from platformdirs import user_data_dir


# Resolve .env relative to this file so it works regardless of CWD.
# Try repo-root .env first (../../.env from this file), fall back to engine/.env.
_HERE = Path(__file__).resolve()
_REPO_ENV = _HERE.parent.parent.parent / ".env"
_ENGINE_ENV = _HERE.parent.parent / ".env"
_ENV_FILE = _REPO_ENV if _REPO_ENV.exists() else _ENGINE_ENV


class Settings(BaseSettings):
    app_name: str = "oh-my-product"
    data_dir: Path = Path(user_data_dir("oh-my-product"))
    db_path: Path | None = None
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model_desire: str = "gpt-4o"
    llm_model_pain: str = "gpt-4o-mini"
    llm_model_pain_second: str = ""
    llm_model_feedback: str = "gpt-4o-mini"
    log_level: str = "INFO"

    model_config = {"env_prefix": "OMP_", "env_file": str(_ENV_FILE)}

    def get_db_path(self) -> Path:
        if self.db_path:
            return self.db_path
        return self.data_dir / "omp.db"


settings = Settings()
