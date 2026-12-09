
'use client'

import { useState, useEffect, useCallback } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { PlusCircle, Pencil, Search, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RefreshCw, Loader2, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

const geofenceSchema = z.object({
  code_customer: z.string().min(1, { message: "Debe seleccionar un cliente." }),
  nombre_sucursal: z.string().optional(),
  numero_geocerca: z.coerce.number().int().min(1, { message: "Numero invalido." }),
  activa: z.boolean().default(true),
  geocerca: z.string().optional(),
  coordinates: z.string().optional(),
});

type GeocercaRow = {
  id_geocerca: number;
  code_customer: string;
  nombre_sucursal: string | null;
  numero_geocerca: number;
  geocerca: any;
  activa: boolean;
  customer?: { customer_name: string } | { customer_name: string }[] | null;
};

type CustomerOption = { code_customer: string; customer_name: string };
const ITEMS_PER_PAGE = 10;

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

function getCustomerName(row: GeocercaRow) {
  const c = row.customer as any;
  if (!c) return row.code_customer;
  if (Array.isArray(c)) return c[0]?.customer_name || row.code_customer;
  return c.customer_name || row.code_customer;
}

export default function GeofencesPage() {
  const [rows, setRows] = useState<GeocercaRow[]>([]);
  const [allCustomers, setAllCustomers] = useState<CustomerOption[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GeocercaRow | null>(null);
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRows, setTotalRows] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const form = useForm<z.infer<typeof geofenceSchema>>({
    resolver: zodResolver(geofenceSchema),
    defaultValues: { code_customer: "", nombre_sucursal: "", numero_geocerca: 1, activa: true, geocerca: "", coordinates: "" },
  });

  const fetchRows = useCallback(async () => {
    const from = (currentPage - 1) * ITEMS_PER_PAGE;
    const to = from + ITEMS_PER_PAGE - 1;
    let codeFilter: string[] | null = null;
    if (searchQuery.trim()) {
      const q = searchQuery.trim();
      const { data: custMatches } = await supabase.from('customer').select('code_customer').or(`code_customer.ilike.%${q}%,customer_name.ilike.%${q}%`);
      codeFilter = (custMatches || []).map((c: any) => c.code_customer);
      if (codeFilter.length === 0) { setRows([]); setTotalRows(0); return; }
    }
    let query = supabase.from('geocerca')
      .select('id_geocerca, code_customer, nombre_sucursal, numero_geocerca, geocerca, activa, customer(customer_name)', { count: 'exact' });
    if (codeFilter) query = query.in('code_customer', codeFilter);
    query = query.order('code_customer').order('numero_geocerca').range(from, to);
    const { data, error, count } = await query;
    if (error) toast({ title: "Error", description: "No se pudieron cargar las geocercas.", variant: "destructive" });
    else { setRows((data as any[]) || []); setTotalRows(count ?? 0); }
  }, [toast, currentPage, searchQuery]);

  const fetchAllCustomersForSelect = useCallback(async () => {
    const { data } = await supabase.from('customer').select('code_customer, customer_name').order('customer_name');
    if (data) setAllCustomers(data as CustomerOption[]);
  }, []);

  useEffect(() => { fetchRows(); }, [fetchRows]);
  useEffect(() => { fetchAllCustomersForSelect(); }, [fetchAllCustomersForSelect]);

  useEffect(() => {
    if (editing) {
      form.reset({
        code_customer: editing.code_customer,
        nombre_sucursal: editing.nombre_sucursal ?? '',
        numero_geocerca: editing.numero_geocerca ?? 1,
        activa: editing.activa ?? true,
        geocerca: typeof editing.geocerca === 'string' ? editing.geocerca : '',
        coordinates: "",
      });
    } else {
      form.reset({ code_customer: "", nombre_sucursal: "", numero_geocerca: 1, activa: true, geocerca: "", coordinates: "" });
    }
  }, [editing, form]);

  const onSubmit = async (values: z.infer<typeof geofenceSchema>) => {
    let geocercaValue: string | null = values.geocerca?.trim() || null;
    if (values.coordinates && values.coordinates.trim() !== '') {
      const coords = values.coordinates.split(',').map(c => c.trim());
      if (coords.length !== 2 || isNaN(parseFloat(coords[0])) || isNaN(parseFloat(coords[1]))) {
        toast({ title: "Formato invalido", description: "Use 'latitud, longitud'. Ej: 13.711, -89.223", variant: "destructive" });
        return;
      }
      const [lat, lon] = coords.map(parseFloat);
      geocercaValue = circleWkt(lat, lon, 300);
      await supabase.from('customer').update({ last_known_location: `SRID=4326;POINT(${lon} ${lat})` }).eq('code_customer', values.code_customer);
    }
    if (!geocercaValue && !editing) {
      toast({ title: "Falta geocerca", description: "Ingrese coordenadas o un WKT.", variant: "destructive" });
      return;
    }
    const payload: any = {
      code_customer: values.code_customer,
      nombre_sucursal: values.nombre_sucursal?.trim() || null,
      numero_geocerca: values.numero_geocerca,
      activa: values.activa,
    };
    if (geocercaValue) payload.geocerca = geocercaValue;
    const { error } = editing
      ? await supabase.from('geocerca').update(payload).eq('id_geocerca', editing.id_geocerca)
      : await supabase.from('geocerca').insert(payload);
    if (error) toast({ title: "Error al guardar", description: error.message, variant: "destructive" });
    else { toast({ title: "Exito", description: editing ? "Geocerca actualizada." : "Geocerca creada." }); fetchRows(); handleCloseDialog(); }
  };

  const handleUpdateMissingGeofences = async () => {
    setIsUpdating(true);
    const { data, error } = await supabase.rpc('generate_geofences_from_last_location');
    setIsUpdating(false);
    if (error) toast({ title: "Error al actualizar", description: error.message, variant: "destructive" });
    else { toast({ title: data > 0 ? "Exito" : "Nada que actualizar", description: data > 0 ? `${data} geocerca(s) generadas.` : "No hay clientes con ubicacion pendiente sin geocerca." }); if (data > 0) fetchRows(); }
  };

  const handleDelete = async (row: GeocercaRow) => {
    if (!window.confirm(`Eliminar geocerca #${row.numero_geocerca} de ${getCustomerName(row)}?`)) return;
    const { error } = await supabase.from('geocerca').delete().eq('id_geocerca', row.id_geocerca);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Eliminada" }); fetchRows(); }
  };

  const handleEdit = (row: GeocercaRow) => { setEditing(row); setIsDialogOpen(true); };
  const handleCloseDialog = () => { setEditing(null); form.reset({ code_customer: "", nombre_sucursal: "", numero_geocerca: 1, activa: true, geocerca: "", coordinates: "" }); setIsDialogOpen(false); };
  const handleOpenDialog = (open: boolean) => { setIsDialogOpen(open); if (!open) setEditing(null); };

  const totalPages = Math.ceil(totalRows / ITEMS_PER_PAGE);
  const getPaginationNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) { for (let i = 1; i <= totalPages; i++) pages.push(i); }
    else if (currentPage <= 3) pages.push(1, 2, 3, 4, '...', totalPages);
    else if (currentPage >= totalPages - 2) pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    else pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
    return pages;
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle>Geocercas de Clientes</CardTitle>
            <CardDescription>Gestione las geocercas/sucursales por cliente (tabla geocerca).</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={handleUpdateMissingGeofences} variant="outline" disabled={isUpdating}>
              {isUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Generar faltantes
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={handleOpenDialog}>
              <DialogTrigger asChild>
                <Button onClick={() => { setEditing(null); form.reset({ code_customer: "", nombre_sucursal: "", numero_geocerca: 1, activa: true, geocerca: "", coordinates: "" }); setIsDialogOpen(true); }}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Nueva geocerca
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editing ? 'Editar geocerca' : 'Nueva geocerca'}</DialogTitle>
                  <DialogDescription>Un cliente puede tener varias geocercas (sucursales).</DialogDescription>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField control={form.control} name="code_customer" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cliente</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={!!editing}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Seleccione un cliente" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {allCustomers.map((c) => (<SelectItem key={c.code_customer} value={c.code_customer}>{c.customer_name} ({c.code_customer})</SelectItem>))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="nombre_sucursal" render={({ field }) => (
                        <FormItem><FormLabel>Nombre sucursal</FormLabel><FormControl><Input placeholder="Ej: Sucursal Centro" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="numero_geocerca" render={({ field }) => (
                        <FormItem><FormLabel>Numero</FormLabel><FormControl><Input type="number" min={1} {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                    </div>
                    <FormField control={form.control} name="activa" render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded border p-3">
                        <FormLabel className="mb-0">Activa</FormLabel>
                        <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="coordinates" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Generar desde coordenadas (lat, lon)</FormLabel>
                        <FormControl><Textarea placeholder="Ej: 13.7115, -89.2238" rows={2} {...field} value={field.value ?? ''} /></FormControl>
                        <FormDescription>Genera un poligono circular de 300m. Tiene prioridad sobre el WKT manual.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <div className="relative"><div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div><div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">O</span></div></div>
                    <FormField control={form.control} name="geocerca" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Geocerca manual (WKT)</FormLabel>
                        <FormControl><Textarea placeholder="Ej: SRID=4326;POLYGON((...))" rows={4} {...field} value={field.value ?? ''} /></FormControl>
                        <FormDescription>Dejar vacio si uso coordenadas o no desea cambiar la geometria al editar.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <DialogFooter>
                      <DialogClose asChild><Button type="button" variant="secondary" onClick={handleCloseDialog}>Cancelar</Button></DialogClose>
                      <Button type="submit">Guardar</Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap items-center gap-2 mt-4">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input type="search" placeholder="Buscar por codigo o nombre..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-8 w-full sm:w-[280px]" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto">
        <div className="relative w-full overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Sucursal</TableHead>
                <TableHead>#</TableHead>
                <TableHead>Activa</TableHead>
                <TableHead>Geocerca</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id_geocerca}>
                  <TableCell className="font-medium">{getCustomerName(row)} <span className="text-xs text-muted-foreground">({row.code_customer})</span></TableCell>
                  <TableCell>{row.nombre_sucursal || '—'}</TableCell>
                  <TableCell>{row.numero_geocerca}</TableCell>
                  <TableCell>{row.activa ? <span className="font-mono text-xs p-1 bg-muted rounded">Si</span> : <span className="text-muted-foreground">No</span>}</TableCell>
                  <TableCell>{row.geocerca ? <span className="font-mono text-xs p-1 bg-muted rounded">Si</span> : <span className="text-muted-foreground">No</span>}</TableCell>
                  <TableCell>
                    <div className="flex justify-end items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(row)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(row)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (<TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No hay geocercas para mostrar.</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <CardFooter className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="text-xs text-muted-foreground">Mostrando <strong>{rows.length}</strong> de <strong>{totalRows}</strong> geocercas.</div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" className="h-8 w-8 p-0" onClick={() => setCurrentPage(1)} disabled={currentPage === 1}><ChevronsLeft className="h-4 w-4" /></Button>
          <Button variant="outline" className="h-8 w-8 p-0" onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}><ChevronLeft className="h-4 w-4" /></Button>
          <div className="flex items-center gap-2">
            {getPaginationNumbers().map((page, index) => typeof page === 'number'
              ? <Button key={index} variant={currentPage === page ? 'default' : 'outline'} className="h-8 w-8 p-0" onClick={() => setCurrentPage(page)}>{page}</Button>
              : <span key={index} className="px-1.5">...</span>)}
          </div>
          <Button variant="outline" className="h-8 w-8 p-0" onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0}><ChevronRight className="h-4 w-4" /></Button>
          <Button variant="outline" className="h-8 w-8 p-0" onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages || totalPages === 0}><ChevronsRight className="h-4 w-4" /></Button>
        </div>
        <div className="text-xs text-muted-foreground">Pagina <strong>{currentPage}</strong> de <strong>{totalPages || 1}</strong></div>
      </CardFooter>
    </Card>
  );
}
