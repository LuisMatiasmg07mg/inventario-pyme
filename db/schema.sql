-- Esquema de Inventario Pyme. Es idempotente: se aplica en cada despliegue (ver scripts/migrate.mjs).

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  category text not null,
  unit text not null default 'unidad',
  cost integer not null check (cost >= 0),
  price integer not null check (price >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  -- Última defensa: aunque la aplicación fallara, la base de datos no acepta stock negativo.
  stock integer not null default 0 check (stock >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists movements (
  id uuid primary key default gen_random_uuid(),
  -- Orden de registro: desempata movimientos con la misma hora.
  seq bigint generated always as identity,
  product_id uuid not null references products (id) on delete cascade,
  type text not null check (type in ('entrada', 'salida', 'ajuste')),
  delta integer not null,
  unit_price integer not null default 0 check (unit_price >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  check ((type = 'entrada' and delta > 0) or (type = 'salida' and delta < 0) or type = 'ajuste')
);

create index if not exists movements_created_idx on movements (created_at desc);
create index if not exists movements_product_idx on movements (product_id, created_at desc);
