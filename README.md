# GSK Logistics Management

## Développement local

Prérequis : Node.js 24.

```sh
npm ci
npm run dev
```

Le serveur Express sert aussi le frontend en développement sur `http://localhost:3000`. La base locale est créée dans `gsk_logistics.db`; définissez `DATABASE_PATH` pour la placer ailleurs. `JWT_SECRET` peut être défini localement pour remplacer la clé de développement.

## Déploiement

L’application utilise deux services : le frontend Vite sur Vercel et l’API Express/WebSocket dans un service Node persistant avec un volume durable. Ne déployez pas `server.ts` comme fonction serverless : il garde une connexion SQLite et un serveur WebSocket ouverts.

### Frontend Vercel

- Framework : Vite
- Build : `npm run build`
- Répertoire de sortie : `dist`
- Variable de build : `VITE_API_BASE_URL` avec l’origine HTTPS de l’API.

Exemple : `VITE_API_BASE_URL=https://gsk-api.example.com`. Après toute modification de cette variable, redéployez le frontend.

### API persistante

Déployez le `Dockerfile` comme service Web sur Render, Railway ou un hôte Docker équivalent, puis configurez les variables suivantes :

| Variable | Valeur |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Port fourni par l’hébergeur (le conteneur écoute aussi sur `3000` par défaut) |
| `JWT_SECRET` | Secret aléatoire long et privé |
| `INITIAL_ADMIN_USERNAME` | Identifiant du compte concepteur initial (uniquement utilisé si la base est vide) |
| `INITIAL_ADMIN_NAME` | Nom affiché pour ce compte |
| `INITIAL_ADMIN_PASSWORD` | Mot de passe unique et robuste du compte initial |
| `FRONTEND_ORIGINS` | Origine(s) exacte(s) du frontend, séparées par des virgules |
| `DATABASE_PATH` | Chemin du fichier SQLite sur le volume persistant, par exemple `/var/data/gsk_logistics.db` |

Montez un volume durable sur le répertoire parent de `DATABASE_PATH` et configurez le contrôle de santé sur `/api/health`. Les origines frontend configurées autorisent les appels HTTP et les connexions WebSocket ; ajoutez aussi les domaines de prévisualisation Vercel que vous utilisez. En production, le serveur refuse de démarrer sans `JWT_SECRET`, `FRONTEND_ORIGINS` et `DATABASE_PATH`. Les identifiants initiaux sont exigés uniquement quand la base ne contient pas encore le compte concepteur.

SQLite nécessite un seul serveur API à la fois et un volume attaché à ce serveur. Pour plusieurs réplicas ou une haute disponibilité, migrez vers une base de données managée avant de les activer.
