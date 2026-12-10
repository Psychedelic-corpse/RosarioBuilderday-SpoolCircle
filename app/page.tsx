import { isSupabaseConfigured } from "@/lib/supabase";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
      <div className="max-w-2xl space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
          Supabase Builder Day Rosario
        </p>
        <h1 className="text-4xl font-bold tracking-tight">SpoolCircle</h1>
        <p className="text-neutral-400">
          Red cooperativa de emprendimientos de impresion 3D bajo estandar Bambu
          Lab. Inventario de filamentos en tiempo real, delegacion inteligente
          de ordenes y compensacion cooperativa de saldos.
        </p>
        <div className="pt-4">
          <span className="inline-flex items-center rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-xs text-neutral-300">
            Modo datos: {isSupabaseConfigured ? "Supabase Realtime" : "Mock local"}
          </span>
        </div>
      </div>
    </main>
  );
}
