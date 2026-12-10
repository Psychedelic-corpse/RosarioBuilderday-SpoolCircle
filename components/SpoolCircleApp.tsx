"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Cpu,
  Layers,
  MapPin,
  PackagePlus,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import {
  applyCycleClearing,
  buildBalanceEdges,
  computeMakerBalances,
  detectCompensableCycles,
} from "@/lib/clearing";
import { isSupabaseConfigured, MAKERS, supabase } from "@/lib/supabase";
import type {
  MaterialType,
  Order,
  OrderStatus,
  OrderType,
  Settlement,
  Spool,
} from "@/lib/types";
import { CycleGraphSvg, SpoolReelSvg } from "./SpoolVisual";

interface Props {
  initialSpools: Spool[];
  initialOrders: Order[];
  initialSettlements: Settlement[];
}

interface AlertItem {
  id: string;
  kind: "order" | "low_stock" | "clearing" | "spool";
  title: string;
  detail: string;
  time: string;
}

interface LocalStoreStock {
  id: string;
  storeName: string;
  zone: string;
  material: MaterialType;
  color: string;
  brand: string;
  inStock: boolean;
  reportedBy: string;
}

const MATERIALS: MaterialType[] = ["PLA", "PETG", "TPU", "ABS"];

const INITIAL_LOCAL_STORES: LocalStoreStock[] = [
  {
    id: "st-1",
    storeName: "3D Rosario Lab",
    zone: "Centro · Corrientes 940",
    material: "PLA",
    color: "Terracota Mate / Arena",
    brand: "Bambu Lab / Printalot",
    inStock: true,
    reportedBy: "Sofi",
  },
  {
    id: "st-2",
    storeName: "Filamentos del Litoral",
    zone: "Pichincha · Guemes 2410",
    material: "PETG",
    color: "Negro Carbono / Azul",
    brand: "Grilon3 / eSUN",
    inStock: true,
    reportedBy: "Ema",
  },
  {
    id: "st-3",
    storeName: "MakerPoint Sur",
    zone: "Echesortu · Mendoza 3820",
    material: "TPU",
    color: "Grafito 95A / Transparente",
    brand: "Printalot",
    inStock: false,
    reportedBy: "Valen",
  },
  {
    id: "st-4",
    storeName: "Impresion Pro Santa Fe",
    zone: "Puerto Norte · Carballo 180",
    material: "ABS",
    color: "Naranja Industrial / Gris",
    brand: "Bambu Lab",
    inStock: true,
    reportedBy: "Lucas",
  },
];

const STATUS_LABELS: Record<Spool["status"], string> = {
  available: "Disponible",
  printing: "Imprimiendo",
  lent: "Prestado",
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  open: "Pendiente",
  printing: "En impresora",
  completed: "Completada",
  netted: "Compensada",
};

