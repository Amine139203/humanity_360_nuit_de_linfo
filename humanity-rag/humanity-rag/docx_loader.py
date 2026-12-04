"""Lecture du fichier Word (.docx) qui sert de base de connaissances au RAG.

Le contenu du musée (concept, vision, salles, expérience visiteur, copilote,
confidentialité...) est lu directement dans le(s) fichier(s) .docx du dossier
DOCS_DIR, puis découpé en passages par section (titres Word).
Les salles, elles, viennent de la base de données (voir ingest.py).
"""
import re
from pathlib import Path
from typing import Any, Iterator

from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

import config

MAX_CHARS = 900          # taille max d'un passage avant découpage
_SEPARATOR_LINE = re.compile(r"^[_\-=\u2500\s]{5,}$")
_EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F]")


def _clean(text: str) -> str:
    text = _EMOJI.sub("", text).replace("\u00a0", " ")
    return re.sub(r"[ \t]+", " ", text).strip()


def _iter_blocks(doc) -> Iterator[Paragraph | Table]:
    """Parcourt paragraphes et tableaux dans l'ordre du document."""
    for child in doc.element.body.iterchildren():
        if child.tag.endswith("}p"):
            yield Paragraph(child, doc)
        elif child.tag.endswith("}tbl"):
            yield Table(child, doc)


def _is_heading(p: Paragraph) -> bool:
    name = (p.style.name or "").lower() if p.style is not None else ""
    return name.startswith(("heading", "titre", "title"))


def _looks_like_title(text: str) -> bool:
    """Repli pour les documents sans styles de titre : ligne courte numérotée ou finissant par '?'."""
    return len(text) < 90 and (bool(re.match(r"^\d+[\.\)]\s", text)) or text.endswith("?"))


def _table_to_text(t: Table) -> str:
    rows = []
    for r in t.rows:
        cells = [_clean(c.text) for c in r.cells]
        if any(cells):
            rows.append(" | ".join(cells))
    return "\n".join(rows)


def _split_long(text: str) -> list[str]:
    if len(text) <= MAX_CHARS:
        return [text]
    parts, cur = [], ""
    for line in text.split("\n"):
        if cur and len(cur) + len(line) + 1 > MAX_CHARS:
            parts.append(cur)
            cur = line
        else:
            cur = f"{cur}\n{line}" if cur else line
    if cur:
        parts.append(cur)
    return parts


def load_docx_chunks(path: Path) -> list[dict[str, Any]]:
    """Découpe un fichier Word en passages (texte + métadonnées)."""
    doc = Document(str(path))
    doc_title = path.stem
    sections: list[tuple[str, list[str]]] = []
    current_title, current_lines = doc_title, []

    def flush():
        if any(l.strip() for l in current_lines):
            sections.append((current_title, list(current_lines)))

    for block in _iter_blocks(doc):
        if isinstance(block, Table):
            current_lines.append(_table_to_text(block))
            continue
        text = _clean(block.text)
        if not text or _SEPARATOR_LINE.match(text):
            continue
        if _is_heading(block) or _looks_like_title(text):
            flush()
            current_title, current_lines = text, []
        else:
            current_lines.append(text)
    flush()

    chunks: list[dict[str, Any]] = []
    for si, (title, lines) in enumerate(sections):
        body = "\n".join(lines)
        if len(body) < 60:          # section quasi vide (titre/sous-titre seul) : sans intérêt
            continue
        for pi, part in enumerate(_split_long(body)):
            chunks.append({
                "id": f"docx::{path.stem}::{si}::{pi}",
                "text": f"Document « {doc_title} » — section « {title} »\n{part}",
                "metadata": {"slug": "", "title": title, "category": "docx",
                             "year": 0, "kind": "docx", "source": path.name},
            })
    return chunks


def list_docx_files() -> list[Path]:
    d = Path(config.DOCS_DIR)
    if not d.is_dir():
        return []
    return sorted(p for p in d.glob("*.docx") if not p.name.startswith("~$"))


def load_all_docx_chunks() -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    files = list_docx_files()
    if not files:
        print(f"[docx] AUCUN fichier .docx trouvé dans {config.DOCS_DIR}")
    for f in files:
        c = load_docx_chunks(f)
        print(f"[docx] {f.name} : {len(c)} passages")
        out.extend(c)
    return out
