import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { MakerProfile, Order, Settlement, Spool } from "./types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "";

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes("your-project-ref") &&
    !supabaseAnonKey.includes("your-anon-key")
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export const MAKERS: MakerProfile[] = [
  {
    name: "Sofi (Estudio Forma)",
    shortName: "Sofi",
    studio: "Estudio Forma",
    niche: "Deco e Interiores · Bambu A1 + AMS",
    printer: "Bambu Lab A1 + AMS",
    specialties: ["PLA"],
  },
  {
    name: "Lucas (ForgeMini)",
    shortName: "Lucas",
    studio: "ForgeMini",
    niche: "Miniaturas 0.2mm · Bambu A1 Mini",
    printer: "Bambu Lab A1 Mini (0.2mm)",
    specialties: ["PLA"],
  },
  {
    name: "Ema (TechPrint)",
    shortName: "Ema",
    studio: "TechPrint",
    niche: "Piezas Tecnicas · Bambu X1C + AMS",
    printer: "Bambu Lab X1C + AMS",
    specialties: ["PETG", "ABS"],
  },
  {
    name: "Valen (ProtoLab)",
    shortName: "Valen",
    studio: "ProtoLab",
    niche: "Accesorios y Flexibles · Bambu P1S + AMS",
    printer: "Bambu Lab P1S + AMS",
    specialties: ["TPU", "PETG", "ABS"],
  },
];

const NOW = "2026-12-10T18:45:00.000Z";

export const MOCK_SPOOLS: Spool[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    owner_name: "Sofi (Estudio Forma)",
    owner_niche: "Deco e Interiores · Bambu A1 + AMS",
    brand: "Bambu Lab",
    material: "PLA",
    color_name: "Terracota Mate",
    color_hex: "#C96A4B",
    initial_grams: 1000,
    remaining_grams: 820,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    owner_name: "Sofi (Estudio Forma)",
    owner_niche: "Deco e Interiores · Bambu A1 + AMS",
    brand: "Bambu Lab",
    material: "PLA",
    color_name: "Arena Crema",
    color_hex: "#E6D8C3",
    initial_grams: 1000,
    remaining_grams: 640,
    status: "printing",
    updated_at: NOW,
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    owner_name: "Sofi (Estudio Forma)",
    owner_niche: "Deco e Interiores · Bambu A1 + AMS",
    brand: "Printalot",
    material: "PLA",
    color_name: "Verde Salvia",
    color_hex: "#8A9A86",
    initial_grams: 1000,
    remaining_grams: 175,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "22222222-2222-4222-8222-222222222201",
    owner_name: "Lucas (ForgeMini)",
    owner_niche: "Miniaturas 0.2mm · Bambu A1 Mini",
    brand: "eSUN",
    material: "PLA",
    color_name: "Gris Primer",
    color_hex: "#7A8088",
    initial_grams: 1000,
    remaining_grams: 760,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    owner_name: "Lucas (ForgeMini)",
    owner_niche: "Miniaturas 0.2mm · Bambu A1 Mini",
    brand: "Bambu Lab",
    material: "PLA",
    color_name: "Negro Mate",
    color_hex: "#1F2328",
    initial_grams: 1000,
    remaining_grams: 510,
    status: "printing",
    updated_at: NOW,
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    owner_name: "Lucas (ForgeMini)",
    owner_niche: "Miniaturas 0.2mm · Bambu A1 Mini",
    brand: "Grilon3",
    material: "PLA",
    color_name: "Bronce Metalico",
    color_hex: "#9E7B4F",
    initial_grams: 1000,
    remaining_grams: 140,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "33333333-3333-4333-8333-333333333301",
    owner_name: "Ema (TechPrint)",
    owner_niche: "Piezas Tecnicas · Bambu X1C + AMS",
    brand: "Bambu Lab",
    material: "PETG",
    color_name: "Negro Carbono",
    color_hex: "#262A30",
    initial_grams: 1000,
    remaining_grams: 890,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    owner_name: "Ema (TechPrint)",
    owner_niche: "Piezas Tecnicas · Bambu X1C + AMS",
    brand: "Grilon3",
    material: "ABS",
    color_name: "Naranja Industrial",
    color_hex: "#E05A2B",
    initial_grams: 1000,
    remaining_grams: 680,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    owner_name: "Ema (TechPrint)",
    owner_niche: "Piezas Tecnicas · Bambu X1C + AMS",
    brand: "Bambu Lab",
    material: "PETG",
    color_name: "Azul Cobalto",
    color_hex: "#2458A6",
    initial_grams: 1000,
    remaining_grams: 320,
    status: "lent",
    updated_at: NOW,
  },
  {
    id: "44444444-4444-4444-8444-444444444401",
    owner_name: "Valen (ProtoLab)",
    owner_niche: "Accesorios y Flexibles · Bambu P1S + AMS",
    brand: "Bambu Lab",
    material: "TPU",
    color_name: "Grafito 95A",
    color_hex: "#3B3F46",
    initial_grams: 1000,
    remaining_grams: 740,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "44444444-4444-4444-8444-444444444402",
    owner_name: "Valen (ProtoLab)",
    owner_niche: "Accesorios y Flexibles · Bambu P1S + AMS",
    brand: "Printalot",
    material: "PETG",
    color_name: "Blanco Translucent",
    color_hex: "#EAEFF5",
    initial_grams: 1000,
    remaining_grams: 590,
    status: "available",
    updated_at: NOW,
  },
  {
    id: "44444444-4444-4444-8444-444444444403",
    owner_name: "Valen (ProtoLab)",
    owner_niche: "Accesorios y Flexibles · Bambu P1S + AMS",
    brand: "eSUN",
    material: "ABS",
    color_name: "Rojo Senal",
    color_hex: "#C9342D",
    initial_grams: 1000,
    remaining_grams: 410,
    status: "available",
    updated_at: NOW,
  },
];

