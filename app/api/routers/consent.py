from fastapi import APIRouter
from pydantic import BaseModel

from app.services import feature_events

router = APIRouter(prefix="/consent", tags=["consent"])


class UsageConsent(BaseModel):
    enabled: bool


@router.get("/usage")
def get_usage_consent():
    """Whether the user has answered the usage question, and their answer."""
    return feature_events.get_consent()


@router.put("/usage")
def set_usage_consent(body: UsageConsent):
    """Save the user's answer. No usage is recorded unless it is yes."""
    return feature_events.set_consent(body.enabled)
