import postgres from "postgres";
import { buildSeed } from "../seed";
import { MemoryRepository } from "./memory";
import { PostgresRepository } from "./postgres";
import type { InventoryRepository } from "./repository";

const globalForRepo = globalThis as unknown as { repo?: Promise<InventoryRepository> };

async function create(): Promise<InventoryRepository> {
  const url = process.env.DATABASE_URL;
  if (!url) return new MemoryRepository(buildSeed());
  const repo = new PostgresRepository(postgres(url, { max: 5, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require", onnotice: () => {} }));
  // Una base de datos recién creada parte con los datos de ejemplo, para que la demo no se vea vacía.
  if ((await repo.countProducts()) === 0) await repo.reset(buildSeed());
  return repo;
}

export function getRepository(): Promise<InventoryRepository> {
  globalForRepo.repo ??= create().catch((err) => { globalForRepo.repo = undefined; throw err; });
  return globalForRepo.repo;
}

export const isDemoMode = () => !process.env.DATABASE_URL;
