# Existing React root layout

OptiPath's React + Vite app lives at the repository root. `package.json`, `index.html`, `vite.config.js`, `.env.example`, and `src/` must remain together. The ASP.NET Core API remains under `backend/OptiPath.Api`; SQL scripts remain under `database/`.

Run the root frontend with `npm install` and `npm run dev`. Run the backend from `backend/OptiPath.Api` with `dotnet restore`, `dotnet build`, and `dotnet run`.
