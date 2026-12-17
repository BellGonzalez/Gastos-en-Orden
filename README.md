# Gastos en Orden

Aplicación web de finanzas personales para registrar ingresos, gastos, cuentas, tarjetas y compromisos desde un solo lugar. El proyecto prioriza que cada movimiento tenga un efecto claro sobre el saldo y que los datos de cada cuenta queden separados.

> Proyecto de portafolio en desarrollo. Los movimientos se cargan manualmente; la aplicación no se conecta a bancos ni realiza pagos.

## El proyecto

Gastos en Orden busca resolver una necesidad cotidiana: entender qué dinero está disponible después de registrar gastos, pagos de tarjeta, deudas y aportes compartidos. Se puede usar en pesos argentinos y dólares, con saldos separados por moneda.

### Decisiones de diseño

- Cada usuario se identifica con Firebase Authentication y sus datos se guardan en su propio documento de Firestore (`users/{uid}`).
- Las reglas de Firestore verifican el UID de la sesión para restringir el acceso a ese documento.
- Los pagos de tarjeta descuentan la cuenta elegida y actualizan el resumen sin duplicar los consumos como nuevos gastos.
- Los nombres de titulares y personas se cargan desde el perfil; no dependen de nombres fijos en la interfaz.
- Los datos se muestran con formato local para moneda y fechas.

## ✨ Qué podés hacer

- Registrar ingresos y gastos, con categorías y subcategorías.
- Consultar saldos de cuentas y billeteras en **ARS** y **USD**, por separado.
- Controlar tarjetas de crédito, cierres, vencimientos y pagos parciales o totales.
- Ver los pagos de resumen en el historial como salidas de dinero, sin sumarlos nuevamente al total de consumos.
- Registrar deudas y préstamos, consultar lo pendiente y llevar el historial de pagos y cobros.
- Organizar gastos compartidos, personas, presupuestos y cuotas.
- Crear objetivos, administrar ahorros e inversiones y consultar cotizaciones del dólar.
- Revisar resúmenes y estadísticas, y exportar los datos para conservarlos o analizarlos.

### Cómo se contabilizan algunos movimientos

- Un recordatorio o plantilla de ingreso no cuenta como dinero recibido. Se registra como ingreso cuando se carga el cobro real.
- Los gastos pagados en efectivo, débito, transferencia o billetera descuentan la cuenta elegida.
- Las compras con tarjeta de crédito se reflejan en el resumen. El saldo de la cuenta se descuenta al registrar el pago de ese resumen.
- El importe de un resumen se estima con las compras registradas hasta el cierre. Se puede reemplazar por el total exacto informado por el banco.
- Los pagos de tarjeta se muestran en Gastos como movimientos de pago, pero no se vuelven a contar como consumos.

## 🧰 Tecnologías

- [React](https://react.dev/) y [Vite](https://vite.dev/)
- [React Router](https://reactrouter.com/)
- [Firebase Authentication](https://firebase.google.com/docs/auth) para el acceso con correo y contraseña
- [Cloud Firestore](https://firebase.google.com/docs/firestore) para sincronizar los datos principales de cada usuario
- [Lucide React](https://lucide.dev/) para los iconos
- [Monedapi](https://monedapi.ar/) como referencia de cotizaciones

## 🚀 Empezar

Necesitás Node.js y npm instalados.

```bash
npm install
npm run dev
```

Vite mostrará la dirección local para abrir la aplicación en el navegador.

## 🔥 Configuración de Firebase

La configuración web de Firebase está en `src/services/firebase.js`. Para usar otro proyecto, reemplazá esos valores por los de tu aplicación web de Firebase.

En Firebase Console:

1. Habilitá **Authentication** con correo electrónico y contraseña.
2. Creá una base de datos de **Cloud Firestore**.
3. Publicá las reglas de [firestore.rules](firestore.rules), que permiten a cada usuario acceder únicamente a su documento.

La aplicación guarda el perfil y los datos principales en `users/{uid}`. Como punto de partida, las reglas deben verificar que la sesión corresponda al mismo identificador:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null
                         && request.auth.uid == userId;
    }
  }
}
```

La configuración de [firebase.json](firebase.json) publica esas reglas junto con la aplicación. Para alojarla en Firebase Hosting, instalá Firebase CLI, iniciá sesión, vinculá esta carpeta con tu proyecto con `firebase use --add` y ejecutá `npm run build` seguido de `firebase deploy`. Antes de compartir el enlace, confirmá en Firebase Console que Email/Password esté habilitado y que las reglas se hayan publicado.

## 💾 Guardado y respaldos

- Los ingresos, gastos, cuentas, tarjetas, deudas y otros datos principales se sincronizan con Firestore. La aplicación muestra el estado del guardado.
- Los objetivos, ahorros, inversiones y comparaciones se conservan en el almacenamiento local del navegador y no se sincronizan entre dispositivos.
- Desde **Configuración** podés descargar un respaldo completo en JSON y exportar movimientos y saldos a CSV.
- Guardá el respaldo JSON en un lugar seguro. Podés restaurarlo desde la misma pantalla de Configuración.

## 🗂️ Estructura principal

```text
src/
├── components/   # Navegación y componentes compartidos
├── pages/        # Pantallas y módulos de la aplicación
├── services/     # Firebase
└── utils/        # Saldos, formatos y utilidades
```

## 📜 Comandos disponibles

| Comando | Uso |
| --- | --- |
| `npm run dev` | Inicia el servidor local de desarrollo |
| `npm run build` | Genera la versión de producción en `dist/` |
| `npm run preview` | Previsualiza la versión generada |
| `npm run lint` | Revisa el código con ESLint |

## 🔐 Buenas prácticas

- No publiques archivos de respaldo: contienen información financiera personal.
- No compartas credenciales de acceso ni datos de cuentas o tarjetas.
- El archivo `Auditoria_Gastos_en_Orden.md`, archivos `.env` y la carpeta `dist/` quedan fuera del repositorio.
- La clave de configuración web de Firebase identifica el proyecto y no reemplaza las reglas de Firestore. Verificá que las reglas estén publicadas antes de habilitar usuarios. [Firebase: claves de API](https://firebase.google.com/docs/projects/api-keys).
- Las cotizaciones son valores de referencia; el importe final puede variar según la liquidación de cada banco.
- Revisá el resumen bancario antes de considerar saldada una tarjeta.
