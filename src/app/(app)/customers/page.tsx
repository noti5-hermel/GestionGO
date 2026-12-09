
'use client'

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import * as xlsx from "xlsx"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PlusCircle, Trash2, Pencil, Upload, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, FilterX, Search, Download, X, MapPin, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import Image from "next/image"
import { fetchGeocercasByCustomers, pickPrimaryGeocerca, pickPrimaryFoto, updatePrimaryGeocercaFoto } from "@/lib/geocerca"

/**
 * @file customers/page.tsx
 * @description Página para la gestión completa (CRUD) de clientes.
 * Incluye funcionalidades de creación, edición, eliminación, búsqueda, filtrado,
 * paginación del lado del servidor e importación masiva desde archivos Excel.
 */

// Esquema de validación para el formulario de cliente.
const customerSchema = z.object({
  code_customer: z.string().min(1, { message: "El código es requerido." }),
  customer_name: z.string().min(1, { message: "El nombre es requerido." }),
  id_impuesto: z.preprocess(
    (val) => (val === '' ? undefined : Number(val)),
    z.number({ required_error: "El ID de impuesto es requerido.", invalid_type_error: "El ID de impuesto debe ser un número." }).optional().nullable()
  ),
  id_term: z.preprocess(
    (val) => (val === '' ? undefined : Number(val)),
    z.number({ required_error: "El término de pago es requerido.", invalid_type_error: "El término de pago debe ser un número." }).optional().nullable()
  ),
  ruta: z.preprocess(
    (val) => (val === '' ? undefined : Number(val)),
    z.number({ required_error: "La ruta es requerida.", invalid_type_error: "La ruta debe ser un número." }).optional().nullable()
  ),
  geocerca: z.string().optional().nullable(),
  last_known_location: z.string().optional().nullable(),
  coordinates: z.string().optional(),
  foto_ubicacion: z.string().optional().nullable(),
})

type GeoRow = { id_geocerca: number; code_customer: string; nombre_sucursal: string | null; numero_geocerca: number; geocerca: any; activa: boolean; };

function circleWkt(lat: number, lon: number, radiusMeters = 300, points = 32) {
  const coords: string[] = [];
  const R = 6371000;
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI;
    const dLat = (radiusMeters / R) * Math.sin(angle) * (180 / Math.PI);
    const dLon = (radiusMeters / (R * Math.cos((lat * Math.PI) / 180))) * Math.cos(angle) * (180 / Math.PI);
    coords.push(`${lon + dLon} ${lat + dLat}`);
  }
  return `SRID=4326;POLYGON((${coords.join(', ')}))`;
}

// Tipos de datos para la gestión de clientes.
type Customer = {
  code_customer: string;
  customer_name: string;
  id_impuesto: number | null;
  id_term: number | null;
  ruta: number | null;
  geocerca?: any;
  last_known_location?: any;
  foto_ubicacion?: string | null;
}
type PaymentTerm = { id_term: string | number; term_desc: string }
type Tax = { id_impuesto: string | number; impt_desc: string }
type RouteNumber = { ruta: number };

const ITEMS_PER_PAGE = 10;

// Bucket de Supabase Storage donde se guardan las fotos de sucursal.
const BUCKET_UBICACION = 'sucursales';

/**
 * Convierte un objeto de geometría (como GeoJSON) a un string WKT legible.
 * @param geom El objeto de geometría o string.
 * @returns Un string en formato WKT (ej. "POINT(x y)") o el string original.
 */
const formatGeometryToString = (geom: any): string => {
    if (!geom) return "";
    // Si ya es un string legible, lo devuelve.
    if (typeof geom === 'string' && (geom.toUpperCase().startsWith('POINT') || geom.toUpperCase().startsWith('POLYGON') || geom.toUpperCase().startsWith('GEOMETRYCOLLECTION'))) {
        return geom;
    }
    // Si es un objeto GeoJSON, lo formatea a WKT.
    if (typeof geom === 'object' && geom.type && geom.coordinates) {
        if (geom.type === 'Point') {
            return `POINT(${geom.coordinates[0]} ${geom.coordinates[1]})`;
        }
        if (geom.type === 'Polygon' && Array.isArray(geom.coordinates) && geom.coordinates.length > 0) {
            const points = geom.coordinates[0].map((p: number[]) => `${p[0]} ${p[1]}`).join(', ');
            return `POLYGON((${points}))`;
        }
        if (geom.type === 'GeometryCollection' && Array.isArray(geom.geometries)) {
             const geometriesWKT = geom.geometries.map((g: any) => {
                 if (g.type === 'Polygon' && Array.isArray(g.coordinates) && g.coordinates.length > 0) {
                     const points = g.coordinates[0].map((p: number[]) => `${p[0]} ${p[1]}`).join(', ');
                     return `POLYGON((${points}))`;
                 }
                 return '';
             }).filter(Boolean).join(', ');
             return `GEOMETRYCOLLECTION(${geometriesWKT})`;
        }
    }
    // Si es un string hexadecimal u otro formato, lo muestra como está.
    if (typeof geom === 'string') {
        return geom;
    }
    return "[Geometría no legible]";
};

/**
 * Componente principal de la página de clientes.
 * Gestiona el estado, la lógica de negocio y la renderización de la interfaz.
 */
