# Facturación por Despacho

La sección **Facturación por Despacho** permite asignar facturas a un despacho, editar la forma de pago y el comprobante de cada entrega, y definir el orden de visita de las facturas.

## Roles con acceso

Disponible para **Administrador**, **Facturación** y otros roles no restringidos. Los botones de reordenamiento solo se muestran a **Administrador**, **Facturación** y **Gerente Admon.**

## Vista general

![Listado de facturación por despacho](img/facturacion-por-despacho/01-listado.png)
*Figura 1. Listado de facturas asignadas a despachos con filtros y acciones.*

En la cabecera encontrarás:

- **Ordenar facturas**: visible para los roles que pueden reordenar. Abre el diálogo de ordenamiento con arrastrar y soltar.
- **Asignar Facturas**: abre la **Asignación Masiva de Facturas**.

Los filtros disponibles son:

- **Filtrar por Despacho**
- **Filtrar por monto >=**
- **Fecha de Entrega**
- **Filtrar por Pago**
- **Filtrar por Estado**
- **Limpiar Filtros**

La tabla muestra **No. Factura**, **ID Despacho**, **Orden**, **Comprobante**, **Fecha Entrega**, **Forma de Pago**, **Monto**, **Estado** y **Acciones**. El pie indica cuántos registros se muestran del total; usa los filtros para acotar la lista.

En **Acciones** puedes mover la factura arriba o abajo (si tu rol puede reordenar), editarla o eliminarla del despacho.

## Asignar facturas a un despacho

![Asignación masiva de facturas](img/facturacion-por-despacho/02-asignacion-masiva.png)
*Figura 2. Diálogo de asignación masiva con selección de despacho y facturas disponibles.*

1. Haz clic en **Asignar Facturas**.
2. En **1. Seleccione un despacho...**, elige un despacho. Solo aparecen los despachos con recorrido en estado **pendiente** (aún no iniciados ni finalizados).
3. Revisa la tabla de facturas disponibles. Puedes buscar por factura, referencia o cliente y filtrar por **Fecha Importación**.
4. Marca las facturas que quieres asignar. Puedes usar la casilla de la cabecera para seleccionar todas las facturas visibles.
5. Haz clic en **Asignar N Factura(s)**.

### Qué facturas aparecen como disponibles

Una factura aparece en la lista cuando cumple estas condiciones:

- No está asignada a ningún otro despacho.
- Su cliente está dentro de la geocerca de la ruta del despacho seleccionado, o la factura no tiene geocerca registrada.
- No se filtra por fecha del despacho: la fecha del despacho y la fecha de importación son independientes. El campo **Fecha Importación** solo sirve para acotar la búsqueda.

Al asignar, cada factura se guarda con la **geocerca primaria** del cliente (o sin geocerca si el cliente no tiene una), monto `0`, estado **Pendiente** y forma de pago **Efectivo**. Después se recalculan los totales del despacho.

!!! note "Facturas ya asignadas"
    Si una factura no aparece en la asignación masiva, revisa que no esté ya asociada a otro despacho y que el cliente pertenezca a la ruta o no tenga geocerca.

## Ordenar las facturas de un despacho

![Diálogo para ordenar facturas](img/facturacion-por-despacho/03-ordenar-facturas.png)
*Figura 3. Ordenamiento manual de facturas con arrastrar y soltar.*

1. Haz clic en **Ordenar facturas**.
2. Selecciona un despacho en el desplegable.
3. Arrastra las facturas desde el asa para definir el orden de entrega.
4. El orden se guarda automáticamente al soltar.
5. Haz clic en **Listo** para cerrar.

También puedes usar las flechas de la columna **Acciones** en la tabla principal para mover una factura arriba o abajo dentro de su despacho.

## Editar una factura del despacho

![Editar facturación por despacho](img/facturacion-por-despacho/04-editar-factura.png)
*Figura 4. Formulario para actualizar el comprobante, pago, monto y estado de una factura.*

1. Haz clic en el icono de lápiz de la fila.
2. En el diálogo **Editar Facturación por Despacho**:
   - **Despacho ID** y **Factura**: solo lectura.
   - **Comprobante**: puedes subir una imagen del comprobante.
   - **Forma de Pago**: **Efectivo**, **Tarjeta**, **Transferencia**, **Cheque**, **Quedan**, **Firma**, **Credito** o **Devolucion**.
   - **Monto**: si la factura aún no tiene monto registrado, se precarga con el **Neto a Pagar**.
   - **Estado**: **Completado** o **Pendiente**.
3. Haz clic en **Guardar Cambios**.

Al guardar se recalculan los totales del despacho. El comprobante se almacena en el bucket `comprobante` de Supabase Storage.

## Eliminar una factura del despacho

Haz clic en el icono de papelera y confirma. La factura no se elimina del sistema de facturación: solo se quita la asociación con ese despacho. Luego se recalculan los totales.
