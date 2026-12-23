'use client'

import { useState, useEffect, useCallback, useMemo } from "react"
import dynamic from "next/dynamic"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { List, Loader2, MapPin, Search, Trash2, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { fetchGeocercasByCustomers, type GeocercaRow } from "@/lib/geocerca"

/**
 * @file route-generation/page.tsx
 * @description PÃ¡gina para generar una ruta de Google Maps basada en la selecciÃ³n de clientes con geocercas.
 */

// Carga dinÃ¡mica del componente de mapa para evitar problemas con SSR.
const RouteMap = dynamic(() => import("@/components/route-map-view"), {
  ssr: false,
  loading: () => <p className="text-center p-10 text-muted-foreground">Cargando mapa...</p>,
});

const BODEGA_LOCATION = { lat: 13.725410116705362, lng: -89.21911777270175 };

// Cada geocerca seleccionada representa una parada independiente de la ruta.
type CustomerWithGeofence = {
  code_customer: string;
  customer_name: string;
  id_geocerca: number;
  nombre_sucursal: string | null;
  numero_geocerca: number;
  stopKey: string;
  geocerca: any;
  foto_ubicacion?: string | null;
}

type CustomerSearchResult = {
  code_customer: string;
  customer_name: string;
  geocercas: GeocercaRow[];
}

const getStopKey = (codeCustomer: string, idGeocerca: number) => `${codeCustomer}:${idGeocerca}`;

const getBranchLabel = (stop: Pick<CustomerWithGeofence, "nombre_sucursal" | "numero_geocerca">) =>
  stop.nombre_sucursal ? `${stop.nombre_sucursal} (#${stop.numero_geocerca})` : `Sucursal #${stop.numero_geocerca}`;

// Hook para "rebotar" la entrada del usuario y no sobrecargar las consultas.
function useDebounce(value: string, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

/**
 * Parsea una geocerca para obtener su centroide.
 * Admite formatos WKT (string) para POLYGON y GEOMETRYCOLLECTION, y objetos GeoJSON.
 * @param geofenceData - La geocerca en formato WKT o como objeto GeoJSON.
 * @returns Un objeto con lat y lon del centroide, o null si el formato es invÃ¡lido.
 */
const parseGeofenceCentroid = (geofenceData: any): { lat: string; lon: string } | null => {
    if (!geofenceData) return null;

    let allPoints: { lon: number; lat: number }[] = [];

    const getPointsFromPolygonString = (polygonString: string): { lon: number; lat: number }[] => {
        const coordsMatch = polygonString.match(/\(\((.*)\)\)/);
        if (!coordsMatch || !coordsMatch[1]) return [];
        
        return coordsMatch[1].split(',').map(pair => {
            const [lon, lat] = pair.trim().split(' ').map(Number);
            return { lon, lat };
        }).filter(p => !isNaN(p.lon) && !isNaN(p.lat));
    };

    // Caso 1: Es un objeto GeoJSON
    if (typeof geofenceData === 'object' && geofenceData.type) {
        if (geofenceData.type === 'Polygon' && Array.isArray(geofenceData.coordinates)) {
            const coordinateRing = geofenceData.coordinates[0];
            if (Array.isArray(coordinateRing)) {
                allPoints = coordinateRing.map((p: number[]) => ({ lon: p[0], lat: p[1] }))
                    .filter(p => !isNaN(p.lon) && !isNaN(p.lat));
            }
        }
        // Soporte para GEOMETRYCOLLECTION en GeoJSON (aunque menos comÃºn para este caso)
        else if (geofenceData.type === 'GeometryCollection' && Array.isArray(geofenceData.geometries)) {
             geofenceData.geometries.forEach((geom: any) => {
                if (geom.type === 'Polygon' && Array.isArray(geom.coordinates)) {
                    const coordinateRing = geom.coordinates[0];
                    if(Array.isArray(coordinateRing)) {
                        const points = coordinateRing.map((p: number[]) => ({ lon: p[0], lat: p[1] }))
                            .filter(p => !isNaN(p.lon) && !isNaN(p.lat));
                        allPoints.push(...points);
                    }
                }
            });
        }
    
    // Caso 2: Es un string en formato WKT (Well-Known Text)
    } else if (typeof geofenceData === 'string') {
        const wktString = geofenceData.toUpperCase();
        if (wktString.startsWith('GEOMETRYCOLLECTION')) {
            const polygonStrings = geofenceData.match(/POLYGON\s*\(\(.*?\)\)/gi) || [];
            polygonStrings.forEach(polyStr => {
                allPoints.push(...getPointsFromPolygonString(polyStr));
            });
        } else if (wktString.startsWith('POLYGON')) {
            allPoints = getPointsFromPolygonString(geofenceData);
        }
    }

    if (allPoints.length === 0) {
        return null;
    }

    // Calcula el centroide (el promedio de todos los puntos de todos los polÃ­gonos)
    const centroid = allPoints.reduce(
        (acc, point) => {
            acc.lon += point.lon;
            acc.lat += point.lat;
            return acc;
        },
        { lon: 0, lat: 0 }
    );

    const numPoints = allPoints.length;
    return {
        lon: String(centroid.lon / numPoints),
        lat: String(centroid.lat / numPoints)
    };
};


/**
 * Componente principal de la pÃ¡gina de GeneraciÃ³n de Ruta.
 */
export default function RouteGenerationPage() {
  const [selectedCustomers, setSelectedCustomers] = useState<CustomerWithGeofence[]>([]);
  const [generatedRoute, setGeneratedRoute] = useState<CustomerWithGeofence[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CustomerSearchResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [pendingCustomer, setPendingCustomer] = useState<CustomerSearchResult | null>(null);
  const [checkedGeofenceIds, setCheckedGeofenceIds] = useState<number[]>([]);
  const [isGeofenceDialogOpen, setIsGeofenceDialogOpen] = useState(false);
  const [pendingSelectionIsFromUrl, setPendingSelectionIsFromUrl] = useState(false);
  const { toast } = useToast();

  const debouncedQuery = useDebounce(searchQuery, 300);

  const selectedStopKeys = useMemo(() => new Set(selectedCustomers.map(c => c.stopKey)), [selectedCustomers]);

  // Identidad estable: evita que el mapa recalcule la ruta con cada tecla del buscador.
  const mapCustomers = useMemo(() => generatedRoute.map(c => ({
    code_customer: c.code_customer,
    customer_name: c.customer_name,
    geocerca: c.geocerca,
    foto_ubicacion: c.foto_ubicacion,
    nombre_sucursal: c.nombre_sucursal,
    numero_geocerca: c.numero_geocerca,
    stopKey: c.stopKey,
  })), [generatedRoute]);

  const createStop = (customer: Pick<CustomerSearchResult, "code_customer" | "customer_name">, geocerca: GeocercaRow): CustomerWithGeofence => ({
    code_customer: customer.code_customer,
    customer_name: customer.customer_name,
    id_geocerca: geocerca.id_geocerca,
    nombre_sucursal: geocerca.nombre_sucursal,
    numero_geocerca: geocerca.numero_geocerca,
    stopKey: getStopKey(customer.code_customer, geocerca.id_geocerca),
    geocerca: geocerca.geocerca,
    foto_ubicacion: geocerca.foto_sucursal,
  });

  const openGeofenceSelector = (customer: CustomerSearchResult, fromUrl = false) => {
    const availableGeocercas = customer.geocercas.filter(
      geocerca => !selectedStopKeys.has(getStopKey(customer.code_customer, geocerca.id_geocerca))
    );
    const primary = customer.geocercas[0];
    const defaultGeocerca = primary && availableGeocercas.some(g => g.id_geocerca === primary.id_geocerca)
      ? primary
      : availableGeocercas[0];

    setPendingCustomer(customer);
    setCheckedGeofenceIds(defaultGeocerca ? [defaultGeocerca.id_geocerca] : []);
    setPendingSelectionIsFromUrl(fromUrl);
    setSearchOpen(false);
    setIsGeofenceDialogOpen(true);
  };

  const addStops = (stops: CustomerWithGeofence[]) => {
    setSelectedCustomers(prev => {
      const existing = new Set(prev.map(stop => stop.stopKey));
      return [...prev, ...stops.filter(stop => !existing.has(stop.stopKey))];
    });
  };

  const handleConfirmGeofenceSelection = () => {
    if (!pendingCustomer) return;
    const stops = pendingCustomer.geocercas
      .filter(geocerca => checkedGeofenceIds.includes(geocerca.id_geocerca))
      .filter(geocerca => !selectedStopKeys.has(getStopKey(pendingCustomer.code_customer, geocerca.id_geocerca)))
      .map(geocerca => createStop(pendingCustomer, geocerca));

    if (stops.length === 0) return;

    addStops(stops);
    if (pendingSelectionIsFromUrl) {
      setGeneratedRoute(stops);
      toast({ title: "Ruta generada", description: `${stops.length} parada(s) de ${pendingCustomer.customer_name} agregada(s) al mapa.` });
    }
    setIsGeofenceDialogOpen(false);
    setPendingCustomer(null);
    setCheckedGeofenceIds([]);
    setPendingSelectionIsFromUrl(false);
    setSearchQuery("");
    setSearchResults([]);
  };

  /**
   * Si llega un parÃ¡metro `?customer=<cÃ³digo>` en la URL, carga automÃ¡ticamente
   * a ese cliente y genera su ruta para ver su ubicaciÃ³n en el mapa.
   */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const customerParam = params.get('customer');
    if (!customerParam) return;

    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('customer')
        .select('code_customer, customer_name')
        .eq('code_customer', customerParam)
        .maybeSingle();
      if (cancelled) return;
      if (data) {
        const geoMap = await fetchGeocercasByCustomers(supabase as any, [data.code_customer]);
        const geoEntry = geoMap.get(data.code_customer);
        if (geoEntry?.all.length) {
          const customer: CustomerSearchResult = {
            code_customer: data.code_customer,
            customer_name: data.customer_name,
            geocercas: geoEntry.all,
          };
          if (customer.geocercas.length > 1) {
            openGeofenceSelector(customer, true);
          } else {
            const stop = createStop(customer, customer.geocercas[0]);
            addStops([stop]);
            setGeneratedRoute([stop]);
            toast({ title: "Ruta generada", description: `${stop.customer_name} agregado al mapa.` });
          }
        } else {
          toast({ title: "Cliente sin geocerca", description: "El cliente no tiene una geocerca activa registrada.", variant: "destructive" });
        }
      } else {
        toast({ title: "Cliente no encontrado", description: "No se encontró el cliente.", variant: "destructive" });
      }
      window.history.replaceState(null, '', '/route-generation');
    })();
    return () => { cancelled = true; };
  }, [toast]);

  /**
   * Busca clientes con geocerca por cÃ³digo o nombre mientras se escribe.
   */
  useEffect(() => {
    const query = debouncedQuery.trim();
    if (!query) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const pattern = `%${query}%`;
    (async () => {
      const { data: customers } = await supabase
        .from('customer')
        .select('code_customer, customer_name')
        .or(`code_customer.ilike.${pattern},customer_name.ilike.${pattern}`)
        .limit(20);
      if (cancelled) return;
      const codes = (customers || []).map((c: any) => c.code_customer);
      const geoMap = await fetchGeocercasByCustomers(supabase as any, codes);
      if (cancelled) return;
      const results = (customers || [])
        .map((c: any): CustomerSearchResult | null => {
          const geoEntry = geoMap.get(c.code_customer);
          if (!geoEntry?.all.length) return null;
          return { code_customer: c.code_customer, customer_name: c.customer_name, geocercas: geoEntry.all };
        })
        .filter((customer): customer is CustomerSearchResult => customer !== null);
      setIsSearching(false);
      setSearchResults(results.slice(0, 10));
    })();
    return () => { cancelled = true; };
  }, [debouncedQuery]);

  /**
   * Agrega un cliente a la lista de seleccionados.
   */
  const handleAddCustomer = (customer: CustomerSearchResult) => {
    if (customer.geocercas.length > 1) {
      openGeofenceSelector(customer);
      return;
    }
    addStops([createStop(customer, customer.geocercas[0])]);
    setSearchQuery("");
    setSearchResults([]);
    setSearchOpen(false);
  };

  /**
   * Quita un cliente de la lista de seleccionados.
   */
  const handleRemoveCustomer = (stopKey: string) => {
    setSelectedCustomers(prev => prev.filter(c => c.stopKey !== stopKey));
  };

  /**
   * Calcula los waypoints vÃ¡lidos de la selecciÃ³n actual. Retorna null si no hay selecciÃ³n vÃ¡lida.
   */
  const getWaypointsData = () => {
    if (selectedCustomers.length === 0) {
        toast({
            title: "Sin selecciÃ³n",
            description: "Por favor, seleccione al menos un cliente para generar la ruta.",
            variant: "destructive"
        });
        return null;
    }

    const waypointsData = selectedCustomers.map(customer => {
        const coords = parseGeofenceCentroid(customer.geocerca);
        return coords ? { coords, customer } : null;
    }).filter((c): c is { coords: { lat: string; lon: string }; customer: CustomerWithGeofence } => c !== null);

    if (waypointsData.length === 0) {
        toast({
            title: "Error de Coordenadas",
            description: "Ninguno de los clientes seleccionados tiene coordenadas vÃ¡lidas.",
            variant: "destructive"
        });
        return null;
    }

    return waypointsData;
  };

  /**
   * Genera la vista previa de la ruta en el mapa dentro de la app.
   */
  const handleGenerateRoute = () => {
    const waypointsData = getWaypointsData();
    if (!waypointsData) return;
    setGeneratedRoute(waypointsData.map(wp => wp.customer));
  };

  /**
   * Abre la ruta en Google Maps en una pestaÃ±a nueva.
   */
  const handleExportToMaps = () => {
    const waypointsData = getWaypointsData();
    if (!waypointsData) return;

    // El primer cliente seleccionado es el origen, el Ãºltimo el destino.
    const origin = `${waypointsData[0].coords.lat},${waypointsData[0].coords.lon}`;
    const destination = `${waypointsData[waypointsData.length - 1].coords.lat},${waypointsData[waypointsData.length - 1].coords.lon}`;
    
    // El resto de los puntos (si los hay) son las paradas intermedias.
    const intermediateWaypoints = waypointsData.slice(1, -1).map(wp => `${wp.coords.lat},${wp.coords.lon}`).join('|');

    const baseUrl = 'https://www.google.com/maps/dir/?api=1';
    let googleMapsUrl = `${baseUrl}&origin=${origin}&destination=${destination}`;

    if (intermediateWaypoints) {
      googleMapsUrl += `&waypoints=${intermediateWaypoints}`;
    }

    window.open(googleMapsUrl, '_blank');
  };

  const handleRemoveFromGeneratedRoute = (stopKey: string) => {
    // Remove from the visual generated list
    setGeneratedRoute(prev => prev.filter(c => c.stopKey !== stopKey));
    // Remove from the selected list
    handleRemoveCustomer(stopKey);
  };

  return (
    <>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
      {/* Columna de SelecciÃ³n de Clientes */}
      <Card className="lg:col-span-1 flex flex-col">
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                  <CardTitle>SelecciÃ³n de Clientes</CardTitle>
                  <CardDescription>Escriba el cÃ³digo o nombre del cliente para buscarlo.</CardDescription>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button onClick={handleGenerateRoute} className="w-full sm:w-auto">
                    <MapPin className="mr-2 h-4 w-4" />
                    Generar Ruta
                </Button>
                <Button onClick={handleExportToMaps} variant="outline" className="w-full sm:w-auto">
                    <MapPin className="mr-2 h-4 w-4" />
                    Exportar a Maps
                </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col gap-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Buscar por cÃ³digo o nombre..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
              className="pl-8 w-full"
            />
            {searchOpen && searchQuery.trim() !== '' && (
              <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover text-popover-foreground shadow-lg">
                <div className="max-h-60 overflow-auto p-1">
                  {isSearching ? (
                    <div className="flex items-center justify-center p-4">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      <span className="text-sm">Buscando...</span>
                    </div>
                  ) : searchResults.filter(customer => customer.geocercas.some(
                    geocerca => !selectedStopKeys.has(getStopKey(customer.code_customer, geocerca.id_geocerca))
                  )).length > 0 ? (
                    searchResults
                      .filter(customer => customer.geocercas.some(
                        geocerca => !selectedStopKeys.has(getStopKey(customer.code_customer, geocerca.id_geocerca))
                      ))
                      .map(customer => (
                        <div
                          key={customer.code_customer}
                          onMouseDown={() => handleAddCustomer(customer)}
                          className="flex cursor-pointer items-center rounded-sm px-2 py-2 text-sm outline-none hover:bg-accent"
                        >
                          {customer.customer_name}
                          {customer.geocercas.length > 1 && <span className="ml-2 text-xs text-muted-foreground">{customer.geocercas.length} geocercas</span>}
                          <span className="ml-auto text-xs text-muted-foreground">{customer.code_customer}</span>
                        </div>
                      ))
                  ) : (
                    <div className="p-4 text-center text-sm text-muted-foreground">
                      {searchResults.length > 0 ? 'Todas las geocercas disponibles ya están seleccionadas.' : 'No se encontraron resultados.'}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <Label className="text-xs text-muted-foreground">Seleccionados ({selectedCustomers.length})</Label>
          <ScrollArea className="max-h-[50vh] lg:max-h-none lg:flex-1 pr-2">
            {selectedCustomers.length > 0 ? (
              <div className="space-y-2">
                {selectedCustomers.map(customer => (
                  <div key={customer.stopKey} className={cn("flex items-center justify-between rounded-md border p-2 bg-muted/50")}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{customer.customer_name}</p>
                      <p className="text-xs text-muted-foreground">{customer.code_customer} — {getBranchLabel(customer)}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleRemoveCustomer(customer.stopKey)}>
                      <X className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-sm text-muted-foreground py-8">Sin clientes seleccionados.</p>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Columna de la Ruta Generada */}
      <Card className="lg:col-span-2 flex flex-col">
        <CardHeader>
          <CardTitle>Ruta Generada</CardTitle>
          <CardDescription>Lista de los puntos de entrega incluidos en la ruta.</CardDescription>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col gap-4">
          {generatedRoute.length > 0 ? (
            <>
              <div className="h-[300px] md:h-[500px] w-full rounded-lg overflow-hidden border">
                <RouteMap
                  customers={mapCustomers}
                  bodegaLocation={BODEGA_LOCATION}
                  showBodega={false}
                  showGeofences={false}
                />
              </div>
              <div className="w-full bg-muted p-4 rounded-lg">
                <h3 className="font-semibold text-lg mb-4 flex items-center"><List className="mr-2 h-5 w-5"/> Puntos de Entrega</h3>
                <ScrollArea className="max-h-[300px]">
                    <ol className="list-decimal list-inside space-y-2">
                    {generatedRoute.map(customer => (
                        <li key={customer.stopKey} className="flex items-center justify-between">
                            <span>{customer.customer_name} <span className="text-xs text-muted-foreground">({customer.code_customer}) — {getBranchLabel(customer)}</span></span>
                             <Button variant="ghost" size="icon" onClick={() => handleRemoveFromGeneratedRoute(customer.stopKey)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                        </li>
                    ))}
                    </ol>
                </ScrollArea>
              </div>
            </>
          ) : (
            <div className="text-center text-muted-foreground min-h-[200px] flex items-center justify-center">
              <p>Seleccione clientes y presione "Generar Ruta" para ver el mapa.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
    <Dialog open={isGeofenceDialogOpen} onOpenChange={(open) => {
      setIsGeofenceDialogOpen(open);
      if (!open) {
        setPendingCustomer(null);
        setCheckedGeofenceIds([]);
        setPendingSelectionIsFromUrl(false);
      }
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Seleccionar geocercas</DialogTitle>
          <DialogDescription>
            Elija una o varias sucursales de {pendingCustomer?.customer_name}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {pendingCustomer?.geocercas.map(geocerca => {
            const stopKey = getStopKey(pendingCustomer.code_customer, geocerca.id_geocerca);
            const alreadyAdded = selectedStopKeys.has(stopKey);
            return (
              <div key={geocerca.id_geocerca} className={cn("flex items-center gap-3 rounded-md border p-3", alreadyAdded && "opacity-50")}>
                <Checkbox
                  id={`geofence-${geocerca.id_geocerca}`}
                  checked={alreadyAdded || checkedGeofenceIds.includes(geocerca.id_geocerca)}
                  disabled={alreadyAdded}
                  onCheckedChange={(checked) => setCheckedGeofenceIds(current =>
                    checked
                      ? [...new Set([...current, geocerca.id_geocerca])]
                      : current.filter(id => id !== geocerca.id_geocerca)
                  )}
                />
                <Label htmlFor={`geofence-${geocerca.id_geocerca}`} className="flex-1 text-sm cursor-pointer">
                  #{geocerca.numero_geocerca} — {geocerca.nombre_sucursal || `Sucursal #${geocerca.numero_geocerca}`}
                  {alreadyAdded && <span className="ml-2 text-xs text-muted-foreground">Ya agregada</span>}
                </Label>
                <span className="text-xs text-muted-foreground">Activa</span>
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button
            onClick={handleConfirmGeofenceSelection}
            disabled={!pendingCustomer || !checkedGeofenceIds.some(id => !selectedStopKeys.has(getStopKey(pendingCustomer.code_customer, id)))}
          >
            Agregar seleccionada(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}
