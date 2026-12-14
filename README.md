# Inventario Pyme

Sistema de inventario para una pyme: catálogo de productos, entradas y salidas de stock, alertas de reposición, reportes de ventas e **importación y exportación a Excel**.

La demo usa una ferretería ficticia con 24 productos y 60 días de movimientos generados.

## Qué resuelve

Muchas pymes llevan el stock en una planilla que nadie actualiza a tiempo. Este sistema:

- **Registra cada movimiento.** Entradas de proveedor, ventas y ajustes por conteo físico. El stock nunca se edita a mano, así que siempre se sabe por qué cambió.
- **Avisa qué reponer.** Cada producto tiene un stock mínimo. El resumen muestra los agotados y los que están bajo el mínimo, con la cantidad sugerida a pedir.
- **Muestra cómo va el negocio.**
  - Ventas de los últimos 30 días comparadas con los 30 anteriores.
  - Ventas por día.
  - Productos más vendidos.
  - Valor del inventario por categoría.
- **Habla Excel.**
  - **Exportar:** productos y stock en un .xlsx con formato de pesos, filtros, fórmulas de valor, los productos por reponer en rojo y una hoja de resumen. También exporta movimientos de 30 o 90 días y CSV para otros sistemas.
  - **Importar:** sube un .xlsx o .csv. Antes de guardar, el sistema muestra qué productos se crean, cuáles se actualizan y qué filas tienen errores, con el número de fila y el motivo. Nada se guarda hasta confirmar, y se guarda todo o nada.
  - El Excel exportado se puede editar y volver a subir tal cual. También hay una plantilla con instrucciones.

## Decisiones técnicas

| | |
|---|---|
| Stack | Next.js 15 (App Router), React 19, TypeScript, Postgres, Zod, ExcelJS |
| Stock consistente | Cada movimiento bloquea la fila del producto (`select … for update`) dentro de una transacción. Si dos ventas llegan a la vez, la segunda ve el stock ya descontado. Además, la base tiene `check (stock >= 0)` como última defensa. |
| Trazabilidad | Importar un Excel actualiza los datos de los productos existentes, pero **no** su stock: el stock solo cambia con movimientos. |
| Dos repositorios, un contrato | `MemoryRepository` (demo y pruebas) y `PostgresRepository` pasan **las mismas pruebas**. Entre ellas: 12 ventas simultáneas sobre 5 unidades, de las que deben resultar exactamente 5. |
| Formato chileno | Pesos sin decimales, fechas en `America/Santiago` (también dentro del Excel), CSV con `;` y BOM para que Excel respete los tildes. Al importar acepta `$12.990`. |
| Acceso | Contraseña única con cookie `httpOnly` firmada con HMAC. El middleware protege páginas y API. |
| Despliegue sin pasos manuales | El build aplica el esquema (idempotente). Una base vacía se llena con los datos de ejemplo la primera vez. |

## Correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:3000 e ingresa con `demo1234`. Sin `DATABASE_URL` todo funciona en memoria.

Para usar Postgres, copia `.env.example` a `.env.local` y completa `DATABASE_URL`.

## Pruebas

```bash
npm run lint
npm run typecheck
npm test
```

- **Siempre corren:** cálculos de ventas y stock, lectura y escritura de CSV y Excel (incluido exportar y volver a importar), validaciones, rutas de la API, middleware y datos de ejemplo.
- **Con `DATABASE_URL`:** además, el contrato completo contra Postgres. En GitHub Actions se levanta un Postgres 16 para eso.

## Desplegar en Vercel

1. Importa el repositorio en Vercel.
2. En **Storage**, conecta una base Postgres (por ejemplo Neon). Vercel agrega `DATABASE_URL` sola.
3. Opcional: define `ADMIN_PASSWORD`. Si no la defines, la pantalla de ingreso muestra la contraseña de demo, que es lo práctico para un portafolio.
4. Despliega. El esquema y los datos de ejemplo se cargan solos. El botón "Restaurar datos de ejemplo" deja todo como al principio.
