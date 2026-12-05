# Tienda Mixta Río Piedras

## V19 · Confirmación rápida de entrega

- Los estados Pendiente, En preparación y Entregado se seleccionan directamente desde la tarjeta del pedido.
- Entregado se representa con una casilla tipo botón que se marca en verde.
- Si se desmarca, el pedido vuelve al estado anterior (Pendiente o En preparación); si no tenía estado previo, vuelve a Pendiente.
- Cada cambio incrementa la revisión del pedido y queda listo para sincronizarse con Drive.

## V18 · Rediseño visual

- Paleta de marca: amarillo muestreado de la imagen original de la mascota (`#F5CE45`).
- Cabecera sólida, navegación y paneles con jerarquía visual refinada.
- Ilustraciones SVG individuales para los 11 productos del menú y las 6 adiciones.
- Recursos gráficos locales precargados por el service worker para conservar su disponibilidad sin conexión.
- Cambios exclusivamente visuales: no se modificaron `logic.js`, `Code.gs`, los identificadores, precios, estructuras de pedidos ni sincronización.

**Versión 19 · rediseño visual V18 más control reversible de entrega**

Aplicación web para registrar pedidos, domicilios, pagos, productos, conciliación de pedidos de tienda y cierre diario. Está pensada para tablet y computador, y puede conservar una copia local para seguir registrando cuando se cae Internet.

## Archivos del proyecto

- `index.html`: interfaz y operación de la aplicación.
- `logic.js`: cálculos y normalización de pedidos, compartidos por la aplicación y las pruebas.
- `Code.gs`: servicio de Google Apps Script que usa Google Sheets como registro central.
- `sw.js`: caché de la aplicación para abrirla sin conexión después de la primera carga.
- `manifest.webmanifest`: instalación como aplicación web.
- `mascota-rio-piedras.jpg`: imagen de marca.
- `assets/icons/`: ilustraciones vectoriales individuales de productos y adiciones.
- `tests/logic.test.js`: pruebas de cálculos y migración.

## Interfaz visual V18

La interfaz adopta la referencia visual compartida: cabecera amarilla, navegación azul marino, paneles blancos, tarjetas de producto con ilustraciones SVG específicas para cada producto y adición, jerarquía tipográfica más marcada y una distribución de productos/comanda en dos columnas en escritorio. En pantallas pequeñas se apila en una sola columna. Los cambios son visuales y no modifican los cálculos ni los flujos de pago.

## Funciones incluidas

### Pedidos

- Menú inicial de 11 productos y 6 adiciones.
- Productos libres con nombre, precio y cantidad, sin alterar el catálogo fijo.
- Nombre de cliente o mesa obligatorio.
- Selección de varias salsas mediante botones: Rosada, Ajo, Piña, Tártara, BBQ, Tomate, Mostaza, Aguacate, Maíz, Brasa ahumada, Búfalo y Sin salsas.
- Los pedidos anulados desaparecen de Pedidos activos y pasan a la Papelera. Desde allí se pueden recuperar sin perder su historial ni su identificador.
- Pago en efectivo, transferencia o mixto.
- Origen del pedido: tienda o venta directa.
- Edición de una comanda existente sin crear otro ID ni otra fila en Sheets.
- Estados: Pendiente, Preparando y Entregado.
- Anulación con papelera recuperable, fecha de anulación y restauración.

### Domicilios

Tarifas configuradas:

| Zona | Tarifa por destino |
|---|---:|
| Río Piedras | $1.000 |
| Conurbano | $2.000 |
| Afueras | $6.000 |

Una comanda puede registrar cantidades en más de una zona. El cierre cuenta destinos y suma la tarifa correspondiente a cada uno. Los pedidos antiguos con domicilio de Conurbano o Afueras se migran automáticamente desde sus campos anteriores.

### Cierre de caja

- Productos y adiciones por separado de domicilios.
- Total facturado sin duplicar domicilios.
- Efectivo, transferencias y pagos sin clasificar.
- Ventas de tienda y ventas directas.
- Dinero de tienda pendiente de conciliar y ya conciliado.
- Cantidad de hamburguesas en combo, arepas en combo y gaseosas asociadas.
- Costo de gaseosas a $3.500 por combo.
- Exportación CSV con una fila por pedido, para evitar repetir el total cuando una comanda tiene varios productos.
- Respaldo JSON completo e importación combinada por ID, sin borrar pedidos locales.

