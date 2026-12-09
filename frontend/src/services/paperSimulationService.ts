export type SimulatedOrderSide = 'BUY' | 'SELL';
export type SimulatedOrderType = 'MARKET' | 'LIMIT';
export type SimulatedOrderStatus = 'PENDING' | 'FILLED' | 'CANCELLED' | 'REJECTED';

export interface SimulatedOrderRequest {
  symbol: string;
  side: SimulatedOrderSide;
  orderType: SimulatedOrderType;
  quantity: number;
  limitPrice?: number;
  marketPrice: number;
}

export interface SimulatedOrder {
  id: string;
  symbol: string;
  side: SimulatedOrderSide;
  orderType: SimulatedOrderType;
  quantity: number;
  requestedPrice: number;
  filledPrice: number | null;
  slippage: number;
  fees: number;
  status: SimulatedOrderStatus;
  rejectionReason?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SimulatedPosition {
  symbol: string;
  side: 'LONG' | 'SHORT';
  quantity: number;
  avgEntryPrice: number;
  lastMarkPrice: number;
  usedMargin: number;
  unrealizedPnl: number;
}

export interface SimulatedTransaction {
  id: string;
  type: 'ORDER_FILLED' | 'ORDER_CANCELLED' | 'ORDER_REJECTED' | 'SIMULATION_RESET';
  symbol: string;
  summary: string;
  cashDelta: number;
  timestampIso: string;
}

export interface SimulationResetEntry {
  previousCash: number;
  previousNetPnl: number;
  restoredCapital: number;
  timestampIso: string;
}

export interface PaperSimulationState {
  provenance: 'SIMULATED_EDUCATIONAL_ACTIVITY';
  syncMode: 'LOCAL_STORAGE' | 'BACKEND_POSTGRESQL';
  initialCapital: number;
  availableCash: number;
  usedMargin: number;
  realizedPnl: number;
  unrealizedPnl: number;
  netPnl: number;
  positions: SimulatedPosition[];
  orders: SimulatedOrder[];
  transactions: SimulatedTransaction[];
  resetHistory: SimulationResetEntry[];
  updatedAtIso: string;
}

const STORAGE_KEY = 'nextrade_phase60_paper_simulation_v1';
const INITIAL_CAPITAL = 25000.0;
const MAX_ORDER_QUANTITY = 750;
const MAX_OPEN_POSITIONS = 5;
const MARGIN_RATE = 0.01; // 1% illustrative simulated margin on index notional
const SLIPPAGE_RATE = 0.0005;

export function createInitialPaperSimulationState(): PaperSimulationState {
  const now = new Date().toISOString();
  return {
    provenance: 'SIMULATED_EDUCATIONAL_ACTIVITY',
    syncMode: 'LOCAL_STORAGE',
    initialCapital: INITIAL_CAPITAL,
    availableCash: INITIAL_CAPITAL,
    usedMargin: 0,
    realizedPnl: 0,
    unrealizedPnl: 0,
    netPnl: 0,
    positions: [],
    orders: [],
    transactions: [],
    resetHistory: [],
    updatedAtIso: now,
  };
}

export function parsePaperSimulationSafely(raw: string | null): PaperSimulationState {
  try {
    if (!raw) return createInitialPaperSimulationState();
    const parsed = JSON.parse(raw) as Partial<PaperSimulationState>;
    if (
      !parsed ||
      typeof parsed.initialCapital !== 'number' ||
      typeof parsed.availableCash !== 'number' ||
      !Array.isArray(parsed.positions) ||
      !Array.isArray(parsed.orders) ||
      !Array.isArray(parsed.transactions)
    ) {
      return createInitialPaperSimulationState();
    }
    return {
      provenance: 'SIMULATED_EDUCATIONAL_ACTIVITY',
      syncMode: parsed.syncMode === 'BACKEND_POSTGRESQL' ? 'BACKEND_POSTGRESQL' : 'LOCAL_STORAGE',
      initialCapital: parsed.initialCapital,
      availableCash: parsed.availableCash,
      usedMargin: typeof parsed.usedMargin === 'number' ? parsed.usedMargin : 0,
      realizedPnl: typeof parsed.realizedPnl === 'number' ? parsed.realizedPnl : 0,
      unrealizedPnl: typeof parsed.unrealizedPnl === 'number' ? parsed.unrealizedPnl : 0,
      netPnl: typeof parsed.netPnl === 'number' ? parsed.netPnl : 0,
      positions: parsed.positions,
      orders: parsed.orders.slice(0, 50),
      transactions: parsed.transactions.slice(0, 80),
      resetHistory: Array.isArray(parsed.resetHistory) ? parsed.resetHistory.slice(0, 20) : [],
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : new Date().toISOString(),
    };
  } catch {
    return createInitialPaperSimulationState();
  }
}

function safeRead(): PaperSimulationState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialPaperSimulationState();
    }
    return parsePaperSimulationSafely(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createInitialPaperSimulationState();
  }
}

