import bcrypt from "bcrypt";

export const users = [
  {
    id: 1,
    nome: "Ana",
    email: "ana@exemplo.com",
    passwordHash: bcrypt.hashSync("senha-do-lab", 10),
    role: "admin",
  },
  {
    id: 2,
    nome: "Bruno",
    email: "bruno@exemplo.com",
    passwordHash: bcrypt.hashSync("senha-comum", 10),
    role: "user",
  },
];
