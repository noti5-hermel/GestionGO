
'use client'

import jsPDF from 'jspdf'
import {autoTable} from  'jspdf-autotable'

// Define un tipo extendido para jsPDF si autotable no está en la definición oficial.
/*interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDF;
}*/

// Tipo estructural con los campos que consume el PDF, compatible con
// los datos enriquecidos que generan tanto la página de detalle como las tablas/tarjetas.
type PdfInvoice = {
  id_factura: string;
  reference_number?: string | number;
  customer_name?: string;
  tax_type?: string;
  net_to_pay?: number;
  forma_pago: string;
  monto: number;
  state: boolean;
}

// Define los tipos de datos que la función recibirá.
// Esto mejora la legibilidad y previene errores.
type Shipment = {
  id_despacho: string;
  fecha_despacho: string;
  total_contado: number;
  total_credito: number;
  total_general: number;
}

type User = { name: string }
type Route = { ruta_desc: string }

/**
 * Genera un documento PDF para un informe de despacho y devuelve su data URI.
 * @param shipment - El objeto del despacho principal.
 * @param invoices - Un array de las facturas asociadas al despacho.
 * @param route - El objeto de la ruta.
 * @param motorista - El objeto del usuario motorista.
 * @param auxiliar - El objeto del usuario auxiliar.
 * @returns El contenido del PDF como un Data URI string.
 */
export const generateShipmentPDF = (
  shipment: Shipment,
  invoices: PdfInvoice[],
  route: Route,
  motorista: User,
  auxiliar: User
): { dataUri: string, fileName: string } => {
  // 1. Inicializa el documento PDF.
  //const doc = new jsPDF() as jsPDFWithAutoTable;
  const doc = new jsPDF();
  const pageHeight = doc.internal.pageSize.height;
  let yPos = 20; // Posición vertical inicial en la página.

  // 2. Título del Documento
  doc.setFontSize(18);
  doc.text(`Informe de Despacho #${shipment.id_despacho}`, 14, yPos);
  yPos += 10;

  // 3. Información General del Despacho
  doc.setFontSize(12);
  const shipmentDate = new Date(`${shipment.fecha_despacho}T00:00:00Z`);
  doc.text(`Fecha: ${shipmentDate.toLocaleDateString('es-ES', { timeZone: 'UTC' })}`, 14, yPos);
  yPos += 7;
  doc.text(`Ruta: ${route.ruta_desc}`, 14, yPos);
  yPos += 7;
  doc.text(`Motorista: ${motorista.name}`, 14, yPos);
  yPos += 7;
  doc.text(`Auxiliar: ${auxiliar.name}`, 14, yPos);
  yPos += 10;

  // 4. Tabla de Facturas Unificada
  if (invoices.length > 0) {
    if (yPos > pageHeight - 60) {
      doc.addPage();
      yPos = 20;
    }
    
    yPos += 5;
    doc.setFontSize(14);
    doc.text("Listado de Facturas", 14, yPos);
    yPos += 8;

    const tableColumn = ["No. Factura", "Cliente", "Tipo Cliente", "Neto a Pagar", "Forma de Pago", "Monto Pagado", "Estado"];
    const tableRows = invoices.map(inv => [
      String(inv.reference_number || inv.id_factura),
      inv.customer_name || 'N/A',
      inv.tax_type || 'N/A',
      `$${(inv.net_to_pay || 0).toFixed(2)}`,
      inv.forma_pago,
      `$${inv.monto.toFixed(2)}`,
      inv.state ? "Completado" : "Pendiente"
    ]);

   /* doc.autoTable({
      head: [tableColumn],
      body: tableRows,
      startY: yPos,
      theme: 'striped',
      headStyles: { fillColor: [3, 166, 166] }, // Color del encabezado
    });*/

    autoTable(doc,{
      head: [tableColumn],
      body: tableRows,
      startY: yPos,
      theme: 'striped',
      headStyles: { fillColor: [3, 166, 166] }, // Color del encabezado
    })


const lastTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
    yPos = (lastTableY ?? yPos) + 10;
  }


  // Si el contenido excede la página, crea una nueva.
  if (yPos > pageHeight - 40) {
    doc.addPage();
    yPos = 20;
  }

  // 5. Resumen de Totales (Cálculos dinámicos basados en el `monto` pagado)
  const totalContadoCalculado = invoices
    .filter(inv => inv.tax_type === 'Consumidor Final')
    .reduce((acc, inv) => acc + inv.monto, 0);
  
  const totalCreditoCalculado = invoices
    .filter(inv => inv.tax_type === 'Crédito Fiscal')
    .reduce((acc, inv) => acc + inv.monto, 0);
    
  const totalGeneralCalculado = totalContadoCalculado + totalCreditoCalculado;


  doc.setFontSize(14);
  doc.text("Resumen de Totales", 14, yPos);
  yPos += 10;

  doc.setFontSize(12);
  const totals = [
    { label: "Total Contado:", value: `$${totalContadoCalculado.toFixed(2)}` },
    { label: "Total Crédito:", value: `$${totalCreditoCalculado.toFixed(2)}` },
    { label: "Total General:", value: `$${totalGeneralCalculado.toFixed(2)}` }
  ];

  totals.forEach(total => {
    doc.text(total.label, 14, yPos);
    doc.text(total.value, 60, yPos);
    yPos += 7;
  });

  // 6. Pie de Página
  const pageCount = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(10);
    doc.text(`Página ${i} de ${pageCount}`, doc.internal.pageSize.width - 35, doc.internal.pageSize.height - 10);
  }
  
  // 7. Genera el data URI y el nombre del archivo.
  return {
    dataUri: doc.output('datauristring'),
    fileName: `despacho_${shipment.id_despacho}.pdf`
  };
};

    