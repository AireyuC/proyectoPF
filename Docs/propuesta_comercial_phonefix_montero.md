# Propuesta Comercial y Modelo de Cobranza: Sistema PhoneFix
**Cliente:** Taller de Servicio Técnico y Venta de Repuestos (Montero, Santa Cruz)  
**Tipo de Cambio de Referencia:** **1 USD = 11.90 Bs**  
**Modalidad:** Sistema a Medida / Despliegue en Servidor VPS Privado (Single-Tenant)  
**Infraestructura de Red:** VPS Contabo + DuckDNS (SSL HTTPS Gratuito de por vida)

---

## 1. Fase de Prueba: Piloto en Producción (2 a 3 Semanas)

Para que el taller pruebe el sistema en su día a día real sin asumir un riesgo económico fuerte, y para que tú puedas monitorizar la concurrencia, carga de fotos a MinIO y cuadre de caja:

### Desglose de Insumos y Costos Reales de Arranque:
* **Servidor VPS Contabo (Cloud VPS 4):**
  * Plan base: \$5.28 USD / mes.
  * Ubicación EE.UU. (baja latencia para Bolivia, ~110 ms): +1.55 € ($\approx$ \$1.65 USD).
  * **Costo Real del VPS:** **\$6.93 USD / mes $\approx$ 83 Bs / mes** *(o ~63 Bs si se elige sin costo adicional en Alemania).*
* **Nombre de Dominio Web (DuckDNS):** **0 Bs** (Gratuito de por vida, ej: `phonefix-montero.duckdns.org`).
* **Certificado de Seguridad SSL HTTPS (Caddy):** **0 Bs** (Automático, candado verde y cámaras móviles habilitadas).
* **Copias de Seguridad (Backups) a Google Drive:** **0 Bs** (Automatizadas con Rclone a tu cuenta personal).

### Pago por Puesta a Punto y Prueba (Setup Piloto):
Para iniciar la prueba, el cliente abona un desembolso inicial mínimo que cubre el costo de la nube y tu tiempo de configuración técnica:

| Concepto | Monto en Bs | Detalle |
| :--- | :--- | :--- |
| **Insumo de Servidor VPS (Mes 1)** | **85 Bs** | Pago directo de la máquina en Contabo (4 vCPU, 8 GB RAM, 100 GB SSD). |
| **Honorario de Instalación y Setup** | **250 Bs** | Instalación de Docker, Caddy SSL, DuckDNS, base de datos, MinIO y catálogo. |
| **TOTAL DESEMBOLSO DE PRUEBA:** | **335 Bs** | *(Aprox. \$28 USD)* |

> [!IMPORTANT]
> **Garantía y Abono al Sistema:**  
> Si al finalizar las 2-3 semanas de prueba el cliente aprueba el sistema y decide continuar, **los 250 Bs del honorario de instalación se descuentan íntegramente del Anticipo (Hito 1)**. Nada de su dinero se pierde.

---

## 2. Opciones de Cobranza del Sistema Definitivo

Valuación total del proyecto adaptada al mercado de Montero: **4,760 Bs (~$400 USD)**.

### Opción A: Plan Escalonado en 4 Hitos (Recomendado)
El costo del desarrollo se liquida a medida que se cumplen las etapas de capacitación y soporte presencial/remoto:

| Hito / Momento de Pago | Monto en Bs | Equivalente USD | Qué cubre y entregables |
| :--- | :--- | :--- | :--- |
| **Hito 1: Cierre de Piloto y Pase a Producción** | **1,250 Bs** *(descontados los 250 Bs del piloto)* | ~\$105 USD | Aprobación de prueba, entrega formal de credenciales maestras y arranque del mes presencial. |
| **Hito 2: Fin del Mes 1 (Presencial)** | **1,200 Bs** | ~\$101 USD | Conclusión de la capacitación presencial (5 personas) y estabilización de caja/inventario. |
| **Hito 3: Fin del Mes 2 (Remoto)** | **1,100 Bs** | ~\$92 USD | Conclusión del mes de soporte remoto, auditoría de datos en MinIO y reportes. |
| **Hito 4: Cierre de Entrega Final** | **960 Bs** | ~\$81 USD | Liquidación total del desarrollo y entrega del sistema 100% estabilizado. |
| **TOTAL DESARROLLO E IMPLEMENTACIÓN:** | **4,760 Bs** | **\$400 USD** | *(Total cubierto)* |

