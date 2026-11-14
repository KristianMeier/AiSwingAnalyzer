"""Image storage: Supabase Storage, spoken to through its S3 interface (with the boto3 library).

The backend never receives the images itself. It hands the apps short-lived **signed links**: a link that allows
one upload (or one download) of one file for a few minutes, without a password. Images are stored as
`<user id>/<analysis id>/<frame number>.jpg`, so everything of one user can be deleted at once.

Tests replace the real storage with an in-memory one through `use_storage(...)`.
"""

from functools import lru_cache
from typing import Protocol

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from app.config import get_settings

UPLOAD_LINK_SECONDS = 10 * 60
VIEW_LINK_SECONDS = 5 * 60


class Storage(Protocol):
    """What the rest of the backend needs from storage."""

    def signed_upload_url(self, key: str) -> str: ...
    def signed_view_url(self, key: str) -> str: ...
    def size(self, key: str) -> int | None: ...
    def read(self, key: str, first_bytes: int | None = None) -> bytes: ...
    def count(self, prefix: str) -> int: ...
    def delete_prefix(self, prefix: str) -> int: ...


class S3Storage:
    def __init__(self) -> None:
        s = get_settings()
        if not (s.s3_endpoint and s.s3_access_key_id and s.s3_secret_access_key):
            raise RuntimeError("S3_ENDPOINT, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must be set.")
        self.bucket = s.s3_bucket
        self.client = boto3.client(
            "s3",
            endpoint_url=s.s3_endpoint,
            region_name=s.s3_region,
            aws_access_key_id=s.s3_access_key_id,
            aws_secret_access_key=s.s3_secret_access_key,
            config=Config(
                signature_version="s3v4",
                s3={"addressing_style": "path"},  # Supabase uses path-style addresses
                # Newer AWS libraries add checksums Supabase does not understand; only send them when required.
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
            ),
        )

    def signed_upload_url(self, key: str) -> str:
        return self.client.generate_presigned_url(
            "put_object",
            Params={"Bucket": self.bucket, "Key": key, "ContentType": "image/jpeg"},
            ExpiresIn=UPLOAD_LINK_SECONDS,
        )

    def signed_view_url(self, key: str) -> str:
        return self.client.generate_presigned_url(
            "get_object", Params={"Bucket": self.bucket, "Key": key}, ExpiresIn=VIEW_LINK_SECONDS
        )

    def size(self, key: str) -> int | None:
        """Size in bytes, or None when the file does not exist."""
        try:
            return self.client.head_object(Bucket=self.bucket, Key=key)["ContentLength"]
        except ClientError as err:
            if err.response.get("Error", {}).get("Code") in ("404", "NoSuchKey", "NotFound"):
                return None
            raise

    def read(self, key: str, first_bytes: int | None = None) -> bytes:
        extra = {"Range": f"bytes=0-{first_bytes - 1}"} if first_bytes else {}
        return self.client.get_object(Bucket=self.bucket, Key=key, **extra)["Body"].read()

    def _keys(self, prefix: str) -> list[str]:
        keys: list[str] = []
        for page in self.client.get_paginator("list_objects_v2").paginate(Bucket=self.bucket, Prefix=prefix):
            keys += [o["Key"] for o in page.get("Contents", [])]
        return keys

    def count(self, prefix: str) -> int:
        return len(self._keys(prefix))

    def delete_prefix(self, prefix: str) -> int:
        """Delete every file under a prefix, e.g. all images of one user. Returns how many were deleted."""
        keys = self._keys(prefix)
        for start in range(0, len(keys), 1000):  # S3 deletes at most 1000 per call
            batch = [{"Key": k} for k in keys[start : start + 1000]]
            self.client.delete_objects(Bucket=self.bucket, Delete={"Objects": batch, "Quiet": True})
        return len(keys)


_override: Storage | None = None


def use_storage(storage: Storage | None) -> None:
    """Tests: use this storage instead of Supabase (None goes back to the real one)."""
    global _override
    _override = storage


@lru_cache
def _real_storage() -> S3Storage:
    return S3Storage()


def get_storage() -> Storage:
    return _override or _real_storage()
