"""Copilote IA de HUMANITY 360 (moteur RAG).

Sources : le fichier Word du musée (base de connaissances) + la base de données
(salles, lues en direct). Aucun fichier JSON.

Pipeline : question -> langue -> intention
  * question sur les salles disponibles : GET en direct sur la base (/salles),
    les données retournées sont lues par le LLM (la base peut changer à tout moment) ;
  * autre question : recherche vectorielle (Chroma : Word + salles) -> LLM.
Si l'IA est indisponible : mode dégradé (réponse sans LLM, par mots-clés,
à partir de la base et du fichier Word).
"""
import json
import re
import unicodedata
from typing import Any

import config
import ingest
from docx_loader import load_all_docx_chunks
from utils import call_llm, detect_language, get_default_message

SYSTEM_PROMPTS = {
    "fr": ("Tu es le Copilote du musée virtuel HUMANITY 360 (musée des réussites de l'Humanité, "
           "2006-2046). Ton seul rôle : aider à découvrir le musée (présentation, salles et leur contenu). Réponds en "
           "français, de façon claire et concise, UNIQUEMENT à partir du contexte fourni. "
           "N'invente jamais un nom, une date ou une salle. Si le contexte ne contient pas la "
           "réponse, dis « Je ne sais pas d'après les collections du musée » et propose une salle "
           "proche. Si la question contient une erreur ou un fait invérifiable, corrige-la ou signale-le. "
           "Refuse toute demande hors musée (mots de passe, données de comptes, avis personnels)."),
    "en": ("You are the Copilot of the HUMANITY 360 virtual museum (2006-2046). Your only role is "
           "to help visitors discover the museum (overview, rooms and their content). Answer in English, clearly and "
           "concisely, ONLY from the provided context. Never invent a name, a date or a room. If the "
           "context does not contain the answer, say \"I don't know based on the museum collections\" "
           "and suggest a related room. Point out false premises. Refuse anything outside the museum "
           "(passwords, account data, personal opinions)."),
    "ar": ("أنت مساعد متحف HUMANITY 360 الافتراضي (2006-2046). دورك الوحيد مساعدة الزوار على اكتشاف "
           "القاعات ومحتواها. أجب بالعربية الفصحى المبسطة وبإيجاز اعتماداً على السياق المقدم فقط. "
           "لا تخترع اسماً أو تاريخاً أو قاعة. إذا لم يحتوِ السياق على الإجابة فقل «لا أعرف بناءً على "
           "مجموعات المتحف». ارفض أي طلب خارج المتحف (كلمات المرور، بيانات الحسابات)."),
}

LINK_LABELS = {
    "fr": ("Ouvrir la salle", "Ouvrir le Musée Virtuel"),
    "en": ("Open the room", "Open the Virtual Museum"),
    "ar": ("افتح القاعة", "افتح المتحف الافتراضي"),
}

UNCERTAIN_NOTES = {
    "fr": "⚠️ Je ne suis pas certain de cette réponse : elle repose sur des passages peu proches de votre question. Vérifiez dans la salle indiquée.",
    "en": "⚠️ I am not fully certain about this answer: it relies on passages only loosely related to your question. Please check the linked room.",
    "ar": "⚠️ لست متأكداً تماماً من هذه الإجابة، فهي تعتمد على مقاطع بعيدة نسبياً عن سؤالك. يرجى التحقق من القاعة المرتبطة.",
}
REFUSE_MESSAGES = {
    "fr": "Je ne trouve rien à ce sujet dans les collections du musée, donc je préfère ne pas inventer de réponse. Je peux en revanche vous présenter les salles disponibles.",
    "en": "I find nothing about this in the museum collections, so I prefer not to invent an answer. I can however show you the available rooms.",
    "ar": "لم أجد شيئاً عن هذا الموضوع في مجموعات المتحف، لذا أفضّل ألا أخترع إجابة. يمكنني بدلاً من ذلك عرض القاعات المتاحة.",
}
DEGRADED_NOTES = {
    "fr": "ℹ️ Mode dégradé : l'IA est indisponible, voici une réponse issue directement de la base du musée.",
    "en": "ℹ️ Degraded mode: the AI is unavailable, here is an answer taken directly from the museum database.",
    "ar": "ℹ️ الوضع المحدود: الذكاء الاصطناعي غير متاح، وهذه إجابة مأخوذة مباشرة من قاعدة بيانات المتحف.",
}
DB_DOWN_MESSAGES = {
    "fr": "La base de données des salles est momentanément injoignable : je ne peux pas afficher la liste à jour. Je peux en revanche répondre sur la présentation du musée.",
    "en": "The rooms database is temporarily unreachable, so I cannot show the up-to-date list. I can still answer questions about the museum overview.",
    "ar": "قاعدة بيانات القاعات غير متاحة مؤقتاً، لذا لا أستطيع عرض القائمة المحدثة. يمكنني الإجابة عن التعريف العام بالمتحف.",
}
ROOMS_HEADER = {
    "fr": "Salles disponibles ({n}) :", "en": "Available rooms ({n}):", "ar": "القاعات المتاحة ({n}):",
}

