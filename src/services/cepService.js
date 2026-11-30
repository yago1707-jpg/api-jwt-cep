const cache = new Map();

export class CepError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function limparCache() {
  cache.clear();
}

export async function buscarCep(cep) {
  const timeoutMs = Number(process.env.CEP_TIMEOUT_MS) || 3000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: controller.signal,
    });
    if (!resp.ok) throw new Error("Falha HTTP");

    const dados = await resp.json();
    if (dados.erro) throw new CepError(404, "CEP não encontrado");

    cache.set(cep, dados);
    return { fonte: "viacep", dados };
  } catch (err) {
    if (err instanceof CepError) throw err;

    if (cache.has(cep)) {
      return {
        fonte: "cache",
        dados: cache.get(cep),
        aviso: "Serviço externo indisponível",
      };
    }

    const timeout = err.name === "AbortError";
    throw new CepError(
      timeout ? 504 : 502,
      timeout ? "Tempo limite excedido ao consultar o CEP" : "Falha ao consultar o CEP",
    );
  } finally {
    clearTimeout(timer);
  }
}
