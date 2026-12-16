export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount < 100 && amount > 0 ? 2 : 0,
    maximumFractionDigits: amount < 100 && amount > 0 ? 2 : 0,
  }).format(amount);
}
