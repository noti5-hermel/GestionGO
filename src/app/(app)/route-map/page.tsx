'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import type { MapCustomer, RouteResolvedPayload } from '@/components/route-map-view';
import { applyOptimizedInvoiceOrder, getDespachoRuta, saveDespachoRuta, type DespachoRuta } from '@/lib/despacho-ruta';
import { fetchGeocercasByCustomers, pickPrimaryGeocerca, pickPrimaryFoto } from '@/lib/geocerca';

/**
 * @file route-map/page.tsx
 * @description Mapa con Leaflet que muestra las geocercas y rutas de los despachos del día.
 * Permite filtrar por fecha y despacho, y visualiza los polígonos de geocercas coloreados
 * por estado de pago, conectados según el orden de visita.
 */

const RouteMap = dynamic(() => import('@/components/route-map-view'), {
  ssr: false,
  loading: () => <p className="text-center p-10 text-muted-foreground">Cargando mapa...</p>,
});

const BODEGA_LOCATION = { lat: 13.725410116705362, lng: -89.21911777270175 };

type Despacho = {
  id_despacho: number;
  fecha_despacho: string;
  id_ruta: string;
  id_motorista: number | null;
};

type Route = { id_ruta: string; ruta_desc: string };

export default function RouteMapPage() {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [despachos, setDespachos] = useState<Despacho[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedDespachoId, setSelectedDespachoId] = useState<string>('');
  const [customers, setCustomers] = useState<MapCustomer[]>([]);
  const [despachoRuta, setDespachoRuta] = useState<DespachoRuta | null>(null);
  const [despachoInvoiceIds, setDespachoInvoiceIds] = useState<number[]>([]);
  const [despachoLabel, setDespachoLabel] = useState('Bodega');
  const [loading, setLoading] = useState(false);

  // Despacho solicitado por la URL (por ejemplo, al abrir desde el detalle de un despacho).
  const pendingDespachoRef = useRef<string>('');

  // Si el usuario es motorista o auxiliar, solo verá los despachos que tiene asignados.
  const [motoristaId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem('user-session');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const role = String(parsed?.role || '').toLowerCase();
      if (role.includes('motorista') || role.includes('auxiliar')) {
        return Number(parsed?.id) || null;
      }
    } catch {
      return null;
    }
    return null;
  });

  // Lee los parámetros de la URL para preseleccionar la fecha y el despacho.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const fecha = params.get('fecha');
    const despacho = params.get('despacho');
    if (fecha) setSelectedDate(fecha);
    if (despacho) pendingDespachoRef.current = despacho;
  }, []);

  const fetchDespachos = useCallback(async () => {
    setLoading(true);
    setSelectedDespachoId('');
    setCustomers([]);

    const [despachosRes, routesRes] = await Promise.all([
      supabase.from('despacho').select('id_despacho, fecha_despacho, id_ruta, id_motorista').eq('fecha_despacho', selectedDate),
      supabase.from('rutas').select('id_ruta, ruta_desc'),
    ]);

    if (despachosRes.error) {
      toast({ title: 'Error', description: 'No se pudieron cargar los despachos.', variant: 'destructive' });
      setDespachos([]);
    } else {
      let lista = (despachosRes.data as Despacho[]) || [];
      // Los motoristas y auxiliares solo ven los despachos asignados a ellos.
      if (motoristaId) {
        lista = lista.filter(d => Number(d.id_motorista) === motoristaId);
      }
      setDespachos(lista);

      // Preselecciona el despacho indicado por la URL, si pertenece a la lista visible.
      if (pendingDespachoRef.current && lista.some(d => String(d.id_despacho) === pendingDespachoRef.current)) {
        setSelectedDespachoId(pendingDespachoRef.current);
        pendingDespachoRef.current = '';
      }
    }

    if (!routesRes.error) setRoutes(routesRes.data as Route[]);
    setLoading(false);
  }, [selectedDate, motoristaId, toast]);

  useEffect(() => { fetchDespachos(); }, [fetchDespachos]);

  const loadDespachoData = useCallback(async (despachoId: string) => {
    if (!despachoId) { setCustomers([]); setDespachoRuta(null); setDespachoInvoiceIds([]); return; }
    setLoading(true);
    setDespachoRuta(null);
    setDespachoInvoiceIds([]);

    const despacho = despachos.find(d => String(d.id_despacho) === despachoId);
    if (despacho) {
      const route = routes.find(r => r.id_ruta === despacho.id_ruta);
      setDespachoLabel(route ? `Despacho #${despacho.id_despacho} - ${route.ruta_desc}` : `Despacho #${despacho.id_despacho}`);
    }

    const { data: facDespacho, error: facError } = await supabase
      .from('facturacion_x_despacho')
      .select('id_fac_desp, id_factura, state, orden_visita, id_geocerca')
      .eq('id_despacho', despachoId);

    if (facError) {
      toast({ title: 'Error', description: 'No se pudieron obtener las facturas del despacho.', variant: 'destructive' });
      setCustomers([]);
      setLoading(false);
      return;
    }

    const invoiceIds = (facDespacho || []).map(f => f.id_factura);
    setDespachoInvoiceIds((facDespacho || []).map(f => f.id_fac_desp).filter((id): id is number => typeof id === 'number'));
    if (invoiceIds.length === 0) { setCustomers([]); setLoading(false); return; }

    const invoiceStateMap = new Map((facDespacho || []).map((f: any) => [f.id_factura, { id_fac_desp: f.id_fac_desp, state: f.state, orden_visita: f.orden_visita, id_geocerca: f.id_geocerca ?? null }]));

    const { data: facturacionData, error: factError } = await supabase
      .from('facturacion')
      .select('id_factura, reference_number, code_customer, customer_name')
      .in('id_factura', invoiceIds);

    if (factError) { setCustomers([]); setLoading(false); return; }

    const customerCodes = [...new Set((facturacionData || []).map(f => f.code_customer))] as string[];

    const geocercasMap = await fetchGeocercasByCustomers(supabase as any, customerCodes);
    const geocercaById = new Map<number, any>();
    geocercasMap.forEach((entry) => (entry.all || []).forEach((g: any) => geocercaById.set(g.id_geocerca, g)));
    // Cargar geocercas asignadas que no estén en el set activo (p. ej. inactivas)
    const assignedIds = Array.from(new Set((facDespacho || []).map((f: any) => f.id_geocerca).filter((v: any) => v != null)));
    const missingIds = assignedIds.filter((id: any) => !geocercaById.has(Number(id)));
    if (missingIds.length > 0) {
      const { data: extra } = await supabase.from('geocerca').select('id_geocerca, code_customer, nombre_sucursal, foto_sucursal, numero_geocerca, geocerca, activa').in('id_geocerca', missingIds);
      (extra || []).forEach((g: any) => geocercaById.set(g.id_geocerca, g));
    }

    const enriched = (facturacionData || []).map(f => {
      const details = invoiceStateMap.get(f.id_factura) || { id_fac_desp: undefined, state: false, orden_visita: null, id_geocerca: null };
      const geoEntry = geocercasMap.get(f.code_customer);
      const assignedGeo = (details as any).id_geocerca ? geocercaById.get(Number((details as any).id_geocerca)) : null;
      return {
        code_customer: f.code_customer,
        customer_name: f.customer_name,
        reference_number: f.reference_number,
        geocerca: assignedGeo?.geocerca ?? pickPrimaryGeocerca(geoEntry),
        foto_ubicacion: assignedGeo?.foto_sucursal ?? pickPrimaryFoto(geoEntry),
        state: details.state === true,
        orden_visita: details.orden_visita,
        id_fac_desp: details.id_fac_desp,
      } as MapCustomer;
    });

    setCustomers(enriched);

    // Ruta ya calculada y guardada (caché de la Routes API).
    const rutaGuardada = await getDespachoRuta(despachoId);
    if (rutaGuardada) setDespachoRuta(rutaGuardada);
    setLoading(false);
  }, [despachos, routes, toast]);

  useEffect(() => { loadDespachoData(selectedDespachoId); }, [selectedDespachoId, loadDespachoData]);

  /**
   * Guarda la ruta recién calculada para no volver a facturarla en la próxima
   * apertura, y persiste el orden de visita optimizado por Google.
   */
  const handleRouteResolved = useCallback(async (payload: RouteResolvedPayload) => {
    if (!selectedDespachoId) return;
    await saveDespachoRuta(selectedDespachoId, payload.polyline, payload.hash);
    setDespachoRuta({ polyline: payload.polyline, ruta_hash: payload.hash });
    if (payload.optimizedInvoiceIds && payload.optimizedInvoiceIds.length > 0) {
      // Las paradas sin geocerca se renumberan al final para evitar duplicados.
      const optimizedIds = payload.optimizedInvoiceIds;
      const remaining = despachoInvoiceIds.filter(id => !optimizedIds.includes(id));
      await applyOptimizedInvoiceOrder([...optimizedIds, ...remaining]);
    }
  }, [selectedDespachoId, despachoInvoiceIds]);

  const dailyDespachos = despachos;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Mapa de Rutas</CardTitle>
          <CardDescription>{motoristaId ? 'Selecciona tu despacho para ver la ruta y la ubicación puntual de cada cliente.' : 'Visualiza las geocercas y rutas de los despachos del día.'}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Fecha</Label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Despacho</Label>
            <Select value={selectedDespachoId} onValueChange={setSelectedDespachoId} disabled={dailyDespachos.length === 0}>
              <SelectTrigger>
                <SelectValue placeholder={dailyDespachos.length === 0 ? (motoristaId ? 'Sin despachos asignados' : 'No hay despachos en esta fecha') : 'Seleccione un despacho'} />
              </SelectTrigger>
              <SelectContent>
                {dailyDespachos.map(d => {
                  const route = routes.find(r => r.id_ruta === d.id_ruta);
                  return (
                    <SelectItem key={d.id_despacho} value={String(d.id_despacho)}>
                      Despacho #{d.id_despacho} {route ? `- ${route.ruta_desc}` : ''}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="h-[350px] md:h-[600px] w-full">
            {loading ? (
              <div className="flex items-center justify-center h-full bg-muted rounded-lg">
                <p className="text-muted-foreground">Cargando datos del despacho...</p>
              </div>
            ) : customers.length === 0 ? (
              <div className="flex items-center justify-center h-full bg-muted rounded-lg">
                <p className="text-muted-foreground">
                  {dailyDespachos.length === 0
                    ? (motoristaId ? 'No tienes despachos asignados para esta fecha.' : 'No hay despachos para esta fecha.')
                    : 'Seleccione un despacho para ver el mapa.'}
                </p>
              </div>
            ) : (
              <RouteMap
                customers={customers}
                bodegaLocation={BODEGA_LOCATION}
                despachoLabel={despachoLabel}
                showGeofences={!motoristaId}
                storedPolyline={despachoRuta?.polyline ?? null}
                storedHash={despachoRuta?.ruta_hash ?? null}
                onRouteResolved={handleRouteResolved}
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}