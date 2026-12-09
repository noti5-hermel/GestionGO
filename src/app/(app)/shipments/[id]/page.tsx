'use client'

import { useState, useEffect, useRef, useMemo, useCallback, type ReactNode } from "react"
import { useParams, useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import * as xlsx from "xlsx"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { ArrowLeft, Pencil, Upload, Camera, X, FileText, Loader2, MapPin, Play, Square, ListOrdered, ArrowUp, ArrowDown, Search, PlusCircle, Trash2, GripVertical, Map as MapIcon, Check, Navigation } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import Image from "next/image"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { generateShipmentPDF } from "@/lib/generate-shipment-pdf"
import { optimizeOrderLocally } from "@/lib/route-chunks"
import { fetchGeocercasByCustomers, pickPrimaryGeocerca, pickPrimaryFoto, updatePrimaryGeocercaFoto } from "@/lib/geocerca"
import { PdfPreviewModal } from "@/components/pdf-preview-modal"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { AsyncCombobox } from "@/components/ui/async-combobox"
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
import { DndContext, DragEndEvent, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors, closestCenter } from "@dnd-kit/core"
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

/**
 * @file shipments/[id]/page.tsx
 * @description Página de detalle para un despacho con lógica de geocerca mejorada.
 */

const BUCKET_NAME = 'comprobante';
const BUCKET_UBICACION = 'sucursales';

const shipmentInvoiceEditSchema = z.object({
  comprobante: z.string().nullable().optional(),
  forma_pago: z.enum(["Efectivo", "Tarjeta", "Transferencia", "Cheque", "Quedan", "Firma", "Credito", "Devolucion"]),
  monto: z.coerce.number().min(0, "El monto debe ser un número positivo."),
  state: z.boolean(),
  fecha_entrega: z.string().optional().nullable(),
});

type ShipmentInvoiceEditValues = z.infer<typeof shipmentInvoiceEditSchema>;

const newInvoiceInShipmentSchema = z.object({
  id_factura: z.string().min(1, "El número de factura es requerido."),
  code_customer: z.string().min(1, "El código de cliente es requerido."),
  customer_name: z.string().min(1, "El nombre del cliente es requerido."),
  grand_total: z.coerce.number().min(0.01, "El total debe ser mayor a 0."),
  ruta: z.string().min(1, "La ruta es requerida."),
});

type NewInvoiceInShipmentValues = z.infer<typeof newInvoiceInShipmentSchema>;

type Shipment = {
  id_despacho: string
  id_ruta: string
  id_motorista: string
  id_auxiliar: string
  total_contado: number
  total_credito: number
  total_general: number
  fecha_despacho: string
  bodega: boolean
  reparto: boolean
  facturacion: boolean
  asist_admon: boolean
  cobros: boolean
  gerente_admon: boolean
  estado_recorrido: 'pendiente' | 'en_curso' | 'finalizado';
}

export type ShipmentInvoice = {
  id_fac_desp: number
  id_factura: string
  id_geocerca?: number | null
  code_customer: string
  comprobante: string
  forma_pago: "Efectivo" | "Tarjeta" | "Transferencia" | "Cheque" | "Quedan" | "Firma" | "Credito" | "Devolucion"
  monto: number
  state: boolean
  fecha_entrega: string | null;
  orden_visita: number | null;
  reference_number?: string | number
  customer_name?: string
  tax_type?: string
  net_to_pay: number
  geocerca?: any;
  foto_ubicacion?: string | null;
  nombre_sucursal?: string | null;
  numero_geocerca?: number | null;
}

type ShipmentInvoiceWithLocation = ShipmentInvoice & {
  _capturedLocation?: { latitude: number; longitude: number } | null;
}

type User = { id_user: string; name: string; id_rol: number; }
type Role = { id_ruta: string; ruta_desc: string }
const paymentMethods: ShipmentInvoice['forma_pago'][] = ["Efectivo", "Tarjeta", "Transferencia", "Cheque", "Quedan", "Firma", "Credito", "Devolucion"];
const BODEGA_LOCATION = { lat: 13.725410116705362, lng: -89.21911777270175 };

const withTimeout = <T,>(operation: PromiseLike<T>, timeoutMs: number, message: string): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
  });

  return Promise.race([Promise.resolve(operation), timeout]).finally(() => {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  });
};

const StatusBadge = ({ checked, text }: { checked: boolean, text: string }) => {
    return (
        <div className="flex items-center gap-2">
            <span className="font-medium">{text}:</span>
            <Badge variant={checked ? "default" : "outline"}>{checked ? "Completado" : "Pendiente"}</Badge>
        </div>
    )
}

