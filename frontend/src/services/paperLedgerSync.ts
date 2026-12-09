import { api } from './api';
import { getActiveSession } from './authSession';
import {
  paperSimulationService,
  type SimulatedOrder,
  type SimulatedOrderRequest,
} from './paperSimulationService';

function isBackendAuthenticated(): boolean {
  const session = getActiveSession();
  return Boolean(session && session.authenticated && session.mode !== 'read_only_demo');
}

export async function syncPaperLedgerFromBackend(): Promise<void> {
  if (!isBackendAuthenticated()) return;
  try {
    const remote = await api.getPaperLedgerAccount();
    paperSimulationService.applyRemoteSnapshot(remote, 'BACKEND_POSTGRESQL');
  } catch {
    // Gracefully keep local storage simulation if backend /paper-ledger is not deployed yet
  }
}

export async function submitUnifiedOrder(
  req: SimulatedOrderRequest,
  idempotencyKey?: string
): Promise<SimulatedOrder> {
  if (isBackendAuthenticated()) {
    try {
      const res = await api.submitPaperLedgerOrder(req, idempotencyKey);
      if (res?.snapshot) {
        paperSimulationService.applyRemoteSnapshot(res.snapshot, 'BACKEND_POSTGRESQL');
      }
      if (res?.order) {
        return res.order as SimulatedOrder;
      }
    } catch {
      // Fallback to local deterministic store if backend route is unavailable
    }
  }
  return paperSimulationService.submitOrder(req);
}

export async function cancelUnifiedOrder(orderId: string): Promise<boolean> {
  if (isBackendAuthenticated()) {
    try {
      const res = await api.cancelPaperLedgerOrder(orderId);
      if (res?.snapshot) {
        paperSimulationService.applyRemoteSnapshot(res.snapshot, 'BACKEND_POSTGRESQL');
      }
      return Boolean(res?.cancelled);
    } catch {
      // Fallback to local store
    }
  }
  return paperSimulationService.cancelOrder(orderId);
}

export async function resetUnifiedSimulation(): Promise<void> {
  if (isBackendAuthenticated()) {
    try {
      const res = await api.resetPaperLedger();
      if (res?.snapshot) {
        paperSimulationService.applyRemoteSnapshot(res.snapshot, 'BACKEND_POSTGRESQL');
        return;
      }
    } catch {
      // Fallback to local store
    }
  }
  paperSimulationService.resetSimulation();
}
