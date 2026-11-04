# Anexo: Propuestas de Innovación y Roadmap Futuro

Este documento recopila las **propuestas de mejora estratégica y funcionalidades avanzadas** ideadas para el ecosistema **PhoneFix**. Son iniciativas surgidas del análisis de negocio que quedan documentadas como visión de evolución futura para el cliente y el equipo de desarrollo.

---

## 1. Portal Público de Seguimiento por Código QR (Para el Cliente)

### A. Diagnóstico y Dolor Actual
En los talleres de Montero y Santa Cruz, una de las mayores pérdidas de tiempo del personal de mostrador y técnicos es contestar llamadas telefónicas y mensajes de WhatsApp constantes de clientes preguntando: *«¿Ya está listo mi teléfono?»*.

### B. Solución Propuesta
Incorporar en el comprobante impreso (o enviado por WhatsApp) un **código QR único de seguimiento**:

```
[Cliente escanea código QR del ticket desde su casa]
                         │
                         ▼
   https://app.phonefix.com/tracking/TKT-042
                         │
        (Página web pública, ligera y solo lectura)
```

### C. Elementos de la Vista Pública de Seguimiento:
* **Barra de Progreso en 4 Fases en Tiempo Real:**  
  `[1. Recibido] ➔ [2. En Diagnóstico] ➔ [3. En Mesa de Reparación] ➔ [4. Listo para Retiro ✅]`
* **Ficha del Dispositivo:** Marca, modelo, color y trabajo autorizado.
* **Transparencia Financiera:** Presupuesto total acordado, seña ya pagada y saldo exacto que debe llevar al recoger su equipo.
* **Banner de Entrega:** Si el estado cambia a *Listo para Retiro*, se destaca en verde con la dirección del taller, ubicación en Google Maps y horarios de atención.

---

## 2. Flujo de "Reingreso por Garantía" (RMA de Taller)

### A. Diagnóstico
Actualmente, PhoneFix otorga **3 semanas de garantía estándar** (o hasta 3 meses en repuestos OLED/Originales). Si un cliente retorna a los 10 días porque el táctil falló o la batería no retiene carga:
* Si el recepcionista crea una nueva orden, el sistema la computaría erróneamente como un nuevo ingreso financiero e intentaría cobrar de nuevo.

### B. Propuesta Técnica
* Agregar en el historial de órdenes un botón: **`[ Registrar Reingreso por Garantía ]`**.
* Vinculado directamente al ticket original (`Garantía de Ticket #TKT-XXX`).
* **Reglas Financieras del Reingreso:**
  * Cobro al cliente: **Bs. 0.00** estricto.
  * Si el equipo requiere sustituir nuevamente la pieza: el costo del repuesto se imputa como **gasto/pérdida interna del taller** o se asocia a un reclamo de cambio con la caseta comercial que vendió la pieza.
  * Mantiene intactas las métricas de ingresos reales en el Libro Contable sin inflar ventas ficticias.

---

## 3. Vales Provisionales de Caja Chica (Dinero en Tránsito)

### A. Diagnóstico
Con frecuencia, los técnicos retiran efectivo físico de la gaveta (ej: Bs. 150) para ir a buscar repuestos a casetas del Comercial Chiriguano, La Ramada o Mercado Central. Durante los 60 a 90 minutos que el técnico tarda en comprar y regresar, ese dinero "desaparece" de la gaveta física sin comprobante de respaldo.

### B. Propuesta Técnica
* **Creación de Vale de Salida Provisional:**  
  El encargado genera un vale indicando: monto retirado, técnico responsable y motivo (*ej: "Compra de pantalla Moto G22"*).
* **Liquidación del Vale al Regresar:**  
  1. Si compró el repuesto: el técnico entrega el recibo de la caseta, se registra el egreso formal y se devuelve el sobrante de dinero a la gaveta.
  2. Si no había el repuesto: el técnico devuelve los Bs. 150 íntegros a la gaveta y el vale se anula sin alterar el balance de caja.

---

## 4. Plantillas Dinámicas de WhatsApp con 1 Clic

### A. Propuesta
Evolucionar el botón de enlace WhatsApp (`wa.me`) actual para que genere **mensajes automáticos personalizados con el nombre del cliente, modelo y montos exactos** según el estado de la orden:

1. **Plantilla: Cotización / Presupuesto Pendiente:**  
   > *«Hola [Nombre del Cliente], te saludamos de PhoneFix. Ya desarmamos tu [Samsung Galaxy A54] y el diagnóstico es: [falla encontrada]. El costo de reparación es de Bs. [Monto Total]. ¿Nos autorizas a proceder con la instalación del repuesto? Saludos.»*
2. **Plantilla: Equipo Listo para Retiro:**  
   > *«¡Buenas noticias [Nombre]! Tu [Samsung Galaxy A54] ya está 100% reparado y probado en PhoneFix ✅. Puedes pasar a recogerlo en nuestros horarios de atención. Saldo pendiente a cancelar: Bs. [Saldo]. ¡Te esperamos!»*
3. **Plantilla: Alerta Preventiva de Abandono (Día 30 y 60):**  
   > *«Estimado(a) [Nombre], le recordamos que su [Samsung Galaxy A54] se encuentra listo para retiro desde hace [X] días en nuestro taller. Por favor pase a recogerlo para evitar recargos por almacenaje según la política de servicio. Gracias.»*

---

## 5. Historial Clínico del Dispositivo por IMEI