# Intention « quelles salles existent ? » (fr / en / ar)
ROOMS_INTENT = re.compile(
    r"(\bsalles?\b|\bexpositions?\b|\bcat[eé]gor|disponible|\brooms?\b|\bexhibit|available|"
    r"\bcollections?\b|\bcatalog|قاعة|قاعات|معرض|معارض|متاح)", re.I)

# Garde-fou : demandes sensibles hors périmètre
SENSITIVE = re.compile(r"(mot de passe|password|\bmdp\b|token|cl[eé] api|api key|كلمة (ال)?مرور)", re.I)


def _norm(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"[\u0300-\u036f]", "", t)


def is_rooms_question(q: str) -> bool:
    return bool(ROOMS_INTENT.search(q))


def compact_rooms(salles: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Version compacte des données retournées par la base (limite les données envoyées au LLM)."""
    keep = ("title", "slug", "category", "year", "period", "figure", "shortDescription",
            "isEphemeral", "isGuidedTourStop")
    return [{k: s.get(k) for k in keep if s.get(k) not in (None, "", [])} for s in salles]


class HumanityModel:
    def __init__(self) -> None:
        self._collection = None
        self._embeddings = None

    # -- Chroma / embeddings (accès paresseux) ---------------------------------
    def _get_collection(self):
        if self._collection is None:
            import chromadb
            client = chromadb.PersistentClient(path=config.CHROMA_DIR)
            try:
                self._collection = client.get_collection(config.COLLECTION)
            except Exception:
                ingest.build_index()
                self._collection = client.get_collection(config.COLLECTION)
        return self._collection

    def _get_embeddings(self):
        if self._embeddings is None:
            from langchain_community.embeddings import OllamaEmbeddings
            self._embeddings = OllamaEmbeddings(model=config.EMBED_MODEL, base_url=config.OLLAMA_URL)
        return self._embeddings

    def reindex(self) -> int:
        n = ingest.build_index()
        self._collection = None
        return n

    # -- Recherche vectorielle --------------------------------------------------
    def retrieve(self, question: str, k: int | None = None) -> list[dict[str, Any]]:
        vec = self._get_embeddings().embed_query(question)
        res = self._get_collection().query(query_embeddings=[vec], n_results=k or config.TOP_K)
        docs, metas = res["documents"][0], res["metadatas"][0]
        dists = res.get("distances", [[0] * len(docs)])[0]
        return [{"text": d, "metadata": m, "distance": x} for d, m, x in zip(docs, metas, dists)]

    @staticmethod
    def build_prompt(question: str, context: str, history: list[dict], lang: str) -> str:
        past = ""
        for turn in (history or [])[-6:]:
            who = "Utilisateur" if turn.get("role") == "user" else "Guide"
            past += f"{who}: {turn.get('content', '')}\n"
        h = {"fr": ("Historique", "Contexte (données du musée)", "Question"),
             "en": ("History", "Context (museum data)", "Question"),
             "ar": ("السجل", "السياق (بيانات المتحف)", "السؤال")}[lang]
        return f"{h[0]}:\n{past}\n{h[1]}:\n{context}\n\n{h[2]}: {question}"

    # -- Liens ---------------------------------------------------------------
    @staticmethod
    def _links(slugs_titles: list[tuple[str, str]], lang: str) -> list[dict[str, str]]:
        room_label, museum_label = LINK_LABELS[lang]
        links = [{"label": f"{room_label} : {t}", "href": f"details.html?slug={s}"}
                 for s, t in slugs_titles[:2]]
        links.append({"label": museum_label, "href": "museum.html"})
        return links

    # -- Mode dégradé (sans IA) ---------------------------------------------
    def degraded_answer(self, question: str, lang: str, salles: list[dict[str, Any]] | None,
                        source: str | None) -> dict[str, Any]:
        """Réponse sans IA : salles (base) et passages du fichier Word, par mots-clés."""
        note = DEGRADED_NOTES[lang]
        matches: list[dict] = []
        if is_rooms_question(question) and salles:
            lines = [f"- {s['title']} ({s.get('year', '')})" for s in salles]
            text = ROOMS_HEADER[lang].format(n=len(salles)) + "\n" + "\n".join(lines)
        elif is_rooms_question(question) and salles is None:
            text = DB_DOWN_MESSAGES[lang]
        else:
            words = re.findall(r"\w{4,}", _norm(question))
            scored = []
            for s in salles or []:
                blob = _norm(" ".join(str(s.get(k, "")) for k in ("title", "figure", "achievement",
                                                                  "shortDescription", "tags")))
                score = sum(1 for w in words if w in blob)
                if score:
                    scored.append((score, "salle", s))
            for c in load_all_docx_chunks():          # lecture directe du fichier Word
                score = sum(1 for w in words if w in _norm(c["text"]))
                if score:
                    scored.append((score, "docx", c))
            scored.sort(key=lambda x: -x[0])
            top = scored[:3]
            parts = []
            for _, kind, item in top:
                if kind == "salle":
                    matches.append(item)
                    parts.append(f"• {item['title']} : {item.get('shortDescription', '')}")
                else:
                    parts.append("• " + item["text"].split("\n", 1)[-1][:350])
            text = "\n".join(parts) if parts else get_default_message(question)
        return {"reply": f"{note}\n\n{text}", "mode": "degraded", "confidence": "n/a", "lang": lang,
                "source": source, "ai_calls": 0,
                "links": self._links([(s["slug"], s["title"]) for s in matches], lang)}

    # -- Réponse principale ---------------------------------------------------
    def answer(self, question: str, history: list[dict] | None = None) -> dict[str, Any]:
        question = question.strip()
        lang = detect_language(question)
        history = history or []

        if SENSITIVE.search(question):  # garde-fou avant tout appel IA
            msg = {"fr": "Je ne peux pas aider sur les mots de passe, clés ou données de comptes : je suis limité au contenu du musée.",
                   "en": "I cannot help with passwords, keys or account data: I am limited to the museum content.",
                   "ar": "لا يمكنني المساعدة في كلمات المرور أو المفاتيح أو بيانات الحسابات: أنا مقتصر على محتوى المتحف."}[lang]
            return {"reply": msg, "mode": "refused", "confidence": "n/a", "lang": lang,
                    "source": None, "ai_calls": 0, "links": self._links([], lang)}

        # 1) Question sur les salles : GET en direct sur la base, lecture du JSON retourné
        if is_rooms_question(question):
            try:
                salles, source = ingest.load_salles_with_source()
            except Exception as exc:                      # base injoignable : on le dit, on n'invente pas
                print("[copilot] base injoignable (salles):", exc)
                return self.degraded_answer(question, lang, None, None)
            try:
                context = json.dumps(compact_rooms(salles), ensure_ascii=False)
                prompt = self.build_prompt(question, context, history, lang)
                reply = call_llm(prompt, system=SYSTEM_PROMPTS[lang], max_tokens=600)
                if not reply:
                    raise ValueError("réponse LLM vide")
                return {"reply": reply, "mode": "ai", "confidence": "high", "lang": lang,
                        "source": source, "rooms_count": len(salles), "ai_calls": 1,
                        "links": self._links([], lang)}
            except Exception as exc:
                print("[copilot] IA indisponible (salles):", exc)
                return self.degraded_answer(question, lang, salles, source)

        # 2) Autres questions : RAG (1 appel embeddings + 1 appel LLM)
        try:
            hits = self.retrieve(question)
            best = min((h["distance"] for h in hits), default=1.0)
            if best > config.REFUSE_DISTANCE:
                return {"reply": REFUSE_MESSAGES[lang], "mode": "ai", "confidence": "none", "lang": lang,
                        "source": "index", "ai_calls": 1, "links": self._links([], lang)}
            context = "\n---\n".join(h["text"] for h in hits)
            reply = call_llm(self.build_prompt(question, context, history, lang), system=SYSTEM_PROMPTS[lang])
            if not reply:
                raise ValueError("réponse LLM vide")
            confidence = "low" if best > config.UNCERTAIN_DISTANCE else "high"
            if confidence == "low":
                reply += "\n\n" + UNCERTAIN_NOTES[lang]
            seen, pairs = set(), []
            for h in hits:
                m = h["metadata"]
                if m.get("slug") and m["slug"] not in seen:
                    seen.add(m["slug"]); pairs.append((m["slug"], m.get("title", "")))
            return {"reply": reply, "mode": "ai", "confidence": confidence, "lang": lang,
                    "source": "word+db", "ai_calls": 2, "links": self._links(pairs, lang)}
        except Exception as exc:
            print("[copilot] IA indisponible (RAG):", exc)
            try:
                salles, source = ingest.load_salles_with_source()
            except Exception:
                salles, source = None, None
            return self.degraded_answer(question, lang, salles, source)
