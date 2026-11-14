"""Passwords: only a bcrypt hash is stored, never the password itself.

bcrypt is the same method the original SwingAnalyzer used, so passwords of moved-over accounts keep working.
"""

import bcrypt

# Cost 12: slow enough to make guessing expensive, fast enough for a login (about 0.2 s).
_ROUNDS = 12

# Checked against when the email does not exist, so a login for an unknown email takes as long as a wrong password.
# Otherwise the response time would reveal which emails have an account.
_DUMMY_HASH = bcrypt.hashpw(b"not-a-real-password", bcrypt.gensalt(_ROUNDS))


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(_ROUNDS)).decode()


def check_password(password: str, password_hash: str | None) -> bool:
    """True when the password matches. Pass None as the hash when the account does not exist."""
    hashed = password_hash.encode() if password_hash else _DUMMY_HASH
    ok = bcrypt.checkpw(password.encode(), hashed)
    return ok and password_hash is not None
