"""Utilitaires : appel LLM (Ollama), langue, messages par défaut."""
import re
import requests

import config


def call_llm(prompt: str, system: str = "", max_tokens: int | None = None) -> str:
    """Appelle Ollama (/api/generate) et renvoie le texte généré."""
    payload = {
        "model": config.LLM_MODEL,
        "prompt": prompt,
        "system": system,
        "stream": False,
        "options": {
            "temperature": config.LLM_TEMPERATURE,
            "num_predict": max_tokens or config.LLM_MAX_TOKENS,
        },
    }
    r = requests.post(f"{config.OLLAMA_URL}/api/generate", json=payload, timeout=120)
    r.raise_for_status()
    return r.json().get("response", "").strip()


_EN_WORDS = {"the", "what", "who", "which", "is", "are", "was", "how", "when", "where",
             "why", "did", "does", "of", "in", "and", "about", "tell", "me", "museum", "room"}
_FR_WORDS = {"le", "la", "les", "un", "une", "des", "qui", "quoi", "quel", "quelle", "est",
             "sont", "comment", "quand", "où", "pourquoi", "de", "du", "et", "sur", "musée", "salle"}


def detect_language(text: str) -> str:
    """'ar' si caractères arabes, sinon 'en' ou 'fr' (langdetect, repli heuristique)."""
    if re.search(r"[\u0600-\u06FF]", text):
        return "ar"
    try:
        from langdetect import detect
        return "en" if detect(text) == "en" else "fr"
    except Exception:
        words = set(re.findall(r"[a-zàâçéèêëîïôûùüÿœ']+", text.lower()))
        return "en" if len(words & _EN_WORDS) > len(words & _FR_WORDS) else "fr"


DEFAULT_MESSAGES = {
    "fr": "Désolé, je n'ai pas trouvé de réponse dans les collections du musée. "
          "Essayez une autre question, par exemple sur une salle ou une découverte.",
    "en": "Sorry, I could not find an answer in the museum collections. "
          "Please try another question about a room or a discovery.",
    "ar": "عذراً، لم أجد إجابة في مجموعات المتحف. يرجى المحاولة بسؤال آخر.",
}


def get_default_message(question: str) -> str:
    return DEFAULT_MESSAGES[detect_language(question)]
