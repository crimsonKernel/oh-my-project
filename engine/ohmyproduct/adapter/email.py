from __future__ import annotations

import os
import smtplib
from email.message import EmailMessage


def draft_email(to: str, subject: str, body: str) -> dict:
    """Return an email draft dict. No SMTP — owner copies and sends."""
    return {"to": to, "subject": subject, "body": body, "draft": True, "sent": False}


def send_email(to: str, subject: str, body: str, *, dry_run: bool = True) -> dict:
    """Send an email via SMTP, or return a draft dict when dry_run=True.

    Required env vars (when dry_run=False):
        OMP_SMTP_HOST   - SMTP server hostname
        OMP_SMTP_USER   - SMTP login username
        OMP_SMTP_PASS   - SMTP login password

    Optional env vars:
        OMP_SMTP_PORT   - SMTP port (default 587; use 465 for SSL)
        OMP_SMTP_FROM   - Sender address (defaults to OMP_SMTP_USER)
        OMP_SMTP_TLS    - Enable STARTTLS when "1" (default "1")
    """
    if dry_run:
        return {"to": to, "subject": subject, "body": body, "draft": True, "sent": False, "reason": "dry_run"}

    host = os.environ.get("OMP_SMTP_HOST", "")
    user = os.environ.get("OMP_SMTP_USER", "")
    password = os.environ.get("OMP_SMTP_PASS", "")

    missing = [k for k, v in [("OMP_SMTP_HOST", host), ("OMP_SMTP_USER", user), ("OMP_SMTP_PASS", password)] if not v]
    if missing:
        return {"to": to, "subject": subject, "body": body, "draft": True, "sent": False, "reason": "missing_smtp_config", "missing": missing}

    port = int(os.environ.get("OMP_SMTP_PORT", "587"))
    sender = os.environ.get("OMP_SMTP_FROM", user)
    use_tls = os.environ.get("OMP_SMTP_TLS", "1") == "1"

    msg = EmailMessage()
    msg["From"] = sender
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        if port == 465:
            smtp = smtplib.SMTP_SSL(host, port, timeout=15)
        else:
            smtp = smtplib.SMTP(host, port, timeout=15)
            if use_tls:
                smtp.starttls()
        smtp.login(user, password)
        smtp.send_message(msg)
        smtp.quit()
    except smtplib.SMTPException as exc:
        return {"to": to, "subject": subject, "body": body, "draft": True, "sent": False, "reason": "smtp_error", "error": str(exc)}

    return {"to": to, "subject": subject, "body": body, "draft": False, "sent": True, "host": host}
