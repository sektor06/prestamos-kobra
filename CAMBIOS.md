# Cambios al conectar Kobra con COBRIKA
- AuthContext: super-admin desde `superadmins`; perfil desde `perfiles`; empresa inactiva = sesión cerrada.
- Eliminados registro público y onboarding.
- PanelSuperAdmin: crea empresas con `gestionar-cuentas`; lista con RPC `superadmin_resumen_empresas`; botón "Nueva clave".
- Cobradores: crear con `gestionar-cuentas`; "Nuevo QR de acceso" genera clave nueva. Sin tabla de credenciales ni invitaciones.
- CobroForm: primero actualiza cuotas, luego inserta el pago; el trigger descuenta el saldo y asigna recibo.
- Subidas con ruta `<empresa_id>/<uuid>`; la foto del cliente ya no lleva la cédula en la URL.
- Eliminado `clienteTemporal.js` y generación de credenciales en el navegador.
## Pendiente / siguiente
- Módulos por empresa solo se guardan, aún no apagan funciones.
- Portar de Cobrika: morosos, reportes, importar clientes, geo-RD, landing.
- Estado de cuota 'vencida' ya no se marca; la mora se calcula por fecha en la app.

# Equipo y permisos por tipo de usuario
- Tipos: administrador, prestamista (clientes y préstamos, no cobra), cobrador, supervisor (solo mira).
- Pantalla "Mi equipo" (antes "Cobradores"): crear usuarios (Préstamo 1, Cobro 2…), cambiar tipo, nueva contraseña/QR, activar/desactivar y reasignar clientes de un cobrador.
- Las reglas viven en la base de datos (sql/03_equipo_y_permisos.sql); el menú y los botones solo las reflejan.
- Usuarios desactivados y empresas desactivadas pierden acceso a los datos al instante.
- Cada préstamo guarda quién lo creó (`creado_por`).
