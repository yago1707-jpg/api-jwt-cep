import { Router } from "express";
import { ensureAuthenticated } from "../middlewares/ensureAuthenticated.js";
import { authorize } from "../middlewares/authorize.js";
import { buscarCep } from "../services/cepService.js";

const router = Router();

router.get("/perfil", ensureAuthenticated, (req, res) => res.json({ id: req.user.id, role: req.user.role }));

router.get("/admin", ensureAuthenticated, authorize("admin"), (req, res) =>
  res.json({ mensagem: "Área administrativa", id: req.user.id }),
);

router.get("/cep/:cep", ensureAuthenticated, async (req, res) => {
  const { cep } = req.params;

  if (!/^\d{8}$/.test(cep)) {
    return res.status(400).json({ erro: "CEP inválido. Informe 8 dígitos, sem hífen." });
  }

  try {
    const resultado = await buscarCep(cep);
    return res.json(resultado);
  } catch (err) {
    return res.status(err.status ?? 500).json({ erro: err.message });
  }
});

export default router;
