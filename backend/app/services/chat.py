"""Chat with the AI coach about one analysis. Each message costs 1 credit; the answer streams back as it is written.

If Claude fails before writing anything, the credit is given back and the question is removed again.
"""

import uuid
from collections.abc import Iterator

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import Analysis, ChatMessage
from app.services.claude import get_claude
from app.services.credits import refund_credit
from app.services.log import error_detail, log_event
from app.services.prompts import chat_system_prompt

HISTORY_LIMIT = 20  # earlier messages sent along, so the coach remembers the conversation


def answer(db: Session, user_id: uuid.UUID, analysis: Analysis, question: str) -> Iterator[str]:
    """Save the question, then yield Claude's answer piece by piece and save it. The credit is already spent."""
    history = list(
        db.scalars(select(ChatMessage).where(ChatMessage.analysis_id == analysis.id).order_by(ChatMessage.created_at))
    )
    asked = ChatMessage(analysis_id=analysis.id, role="user", content=question)
    db.add(asked)
    db.commit()

    messages = [{"role": m.role, "content": m.content} for m in history[-HISTORY_LIMIT:]]
    messages.append({"role": "user", "content": question})
    system = chat_system_prompt(analysis.handedness, analysis.score, analysis.metrics, analysis.result)

    written = ""
    try:
        for piece in get_claude().chat(get_settings().analysis_model_paid, system, messages):
            written += piece
            yield piece
        db.add(ChatMessage(analysis_id=analysis.id, role="assistant", content=written))
        db.commit()
    except Exception as err:  # noqa: BLE001 - the user gets a readable message in the chat
        db.rollback()
        log_event(db, "error", "chat.failed", user_id=user_id, analysis_id=analysis.id, message=str(err),
                  detail={"answeredChars": len(written), **error_detail(err)})
        if not written:
            # Nothing was answered: give the credit back and forget the question.
            refund_credit(db, user_id)
            db.delete(db.merge(asked))
            db.commit()
        yield f"{chr(10) * 2 if written else ''}[Error: {err}]"
