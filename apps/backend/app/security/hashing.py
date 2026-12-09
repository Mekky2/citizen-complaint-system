"""Password hashing — bcrypt via passlib. Never store or log a plaintext password."""

from passlib.context import CryptContext
from passlib.exc import UnknownHashError

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Sentinel password_hash values written by scripts/seed.ts for accounts whose
# credential lives in Supabase Auth (GoTrue) or that have no local password.
# They must fail login cleanly (401), never raise out of passlib as a 500.
_NON_LOCAL_HASH_SENTINELS = frozenset({"supabase-auth-managed", "anonymous-citizen-submission"})


def hash_password(plain_password: str) -> str:
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    if not password_hash or password_hash in _NON_LOCAL_HASH_SENTINELS:
        return False
    try:
        return pwd_context.verify(plain_password, password_hash)
    except UnknownHashError:
        return False
