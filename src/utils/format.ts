export function formatBRL(value: string | number | null | undefined, decimals = 2): string {
  const num = Number(String(value ?? "0").replace(",", "."));
  if (Number.isNaN(num)) return `R$ ${value ?? "0,00"}`;
  return num.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPercentBR(value: string | number | null | undefined, decimals = 2): string {
  const num = Number(String(value ?? "0").replace(",", "."));
  if (Number.isNaN(num)) return `${value ?? "0"}%`;
  return `${num.toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatDecimalBR(value: string | number | null | undefined, decimals = 2): string {
  const num = Number(String(value ?? "0").replace(",", "."));
  if (Number.isNaN(num)) return String(value ?? "0");
  return num.toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
