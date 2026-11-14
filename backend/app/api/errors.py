"""Errors in the shape the apps expect: {"error": "A message for the user."} with a fitting status code.

FastAPI's own shape is {"detail": ...}; the original SwingAnalyzer API used {"error": ...}, and the iPhone app reads
that, so we keep it.
"""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


def api_error(status: int, message: str) -> HTTPException:
    """Raise this from a route: `raise api_error(401, "Wrong email or password.")`."""
    return HTTPException(status_code=status, detail=message)


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse({"error": str(exc.detail)}, status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def invalid_input(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Show the first problem in plain words, e.g. "password: String should have at least 8 characters".
        first = exc.errors()[0]
        field = ".".join(str(p) for p in first["loc"] if p != "body")
        return JSONResponse({"error": f"{field}: {first['msg']}" if field else first["msg"]}, status_code=400)
