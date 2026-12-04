"""API HUMANITY RAG (FastAPI) — remplace l'interface Streamlit de cloud-ai.

Contrat attendu par frontend/User/pages/chatbot.html :
    POST /api/chat   { message, history }  ->  { reply, links }
Lancer :  uvicorn main:app --host 0.0.0.0 --port 5000
"""
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import config
import reminders
from humanity_model import HumanityModel
from utils import get_default_message, call_llm  # <-- AJOUT DE call_llm ICI

model = HumanityModel()


@asynccontextmanager
async def lifespan(app: FastAPI):
    reminders.start_scheduler()
    yield


app = FastAPI(title="HUMANITY RAG", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS + ["null"],
                   allow_methods=["*"], allow_headers=["*"])


class ChatTurn(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatTurn] = []


class ReminderIn(BaseModel):
    title: str
    visit_at: str                      # ISO 8601, ex. 2026-12-05T15:00:00+01:00
    channel: str = "both"              # whatsapp | telegram | both
    slug: Optional[str] = None
    phone: Optional[str] = None
    telegram_chat_id: Optional[str] = None


class DocRequest(BaseModel):
    text: str                          # Requête pour DocAgent


@app.get("/api/health")
def health():
    return {"success": True, "service": "HUMANITY RAG", "llm": config.LLM_MODEL,
            "embeddings": config.EMBED_MODEL}


@app.get("/api/copilot/info")
def copilot_info():
    """Données de transparence pour la page « Comment marche notre copilote ? »."""
    return {
        "name": "Copilote HUMANITY 360",
        "purpose": "Aider les visiteurs à découvrir les salles du musée et leur contenu (pas un chatbot généraliste).",
        "llm": config.LLM_MODEL, "embeddings": config.EMBED_MODEL,
        "hosting": "Modèles open source exécutés en local via Ollama : aucune donnée n'est envoyée à un tiers, aucune clé API dans le navigateur.",
        "data_sent_to_model": ["La question du visiteur", "Les 6 derniers messages de la conversation",
                               "Au plus 4 passages (fichier Word du musée ou salles), ou la liste compacte des salles lue en direct dans la base"],
        "data_never_sent": ["Mot de passe", "E-mail, téléphone", "Identifiant de session", "Messages du formulaire de contact"],
        "ai_calls_per_use": {"question_sur_une_salle": "2 (1 embedding + 1 génération)",
                             "liste_des_salles_disponibles": "1 (génération) après 1 requête GET /salles",
                             "mode_degrade": "0"},
        "limits": ["Répond uniquement à partir des salles du musée", "Peut se tromper : vérifier dans la salle indiquée",
                   "Signale son incertitude (confiance faible) ou refuse quand rien ne correspond",
                   "Mode dégradé sans IA : liste et recherche par mots-clés dans la base",
                   "Langues : français, anglais, arabe", "Réponses limitées à environ 400 tokens"],
        "backend_api": config.BACKEND_API,
    }


@app.post("/api/chat")
def chat(req: ChatRequest):
    try:
        return model.answer(req.message, [t.model_dump() for t in req.history])
    except Exception as exc:
        print("[chat] erreur:", exc)
        return {"reply": get_default_message(req.message), "links": [], "error": True}


@app.post("/api/reindex")
def reindex():
    return {"success": True, "chunks": model.reindex()}


@app.post("/api/reminders", status_code=201)
def create_reminder(r: ReminderIn):
    try:
        rid = reminders.create(**r.model_dump())
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    return {"success": True, "id": rid}


@app.get("/api/reminders")
def list_reminders():
    return reminders.list_all()


@app.delete("/api/reminders/{rid}")
def delete_reminder(rid: int):
    if not reminders.delete(rid):
        raise HTTPException(404, "Rappel introuvable")
    return {"success": True}


@app.post("/api/docagent")
def docagent(req: DocRequest):
    """Route dédiée à la correction et l'amélioration de texte (Défi DocAgent)."""
    try:
        # On crée un prompt spécifique pour la correction
        prompt = f"""Tu es un assistant documentaire intelligent pour le musée HUMANITY 360.
Ta mission est de corriger et d'améliorer le texte suivant.
Règles :
1. Corrige les fautes d'orthographe et de grammaire.
2. Reformule les phrases pour les rendre plus claires et professionnelles.
3. Structure le texte si nécessaire (listes, paragraphes).
4. Ne raconte pas ta vie, renvoie UNIQUEMENT le texte corrigé final.

Voici le texte à corriger :
---
{req.text}
---
"""
        # On appelle Ollama
        corrected = call_llm(prompt, system="Tu es un correcteur professionnel.", max_tokens=800)
        
        if not corrected:
            return {"corrected_text": "Désolé, l'IA n'a pas pu générer de texte."}
            
        return {"corrected_text": corrected}
    except Exception as exc:
        print("[docagent] erreur:", exc)
        return {"corrected_text": f"Une erreur est survenue : {exc}"}