# OptiPath GitHub push guide

Use a **private** GitHub repository for the class project unless your group has approved a public release. This guide starts after you have cloned or unzipped the prepared project.

## Before the first push

1. Confirm you are in the project root (the folder containing `package.json`, `README.md`, `src/`, `backend/`, and `database/`).
2. Install dependencies and run the checks described in `START-HERE-CLASSMATE-LAPTOP.md`.
3. Review the repository status and make sure no local environment file, API key, database backup, personal user data, or build output is staged.

```cmd
git status --short
git add .
git status --short
```

The root `.gitignore` excludes `.env.local` and other `.env.*` files (except `.env.example`), `node_modules`, `dist`, .NET `bin`/`obj`, local SQL database files, and SQL backup files. Still inspect the staged changes before committing.

## First push to a new private repository

```cmd
git init
git add .
git status --short
git commit -m "Initial OptiPath project handoff"
git branch -M main
git remote add origin YOUR_PRIVATE_REPOSITORY_URL
git push -u origin main
```

GitHub may ask you to sign in through the browser or Git Credential Manager. Do not paste a personal access token into project files or chat.

## Push later updates

```cmd
git status --short
git add .
git status --short
git commit -m "Describe the change"
git push
```

If the repository was already initialized, do not run `git init` or add a second `origin`. If `origin` points to the wrong repository, inspect it with `git remote -v` and update it with `git remote set-url origin YOUR_PRIVATE_REPOSITORY_URL`.

## Never push these files

- `.env.local`, API keys, Resend keys, AI provider keys, JWT signing keys, passwords, or .NET User Secrets
- `.bak`, `.trn`, `.mdf`, `.ldf`, `.bacpac`, or any SQL Server database export
- `node_modules/`, `dist/`, `bin/`, or `obj/`
- screenshots, exports, or test data containing real account emails or personal information

Do not force-add ignored files. If a secret was committed earlier, deleting it in a later commit is not enough; revoke/rotate it and clean the repository history with your repository owner.
