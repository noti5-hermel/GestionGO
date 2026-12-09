
'use client'

import { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import type { RouteResolvedPayload } from '@/components/route-map-view';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase';
import { applyOptimizedInvoiceOrder, getDespachoRuta, saveDespachoRuta, type DespachoRuta } from '@/lib/despacho-ruta';
import { fetchGeocercasByCustomers, pickPrimaryGeocerca, pickPrimaryFoto } from '@/lib/geocerca';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * @file live-map/page.tsx
 * @description Página que muestra un mapa interactivo para el seguimiento de un despacho.
 * Al seleccionar un despacho, visualiza la ruta planificada (clientes), el recorrido real
 * del motorista (grabado específicamente para ese despacho) y su última ubicación conocida.
 */

// --- TIPOS DE DATOS ---

type Customer = {
  code_customer: string;
  customer_name: string;
  geocerca: any;
  state: boolean;
  comprobante: string | null;
  reference_number?: string | number | null;
  foto_ubicacion?: string | null;
  id_fac_desp?: number;
};

type Despacho = {
  id_despacho: number;
  fecha_despacho: string;
  id_ruta: string;
  id_motorista: string;
};

type User = {
  id_user: string;
  name: string;
};

type Route = {
  id_ruta: string;
  ruta_desc: string;
};

// Tipo para un punto del historial de ubicación.
type LocationPoint = { lat: number; lng: number };

// Carga dinámica del componente de mapa para evitar problemas con SSR.
const RouteMap = dynamic(() => import('@/components/route-map-view'), {
  ssr: false,
  loading: () => <p className="text-center p-10">Cargando mapa...</p>,
});

const BODEGA_LOCATION = { lat: 13.725410116705362, lng: -89.21911777270175 };

/**
 * Componente principal de la página del Mapa en Vivo.
 */
export default function LiveMapPage() {
  // --- ESTADOS ---
  const [customerGeofences, setCustomerGeofences] = useState<Customer[]>([]);
  const [motoristaPath, setMotoristaPath] = useState<LocationPoint[]>([]);
  const [motoristaLocation, setMotoristaLocation] = useState<LocationPoint | null>(null);
  const [despachoRuta, setDespachoRuta] = useState<DespachoRuta | null>(null);
  const [despachoInvoiceIds, setDespachoInvoiceIds] = useState<number[]>([]);

  const [allDespachos, setAllDespachos] = useState<Despacho[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allRoutes, setAllRoutes] = useState<Route[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedDespachoId, setSelectedDespachoId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // --- OBTENCIÓN DE DATOS ---

  // Obtiene datos estáticos como despachos, usuarios y rutas al cargar.
  const fetchStaticData = useCallback(async () => {
    setLoading(true);
    const [despachosRes, usersRes, routesRes] = await Promise.all([
      supabase.from('despacho').select('*').order('fecha_despacho', { ascending: false }),
      supabase.from('usuario').select('id_user, name'),
      supabase.from('rutas').select('id_ruta, ruta_desc')
    ]);

    if (despachosRes.error) toast({ title: "Error", description: "No se pudieron cargar los despachos.", variant: "destructive" });
    else setAllDespachos(despachosRes.data as Despacho[]);

    if (usersRes.error) toast({ title: "Error", description: "No se pudieron cargar los usuarios.", variant: "destructive" });
    else setAllUsers(usersRes.data as User[]);

    if (routesRes.error) toast({ title: "Error", description: "No se pudieron cargar las rutas.", variant: "destructive" });
    else setAllRoutes(routesRes.data as Route[]);
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    fetchStaticData();
  }, [fetchStaticData]);

  // Se activa al seleccionar un despacho y carga todos los datos geográficos asociados.
  useEffect(() => {
    const fetchShipmentData = async () => {
      // Limpia el mapa si no hay un despacho seleccionado.
      if (!selectedDespachoId) {
        setCustomerGeofences([]);
        setMotoristaPath([]);
        setMotoristaLocation(null);
        setDespachoRuta(null);
        setDespachoInvoiceIds([]);
        return;
      }
      setLoading(true);
      setDespachoRuta(null);
      setDespachoInvoiceIds([]);
      
      const despacho = allDespachos.find(d => String(d.id_despacho) === selectedDespachoId);
      if (!despacho) {
        setLoading(false);
        return;
      }

      // --- 1. Obtener datos de las facturas y clientes (ruta planificada) ---
      const { data: facDespacho, error: facDespachoError } = await supabase
        .from('facturacion_x_despacho')
        .select('id_fac_desp, id_factura, state, comprobante, orden_visita, id_geocerca') // Incluimos orden_visita e id_geocerca asignada
        .eq('id_despacho', selectedDespachoId);

      if (facDespachoError) {
        toast({ title: "Error", description: "No se pudieron obtener las facturas del despacho.", variant: "destructive" });
      } else {
        const invoiceIds = facDespacho.map(item => item.id_factura);
        setDespachoInvoiceIds(facDespacho.map(item => item.id_fac_desp).filter((id): id is number => typeof id === 'number'));
        if (invoiceIds.length > 0) {
          const invoiceDetailsMap = new Map(facDespacho.map((item: any) => [item.id_factura, { id_fac_desp: item.id_fac_desp, state: item.state, comprobante: item.comprobante, orden_visita: item.orden_visita, id_geocerca: item.id_geocerca ?? null }]));

          const { data: facturacionData } = await supabase
            .from('facturacion')
            .select('id_factura, code_customer, reference_number, customer_name')
            .in('id_factura', invoiceIds);

          if (facturacionData) {
            const customerCodes = [...new Set(facturacionData.map(item => item.code_customer))];
            const geocercasMap = await fetchGeocercasByCustomers(supabase as any, customerCodes);
            const geocercaById = new Map<number, any>();
            geocercasMap.forEach((entry) => (entry.all || []).forEach((g: any) => geocercaById.set(g.id_geocerca, g)));
            const assignedIds = Array.from(new Set((facDespacho || []).map((f: any) => f.id_geocerca).filter((v: any) => v != null)));
            const missingIds = assignedIds.filter((id: any) => !geocercaById.has(Number(id)));
            if (missingIds.length > 0) {
              const { data: extra } = await supabase.from('geocerca').select('id_geocerca, code_customer, nombre_sucursal, foto_sucursal, numero_geocerca, geocerca, activa').in('id_geocerca', missingIds);
              (extra || []).forEach((g: any) => geocercaById.set(g.id_geocerca, g));
            }

            const enrichedCustomers = facturacionData
              .map(factRow => {
                const geoEntry = geocercasMap.get(factRow.code_customer);
                const details = (invoiceDetailsMap.get(factRow.id_factura) || { id_fac_desp: undefined, state: false, comprobante: null, orden_visita: null, id_geocerca: null }) as any;
                const assignedGeo = details.id_geocerca ? geocercaById.get(Number(details.id_geocerca)) : null;
                const geocerca = assignedGeo?.geocerca ?? pickPrimaryGeocerca(geoEntry);
                if (!geocerca) return null; // sin geocerca activa, no se muestra en mapa
                return {
                  code_customer: factRow.code_customer,
                  customer_name: factRow.customer_name,
                  geocerca,
                  foto_ubicacion: assignedGeo?.foto_sucursal ?? pickPrimaryFoto(geoEntry),
                  reference_number: factRow.reference_number ?? null,
                  ...details,
                };
              })
              .filter(Boolean) as any[];

            // Ordenar por orden_visita si existe
            enrichedCustomers.sort((a: any, b: any) => {
              const orderA = a.orden_visita === null || a.orden_visita === undefined ? Infinity : a.orden_visita;
              const orderB = b.orden_visita === null || b.orden_visita === undefined ? Infinity : b.orden_visita;
              return orderA - orderB;
            });

            setCustomerGeofences(enrichedCustomers as Customer[]);
          }
        } else {
            setCustomerGeofences([]);
        }
      }

      // --- 1.b. Ruta ya calculada y guardada (caché de la Routes API) ---
      const rutaGuardada = await getDespachoRuta(selectedDespachoId);
      setDespachoRuta(rutaGuardada);

      // --- 2. Obtener el historial de ubicación del despacho (recorrido real) ---
      // Esta es la consulta clave: filtra el historial por el `id_despacho` seleccionado.
      const { data: historyData, error: historyError } = await supabase
        .from('location_history')
        .select('location')
        .eq('id_despacho', selectedDespachoId)
        .order('timestamp', { ascending: true });
        
      if (historyError) {
          console.warn("No se pudo obtener el historial de ruta del despacho:", historyError.message);
          setMotoristaPath([]);
      } else if (historyData) {
          const path = historyData
            .map(p => {
              // Parsea la ubicación, que puede venir en formato WKT o GeoJSON.
              if (typeof p.location === 'string') {
                const match = p.location.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
                if (match) return { lat: parseFloat(match[2]), lng: parseFloat(match[1]) };
              }
              if (typeof p.location === 'object' && p.location.coordinates) {
                const [lng, lat] = p.location.coordinates;
                return { lat, lng };
              }
              return null;
            })
            .filter((p): p is LocationPoint => p !== null);
          setMotoristaPath(path);
      } else {
          setMotoristaPath([]);
      }


      // --- 3. Obtener la última ubicación conocida del motorista asociado a este despacho ---
      const motoristaIdAsInt = parseInt(despacho.id_motorista, 10);
      if(!isNaN(motoristaIdAsInt)) {
        const { data: lastLocationData, error: lastLocationError } = await supabase
          .from('locations_motoristas')
          .select('location')
          .eq('id_motorista', motoristaIdAsInt)
          .single();
        
        if (lastLocationData && lastLocationData.location) {
            // Parsea la ubicación.
            if (typeof lastLocationData.location === 'object' && lastLocationData.location.coordinates) {
                const [lng, lat] = lastLocationData.location.coordinates;
                setMotoristaLocation({ lat, lng });
            } else if (typeof lastLocationData.location === 'string') {
                const match = lastLocationData.location.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
                if(match) {
                  setMotoristaLocation({ lat: parseFloat(match[2]), lng: parseFloat(match[1]) });
                }
            }
        } else {
          setMotoristaLocation(null);
        }
      }
      
      setLoading(false);
    };

    fetchShipmentData();
  }, [selectedDespachoId, toast, allDespachos]);
  
  // --- FUNCIONES AUXILIARES DE LA UI ---

  // Maneja el cambio de fecha y limpia la selección de despacho.
  const handleDateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedDate(event.target.value);
    setSelectedDespachoId('');
    setCustomerGeofences([]);
    setMotoristaPath([]);
    setMotoristaLocation(null);
  };

  const handleShipmentChange = (despachoId: string) => {
    setSelectedDespachoId(despachoId);
  };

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
  
  // Filtra los despachos disponibles para la fecha seleccionada.
  const despachosDelDia = useMemo(() => {
    if (!selectedDate) return [];
    return allDespachos.filter(d => d.fecha_despacho === selectedDate);
  }, [allDespachos, selectedDate]);

  // Funciones para obtener descripciones legibles a partir de IDs.
  const getRouteDescription = useCallback((routeId: string) => {
    return allRoutes.find(r => r.id_ruta === routeId)?.ruta_desc || routeId;
  }, [allRoutes]);
  
  const getUserName = useCallback((userId: string) => {
    return allUsers.find(u => u.id_user === userId)?.name || userId;
  }, [allUsers]);

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <CardTitle>Mapa en Vivo por Despacho</CardTitle>
              <CardDescription>
                Ubicación de los clientes, ruta sugerida más óptima (morada) y recorrido real del motorista (naranja).
              </CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
              <div className="grid w-full sm:w-auto items-center gap-1.5">
                  <Label htmlFor="fecha-despacho">Fecha del Despacho</Label>
                  <Input type="date" id="fecha-despacho" value={selectedDate} onChange={handleDateChange} />
              </div>
              <div className="grid w-full sm:w-[350px] items-center gap-1.5">
                  <Label htmlFor="despacho-select">Despacho</Label>
                  <Select value={selectedDespachoId} onValueChange={handleShipmentChange} disabled={despachosDelDia.length === 0}>
                      <SelectTrigger id="despacho-select">
                          <SelectValue placeholder="Seleccione un despacho..." />
                      </SelectTrigger>
                      <SelectContent>
                          {despachosDelDia.length > 0 ? despachosDelDia.map(d => (
                              <SelectItem key={d.id_despacho} value={String(d.id_despacho)}>
                                 ID: {d.id_despacho} | {getRouteDescription(d.id_ruta)} | {getUserName(d.id_motorista)}
                              </SelectItem>
                          )) : <SelectItem value="none" disabled>No hay despachos para esta fecha</SelectItem>}
                      </SelectContent>
                  </Select>
              </div>
            </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 relative">
        {!selectedDespachoId ? (
          <div className="flex items-center justify-center h-full w-full bg-muted text-muted-foreground p-4 text-center rounded-lg">
            <p>Por favor, seleccione un despacho para ver la ruta.</p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center h-full w-full bg-muted text-muted-foreground p-4 text-center rounded-lg">
            <p>Cargando datos del despacho...</p>
          </div>
        ) : customerGeofences.length === 0 ? (
          <div className="flex items-center justify-center h-full w-full bg-muted text-muted-foreground p-4 text-center rounded-lg">
            <p>El despacho seleccionado no tiene clientes con ubicación registrada.</p>
          </div>
        ) : (
          <RouteMap
            customers={customerGeofences}
            bodegaLocation={BODEGA_LOCATION}
            motoristaPath={motoristaPath}
            motoristaLocation={motoristaLocation}
            despachoLabel={`Despacho ${selectedDespachoId}`}
            storedPolyline={despachoRuta?.polyline ?? null}
            storedHash={despachoRuta?.ruta_hash ?? null}
            onRouteResolved={handleRouteResolved}
          />
        )}
      </CardContent>
    </Card>
  );
}
