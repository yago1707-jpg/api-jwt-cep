import jwt from "jsonwebtoken";
import { auth } from "../config/auth.js";

export function ensureAuthenticated(req, res, next) {
  const [scheme, token, extra] = (req.headers.authorization ?? "").split(" ");

  if (scheme !== "Bearer" || !token || extra) {
    return res.status(401).json({ erro: "Token ausente ou malformado" });
  }

  try {
    const decoded = jwt.verify(token, auth.secret, { algorithms: [auth.algorithm] });
    if (typeof decoded !== "object" || !decoded.sub) throw new Error("payload inválido");

    req.user = { id: decoded.sub, role: decoded.role };
    return next();
  } catch {
    return res.status(401).json({ erro: "Token inválido ou expirado" });
  }
}
