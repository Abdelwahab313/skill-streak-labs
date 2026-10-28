// Provided types and errors: do not edit.

export type Currency = 'USD' | 'EUR' | 'GBP' | (string & {});

export const USD: Currency = 'USD';
export const EUR: Currency = 'EUR';
export const GBP: Currency = 'GBP';

// Money is an integer amount of minor units (cents) of one currency.
export interface Money {
  amount: number;
  currency: Currency;
}

export class WalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidAmountError extends WalletError {
  constructor() { super('wallet: amount must be a positive integer'); }
}
export class InvalidCurrencyError extends WalletError {
  constructor() { super('wallet: currency must be set'); }
}
export class InsufficientFundsError extends WalletError {
  constructor() { super('wallet: insufficient funds'); }
}
export class WalletNotFoundError extends WalletError {
  constructor(id: string) { super(`wallet: ${id} not found`); }
}
export class WalletExistsError extends WalletError {
  constructor(id: string) { super(`wallet: ${id} already exists`); }
}
export class SameWalletError extends WalletError {
  constructor() { super('wallet: source and destination are the same'); }
}
export class UnknownRateError extends WalletError {
  constructor(from: Currency, to: Currency) { super(`wallet: no exchange rate ${from}->${to}`); }
}
