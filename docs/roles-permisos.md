# Roles y permisos

GestiónGo usa roles para decidir qué secciones aparecen en el menú y qué acciones puede realizar cada usuario. El rol se asigna en la sección **Usuarios** y se administra desde **Roles de Usuario**.

!!! info "Cómo se interpreta el nombre del rol"
    La aplicación compara el nombre del rol en minúsculas y busca palabras clave dentro del texto. Por ejemplo, un rol llamado `Administrador` coincide con `admin`, y `Usuario Facturación` coincide con `facturacion`. Por eso, al crear o renombrar roles conviene conservar las palabras clave que se indican en esta página.

## Roles principales

| Rol (palabra clave) | Secciones que ve en el menú | Pantalla inicial | Particularidades |
| --- | --- | --- | --- |
| **Administrador** (`admin`) | Dashboard, todos los módulos operativos y de catálogo, más **Usuarios**, **Roles de Usuario** y **Test de Imágenes**. | Dashboard | Acceso total. Puede reordenar facturas, cambiar la sucursal de una entrega, actualizar desde Excel, agregar o quitar facturas del despacho y omitir la verificación de geocerca. |
| **Verificador** (`verificador`) | Generación de Ruta y Geocercas. | Generación de Ruta | Puede actualizar desde Excel y cambiar la sucursal de una entrega si accede al detalle de un despacho. |
| **Motorista** (`motorista`) | Despachos, Generación de Ruta y Mapa de Rutas. | Despachos | Solo ve los despachos donde está asignado. Puede iniciar y finalizar el recorrido, usar **Orden de Visita** y **Completar** entregas. La ubicación se valida contra la geocerca. |
| **Auxiliar** (`auxiliar`) | Despachos, Generación de Ruta y Mapa de Rutas. | Despachos | Igual que el motorista: solo ve sus despachos asignados, inicia y finaliza recorridos, completa entregas y tiene verificación de geocerca. |
| **Facturación** (`facturacion`) | Todos los módulos excepto Dashboard. | Facturación | Puede reordenar facturas, actualizar desde Excel y cambiar la sucursal de una entrega. No tiene verificación de geocerca. |
| **Bodega** (`bodega`) | Despachos. | Despachos | Ve el filtro **Pendientes / Revisados** y solo puede marcar la etapa de Bodega. |
| **Reparto** (`reparto`) | Despachos. | Despachos | Ve **Pendientes / Revisados**, solo marca la etapa de Reparto y tiene verificación de geocerca al registrar entregas. |
| **Asist. Admon.** (`asist.admon`) | Despachos y Clientes. | Despachos | Ve **Pendientes / Revisados** y solo marca su propia etapa en los despachos. |
| **Gerente Admon.** (`gerente.admon`) | Despachos. | Despachos | Ve **Pendientes / Revisados**, solo marca su etapa y puede reordenar facturas dentro de un despacho. |
| **Cobros** (`cobros`) | Despachos. | Despachos | Ve **Pendientes / Revisados** y solo marca la etapa de Cobros. |

!!! note "Otros roles"
    Los roles que no coinciden con ninguna palabra clave anterior ven todos los módulos excepto Dashboard. Al iniciar sesión se les redirige a `/`, pero el menú lateral les muestra las secciones operativas y de catálogo.

## Vista general del menú

El menú lateral cambia según el rol. Los administradores ven todas las secciones; los motoristas y auxiliares ven únicamente las herramientas de operación y mapas.

![Menú lateral de un administrador](img/roles-permisos/01-menu-admin.png)
*Figura 1. Menú lateral con todas las secciones disponibles para un administrador.*

![Menú lateral de un motorista](img/roles-permisos/02-menu-motorista.png)
*Figura 2. Menú lateral reducido para un motorista o auxiliar.*

## Permisos especiales por acción

Además del menú, algunas acciones tienen validaciones adicionales dentro de la pantalla:

| Acción | Roles permitidos |
| --- | --- |
| Crear, editar o eliminar clientes | Roles con acceso a **Clientes** (Administrador, Facturación, Asist. Admon. y otros roles no restringidos). |
| Crear, editar o eliminar geocercas | Roles con acceso a **Geocercas** (Administrador, Verificador, Facturación y otros roles no restringidos). |
| Importar facturas desde Excel | Roles con acceso a **Facturación**. |
| Asignar facturas a un despacho | Roles con acceso a **Facturación por Despacho**. |
| Reordenar facturas | Administrador, Facturación y Gerente Admon. |
| Cambiar la sucursal de una factura en el detalle del despacho | Administrador, Verificador y Facturación. |
| **Actualizar desde Excel** en el detalle del despacho | Administrador, Verificador y Facturación. |
| **Agregar Factura** o quitar una factura del despacho | Solo Administrador. |
| **Iniciar** y **Finalizar** recorrido | Motorista y Auxiliar. |
| **Completar** una entrega | Motorista y Auxiliar. |
| Verificación de ubicación por geocerca | Motorista, Auxiliar y Reparto (el Administrador la omite). |
| Crear o editar usuarios y roles | Administrador (con la excepción de lectura para el rol exacto `usuariofacturacion`). |

!!! warning "Cambios de rol"
    El rol se guarda en la sesión del navegador al iniciar sesión. Si un administrador cambia el rol de un usuario, este debe cerrar sesión y volver a entrar para ver el menú y los permisos actualizados.

!!! tip "Recomendación"
    Asigna el rol **Administrador** solo a personas que realmente necesiten gestionar usuarios, catálogos y facturas. Para el trabajo diario de entregas, usa roles operativos como Motorista o Auxiliar.