function nowTimeLabel() {
  const d = new Date();
  return d.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SpoolCircleApp({
  initialSpools,
  initialOrders,
  initialSettlements,
}: Props) {
  const [spools, setSpools] = useState<Spool[]>(initialSpools);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [settlements, setSettlements] =
    useState<Settlement[]>(initialSettlements);
  const [localStores, setLocalStores] =
    useState<LocalStoreStock[]>(INITIAL_LOCAL_STORES);

  const [activeMaker, setActiveMaker] = useState<string>(MAKERS[2].name);
  const [filterMaker, setFilterMaker] = useState<string>("ALL");
  const [filterMaterial, setFilterMaterial] = useState<string>("ALL");

  const [realtimeStatus, setRealtimeStatus] = useState<
    "connected" | "connecting" | "demo"
  >(isSupabaseConfigured ? "connecting" : "demo");

  const [alerts, setAlerts] = useState<AlertItem[]>([
    {
      id: "init-1",
      kind: "clearing",
      title: "Ciclo compensable detectado",
      detail: "Sofi -> Lucas -> Ema -> Sofi listo para liquidar en 1 click.",
      time: "Ahora",
    },
    {
      id: "init-2",
      kind: "low_stock",
      title: "Stock bajo en bobinas (<200g)",
      detail: "PLA Verde Salvia (175g) y PLA Bronce Metalico (140g).",
      time: "Ahora",
    },
  ]);
  const [showAlerts, setShowAlerts] = useState(false);
  const [toast, setToast] = useState<AlertItem | null>(null);

  // New Order form state
  const [orderTitle, setOrderTitle] = useState(
    "8 soportes de pared reforzados para router"
  );
  const [orderType, setOrderType] = useState<OrderType>("print_order");
  const [orderMaterial, setOrderMaterial] = useState<MaterialType>("PETG");
  const [orderColor, setOrderColor] = useState("Negro Carbono");
  const [orderGrams, setOrderGrams] = useState(180);
  const [orderDueDays, setOrderDueDays] = useState(2);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Add Spool modal state
  const [showAddSpool, setShowAddSpool] = useState(false);
  const [newSpoolBrand, setNewSpoolBrand] = useState("Bambu Lab");
  const [newSpoolMaterial, setNewSpoolMaterial] = useState<MaterialType>("PLA");
  const [newSpoolColorName, setNewSpoolColorName] = useState("Verde Esmeralda");
  const [newSpoolColorHex, setNewSpoolColorHex] = useState("#3ECF8E");
  const [newSpoolGrams, setNewSpoolGrams] = useState(1000);

  const [clearingBusy, setClearingBusy] = useState(false);
  const [busySpoolId, setBusySpoolId] = useState<string | null>(null);

  const pushAlert = (
    kind: AlertItem["kind"],
    title: string,
    detail: string
  ) => {
    const item: AlertItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      title,
      detail,
      time: nowTimeLabel(),
    };
    setAlerts((prev) => [item, ...prev].slice(0, 12));
    setToast(item);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Supabase Realtime subscriptions
  useEffect(() => {
    if (!supabase) {
      setRealtimeStatus("demo");
      return;
    }

    const channel = supabase
      .channel("spoolcircle-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "spools" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as Spool;
            setSpools((prev) =>
              prev.some((s) => s.id === added.id) ? prev : [added, ...prev]
            );
            pushAlert(
              "spool",
              "Nueva bobina en el circulo",
              `${added.owner_name} sumo ${added.material} ${added.color_name} (${added.remaining_grams}g).`
            );
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Spool;
            setSpools((prev) =>
              prev.map((s) => (s.id === updated.id ? updated : s))
            );
            if (updated.remaining_grams < 200) {
              pushAlert(
                "low_stock",
                "Alerta de stock critico (<200g)",
                `${updated.material} ${updated.color_name} de ${updated.owner_name} quedo en ${updated.remaining_grams}g.`
              );
            }
          } else if (payload.eventType === "DELETE") {
            const removedId = (payload.old as { id?: string }).id;
            if (removedId) {
              setSpools((prev) => prev.filter((s) => s.id !== removedId));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as Order;
            setOrders((prev) =>
              prev.some((o) => o.id === added.id) ? prev : [added, ...prev]
            );
            pushAlert(
              "order",
              "Nueva orden delegada en vivo",
              `${added.requester_name} derivo "${added.title}" (${added.grams}g ${added.material}) a ${added.fulfiller_name}.`
            );
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Order;
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "settlements" },
        (payload) => {
          const added = payload.new as Settlement;
          setSettlements((prev) =>
            prev.some((s) => s.id === added.id) ? prev : [added, ...prev]
          );
          pushAlert(
            "clearing",
            "Compensacion cooperativa ejecutada",
            `${added.grams_cancelled}g liquidados en ${added.cycle_description}.`
          );
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        }
      });

    return () => {
      supabase?.removeChannel(channel);
    };
  }, []);

  // Derived metrics & clearing calculations
  const totalGrams = useMemo(
    () => spools.reduce((acc, s) => acc + s.remaining_grams, 0),
    [spools]
  );
  const printingCount = useMemo(
    () => spools.filter((s) => s.status === "printing").length,
    [spools]
  );
  const lowStockCount = useMemo(
    () => spools.filter((s) => s.remaining_grams < 200).length,
    [spools]
  );
  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== "netted"),
    [orders]
  );

  const balanceEdges = useMemo(() => buildBalanceEdges(orders), [orders]);
  const makerBalances = useMemo(() => computeMakerBalances(orders), [orders]);
  const detectedCycles = useMemo(
    () => detectCompensableCycles(orders),
    [orders]
  );
  const topCycle = detectedCycles[0] ?? null;

  const filteredSpools = useMemo(() => {
    return spools.filter((s) => {
      if (filterMaker !== "ALL" && s.owner_name !== filterMaker) return false;
      if (filterMaterial !== "ALL" && s.material !== filterMaterial) return false;
      return true;
    });
  }, [spools, filterMaker, filterMaterial]);

  // Smart logistics matching for the New Order form
  const smartMatch = useMemo(() => {
    const candidates = spools
      .filter((s) => s.owner_name !== activeMaker && s.material === orderMaterial)
      .map((s) => {
        const makerInfo = MAKERS.find((m) => m.name === s.owner_name);
        const colorMatch = s.color_name
          .toLowerCase()
          .includes(orderColor.trim().toLowerCase());
        const enoughStock = s.remaining_grams >= orderGrams;
        const isFree = s.status === "available";
        const nicheMatch = makerInfo?.specialties.includes(orderMaterial) ?? false;

        let score = 0;
        if (enoughStock) score += 50;
        if (isFree) score += 25;
        if (colorMatch && orderColor.trim().length > 0) score += 20;
        if (nicheMatch) score += 15;
        score += Math.min(10, Math.floor(s.remaining_grams / 100));

        return { spool: s, makerInfo, enoughStock, isFree, colorMatch, score };
      })
      .sort((a, b) => b.score - a.score);

    const best = candidates[0] ?? null;
    if (!best) {
      const fallbackMaker =
        MAKERS.find(
          (m) => m.name !== activeMaker && m.specialties.includes(orderMaterial)
        ) ?? MAKERS.find((m) => m.name !== activeMaker)!;
      return {
        bestSpool: null as Spool | null,
        fulfillerName: fallbackMaker.name,
        mode: "split" as const,
        note: `Sin stock exacto de ${orderMaterial} en otro maker. Se sugiere derivar produccion a ${fallbackMaker.name} (${fallbackMaker.printer}) y reponer filamento desde tienda local.`,
      };
    }

    if (best.enoughStock && best.isFree) {
      return {
        bestSpool: best.spool,
        fulfillerName: best.spool.owner_name,
        mode: "direct" as const,
        note: `Asignacion directa a ${best.spool.owner_name} (${best.makerInfo?.printer ?? "Bambu Lab"}): tiene ${best.spool.remaining_grams}g de ${best.spool.material} ${best.spool.color_name} e impresora disponible.`,
      };
    }

    if (best.enoughStock && !best.isFree) {
      const freePrinterMaker = MAKERS.find(
        (m) =>
          m.name !== activeMaker &&
          m.name !== best.spool.owner_name &&
          spools.some(
            (sp) => sp.owner_name === m.name && sp.status === "available"
          )
      );
      return {
        bestSpool: best.spool,
        fulfillerName: best.spool.owner_name,
        mode: "split" as const,
        note: freePrinterMaker
          ? `Plan colaborativo: ${best.spool.owner_name} aporta ${orderGrams}g de ${best.spool.material} ${best.spool.color_name} y ${freePrinterMaker.name} ofrece impresora libre para entregar en ${orderDueDays} dias.`
          : `Asignacion a ${best.spool.owner_name}: tiene ${best.spool.remaining_grams}g de ${best.spool.material} ${best.spool.color_name} (entra en cola al liberar impresora).`,
      };
    }

    return {
      bestSpool: best.spool,
      fulfillerName: best.spool.owner_name,
      mode: "split" as const,
      note: `Stock ajustado en ${best.spool.owner_name} (${best.spool.remaining_grams}g disponibles de ${orderGrams}g requeridos). Se alerta al circulo para completar el saldo.`,
    };
  }, [spools, activeMaker, orderMaterial, orderColor, orderGrams, orderDueDays]);

  // Actions
  const handleAdjustSpool = async (
    spool: Spool,
    deltaGrams: number,
    nextStatus?: Spool["status"]
  ) => {
    const nextGrams = Math.max(
      0,
      Math.min(spool.initial_grams, spool.remaining_grams + deltaGrams)
    );
    const status = nextStatus ?? (deltaGrams < 0 ? "printing" : "available");
    const updated_at = new Date().toISOString();

    setBusySpoolId(spool.id);
    setSpools((prev) =>
      prev.map((s) =>
        s.id === spool.id
          ? { ...s, remaining_grams: nextGrams, status, updated_at }
          : s
      )
    );

    if (nextGrams < 200 && spool.remaining_grams >= 200) {
      pushAlert(
        "low_stock",
        "Stock critico detectado",
        `${spool.material} ${spool.color_name} de ${spool.owner_name} bajo a ${nextGrams}g.`
      );
    }

    if (supabase) {
      const { error } = await supabase
        .from("spools")
        .update({ remaining_grams: nextGrams, status, updated_at })
        .eq("id", spool.id);
      if (error) {
        console.error("Error updating spool:", error.message);
      }
    }
    setBusySpoolId(null);
  };

  const handlePrefillOrderFromSpool = (spool: Spool) => {
    setOrderMaterial(spool.material);
    setOrderColor(spool.color_name);
    setOrderTitle(`Pedido en ${spool.material} ${spool.color_name}`);
    setOrderGrams(Math.min(200, Math.max(60, spool.remaining_grams)));
    const el = document.getElementById("order-router");
    el?.scrollIntoView({ behavior: "smooth" });
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTitle.trim() || orderGrams <= 0) return;

    setSubmittingOrder(true);
    const newOrderPayload = {
      type: orderType,
      title: orderTitle.trim(),
      material: orderMaterial,
      color_name: orderColor.trim() || "Estandar",
      requester_name: activeMaker,
      fulfiller_name: smartMatch.fulfillerName,
      spool_id: smartMatch.bestSpool?.id ?? null,
      grams: Number(orderGrams),
      due_days: Number(orderDueDays),
      logistics_note: smartMatch.note,
      status: "open" as OrderStatus,
    };

    if (supabase) {
      const { data, error } = await supabase
        .from("orders")
        .insert(newOrderPayload)
        .select("*")
        .single();
      if (!error && data) {
        const created = data as Order;
        setOrders((prev) =>
          prev.some((o) => o.id === created.id) ? prev : [created, ...prev]
        );
        pushAlert(
          "order",
          "Orden delegada y alerta enviada",
          `${created.fulfiller_name} recibio "${created.title}" (${created.grams}g ${created.material}).`
        );
      } else {
        console.error("Error inserting order:", error?.message);
      }
    } else {
      const localOrder: Order = {
        ...newOrderPayload,
        id: `local-${Date.now()}`,
        created_at: new Date().toISOString(),
      };
      setOrders((prev) => [localOrder, ...prev]);
      pushAlert(
        "order",
        "Orden delegada (Modo Demo)",
        `${localOrder.fulfiller_name} recibio "${localOrder.title}" (${localOrder.grams}g).`
      );
    }

    setOrderTitle("");
    setSubmittingOrder(false);
  };

  const handleOrderStatusChange = async (
    order: Order,
    nextStatus: OrderStatus
  ) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o))
    );

    if (nextStatus === "printing" && order.spool_id) {
      const linkedSpool = spools.find((s) => s.id === order.spool_id);
      if (linkedSpool) {
        await handleAdjustSpool(linkedSpool, -Math.min(50, order.grams), "printing");
      }
    }

    if (supabase) {
      await supabase
        .from("orders")
        .update({ status: nextStatus })
        .eq("id", order.id);
    }
  };

  const handleAddSpool = async (e: React.FormEvent) => {
    e.preventDefault();
    const maker = MAKERS.find((m) => m.name === activeMaker) ?? MAKERS[0];
    const payload = {
      owner_name: maker.name,
      owner_niche: maker.niche,
      brand: newSpoolBrand.trim() || "Bambu Lab",
      material: newSpoolMaterial,
      color_name: newSpoolColorName.trim() || "Color Custom",
      color_hex: newSpoolColorHex,
      initial_grams: 1000,
      remaining_grams: Math.max(50, Math.min(1000, Number(newSpoolGrams))),
      status: "available" as Spool["status"],
    };

    if (supabase) {
      const { data, error } = await supabase
        .from("spools")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        const created = data as Spool;
        setSpools((prev) =>
          prev.some((s) => s.id === created.id) ? prev : [created, ...prev]
        );
      }
    } else {
      setSpools((prev) => [
        {
          ...payload,
          id: `local-spool-${Date.now()}`,
          updated_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    setShowAddSpool(false);
  };

  const handleExecuteClearing = async () => {
    if (!topCycle || clearingBusy) return;
    setClearingBusy(true);

    const result = applyCycleClearing(orders, topCycle);
    setOrders(result.updatedOrders);

    if (supabase) {
      for (const orderId of result.affectedOrderIds) {
        const updated = result.updatedOrders.find((o) => o.id === orderId);
        if (!updated) continue;
        await supabase
          .from("orders")
          .update({
            grams: updated.grams,
            status: updated.status,
            logistics_note: updated.logistics_note,
          })
          .eq("id", orderId);
      }

      const { data: insertedSettlement } = await supabase
        .from("settlements")
        .insert(result.settlement)
        .select("*")
        .single();

      if (insertedSettlement) {
        const created = insertedSettlement as Settlement;
        setSettlements((prev) =>
          prev.some((s) => s.id === created.id) ? prev : [created, ...prev]
        );
      }
    } else {
      setSettlements((prev) => [
        {
          ...result.settlement,
          id: `local-settle-${Date.now()}`,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    pushAlert(
      "clearing",
      "Ciclo compensado con exito",
      `Se liquidaron ${result.settlement.grams_cancelled}g en ${result.settlement.cycle_description}.`
    );
    setClearingBusy(false);
  };

  const toggleStoreStock = (id: string) => {
    const shortName =
      MAKERS.find((m) => m.name === activeMaker)?.shortName ?? "Maker";
    setLocalStores((prev) =>
      prev.map((st) =>
        st.id === id
          ? { ...st, inStock: !st.inStock, reportedBy: shortName }
          : st
      )
    );
  };

  const makerNames = useMemo(() => MAKERS.map((m) => m.name), []);

  return (
    <div className="industrial-grid min-h-screen bg-[#070809] text-neutral-100 selection:bg-emerald-500/30">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-40 border-b border-neutral-800/80 bg-neutral-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  SpoolCircle
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    realtimeStatus === "connected"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      realtimeStatus === "connected"
                        ? "animate-pulse bg-emerald-400"
                        : "bg-amber-400"
                    }`}
                  />
                  {realtimeStatus === "connected"
                    ? "Supabase Realtime"
                    : realtimeStatus === "connecting"
                    ? "Conectando Realtime"
                    : "Modo Demo"}
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                Red Cooperativa Bambu Lab · Rosario Builder Day
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden text-xs text-neutral-400 sm:inline">
                Operando como:
              </span>
              <select
                value={activeMaker}
                onChange={(e) => setActiveMaker(e.target.value)}
                aria-label="Seleccionar emprendimiento activo"
                className="bg-transparent text-xs font-semibold text-white outline-none"
              >
                {MAKERS.map((m) => (
                  <option
                    key={m.name}
                    value={m.name}
                    className="bg-neutral-900 text-white"
                  >
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAlerts((v) => !v)}
                className="relative flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-neutral-700 hover:bg-neutral-800"
              >
                <Bell className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Alertas</span>
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  {alerts.length}
                </span>
              </button>

              {showAlerts && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-neutral-800 bg-neutral-900 p-3 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between border-b border-neutral-800 pb-2">
                    <span className="text-xs font-semibold text-white">
                      Centro de Alertas en Tiempo Real
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAlerts(false)}
                      className="text-[11px] text-neutral-400 hover:text-white"
                    >
                      Cerrar
                    </button>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {alerts.map((a) => (
                      <div
                        key={a.id}
                        className="rounded-lg border border-neutral-800 bg-neutral-950/70 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-emerald-300">
                            {a.title}
                          </span>
                          <span className="text-[10px] text-neutral-500">
                            {a.time}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-neutral-300">
                          {a.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Live Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-emerald-500/40 bg-neutral-900/95 p-3.5 shadow-2xl backdrop-blur">
          <div className="flex items-start gap-2.5">
            <Radio className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-emerald-300">
                {toast.title}
              </p>
              <p className="mt-0.5 text-xs text-neutral-300">{toast.detail}</p>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6">
        {/* Hero Section */}
        <section className="corner-marks relative overflow-hidden rounded-md border border-neutral-700/70 bg-[#0B0C0D]/90 p-5 sm:p-6">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <div className="hud-label inline-flex items-center gap-2 rounded-sm border border-emerald-500/40 bg-emerald-500/5 px-2.5 py-1 text-emerald-300">
                <Zap className="h-3.5 w-3.5" />
                Ecosistema Bambu Lab · Stock, Logistica y Clearing en Vivo
              </div>
              <h1 className="text-3xl font-extrabold leading-[1.05] tracking-tighter text-white sm:text-[2.6rem]">
                No pierdas pedidos por falta de filamento ni impresoras ocupadas.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-neutral-400">
                SpoolCircle conecta pequeños emprendimientos 3D con distintos
                nichos (Decoracion A1, Miniaturas 0.2mm, Piezas Tecnicas X1C y
                Flexibles P1S). Controla bobinas en tiempo real, delega ordenes
                con match logistico automatico y compensa saldos cruzados en 1
                click con Supabase Realtime.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="#order-router"
                  className="inline-flex items-center gap-2 rounded-sm bg-emerald-400 px-4 py-2.5 text-sm font-bold text-neutral-950 transition hover:bg-emerald-300"
                >
                  <Send className="h-4 w-4" />
                  Delegar Orden Inteligente
                </a>
                <a
                  href="#clearing-ring"
                  className="inline-flex items-center gap-2 rounded-sm border border-neutral-600 bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-neutral-100 transition hover:border-emerald-500/60 hover:bg-neutral-800"
                >
                  <RefreshCw className="h-4 w-4 text-emerald-400" />
                  Ver Balance y Clearing
                </a>
              </div>
            </div>

            {/* Live KPI Grid */}
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-neutral-700/70 bg-neutral-700/70 lg:col-span-5">
              <div className="bg-[#0B0C0D] p-4">
                <p className="text-xs text-neutral-400">Stock en el circulo</p>
                <p className="num mt-1 text-3xl font-bold text-white">
                  {(totalGrams / 1000).toFixed(2)} kg
                </p>
                <p className="mt-1 text-[11px] text-neutral-400">
                  {spools.length} bobinas · {lowStockCount} en alerta
                </p>
              </div>
              <div className="bg-[#0B0C0D] p-4">
                <p className="text-xs text-neutral-400">En produccion ahora</p>
                <p className="num mt-1 text-3xl font-bold text-emerald-400">
                  {printingCount}
                </p>
                <p className="mt-1 text-[11px] text-neutral-400">
                  Impresoras Bambu Lab activas
                </p>
              </div>
              <div className="bg-[#0B0C0D] p-4">
                <p className="text-xs text-neutral-400">Ordenes activas</p>
                <p className="num mt-1 text-3xl font-bold text-white">
                  {activeOrders.length}
                </p>
                <p className="mt-1 text-[11px] text-neutral-400">
                  Derivadas entre nichos
                </p>
              </div>
              <div className="bg-[#07211A] p-4">
                <p className="text-xs text-emerald-300">Compensable ahora</p>
                <p className="num mt-1 text-3xl font-bold text-emerald-400">
                  {topCycle ? `${topCycle.totalGramsCancelled}g` : "0g"}
                </p>
                <p className="mt-1 text-[11px] text-emerald-200/80">
                  {topCycle
                    ? `Ciclo de ${topCycle.participants.length} emprendimientos`
                    : "Circulo equilibrado"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Live Spool Inventory */}
        <section id="spools-inventory" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white sm:text-2xl">
                Inventario Vivo de Filamentos Bambu Lab
              </h2>
              <p className="mt-1 text-sm text-neutral-400">
                Cada consumo o recarga se sincroniza al instante en todas las
                pantallas conectadas por Supabase Realtime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSpool((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <PackagePlus className="h-4 w-4" />
              Sumar bobina al stock
            </button>
          </div>

          {showAddSpool && (
            <form
              onSubmit={handleAddSpool}
              className="grid gap-3 rounded-xl border border-emerald-500/30 bg-neutral-900 p-4 sm:grid-cols-6"
            >
              <input
                type="text"
                value={newSpoolBrand}
                onChange={(e) => setNewSpoolBrand(e.target.value)}
                placeholder="Marca (ej. Bambu Lab)"
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-white"
              />
              <select
                value={newSpoolMaterial}
                onChange={(e) =>
                  setNewSpoolMaterial(e.target.value as MaterialType)
                }
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-white"
              >
                {MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newSpoolColorName}
                onChange={(e) => setNewSpoolColorName(e.target.value)}
                placeholder="Nombre color"
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-white"
              />
              <div className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-1.5">
                <input
                  type="color"
                  value={newSpoolColorHex}
                  onChange={(e) => setNewSpoolColorHex(e.target.value)}
                  className="h-6 w-8 cursor-pointer bg-transparent"
                />
                <span className="text-xs text-neutral-300">
                  {newSpoolColorHex}
                </span>
              </div>
              <input
                type="number"
                min={50}
                max={1000}
                step={50}
                value={newSpoolGrams}
                onChange={(e) => setNewSpoolGrams(Number(e.target.value))}
                className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-neutral-950 hover:bg-emerald-400"
              >
                Guardar en vivo
              </button>
            </form>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterMaker("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filterMaker === "ALL"
                  ? "bg-white text-neutral-950"
                  : "border border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Todos los nichos
            </button>
            {MAKERS.map((m) => (
              <button
                key={m.name}
                type="button"
                onClick={() => setFilterMaker(m.name)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filterMaker === m.name
                    ? "bg-white text-neutral-950"
                    : "border border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700"
                }`}
              >
                {m.shortName} · {m.studio}
              </button>
            ))}

            <div className="ml-auto flex items-center gap-1.5">
              {["ALL", ...MATERIALS].map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => setFilterMaterial(mat)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    filterMaterial === mat
                      ? "bg-emerald-500 text-neutral-950"
                      : "border border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white"
                  }`}
                >
                  {mat === "ALL" ? "Todos" : mat}
                </button>
              ))}
            </div>
          </div>

          {/* Spools Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSpools.map((spool) => {
              const pct = Math.round(
                (spool.remaining_grams / spool.initial_grams) * 100
              );
              const isLow = spool.remaining_grams < 200;
              return (
                <article
                  key={spool.id}
                  style={{
                    boxShadow: `inset 0 1px 0 ${spool.color_hex}55, 0 0 28px -14px ${spool.color_hex}`,
                    borderTopColor: `${spool.color_hex}88`,
                  }}
                  className={`flex flex-col justify-between rounded-md border p-4 transition ${
                    isLow
                      ? "border-amber-500/40 bg-neutral-900/90"
                      : "border-neutral-800 bg-neutral-900/70 hover:border-neutral-700"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <SpoolReelSvg
                      colorHex={spool.color_hex}
                      percent={pct}
                      isPrinting={spool.status === "printing"}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {spool.color_name}
                        </span>
                        <span className="rounded border border-neutral-700 bg-neutral-800 px-1.5 py-0.5 text-[10px] font-bold text-neutral-200">
                          {spool.material}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-emerald-400">
                        {spool.owner_name}
                      </p>
                      <p className="truncate text-[11px] text-neutral-400">
                        {spool.owner_niche}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-neutral-200">
                          {spool.remaining_grams}g / {spool.initial_grams}g
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            spool.status === "printing"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : spool.status === "lent"
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-neutral-800 text-neutral-300"
                          }`}
                        >
                          {STATUS_LABELS[spool.status]}
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: spool.color_hex,
                          }}
                        />
                      </div>

                      {isLow && (
                        <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-amber-300">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          Stock bajo: reponer o pedir al circulo
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-neutral-800/80 pt-3">
                    <button
                      type="button"
                      disabled={busySpoolId === spool.id || spool.remaining_grams <= 0}
                      onClick={() => handleAdjustSpool(spool, -50, "printing")}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-neutral-800 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 hover:text-neutral-950 disabled:opacity-40"
                    >
                      <Play className="h-3 w-3" />
                      Imprimir (-50g)
                    </button>
                    <button
                      type="button"
                      disabled={busySpoolId === spool.id}
                      onClick={() => handleAdjustSpool(spool, 100, "available")}
                      className="inline-flex items-center justify-center rounded-lg border border-neutral-700 px-2.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-500 hover:text-white"
                      title="Recargar 100g"
                    >
                      <Plus className="h-3 w-3" />
                      100g
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrefillOrderFromSpool(spool)}
                      className="inline-flex items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      Delegar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 2: Smart Order Delegation & Logistics */}
        <section id="order-router" className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-md border border-neutral-700/70 bg-[#0B0C0D]/90 p-6 lg:col-span-5">
            <div className="flex items-center gap-2 text-emerald-400">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Motor de Match Logistico
              </span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">
              Cargar y Delegar Orden de Impresion
            </h2>
            <p className="mt-1 text-xs text-neutral-400">
              Ingresa lo que pidio tu cliente. SpoolCircle detecta quien tiene
              ese material, capacidad libre y nicho ideal para resolverlo.
            </p>

            <form onSubmit={handleCreateOrder} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-300">
                  Descripcion del pedido
                </label>
                <input
                  type="text"
                  required
                  value={orderTitle}
                  onChange={(e) => setOrderTitle(e.target.value)}
                  placeholder="Ej. 10 soportes tecnicos en PETG Negro"
                  className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-300">
                    Tipo
                  </label>
                  <select
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value as OrderType)}
                    className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="print_order">Orden de impresion</option>
                    <option value="filament_loan">Prestamo de filamento</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-300">
                    Material requerido
                  </label>
                  <select
                    value={orderMaterial}
                    onChange={(e) =>
                      setOrderMaterial(e.target.value as MaterialType)
                    }
                    className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs text-white"
                  >
                    {MATERIALS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-medium text-neutral-300">
                    Color
                  </label>
                  <input
                    type="text"
                    value={orderColor}
                    onChange={(e) => setOrderColor(e.target.value)}
                    className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-300">
                    Gramos
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={1000}
                    step={10}
                    value={orderGrams}
                    onChange={(e) => setOrderGrams(Number(e.target.value))}
                    className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-300">
                    Plazo (dias)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={orderDueDays}
                    onChange={(e) => setOrderDueDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Automatic Logistics Recommendation */}
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Plan Logistico Sugerido
                  </span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    {smartMatch.mode === "direct"
                      ? "Match directo"
                      : "Plan colaborativo"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-white">
                  Derivar a: {smartMatch.fulfillerName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                  {smartMatch.note}
                </p>
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submittingOrder
                  ? "Enviando orden..."
                  : "Confirmar Delegacion y Enviar Alerta"}
              </button>
            </form>
          </div>

          {/* Orders Feed */}
          <div className="rounded-md border border-neutral-700/70 bg-[#0B0C0D]/90 p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">
                  Flujo de Ordenes del Circulo
                </h2>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Cada orden suma credito operativo entre emprendimientos y
                  alimenta el motor de compensacion cooperativa.
                </p>
              </div>
              <span className="rounded-full border border-neutral-700 bg-neutral-800 px-2.5 py-1 text-xs font-semibold text-neutral-200">
                {orders.length} totales
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className={`rounded-xl border p-4 ${
                    order.status === "netted"
                      ? "border-emerald-500/25 bg-emerald-950/10 opacity-75"
                      : "border-neutral-800 bg-neutral-950/70"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {order.title}
                        </span>
                        <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] font-bold text-neutral-300">
                          {order.material} · {order.grams}g
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-400">
                        <span className="font-medium text-neutral-200">
                          {order.requester_name}
                        </span>
                        <ArrowRight className="h-3 w-3 text-emerald-400" />
                        <span className="font-medium text-emerald-300">
                          {order.fulfiller_name}
                        </span>
                        <span>· Plazo {order.due_days}d</span>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        order.status === "netted"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : order.status === "completed"
                          ? "bg-sky-500/20 text-sky-300"
                          : order.status === "printing"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-neutral-800 text-neutral-200"
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </div>

                  {order.logistics_note && (
                    <p className="mt-2 rounded-lg bg-neutral-900 px-3 py-2 text-[11px] leading-relaxed text-neutral-300">
                      {order.logistics_note}
                    </p>
                  )}

                  {order.status !== "netted" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {order.status === "open" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOrderStatusChange(order, "printing")
                          }
                          className="rounded-md border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-neutral-200 hover:border-emerald-500 hover:text-emerald-300"
                        >
                          Iniciar impresion (-50g en vivo)
                        </button>
                      )}
                      {order.status !== "completed" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOrderStatusChange(order, "completed")
                          }
                          className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                          Marcar completada
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Cooperative Clearing & Multilateral Ring */}
        <section
          id="clearing-ring"
          className="corner-marks rounded-md border border-neutral-700/70 bg-[#0B0C0D]/90 p-6"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <RefreshCw className="h-3.5 w-3.5" />
                Balance Cooperativo y Compensacion Multilateral
              </div>
              <h2 className="text-2xl font-bold text-white">
                Compensa favores cruzados en 1 click, sin transferencias ni
                bobinas de ida y vuelta.
              </h2>
              <p className="text-sm leading-relaxed text-neutral-300">
                Cuando A le deriva una orden a B, B a C y C a A, el sistema
                detecta el anillo cerrado y liquida el minimo comun en toda la
                cadena, dejando solo los saldos netos reales.
              </p>

              {topCycle ? (
                <div className="bg-[#07211A] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Ciclo Detectado Listo para Compensar
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {topCycle.description}
                  </p>
                  <p className="mt-1 text-xs text-emerald-200/80">
                    Se cancelan {topCycle.minGramsPerEdge}g por tramo (
                    {topCycle.totalGramsCancelled}g totales liquidados entre{" "}
                    {topCycle.participants.length} emprendimientos).
                  </p>
                  <button
                    type="button"
                    disabled={clearingBusy}
                    onClick={handleExecuteClearing}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-neutral-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {clearingBusy
                      ? "Compensando en Supabase..."
                      : `Compensar Ciclo en 1 Click (-${topCycle.totalGramsCancelled}g)`}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4">
                  <p className="text-sm font-semibold text-emerald-300">
                    No hay ciclos pendientes — el circulo esta compensado.
                  </p>
                  <p className="mt-1 text-xs text-neutral-400">
                    Crea una nueva orden delegada arriba para generar un nuevo
                    cruce entre emprendimientos y probar el clearing en vivo.
                  </p>
                </div>
              )}

              {/* Net Balances */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {makerBalances.map((b) => (
                  <div
                    key={b.maker}
                    className="rounded-lg border border-neutral-800 bg-neutral-950/80 p-3"
                  >
                    <p className="truncate text-xs font-semibold text-neutral-200">
                      {b.maker}
                    </p>
                    <p
                      className={`mt-1 text-sm font-bold ${
                        b.netGrams > 0
                          ? "text-emerald-400"
                          : b.netGrams < 0
                          ? "text-amber-300"
                          : "text-neutral-400"
                      }`}
                    >
                      {b.netGrams > 0
                        ? `+${b.netGrams}g a favor`
                        : b.netGrams < 0
                        ? `${b.netGrams}g a reponer`
                        : "0g equilibrado"}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950/90 p-5 lg:col-span-6">
              <CycleGraphSvg
                makers={makerNames}
                edges={balanceEdges}
                highlightedCycle={topCycle}
              />

              {settlements.length > 0 && (
                <div className="mt-4 w-full border-t border-neutral-800 pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Historial de Compensaciones (Postgres)
                  </p>
                  <div className="space-y-1.5">
                    {settlements.slice(0, 3).map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs"
                      >
                        <span className="truncate text-neutral-300">
                          {st.cycle_description}
                        </span>
                        <span className="shrink-0 font-mono font-bold text-emerald-400">
                          -{st.grams_cancelled}g
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 4: Local Rosario Suppliers Community Stock */}
        <section className="space-y-4 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-emerald-400">
                <Store className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Red Local Rosario
                </span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-white">
                Stock Comunitario de Tiendas de Filamentos
              </h2>
            </div>
            <p className="text-xs text-neutral-400">
              Hace click en el estado para actualizar disponibilidad reportada
              por el grupo.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {localStores.map((st) => (
              <div
                key={st.id}
                className="flex flex-col justify-between rounded-xl border border-neutral-800 bg-neutral-900/70 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {st.storeName}
                    </h3>
                    <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] font-bold text-neutral-300">
                      {st.material}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-neutral-400">
                    <MapPin className="h-3 w-3 shrink-0 text-emerald-400" />
                    {st.zone}
                  </p>
                  <p className="mt-2 text-xs text-neutral-200">{st.color}</p>
                  <p className="text-[11px] text-neutral-500">{st.brand}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-neutral-800 pt-2.5">
                  <span className="text-[10px] text-neutral-500">
                    Reporto: {st.reportedBy}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleStoreStock(st.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      st.inStock
                        ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        : "bg-red-500/20 text-red-300 hover:bg-red-500/30"
                    }`}
                  >
                    {st.inStock ? "Con stock" : "Sin stock"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-900 py-6 text-center text-xs text-neutral-500">
        SpoolCircle · Construido en 90 minutos para Supabase Builder Day Rosario
        (Postgres + Realtime)
      </footer>
    </div>
  );
}
