from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    DATABASE_URL: str
    SECRET_KEY: str
    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    ALLOWED_EMAIL_DOMAINS: str = "students.iitmandi.ac.in"
    FRONTEND_URL: str = "http://localhost:5173"

    @property
    def allowed_domains(self) -> set[str]:
        return {d.strip().lower() for d in self.ALLOWED_EMAIL_DOMAINS.split(",") if d.strip()}


settings = Settings()