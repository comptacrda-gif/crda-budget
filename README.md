# CRDA · Gestion Budgétaire

Application web sécurisée pour gérer les caisses budgétaires du CRDA.  
**Stack :** React + Vite · Supabase · Netlify (tout gratuit)

---

## 🚀 Installation en 5 étapes

### Étape 1 — Créer la base de données Supabase

1. Va sur **https://supabase.com** → crée un compte → "New project"
2. Donne un nom (ex : `crda-budget`), choisis une région → "Create project"
3. Va dans **SQL Editor** → colle le contenu de `supabase_schema.sql` → **Run**
4. Les tables et les 3 caisses initiales sont créées ✅

### Étape 2 — Créer les comptes utilisateurs

Dans Supabase → **Authentication** → **Users** → **"Add user"**  
Entre l'email et le mot de passe de chaque personne autorisée.

### Étape 3 — Récupérer les clés Supabase

**Settings** (icône engrenage) → **API** → copie :
- **Project URL**
- **anon public** key

### Étape 4 — Déployer sur Netlify (gratuit)

1. Crée un compte sur **https://github.com** → nouveau dépôt → upload tous les fichiers du projet
2. Va sur **https://netlify.com** → "Add new site" → "Import an existing project" → connecte GitHub → sélectionne ton dépôt
3. Netlify détecte automatiquement la configuration grâce au fichier `netlify.toml`. Vérifie que :
   - **Build command** : `npm run build`
   - **Publish directory** : `dist`
4. Avant de cliquer Deploy, va dans **Site configuration** → **Environment variables** → "Add a variable" et ajoute :
   - `VITE_SUPABASE_URL` → ta valeur
   - `VITE_SUPABASE_ANON_KEY` → ta valeur
5. Clique **Deploy site** → ton application est en ligne ! 🎉

> Chaque fois que tu modifies les fichiers sur GitHub, Netlify redéploie automatiquement.

### Étape 5 (optionnel) — Tester en local avant de déployer

Copie `.env.example` → renomme-le `.env.local` et remplis tes clés, puis :
```bash
npm install
npm run dev
```
Ouvre http://localhost:5173 dans ton navigateur.

---

## 🎯 Fonctionnalités

- 🔐 Connexion sécurisée (email + mot de passe)
- ✅ Plusieurs caisses — créer / renommer / supprimer
- ✅ Opérations entrée / sortie par caisse
- ✅ Totaux et soldes automatiques
- ✅ Solde global toutes caisses
- ✅ Déconnexion depuis l'interface
- ✅ Données dans le cloud Supabase

---

## 🆓 Limites des plans gratuits

| Service  | Limite gratuite               | Suffisant ? |
|----------|-------------------------------|-------------|
| Supabase | 500 MB, illimité requêtes     | ✅          |
| Netlify  | 300 min build/mois, 100 GB/mois bande passante | ✅ |

---

## 👥 Gérer les utilisateurs

Supabase → **Authentication** → **Users**
- **Ajouter** : "Add user" → email + mot de passe
- **Supprimer** : clic sur l'utilisateur → "Delete user"

Aucune modification du code nécessaire.
