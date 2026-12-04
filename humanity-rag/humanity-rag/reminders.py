"""Rappels de visites : WhatsApp (Twilio) et Telegram, 10 min avant l'heure.

Exigence du projet : « l'utilisateur programme un rappel ; l'agent IA le
prévient 10 minutes avant sur WhatsApp et Telegram et lui donne le lien ».
Ici, le rappel pointe vers une salle du musée (details.html?slug=...).
"""
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone

import requests

import config


def _conn():
    c = sqlite3.connect(config.REMINDERS_DB)
    c.row_factory = sqlite3.Row
    c.execute("""CREATE TABLE IF NOT EXISTS reminders(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        slug TEXT,
        visit_at TEXT NOT NULL,      -- ISO 8601 UTC : heure de la visite
        channel TEXT NOT NULL,       -- 'whatsapp' | 'telegram' | 'both'
        phone TEXT,                  -- ex. +21612345678
        telegram_chat_id TEXT,
        sent INTEGER DEFAULT 0)""")
    return c


def parse_dt(value: str) -> datetime:
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def create(title, visit_at, channel, slug=None, phone=None, telegram_chat_id=None) -> int:
    if channel not in ("whatsapp", "telegram", "both"):
        raise ValueError("channel doit valoir whatsapp, telegram ou both")
    if channel in ("whatsapp", "both") and not phone:
        raise ValueError("phone requis pour WhatsApp")
    if channel in ("telegram", "both") and not telegram_chat_id:
        raise ValueError("telegram_chat_id requis pour Telegram")
    when = parse_dt(visit_at).astimezone(timezone.utc).isoformat()
    with _conn() as c:
        cur = c.execute("INSERT INTO reminders(title,slug,visit_at,channel,phone,telegram_chat_id)"
                        " VALUES(?,?,?,?,?,?)", (title, slug, when, channel, phone, telegram_chat_id))
        return cur.lastrowid


def list_all():
    with _conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM reminders ORDER BY visit_at")]


def delete(rid: int) -> bool:
    with _conn() as c:
        return c.execute("DELETE FROM reminders WHERE id=?", (rid,)).rowcount > 0


def build_link(slug) -> str:
    base = config.FRONTEND_URL.rstrip("/")
    return f"{base}/details.html?slug={slug}" if slug else f"{base}/museum.html"


def build_message(r) -> str:
    return (f"⏰ HUMANITY 360 — votre visite « {r['title']} » commence dans "
            f"{config.REMINDER_LEAD_MINUTES} minutes.\nAccédez à la salle : {build_link(r['slug'])}")


def send_telegram(chat_id: str, text: str) -> None:
    requests.post(f"https://api.telegram.org/bot{config.TELEGRAM_BOT_TOKEN}/sendMessage",
                  json={"chat_id": chat_id, "text": text}, timeout=15).raise_for_status()


def send_whatsapp(phone: str, text: str) -> None:
    sid = config.TWILIO_ACCOUNT_SID
    requests.post(f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                  auth=(sid, config.TWILIO_AUTH_TOKEN),
                  data={"From": config.TWILIO_WHATSAPP_FROM, "To": f"whatsapp:{phone}", "Body": text},
                  timeout=15).raise_for_status()


def due_reminders(now: datetime | None = None):
    """Rappels non envoyés dont (heure de visite - 10 min) est atteinte."""
    now = now or datetime.now(timezone.utc)
    lead = timedelta(minutes=config.REMINDER_LEAD_MINUTES)
    with _conn() as c:
        rows = c.execute("SELECT * FROM reminders WHERE sent=0").fetchall()
    return [dict(r) for r in rows if parse_dt(r["visit_at"]) - lead <= now < parse_dt(r["visit_at"])]


def dispatch_due(now: datetime | None = None) -> int:
    count = 0
    for r in due_reminders(now):
        text = build_message(r)
        try:
            if r["channel"] in ("telegram", "both"):
                send_telegram(r["telegram_chat_id"], text)
            if r["channel"] in ("whatsapp", "both"):
                send_whatsapp(r["phone"], text)
            with _conn() as c:
                c.execute("UPDATE reminders SET sent=1 WHERE id=?", (r["id"],))
            count += 1
        except Exception as exc:
            print(f"[reminders] échec rappel {r['id']}: {exc}")
    return count


def start_scheduler(interval: int = 30) -> threading.Thread:
    def loop():
        while True:
            dispatch_due()
            time.sleep(interval)
    t = threading.Thread(target=loop, daemon=True, name="reminder-scheduler")
    t.start()
    return t