---

### Opción B: Modelo "Suscripción Todo Incluido" (Cero Fricción)
Si el taller prefiere no pagar cuotas grandes y diluir el costo del sistema en una mensualidad fija durante el primer año:

* **Matrícula de Apertura:** **600 Bs** (Descontando los 250 Bs del piloto $\rightarrow$ Solo paga **350 Bs** de saldo inicial).
* **Cuota Fija Mensual (Meses 1 al 12):** **450 Bs / mes** (~15 Bs al día).
  * Incluye: amortización del sistema + servidor VPS mensual + backups automáticos + soporte continuo.
  * *Ingreso recaudado en el Año 1:* 600 + (12 × 450) = **6,000 Bs (~$504 USD)**.
* **A partir del Año 2:** La cuota baja a tarifa normal de mantenimiento: **250 Bs / mes**.

---

## 3. Soporte y Mantenimiento Mensual (Post-Implementación)

Una vez completado el pago del sistema (en la Opción A, a partir del Mes 4):

* **Cuota Mensual de Mantenimiento:** **250 Bs / mes** (~$21 USD).
* **Costos fijos mensuales reales:**
  * VPS Contabo (con latencia EE.UU.): **~83 Bs / mes**.
  * Dominio DuckDNS + SSL Caddy: **0 Bs**.
  * Backups automáticos en la nube: **0 Bs**.
  * **Costo operativo total:** **~83 Bs / mes**.
* **Tu ganancia neta mensual en limpio:** **~167 Bs / mes** por taller, solo por supervisar que el servidor esté activo, disco con espacio y backups al día.

---

## 4. Estructura de los 2 Meses de Acompañamiento

### Mes 1: Presencial (En el taller en Montero)
* **Objetivo:** Adoptar el hábito de no saltarse pasos en la recepción y en la caja.
* **Formato:** 
  * 2 visitas semanales (1 a 2 horas cada una), enfocadas en:
    * Capacitación del Administrador, recepcionistas y técnicos (5 usuarios).
    * Control de toma de fotos por QR y registro del patrón de desbloqueo.
    * Verificación del arqueo ciego al cierre de caja diaria (efectivo vs. QR).
    * Corrección inmediata de dudas del personal.

### Mes 2: No Presencial (Remoto)
* **Objetivo:** Validar que el taller opere de forma autónoma.
* **Formato:**
  * Soporte telefónico y por WhatsApp en horario comercial.
  * Conexión remota por AnyDesk para dudas operativas complejas.
  * Monitoreo del estado del VPS, uso de disco en MinIO y logs de errores.
  * Verificación diaria de la ejecución de backups automáticos.

---

## 5. Términos y Condiciones Esenciales (Para Proteger tu Trabajo)

1. **Licencia de Uso:** El cliente adquiere el derecho de uso comercial del software para su taller. La propiedad intelectual, código fuente y arquitectura siguen siendo de tu propiedad exclusiva.
2. **Acceso al Servidor:** El cliente tiene acceso de Administrador en el software, pero las credenciales SSH al servidor VPS y los contenedores Docker son gestionados exclusivamente por ti.
3. **Custodia de Datos y Respaldo:** Los datos (clientes, tickets, historial de caja, fotos) son propiedad 100% del cliente. Si en algún momento decide prescindir del servicio, se le entrega una copia íntegra de su base de datos (`.sql`) y archivos de fotos (`.zip`).
4. **Política de Continuidad:** El mantenimiento mensual garantiza el pago del servidor y la custodia de datos. En caso de impago por más de 10 días continuos, el servicio entra en suspensión temporal hasta regularización.