### A. Propuesta
Dado el alto volumen de compra y venta de teléfonos usados en Montero y Santa Cruz, permitir que la búsqueda por **IMEI** despliegue una **hoja de vida técnica del aparato**, incluso si ingresa con un cliente diferente:
* Fechas de ingresos anteriores.
* Técnicos que intervinieron el equipo previamente.
* Historial de piezas sustituidas (pantallas cambiadas, transplantes de circuito de carga, baños químicos por humedad).
* **Beneficio:** Alerta al técnico si el equipo ya fue intervenido en otros talleres o si es propenso a fallas crónicas antes de cotizar.

---

## 6. Reporte de Auditoría y Calidad por Caseta / Proveedor

### A. Propuesta
Aprovechar el registro del proveedor en cada repuesto imputado para generar un informe para el dueño del taller:
* **Volumen de compra mensual:** Total en bolivianos comprado a cada caseta (Chiriguano, Ramada, Montero).
* **Tasa de Garantías por Proveedor:** Identificar qué casetas venden repuestos con fallas recurrentes y qué proveedores ofrecen la mejor calidad.
* **Beneficio:** Permite negociar mejores precios mayoristas y descartar proveedores de piezas defectuosas.

---

## 7. Próximas Actualizaciones y Mejoras Técnicas (Backlog Inmediato)

Este apartado registra los requerimientos prioritarios acordados para las siguientes sesiones de desarrollo:

### 1. Sistema de Búsqueda y Autocompletado Modular (Marcas, Modelos, Colores)
* **Objetivo:** Optimizar líneas de código en [`NewOrderPage.tsx`](file:///d:/proyectoPF/phone-fix-frontend/src/features/reception/pages/NewOrderPage.tsx) y unificar los selectores en componentes modulares reutilizables.
* **Detalles Técnicos:**
  * **Componente Modular `SmartCombobox`:** Aislar la lógica de filtrado, historial previo, `<datalist>` o desplegable interactivo en un componente independiente para marcas, modelos y fallas frecuentes.
  * **Selector Visual de Colores:** En lugar de solo escribir texto libre, ofrecer una paleta de colores con muestras visuales de tonos comunes en telefonía (Negro, Blanco/Plata, Azul Marino, Verde Esmeralda, Dorado/Oro Rosa, Púrpura, Gris Espacial) permitiendo seleccionar con 1 clic o escribir un color personalizado.

### 2. Registro Fotográfico de los 6 Lados del Dispositivo (Captura Móvil Sincronizada estilo AirTM)
* **Objetivo:** Documentar el estado físico de entrada mediante fotos de los 6 lados del teléfono:
  1. Frontal (pantalla)
  2. Trasero (tapa y cámaras)
  3. Borde Superior
  4. Borde Inferior (puerto de carga y altavoz)
  5. Lateral Izquierdo (botones / bandeja SIM)
  6. Lateral Derecho (botón de encendido / huella)
* **Arquitectura de Captura Remota (PC $\leftrightarrow$ Celular):**
  * Si el recepcionista atiende desde la PC de escritorio (sin cámara idónea), la pantalla genera un **Código QR de Sesión Temporal** (`/camera-session/{sessionId}`).
  * El recepcionista escanea el QR con su celular (o el del taller).
  * En el celular se abre una interfaz web ligera PWA que activa la cámara trasera con una guía visual de encuadre para cada uno de los 6 lados.
  * Cada foto tomada se sube directamente a **MinIO S3** y notifica a la PC en tiempo real (vía WebSockets, SSE o polling reactivo), apareciendo al instante en el formulario de la PC sin tener que transferir archivos manualmente por WhatsApp o cable.

### 3. Bloqueo de Recepción por Caja Cerrada (Control Financiero Estricto)
* **Regla de Negocio:** No se debe permitir llenar ni registrar formularios de recepción si la **Caja Diaria** no ha sido abierta previamente.
* **Implementación:**
  * **Frontend:** Si no existe una sesión de caja activa con estado `ABIERTA`, el formulario de recepción se bloquea mostrando un aviso claro: `🔒 Caja Diaria Cerrada. Debes abrir la caja del día antes de poder recibir dispositivos o registrar anticipos`. Incluye botón directo `[ Ir a Apertura de Caja ]`.
  * **Backend (GraphQL):** Validación en la mutación `createRepairOrder`: rechaza la transacción con código `BOX_CLOSED_ERROR` si se intenta recibir una orden o registrar dinero sin caja abierta.

### 4. Libro Contable: Agrupación y Métricas por Trabajos / Dispositivos
* **Objetivo:** Facilitar la lectura gerencial de la rentabilidad del taller.
* **Diseño:**
  * **Mantener Movimientos Individuales:** Conservar la tabla cronológica actual (auditoría estricta de cada ingreso, egreso, QR y efectivo).
  * **Nueva Pestaña / Filtro "Por Trabajos & Dispositivos":** Una vista consolidada que agrupa todos los movimientos asociados a una misma Orden de Servicio:
    * Total ingresado por el cliente (Anticipo + Saldo al retirar).
    * Costo acumulado de repuestos imputados (compras en casetas / insumos de almacén).
    * **Margen Neto Real del Trabajo:** (Ingresos Cliente - Gastos Repuestos = Ganancia Neta).
    * Filtros por Técnico asignado, Marca de dispositivo o Tipo de trabajo (Pantalla, Placa, Batería).


