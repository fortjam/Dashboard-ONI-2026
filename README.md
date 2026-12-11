# ONI Dashboard — Déploiement Local avec PostgreSQL

Tableau de bord de suivi des inscriptions biométriques, livraisons de cartes et bureaux de l'Office National d'Identification (ONI), fonctionnant **en local avec PostgreSQL** et avec **carte automatique en ligne / hors ligne**.

---

## Option 1 : Déploiement complet en 1 commande (Docker — Recommandé)

Prérequis : **Docker Desktop** (ou Docker Engine + Docker Compose). Aucune installation locale de PostgreSQL ou Node.js n'est requise.

```bash
docker compose up -d --build
```

Ce que fait cette commande automatiquement :
- Démarre **PostgreSQL 16** lié uniquement sur `127.0.0.1` avec un volume persistant (`oni_pg_data`).
- Compile le frontend React et démarre le serveur Express sur **http://localhost:3000** avec en-têtes de sécurité (`CSP`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`).
- Crée automatiquement les **10 tables PostgreSQL** et injecte les données initiales ONI au premier démarrage.

Vérifier que PostgreSQL est bien actif :
```bash
curl http://localhost:3000/api/health
# -> {"status":"ok","database":"postgresql","timestamp":"..."}
```

Arrêter les conteneurs (tout en conservant les données PostgreSQL) :
```bash
docker compose down
```

---

## Option 2 : Déploiement local avec Node.js + PostgreSQL installé sur la machine

Prérequis : **Node.js 22+** et **PostgreSQL 14+**.

1. **Installer les dépendances :**
   ```bash
   npm install
   ```

2. **Configurer `.env` et initialiser la base + compiler + démarrer en une commande :**
   ```bash
   cp .env.example .env
   ```
   *(Modifiez `PGPASSWORD` et `DATABASE_URL` dans `.env` selon votre installation locale PostgreSQL, puis lancez :)*
   ```bash
   npm run start:local
   ```
   > `npm run setup:local` crée le fichier `.env` si absent, crée la base `oni_dashboard` si elle n'existe pas encore, initialise les **10 tables** (incluant `age_sex_demographics` pour la pyramide) et charge les données ONI initiales. Ensuite `npm run build && npm start` lance l'application sur **http://localhost:3000**.

   *(Astuces : vous pouvez aussi lancer uniquement PostgreSQL via Docker avec `docker compose up -d postgres`, puis `npm run start:local`, ou lancer `npm run dev` en mode développement.)*

---

## Compte Administrateur au premier lancement

Si `ADMIN_EMAIL` et `ADMIN_PASSCODE` sont vides dans `.env`, le bouton **Connexion Admin** vous invite lors du premier lancement à créer directement le compte administrateur principal depuis l'interface.

---

## Commandes PostgreSQL utiles

- Synchroniser le schéma Drizzle : `npm run db:push`
- Ouvrir l'explorateur visuel Drizzle Studio : `npm run db:studio`
- Sauvegarder la base (Docker) :
  ```bash
  docker exec oni-postgres pg_dump -U postgres oni_dashboard > backup-oni.sql
  ```
- Restaurer une sauvegarde (Docker) :
  ```bash
  cat backup-oni.sql | docker exec -i oni-postgres psql -U postgres -d oni_dashboard
  ```
