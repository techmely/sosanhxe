export interface LoanInput {
  price: number;
  downPaymentPct: number; // 0..1
  annualRate: number; // 0..1
  months: number;
}

export interface LoanRow {
  month: number;
  principal: number;
  interest: number;
  payment: number;
  balance: number;
}

export interface LoanResult {
  loanAmount: number;
  downPayment: number;
  rows: LoanRow[];
  totalInterest: number;
  totalPaid: number; // down payment + all instalments
  firstPayment: number;
}

/** Declining-balance schedule: equal principal each month, interest on the remaining balance. */
export function buildLoanSchedule(input: LoanInput): LoanResult {
  const down = Math.round(input.price * input.downPaymentPct);
  const loan = input.price - down;
  const n = Math.max(1, Math.round(input.months));
  const monthlyPrincipal = loan / n;
  const r = input.annualRate / 12;
  const rows: LoanRow[] = [];
  let balance = loan;
  for (let m = 1; m <= n; m++) {
    const interest = balance * r;
    const principal = m === n ? balance : monthlyPrincipal;
    balance = Math.max(0, balance - principal);
    rows.push({ month: m, principal: Math.round(principal), interest: Math.round(interest), payment: Math.round(principal + interest), balance: Math.round(balance) });
  }
  const totalInterest = rows.reduce((s, x) => s + x.interest, 0);
  return { loanAmount: loan, downPayment: down, rows, totalInterest, totalPaid: down + loan + totalInterest, firstPayment: rows[0].payment };
}
