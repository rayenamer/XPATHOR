"""The Thunder-X service: every HTTP endpoint, in one place.

    POST   /sessions                    open a browser window on a URL
    POST   /sessions/{id}/navigate      send that window back to a URL
    DELETE /sessions/{id}               close the window (its history stays)
    POST   /run                         one instruction -> a verified XPath (thunderx/pipeline.py)
    GET    /logs/...                    the recorded history (thunderx/logs_db/api.py)
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from thunderx import pipeline
from thunderx.logs_db import services as logs_db
from thunderx.logs_db.api import router as logs_db_router
from thunderx.page_extractor import services as page_extractor
from thunderx.page_extractor.models import SessionInfo


@asynccontextmanager
async def lifespan(app: FastAPI):
    logs_db.init_db()                  # data/logs.db and its tables, if they don't exist yet
    logs_db.close_open_sessions()      # windows from the previous run of the service are gone
    yield
    await page_extractor.close_all()   # don't leave browser windows behind


app = FastAPI(title="Thunder-X", version="0.1.0", summary="Natural language -> tested XPath", lifespan=lifespan)
app.include_router(logs_db_router)


class NavigateRequest(BaseModel):
    url: str


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/sessions", response_model=SessionInfo, tags=["sessions"])
async def open_session(request: pipeline.OpenRequest) -> SessionInfo:
    """Open a browser window on a URL, and record the session under its title."""
    return await pipeline.open_session(request.url, title=request.title, headless=request.headless)


@app.post("/sessions/{session_id}/navigate", response_model=SessionInfo, tags=["sessions"])
async def navigate(session_id: str, request: NavigateRequest) -> SessionInfo:
    """Send the session's window to a URL (Run all starts again from the first page)."""
    try:
        return await page_extractor.navigate(session_id, request.url)
    except page_extractor.SessionNotFound:
        raise HTTPException(404, f"no session {session_id}")


@app.delete("/sessions/{session_id}", tags=["sessions"])
async def close_session(session_id: str) -> dict:
    """Close the browser window. The session's history stays in LogsDb."""
    try:
        await pipeline.close_session(session_id)
    except page_extractor.SessionNotFound:
        raise HTTPException(404, f"no session {session_id}")
    return {"closed": session_id}


@app.post("/run", response_model=pipeline.RunResponse, tags=["pipeline"])
async def run(request: pipeline.RunRequest) -> pipeline.RunResponse:
    """The whole pipeline on the page open in a session -> {action, xpath, value, confidence, status, run_id}.

    mode "validate" checks the XPath only; "act" also does the action and checks it worked.
    The run is recorded in LogsDb under the session's prompt at `position`.
    """
    try:
        return await pipeline.run_in_session(request.session_id, request.position, request.instruction, request.mode)
    except page_extractor.SessionNotFound:
        raise HTTPException(404, f"no session {request.session_id}")