export default function ShipmentDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { id } = params
  const { toast } = useToast()

  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [invoices, setInvoices] = useState<ShipmentInvoice[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [routes, setRoutes] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [isInvoiceDialogOpen, setIsInvoiceDialogOpen] = useState(false);
  const [editingShipmentInvoice, setEditingShipmentInvoice] = useState<ShipmentInvoiceWithLocation | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileUbicacion, setSelectedFileUbicacion] = useState<File | null>(null);
  const fileInputUbicacionRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [isUpdatingExcel, setIsUpdatingExcel] = useState(false);
  const [photoType, setPhotoType] = useState<'comprobante' | 'ubicacion'>('comprobante');
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState('');
  const [isCameraDialogOpen, setIsCameraDialogOpen] = useState(false);
  const [invoiceForCamera, setInvoiceForCamera] = useState<ShipmentInvoiceWithLocation | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfData, setPdfData] = useState<{ dataUri: string; fileName: string } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<Record<string, unknown> | null>(null);
  // Modo "Completar" del diálogo de factura: solo se edita la forma de pago.
  const [isCompletingInvoice, setIsCompletingInvoice] = useState(false);
  const [verifyingLocationInvoiceId, setVerifyingLocationInvoiceId] = useState<number | null>(null);
  const verifyingLocationInvoiceIdRef = useRef<number | null>(null);
  const [orderedRoute, setOrderedRoute] = useState<ShipmentInvoice[]>([]);
  const [isOrderDialogOpen, setIsOrderDialogOpen] = useState(false);
  const [isOptimizingRoute, setIsOptimizingRoute] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddInvoiceDialogOpen, setIsAddInvoiceDialogOpen] = useState(false);
  const [geocercasByCustomer, setGeocercasByCustomer] = useState<Record<string, any[]>>({});

  const form = useForm<ShipmentInvoiceEditValues>({
    resolver: zodResolver(shipmentInvoiceEditSchema),
    defaultValues: {
      comprobante: "",
      forma_pago: "Efectivo",
      monto: 0,
      state: false,
      fecha_entrega: null,
    },
  });

  const addInvoiceForm = useForm<NewInvoiceInShipmentValues>({
    resolver: zodResolver(newInvoiceInShipmentSchema),
    defaultValues: {
      id_factura: "",
      code_customer: "",
      customer_name: "",
      grand_total: 0,
      ruta: "",
    },
  });

  const fetchData = async () => {
    if (!id) return;
    setLoading(true)
    
    const [
      shipmentRes,
      usersRes,
      routesRes,
      shipmentInvoicesRes,
    ] = await Promise.all([
      supabase.from('despacho').select('*').eq('id_despacho', id).single(),
      supabase.from('usuario').select('id_user, name, id_rol'),
      supabase.from('rutas').select('id_ruta, ruta_desc'),
      supabase.from('facturacion_x_despacho').select('*, facturacion(code_customer)').eq('id_despacho', id),
    ]);

    if (shipmentRes.error) toast({ title: "Error", description: "No se pudo cargar el despacho.", variant: "destructive" })
    else setShipment(shipmentRes.data as Shipment)

    if (usersRes.error) toast({ title: "Error", description: "No se pudieron cargar los usuarios.", variant: "destructive" })
    else setUsers(usersRes.data as User[])

    if (routesRes.error) toast({ title: "Error", description: "No se pudieron cargar las rutas.", variant: "destructive" })
    else setRoutes(routesRes.data as Role[])
    
    if (shipmentInvoicesRes.error) {
      toast({ title: "Error", description: "No se pudieron cargar las facturas asociadas.", variant: "destructive" })
    } else {
       // @ts-ignore
      const shipmentInvoicesData = (shipmentInvoicesRes.data || []).map(si => ({...si, code_customer: si.facturacion.code_customer})) as ShipmentInvoice[];
      const invoiceIds = shipmentInvoicesData.map(inv => inv.id_factura)

      if (invoiceIds.length > 0) {
          const { data: invoicesData, error: invoicesError } = await supabase.from('facturacion').select('id_factura, reference_number, code_customer, customer_name, net_to_pay').in('id_factura', invoiceIds)
          if (invoicesError) {
              toast({ title: "Error", description: "No se pudieron cargar los datos de facturas.", variant: "destructive" });
          } else {
              const customerCodes = (invoicesData || []).map(inv => inv.code_customer)
              const [{ data: customersData, error: customersError }, geocercasMap] = await Promise.all([
                supabase.from('customer').select('code_customer, id_impuesto').in('code_customer', customerCodes),
                fetchGeocercasByCustomers(supabase as any, customerCodes),
              ]);
              if (customersError) {
                  toast({ title: "Error", description: "No se pudieron cargar los datos de clientes.", variant: "destructive" });
              } else {
                  const taxIds = (customersData || []).map(c => c.id_impuesto)
                  const { data: taxesData, error: taxesError } = await supabase.from('tipo_impuesto').select('id_impuesto, impt_desc').in('id_impuesto', taxIds)
                  if (taxesError) {
                      toast({ title: "Error", description: "No se pudieron cargar los tipos de impuesto.", variant: "destructive" });
                  } else {
                      const taxMap = new Map((taxesData || []).map(t => [t.id_impuesto, t.impt_desc]))
                      const geocercaById = new Map<number, any>();
                      const geoByCustomer: Record<string, any[]> = {};
                      geocercasMap.forEach((entry, code) => {
                        geoByCustomer[code] = entry.all || [];
                        (entry.all || []).forEach((g: any) => geocercaById.set(g.id_geocerca, g));
                      });
                      // Incluir geocercas asignadas aunque no estén activas/primarias en el set.
                      const assignedIds = Array.from(new Set((shipmentInvoicesData || []).map((si: any) => si.id_geocerca).filter((v: any) => v != null)));
                      const missingIds = assignedIds.filter((id: any) => !geocercaById.has(Number(id)));
                      if (missingIds.length > 0) {
                        const { data: extra } = await supabase.from('geocerca').select('id_geocerca, code_customer, nombre_sucursal, foto_sucursal, numero_geocerca, geocerca, activa').in('id_geocerca', missingIds);
                        (extra || []).forEach((g: any) => geocercaById.set(g.id_geocerca, g));
                      }
                      setGeocercasByCustomer(geoByCustomer);

                      const customerMap = new Map((customersData || []).map(c => {
                        const geoEntry = geocercasMap.get(c.code_customer);
                        return [c.code_customer, {
                          tax: taxMap.get(c.id_impuesto),
                          geofence: pickPrimaryGeocerca(geoEntry),
                          foto_ubicacion: pickPrimaryFoto(geoEntry),
                          primaryGeoId: geoEntry?.primary?.id_geocerca ?? null,
                          primaryNombre: geoEntry?.primary?.nombre_sucursal ?? null,
                          primaryNumero: geoEntry?.primary?.numero_geocerca ?? null,
                        }];
                      }));

                      const invoiceInfoMap = new Map((invoicesData || []).map(i => [i.id_factura, {
                        reference_number: i.reference_number,
                        code_customer: i.code_customer,
                        customer_name: i.customer_name,
                        net_to_pay: i.net_to_pay,
                      }]));

                      const enrichedInvoices = shipmentInvoicesData.map(si => {
                        const invoiceInfo = invoiceInfoMap.get(si.id_factura);
                        const customerInfo = customerMap.get(invoiceInfo?.code_customer || '');
                        const assignedGeo = si.id_geocerca ? geocercaById.get(Number(si.id_geocerca)) : null;
                        const geo = assignedGeo || null;
                        const normalizedState: boolean = si.state === true;
                        return {
                          ...si,
                          state: normalizedState,
                          reference_number: invoiceInfo?.reference_number,
                          code_customer: invoiceInfo?.code_customer,
                          customer_name: invoiceInfo?.customer_name,
                          net_to_pay: invoiceInfo?.net_to_pay ?? 0,
                          tax_type: customerInfo?.tax,
                          geocerca: geo?.geocerca ?? customerInfo?.geofence,
                          foto_ubicacion: geo?.foto_sucursal ?? customerInfo?.foto_ubicacion,
                          id_geocerca: si.id_geocerca ?? null,
                          nombre_sucursal: geo?.nombre_sucursal ?? (si.id_geocerca ? null : (customerInfo?.primaryNombre ?? null)),
                          numero_geocerca: geo?.numero_geocerca ?? (si.id_geocerca ? null : (customerInfo?.primaryNumero ?? null)),
                        }
                      });
                      setInvoices(enrichedInvoices);
                  }
              }
          }
      } else {
        setInvoices([])
      }
    }
    setLoading(false)
  }
  
  useEffect(() => {
    try {
      const userSession = localStorage.getItem('user-session');
      if (userSession) setCurrentUser(JSON.parse(userSession));
    } catch (error) {
      console.error("Failed to parse user session", error);
    }
  }, []);

  useEffect(() => {
    fetchData()
  }, [id])
  
  useEffect(() => {
    if (editingShipmentInvoice) {
        const montoPredeterminado = editingShipmentInvoice.monto > 0 
          ? editingShipmentInvoice.monto 
          : (editingShipmentInvoice.net_to_pay ?? 0);
        form.reset({
            comprobante: editingShipmentInvoice.comprobante,
            forma_pago: editingShipmentInvoice.forma_pago,
            monto: montoPredeterminado,
            state: editingShipmentInvoice.state,
            fecha_entrega: editingShipmentInvoice.fecha_entrega ? new Date(editingShipmentInvoice.fecha_entrega).toISOString().split('T')[0] : null
        });
    }
    setSelectedFile(null);
    setSelectedFileUbicacion(null);
  }, [editingShipmentInvoice, form]);

  useEffect(() => {
    const getCameraPermission = async () => {
      if (!isCameraDialogOpen) return;
      setHasCameraPermission(false);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (videoRef.current) videoRef.current.srcObject = stream;
        setHasCameraPermission(true);
      } catch (error) {
        console.error('Error accessing camera:', error);
        toast({ variant: 'destructive', title: 'Acceso a la cámara denegado' });
        closeCameraDialog();
      }
    };
    getCameraPermission();
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }
  }, [isCameraDialogOpen]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleFileChangeUbicacion = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFileUbicacion(file);
    }
  };

  const handleEditInvoice = (invoice: ShipmentInvoice) => {
    handleGeofenceProtectedAction(invoice, (inv, location) => {
        setIsCompletingInvoice(false);
        setEditingShipmentInvoice({ ...inv, _capturedLocation: location });
        setIsInvoiceDialogOpen(true);
    });
  };

  // "Completar": el motorista/auxiliar solo registra la forma de pago.
  // El monto se precarga (esperado si aún no hay monto) y el estado queda en completado.
  const handleCompleteInvoice = (invoice: ShipmentInvoice) => {
    handleGeofenceProtectedAction(invoice, (inv, location) => {
        const montoCargado = (inv.monto ?? 0) > 0 ? inv.monto : (inv.net_to_pay ?? 0);
        setIsCompletingInvoice(true);
        setEditingShipmentInvoice({ ...inv, monto: montoCargado, state: true, _capturedLocation: location });
        setIsInvoiceDialogOpen(true);
    });
  };

  const uploadComprobante = async (): Promise<string | undefined> => {
    if (selectedFile && editingShipmentInvoice?.comprobante) {
        const oldFileName = editingShipmentInvoice.comprobante.split('/').pop();
        if (oldFileName) await supabase.storage.from(BUCKET_NAME).remove([oldFileName]);
    }
    if (!selectedFile) return editingShipmentInvoice?.comprobante;
    setLoading(true);
    const fileName = `${Date.now()}-${selectedFile.name}`;
    const { error } = await supabase.storage.from(BUCKET_NAME).upload(fileName, fileInputRef.current?.files?.[0]!, { cacheControl: '3600', upsert: false });
    setLoading(false);
    if (error) {
      toast({ title: "Error al subir imagen", description: error.message, variant: "destructive" });
      return undefined;
    }
    const { data: { publicUrl } } = supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName);
    return publicUrl;
  };

  const uploadFotoUbicacion = async (): Promise<string | undefined> => {
    if (selectedFileUbicacion && editingShipmentInvoice?.foto_ubicacion) {
        const oldFileName = editingShipmentInvoice.foto_ubicacion.split('/').pop();
        if (oldFileName) await supabase.storage.from(BUCKET_UBICACION).remove([oldFileName]);
    }
    if (!selectedFileUbicacion) return editingShipmentInvoice?.foto_ubicacion ?? undefined;
    setLoading(true);
    const fileName = `UBIC-${editingShipmentInvoice?.id_factura}-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET_UBICACION).upload(fileName, selectedFileUbicacion, { cacheControl: '3600', upsert: false });
    setLoading(false);
    if (error) {
      toast({ title: "Error al subir foto de ubicación", description: error.message, variant: "destructive" });
      return undefined;
    }
    const { data: { publicUrl } } = supabase.storage.from(BUCKET_UBICACION).getPublicUrl(fileName);
    return publicUrl;
  };

  const recalculateAndSaveShipmentTotals = async (shipmentId: string) => {
    const { data: shipmentInvoicesData, error: shipmentInvoicesError } = await supabase
      .from('facturacion_x_despacho')
      .select('monto, facturacion(net_to_pay, code_customer, customer(id_impuesto, tipo_impuesto(impt_desc)))')
      .eq('id_despacho', shipmentId);
  
    if (shipmentInvoicesError) return;
  
    let totalContado = 0;
    let totalCredito = 0;
    let totalGeneral = 0;
  
    shipmentInvoicesData.forEach(inv => {
      // @ts-ignore
      const taxDesc = inv.facturacion?.customer?.tipo_impuesto?.impt_desc;
      if (taxDesc === 'Consumidor Final') totalContado += inv.monto || 0;
      else if (taxDesc === 'Crédito Fiscal') totalCredito += inv.monto || 0;
      // @ts-ignore
      totalGeneral += inv.facturacion?.net_to_pay || 0;
    });
  
    await supabase.from('despacho').update({ total_contado: totalContado, total_credito: totalCredito, total_general: totalGeneral }).eq('id_despacho', shipmentId);
  };
const handleUpdateInvoice = async (values: ShipmentInvoiceEditValues) => {
    if (!editingShipmentInvoice) return; 
    
    setLoading(true);

    try {
      // 1. Intentar subir comprobante si existe
      const imageUrl = await uploadComprobante();
      if (selectedFile && !imageUrl) {
        toast({ title: "Error", description: "No se pudo subir el comprobante.", variant: "destructive" });
        return; // Detenemos solo si el usuario seleccionó archivo y falló la subida
      }

      // 2. Intentar subir foto de ubicación si existe
      const ubicacionUrl = await uploadFotoUbicacion();
      if (selectedFileUbicacion && !ubicacionUrl) {
        toast({ title: "Error", description: "No se pudo subir la foto de ubicación.", variant: "destructive" });
        return;
      }

      const isCompleted = values.state || !!imageUrl || values.monto > 0;

      const dataToUpdate: any = { 
          comprobante: imageUrl ?? editingShipmentInvoice.comprobante, 
          forma_pago: values.forma_pago, 
          monto: values.monto, 
          state: isCompleted 
      };

      if (selectedFile) {
          dataToUpdate.fecha_entrega = new Date().toISOString();
          if (editingShipmentInvoice._capturedLocation) {
              const { latitude, longitude } = editingShipmentInvoice._capturedLocation;
              await supabase.from('customer').update({ last_known_location: `POINT(${longitude} ${latitude})` }).eq('code_customer', editingShipmentInvoice.code_customer);
          }
      }

      if (ubicacionUrl) {
          await updatePrimaryGeocercaFoto(supabase as any, editingShipmentInvoice.code_customer, ubicacionUrl);
      }

      // 3. Actualizar la base de datos
      const { error } = await supabase
        .from('facturacion_x_despacho')
        .update(dataToUpdate)
        .eq('id_fac_desp', editingShipmentInvoice.id_fac_desp);

      if (error) {
        console.error("Error de Supabase al actualizar:", error);
        toast({ title: "Error al actualizar", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Éxito", description: "Factura actualizada correctamente." });
        if (shipment) await recalculateAndSaveShipmentTotals(shipment.id_despacho);
        await fetchData();
        closeInvoiceDialog();
      }
    } catch (err: any) {
      console.error("Error inesperado en handleUpdateInvoice:", err);
      toast({ title: "Error", description: "Ocurrió un error inesperado al guardar.", variant: "destructive" });
    } finally { 
      setLoading(false); // <-- Garantiza que el botón se reactive pase lo que pase
    }
  };

  const handleCreateAndAssignInvoice = async (values: NewInvoiceInShipmentValues) => {
    if (!shipment) return;
    setLoading(true);
    try {
      const { data: customer, error: customerError } = await supabase.from('customer').select('id_term').eq('code_customer', values.code_customer).single();
      if (customerError) throw new Error("No se pudo obtener detalles del cliente.");
      const { data: term } = await supabase.from('terminos_pago').select('term_desc').eq('id_term', customer.id_term).single();
      const termDesc = term?.term_desc || "N/A";

      const { error: insertInvoiceError } = await supabase.from('facturacion').insert({
        id_factura: values.id_factura,
        reference_number: values.id_factura,
        code_customer: values.code_customer,
        customer_name: values.customer_name,
        tax_id_number: '0',
        subtotal: values.grand_total,
        total_sale: 0,
        grand_total: values.grand_total,
        payment: 0,
        net_to_pay: values.grand_total,
        term_description: termDesc,
        fecha: new Date().toISOString().split('T')[0],
        fecha_import: new Date().toISOString(),
        state: false,
        ruta: values.ruta,
      });

      if (insertInvoiceError) throw new Error(`Error al crear factura: ${insertInvoiceError.message}`);

      // Si el despacho ya tiene un orden completo, la nueva factura se agrega al
      // final sin recurrir a Google. Si no, queda sin orden y se optimizará luego.
      const existingOrders = invoices
        .map(inv => inv.orden_visita)
        .filter((n): n is number => typeof n === 'number');
      const allOrdered = invoices.length > 0 && existingOrders.length === invoices.length;
      const nextOrdenVisita = allOrdered ? Math.max(...existingOrders) + 1 : null;

      const autoGeoId = (geocercasByCustomer[values.code_customer] || [])[0]?.id_geocerca ?? null;
      const { error: assignError } = await supabase.from('facturacion_x_despacho').insert({
        id_despacho: parseInt(shipment.id_despacho, 10),
        id_factura: values.id_factura,
        id_geocerca: autoGeoId,
        monto: 0,
        state: false,
        forma_pago: 'Efectivo',
        ...(nextOrdenVisita !== null ? { orden_visita: nextOrdenVisita } : {}),
      });

      if (assignError) throw new Error(`Error al asignar factura: ${assignError.message}`);

      toast({ title: "Éxito", description: "Factura creada y asignada correctamente." });
      await recalculateAndSaveShipmentTotals(shipment.id_despacho);
      fetchData();
      setIsAddInvoiceDialogOpen(false);
      addInvoiceForm.reset();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveInvoiceFromShipment = async (idFacDesp: number) => {
    setLoading(true);
    const { error } = await supabase.from('facturacion_x_despacho').delete().eq('id_fac_desp', idFacDesp);
    if (error) {
        toast({ title: "Error", description: "No se pudo eliminar la factura del despacho.", variant: "destructive" });
    } else {
        toast({ title: "Factura eliminada", description: "La factura ha sido desvinculada de este despacho." });
        if (shipment) await recalculateAndSaveShipmentTotals(shipment.id_despacho);
        fetchData();
    }
    setLoading(false);
  };

  const saveCapturedPhoto = async () => {
    if (!capturedImage || !invoiceForCamera) return;
    setLoading(true);

    const bucketName = photoType === 'comprobante' ? BUCKET_NAME : BUCKET_UBICACION;
    const fieldName = photoType === 'comprobante' ? 'comprobante' : 'foto_ubicacion';
    const prefix = photoType === 'comprobante' ? 'PAGO' : 'UBIC';
    const oldUrl = photoType === 'comprobante' ? invoiceForCamera.comprobante : invoiceForCamera.foto_ubicacion;

    if (oldUrl) {
        const oldFileName = oldUrl.split('/').pop();
        if (oldFileName) await supabase.storage.from(bucketName).remove([oldFileName]);
    }
    const response = await fetch(capturedImage);
    const blob = await response.blob();
    const fileName = `${prefix}-${invoiceForCamera.id_factura}-${Date.now()}.jpg`;
    const file = new File([blob], fileName, { type: 'image/jpeg' });
    const { error: uploadError } = await supabase.storage.from(bucketName).upload(fileName, file, { upsert: false });
    if (uploadError) {
      setLoading(false);
      toast({ title: "Error al subir imagen", description: uploadError.message, variant: "destructive" });
      return;
    }
    const { data: { publicUrl } } = supabase.storage.from(bucketName).getPublicUrl(fileName);
    
    const isCompleted = photoType === 'comprobante' || invoiceForCamera.state || (!!publicUrl && invoiceForCamera.monto > 0);

    let dbError = null;
    if (photoType === 'comprobante') {
      const dataToUpdate: any = { 
          comprobante: publicUrl,
          state: isCompleted,
          fecha_entrega: new Date().toISOString()
      };
      const { error } = await supabase.from('facturacion_x_despacho').update(dataToUpdate).eq('id_fac_desp', invoiceForCamera.id_fac_desp);
      dbError = error;
      if (invoiceForCamera._capturedLocation) {
        const { latitude, longitude } = invoiceForCamera._capturedLocation;
        await supabase.from('customer').update({ last_known_location: `POINT(${longitude} ${latitude})` }).eq('code_customer', invoiceForCamera.code_customer);
      }
    } else {
      const { error } = await updatePrimaryGeocercaFoto(supabase as any, invoiceForCamera.code_customer, publicUrl);
      dbError = error;
    }
    setLoading(false);
    if (dbError) toast({ title: "Error al guardar", variant: "destructive" });
    else {
      toast({ title: "Éxito" });
      if (shipment) await recalculateAndSaveShipmentTotals(shipment.id_despacho);
      fetchData();
      closeCameraDialog();
    }
  };
  
  const handleGeofenceProtectedAction = (invoice: ShipmentInvoice, onSuccess: (invoice: ShipmentInvoice, location: { latitude: number; longitude: number } | null) => void) => {
    const role = typeof currentUser?.role === 'string' ? currentUser.role.trim().toLowerCase() : '';
    const isRestrictedRole = role.includes('motorista') || role.includes('auxiliar') || role.includes('reparto');
    const isAdmin = role.includes('admin');

    if (!role || role === 'sin rol') {
      toast({
        title: "Rol no identificado",
        description: "No se pudo validar el rol. Se permitirá continuar sin verificación geográfica; revise su sesión.",
        variant: "destructive",
      });
    }

    if (!isRestrictedRole || isAdmin) {
      onSuccess(invoice, null);
      return;
    }

    if (verifyingLocationInvoiceIdRef.current !== null) {
      toast({ title: "Verificación en curso", description: "Espere a que termine la verificación de ubicación actual." });
      return;
    }

    verifyingLocationInvoiceIdRef.current = invoice.id_fac_desp;
    setVerifyingLocationInvoiceId(invoice.id_fac_desp);
    const geoOptions: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    };

    void (async () => {
      try {
        if (!navigator.geolocation) {
          throw new Error('GEOLOCATION_UNAVAILABLE');
        }

        const position = await withTimeout(
          new Promise<GeolocationPosition>((resolve, reject) => {
            try {
              navigator.geolocation.getCurrentPosition(resolve, reject, geoOptions);
            } catch (error) {
              reject(error);
            }
          }),
          20000,
          'GEOLOCATION_TIMEOUT',
        );
        const { latitude, longitude, accuracy } = position.coords;

        if (accuracy > 150) {
          toast({
            title: "Señal GPS débil",
            description: `Precisión baja (${Math.round(accuracy)}m). Intente moverse a un lugar más despejado.`,
            variant: "destructive",
          });
        }

        if (invoice.geocerca) {
          const { data, error } = await withTimeout(
            supabase.rpc('is_user_in_client_geofence', {
              user_latitude: latitude,
              user_longitude: longitude,
              p_code_customer: invoice.code_customer,
            }),
            15000,
            'GEOFENCE_TIMEOUT',
          );

          if (error) {
            toast({ title: "Error de servidor", description: "No se pudo verificar la ubicación.", variant: "destructive" });
          } else if (data === true) {
            onSuccess(invoice, null);
          } else {
            toast({
              title: "Fuera de rango",
              description: `Ubicación no coincide con el cliente. (Precisión actual: ${Math.round(accuracy)}m)`,
              variant: "destructive",
            });
          }
        } else {
          onSuccess(invoice, { latitude, longitude });
        }
      } catch (error) {
        console.error("No se pudo completar la verificación de ubicación", error);
        let description = "No se pudo verificar la ubicación. La acción protegida no se realizó.";
        if (error instanceof Error && error.message === 'GEOLOCATION_UNAVAILABLE') {
          description = "Este navegador no permite acceder al GPS. Active la ubicación o pruebe otro navegador.";
        } else if (error instanceof Error && error.message === 'GEOLOCATION_TIMEOUT') {
          description = "El GPS no respondió a tiempo. Revise los permisos y vuelva a intentarlo.";
        } else if (error instanceof Error && error.message === 'GEOFENCE_TIMEOUT') {
          description = "La verificación de geocerca tardó demasiado. Intente nuevamente.";
        } else if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'number') {
          if (error.code === 1) description = "Active el GPS y permita el acceso en el navegador.";
          else if (error.code === 2) description = "Señal de GPS no disponible. Salga a un lugar abierto.";
          else if (error.code === 3) description = "Tiempo de espera agotado al obtener GPS. Revise los permisos y vuelva a intentarlo.";
        }

        toast({ title: "Error de ubicación", description, variant: "destructive" });
      } finally {
        if (verifyingLocationInvoiceIdRef.current === invoice.id_fac_desp) {
          verifyingLocationInvoiceIdRef.current = null;
          setVerifyingLocationInvoiceId(null);
        }
      }
    })();
  };
  
  const parseGeofenceCentroid = (geofenceData: any): { lat: string; lng: string } | null => {
    if (!geofenceData) return null;
    let allPoints: { lng: number; lat: number }[] = [];
    const getPointsFromPolygonString = (polygonString: string): { lng: number; lat: number }[] => {
        const coordsMatch = polygonString.match(/\(\((.*)\)\)/);
        if (!coordsMatch || !coordsMatch[1]) return [];
        return coordsMatch[1].split(',').map(pair => {
            const [lng, lat] = pair.trim().split(' ').map(Number);
            return { lng, lat };
        }).filter(p => !isNaN(p.lng) && !isNaN(p.lat));
    };
    if (typeof geofenceData === 'object' && geofenceData.type === 'Polygon') {
        allPoints = geofenceData.coordinates[0].map((p: number[]) => ({ lng: p[0], lat: p[1] })).filter((p: { lng: number; lat: number }) => !isNaN(p.lng) && !isNaN(p.lat));
    } else if (typeof geofenceData === 'string') {
        const wktString = geofenceData.toUpperCase();
        if (wktString.startsWith('GEOMETRYCOLLECTION')) {
            const polygonStrings = geofenceData.match(/POLYGON\s*\(\(.*?\)\)/gi) || [];
            polygonStrings.forEach(polyStr => allPoints.push(...getPointsFromPolygonString(polyStr)));
        } else if (wktString.startsWith('POLYGON')) allPoints = getPointsFromPolygonString(geofenceData);
    }
    if (allPoints.length === 0) return null;
    const centroid = allPoints.reduce((acc, point) => ({ lng: acc.lng + point.lng, lat: acc.lat + point.lat }), { lng: 0, lat: 0 });
    return { lng: String(centroid.lng / allPoints.length), lat: String(centroid.lat / allPoints.length) };
  };

  /** Máximo de paradas intermedias que acepta la Routes API en una solicitud. */
  const MAX_ROUTE_WAYPOINTS = 25;

  /**
   * Asigna un número de visita a las facturas que todavía no lo tienen,
   * continuando después del último orden existente. No llama a Google.
   */
  const appendInvoicesToOrder = async (
    pending: ShipmentInvoice[],
    startIndex: number,
  ): Promise<ShipmentInvoice[]> => {
    if (pending.length === 0) return [];
    const updates = pending.map((invoice, i) => ({ invoice, orden: startIndex + i + 1 }));
    await Promise.all(
      updates.map(({ invoice, orden }) =>
        supabase
          .from('facturacion_x_despacho')
          .update({ orden_visita: orden })
          .eq('id_fac_desp', invoice.id_fac_desp),
      ),
    );
    return updates.map(({ invoice, orden }) => ({ ...invoice, orden_visita: orden }));
  };

  /**
   * Persiste el orden de visita de las facturas y devuelve la lista ordenada.
   * Las facturas sin geocerca (o no incluidas) quedan al final.
   */
  const persistVisitOrder = async (
    invoiceList: ShipmentInvoice[],
    ordered: ShipmentInvoice[],
  ): Promise<ShipmentInvoice[]> => {
    const orderedIds = new Set(ordered.map(inv => inv.id_fac_desp));
    const rest = invoiceList.filter(inv => !orderedIds.has(inv.id_fac_desp));
    const finalList = [...ordered, ...rest];

    await Promise.all(
      finalList.map((invoice, i) =>
        supabase
          .from('facturacion_x_despacho')
          .update({ orden_visita: i + 1 })
          .eq('id_fac_desp', invoice.id_fac_desp),
      ),
    );
    return finalList.map((invoice, i) => ({ ...invoice, orden_visita: i + 1 }));
  };

  /**
   * Optimiza el recorrido y persiste el orden resultante.
   * - 25 paradas o menos: Google Routes (una sola llamada).
   * - Más de 25: heurística local, sin costo y sin límite de paradas.
   */
  const optimizeAndSaveOrder = async (invoiceList: ShipmentInvoice[]): Promise<ShipmentInvoice[]> => {
    const waypointsWithCentroids = invoiceList.map(invoice => {
      const centroid = parseGeofenceCentroid(invoice.geocerca);
      return centroid ? { invoice, centroid } : null;
    }).filter((c): c is { invoice: ShipmentInvoice; centroid: { lat: string; lng: string } } => c !== null);

    if (waypointsWithCentroids.length === 0) return invoiceList;

    // Google no puede optimizar más de 25 paradas intermedias en una sola
    // solicitud, así que a partir de ahí se ordena localmente (gratis).
    if (waypointsWithCentroids.length > MAX_ROUTE_WAYPOINTS) {
      const points: [number, number][] = waypointsWithCentroids.map(w => [
        Number(w.centroid.lat),
        Number(w.centroid.lng),
      ]);
      const localOrder = optimizeOrderLocally(points, [BODEGA_LOCATION.lat, BODEGA_LOCATION.lng]);
      const ordered = localOrder.map(index => waypointsWithCentroids[index].invoice);
      return persistVisitOrder(invoiceList, ordered);
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) return invoiceList;

    const toApiLatLng = (latLng: { lat: number | string; lng: number | string }) => ({ location: { latLng: { latitude: Number(latLng.lat), longitude: Number(latLng.lng) } } });
    const requestBody = { travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE", origin: toApiLatLng(BODEGA_LOCATION), destination: toApiLatLng(BODEGA_LOCATION), intermediates: waypointsWithCentroids.map(w => toApiLatLng(w.centroid)), optimizeWaypointOrder: true };

    setIsOptimizingRoute(true);
    try {
      const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", { method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "routes.optimizedIntermediateWaypointIndex" }, body: JSON.stringify(requestBody) });
      if (!response.ok) {
        console.warn('[shipments] No se pudo optimizar la ruta:', response.status, await response.text().catch(() => ''));
        return invoiceList;
      }
      const data = await response.json();
      const waypointOrder: number[] = data.routes?.[0]?.optimizedIntermediateWaypointIndex || [];
      const ordered = waypointOrder
        .map(index => waypointsWithCentroids[index]?.invoice)
        .filter((inv): inv is ShipmentInvoice => Boolean(inv));
      if (ordered.length === 0) return invoiceList;

      return await persistVisitOrder(invoiceList, ordered);
    } catch (error) {
      console.warn('[shipments] Error al optimizar la ruta:', error);
      return invoiceList;
    } finally {
      setIsOptimizingRoute(false);
    }
  };

  /**
   * Sincroniza el orden recién persistido con el estado local, para que un
   * segundo clic no vuelva a disparar la llamada a Google.
   */
  const applyOrderToState = (ordered: ShipmentInvoice[]) => {
    // La fila ficticia de la bodega (id -1) no existe en la tabla.
    const real = ordered.filter(invoice => invoice.id_fac_desp !== -1);
    const orderById = new Map(real.map((invoice, i) => [invoice.id_fac_desp, i + 1]));
    setInvoices(prev =>
      prev.map(invoice => {
        const orden = orderById.get(invoice.id_fac_desp);
        return orden === undefined ? invoice : { ...invoice, orden_visita: orden };
      }),
    );
  };

  /**
   * Devuelve el orden de visita del despacho.
   * - Si todas las facturas ya tienen orden: 0 llamadas a Google.
   * - Si hay un orden parcial: las nuevas se agregan al final, 0 llamadas.
   * - Si no hay ningún orden: se optimiza una única vez con Google.
   */
  const getVisitOrder = async (): Promise<ShipmentInvoice[]> => {
    const withOrder = invoices
      .filter(inv => typeof inv.orden_visita === 'number')
      .sort((a, b) => (a.orden_visita as number) - (b.orden_visita as number));
    const pending = invoices.filter(inv => typeof inv.orden_visita !== 'number');

    const bodega = { customer_name: 'Bodega (Partida)', id_fac_desp: -1 } as ShipmentInvoice;

    if (pending.length === 0) {
      if (withOrder.length === 0) return [];
      return [bodega, ...withOrder];
    }

    if (withOrder.length > 0) {
      const appended = await appendInvoicesToOrder(pending, withOrder.length);
      const result = [bodega, ...withOrder, ...appended];
      applyOrderToState(result);
      return result;
    }

    const optimized = await optimizeAndSaveOrder(pending);
    if (optimized.length === 0) return [];
    const result = [bodega, ...optimized];
    applyOrderToState(result);
    return result;
  };

  const handleChangeGeocerca = async (invoice: ShipmentInvoice, newId: string) => {
    const id_geocerca = newId === '' ? null : Number(newId);
    const { error } = await supabase.from('facturacion_x_despacho').update({ id_geocerca }).eq('id_fac_desp', invoice.id_fac_desp);
    if (error) {
      toast({ title: 'Error al cambiar sucursal', description: error.message, variant: 'destructive' });
      return;
    }
    const options = geocercasByCustomer[invoice.code_customer] || [];
    const selected = options.find((g: any) => g.id_geocerca === id_geocerca);
    const primary = options[0] || null; // ya viene ordenada por numero_geocerca asc
    const effective = selected || (id_geocerca === null ? primary : null);
    setInvoices(prev => prev.map(inv => inv.id_fac_desp === invoice.id_fac_desp ? {
      ...inv,
      id_geocerca,
      nombre_sucursal: effective?.nombre_sucursal ?? null,
      numero_geocerca: effective?.numero_geocerca ?? null,
      geocerca: effective?.geocerca ?? inv.geocerca,
      foto_ubicacion: effective?.foto_sucursal ?? inv.foto_ubicacion,
    } : inv));
    toast({ title: 'Sucursal actualizada' });
  };

  /**
   * Abre la ubicación de una factura en Waze (una parada a la vez).
   * Usa el centroide de la geocerca, el mismo criterio que el resto de la app.
   */
  const handleOpenInWaze = (invoice: ShipmentInvoice) => {
    const centroid = parseGeofenceCentroid(invoice.geocerca);
    if (!centroid) {
      toast({
        title: 'Sin ubicación',
        description: `La factura ${invoice.reference_number || invoice.id_factura} no tiene geocerca registrada.`,
        variant: 'destructive',
      });
      return;
    }
    window.open(
      `https://waze.com/ul?ll=${centroid.lat},${centroid.lng}&navigate=yes`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const handleExportRouteToMaps = async () => {
    const orderedInvoices = await getVisitOrder();
    if (orderedInvoices.length <= 1) return;
    const waypoints = orderedInvoices.slice(1).map(invoice => {
        const centroid = parseGeofenceCentroid(invoice.geocerca);
        return centroid ? `${centroid.lat},${centroid.lng}` : null;
    }).filter(Boolean) as string[];
    if (waypoints.length === 0) return;
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${BODEGA_LOCATION.lat},${BODEGA_LOCATION.lng}&destination=${waypoints[waypoints.length - 1]}${waypoints.length > 1 ? `&waypoints=${waypoints.slice(0, -1).join('|')}` : ''}`;
    window.open(googleMapsUrl, '_blank');
  };

  const handleShowVisitOrder = async () => {
      const orderedInvoices = await getVisitOrder();
      if (orderedInvoices.length > 0) { setOrderedRoute(orderedInvoices); setIsOrderDialogOpen(true); }
  };

  const toggleShipmentState = async (newState: 'en_curso' | 'finalizado') => {
      if (!shipment) return;
      setLoading(true);
      if (newState === 'en_curso') {
        const { data: activeShipments } = await supabase.from('despacho').select('id_despacho').eq('id_motorista', shipment.id_motorista).eq('estado_recorrido', 'en_curso').neq('id_despacho', shipment.id_despacho);
        if (activeShipments && activeShipments.length > 0) {
          setLoading(false);
          toast({ title: "Acción no permitida", description: `Ya tiene un recorrido activo (#${activeShipments[0].id_despacho}).`, variant: "destructive" });
          return;
        }
      }
      const { error } = await supabase.from('despacho').update({ estado_recorrido: newState }).eq('id_despacho', shipment.id_despacho);
      setLoading(false);
      if (!error) {
          if (newState === 'en_curso') localStorage.setItem('active_shipment_id', shipment.id_despacho);
          else localStorage.removeItem('active_shipment_id');
          fetchData(); 
      }
  };

  const handleReorder = async (invoiceId: number, direction: 'up' | 'down') => {
        const currentIndex = sortedInvoices.findIndex(inv => inv.id_fac_desp === invoiceId);
        if (currentIndex === -1) return;
        const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
        if (targetIndex < 0 || targetIndex >= sortedInvoices.length) return;
        const invoiceA = sortedInvoices[currentIndex];
        const invoiceB = sortedInvoices[targetIndex];
        const orderA = invoiceA.orden_visita ?? currentIndex;
        const orderB = invoiceB.orden_visita ?? targetIndex;
        setLoading(true);
        const { error: errorA } = await supabase.from('facturacion_x_despacho').update({ orden_visita: orderB }).eq('id_fac_desp', invoiceA.id_fac_desp);
        const { error: errorB } = await supabase.from('facturacion_x_despacho').update({ orden_visita: orderA }).eq('id_fac_desp', invoiceB.id_fac_desp);
        setLoading(false);
        if (!errorA && !errorB) fetchData();
    };

  /**
   * Clave del grupo visual de una factura. La tabla agrupa por estado de pago y geocerca,
   * por lo que el arrastre solo se permite entre facturas del mismo grupo.
   */
  const getInvoiceGroupKey = (invoice: ShipmentInvoice) =>
    `${invoice.state ? 'pagada' : 'pendiente'}-${invoice.geocerca ? 'con-geocerca' : 'sin-geocerca'}`;

  /**
   * Reordena al soltar una fila (arrastrar y soltar) y persiste el nuevo orden en 'orden_visita'.
   * Solo permite mover dentro del mismo grupo (estado/geocerca) para que la fila no "salte".
   */
  const handleInvoiceDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const fullList = sortedInvoices;
    const oldIndex = fullList.findIndex(inv => inv.id_fac_desp === active.id);
    const newIndex = fullList.findIndex(inv => inv.id_fac_desp === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    if (getInvoiceGroupKey(fullList[oldIndex]) !== getInvoiceGroupKey(fullList[newIndex])) {
      toast({
        title: "Movimiento no permitido",
        description: "Solo puede reordenar facturas dentro del mismo grupo (mismo estado de pago y geocerca).",
        variant: "destructive",
      });
      return;
    }

    const reordered = [...fullList];
    const [movedInvoice] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, movedInvoice);

    const changes = reordered
      .map((inv, index) => ({ id_fac_desp: inv.id_fac_desp, orden_visita: index + 1, previous: inv.orden_visita }))
      .filter(row => row.orden_visita !== row.previous);

    if (changes.length === 0) return;

    setLoading(true);
    const results = await Promise.all(
      changes.map(row =>
        supabase.from('facturacion_x_despacho').update({ orden_visita: row.orden_visita }).eq('id_fac_desp', row.id_fac_desp)
      )
    );
    setLoading(false);
    const updateError = results.find(result => result.error)?.error;

    if (updateError) {
      toast({ title: "Error al reordenar", description: updateError.message, variant: "destructive" });
      return;
    }

    fetchData();
  };

  const closeInvoiceDialog = () => { setIsInvoiceDialogOpen(false); setEditingShipmentInvoice(null); setIsCompletingInvoice(false); setSelectedFile(null); setSelectedFileUbicacion(null); form.reset(); };
  const handleOpenImageModal = (imageUrl: string) => { setSelectedImage(imageUrl); setImageModalOpen(true); }
  const openCameraDialog = (invoice: ShipmentInvoice, type: 'comprobante' | 'ubicacion' = 'comprobante') => handleGeofenceProtectedAction(invoice, (inv, location) => { setInvoiceForCamera({ ...inv, _capturedLocation: location }); setPhotoType(type); setIsCameraDialogOpen(true); });
  const closeCameraDialog = () => { setIsCameraDialogOpen(false); setInvoiceForCamera(null); setCapturedImage(null); setPhotoType('comprobante'); if (videoRef.current?.srcObject) (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop()); };
  const takePhoto = () => { if (videoRef.current && canvasRef.current) { canvasRef.current.width = videoRef.current.videoWidth; canvasRef.current.height = videoRef.current.videoHeight; canvasRef.current.getContext('2d')?.drawImage(videoRef.current, 0, 0); setCapturedImage(canvasRef.current.toDataURL('image/jpeg', 0.9)); } };
  const searchCustomers = useCallback(async (q: string) => { if (!q) return []; const { data } = await supabase.from('customer').select('code_customer, customer_name, ruta').or(`code_customer.ilike.%${q}%,customer_name.ilike.%${q}%`).limit(10); return (data || []).map(c => ({ value: c.code_customer, label: `${c.code_customer} - ${c.customer_name}` })); }, []);
  const handleCustomerChange = async (c: string) => { if (!c) { addInvoiceForm.setValue('customer_name', ''); addInvoiceForm.setValue('ruta', ''); return; } const { data } = await supabase.from('customer').select('customer_name, ruta').eq('code_customer', c).single(); if (data) { addInvoiceForm.setValue('code_customer', c); addInvoiceForm.setValue('customer_name', data.customer_name); addInvoiceForm.setValue('ruta', String(data.ruta || '')); } };
  const getRouteDescription = (rId: string) => routes.find(r => String(r.id_ruta) === String(rId))?.ruta_desc || rId;
  const getUserName = (uId: string) => users.find(u => String(u.id_user) === String(uId))?.name || uId;
  const formatDate = (ds: string) => new Date(`${ds}T00:00:00Z`).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const handleGeneratePdf = () => shipment && setPdfData(generateShipmentPDF(shipment, invoices, routes.find(r => r.id_ruta === shipment.id_ruta) || { ruta_desc: 'N/A' }, users.find(u => u.id_user === shipment.id_motorista) || { name: 'N/A' }, users.find(u => u.id_user === shipment.id_auxiliar) || { name: 'N/A' }));

  /**
   * Reemplaza las facturas del despacho a partir de un Excel con el mismo formato
   * que la importación de Facturación (1 sola hoja). Mantiene la ruta y la fecha
   * del despacho; reemplaza facturacion y facturacion_x_despacho.
   */
  const handleUpdateFromExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!shipment) return;

    try {
      setIsUpdatingExcel(true);
      const data = new Uint8Array(await file.arrayBuffer());
      const workbook = xlsx.read(data, { type: 'array', cellDates: true });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) throw new Error('El archivo no contiene hojas.');
      const worksheet = workbook.Sheets[sheetName];
      const json: any[][] = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      if (json.length < 4) throw new Error('El formato del Excel no es válido (faltan filas de encabezado/datos).');

      const routeName = String(json[0]?.[1] || '').trim();
      const dispatchDateValue = json[0]?.[3];

      // Validar ruta y fecha contra el despacho actual
      const routeDesc = getRouteDescription(shipment.id_ruta).toLowerCase().trim();
      if (routeName && routeName.toLowerCase().trim() !== routeDesc) {
        const ok = window.confirm(
          `La ruta del Excel ("${routeName}") no coincide con la ruta del despacho ("${getRouteDescription(shipment.id_ruta)}").\n\n` +
          `Se mantendrá la ruta/fecha del despacho actual. ¿Desea continuar?`
        );
        if (!ok) return;
      }

      const dispatchDate = new Date(dispatchDateValue);
      let excelFecha = '';
      if (!isNaN(dispatchDate.getTime())) {
        excelFecha = new Date(dispatchDate.getTime() - (dispatchDate.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      }
      if (excelFecha && excelFecha !== shipment.fecha_despacho) {
        const ok = window.confirm(
          `La fecha del Excel (${excelFecha}) no coincide con la fecha del despacho (${shipment.fecha_despacho}).\n\n` +
          `Se mantendrá la fecha del despacho actual. ¿Desea continuar?`
        );
        if (!ok) return;
      }

      // Detectar fila de encabezados (normalmente fila 3 / índice 2, como la plantilla)
      const findCol = (row: string[], aliases: string[]) => {
        for (const a of aliases) { const i = row.indexOf(a); if (i !== -1) return i; }
        return -1;
      };
      const headerAliases: Record<string, string[]> = {
        id_factura: ['invoice number'],
        fecha: ['transaction id', 'transaction date', 'fecha'],
        customer_name_excel: ['customer name'],
        tax_id_number: ['tax id number'],
        subtotal: ['subtotal'],
        total_sale: ['total sales tax'],
        grand_total: ['grand total'],
        payment: ['payment total'],
        net_to_pay: ['net to pay'],
        term_description_excel: ['terms description', 'term description'],
        reference_number: ['your reference'],
        code_customer: ['code'],
      };

      let headerRowIndex = 2;
      let headerRow: string[] = (json[2] as string[] || []).map(h => String(h || '').toLowerCase().trim());
      // Si la fila esperada no parece encabezado, buscar la fila que contenga "code" e "invoice number"
      if (findCol(headerRow, headerAliases.code_customer) === -1 || findCol(headerRow, headerAliases.id_factura) === -1) {
        const detected = json.findIndex((row) => {
          const r = (row as string[] || []).map(h => String(h || '').toLowerCase().trim());
          return findCol(r, headerAliases.code_customer) !== -1 && findCol(r, headerAliases.id_factura) !== -1;
        });
        if (detected >= 0) { headerRowIndex = detected; headerRow = (json[detected] as string[]).map(h => String(h || '').toLowerCase().trim()); }
      }

      const dataRows = json.slice(headerRowIndex + 1);
      const colIndices = Object.fromEntries(
        Object.entries(headerAliases).map(([key, aliases]) => [key, findCol(headerRow, aliases)])
      ) as Record<keyof typeof headerAliases, number>;

      const missing = Object.entries(colIndices)
        .filter(([, v]) => v === -1)
        .map(([k]) => `${k} (esperado: ${(headerAliases as any)[k][0]})`);
      if (missing.length > 0) {
        throw new Error(`Faltan columnas en el encabezado: ${missing.join(', ')}. Verifique que use la misma plantilla de Facturación.`);
      }

      const validRows = dataRows.filter(row => row && row[colIndices.id_factura] && String(row[colIndices.id_factura]).trim() !== '' && String(row[colIndices.code_customer] || '').trim() !== '');
      if (validRows.length === 0) throw new Error('No se encontraron filas de facturas válidas en el Excel.');

      // Cargar datos maestros para upsert de clientes (igual que la importación)
      const [{ data: ptData }, { data: taxesData }] = await Promise.all([
        supabase.from('terminos_pago').select('id_term, term_desc'),
        supabase.from('tipo_impuesto').select('id_impuesto, impt_desc'),
      ]);
      const paymentTermMap = new Map((ptData || []).map(pt => [pt.term_desc.toLowerCase(), pt.id_term]));
      const cfTax = (taxesData || []).find(t => t.impt_desc.toLowerCase().includes('crédito') || t.impt_desc.toLowerCase().includes('credito'));
      const cfinalTax = (taxesData || []).find(t => t.impt_desc.toLowerCase().includes('consumidor'));
      const defaultTaxId = cfinalTax?.id_impuesto || (taxesData || [])[0]?.id_impuesto || 1;
      const creditoTaxId = cfTax?.id_impuesto || defaultTaxId;

      const getNumericValue = (value: any): number => {
        const strValue = String(value).toUpperCase();
        if (strValue === 'N/A' || strValue.trim() === '' || strValue === 'DELETED') return 0;
        const num = parseFloat(String(value));
        return isNaN(num) ? 0 : num;
      };
      const getDate = (dateValue: any) => {
        if (!dateValue) return shipment.fecha_despacho;
        const d = new Date(dateValue);
        return isNaN(d.getTime()) ? shipment.fecha_despacho : new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      };

      const customersToUpsert = new Map<string, any>();
      const invoicesToCreate: any[] = [];
      for (const row of validRows) {
        const code_customer = String(row[colIndices.code_customer]).trim();
        const name = String(row[colIndices.customer_name_excel]).trim();
        const termDesc = String(row[colIndices.term_description_excel] || '').toLowerCase().trim();
        const taxIdVal = String(row[colIndices.tax_id_number] || '').trim();

        if (!customersToUpsert.has(code_customer)) {
          const id_term = paymentTermMap.get(termDesc) || (ptData || [])[0]?.id_term || 1;
          const id_impuesto = (taxIdVal && taxIdVal !== '0' && taxIdVal.toUpperCase() !== 'N/A') ? creditoTaxId : defaultTaxId;
          const rutaNum = parseInt(String(shipment.id_ruta).replace(/\D/g, ''), 10) || 0;
          customersToUpsert.set(code_customer, { code_customer, customer_name: name, id_term, id_impuesto, ruta: rutaNum });
        }

        invoicesToCreate.push({
          id_factura: String(row[colIndices.id_factura]).trim(),
          reference_number: String(row[colIndices.reference_number]),
          fecha: getDate(row[colIndices.fecha]),
          fecha_import: new Date().toISOString(),
          customer_name: name,
          tax_id_number: (taxIdVal.toUpperCase() === 'N/A' || taxIdVal === '') ? '0' : taxIdVal,
          subtotal: getNumericValue(row[colIndices.subtotal]),
          total_sale: getNumericValue(row[colIndices.total_sale]),
          grand_total: getNumericValue(row[colIndices.grand_total]),
          payment: getNumericValue(row[colIndices.payment]),
          net_to_pay: getNumericValue(row[colIndices.net_to_pay]),
          ruta: String(shipment.id_ruta),
          term_description: String(row[colIndices.term_description_excel] || '').trim(),
          code_customer,
          state: false,
        });
      }

      // Deduplicar por id_factura (igual que importación)
      const uniqueInvoicesMap = new Map<string, any>();
      for (const inv of invoicesToCreate) uniqueInvoicesMap.set(String(inv.id_factura), inv);
      const uniqueInvoices = Array.from(uniqueInvoicesMap.values());

      // Facturas bloqueadas: ya entregadas o con comprobante. No se eliminan ni se vuelven a agregar.
      const lockedInvoices = invoices.filter(i => i.state === true || !!(i.comprobante && String(i.comprobante).trim() !== ''));
      const lockedIds = new Set(lockedInvoices.map(i => String(i.id_factura)));
      const unlockedInvoices = invoices.filter(i => !lockedIds.has(String(i.id_factura)));

      // Del Excel solo se toman las que no estén ya en el despacho como bloqueadas.
      const invoicesToApply = uniqueInvoices.filter(inv => !lockedIds.has(String(inv.id_factura)));
      const skippedLocked = uniqueInvoices.length - invoicesToApply.length;

      const confirmMsg =
        `Esto actualizará las facturas del despacho #${shipment.id_despacho}.\n\n` +
        `• Actuales: ${invoices.length} (${lockedInvoices.length} entregadas/con comprobante: se conservarán)\n` +
        `• En Excel: ${uniqueInvoices.length}` + (skippedLocked > 0 ? ` (${skippedLocked} ya existen entregadas/con comprobante y se omitirán)` : '') + `\n` +
        `• A reemplazar (no entregadas): ${unlockedInvoices.length}\n` +
        `• A agregar/actualizar: ${invoicesToApply.length}\n\n` +
        `Las facturas entregadas o con comprobante NO se eliminarán ni se modificarán. ` +
        `Las no entregadas se reemplazarán por las del Excel.\n\n¿Continuar?`;
      if (!window.confirm(confirmMsg)) return;

      // 1) Upsert clientes (solo de las facturas que sí se aplicarán)
      if (invoicesToApply.length > 0 && customersToUpsert.size > 0) {
        const codesToApply = new Set(invoicesToApply.map(i => String(i.code_customer)));
        const customersForApply = Array.from(customersToUpsert.values()).filter(c => codesToApply.has(String(c.code_customer)));
        if (customersForApply.length > 0) {
          const { error: customerErr } = await supabase
            .from('customer')
            .upsert(customersForApply, { onConflict: 'code_customer' });
          if (customerErr) throw new Error('No se pudieron actualizar clientes: ' + customerErr.message);
        }
      }

      // 2) Upsert facturas nuevas (solo las no bloqueadas)
      let upsertedInvoices: any[] = [];
      if (invoicesToApply.length > 0) {
        const { data, error: upsertErr } = await supabase
          .from('facturacion')
          .upsert(invoicesToApply, { onConflict: 'id_factura' })
          .select('id_factura, net_to_pay');
        if (upsertErr) throw new Error('No se pudieron guardar las facturas: ' + upsertErr.message);
        upsertedInvoices = data || [];
      }

      const newIds = new Set(upsertedInvoices.map(i => String(i.id_factura)));
      const unlockedIds = unlockedInvoices.map(i => String(i.id_factura));

      // 3) Borrar solo asociaciones NO bloqueadas del despacho
      if (unlockedInvoices.length > 0) {
        const unlockedAssocIds = unlockedInvoices.map(i => i.id_fac_desp);
        const { error: delAssocErr } = await supabase
          .from('facturacion_x_despacho')
          .delete()
          .in('id_fac_desp', unlockedAssocIds);
        if (delAssocErr) throw new Error('No se pudieron eliminar las facturas no entregadas del despacho: ' + delAssocErr.message);
      }

      // 4) Borrar facturas antiguas desbloqueadas que ya no están referenciadas por ningún despacho
      const oldIdsToMaybeDelete = unlockedIds.filter(idOld => !newIds.has(idOld));
      if (oldIdsToMaybeDelete.length > 0) {
        const { data: stillReferenced } = await supabase
          .from('facturacion_x_despacho')
          .select('id_factura')
          .in('id_factura', oldIdsToMaybeDelete);
        const referencedSet = new Set((stillReferenced || []).map(r => String(r.id_factura)));
        const safeToDelete = oldIdsToMaybeDelete.filter(idOld => !referencedSet.has(idOld));
        if (safeToDelete.length > 0) {
          await supabase.from('facturacion').delete().in('id_factura', safeToDelete);
          // si falla, no es crítico: quedan huérfanas pero no rompen el despacho
        }
      }

      // 5) Insertar nuevas asociaciones (solo las del Excel que no estaban bloqueadas)
      const codesForGeo = Array.from(new Set(invoicesToApply.map(i => String(i.code_customer || '').trim()).filter(Boolean)));
      const primaryGeoByCustomer = new Map<string, number>();
      if (codesForGeo.length > 0) {
        const { data: geoRows } = await supabase
          .from('geocerca')
          .select('id_geocerca, code_customer, numero_geocerca')
          .in('code_customer', codesForGeo)
          .eq('activa', true)
          .order('numero_geocerca', { ascending: true });
        for (const g of (geoRows || []) as any[]) {
          if (!primaryGeoByCustomer.has(g.code_customer)) primaryGeoByCustomer.set(g.code_customer, g.id_geocerca);
        }
      }
      const invoiceCodeMap = new Map(invoicesToApply.map(i => [String(i.id_factura), String(i.code_customer || '').trim()]));
      const associations = upsertedInvoices.map(inv => ({
        id_despacho: Number(shipment.id_despacho),
        id_factura: inv.id_factura,
        id_geocerca: primaryGeoByCustomer.get(invoiceCodeMap.get(String(inv.id_factura)) || '') ?? null,
        monto: 0,
        state: false,
        forma_pago: 'Efectivo' as const,
      }));
      if (associations.length > 0) {
        const { error: insAssocErr } = await supabase.from('facturacion_x_despacho').insert(associations);
        if (insAssocErr) throw new Error('Facturas guardadas pero no se pudieron asociar al despacho: ' + insAssocErr.message);
      }

      // 6) Actualizar totales del despacho (conservadas bloqueadas + nuevas)
      const termById = new Map(invoicesToApply.map(i => [String(i.id_factura), String(i.term_description || '').toLowerCase()]));
      let total_contado = 0;
      let total_credito = 0;
      // Aporte de las facturas bloqueadas que se conservaron
      for (const inv of lockedInvoices) {
        const val = Number(inv.net_to_pay) || 0;
        const term = String((inv as any).term_description || '').toLowerCase();
        // si no tenemos term_description en la fila, inferimos por tax_type
        const isContado = term ? term.includes('contado') : inv.tax_type === 'Consumidor Final';
        if (isContado) total_contado += val; else total_credito += val;
      }
      // Aporte de las nuevas
      for (const inv of upsertedInvoices) {
        const val = Number(inv.net_to_pay) || 0;
        const term = termById.get(String(inv.id_factura)) || '';
        if (term.includes('contado')) total_contado += val; else total_credito += val;
      }
      const total_general = total_contado + total_credito;
      await supabase.from('despacho').update({ total_general, total_contado, total_credito }).eq('id_despacho', shipment.id_despacho);

      toast({
        title: 'Facturas actualizadas',
        description: `Conservadas: ${lockedInvoices.length} entregadas/con comprobante. Reemplazadas: ${unlockedInvoices.length}. Agregadas/actualizadas desde Excel: ${invoicesToApply.length}.`,
      });
      await fetchData();
    } catch (err: any) {
      console.error('Error actualizando facturas desde Excel:', err);
      toast({ title: 'Error al actualizar facturas', description: err.message || 'No se pudo procesar el archivo.', variant: 'destructive' });
    } finally {
      setIsUpdatingExcel(false);
      if (event.target) event.target.value = '';
    }
  };

  const sortedInvoices = useMemo(() => {
    const hasAnyManualOrder = invoices.some(inv => inv.orden_visita !== null);
    if (hasAnyManualOrder) {
      const sorted = [...invoices].sort((a, b) => (a.orden_visita ?? Infinity) - (b.orden_visita ?? Infinity));
      const unpaidWithGeo = sorted.filter(i => !i.state && i.geocerca);
      const paidWithGeo = sorted.filter(i => i.state && i.geocerca);
      const unpaidNoGeo = sorted.filter(i => !i.state && !i.geocerca);
      const paidNoGeo = sorted.filter(i => i.state && !i.geocerca);
      return [...unpaidWithGeo, ...paidWithGeo, ...unpaidNoGeo, ...paidNoGeo];
    }
    return [...invoices].sort((a, b) => {
      if (a.geocerca && !b.geocerca) return -1;
      if (!a.geocerca && b.geocerca) return 1;
      if (a.state && !b.state) return 1;
      if (!a.state && b.state) return -1;
      return 0;
    });
  }, [invoices]);
  const filteredAndSortedInvoices = useMemo(() => { if (!searchQuery) return sortedInvoices; const q = searchQuery.toLowerCase(); return sortedInvoices.filter(i => (i.customer_name?.toLowerCase() || '').includes(q) || i.code_customer?.toLowerCase().includes(q) || String(i.reference_number || '').toLowerCase().includes(q)); }, [sortedInvoices, searchQuery]);
  const { totalContadoCalculado, totalCreditoCalculado, totalGeneralCalculado } = useMemo(() => {
      const tc = invoices.filter(i => i.tax_type === 'Consumidor Final').reduce((acc, i) => acc + i.monto, 0);
      const tcr = invoices.filter(i => i.tax_type === 'Crédito Fiscal').reduce((acc, i) => acc + i.monto, 0);
      return { totalContadoCalculado: tc, totalCreditoCalculado: tcr, totalGeneralCalculado: tc + tcr };
  }, [invoices]);
  
  const currentUserRole = typeof currentUser?.role === 'string' ? currentUser.role.toLowerCase() : '';
  const isMotorista = currentUserRole.includes('motorista');
  const isAuxiliar = currentUserRole.includes('auxiliar');
  const isFacturacion = currentUserRole.includes('facturacion');
  const isAdmin = currentUserRole.includes('admin');
  const isVerificador = currentUserRole.includes('verificador');
  const isGerenteAdmon = currentUserRole.includes('gerente.admon');
  // Orden manual de facturas dentro del despacho: ADMIN, Gerente Admon y Facturación.
  const canReorder = isAdmin || isGerenteAdmon || isFacturacion;
  // Roles móviles: en lugar de "Editar" usan "Completar" (solo registran la forma de pago).
  const canCompleteOnly = isMotorista || isAuxiliar;

  // Sensores de arrastre para la tabla de facturas.
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor)
  );

  if (loading && !shipment) return <p>Cargando detalles...</p>;
  if (!shipment) return <p>No encontrado.</p>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div><CardTitle>Detalle #{shipment.id_despacho}</CardTitle><CardDescription>Información y estado actual.</CardDescription></div>
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 w-full md:w-auto">
              {(isMotorista || isAuxiliar) && (
                <>
                  {shipment.estado_recorrido === 'pendiente' && <Button onClick={() => toggleShipmentState('en_curso')} className="bg-green-600 hover:bg-green-700"><Play className="mr-2 h-4 w-4" /> Iniciar</Button>}
                  {shipment.estado_recorrido === 'en_curso' && <Button onClick={() => toggleShipmentState('finalizado')} className="bg-red-600 hover:bg-red-700"><Square className="mr-2 h-4 w-4" /> Finalizar</Button>}
                   <Button onClick={handleShowVisitOrder} variant="outline"><ListOrdered className="mr-2 h-4 w-4" /> Orden de Visita</Button>
                </>
              )}
              <Button variant="outline" onClick={handleExportRouteToMaps}><MapPin className="mr-2 h-4 w-4" /> Exportar a Maps</Button>
              <Button variant="outline" onClick={() => router.push(`/route-map?despacho=${shipment.id_despacho}&fecha=${shipment.fecha_despacho}`)}><MapIcon className="mr-2 h-4 w-4" /> Ver en Mapa de Rutas</Button>
              <Button variant="outline" onClick={() => { handleGeneratePdf(); setIsPreviewOpen(true); }}><FileText className="mr-2 h-4 w-4" /> PDF</Button>
              <Button variant="outline" onClick={() => router.back()}><ArrowLeft className="mr-2 h-4 w-4" /> Volver</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div><p className="text-xs text-muted-foreground">Ruta</p><p>{getRouteDescription(shipment.id_ruta)}</p></div>
            <div><p className="text-xs text-muted-foreground">Motorista</p><p>{getUserName(shipment.id_motorista)}</p></div>
            <div><p className="text-xs text-muted-foreground">Auxiliar</p><p>{getUserName(shipment.id_auxiliar)}</p></div>
            <div><p className="text-xs text-muted-foreground">Fecha</p><p>{formatDate(shipment.fecha_despacho)}</p></div>
            <div><p className="text-xs text-muted-foreground">T. Contado</p><p>${totalContadoCalculado.toFixed(2)}</p></div>
            <div><p className="text-xs text-muted-foreground">T. Crédito</p><p>${totalCreditoCalculado.toFixed(2)}</p></div>
            <div><p className="text-xs text-muted-foreground">Total General</p><p className="font-bold">${totalGeneralCalculado.toFixed(2)}</p></div>
          </div>
        </CardContent>
      </Card>

      <Card>
         <CardHeader><CardTitle>Estado del Proceso</CardTitle></CardHeader>
         <CardContent className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatusBadge checked={shipment.facturacion} text="Fact."/><StatusBadge checked={shipment.bodega} text="Bodega"/><StatusBadge checked={shipment.reparto} text="Reparto"/><StatusBadge checked={shipment.asist_admon} text="Asist."/><StatusBadge checked={shipment.gerente_admon} text="Gerente"/><StatusBadge checked={shipment.cobros} text="Cobros"/>
         </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div><CardTitle>Facturas</CardTitle><CardDescription>{isAdmin ? "Gestión de facturas del despacho." : "Listado de facturas asociadas."}</CardDescription></div>
              {(isAdmin || isVerificador || isFacturacion) && (
                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={handleUpdateFromExcel}
                  />
                  <Button variant="outline" onClick={() => excelInputRef.current?.click()} disabled={isUpdatingExcel}>
                    {isUpdatingExcel ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    {isUpdatingExcel ? 'Actualizando...' : 'Actualizar desde Excel'}
                  </Button>
                  {isAdmin && <Button onClick={() => setIsAddInvoiceDialogOpen(true)}><PlusCircle className="mr-2 h-4 w-4" /> Agregar Factura</Button>}
                </div>
              )}
            </div>
            <div className="relative pt-4"><Search className="absolute left-2.5 top-6 h-4 w-4 text-muted-foreground" /><Input type="search" placeholder="Buscar..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-8 w-full sm:w-[350px]" /></div>
        </CardHeader>
        <CardContent>
            <div className="hidden md:block">
              <DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={handleInvoiceDragEnd}>
              <Table>
                  <TableHeader>
                      <TableRow>
                          {canReorder && <TableHead className="w-20">Orden</TableHead>}
                          <TableHead>Factura</TableHead><TableHead>Cliente</TableHead><TableHead>Sucursal</TableHead><TableHead>Foto Sucursal</TableHead><TableHead>Foto</TableHead><TableHead>Entrega</TableHead><TableHead>Total</TableHead><TableHead>Pago</TableHead><TableHead>Monto</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                      <SortableContext items={filteredAndSortedInvoices.map(inv => inv.id_fac_desp)} strategy={verticalListSortingStrategy}>
                      {filteredAndSortedInvoices.map((inv, idx) => (
                          <SortableTableRow key={inv.id_fac_desp} id={inv.id_fac_desp} disabled={!canReorder}>
                            {(handle) => (
                            <>
                              {canReorder && <TableCell><div className="flex items-center gap-1"><Button ref={handle.setActivatorNodeRef} variant="ghost" size="icon" className="h-6 w-6 cursor-grab touch-none text-muted-foreground" title="Arrastrar para reordenar" {...handle.attributes} {...handle.listeners}><GripVertical className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-6 w-6" disabled={idx === 0} onClick={() => handleReorder(inv.id_fac_desp, 'up')}><ArrowUp /></Button><Button variant="ghost" size="icon" className="h-6 w-6" disabled={idx === filteredAndSortedInvoices.length - 1} onClick={() => handleReorder(inv.id_fac_desp, 'down')}><ArrowDown /></Button></div></TableCell>}
                              <TableCell className="font-medium">{String(inv.reference_number || inv.id_factura)}</TableCell>
                              <TableCell>{inv.customer_name}<br/><span className="text-xs text-muted-foreground">{inv.code_customer}</span></TableCell>
                              <TableCell>
                                {(() => {
                                  const options = geocercasByCustomer[inv.code_customer] || [];
                                  const canEditSucursal = isAdmin || isVerificador || isFacturacion;
                                  if (options.length <= 1 || !canEditSucursal) {
                                    const label = inv.nombre_sucursal || (inv.numero_geocerca ? `Sucursal #${inv.numero_geocerca}` : (inv.geocerca ? 'Principal' : 'Sin geocerca'));
                                    return <span className="text-xs">{label}</span>;
                                  }
                                  const hasCurrent = !inv.id_geocerca || options.some((g: any) => g.id_geocerca === inv.id_geocerca);
                                  return (
                                    <select
                                      className="h-8 w-full max-w-[180px] rounded-md border bg-background px-2 text-xs"
                                      value={inv.id_geocerca ?? ''}
                                      onChange={(e) => handleChangeGeocerca(inv, e.target.value)}
                                    >
                                      <option value="">Primaria (auto)</option>
                                      {!hasCurrent && inv.id_geocerca && (
                                        <option value={inv.id_geocerca}>{inv.nombre_sucursal ? `${inv.nombre_sucursal} (#${inv.numero_geocerca ?? '?'})` : `Sucursal #${inv.numero_geocerca ?? inv.id_geocerca}`}</option>
                                      )}
                                      {options.map((g: any) => (
                                        <option key={g.id_geocerca} value={g.id_geocerca}>
                                          {g.nombre_sucursal ? `${g.nombre_sucursal} (#${g.numero_geocerca})` : `Sucursal #${g.numero_geocerca}`}
                                        </option>
                                      ))}
                                    </select>
                                  );
                                })()}
                              </TableCell>
                              <TableCell>
                                {inv.foto_ubicacion ? (
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => handleOpenImageModal(inv.foto_ubicacion!)}><Image src={inv.foto_ubicacion!} alt="Foto Sucursal" width={40} height={40} className="rounded object-cover" /></button>
                                    <Button variant="ghost" size="sm" onClick={() => handleOpenImageModal(inv.foto_ubicacion!)} className="text-xs">Ver</Button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">N/A</span>
                                )}
                              </TableCell>
                              <TableCell>{inv.comprobante ? <button onClick={() => handleOpenImageModal(inv.comprobante)}><Image src={inv.comprobante} alt="Foto" width={40} height={40} className="rounded object-cover" /></button> : 'N/A'}</TableCell>
                              <TableCell>{inv.fecha_entrega ? new Date(inv.fecha_entrega).toLocaleTimeString() : 'N/A'}</TableCell>
                              <TableCell>${(inv.net_to_pay ?? 0).toFixed(2)}</TableCell>
                              <TableCell>{inv.forma_pago}</TableCell>
                              <TableCell>${inv.monto.toFixed(2)}</TableCell>
                              <TableCell><Badge variant="default" className={inv.state ? '!bg-black !text-white font-bold' : ''}>{inv.state ? "Completado" : "Pendiente"}</Badge></TableCell>
                              <TableCell className="text-right">
                                  <div className="flex justify-end gap-1">
                                      {verifyingLocationInvoiceId === inv.id_fac_desp ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                          <>
                                            <Button variant="outline" size="sm" title="Ver la ubicación de este cliente en el mapa" onClick={() => router.push(`/route-generation?customer=${encodeURIComponent(inv.code_customer)}`)}><MapPin className="mr-1 h-3.5 w-3.5" /> Generar Ruta</Button>
                                            <Button variant="outline" size="sm" title="Abrir la ubicación de esta factura en Waze" onClick={() => handleOpenInWaze(inv)}><Navigation className="mr-1 h-3.5 w-3.5" /> Waze</Button>
                                            <Button type="button" variant="ghost" size="icon" title={canCompleteOnly ? 'Completar entrega' : 'Editar factura'} disabled={verifyingLocationInvoiceId === inv.id_fac_desp} onClick={() => (canCompleteOnly ? handleCompleteInvoice(inv) : handleEditInvoice(inv))}>{verifyingLocationInvoiceId === inv.id_fac_desp ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                  ) : canCompleteOnly ? (
                                                    <Check />
                                                  ) : (
                                                    <Pencil />
                                                  )}
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => openCameraDialog(inv)}><Camera /></Button>
                                          </>
                                      )}
                                      {isAdmin && (
                                          <AlertDialog>
                                              <AlertDialogTrigger asChild><Button variant="ghost" size="icon"><Trash2 className="text-destructive" /></Button></AlertDialogTrigger>
                                              <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Eliminar del despacho?</AlertDialogTitle><AlertDialogDescription>La factura no se borrará del sistema, solo de este despacho.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => handleRemoveInvoiceFromShipment(inv.id_fac_desp)}>Eliminar</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
                                          </AlertDialog>
                                      )}
                                  </div>
                              </TableCell>
                            </>
                            )}
                          </SortableTableRow>
                      ))}
                      </SortableContext>
                  </TableBody>
              </Table>
              </DndContext>
            </div>
            <div className="md:hidden">
              <Accordion type="single" collapsible className="w-full">
                  {filteredAndSortedInvoices.map((inv, idx) => (
                      <AccordionItem value={`item-${inv.id_fac_desp}`} key={inv.id_fac_desp} className={`rounded-lg border ${inv.state ? 'bg-gray-800 text-gray-100 border-gray-700' : !inv.geocerca ? 'bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-700' : ''}`}>
                          <AccordionTrigger className="p-4 hover:no-underline"><div className="text-left"><p className="font-semibold">{String(inv.reference_number || inv.id_factura)}</p><p className={`text-xs ${inv.state ? 'text-gray-300' : 'text-muted-foreground'}`}>{inv.customer_name}</p></div></AccordionTrigger>
                          <AccordionContent className="p-4 space-y-4">
                              <div className="grid grid-cols-2 gap-4 text-xs">
                                  <div>
                                    <p className={inv.state ? 'text-gray-300' : 'text-muted-foreground'}>SUCURSAL</p>
                                    {(() => {
                                      const options = geocercasByCustomer[inv.code_customer] || [];
                                      const canEditSucursal = isAdmin || isVerificador || isFacturacion;
                                      if (options.length <= 1 || !canEditSucursal) {
                                        const label = inv.nombre_sucursal || (inv.numero_geocerca ? `Sucursal #${inv.numero_geocerca}` : (inv.geocerca ? 'Principal' : 'Sin geocerca'));
                                        return <p className="font-medium">{label}</p>;
                                      }
                                      const hasCurrent = !inv.id_geocerca || options.some((g: any) => g.id_geocerca === inv.id_geocerca);
                                      return (
                                        <select
                                          className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-xs text-foreground"
                                          value={inv.id_geocerca ?? ''}
                                          onChange={(e) => handleChangeGeocerca(inv, e.target.value)}
                                        >
                                          <option value="">Primaria (auto)</option>
                                          {!hasCurrent && inv.id_geocerca && (
                                            <option value={inv.id_geocerca}>{inv.nombre_sucursal ? `${inv.nombre_sucursal} (#${inv.numero_geocerca ?? '?'})` : `Sucursal #${inv.numero_geocerca ?? inv.id_geocerca}`}</option>
                                          )}
                                          {options.map((g: any) => (
                                            <option key={g.id_geocerca} value={g.id_geocerca}>
                                              {g.nombre_sucursal ? `${g.nombre_sucursal} (#${g.numero_geocerca})` : `Sucursal #${g.numero_geocerca}`}
                                            </option>
                                          ))}
                                        </select>
                                      );
                                    })()}
                                  </div>
                                  <div><p className={inv.state ? 'text-gray-300' : 'text-muted-foreground'}>TOTAL</p><p className="font-bold">${(inv.net_to_pay ?? 0).toFixed(2)}</p></div>
                                  <div><p className={inv.state ? 'text-gray-300' : 'text-muted-foreground'}>PAGO</p><p>{inv.forma_pago}</p></div>
                                  <div><p className={inv.state ? 'text-gray-300' : 'text-muted-foreground'}>MONTO</p><p>${inv.monto.toFixed(2)}</p></div>
                              </div>
                              {inv.foto_ubicacion && (
                                <div className="border-t pt-3">
                                  <p className={`text-xs mb-1 ${inv.state ? 'text-gray-300' : 'text-muted-foreground'}`}>FOTO SUCURSAL</p>
                                  <div className="flex items-center gap-2">
                                    <button onClick={() => handleOpenImageModal(inv.foto_ubicacion!)}><Image src={inv.foto_ubicacion!} alt="Foto Sucursal" width={60} height={60} className="rounded object-cover" /></button>
                                  </div>
                                </div>
                              )}
                              <div className="border-t pt-3">
                                <p className={`text-xs mb-1 ${inv.state ? 'text-gray-300' : 'text-muted-foreground'}`}>COMPROBANTE</p>
                                <div className="flex items-center gap-2">
                                  {inv.comprobante ? (
                                    <button onClick={() => handleOpenImageModal(inv.comprobante)}><Image src={inv.comprobante} alt="Comprobante" width={60} height={60} className="rounded object-cover" /></button>
                                  ) : (
                                    <span className={`text-xs ${inv.state ? 'text-gray-300' : 'text-muted-foreground'}`}>N/A</span>
                                  )}
                                </div>
                              </div>
                              {canReorder && (
                                <div className="flex gap-2">
                                  <Button variant="outline" className="flex-1 text-foreground" disabled={idx === 0} onClick={() => handleReorder(inv.id_fac_desp, 'up')}><ArrowUp className="mr-2 h-4 w-4" /> Subir</Button>
                                  <Button variant="outline" className="flex-1 text-foreground" disabled={idx === filteredAndSortedInvoices.length - 1} onClick={() => handleReorder(inv.id_fac_desp, 'down')}><ArrowDown className="mr-2 h-4 w-4" /> Bajar</Button>
                                </div>
                              )}
                              <Button variant="outline" className="w-full text-foreground" onClick={() => router.push(`/route-generation?customer=${encodeURIComponent(inv.code_customer)}`)}><MapPin className="mr-2"/>Generar Ruta</Button>
                              <Button variant="outline" className="w-full text-foreground" onClick={() => handleOpenInWaze(inv)}><Navigation className="mr-2"/>Abrir en Waze</Button>
                              <div className="flex gap-2">
                                  {verifyingLocationInvoiceId === inv.id_fac_desp ? (
                                      <div className="flex-1 flex justify-center py-2"><Loader2 className="h-6 w-6 animate-spin" /></div>
                                  ) : (
                                      <>
                                          <Button variant="outline" className="flex-1 text-foreground" onClick={() => (canCompleteOnly ? handleCompleteInvoice(inv) : handleEditInvoice(inv))}>{canCompleteOnly ? (<><Check className="mr-2"/>Completar</>) : (<><Pencil className="mr-2"/>Editar</>)}</Button>
                                          <Button className="flex-1" onClick={() => openCameraDialog(inv)}><Camera className="mr-2"/>Foto</Button>
                                      </>
                                  )}
                                  {isAdmin && <Button variant="destructive" size="icon" onClick={() => handleRemoveInvoiceFromShipment(inv.id_fac_desp)}><Trash2/></Button>}
                              </div>
                          </AccordionContent>
                      </AccordionItem>
                  ))}
              </Accordion>
            </div>
        </CardContent>
      </Card>

      <Dialog open={isOrderDialogOpen} onOpenChange={setIsOrderDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Orden de Visita</DialogTitle></DialogHeader>
          <ol className="list-decimal list-inside space-y-2">{orderedRoute.map(inv => <li key={inv.id_fac_desp}><span className={inv.state ? 'line-through text-muted-foreground' : ''}>{inv.customer_name}</span> {inv.id_fac_desp > -1 && <span className="text-xs text-muted-foreground">(Fact: {String(inv.reference_number)})</span>}{inv.state && <span className="text-xs font-semibold text-primary"> Entregado</span>}</li>)}</ol>
        </DialogContent>
      </Dialog>

      <Dialog open={isInvoiceDialogOpen} onOpenChange={setIsInvoiceDialogOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{isCompletingInvoice ? 'Completar Entrega' : 'Editar Factura'}</DialogTitle>
            <DialogDescription>
              {isCompletingInvoice
                ? 'Confirma la entrega registrando la forma de pago. El monto se mantiene conforme a la factura y el estado se guardará como completado.'
                : 'Actualiza el estado de entrega, el monto y la forma de pago de la factura.'}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(handleUpdateInvoice)}>
              {!isCompletingInvoice && (
                <FormItem>
                  <FormLabel>Comprobante</FormLabel>
                  <FormControl>
                    <Input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" />
                  </FormControl>
                </FormItem>
              )}
              {!isCompletingInvoice && (
                <FormItem>
                  <FormLabel>Foto de Ubicación</FormLabel>
                  <FormControl>
                    <Input type="file" ref={fileInputUbicacionRef} onChange={handleFileChangeUbicacion} accept="image/*" />
                  </FormControl>
                </FormItem>
              )}
              <FormField control={form.control} name="forma_pago" render={({ field }) => (
                <FormItem><FormLabel>Forma de Pago</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>{paymentMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
              )}/>
              {isCompletingInvoice ? (
                <FormItem>
                  <FormLabel>Monto</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" value={form.getValues('monto')} readOnly disabled />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              ) : (
                <FormField
                  control={form.control}
                  name="monto"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monto</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {!isCompletingInvoice && (
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado</FormLabel>
                      <Select onValueChange={(v) => field.onChange(v === 'true')} value={String(field.value)}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="true">Completado</SelectItem>
                          <SelectItem value="false">Pendiente</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              )}
              {Object.keys(form.formState.errors).length > 0 && (
                <div className="text-red-500 text-sm p-2 bg-red-50 rounded">
                  Por favor, corrige los errores en el formulario antes de guardar.
                </div>
              )}
              <DialogFooter>
                <Button type="submit" disabled={loading || form.formState.isSubmitting}>
                  {loading ? 'Guardando...' : 'Guardar'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isAddInvoiceDialogOpen} onOpenChange={setIsAddInvoiceDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Nueva Facturación</DialogTitle></DialogHeader>
          <Form {...addInvoiceForm}><form onSubmit={addInvoiceForm.handleSubmit(handleCreateAndAssignInvoice)} className="space-y-4">
              <FormField control={addInvoiceForm.control} name="id_factura" render={({ field }) => (<FormItem><FormLabel>No. Factura</FormLabel><FormControl><Input {...field}/></FormControl></FormItem>)}/>
              <FormField control={addInvoiceForm.control} name="code_customer" render={({ field }) => (<FormItem><FormLabel>Cliente</FormLabel><AsyncCombobox value={field.value} onValueChange={handleCustomerChange} loadOptions={searchCustomers}/></FormItem>)}/>
              <FormField control={addInvoiceForm.control} name="grand_total" render={({ field }) => (<FormItem><FormLabel>Total</FormLabel><FormControl><Input type="number" step="0.01" {...field}/></FormControl></FormItem>)}/>
              <DialogFooter><Button type="submit" disabled={loading}>Crear y Asignar</Button></DialogFooter>
            </form></Form>
        </DialogContent>
      </Dialog>

      <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}><DialogContent className="max-w-3xl"><DialogHeader className="sr-only"><DialogTitle>Vista previa</DialogTitle></DialogHeader><Image src={selectedImage} alt="C" width={800} height={600} className="w-full h-auto rounded"/></DialogContent></Dialog>
      <Dialog open={isCameraDialogOpen} onOpenChange={closeCameraDialog}><DialogContent className="p-0 border-0 bg-black max-w-full h-dvh flex flex-col">
          <DialogHeader className="sr-only"><DialogTitle>Tomar foto</DialogTitle></DialogHeader>
          <div className="flex-1">{capturedImage ? <Image src={capturedImage} alt="C" fill className="object-contain" /> : <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />}
            <canvas ref={canvasRef} className="hidden" /><div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">{capturedImage ? (<><Button onClick={() => setCapturedImage(null)}>Reintentar</Button><Button onClick={saveCapturedPhoto}>Guardar</Button></>) : <button onClick={takePhoto} className="h-16 w-16 rounded-full border-4 border-white bg-white/30" />}</div>
            <Button variant="ghost" size="icon" onClick={closeCameraDialog} className="absolute top-4 right-4 text-white"><X/></Button>
          </div>
        </DialogContent></Dialog>
      {pdfData && <PdfPreviewModal isOpen={isPreviewOpen} setIsOpen={setIsPreviewOpen} pdfDataUri={pdfData.dataUri} fileName={pdfData.fileName} />}
    </div>
  )
}

/**
 * Fila de tabla arrastrable para el orden manual de facturas.
 * Expone las props del asa de arrastre mediante un render prop.
 */
function SortableTableRow({
  id,
  disabled,
  children,
}: {
  id: number | string;
  disabled?: boolean;
  children: (handle: {
    attributes: ReturnType<typeof useSortable>['attributes'];
    listeners: ReturnType<typeof useSortable>['listeners'];
    setActivatorNodeRef: ReturnType<typeof useSortable>['setActivatorNodeRef'];
  }) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : undefined,
    position: 'relative' as const,
    zIndex: isDragging ? 1 : undefined,
  };

  return (
    <TableRow ref={setNodeRef} style={style} className={isDragging ? 'bg-muted/50' : undefined}>
      {children({ attributes, listeners, setActivatorNodeRef })}
    </TableRow>
  );
}