export const MOCK_ORDERS: Order[] = [
  {
    id: "aaaa1111-1111-4111-8111-111111111101",
    type: "print_order",
    title: "Set de 16 adaptadores de detalle 0.2mm para luminarias",
    material: "PLA",
    color_name: "Gris Primer",
    requester_name: "Sofi (Estudio Forma)",
    fulfiller_name: "Lucas (ForgeMini)",
    spool_id: "22222222-2222-4222-8222-222222222201",
    grams: 220,
    due_days: 2,
    logistics_note:
      "Asignacion directa a Lucas (ForgeMini): requiere boquilla 0.2mm en Bambu A1 Mini y stock de PLA Gris Primer.",
    status: "completed",
    created_at: NOW,
  },
  {
    id: "aaaa2222-2222-4222-8222-222222222202",
    type: "print_order",
    title: "Carcasa rigida con bisagra para maletin de miniaturas",
    material: "PETG",
    color_name: "Negro Carbono",
    requester_name: "Lucas (ForgeMini)",
    fulfiller_name: "Ema (TechPrint)",
    spool_id: "33333333-3333-4333-8333-333333333301",
    grams: 180,
    due_days: 3,
    logistics_note:
      "Asignacion directa a Ema (TechPrint): requiere camara cerrada Bambu X1C y PETG Negro Carbono.",
    status: "completed",
    created_at: NOW,
  },
  {
    id: "aaaa3333-3333-4333-8333-333333333303",
    type: "print_order",
    title: "Bandejas organizadoras esteticas para escritorio de taller",
    material: "PLA",
    color_name: "Terracota Mate",
    requester_name: "Ema (TechPrint)",
    fulfiller_name: "Sofi (Estudio Forma)",
    spool_id: "11111111-1111-4111-8111-111111111101",
    grams: 240,
    due_days: 2,
    logistics_note:
      "Asignacion directa a Sofi (Estudio Forma): acabado deco en PLA Terracota Mate con Bambu A1 + AMS.",
    status: "completed",
    created_at: NOW,
  },
];

export const MOCK_SETTLEMENTS: Settlement[] = [
  {
    id: "bbbb1111-1111-4111-8111-111111111101",
    cycle_description:
      "Sofi (Estudio Forma) -> Valen (ProtoLab) -> Ema (TechPrint) -> Sofi (Estudio Forma)",
    grams_cancelled: 360,
    participants_count: 3,
    created_at: NOW,
  },
];

export async function fetchSpools(): Promise<Spool[]> {
  if (!supabase) return MOCK_SPOOLS;
  const { data, error } = await supabase
    .from("spools")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error || !data) {
    console.warn("[SpoolCircle] Fallback a MOCK_SPOOLS:", error?.message);
    return MOCK_SPOOLS;
  }
  return data as Spool[];
}

export async function fetchOrders(): Promise<Order[]> {
  if (!supabase) return MOCK_ORDERS;
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) {
    console.warn("[SpoolCircle] Fallback a MOCK_ORDERS:", error?.message);
    return MOCK_ORDERS;
  }
  return data as Order[];
}

export async function fetchSettlements(): Promise<Settlement[]> {
  if (!supabase) return MOCK_SETTLEMENTS;
  const { data, error } = await supabase
    .from("settlements")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) {
    console.warn("[SpoolCircle] Fallback a MOCK_SETTLEMENTS:", error?.message);
    return MOCK_SETTLEMENTS;
  }
  return data as Settlement[];
}
