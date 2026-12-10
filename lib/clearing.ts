import type {
  BalanceEdge,
  ClearingResult,
  DetectedCycle,
  MakerNetBalance,
  Order,
} from "./types";

/**
 * Construye el grafo dirigido de saldos pendientes entre makers.
 * Cada arista (from -> to) representa cuantos gramos debe `from` (requester)
 * a `to` (fulfiller) sumando todas las ordenes activas (no compensadas).
 * Si existen deudas reciprocas directas (A -> B y B -> A), las mantiene
 * separadas para que tambien puedan detectarse como ciclos de 2 nodos.
 */
export function buildBalanceEdges(orders: Order[]): BalanceEdge[] {
  const edgeMap = new Map<string, BalanceEdge>();

  for (const order of orders) {
    if (order.status === "netted") continue;
    if (order.grams <= 0) continue;
    if (order.requester_name === order.fulfiller_name) continue;

    const key = `${order.requester_name}::${order.fulfiller_name}`;
    const existing = edgeMap.get(key);
    if (existing) {
      existing.grams += order.grams;
      existing.orderIds.push(order.id);
    } else {
      edgeMap.set(key, {
        from: order.requester_name,
        to: order.fulfiller_name,
        grams: order.grams,
        orderIds: [order.id],
      });
    }
  }

  return Array.from(edgeMap.values());
}

/**
 * Calcula el balance neto de cada participante del circulo.
 */
export function computeMakerBalances(orders: Order[]): MakerNetBalance[] {
  const edges = buildBalanceEdges(orders);
  const map = new Map<string, MakerNetBalance>();

  const ensureMaker = (maker: string): MakerNetBalance => {
    let entry = map.get(maker);
    if (!entry) {
      entry = { maker, owedToOthers: 0, owedByOthers: 0, netGrams: 0 };
      map.set(maker, entry);
    }
    return entry;
  };

  for (const edge of edges) {
    const fromEntry = ensureMaker(edge.from);
    const toEntry = ensureMaker(edge.to);
    fromEntry.owedToOthers += edge.grams;
    toEntry.owedByOthers += edge.grams;
  }

  for (const entry of map.values()) {
    entry.netGrams = entry.owedByOthers - entry.owedToOthers;
  }

  return Array.from(map.values()).sort((a, b) => b.netGrams - a.netGrams);
}

/**
 * Detecta ciclos simples compensables en el grafo de ordenes (longitud >= 2).
 * Devuelve los ciclos ordenados por mayor cantidad de gramos totales cancelables.
 */
export function detectCompensableCycles(orders: Order[]): DetectedCycle[] {
  const edges = buildBalanceEdges(orders);
  const adj = new Map<string, BalanceEdge[]>();
  const nodes = new Set<string>();

  for (const edge of edges) {
    nodes.add(edge.from);
    nodes.add(edge.to);
    const list = adj.get(edge.from) ?? [];
    list.push(edge);
    adj.set(edge.from, list);
  }

  const sortedNodes = Array.from(nodes).sort();
  const seenSignatures = new Set<string>();
  const cycles: DetectedCycle[] = [];

  for (const startNode of sortedNodes) {
    const pathNodes: string[] = [startNode];
    const pathEdges: BalanceEdge[] = [];
    const inPath = new Set<string>([startNode]);

    const dfs = (current: string) => {
      const outgoing = adj.get(current) ?? [];
      for (const edge of outgoing) {
        if (edge.to === startNode && pathEdges.length >= 1) {
          const cycleEdges = [...pathEdges, edge];
          const participants = [...pathNodes];
          const signature = canonicalCycleSignature(participants);
          if (!seenSignatures.has(signature)) {
            seenSignatures.add(signature);
            const minGramsPerEdge = Math.min(...cycleEdges.map((e) => e.grams));
            const totalGramsCancelled = minGramsPerEdge * cycleEdges.length;
            const description = `${participants.join(" -> ")} -> ${participants[0]}`;
            cycles.push({
              participants,
              edges: cycleEdges,
              minGramsPerEdge,
              totalGramsCancelled,
              description,
            });
          }
        } else if (
          !inPath.has(edge.to) &&
          edge.to > startNode &&
          pathNodes.length < 6
        ) {
          inPath.add(edge.to);
          pathNodes.push(edge.to);
          pathEdges.push(edge);
          dfs(edge.to);
          pathEdges.pop();
          pathNodes.pop();
          inPath.delete(edge.to);
        }
      }
    };

    dfs(startNode);
  }

  return cycles.sort((a, b) => b.totalGramsCancelled - a.totalGramsCancelled);
}

function canonicalCycleSignature(participants: string[]): string {
  let minIdx = 0;
  for (let i = 1; i < participants.length; i++) {
    if (participants[i] < participants[minIdx]) {
      minIdx = i;
    }
  }
  const rotated = [
    ...participants.slice(minIdx),
    ...participants.slice(0, minIdx),
  ];
  return rotated.join("->");
}

/**
 * Aplica la compensacion de un ciclo sobre una lista de ordenes (inmutable).
 * Reduce `minGramsPerEdge` en cada tramo del ciclo:
 * - Si una orden queda en 0g, pasa a status `netted` (manteniendo sus gramos originales > 0 para cumplir check constraint en Postgres).
 * - Si una orden queda con saldo residual, actualiza `grams` al remanente y registra una nota logistica.
 */
export function applyCycleClearing(
  orders: Order[],
  cycle: DetectedCycle
): ClearingResult {
  const orderMap = new Map<string, Order>(
    orders.map((order) => [order.id, { ...order }])
  );
  const affectedOrderIds = new Set<string>();

  for (const edge of cycle.edges) {
    let toDeduct = cycle.minGramsPerEdge;

    for (const orderId of edge.orderIds) {
      if (toDeduct <= 0) break;
      const order = orderMap.get(orderId);
      if (!order || order.status === "netted") continue;

      affectedOrderIds.add(order.id);

      if (order.grams <= toDeduct) {
        toDeduct -= order.grams;
        order.status = "netted";
        order.logistics_note = appendClearingNote(
          order.logistics_note,
          `Compensado en ciclo (${cycle.minGramsPerEdge}g por tramo).`
        );
      } else {
        order.grams = order.grams - toDeduct;
        order.logistics_note = appendClearingNote(
          order.logistics_note,
          `Compensacion parcial de ${toDeduct}g aplicada; remanente ${order.grams}g.`
        );
        toDeduct = 0;
      }
    }
  }

  return {
    updatedOrders: Array.from(orderMap.values()),
    settlement: {
      cycle_description: cycle.description,
      grams_cancelled: cycle.totalGramsCancelled,
      participants_count: cycle.participants.length,
    },
    affectedOrderIds: Array.from(affectedOrderIds),
  };
}

function appendClearingNote(existing: string, note: string): string {
  const trimmed = existing.trim();
  if (!trimmed) return note;
  return `${trimmed} | ${note}`;
}