export default function CustomersPage() {
  // --- ESTADOS ---
  // Almacena la lista de clientes de la página actual.
  const [customers, setCustomers] = useState<Customer[]>([])
  // Almacena los términos de pago para los filtros.
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([])
  // Almacena los tipos de impuesto para los filtros.
  const [taxes, setTaxes] = useState<Tax[]>([])
  // Almacena las rutas disponibles para los filtros.
  const [uniqueRoutes, setUniqueRoutes] = useState<RouteNumber[]>([]);
  // Controla la visibilidad del diálogo de creación/edición.
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // Almacena el cliente que se está editando, o null si se está creando uno nuevo.
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  // Hook para mostrar notificaciones (toasts).
  const { toast } = useToast()
  // Referencia al input de archivo para la importación desde Excel.
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Referencia al input de archivo para la foto de sucursal.
  const fotoInputRef = useRef<HTMLInputElement>(null);
  // Archivo de foto de sucursal seleccionado para subir.
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  // URL de previsualización de la foto de sucursal.
  const [fotoPreview, setFotoPreview] = useState<string>('');
  // Indica si se debe eliminar la foto de sucursal existente.
  const [fotoRemoved, setFotoRemoved] = useState(false);

  // --- GEOCERCAS POR CLIENTE (modal) ---
  const [geoDialogCustomer, setGeoDialogCustomer] = useState<Customer | null>(null);
  const [geoRows, setGeoRows] = useState<GeoRow[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [editingGeo, setEditingGeo] = useState<GeoRow | null>(null);
  const [geoSaving, setGeoSaving] = useState(false);
  const [geoForm, setGeoForm] = useState({ nombre_sucursal: '', numero_geocerca: 1, activa: true, coordinates: '', geocerca: '' });
  
  // --- ESTADOS DE FILTRADO Y PAGINACIÓN ---
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRuta, setFilterRuta] = useState('');
  const [filterTerm, setFilterTerm] = useState('');
  const [filterTax, setFilterTax] = useState('');

  // --- FORMULARIO ---
  // Configuración del formulario con react-hook-form y Zod para validación.
  const form = useForm<z.infer<typeof customerSchema>>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      code_customer: "",
      customer_name: "",
      id_impuesto: undefined,
      id_term: undefined,
      ruta: undefined,
      geocerca: "",
      last_known_location: "",
      coordinates: "",
    },
  })

  // --- LÓGICA DE DATOS (Callbacks y Efectos) ---

  /**
   * Obtiene la lista de clientes desde Supabase, aplicando paginación y filtros del lado del servidor.
   * Se ejecuta cada vez que cambia la página, la búsqueda o algún filtro.
   */
  const fetchCustomers = useCallback(async () => {
    const from = (currentPage - 1) * ITEMS_PER_PAGE;
    const to = from + ITEMS_PER_PAGE - 1;

    // Construye la consulta a Supabase de forma dinámica.
    let query = supabase
      .from('customer')
      .select('code_customer,customer_name,id_impuesto,id_term,ruta,last_known_location', { count: 'exact' });

    // Aplica el filtro de búsqueda si existe.
    if (searchQuery) {
      query = query.or(`customer_name.ilike.%${searchQuery}%,code_customer.ilike.%${searchQuery}%`);
    }
    // Aplica los filtros de selección si existen.
    if (filterRuta) {
      query = query.eq('ruta', filterRuta);
    }
    if (filterTerm) {
      query = query.eq('id_term', filterTerm);
    }
    if (filterTax) {
      query = query.eq('id_impuesto', filterTax);
    }

    // Aplica el rango de paginación.
    query = query.range(from, to);

    // Ejecuta la consulta.
    const { data, error, count } = await query;
    
    if (error) {
      toast({
        title: "Error",
        description: "No se pudieron cargar los clientes.",
        variant: "destructive",
      })
    } else {
      const rows = (data as any[]) || [];
      const codes = rows.map((c: any) => c.code_customer);
      const geoMap = await fetchGeocercasByCustomers(supabase as any, codes);
      const merged = rows.map((c: any) => {
        const geoEntry = geoMap.get(c.code_customer);
        return {
          ...c,
          geocerca: pickPrimaryGeocerca(geoEntry),
          foto_ubicacion: pickPrimaryFoto(geoEntry),
        };
      });
      setCustomers(merged as Customer[]);
      setTotalCustomers(count ?? 0); // Actualiza el conteo total para la paginación.
    }
  }, [currentPage, searchQuery, filterRuta, filterTerm, filterTax, toast]);

  /**
   * Obtiene datos estáticos necesarios para los filtros (términos de pago, impuestos, rutas).
   * Se ejecuta solo una vez al cargar el componente.
   */
  const fetchStaticData = useCallback(async () => {
    // Obtiene los valores únicos de ruta directamente de la tabla de clientes.
    const [termsRes, taxesRes, routesRes] = await Promise.all([
      supabase.from('terminos_pago').select('id_term, term_desc'),
      supabase.from('tipo_impuesto').select('id_impuesto, impt_desc'),
      supabase.from('customer').select('ruta').not('ruta', 'is', null) // Obtiene solo rutas existentes
    ]);
    
    if (termsRes.error) {
      toast({ title: "Error", description: "No se pudieron cargar los términos de pago.", variant: "destructive" });
    } else {
      setPaymentTerms(termsRes.data as PaymentTerm[]);
    }

    if (taxesRes.error) {
      toast({ title: "Error", description: "No se pudieron cargar los impuestos.", variant: "destructive" });
    } else {
      setTaxes(taxesRes.data as Tax[]);
    }
    
    if (routesRes.error) {
      toast({ title: "Error", description: "No se pudieron cargar las rutas.", variant: "destructive" });
    } else {
      // Procesa para obtener valores únicos y ordenados
      const uniqueRouteNumbers = Array.from(new Set(routesRes.data.map(item => item.ruta)))
                                      .sort((a, b) => a - b)
                                      .map(ruta => ({ ruta }));
      setUniqueRoutes(uniqueRouteNumbers);
    }
  }, [toast]);
  
  // Efecto para cargar los datos estáticos al montar el componente.
  useEffect(() => {
    fetchStaticData();
  }, [fetchStaticData]);

  // Efecto para cargar los clientes cada vez que los filtros o la página cambian.
  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);
  
  /**
   * Rellena el formulario con los datos de un cliente cuando se selecciona para editar.
   * Resetea el formulario si se está creando un nuevo cliente.
   */
  useEffect(() => {
    if (editingCustomer) {
      form.reset({
        ...editingCustomer,
        id_impuesto: editingCustomer.id_impuesto !== null ? Number(editingCustomer.id_impuesto) : undefined,
        id_term: editingCustomer.id_term !== null ? Number(editingCustomer.id_term) : undefined,
        ruta: editingCustomer.ruta !== null ? Number(editingCustomer.ruta) : undefined,
        geocerca: formatGeometryToString(editingCustomer.geocerca),
        last_known_location: formatGeometryToString(editingCustomer.last_known_location),
        coordinates: "",
      });
      setFotoFile(null);
      setFotoRemoved(false);
      setFotoPreview(editingCustomer.foto_ubicacion || '');
    } else {
      form.reset({
        code_customer: "",
        customer_name: "",
        id_impuesto: undefined,
        id_term: undefined,
        ruta: undefined,
        geocerca: "",
        last_known_location: "",
        coordinates: "",
      });
      setFotoFile(null);
      setFotoRemoved(false);
      setFotoPreview('');
    }
  }, [editingCustomer, form]);

  /**
   * Gestiona el envío del formulario para crear o actualizar un cliente.
   * @param values Los datos del formulario validados por Zod.
   */
  const onSubmit = async (values: z.infer<typeof customerSchema>) => {
    let error;

    // Solo se envían los campos que no son de la geocerca
    const { geocerca, last_known_location, coordinates, ...customerData } = values;

    // Lógica de coordenadas: genera last_known_location (la geocerca se gestiona en tabla geocerca).
    let coordinatesData: { last_known_location: string } | null = null;
    const coordsRaw = (coordinates || '').trim();
    if (coordsRaw) {
      const coords = coordsRaw.split(',').map(c => c.trim());
      if (coords.length !== 2 || isNaN(parseFloat(coords[0])) || isNaN(parseFloat(coords[1]))) {
        toast({
          title: "Formato de coordenadas inválido",
          description: "Use el formato 'latitud, longitud'. Ej: 13.711, -89.223",
          variant: "destructive",
        });
        return;
      }
      const [lat, lon] = coords.map(parseFloat);
      coordinatesData = { last_known_location: `POINT(${lon} ${lat})` };
    }

    // Maneja la foto de sucursal: subir nueva, conservar o eliminar.
    let newFotoUrl: string | null | undefined = undefined; // undefined = no tocar
    if (fotoFile) {
      const fileName = `UBIC-${values.code_customer}-${Date.now()}.jpg`;
      const oldUrl = editingCustomer?.foto_ubicacion;
      if (oldUrl) {
        const oldFileName = oldUrl.split('/').pop();
        if (oldFileName) await supabase.storage.from(BUCKET_UBICACION).remove([oldFileName]);
      }
      const { error: uploadError } = await supabase.storage.from(BUCKET_UBICACION).upload(fileName, fotoFile, { cacheControl: '3600', upsert: false });
      if (uploadError) {
        toast({ title: "Error al subir foto", description: uploadError.message, variant: "destructive" });
        return;
      }
      const { data: { publicUrl } } = supabase.storage.from(BUCKET_UBICACION).getPublicUrl(fileName);
      newFotoUrl = publicUrl;
    } else if (fotoRemoved) {
      const oldUrl = editingCustomer?.foto_ubicacion;
      if (oldUrl) {
        const oldFileName = oldUrl.split('/').pop();
        if (oldFileName) await supabase.storage.from(BUCKET_UBICACION).remove([oldFileName]);
      }
      newFotoUrl = null;
    }

    if (editingCustomer) {
      // Actualiza un cliente existente.
      const { error: updateError } = await supabase
        .from('customer')
        .update({ ...customerData, ...coordinatesData })
        .eq('code_customer', editingCustomer.code_customer)
        .select()
      error = updateError;
    } else {
      // Inserta un nuevo cliente.
      const { error: insertError } = await supabase
        .from('customer')
        .insert([{ ...customerData, ...coordinatesData }])
        .select()
      error = insertError;
    }

    if (error) {
      toast({
        title: "Error al guardar",
        description: error.message,
        variant: "destructive",
      })
    } else {
      if (coordinatesData) {
        const { error: rpcError } = await supabase.rpc('generate_geofences_from_last_location');
        if (rpcError) {
          toast({ title: "Coordenadas guardadas", description: "No se pudo regenerar la geocerca automáticamente. Regenere desde Geocercas.", variant: "destructive" });
        }
      }
      if (newFotoUrl !== undefined) {
        const { error: fotoErr } = await updatePrimaryGeocercaFoto(supabase as any, values.code_customer, newFotoUrl);
        if (fotoErr) {
          toast({ title: "Foto no asociada", description: "La foto se subió pero no se pudo asociar a la geocerca del cliente.", variant: "destructive" });
        }
      }
      toast({
        title: "Éxito",
        description: `Cliente ${editingCustomer ? 'actualizado' : 'guardado'} correctamente.`,
      })
      fetchCustomers() // Recarga la lista de clientes.
      setIsDialogOpen(false) // Cierra el diálogo.
    }
  }

  /**
   * Elimina un cliente de la base de datos.
   * @param customerId El ID del cliente a eliminar.
   */
  const handleDelete = async (customerId: string) => {
    const { error } = await supabase
      .from('customer')
      .delete()
      .eq('code_customer', customerId)

    if (error) {
      // Manejo de errores específicos, como la violación de claves foráneas.
      if (error.code === '23503') {
        toast({
          title: "Error al eliminar",
          description: "No se puede eliminar el cliente porque está asociado a otros registros.",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Error al eliminar",
          description: "Ocurrió un error inesperado al eliminar el cliente.",
          variant: "destructive",
        })
      }
    } else {
      toast({
        title: "Éxito",
        description: "Cliente eliminado correctamente.",
      })
      fetchCustomers() // Recarga la lista de clientes.
    }
  }
  
  /**
   * Procesa el archivo Excel seleccionado para importar clientes masivamente.
   * @param event El evento del cambio del input de archivo.
   */
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            // Lee y parsea el archivo Excel.
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = xlsx.read(data, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonRows: any[] = xlsx.utils.sheet_to_json(worksheet);

            // Fetch valid IDs for foreign key validation
            const [termsRes, taxesRes] = await Promise.all([
                supabase.from('terminos_pago').select('id_term'),
                supabase.from('tipo_impuesto').select('id_impuesto')
            ]);

            if (termsRes.error || taxesRes.error) {
                toast({ title: "Error de preparación", description: "No se pudieron obtener los datos para validación (términos e impuestos).", variant: "destructive" });
                if(event.target) event.target.value = '';
                return;
            }

            const validTermIds = new Set(termsRes.data.map(t => Number(t.id_term)));
            const validTaxIds = new Set(taxesRes.data.map(t => Number(t.id_impuesto)));

            const dataToValidate = jsonRows.map(row => {
                const findValue = (obj: any, keys: string[]) => {
                    const rowKeys = Object.keys(obj);
                    for (const key of keys) {
                        const normalizedKey = key.toLowerCase().replace(/\s+/g, '');
                        const foundKey = rowKeys.find(rk => rk.toLowerCase().replace(/\s+/g, '') === normalizedKey);
                        if (foundKey && obj[foundKey] !== null && obj[foundKey] !== undefined) {
                            return obj[foundKey];
                        }
                    }
                    return undefined;
                };

                const parseNumberOrNull = (val: any): number | null => {
                    const str = String(val ?? '').trim();
                    if (str === '' || str.toUpperCase() === 'N/A') return null;
                    const num = Number(str);
                    return isNaN(num) ? null : num;
                };
                
                const getValidatedFkId = (val: any, validIds: Set<number>): number | null => {
                    const num = parseNumberOrNull(val);
                    if (num === null) return null;
                    return validIds.has(num) ? num : null;
                };

                return {
                  code_customer: String(findValue(row, ["Código Cliente"]) ?? '').trim(),
                  customer_name: String(findValue(row, ["Nombre Cliente"]) ?? '').trim(),
                  ruta: parseNumberOrNull(findValue(row, ["Ruta"])),
                  id_impuesto: getValidatedFkId(findValue(row, ["ID Impuesto"]), validTaxIds),
                  id_term: getValidatedFkId(findValue(row, ["ID Término Pago"]), validTermIds),
                }
            });
            
            const nonEmptyData = dataToValidate.filter(
              row => row.code_customer && row.customer_name
            );

            if (nonEmptyData.length === 0) {
              toast({
                title: "Archivo vacío o inválido",
                description: "No se encontraron datos válidos. Verifique que los encabezados sean: Código Cliente, Nombre Cliente, Ruta, ID Impuesto, ID Término Pago.",
                variant: "destructive",
                duration: 9000,
              });
              if(event.target) event.target.value = '';
              return;
            }

            const validatedCustomers = z.array(customerSchema.omit({ geocerca: true, last_known_location: true })).safeParse(nonEmptyData);

            if (!validatedCustomers.success) {
                const errorIssues = validatedCustomers.error.issues;
                const errorMessage = errorIssues
                    .map(issue => `Fila ${Number(issue.path[0]) + 2}: En columna '${issue.path[1]}', ${issue.message}`)
                    .join(' | ');

                toast({
                    title: "Error de validación",
                    description: errorMessage || "Algunos datos del archivo Excel no son correctos o están incompletos.",
                    variant: "destructive",
                    duration: 9000,
                });
                if(event.target) event.target.value = '';
                return;
            }
            
            if (validatedCustomers.data.length === 0) {
              toast({
                title: "Archivo vacío",
                description: "No se encontraron datos válidos para importar en el archivo.",
                variant: "destructive",
              });
              if(event.target) event.target.value = '';
              return;
            }

            const uniqueCustomersMap = new Map<string, any>();
            for (const customer of validatedCustomers.data) {
                uniqueCustomersMap.set(String(customer.code_customer), customer);
            }
            const uniqueCustomersToUpsert = Array.from(uniqueCustomersMap.values());
            
            const { error: upsertError } = await supabase.from('customer').upsert(uniqueCustomersToUpsert, {
              onConflict: 'code_customer' 
            });

            if (upsertError) {
                toast({ title: "Error al importar", description: upsertError.message, variant: "destructive" });
            } else {
                toast({ title: "Éxito", description: `Proceso finalizado: ${uniqueCustomersToUpsert.length} registros procesados. Los clientes nuevos fueron creados y los existentes fueron actualizados.` });
                fetchCustomers();
            }

        } catch (error) {
            console.error("Error al procesar el archivo:", error);
            toast({ title: "Error", description: "No se pudo procesar el archivo Excel.", variant: "destructive" });
        }
        if(event.target) event.target.value = '';
    };
    reader.readAsArrayBuffer(file);
  };
  
    /**
   * Genera un archivo Excel con las cabeceras requeridas y lo descarga.
   */
  const handleDownloadTemplate = () => {
    // Definir los encabezados que el sistema espera.
    const headers = [
      "Código Cliente",
      "Nombre Cliente",
      "Ruta",
      "ID Impuesto",
      "ID Término Pago",
    ];
    // Crear una hoja de trabajo vacía solo con los encabezados.
    const ws = xlsx.utils.aoa_to_sheet([headers]);
    // Crear un nuevo libro de trabajo.
    const wb = xlsx.utils.book_new();
    // Añadir la hoja de trabajo al libro.
    xlsx.utils.book_append_sheet(wb, ws, "Clientes");
    // Escribir el archivo y forzar la descarga.
    xlsx.writeFile(wb, "plantilla_clientes.xlsx");
  };

  // --- FUNCIONES AUXILIARES DE LA UI ---

  /** Simula un clic en el input de archivo (que está oculto). */
  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  /** Maneja la selección de un archivo de foto de sucursal. */
  const handleFotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFotoFile(file);
    setFotoRemoved(false);
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoPreview(URL.createObjectURL(file));
  };

  /** Limpia la foto seleccionada y marca la existente para eliminar. */
  const clearFoto = () => {
    setFotoFile(null);
    setFotoRemoved(true);
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoPreview('');
    if (fotoInputRef.current) fotoInputRef.current.value = '';
  };

  /** Restablece el estado de la foto al abrir/cerrar el diálogo. */
  const resetFotoState = () => {
    setFotoFile(null);
    setFotoRemoved(false);
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoPreview('');
    if (fotoInputRef.current) fotoInputRef.current.value = '';
  };

  /** Prepara el formulario para editar un cliente. */
  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setIsDialogOpen(true);
  }

  // --- Geocercas por cliente ---
  const resetGeoForm = () => setGeoForm({ nombre_sucursal: '', numero_geocerca: 1, activa: true, coordinates: '', geocerca: '' });

  const loadGeoRows = async (codeCustomer: string) => {
    setGeoLoading(true);
    const { data, error } = await supabase
      .from('geocerca')
      .select('id_geocerca, code_customer, nombre_sucursal, numero_geocerca, geocerca, activa')
      .eq('code_customer', codeCustomer)
      .order('numero_geocerca', { ascending: true });
    setGeoLoading(false);
    if (error) {
      toast({ title: 'Error', description: 'No se pudieron cargar las geocercas.', variant: 'destructive' });
      setGeoRows([]);
    } else {
      setGeoRows((data as any[]) || []);
    }
  };

  const openGeoDialog = async (customer: Customer) => {
    setGeoDialogCustomer(customer);
    setEditingGeo(null);
    resetGeoForm();
    await loadGeoRows(customer.code_customer);
  };

  const closeGeoDialog = () => {
    setGeoDialogCustomer(null);
    setGeoRows([]);
    setEditingGeo(null);
    resetGeoForm();
  };

  const startEditGeo = (row: GeoRow) => {
    setEditingGeo(row);
    setGeoForm({
      nombre_sucursal: row.nombre_sucursal ?? '',
      numero_geocerca: row.numero_geocerca ?? 1,
      activa: !!row.activa,
      coordinates: '',
      geocerca: typeof row.geocerca === 'string' ? row.geocerca : '',
    });
  };

  const saveGeo = async () => {
    if (!geoDialogCustomer) return;
    let geocercaValue: string | null = geoForm.geocerca?.trim() || null;
    if (geoForm.coordinates && geoForm.coordinates.trim() !== '') {
      const coords = geoForm.coordinates.split(',').map(c => c.trim());
      if (coords.length !== 2 || isNaN(parseFloat(coords[0])) || isNaN(parseFloat(coords[1]))) {
        toast({ title: 'Formato inválido', description: "Use 'latitud, longitud'. Ej: 13.711, -89.223", variant: 'destructive' });
        return;
      }
      const [lat, lon] = coords.map(parseFloat);
      geocercaValue = circleWkt(lat, lon, 300);
      await supabase.from('customer').update({ last_known_location: `SRID=4326;POINT(${lon} ${lat})` }).eq('code_customer', geoDialogCustomer.code_customer);
    }
    if (!geocercaValue && !editingGeo) {
      toast({ title: 'Falta geocerca', description: 'Ingrese coordenadas o un WKT.', variant: 'destructive' });
      return;
    }
    const payload: any = {
      code_customer: geoDialogCustomer.code_customer,
      nombre_sucursal: geoForm.nombre_sucursal?.trim() || null,
      numero_geocerca: Number(geoForm.numero_geocerca) || 1,
      activa: !!geoForm.activa,
    };
    if (geocercaValue) payload.geocerca = geocercaValue;

    setGeoSaving(true);
    const { error } = editingGeo
      ? await supabase.from('geocerca').update(payload).eq('id_geocerca', editingGeo.id_geocerca)
      : await supabase.from('geocerca').insert(payload);
    setGeoSaving(false);

    if (error) {
      toast({ title: 'Error al guardar', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Éxito', description: editingGeo ? 'Geocerca actualizada.' : 'Geocerca creada.' });
    setEditingGeo(null);
    resetGeoForm();
    await loadGeoRows(geoDialogCustomer.code_customer);
    fetchCustomers(); // refresca foto/geocerca primaria en la tabla
  };

  const deleteGeo = async (row: GeoRow) => {
    if (!geoDialogCustomer) return;
    if (!window.confirm(`¿Eliminar geocerca #${row.numero_geocerca}${row.nombre_sucursal ? ` (${row.nombre_sucursal})` : ''}?`)) return;
    const { error } = await supabase.from('geocerca').delete().eq('id_geocerca', row.id_geocerca);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Geocerca eliminada' });
      if (editingGeo?.id_geocerca === row.id_geocerca) { setEditingGeo(null); resetGeoForm(); }
      await loadGeoRows(geoDialogCustomer.code_customer);
      fetchCustomers();
    }
  };

  /** Controla la apertura y cierre del diálogo, reseteando el estado de edición. */
  const handleOpenDialog = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      resetFotoState();
      setEditingCustomer(null);
    }
  };
  
  /** Resetea todos los filtros a sus valores por defecto y vuelve a la primera página. */
  const clearFilters = () => {
    setSearchQuery('');
    setFilterRuta('');
    setFilterTerm('');
    setFilterTax('');
    setCurrentPage(1);
  };

  /** Obtiene la descripción legible de un impuesto a partir de su ID. */
  const getTaxDescription = (taxId: string | number | null) => {
    if (taxId === null) return 'N/A';
    return taxes.find(tax => String(tax.id_impuesto) === String(taxId))?.impt_desc || taxId;
  }
  
  /** Obtiene la descripción legible de un término de pago a partir de su ID. */
  const getTermDescription = (termId: string | number | null) => {
    if (termId === null) return 'N/A';
      return paymentTerms.find(term => String(term.id_term) === String(termId))?.term_desc || termId;
  }

  const totalPages = Math.ceil(totalCustomers / ITEMS_PER_PAGE);
  
  /** Genera los números de página para mostrar en la paginación. */
  const getPaginationNumbers = () => {
    const pages = [];
    const totalVisiblePages = 5;
    if (totalPages <= totalVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }
    return pages;
  };
  
  // --- RENDERIZADO DEL COMPONENTE ---
  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle>Clientes</CardTitle>
            <CardDescription>Gestione su base de clientes.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={handleDownloadTemplate} variant="outline">
              <Download className="mr-2 h-4 w-4" /> Descargar Plantilla
            </Button>
            <Button onClick={handleImportClick} variant="outline">
                <Upload className="mr-2 h-4 w-4" /> Importar
            </Button>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".xlsx, .xls"
            />
            <Dialog open={isDialogOpen} onOpenChange={handleOpenDialog}>
              <DialogTrigger asChild>
                <Button onClick={() => { setEditingCustomer(null); form.reset(); resetFotoState(); setIsDialogOpen(true); }}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Añadir Cliente
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingCustomer ? 'Editar Cliente' : 'Añadir Nuevo Cliente'}</DialogTitle>
                  <DialogDescription>
                    {editingCustomer ? 'Modifique los detalles del cliente.' : 'Complete los detalles para crear un nuevo cliente.'}
                  </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="code_customer"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Código Cliente</FormLabel>
                          <FormControl>
                            <Input placeholder="Ej: C003" {...field} disabled={!!editingCustomer} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="customer_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nombre</FormLabel>
                          <FormControl>
                            <Input placeholder="Ej: Carlos Rodriguez" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="ruta"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ruta</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="Ej: 15" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="id_impuesto"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Impuesto</FormLabel>
                          <Select onValueChange={(value) => field.onChange(Number(value))} value={String(field.value ?? '')} defaultValue={String(field.value ?? '')}>
                              <FormControl>
                                  <SelectTrigger>
                                      <SelectValue placeholder="Seleccione un impuesto">
                                          {getTaxDescription(field.value ?? '')}
                                      </SelectValue>
                                  </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                  {taxes.map((tax) => (
                                      <SelectItem key={String(tax.id_impuesto)} value={String(tax.id_impuesto)}>
                                          {tax.impt_desc}
                                      </SelectItem>
                                  ))}
                              </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="id_term"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Término de Pago</FormLabel>
                          <Select onValueChange={(value) => field.onChange(Number(value))} value={String(field.value ?? '')} defaultValue={String(field.value ?? '')}>
                            <FormControl>
                              <SelectTrigger>
                                  <SelectValue placeholder="Seleccione un término de pago">
                                      {getTermDescription(field.value ?? '')}
                                  </SelectValue>
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {paymentTerms.map((term) => (
                                <SelectItem key={String(term.id_term)} value={String(term.id_term)}>
                                  {term.term_desc}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                     <FormField
                       control={form.control}
                       name="coordinates"
                       render={({ field }) => (
                         <FormItem>
                           <FormLabel>Actualizar desde Coordenadas (lat, lon)</FormLabel>
                           <FormControl>
                             <Textarea
                               placeholder="Ej: 13.7115, -89.2238"
                               className="resize-y"
                               rows={2}
                               {...field}
                             />
                           </FormControl>
                           <FormDescription>
                             Pegue las coordenadas para generar una geocerca circular de 300m. Esto tendrá prioridad y reemplazará la geocerca existente.
                           </FormDescription>
                           <FormMessage />
                         </FormItem>
                       )}
                     />
                     {editingCustomer && (
                       <>
                        <FormField
                          control={form.control}
                          name="geocerca"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Geocerca</FormLabel>
                              <FormControl>
                                <Textarea
                                  placeholder="Datos de la geocerca (solo lectura)"
                                  {...field}
                                  value={field.value || ""}
                                  readOnly
                                  className="resize-none"
                                  rows={3}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="last_known_location"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Última Ubicación Conocida</FormLabel>
                              <FormControl>
                                <Textarea
                                  placeholder="Ubicación de la última entrega (solo lectura)"
                                  {...field}
                                  value={field.value || ""}
                                  readOnly
                                  className="resize-none"
                                  rows={3}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                       </>
                     )}
                     <FormItem>
                       <FormLabel>Foto de Sucursal</FormLabel>
                       {fotoPreview && (
                         <Image src={fotoPreview} alt="Foto de Sucursal" width={80} height={80} className="rounded border object-cover" />
                       )}
                       <div className="flex items-center gap-2">
                         <input
                           type="file"
                           accept="image/*"
                           onChange={handleFotoChange}
                           className="hidden"
                           ref={fotoInputRef}
                         />
                         <Button
                           type="button"
                           variant="outline"
                           size="sm"
                           onClick={() => fotoInputRef.current?.click()}
                         >
                           <Upload className="mr-2 h-4 w-4" />
                           {fotoPreview ? 'Cambiar Foto' : 'Subir Foto'}
                         </Button>
                         {fotoPreview && (
                           <Button
                             type="button"
                             variant="ghost"
                             size="sm"
                             onClick={clearFoto}
                           >
                             <X className="mr-1 h-3 w-3" /> Eliminar
                           </Button>
                         )}
                       </div>
                     </FormItem>
                    <DialogFooter className="gap-2 pt-4">
                      <DialogClose asChild>
                        <Button type="button" variant="secondary" className="w-full sm:w-auto">Cancelar</Button>
                      </DialogClose>
                      <Button type="submit" className="w-full sm:w-auto">{editingCustomer ? 'Guardar Cambios' : 'Guardar Cliente'}</Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap items-center gap-2 mt-4">
            <div className="relative w-full sm:w-auto flex-grow sm:flex-grow-0">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    type="search"
                    placeholder="Buscar por código o nombre..."
                    value={searchQuery}
                    onChange={(e) => { setCurrentPage(1); setSearchQuery(e.target.value); }}
                    className="pl-8 w-full sm:w-[250px]"
                />
            </div>
            <Select value={filterRuta} onValueChange={(v) => { setCurrentPage(1); setFilterRuta(v); }}>
                <SelectTrigger className="w-full sm:w-auto min-w-[160px]">
                    <SelectValue placeholder="Filtrar por Ruta" />
                </SelectTrigger>
                <SelectContent>
                    {uniqueRoutes.map(ruta => (
                        <SelectItem key={ruta.ruta} value={String(ruta.ruta)}>Ruta {ruta.ruta}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Select value={filterTerm} onValueChange={(v) => { setCurrentPage(1); setFilterTerm(v); }}>
                <SelectTrigger className="w-full sm:w-auto min-w-[160px]">
                    <SelectValue placeholder="Filtrar por Término" />
                </SelectTrigger>
                <SelectContent>
                    {paymentTerms.map(term => (
                        <SelectItem key={String(term.id_term)} value={String(term.id_term)}>{term.term_desc}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Select value={filterTax} onValueChange={(v) => { setCurrentPage(1); setFilterTax(v); }}>
                <SelectTrigger className="w-full sm:w-auto min-w-[160px]">
                    <SelectValue placeholder="Filtrar por Impuesto" />
                </SelectTrigger>
                <SelectContent>
                    {taxes.map(tax => (
                        <SelectItem key={String(tax.id_impuesto)} value={String(tax.id_impuesto)}>{tax.impt_desc}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Button variant="ghost" onClick={clearFilters} className="text-sm">
                <FilterX className="mr-2 h-4 w-4"/>
                Limpiar Filtros
            </Button>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto">
        <div className="relative w-full overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Ruta</TableHead>
                <TableHead>Impuesto</TableHead>
                <TableHead>Térm. Pago</TableHead>
                <TableHead>Foto Sucursal</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((customer) => (
                <TableRow key={customer.code_customer}>
                  <TableCell className="font-medium">{customer.code_customer}</TableCell>
                  <TableCell>{customer.customer_name}</TableCell>
                  <TableCell>{customer.ruta ?? 'N/A'}</TableCell>
                  <TableCell>{getTaxDescription(customer.id_impuesto)}</TableCell>
                  <TableCell>{getTermDescription(customer.id_term)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {customer.foto_ubicacion ? (
                        <>
                          <Image src={customer.foto_ubicacion} alt="Foto Sucursal" width={32} height={32} className="rounded object-cover" />
                          <Button variant="ghost" size="sm" className="text-xs" onClick={() => handleEdit(customer)}>Ver</Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin foto</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end items-center gap-2">
                      <Button variant="ghost" size="icon" title="Geocercas" onClick={() => openGeoDialog(customer)}>
                        <MapPin className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(customer)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta acción no se puede deshacer. Esto eliminará permanentemente el cliente.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDelete(customer.code_customer)}>
                              Eliminar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <CardFooter className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="text-xs text-muted-foreground">
          Mostrando <strong>{customers.length}</strong> de <strong>{totalCustomers}</strong> clientes.
        </div>
        <div className="flex items-center space-x-2">
            <Button
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
            >
                <span className="sr-only">Primera página</span>
                <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
            >
                <span className="sr-only">Página anterior</span>
                <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2">
                {getPaginationNumbers().map((page, index) =>
                    typeof page === 'number' ? (
                        <Button
                            key={index}
                            variant={currentPage === page ? 'default' : 'outline'}
                            className="h-8 w-8 p-0"
                            onClick={() => setCurrentPage(page)}
                        >
                            {page}
                        </Button>
                    ) : (
                        <span key={index} className="px-1.5">...</span>
                    )
                )}
            </div>
            <Button
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
            >
                <span className="sr-only">Siguiente página</span>
                <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages || totalPages === 0}
            >
                <span className="sr-only">Última página</span>
                <ChevronsRight className="h-4 w-4" />
            </Button>
        </div>
        <div className="text-xs text-muted-foreground">
          Página <strong>{currentPage}</strong> de <strong>{totalPages || 1}</strong>
        </div>
      </CardFooter>

      <Dialog open={!!geoDialogCustomer} onOpenChange={(open) => { if (!open) closeGeoDialog(); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Geocercas del cliente</DialogTitle>
            <DialogDescription>
              {geoDialogCustomer ? `${geoDialogCustomer.customer_name} (${geoDialogCustomer.code_customer})` : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Sucursal</TableHead>
                    <TableHead>Activa</TableHead>
                    <TableHead>Geocerca</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {geoLoading ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin inline mr-2" />Cargando...</TableCell></TableRow>
                  ) : geoRows.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Este cliente no tiene geocercas.</TableCell></TableRow>
                  ) : geoRows.map((row) => (
                    <TableRow key={row.id_geocerca}>
                      <TableCell>{row.numero_geocerca}</TableCell>
                      <TableCell>{row.nombre_sucursal || '—'}</TableCell>
                      <TableCell>{row.activa ? 'Sí' : 'No'}</TableCell>
                      <TableCell>{row.geocerca ? 'Sí' : 'No'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => startEditGeo(row)} title="Editar"><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => deleteGeo(row)} title="Eliminar"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="rounded-md border p-4 space-y-4">
              <div className="font-medium">{editingGeo ? `Editar geocerca #${editingGeo.numero_geocerca}` : 'Nueva geocerca'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Nombre sucursal</Label>
                  <Input value={geoForm.nombre_sucursal} onChange={(e) => setGeoForm(f => ({ ...f, nombre_sucursal: e.target.value }))} placeholder="Ej: Sucursal Centro" />
                </div>
                <div className="space-y-2">
                  <Label>Número</Label>
                  <Input type="number" min={1} value={geoForm.numero_geocerca} onChange={(e) => setGeoForm(f => ({ ...f, numero_geocerca: Number(e.target.value) }))} />
                </div>
                <div className="space-y-2">
                  <Label>Activa</Label>
                  <div className="flex items-center h-10">
                    <Switch checked={geoForm.activa} onCheckedChange={(v) => setGeoForm(f => ({ ...f, activa: v }))} />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Coordenadas (lat, lon)</Label>
                <Textarea rows={2} value={geoForm.coordinates} onChange={(e) => setGeoForm(f => ({ ...f, coordinates: e.target.value }))} placeholder="Ej: 13.7115, -89.2238" />
                <p className="text-xs text-muted-foreground">Genera un polígono circular de 300m. Tiene prioridad sobre el WKT manual. Al guardar también actualiza la última ubicación conocida del cliente.</p>
              </div>
              <div className="space-y-2">
                <Label>Geocerca manual (WKT)</Label>
                <Textarea rows={3} value={geoForm.geocerca} onChange={(e) => setGeoForm(f => ({ ...f, geocerca: e.target.value }))} placeholder="Ej: SRID=4326;POLYGON((...))" />
                <p className="text-xs text-muted-foreground">Déjelo vacío si usó coordenadas o si no desea cambiar la geometría al editar.</p>
              </div>
              <div className="flex justify-end gap-2">
                {editingGeo && <Button type="button" variant="secondary" onClick={() => { setEditingGeo(null); resetGeoForm(); }}>Cancelar edición</Button>}
                <Button type="button" onClick={saveGeo} disabled={geoSaving}>
                  {geoSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingGeo ? 'Guardar cambios' : 'Agregar geocerca'}
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeGeoDialog}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
