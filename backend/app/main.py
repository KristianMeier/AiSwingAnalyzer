"""AI Swing Analyzer backend. Vercel runs the FastAPI instance `app` in this file as one function."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import account, analyses, auth, client_log, health, payments
from app.api.errors import install_error_handlers
from app.config import get_settings

settings = get_settings()

app = FastAPI(title="AI Swing Analyzer API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

install_error_handlers(app)

# Each file in app/api/ is one area of the API.
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(account.router)
app.include_router(analyses.router)
app.include_router(payments.router)
app.include_router(client_log.router)
