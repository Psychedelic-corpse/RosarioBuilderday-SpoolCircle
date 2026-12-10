import { SpoolCircleApp } from "@/components/SpoolCircleApp";
import { fetchOrders, fetchSettlements, fetchSpools } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [spools, orders, settlements] = await Promise.all([
    fetchSpools(),
    fetchOrders(),
    fetchSettlements(),
  ]);

  return (
    <SpoolCircleApp
      initialSpools={spools}
      initialOrders={orders}
      initialSettlements={settlements}
    />
  );
}
