import type { SupabaseClient } from '@supabase/supabase-js';

export type GeocercaRow = {
  id_geocerca: number;
  code_customer: string;
  nombre_sucursal: string | null;
  foto_sucursal: string | null;
  numero_geocerca: number;
  geocerca: any;
  activa: boolean;
};

/**
 * Obtiene las geocercas activas de los clientes indicados y devuelve un mapa
 * por code_customer con la geocerca "primaria" (menor numero_geocerca).
 * También expone todas las geocercas activas del cliente.
 */
export async function fetchGeocercasByCustomers(
  supabase: SupabaseClient,
  codes: string[],
): Promise<Map<string, { primary: GeocercaRow; all: GeocercaRow[] }>> {
  const unique = Array.from(new Set(codes.filter(Boolean)));
  const map = new Map<string, { primary: GeocercaRow; all: GeocercaRow[] }>();
  if (unique.length === 0) return map;

  const { data, error } = await supabase
    .from('geocerca')
    .select('id_geocerca, code_customer, nombre_sucursal, foto_sucursal, numero_geocerca, geocerca, activa')
    .in('code_customer', unique)
    .eq('activa', true)
    .order('numero_geocerca', { ascending: true });

  if (error) {
    console.error('Error cargando geocercas:', error);
    return map;
  }

  for (const row of (data || []) as GeocercaRow[]) {
    const entry = map.get(row.code_customer);
    if (!entry) {
      map.set(row.code_customer, { primary: row, all: [row] });
    } else {
      entry.all.push(row);
      // primary ya es la de menor numero_geocerca por el order
    }
  }
  return map;
}

/** Devuelve la geocerca primaria (geometry) o null. */
export function pickPrimaryGeocerca(entry?: { primary: GeocercaRow; all: GeocercaRow[] } | null) {
  return entry?.primary?.geocerca ?? null;
}

/** Devuelve la foto de sucursal: la de la primaria, o la primera que tenga foto. */
export function pickPrimaryFoto(entry?: { primary: GeocercaRow; all: GeocercaRow[] } | null) {
  if (!entry) return null;
  if (entry.primary?.foto_sucursal) return entry.primary.foto_sucursal;
  return entry.all.find(g => g.foto_sucursal)?.foto_sucursal ?? null;
}

/**
 * Actualiza la foto de sucursal en la geocerca primaria activa del cliente.
 * Si no existe geocerca activa, no hace nada (la foto queda solo en storage).
 */
export async function updatePrimaryGeocercaFoto(
  supabase: SupabaseClient,
  codeCustomer: string,
  fotoUrl: string | null,
): Promise<{ error: any }> {
  const { data, error: selErr } = await supabase
    .from('geocerca')
    .select('id_geocerca')
    .eq('code_customer', codeCustomer)
    .eq('activa', true)
    .order('numero_geocerca', { ascending: true })
    .limit(1);

  if (selErr) return { error: selErr };
  const row = (data || [])[0];
  if (!row) return { error: null };

  const { error } = await supabase
    .from('geocerca')
    .update({ foto_sucursal: fotoUrl })
    .eq('id_geocerca', row.id_geocerca);
  return { error };
}
