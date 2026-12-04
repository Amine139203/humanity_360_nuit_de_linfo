# HUMANITY RAG — Guide IA du musée HUMANITY 360

Service RAG (Retrieval-Augmented Generation) qui répond aux visiteurs du musée
des réussites de l'Humanité (2006-2046) à partir des **salles** de l'application
(MongoDB) et du **fichier Word** de présentation du musée, en français, anglais et arabe.

Adapté de `cloud-ai` : Streamlit → FastAPI, PDF/DOCX juridiques → salles du musée,
`nomic-embed-text` → `bge-m3` (multilingue), + liens vers les salles + rappels
WhatsApp/Telegram.

## Sources de données (aucun JSON)
| Source | Rôle |
|---|---|
| `data/docs/*.docx` | Base de connaissances : présentation, vision, catégories, expérience visiteur, copilote, confidentialité. Découpé par titres Word. Déposez ou remplacez un `.docx`, puis `POST /api/reindex`. |
| Base de données (`GET {BACKEND_API}/salles?active=true`) | Salles, lues en direct à chaque question « quelles salles ? » et indexées pour les questions de contenu. |

Si la base est injoignable, le copilote le dit (il n'utilise aucune copie locale des salles) et continue de répondre à partir du fichier Word.

## Architecture
```
frontend (chatbot.html) --POST /api/chat--> humanity-rag (FastAPI :5000)
                                              |-- Chroma (index des salles)
                                              |-- Ollama (llama3.1:8b + bge-m3)
                                              '-- GET /salles <-- backend Node (:3000) <-- MongoDB
```

## Lancement local
```bash
ollama pull llama3.1:8b && ollama pull bge-m3
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python ingest.py                       # indexe le(s) .docx de data/docs/ + les salles lues dans la base
uvicorn main:app --port 5000 --reload
```
Docker : `docker compose up --build`

## API
| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/chat` | `{message, history}` → `{reply, links, lang}` |
| POST | `/api/reindex` | reconstruit l'index (après modification des salles) |
| GET | `/api/health` | état du service |
| POST/GET/DELETE | `/api/reminders[/id]` | rappels de visite WhatsApp/Telegram, 10 min avant, avec lien |

Voir `frontend_patch/README.md` pour brancher `chatbot.html`.