**Nota sobre combos:** el valor restante después de descontar la gaseosa no es utilidad neta. No descuenta ingredientes, mano de obra, empaques ni otros costos.

## Actualizar una instalación existente sin perder datos

Hazlo en este orden. No saltes la copia de seguridad porque las ventas reales no son material de laboratorio.

### 1. Descargar y conservar los datos actuales

1. Abre la aplicación actual en el dispositivo donde se registran las ventas.
2. Entra a **Cierre de caja** y descarga el respaldo JSON.
3. Conserva ese archivo en una ubicación segura.
4. Abre Google Sheets y crea una copia de la hoja de cálculo actual.
5. No borres ni renombres la pestaña `Pedidos`, ni elimines las columnas `ID` y `Revisión`.

La nueva aplicación conserva la clave local `comandas_tablet_v1` y migra los pedidos que ya están en ese navegador. La copia JSON y la hoja son respaldos adicionales.

### 2. Actualizar GitHub Pages

1. Descomprime el ZIP de esta versión.
2. En el repositorio `comandas-rio-piedras`, reemplaza los archivos de la raíz por los de esta carpeta.
3. Sube también `logic.js`, `sw.js` y `manifest.webmanifest`. No basta con reemplazar únicamente `index.html`.
4. Conserva `mascota-rio-piedras.jpg`.
5. Haz commit en la rama `main`.
6. Espera a que GitHub Pages termine de publicar.
7. Abre la aplicación y recarga. Si ves la versión anterior, cierra la pestaña y vuelve a abrirla; el service worker puede tardar un ciclo en actualizar su caché.

### 3. Actualizar Apps Script y conservar la URL

1. Abre la hoja privada de Google Sheets y entra a **Extensiones → Apps Script**.
2. Haz una copia del código anterior si deseas conservarlo como respaldo.
3. Reemplaza el contenido de `Code.gs` por el nuevo archivo `Code.gs`.
4. Verifica que la propiedad de script `CLAVE_PRIVADA` siga configurada. No la pegues en GitHub ni en el chat.
5. Ejecuta `configurar` una vez y concede permisos si Google los solicita.
6. Comprueba que la pestaña `Pedidos` conserva sus filas anteriores y que aparecen tres columnas técnicas nuevas al final: `Pedido JSON`, `Revisión central` y `Último dispositivo`.
7. En **Implementar → Gestionar implementaciones**, edita la implementación existente, selecciona **Nueva versión** y actualiza. Conserva la misma URL `/exec`.
8. No crees otra hoja ni borres las filas existentes.

El script añade las columnas técnicas al final; no reemplaza las columnas históricas ni elimina pedidos. Los registros anteriores se pueden reconstruir con los campos que ya tenían. Los pedidos antiguos no contienen una marca de conciliación de tienda ni las salsas seleccionadas, por lo que esos datos históricos no se inventan.

### 4. Conectar cada dispositivo

1. Abre la nueva aplicación en el computador o tablet.
2. Entra a **Drive y sincronización**.
3. Pega la URL `/exec` que ya utilizabas y la clave privada configurada en Apps Script.
4. Pulsa **Guardar conexión** y espera la primera descarga.
5. Repite la configuración en cada dispositivo autorizado.
6. Comprueba que ambos muestran los mismos pedidos.
7. Crea un pedido de prueba desde el dispositivo A y confirma que aparece en el B.
8. Edita ese pedido desde el B y comprueba que se actualiza en A y en la misma fila de Sheets.
9. Elimina o anula el pedido de prueba cuando termines.

La sincronización descarga el historial central y envía cambios locales. Si dos dispositivos editan simultáneamente el mismo pedido, se presenta un conflicto con la posibilidad de usar la versión de Drive o conservar la versión local. Los pedidos distintos pueden registrarse desde varios dispositivos.

## Seguridad y límites

