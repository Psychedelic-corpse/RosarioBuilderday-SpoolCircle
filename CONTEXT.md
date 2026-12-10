# SpoolCircle — Red Cooperativa de Emprendimientos 3D en Tiempo Real

## Evento y Reglas de Entrega
- **Evento**: Supabase Builder Day: Rosario (https://supabase.com/builderday/city/rosario)
- **Ventana**: 10 de diciembre de 2026, 18:22 - 19:52 UTC-3 (90 minutos)
- **Requisito obligatorio**: Usar al menos una funcionalidad core de Supabase (**Postgres Database + Realtime**).
- **Repositorio GitHub**: Público y creado después de las 18:22 UTC-3. Commits y push frecuentes desde el arranque.
- **Deploy**: App pública y funcionando en Vercel antes de las 19:52 UTC-3.
- **Preview de Submit (NO editable)**: Al enviar el formulario, la plataforma captura `<title>`, `<meta name="description">`, un screenshot y un scroll video. La página principal debe explicar claro el proyecto y verse impecable al hacer scroll ANTES de hacer submit.

## Concepto del Producto
**SpoolCircle** conecta un círculo de amigos con pequeños emprendimientos de impresión 3D bajo el **estándar Bambu Lab** (A1, A1 Mini, P1S, X1C + AMS), donde cada uno tiene un **nicho semi-fijo** y maquinaria específica:
- **Maker A (ej. Sofi / Estudio Forma)**: Decoración de interiores, lámparas y objetos de arte estilo Pinterest (Bambu Lab A1 + AMS — PLA Mate, PLA Silk, tonos tierra/crema/terracota).
- **Maker B (ej. Lucas / ForgeMini)**: Miniaturas para Warhammer 40k, D&D y tabletop de alta precisión (Bambu Lab A1 Mini con boquilla 0.2mm — PLA+ Gris, Negro Mate, tonos metálicos).
- **Maker C (ej. Ema / TechPrint)**: Equipamiento, soportes y productos técnicos funcionales (Bambu Lab X1C / P1S cámara cerrada + AMS — PETG, ABS, ASA, TPU, PLA-CF).

Cuando entra una orden que un emprendimiento no puede cubrir (por nicho, tipo de máquina/cámara cerrada/boquilla 0.2mm, o falta de filamento), la plataforma la enruta al miembro ideal del círculo:
1. **Inventario de filamentos y capacidad en tiempo real (Supabase Realtime)**:
   - Cada emprendimiento publica sus bobinas activas (color hex real, material, gramos restantes) y el estado de su impresora (`available` | `printing` | `busy`).
   - Cuando alguien imprime, el consumo de gramos se refleja en vivo en todo el círculo.
2. **Delegación inteligente de Órdenes de Impresión + Logística + Alertas en Vivo**:
   - Desde el front se carga una **Orden de Impresión** indicando los filamentos necesarios (material, color, gramos estimados, plazo).
   - El sistema analiza en tiempo real qué amigos tienen esos filamentos disponibles, su nicho e impresora libre, y genera el **plan logístico automático** (asignación directa a 1 maker o asignación colaborativa: quién aporta el filamento + quién imprime).
   - Al crear o aceptar la orden, se disparan **alertas en tiempo real** (centro de notificaciones + toasts vía Supabase Realtime) para los makers involucrados, además de alertas automáticas cuando una bobina baja de stock crítico (< 200g).
3. **Balance Cooperativo y Compensación de Favores (Clearing del Círculo)**:
   - Cada orden delegada o aporte de filamento suma créditos de producción/gramos entre miembros.
   - Si se forman cruces o ciclos mutuos (A derivó a B, B derivó a C, C derivó a A), el panel de **Balance del Círculo** muestra el grafo de intercambios y permite compensar los saldos mutuos en 1 click en Postgres/Realtime sin mover dinero ni bobinas de más.
4. **Stock comunitario de tiendas locales**:
   - Lista rápida donde el círculo reporta qué proveedores locales tienen stock de cada filamento.

## Stack Técnico
- **Framework**: Next.js (App Router, TypeScript) + Tailwind CSS
- **Backend / DB / Realtime**: Supabase (`@supabase/supabase-js`)
  - Sin login obligatorio (selector rápido de maker activo en el header para que votantes y jueces prueben todo en 2 segundos).
- **Deploy**: Vercel

## Esquema Supabase (3 tablas + Realtime)
1. `spools`:
   - `id` (uuid pk)
   - `owner_name` (text)
   - `owner_niche` (text)
   - `brand` (text)
   - `material` (text: PLA, PETG, TPU, ABS)
   - `color_name` (text)
   - `color_hex` (text)
   - `initial_grams` (int, default 1000)
   - `remaining_grams` (int)
   - `status` (text: `available` | `printing` | `lent`)
   - `updated_at` (timestamptz)
2. `orders`:
   - `id` (uuid pk)
   - `type` (text: `print_order` | `filament_loan`)
   - `title` (text)
   - `material` (text)
   - `color_name` (text)
   - `requester_name` (text)
   - `fulfiller_name` (text)
   - `spool_id` (uuid nullable references spools)
   - `grams` (int)
   - `due_days` (int)
   - `logistics_note` (text: plan logistico generado automaticamente, ej. asignacion directa o split filamento/impresion)
   - `status` (text: `open` | `printing` | `completed` | `netted`)
   - `created_at` (timestamptz)
3. `settlements`:
   - `id` (uuid pk)
   - `cycle_description` (text)
   - `grams_cancelled` (int)
   - `participants_count` (int)
   - `created_at` (timestamptz)

Habilitar **Supabase Realtime** (`alter publication supabase_realtime add table spools, orders, settlements;`) y políticas RLS públicas de lectura/escritura para demo del hackatón.

## División de Trabajo entre Sesiones
- **Sesión Deployer / Base**: Inicializa Next.js + Tailwind + `@supabase/supabase-js` en `/Users/emair/Developer/supabase-builderday-rosario`, crea `supabase/schema.sql` (tablas + realtime + seed realista con 4 emprendimientos/nichos, 12 bobinas y 3 órdenes formando un ciclo compensable), configura `.env.example` / `lib/supabase.ts` / `lib/clearing.ts`, hace commits/push frecuentes a GitHub y configura el deploy en Vercel.
- **Sesión UI**: Lee `CONTEXT.md` y diseña la landing + dashboard en vivo (hero claro, grilla visual de bobinas con colores reales, delegador de órdenes con smart match, grafo de balance cooperativo y meta tags `<title>` / `<meta name="description">`).
