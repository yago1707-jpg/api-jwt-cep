import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { auth } from "../config/auth.js";
import { users } from "../data/users.js";

const router = Router();

router.get("/health", (req, res) => res.json({ status: "ok" }));

router.post("/login", async (req, res) => {
  const { email, senha } = req.body ?? {};

  const user = typeof email === "string" ? users.find((u) => u.email === email) : undefined;
  const ok = user && typeof senha === "string" && (await bcrypt.compare(senha, user.passwordHash));

  if (!ok) return res.status(401).json({ erro: "Credenciais inválidas" });

  const token = jwt.sign({ role: user.role }, auth.secret, {
    subject: String(user.id),
    expiresIn: auth.expiresIn,
    algorithm: auth.algorithm,
  });

  res.json({ token });
});

export default router;
