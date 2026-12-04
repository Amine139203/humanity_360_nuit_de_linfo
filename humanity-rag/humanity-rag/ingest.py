"""Construction de l'index vectoriel du copilote.

Source 1 : fichier(s) Word  data/docs/*.docx  (présentation du musée)
Source 2 : base de données  GET {BACKEND_API}/salles?active=true  (MongoDB)

Aucun fichier JSON n'est utilisé.
Usage :  python ingest.py
"""
from typing import Any

import requests

import config
from docx_loader import load_all_docx_chunks

CATEGORY_LABELS = {
    "science": "Science & Découvertes",
    "technology": "Technologie & Innovation",
    "sports": "Sports & Records",
    "medicine": "Médecine & Santé",
    "art": "Art & Architecture",
    "heroes": "Héros de l'Humanité",
}


def fetch_salles_live(timeout: int = 5) -> list[dict[str, Any]]:
    """Requête GET sur la base (backend Node/Mongo) et lecture du JSON retourné.

    Lève une exception si l'API est indisponible ou renvoie une liste vide.
    """
    r = requests.get(f"{config.BACKEND_API}/salles", params={"active": "true"}, timeout=timeout)
    r.raise_for_status()
    data = r.json()
    if not isinstance(data, list) or not data:
        raise ValueError("réponse /salles vide ou invalide")
    return data


def load_salles_with_source() -> tuple[list[dict[str, Any]], str]:
    """Salles lues en direct dans la base. Lève une exception si elle est injoignable."""
    data = fetch_salles_live()
    print(f"[ingest] {len(data)} salles chargées depuis la base")
    return data, "api"


def load_salles() -> list[dict[str, Any]]:
    return load_salles_with_source()[0]


def salle_to_chunks(s: dict[str, Any]) -> list[dict[str, Any]]:
    """Découpe une salle en passages indépendants (texte + métadonnées)."""
    slug = s.get("slug", "")
    title = s.get("title", "")
    cat = s.get("category", "")
    cat_label = CATEGORY_LABELS.get(cat, cat)
    year = s.get("year")
    c = s.get("content") or {}

    def meta(kind: str) -> dict[str, Any]:
        return {"slug": slug, "title": title, "category": cat,
                "year": int(year) if year else 0, "kind": kind}

    header = f"Salle « {title} » — catégorie {cat_label}"
    if year:
        header += f" — année {year}"
    chunks: list[dict[str, Any]] = []

    overview = [header]
    if s.get("period"):
        overview.append(f"Période : {s['period']}")
    if s.get("figure"):
        overview.append(f"Personnalités / équipes : {s['figure']}")
    if s.get("achievement"):
        overview.append(f"Réalisation : {s['achievement']}")
    if s.get("shortDescription"):
        overview.append(s["shortDescription"])
    if s.get("tags"):
        overview.append("Mots-clés : " + ", ".join(s["tags"]))
    if s.get("isEphemeral"):
        overview.append("Exposition éphémère" + (f" jusqu'au {s['expiresAt']}" if s.get("expiresAt") else ""))
    if s.get("isGuidedTourStop"):
        overview.append("Étape de la visite guidée.")
    chunks.append({"id": f"{slug}::overview", "text": "\n".join(overview), "metadata": meta("overview")})

    if c.get("history"):
        chunks.append({"id": f"{slug}::history", "text": f"{header}\nHistoire : {c['history']}",
                       "metadata": meta("history")})

    for i, d in enumerate(c.get("discoveries") or []):
        text = f"{header}\nDécouverte : {d.get('title', '')}. {d.get('description', '')}"
        if d.get("equation"):
            text += f" Équation : {d['equation']}"
        chunks.append({"id": f"{slug}::disc{i}", "text": text, "metadata": meta("discovery")})

    tail = []
    if c.get("impact"):
        tail.append("Impact : " + " ; ".join(c["impact"]))
    if c.get("legacy"):
        tail.append("Héritage : " + c["legacy"])
    if tail:
        chunks.append({"id": f"{slug}::impact", "text": header + "\n" + "\n".join(tail),
                       "metadata": meta("impact")})

    for i, q in enumerate(s.get("quiz") or []):
        opts = q.get("options") or []
        idx = q.get("correctIndex", 0)
        answer = opts[idx] if 0 <= idx < len(opts) else ""
        chunks.append({"id": f"{slug}::quiz{i}",
                       "text": f"{header}\nQuestion : {q.get('question', '')} Réponse : {answer}",
                       "metadata": meta("quiz")})
    return chunks


def build_all_chunks() -> list[dict[str, Any]]:
    """Passages du fichier Word + passages des salles lues dans la base."""
    out: list[dict[str, Any]] = load_all_docx_chunks()
    try:
        for s in load_salles():
            out.extend(salle_to_chunks(s))
    except Exception as exc:
        print(f"[ingest] Base des salles injoignable ({exc}) : index limité au fichier Word")
    if not out:
        raise RuntimeError("Aucune donnée à indexer (ni fichier Word, ni base)")
    return out


def build_index() -> int:
    """(Re)construit la collection Chroma. Renvoie le nombre de passages."""
    import chromadb
    from langchain_community.embeddings import OllamaEmbeddings

    chunks = build_all_chunks()
    emb = OllamaEmbeddings(model=config.EMBED_MODEL, base_url=config.OLLAMA_URL)
    client = chromadb.PersistentClient(path=config.CHROMA_DIR)
    try:
        client.delete_collection(config.COLLECTION)
    except Exception:
        pass
    col = client.create_collection(config.COLLECTION, metadata={"hnsw:space": "cosine"})
    texts = [c["text"] for c in chunks]
    vectors = emb.embed_documents(texts)
    col.add(ids=[c["id"] for c in chunks], documents=texts,
            embeddings=vectors, metadatas=[c["metadata"] for c in chunks])
    print(f"[ingest] {len(chunks)} passages indexés dans '{config.COLLECTION}'")
    return len(chunks)


if __name__ == "__main__":
    build_index()
