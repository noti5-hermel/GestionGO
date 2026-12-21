# Configuración

La sección **Configuración** reúne los catálogos que se usan en clientes y facturación: **Términos de Pago** e **Impuestos**.

## Roles con acceso

Disponible para **Administrador**, **Facturación** y otros roles no restringidos. No aparece para Verificador, Motorista, Auxiliar ni roles operativos restringidos.

## Términos de Pago

![Catálogo de términos de pago](img/configuracion/01-terminos-pago.png)
*Figura 1. Pestaña de Términos de Pago.*

1. Abre la pestaña **Términos de Pago**.
2. Haz clic en **Añadir Término** o en el icono de lápiz de un término existente.
3. Completa:
   - **ID Término**: número entero positivo. En edición no se puede cambiar.
   - **Descripción**: texto del término, por ejemplo `Pago requerido en 15 días.`
4. Haz clic en **Guardar Término** o **Guardar Cambios**.

Los términos de pago se usan en el formulario de clientes y en la importación de facturas (se buscan por descripción). Si la descripción del Excel no coincide, la importación usa el primer término del catálogo.

## Impuestos

![Catálogo de impuestos](img/configuracion/02-impuestos.png)
*Figura 2. Pestaña de Impuestos.*

1. Abre la pestaña **Impuestos**.
2. Haz clic en **Añadir Impuesto** o en el icono de lápiz de un impuesto existente.
3. Completa:
   - **ID Impuesto**: número entero positivo. En edición no se puede cambiar.
   - **Descripción**: nombre del impuesto, por ejemplo `Impuesto al Valor Agregado 15%`.
4. Haz clic en **Guardar Impuesto** o **Guardar Cambios**.

!!! warning "Nombres de impuestos y totales"
    Los totales del despacho distinguen **Consumidor Final** y **Crédito Fiscal** por el texto de la descripción del impuesto. La importación de facturas también busca descripciones que contengan `consumidor` o `crédito`. Evita cambiar esos nombres por otros que no incluyan esas palabras, porque las facturas podrían dejar de clasificarse correctamente en los totales de contado y crédito.

## Eliminar un término o impuesto

Haz clic en el icono de papelera y confirma. Si el registro está asociado a clientes u otros datos, el sistema muestra **No se puede eliminar ... porque está asociado a otros registros.** Los catálogos no tienen paginación; se muestran todos los registros.
