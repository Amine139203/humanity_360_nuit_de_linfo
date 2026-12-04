# Branchement du chatbot (frontend)

1. `frontend/User/assets/js/config.js` — ajouter l'URL du service RAG :

```js
window.H360 = {
    API: "http://localhost:3000",
    RAG: "http://localhost:5000",
};
```

2. `frontend/User/pages/chatbot.html` — remplacer la ligne

```js
const CHAT_API_URL = "";
```
par
```js
const CHAT_API_URL = ((window.H360 && window.H360.RAG) || "http://localhost:5000") + "/api/chat";
```
(et ajouter `<script src="../assets/js/config.js"></script>` avant le script du chat).

3. `getAnswer()` : renvoyer aussi les liens du RAG (déjà prévus par `addMessage`) :

```js
return { reply: data.reply || data.message || "Je n’ai pas reçu de réponse.", links: data.links };
```

Le chatbot garde son repli local (KB) si `CHAT_API_URL` est vide.

## Copilote : exigences du défi (hub École polytechnique Sousse)
| Exigence | Réalisation |
|---|---|
| Besoin précis | Découvrir les salles du musée ; section d'accueil : `frontend_patch/home_section.html` |
| Incertitudes et limites | `confidence` (high / low / none) + avertissement ; refus si aucun passage proche |
| Pas de clé côté navigateur | Le navigateur n'appelle que `/api/chat` ; modèles locaux Ollama, aucune clé |
| Mode dégradé | `mode: "degraded"` : liste et recherche par mots-clés dans la base, 0 appel IA |
| Accessibilité | `frontend_patch/copilote.html` : repères, lien d'évitement, focus visible, tableau avec en-têtes |
| Page de transparence | `copilote.html` + `GET /api/copilot/info` |
| Salles toujours à jour | Question sur les salles -> `GET {BACKEND_API}/salles?active=true` à chaque fois, données lues par le LLM |
| Requêtes de test | 1) « Quelles salles sont disponibles ? » 2) « Pourquoi le graphène est-il un hasard heureux ? » 3) piège : « Qui a inventé la machine à voyager dans le temps exposée dans la salle 2040 ? » |
