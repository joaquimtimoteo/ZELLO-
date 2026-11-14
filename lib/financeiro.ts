// Modelo de negócio (slide 6): comissão sobre os serviços contratados.
// Valor provisório: muda-se aqui e vale para todo o sistema.
export const COMISSAO = 0.15; // 15%, descontada do valor que o profissional recebe

export function dividirValor(total: number) {
  const comissao = Math.round(total * COMISSAO * 100) / 100;
  return { total, comissao, liquido: Math.round((total - comissao) * 100) / 100 };
}

export const COMISSAO_TEXTO = `${Math.round(COMISSAO * 100)}%`;

// Validação de número de cartão (algoritmo de Luhn)
export function cartaoValido(numero: string): boolean {
  const d = numero.replace(/\D/g, "");
  if (d.length < 13 || d.length > 19) return false;
  let soma = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    soma += n;
  }
  return soma % 10 === 0;
}

export function formatarCartao(v: string) {
  return v.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatarValidade(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export function validadeValida(v: string) {
  const [m, a] = v.split("/").map(Number);
  if (!m || !a || m < 1 || m > 12) return false;
  const hoje = new Date();
  const ano = 2000 + a;
  return ano > hoje.getFullYear() || (ano === hoje.getFullYear() && m >= hoje.getMonth() + 1);
}
