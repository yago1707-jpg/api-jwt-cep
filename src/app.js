import express from "express";
import helmet from "helmet";
import cors from "cors";
import publicRoutes from "./routes/public.routes.js";
import protectedRoutes from "./routes/protected.routes.js";

export function createApp() {
  const app = express();

  const allowed = (process.env.ALLOWED_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());

  app.use(
    cors({
      origin: (origin, cb) =>
        !origin || allowed.includes(origin)
          ? cb(null, true)
          : cb(new Error("Origem não permitida por CORS")),
      methods: ["GET", "POST", "PUT", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );

  app.use(express.json());

  app.use(publicRoutes);
  app.use(protectedRoutes);

  app.use((req, res) => res.status(404).json({ erro: "Rota não encontrada" }));

  app.use((err, req, res, next) => {
    if (err.message?.includes("CORS")) return res.status(403).json({ erro: err.message });
    if (err.type === "entity.parse.failed") return res.status(400).json({ erro: "JSON inválido" });
    console.error(err);
    return res.status(500).json({ erro: "Erro interno" });
  });

  return app;
}
