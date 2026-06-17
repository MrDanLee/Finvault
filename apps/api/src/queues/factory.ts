import { Queue, Worker, type Job, type JobsOptions } from 'bullmq';
import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../config/env.js';
import { queueConnection } from './connection.js';

/**
 * Cola de trabajos en segundo plano genérica.
 *
 * `enqueue` añade un trabajo; un *worker* lo procesa de forma asíncrona con
 * reintentos automáticos. `scheduleRepeatable` programa un trabajo periódico
 * (cron) sin duplicarlo entre instancias (BullMQ deduplica por `jobId`).
 */
export interface JobQueue<T> {
  enqueue: (data: T, opts?: JobsOptions) => Promise<void>;
  scheduleRepeatable: (jobId: string, pattern: string, data: T) => Promise<void>;
  close: () => Promise<void>;
}

/**
 * Crea una cola con su worker. En tests no hay Redis: el trabajo se ejecuta en
 * el momento (inline) para que los flujos sigan siendo verificables.
 */
export function createJobQueue<T>(
  name: string,
  processor: (data: T) => Promise<void>,
  env: Env,
  log: FastifyBaseLogger,
): JobQueue<T> {
  if (env.NODE_ENV === 'test') {
    return {
      enqueue: (data) => processor(data),
      scheduleRepeatable: () => Promise.resolve(),
      close: () => Promise.resolve(),
    };
  }

  const connection = queueConnection(env);
  const queue = new Queue<T, void, string>(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  });

  const worker = new Worker<T, void, string>(
    name,
    (job: Job<T, void, string>) => processor(job.data),
    {
      connection,
      concurrency: 5,
    },
  );

  worker.on('failed', (job, err) => {
    log.error({ queue: name, jobId: job?.id, err }, 'Job falló');
  });

  // BullMQ deriva los tipos de `add` de condicionales (ExtractNameType/DataType)
  // que no se pueden reducir con el genérico `T`. Acotamos `add` a la firma que
  // realmente usamos para conservar el tipado en la frontera de la cola.
  const add = queue.add.bind(queue) as (
    name: string,
    data: T,
    opts?: JobsOptions,
  ) => Promise<unknown>;

  return {
    enqueue: async (data, opts) => {
      await add(name, data, opts);
    },
    scheduleRepeatable: async (jobId, pattern, data) => {
      await add(name, data, { jobId, repeat: { pattern } });
    },
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
