#!/bin/sh
# Démarre Ollama, télécharge les modèles, indexe le musée puis lance l'API.
ollama serve &
sleep 10
ollama pull "${LLM_MODEL:-llama3.1:8b}"
ollama pull "${EMBED_MODEL:-bge-m3}"
cd /src
python3 ingest.py || echo "Indexation différée (backend/Ollama indisponible)"
uvicorn main:app --host 0.0.0.0 --port "${PORT:-5000}"
