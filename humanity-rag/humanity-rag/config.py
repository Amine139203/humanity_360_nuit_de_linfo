"""Configuration centrale de HUMANITY RAG (variables d'environnement)."""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:  # python-dotenv optionnel
    pass

BASE_DIR = Path(__file__).resolve().parent

# --- Modèles Ollama -------------------------------------------------------
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")

# Le modèle de génération de texte (celui que tu as téléchargé)
LLM_MODEL = os.getenv("LLM_MODEL", "llama3:8b")

# Le modèle pour les embeddings (recherche dans les documents)
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")

LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "400"))
LLM_TEMPERATURE = float(os.getenv("LLM_TEMPERATURE", "0.2"))

# --- Base vectorielle -------------------------------------------------------
CHROMA_DIR = os.getenv("CHROMA_DIR", str(BASE_DIR / "chroma_db"))
COLLECTION = os.getenv("CHROMA_COLLECTION", "humanity360_salles")
TOP_K = int(os.getenv("TOP_K", "4"))
# Distance cosinus au-delà de laquelle le copilote déclare ne pas savoir / être incertain
UNCERTAIN_DISTANCE = float(os.getenv("UNCERTAIN_DISTANCE", "0.45"))
REFUSE_DISTANCE = float(os.getenv("REFUSE_DISTANCE", "0.65"))

# --- Sources de données -----------------------------------------------------
# 1) Fichier(s) Word : base de connaissances du copilote (présentation du musée).
DOCS_DIR = os.getenv("DOCS_DIR", str(BASE_DIR / "data" / "docs"))
# 2) Base de données (API Node/Mongo, GET /salles?active=true) : salles lues en direct.
#    Aucun fichier JSON : si la base est injoignable, le copilote le dit.
BACKEND_API = os.getenv("BACKEND_API", "http://localhost:3000")

# --- Frontend (liens renvoyés par le chatbot) -----------------------------
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://127.0.0.1:5500/frontend/User/pages")

# --- Serveur --------------------------------------------------------------
PORT = int(os.getenv("PORT", "5000"))
CORS_ORIGINS = [o.strip() for o in os.getenv(
    "CORS_ORIGINS",
    "http://127.0.0.1:5500,http://localhost:5500,http://localhost:3000,http://127.0.0.1:3000",
).split(",") if o.strip()]

# --- Rappels (WhatsApp / Telegram) ----------------------------------------
REMINDER_LEAD_MINUTES = int(os.getenv("REMINDER_LEAD_MINUTES", "10"))
REMINDERS_DB = os.getenv("REMINDERS_DB", str(BASE_DIR / "reminders.sqlite3"))
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_WHATSAPP_FROM = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")