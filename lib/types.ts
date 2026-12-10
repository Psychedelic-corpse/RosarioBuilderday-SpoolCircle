export type MaterialType = "PLA" | "PETG" | "TPU" | "ABS";

export type SpoolStatus = "available" | "printing" | "lent";

export type OrderType = "print_order" | "filament_loan";

export type OrderStatus = "open" | "printing" | "completed" | "netted";

export interface Spool {
  id: string;
  owner_name: string;
  owner_niche: string;
  brand: string;
  material: MaterialType;
  color_name: string;
  color_hex: string;
  initial_grams: number;
  remaining_grams: number;
  status: SpoolStatus;
  updated_at: string;
}

export interface Order {
  id: string;
  type: OrderType;
  title: string;
  material: MaterialType;
  color_name: string;
  requester_name: string;
  fulfiller_name: string;
  spool_id: string | null;
  grams: number;
  due_days: number;
  logistics_note: string;
  status: OrderStatus;
  created_at: string;
}

export interface Settlement {
  id: string;
  cycle_description: string;
  grams_cancelled: number;
  participants_count: number;
  created_at: string;
}

export interface MakerProfile {
  name: string;
  shortName: string;
  studio: string;
  niche: string;
  printer: string;
  specialties: MaterialType[];
}

export interface BalanceEdge {
  from: string; // requester_name (quien debe gramos/favores)
  to: string; // fulfiller_name (quien cumplio la orden)
  grams: number;
  orderIds: string[];
}

export interface DetectedCycle {
  participants: string[]; // e.g. [A, B, C] representando A -> B -> C -> A
  edges: BalanceEdge[];
  minGramsPerEdge: number;
  totalGramsCancelled: number;
  description: string;
}

export interface MakerNetBalance {
  maker: string;
  owedToOthers: number;
  owedByOthers: number;
  netGrams: number; // positivo = saldo a favor del maker
}

export interface ClearingResult {
  updatedOrders: Order[];
  settlement: Omit<Settlement, "id" | "created_at">;
  affectedOrderIds: string[];
}