- Usa una cuenta Google exclusiva del negocio como propietaria de la hoja y del Apps Script.
- La clave compartida de Apps Script es un control básico, no autenticación individual ni seguridad empresarial. La aplicación no incorpora todavía inicio de sesión Google por usuario.
- El endpoint web de Apps Script se publica con acceso para cualquier persona porque GitHub Pages no inicia sesión en la cuenta propietaria. La clave se envía en las solicitudes y se almacena localmente en los dispositivos configurados.
- No almacenes números de tarjetas, claves bancarias ni información financiera sensible de clientes.
- Google Sheets es el registro central; cada navegador conserva además su copia local. El modo offline requiere haber abierto la aplicación al menos una vez con conexión.
- El historial de pedidos sí se sincroniza entre dispositivos. El catálogo editable (nombres, precios y productos agregados) todavía es local por dispositivo; replica esos cambios manualmente en cada equipo para mantener el mismo menú.
- La sincronización requiere Internet y puede tardar algunos segundos. Revisa el indicador de Drive si hay pedidos pendientes.
- El respaldo JSON y la copia de Google Sheets deben conservarse periódicamente.
- No se ha migrado a Firebase ni se ha implementado autenticación individual. Eso requiere crear y configurar un proyecto externo con credenciales propias del negocio.

## Menú inicial

| Producto | Precio |
|---|---:|
| Hamburguesa | $16.000 |
| Hamburguesa con papas | $20.000 |
| Hamburguesa en combo | $23.000 |
| Arepa | $16.000 |
| Arepa con papas | $20.000 |
| Arepa en combo | $23.000 |
| Salchipapa especial | $25.000 |
| Tocipapa | $25.000 |
| Salchilonganiza | $25.000 |
| Salchipapa sencilla | $17.000 |
| Chuzo de pollo | $22.000 |

Adiciones: queso $4.000, tocineta $6.000, salchicha $6.000, carne $6.000, papas $5.000 y huevos $2.000.

## Pruebas locales

Con Node.js instalado, desde la raíz del proyecto ejecuta:

```bash
node tests/logic.test.js
node tests/apps_script.test.js
node tests/structure.test.js
node tests/visual-assets.test.js
```

Estas pruebas verifican los cálculos de domicilios, pagos, combos, conciliación y migración de pedidos antiguos. También conviene ejecutar las pruebas operativas de la sección siguiente en un dispositivo real.

## Lista de aceptación antes de usar en una noche de ventas

- [ ] Crear pedidos de efectivo, transferencia y mixtos.
- [ ] Registrar una comanda con varios destinos de domicilio.
- [ ] Editar un pedido y confirmar que conserva su ID.
- [ ] Cambiar estados Pendiente → Preparando → Entregado.
- [ ] Anular un pedido y comprobar que no entra en el cierre.
- [ ] Registrar pedidos de tienda y marcar su conciliación.
- [ ] Verificar el costo de gaseosas con varios combos.
- [ ] Cerrar y abrir el navegador, y comprobar que el historial local sigue ahí.
- [ ] Desconectar Internet, registrar un pedido y confirmar que queda pendiente.
- [ ] Recuperar Internet y confirmar el respaldo en Sheets.
- [ ] Crear pedidos desde dos dispositivos y verificar la descarga cruzada.
- [ ] Modificar el mismo pedido en dos dispositivos y comprobar que aparece el conflicto.
- [ ] Importar un JSON de respaldo y verificar que no se borren pedidos locales.
- [ ] Comparar el cierre de caja con el efectivo y las transferencias reales.

**Estado de validación de esta entrega:** el código y las pruebas de lógica pueden verificarse localmente. La conexión real con tu hoja, la publicación en GitHub Pages y las pruebas con dos dispositivos requieren ejecutarse desde tus cuentas y equipos; no se consideran verificadas hasta completar la lista anterior.


## V19 - Confirmación rápida de entrega

En la lista de pedidos, el estado se controla con botones directos: Pendiente, En preparación y Entregado. El control Entregado funciona como una casilla reversible: al marcarlo se pone verde y al desmarcarlo restaura el estado previo (Pendiente o En preparación). Si el pedido no tenía un estado previo guardado, vuelve a Pendiente. Cada cambio se guarda localmente y queda en cola para sincronización con Drive.
