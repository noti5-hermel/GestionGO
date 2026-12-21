# Facturación

La sección **Facturación** permite crear, editar, eliminar, buscar e importar facturas. La importación desde Excel admite varias hojas: cada hoja se procesa como un despacho y genera sus facturas.

## Roles con acceso

Disponible para **Administrador**, **Facturación** y otros roles no restringidos. No aparece para Verificador, Motorista, Auxiliar ni roles operativos restringidos.

## Vista general

![Listado de facturas](img/facturacion/01-listado.png)
*Figura 1. Listado de facturas con filtros, paginación y acciones.*

En la parte superior están los botones:

- **Descargar Plantilla**: descarga `plantilla_facturacion.xlsx` con la estructura esperada por el importador.
- **Importar desde Excel**: abre el selector de archivos para importar facturas y despachos.
- **Nueva Factura**: abre el formulario de creación manual.

La tabla muestra **No. Factura**, **Referencia**, **NIF**, **Ruta**, **Neto a Pagar**, **Término**, **Fecha**, **Fecha Import.**, **Estado** y **Acciones**. Puedes buscar por factura, referencia o cliente, filtrar por fecha de entrega e importación, y limpiar los filtros con **Limpiar**. La paginación muestra de 10 en 10 registros.

## Crear o editar una factura

![Formulario de factura](img/facturacion/02-nueva-factura.png)
*Figura 2. Formulario para crear o editar una factura.*

1. Haz clic en **Nueva Factura** o en el icono de lápiz de una factura existente.
2. Completa los campos:
   - **No. Factura**: número o identificador único. En edición no se puede modificar.
   - **No. Referencia**: referencia de la factura.
   - **Código Cliente**: búscalo y selecciónalo; al hacerlo se completan automáticamente el nombre, la ruta y el término de pago.
   - **Nombre Cliente**, **Ruta** y **Descripción Término**: se muestran como campos de solo lectura.
   - **NIF**: número de identificación fiscal.
   - **Subtotal**, **Venta Total**, **Total General**, **Pago** y **Neto a Pagar**: valores numéricos.
   - **Fecha**: fecha de la factura.
   - **Estado**: **Completado** o **Pendiente**.
3. Haz clic en **Guardar Factura** o **Guardar Cambios**.

!!! note "Facturas creadas manualmente"
    Una factura creada manualmente no queda asociada a ningún despacho. Para incluirla en un despacho, asígnala desde **Facturación por Despacho** con el botón **Asignar Facturas**.

## Importar facturas desde Excel

La importación está diseñada para archivos con una o varias hojas. Cada hoja representa un despacho:

- **Fila 1**: en la columna B se escribe el nombre de la ruta y en la columna D la fecha del despacho.
- **Fila 2**: separadora (puede estar vacía).
- **Fila 3**: encabezados de las facturas.
- **Fila 4 en adelante**: datos de cada factura.

Encabezados esperados en la fila 3:

| Columna | Encabezado | Contenido |
| --- | --- | --- |
| A | `Code` | Código del cliente. |
| B | `Invoice Number` | Número de factura. |
| C | `Customer Name` | Nombre del cliente. |
| D | `Tax ID Number` | NIF. |
| E | `Your Reference` | Referencia. |
| F | `Transaction ID` | Fecha de la factura. |
| G | `Subtotal` | Subtotal. |
| H | `Total Sales Tax` | Impuesto sobre ventas. |
| I | `Grand Total` | Total general. |
| J | `Payment Total` | Pago. |
| K | `Net To Pay` | Neto a pagar. |
| L | `Terms Description` | Término de pago. |

![Plantilla de importación de facturación](img/facturacion/03-plantilla-excel.png)
*Figura 3. Estructura de la plantilla de facturación: ruta y fecha en la fila 1, encabezados en la fila 3 y datos desde la fila 4.*

### Pasos para importar

1. Haz clic en **Descargar Plantilla** para obtener un archivo de ejemplo con la estructura correcta.
2. Completa una hoja por cada despacho que quieras crear.
3. Haz clic en **Importar desde Excel** y selecciona el archivo.
4. El sistema procesa todas las hojas con ruta y fecha válidas y muestra un resumen con la cantidad de clientes gestionados, despachos creados y facturas procesadas.

### Qué hace la importación

- Busca la ruta por su **descripción** en el catálogo de rutas. Si la ruta no existe o falta la fecha del despacho, la hoja se omite.
- Crea o actualiza los clientes que aparecen en las hojas. El impuesto se determina por el NIF: si tiene un NIF distinto de `0` o `N/A`, se usa el impuesto de crédito fiscal; si no, el de consumidor final. El término de pago se busca por descripción y, si no coincide, se usa el primero del catálogo.
- Crea un **despacho** por hoja con la ruta y fecha indicadas, y marca la etapa de Facturación como completada.
- Crea o actualiza las facturas por **Invoice Number** y las asigna automáticamente al despacho creado, con monto `0`, estado **Pendiente** y forma de pago **Efectivo**.
- Calcula el **total general** del despacho como la suma de los valores **Net To Pay**.

!!! warning "Importación parcial"
    Si una hoja no tiene ruta válida, fecha o facturas con código de cliente, se omite. Si alguna factura no pasa la validación, la importación puede finalizar como **Importación Parcial**; revisa el mensaje y las facturas cargadas.

## Eliminar una factura

Usa el icono de papelera y confirma la acción. La eliminación es permanente y puede afectar a despachos que tengan la factura asociada.
