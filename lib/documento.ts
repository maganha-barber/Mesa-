/** CPF, CNPJ e telefone: só números, com os dígitos verificadores conferidos (pega erro de digitação). */
export const soNumeros = (s: string) => s.replace(/\D/g, "");

function cpfOk(c: string) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

function cnpjOk(c: string) {
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((acc, p, i) => acc + Number(c[i]) * p, 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}

export function documentoValido(doc: string) {
  const c = soNumeros(doc);
  return c.length === 11 ? cpfOk(c) : c.length === 14 ? cnpjOk(c) : false;
}

/** 000.000.000-00 ou 00.000.000/0000-00 enquanto digita. */
export function formatarDocumento(doc: string) {
  const c = soNumeros(doc).slice(0, 14);
  if (c.length <= 11) return c.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  return c.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
}

/** Celular com DDD: 11 dígitos começando o número com 9 (fixo com 10 também passa). */
export const telefoneValido = (t: string) => /^[1-9]{2}9?\d{8}$/.test(soNumeros(t));
export function formatarTelefone(t: string) {
  const c = soNumeros(t).slice(0, 11);
  if (c.length <= 2) return c;
  if (c.length <= 6) return `(${c.slice(0, 2)}) ${c.slice(2)}`;
  return c.length === 11 ? `(${c.slice(0, 2)}) ${c.slice(2, 7)}-${c.slice(7)}` : `(${c.slice(0, 2)}) ${c.slice(2, 6)}-${c.slice(6)}`;
}