function safeWrite(state: PaperSimulationState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function validateSimulatedOrder(
  req: SimulatedOrderRequest,
  state: PaperSimulationState
): { valid: boolean; reason?: string; requiredMargin: number; estimatedFees: number } {
  const symbol = (req.symbol || '').trim().toUpperCase();
  if (!symbol) {
    return { valid: false, reason: 'Symbol is required.', requiredMargin: 0, estimatedFees: 0 };
  }
  if (!Number.isFinite(req.quantity) || req.quantity <= 0) {
    return {
      valid: false,
      reason: 'Order quantity must be a positive number.',
      requiredMargin: 0,
      estimatedFees: 0,
    };
  }
  if (req.quantity > MAX_ORDER_QUANTITY) {
    return {
      valid: false,
      reason: `Risk Limit Veto: quantity ${req.quantity} exceeds MAX_ORDER_QUANTITY (${MAX_ORDER_QUANTITY}).`,
      requiredMargin: 0,
      estimatedFees: 0,
    };
  }

  const refPrice = req.orderType === 'LIMIT' ? Number(req.limitPrice) : Number(req.marketPrice);
  if (!Number.isFinite(refPrice) || refPrice <= 0) {
    return {
      valid: false,
      reason: 'Order reference price must be positive.',
      requiredMargin: 0,
      estimatedFees: 0,
    };
  }

  const existingPos = state.positions.find((p) => p.symbol === symbol);
  if (!existingPos && state.positions.length >= MAX_OPEN_POSITIONS) {
    return {
      valid: false,
      reason: `Risk Limit Veto: max ${MAX_OPEN_POSITIONS} open simulated positions reached.`,
      requiredMargin: 0,
      estimatedFees: 0,
    };
  }

  const notional = refPrice * req.quantity;
  const requiredMargin = Math.round(notional * MARGIN_RATE * 100) / 100;
  const estimatedFees = Math.round((Math.min(20, notional * 0.0005) + notional * 0.0002) * 100) / 100;

  // If reducing/closing an existing opposite position, no extra opening margin is needed
  const isReducing =
    existingPos &&
    ((existingPos.side === 'LONG' && req.side === 'SELL') ||
      (existingPos.side === 'SHORT' && req.side === 'BUY'));

  if (!isReducing && requiredMargin + estimatedFees > state.availableCash) {
    return {
      valid: false,
      reason: `Risk Limit Veto: required simulated margin + fees (₹${(requiredMargin + estimatedFees).toFixed(2)}) exceeds available cash (₹${state.availableCash.toFixed(2)}).`,
      requiredMargin,
      estimatedFees,
    };
  }

  return { valid: true, requiredMargin, estimatedFees };
}

export type LedgerEventListener = (tx: SimulatedTransaction) => void;

export class PaperSimulationStore {
  private state: PaperSimulationState;
  private listeners = new Set<(state: PaperSimulationState) => void>();
  private eventListeners = new Set<LedgerEventListener>();
  private persist: boolean;

  constructor(persist = true) {
    this.persist = persist;
    this.state = persist ? safeRead() : createInitialPaperSimulationState();
  }

  getState(): PaperSimulationState {
    return {
      ...this.state,
      positions: this.state.positions.map((p) => ({ ...p })),
      orders: this.state.orders.map((o) => ({ ...o })),
      transactions: this.state.transactions.map((t) => ({ ...t })),
      resetHistory: (this.state.resetHistory || []).map((r) => ({ ...r })),
    };
  }

  onLedgerEvent(listener: LedgerEventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  private emitLedgerEvent(tx: SimulatedTransaction): void {
    this.eventListeners.forEach((fn) => fn(tx));
  }

  applyRemoteSnapshot(remote: Partial<PaperSimulationState>, syncMode: 'LOCAL_STORAGE' | 'BACKEND_POSTGRESQL' = 'BACKEND_POSTGRESQL'): void {
    if (!remote || typeof remote.availableCash !== 'number') return;
    this.state = {
      provenance: 'SIMULATED_EDUCATIONAL_ACTIVITY',
      syncMode,
      initialCapital: typeof remote.initialCapital === 'number' ? remote.initialCapital : INITIAL_CAPITAL,
      availableCash: remote.availableCash,
      usedMargin: typeof remote.usedMargin === 'number' ? remote.usedMargin : 0,
      realizedPnl: typeof remote.realizedPnl === 'number' ? remote.realizedPnl : 0,
      unrealizedPnl: typeof remote.unrealizedPnl === 'number' ? remote.unrealizedPnl : 0,
      netPnl: typeof remote.netPnl === 'number' ? remote.netPnl : 0,
      positions: Array.isArray(remote.positions) ? remote.positions : [],
      orders: Array.isArray(remote.orders) ? remote.orders : [],
      transactions: Array.isArray(remote.transactions) ? remote.transactions : [],
      resetHistory: Array.isArray(remote.resetHistory) ? remote.resetHistory : [],
      updatedAtIso: typeof remote.updatedAtIso === 'string' ? remote.updatedAtIso : new Date().toISOString(),
    };
    this.emit();
  }

  subscribe(listener: (state: PaperSimulationState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.persist) safeWrite(this.state);
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  submitOrder(req: SimulatedOrderRequest): SimulatedOrder {
    const now = new Date().toISOString();
    const symbol = (req.symbol || 'NIFTY').trim().toUpperCase();
    const validation = validateSimulatedOrder(req, this.state);
    const refPrice = req.orderType === 'LIMIT' ? Number(req.limitPrice || 0) : Number(req.marketPrice || 0);

    if (!validation.valid) {
      const rejected: SimulatedOrder = {
        id: `sim-ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        symbol,
        side: req.side,
        orderType: req.orderType,
        quantity: req.quantity,
        requestedPrice: refPrice,
        filledPrice: null,
        slippage: 0,
        fees: 0,
        status: 'REJECTED',
        rejectionReason: validation.reason,
        createdAtIso: now,
        updatedAtIso: now,
      };
      const rejectTx: SimulatedTransaction = {
        id: `sim-tx-${Date.now()}`,
        type: 'ORDER_REJECTED' as const,
        symbol,
        summary: `Rejected ${req.side} ${req.quantity} ${symbol}: ${validation.reason}`,
        cashDelta: 0,
        timestampIso: now,
      };
      this.state = {
        ...this.state,
        orders: [rejected, ...this.state.orders].slice(0, 50),
        transactions: [rejectTx, ...this.state.transactions].slice(0, 80),
        updatedAtIso: now,
      };
      this.emit();
      this.emitLedgerEvent(rejectTx);
      return rejected;
    }

    if (req.orderType === 'LIMIT') {
      const pending: SimulatedOrder = {
        id: `sim-ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        symbol,
        side: req.side,
        orderType: 'LIMIT',
        quantity: req.quantity,
        requestedPrice: refPrice,
        filledPrice: null,
        slippage: 0,
        fees: validation.estimatedFees,
        status: 'PENDING',
        createdAtIso: now,
        updatedAtIso: now,
      };
      this.state = {
        ...this.state,
        orders: [pending, ...this.state.orders].slice(0, 50),
        updatedAtIso: now,
      };
      this.emit();
      return pending;
    }

    return this.executeFill(symbol, req.side, req.orderType, req.quantity, refPrice, validation.estimatedFees, now);
  }

  private executeFill(
    symbol: string,
    side: SimulatedOrderSide,
    orderType: SimulatedOrderType,
    quantity: number,
    refPrice: number,
    fees: number,
    now: string,
    existingOrderId?: string
  ): SimulatedOrder {
    const slippagePerUnit = Math.round(refPrice * SLIPPAGE_RATE * 100) / 100;
    const filledPrice =
      side === 'BUY'
        ? Math.round((refPrice + slippagePerUnit) * 100) / 100
        : Math.round((refPrice - slippagePerUnit) * 100) / 100;

    let availableCash = this.state.availableCash - fees;
    let realizedDelta = -fees;
    const positions = this.state.positions.map((p) => ({ ...p }));
    const idx = positions.findIndex((p) => p.symbol === symbol);

    if (idx === -1) {
      const margin = Math.round(filledPrice * quantity * MARGIN_RATE * 100) / 100;
      availableCash -= margin;
      positions.push({
        symbol,
        side: side === 'BUY' ? 'LONG' : 'SHORT',
        quantity,
        avgEntryPrice: filledPrice,
        lastMarkPrice: refPrice,
        usedMargin: margin,
        unrealizedPnl: 0,
      });
    } else {
      const pos = positions[idx];
      const sameDir =
        (pos.side === 'LONG' && side === 'BUY') || (pos.side === 'SHORT' && side === 'SELL');
      if (sameDir) {
        const newQty = pos.quantity + quantity;
        const newAvg =
          (pos.avgEntryPrice * pos.quantity + filledPrice * quantity) / newQty;
        const addMargin = Math.round(filledPrice * quantity * MARGIN_RATE * 100) / 100;
        availableCash -= addMargin;
        pos.quantity = newQty;
        pos.avgEntryPrice = Math.round(newAvg * 100) / 100;
        pos.usedMargin = Math.round((pos.usedMargin + addMargin) * 100) / 100;
        pos.lastMarkPrice = refPrice;
      } else {
        const closeQty = Math.min(pos.quantity, quantity);
        const pnlPerUnit =
          pos.side === 'LONG' ? filledPrice - pos.avgEntryPrice : pos.avgEntryPrice - filledPrice;
        const grossPnl = pnlPerUnit * closeQty;
        const releasedMargin = Math.round((pos.usedMargin * (closeQty / pos.quantity)) * 100) / 100;
        availableCash += releasedMargin + grossPnl;
        realizedDelta += grossPnl;

        if (closeQty >= pos.quantity) {
          positions.splice(idx, 1);
          const remaining = quantity - closeQty;
          if (remaining > 0) {
            const newMargin = Math.round(filledPrice * remaining * MARGIN_RATE * 100) / 100;
            availableCash -= newMargin;
            positions.push({
              symbol,
              side: side === 'BUY' ? 'LONG' : 'SHORT',
              quantity: remaining,
              avgEntryPrice: filledPrice,
              lastMarkPrice: refPrice,
              usedMargin: newMargin,
              unrealizedPnl: 0,
            });
          }
        } else {
          pos.quantity -= closeQty;
          pos.usedMargin = Math.max(0, Math.round((pos.usedMargin - releasedMargin) * 100) / 100);
          pos.lastMarkPrice = refPrice;
        }
      }
    }

    const totalUsedMargin = positions.reduce((acc, p) => acc + p.usedMargin, 0);
    const totalUnrealized = positions.reduce((acc, p) => {
      const diff = p.side === 'LONG' ? p.lastMarkPrice - p.avgEntryPrice : p.avgEntryPrice - p.lastMarkPrice;
      p.unrealizedPnl = Math.round(diff * p.quantity * 100) / 100;
      return acc + p.unrealizedPnl;
    }, 0);
    const realizedPnl = Math.round((this.state.realizedPnl + realizedDelta) * 100) / 100;

    const filledOrder: SimulatedOrder = {
      id: existingOrderId || `sim-ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      symbol,
      side,
      orderType,
      quantity,
      requestedPrice: refPrice,
      filledPrice,
      slippage: slippagePerUnit,
      fees,
      status: 'FILLED',
      createdAtIso: now,
      updatedAtIso: now,
    };

    const nextOrders = existingOrderId
      ? this.state.orders.map((o) => (o.id === existingOrderId ? filledOrder : o))
      : [filledOrder, ...this.state.orders];

    const fillTx: SimulatedTransaction = {
      id: `sim-tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'ORDER_FILLED' as const,
      symbol,
      summary: `FILLED ${side} ${quantity} ${symbol} @ ₹${filledPrice.toFixed(2)} (Fees: ₹${fees.toFixed(2)})`,
      cashDelta: Math.round((availableCash - this.state.availableCash) * 100) / 100,
      timestampIso: now,
    };

    this.state = {
      provenance: 'SIMULATED_EDUCATIONAL_ACTIVITY',
      syncMode: this.state.syncMode,
      initialCapital: this.state.initialCapital,
      availableCash: Math.round(availableCash * 100) / 100,
      usedMargin: Math.round(totalUsedMargin * 100) / 100,
      realizedPnl,
      unrealizedPnl: Math.round(totalUnrealized * 100) / 100,
      netPnl: Math.round((realizedPnl + totalUnrealized) * 100) / 100,
      positions,
      orders: nextOrders.slice(0, 50),
      transactions: [fillTx, ...this.state.transactions].slice(0, 80),
      resetHistory: this.state.resetHistory || [],
      updatedAtIso: now,
    };
    this.emit();
    this.emitLedgerEvent(fillTx);
    return filledOrder;
  }

  cancelOrder(orderId: string): boolean {
    const target = this.state.orders.find((o) => o.id === orderId && o.status === 'PENDING');
    if (!target) return false;
    const now = new Date().toISOString();
    const cancelTx: SimulatedTransaction = {
      id: `sim-tx-${Date.now()}`,
      type: 'ORDER_CANCELLED' as const,
      symbol: target.symbol,
      summary: `CANCELLED ${target.side} ${target.quantity} ${target.symbol} LIMIT @ ₹${target.requestedPrice.toFixed(2)}`,
      cashDelta: 0,
      timestampIso: now,
    };
    this.state = {
      ...this.state,
      orders: this.state.orders.map((o) =>
        o.id === orderId ? { ...o, status: 'CANCELLED', updatedAtIso: now } : o
      ),
      transactions: [cancelTx, ...this.state.transactions].slice(0, 80),
      updatedAtIso: now,
    };
    this.emit();
    this.emitLedgerEvent(cancelTx);
    return true;
  }

  resetSimulation(): void {
    const prevCash = this.state.availableCash;
    const prevNet = this.state.netPnl;
    const prevResets = this.state.resetHistory || [];
    const fresh = createInitialPaperSimulationState();
    const now = fresh.updatedAtIso;
    const resetTx: SimulatedTransaction = {
      id: `sim-tx-${Date.now()}`,
      type: 'SIMULATION_RESET',
      symbol: 'ALL',
      summary: `Simulation portfolio reset to ₹${INITIAL_CAPITAL.toLocaleString('en-IN')} educational baseline.`,
      cashDelta: Math.round((INITIAL_CAPITAL - prevCash) * 100) / 100,
      timestampIso: now,
    };
    this.state = {
      ...fresh,
      syncMode: this.state.syncMode,
      transactions: [resetTx],
      resetHistory: [
        {
          previousCash: prevCash,
          previousNetPnl: prevNet,
          restoredCapital: INITIAL_CAPITAL,
          timestampIso: now,
        },
        ...prevResets,
      ].slice(0, 20),
    };
    this.emit();
    this.emitLedgerEvent(resetTx);
  }
}

export const paperSimulationService = new PaperSimulationStore(true);
