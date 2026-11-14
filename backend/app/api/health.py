from fastapi import APIRouter

router = APIRouter()


@router.get("/api/health")
def health() -> dict[str, str]:
    """Liveness check: Vercel and the apps can call this to see that the backend is up."""
    return {"status": "ok", "service": "ai-swing-analyzer-backend"}
