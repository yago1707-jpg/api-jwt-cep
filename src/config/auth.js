import "dotenv/config";

const secret = process.env.JWT_SECRET;

if (!secret) {
  throw new Error("JWT_SECRET ausente. Copie .env.example para .env e defina um valor.");
}

export const auth = {
  secret,
  expiresIn: "1h",
  algorithm: "HS256",
};
