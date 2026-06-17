import { EventEmitter } from 'node:events';

/**
 * Mapa de eventos internos de la aplicación y su payload.
 * Arquitectura event-driven: los módulos emiten eventos y otros se suscriben,
 * sin acoplarse entre sí (patrón pub/sub).
 */
export interface FinvaultEvents {
  'transaction.created': {
    userId: string;
    transactionId: string;
    accountId: string;
    categoryId: string | null;
    type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
    amountCents: number;
  };
  'budget.exceeded': {
    userId: string;
    budgetId: string;
    categoryId: string;
    spentCents: number;
    limitCents: number;
  };
  'goal.reached': { userId: string; goalId: string; name: string };
}

type Handler<K extends keyof FinvaultEvents> = (payload: FinvaultEvents[K]) => void | Promise<void>;

/** EventEmitter con tipos: `emit`/`on` solo aceptan eventos y payloads válidos. */
class TypedEventBus {
  private readonly emitter = new EventEmitter();

  on<K extends keyof FinvaultEvents>(event: K, handler: Handler<K>): void {
    this.emitter.on(event, (payload: FinvaultEvents[K]) => void handler(payload));
  }

  emit<K extends keyof FinvaultEvents>(event: K, payload: FinvaultEvents[K]): void {
    this.emitter.emit(event, payload);
  }
}

/** Bus de eventos compartido (singleton). */
export const eventBus = new TypedEventBus();
