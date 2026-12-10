"""
Pluggable Email Delivery Service
================================
Supports:
  - EMAIL_PROVIDER="console" (default): logs links cleanly to backend stdout (zero setup for dev)
  - EMAIL_PROVIDER="smtp": sends via standard SMTP (Gmail App Password, Mailtrap, Brevo, etc.)
  - EMAIL_PROVIDER="resend": sends via Resend HTTPS API (https://resend.com)

If smtp/resend is selected without credentials, falls back safely to console logging.
"""

import asyncio
import logging
import smtplib
from email.message import EmailMessage
from urllib.parse import quote

import requests

from app.core.config import settings

logger = logging.getLogger(__name__)


def _send_smtp_sync(to_email: str, subject: str, html_body: str, text_body: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.EMAIL_FROM
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        if settings.SMTP_USER and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)


def _send_resend_sync(to_email: str, subject: str, html_body: str, text_body: str) -> None:
    resp = requests.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "from": settings.EMAIL_FROM,
            "to": [to_email],
            "subject": subject,
            "html": html_body,
            "text": text_body,
        },
        timeout=15,
    )
    resp.raise_for_status()


async def send_email(to_email: str, subject: str, html_body: str, text_body: str) -> str:
    """
    Send an email using the configured provider.
    Returns the provider actually used ("smtp", "resend", or "console").
    """
    provider = (settings.EMAIL_PROVIDER or "console").strip().lower()

    if provider == "smtp" and settings.SMTP_HOST:
        try:
            await asyncio.to_thread(_send_smtp_sync, to_email, subject, html_body, text_body)
            return "smtp"
        except Exception as exc:
            logger.exception("SMTP delivery failed, falling back to console: %s", exc)

    elif provider == "resend" and settings.RESEND_API_KEY:
        try:
            await asyncio.to_thread(_send_resend_sync, to_email, subject, html_body, text_body)
            return "resend"
        except Exception as exc:
            logger.exception("Resend delivery failed, falling back to console: %s", exc)

    # Console fallback (default in local development)
    print(f"\n=== [EMAIL CONSOLE] To: {to_email} | Subject: {subject} ===", flush=True)
    print(text_body, flush=True)
    print("=============================================================\n", flush=True)
    return "console"


async def send_verification_email(to_email: str, full_name: str, raw_token: str) -> str:
    frontend = settings.FRONTEND_URL.rstrip("/")
    link = f"{frontend}/verify-email?token={quote(raw_token)}"
    subject = "Verify your NeuralStride 3D email"
    text_body = (
        f"Hi {full_name},\n\n"
        f"Welcome to NeuralStride 3D! Please verify your email address by opening the link below:\n\n"
        f"{link}\n\n"
        f"This link expires in 24 hours. If you did not create an account, you can ignore this email."
    )
    html_body = (
        f"<p>Hi {full_name},</p>"
        f"<p>Welcome to <strong>NeuralStride 3D</strong>! Please verify your email address by clicking below:</p>"
        f"<p><a href='{link}' style='display:inline-block;padding:10px 18px;background:#059669;color:#fff;text-decoration:none;border-radius:6px;'>Verify Email</a></p>"
        f"<p style='font-size:12px;color:#666;'>Or copy this link: {link}<br/>Expires in 24 hours.</p>"
    )
    return await send_email(to_email, subject, html_body, text_body)


async def send_password_reset_email(to_email: str, full_name: str, raw_token: str) -> str:
    frontend = settings.FRONTEND_URL.rstrip("/")
    link = f"{frontend}/reset-password?token={quote(raw_token)}"
    subject = "Reset your NeuralStride 3D password"
    text_body = (
        f"Hi {full_name},\n\n"
        f"We received a request to reset your NeuralStride 3D password. Open the link below to set a new password:\n\n"
        f"{link}\n\n"
        f"This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email."
    )
    html_body = (
        f"<p>Hi {full_name},</p>"
        f"<p>We received a request to reset your <strong>NeuralStride 3D</strong> password:</p>"
        f"<p><a href='{link}' style='display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px;'>Reset Password</a></p>"
        f"<p style='font-size:12px;color:#666;'>Or copy this link: {link}<br/>Expires in 1 hour.</p>"
    )
    return await send_email(to_email, subject, html_body, text_body)
