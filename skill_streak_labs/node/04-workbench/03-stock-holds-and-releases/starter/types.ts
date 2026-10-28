// Provided types and errors: do not edit.

export interface Clock {
  now(): number; // epoch ms
}

export type State = 'reserved' | 'confirmed' | 'cancelled' | 'expired';

// Invariant: supplied === available + reserved + sold, and no counter is negative.
export interface Stock {
  supplied: number;
  available: number;
  reserved: number;
  sold: number;
}

export interface Item {
  sku: string;
  qty: number;
}

export class InventoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidQuantityError extends InventoryError {
  constructor() { super('inventory: quantity must be a positive integer'); }
}
export class UnknownSKUError extends InventoryError {
  constructor(sku: string) { super(`inventory: unknown sku ${sku}`); }
}
export class InsufficientStockError extends InventoryError {
  constructor(sku: string) { super(`inventory: insufficient stock for ${sku}`); }
}
export class UnknownReservationError extends InventoryError {
  constructor(id: string) { super(`inventory: unknown reservation ${id}`); }
}
export class InvalidTransitionError extends InventoryError {
  constructor(from: State, action: string) { super(`inventory: cannot ${action} a ${from} reservation`); }
}
export class ExpiredError extends InventoryError {
  constructor(id: string) { super(`inventory: reservation ${id} expired`); }
}
