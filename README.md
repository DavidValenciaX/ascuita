# Ascuita

Ascuita es una aplicación web para crear, probar y conversar con personajes de IA en tiempo real usando Gemini Live API o Qwen Omni Realtime. El proyecto parte del código original publicado por Google, pero ahora incluye cambios importantes en identidad, animación del personaje, autenticación, persistencia de conversaciones, seguridad, experiencia de usuario y soporte multilenguaje.

Actualmente el repositorio usa una arquitectura `monorepo`:

* `apps/web`: frontend Vite + React + Zustand desplegado en Firebase Hosting.
* `apps/api`: backend Node + Fastify + WebSocket desplegado en Cloud Run, con adaptadores para Gemini y Qwen.
* `apps/android`: aplicación Android (Capacitor + Gradle) que empaqueta el build móvil de `apps/web`.
* `shared/realtime-protocol.d.ts`: contratos de sesión independientes del proveedor, compartidos entre frontend y backend.

El proveedor se elige con `REALTIME_PROVIDER=gemini|qwen` en el backend. Gemini es el valor predeterminado; no hay cambio automático de proveedor. Consulta [configuración, transición y pruebas de Qwen](docs/realtime-providers.md).

## Capturas de pantalla

### Escritorio

![Interfaz de escritorio](docs/images/screenshot_desktop_ui.webp)

### Móvil

![Interfaz móvil](docs/images/screenshot_mobile_ui.jpg)

## Características

* **Personaje 3D con Three.js**: el avatar ya no depende de bocas SVG. El cuerpo, ojos, brillo, movimiento y orientación se renderizan como una escena 3D.
* **Boca procedural sincronizada con audio**: el lip sync usa análisis de audio y visemas inspirados en Adobe Character Animator; la boca se dibuja dinámicamente sobre una textura de canvas aplicada al personaje 3D.
* **Agentes personalizables**: puedes elegir presets, crear agentes propios y ajustar nombre, personalidad, voz y color.
* **Autenticación con Google (Firebase Auth)**: los usuarios pueden iniciar sesión con su cuenta de Google. El backend verifica los tokens de Firebase Admin SDK.
* **Trial gratuito para invitados**: los usuarios no autenticados pueden probar la aplicación durante un tiempo limitado (por defecto 3 minutos) antes de necesitar iniciar sesión.
* **Persistencia de conversaciones (Firestore)**: las conversaciones y mensajes se guardan en Firestore. Los usuarios pueden ver su historial y retomar conversaciones anteriores.
* **Memorias persistentes para usuarios registrados**: están activadas por defecto y Ascuita puede guardar recuerdos breves y no sensibles que el modelo considere útiles para personalizar futuras conversaciones. Se pueden revisar, exportar, borrar o desactivar desde Configuración.
* **Soporte en español e inglés**: la interfaz cambia de idioma según el navegador y permite alternar idioma desde la configuración.
* **Panel de configuración de animación**: incluye controles para ajustar sensibilidad, suavizado y comportamiento de la boca.
* **Temas claro/oscuro**: la escena 3D puede alternar entre tema oscuro y claro.
* **Gemini Live API securizada**: el navegador ya no usa la API key directamente; el backend actúa como proxy seguro hacia Gemini Live.
* **Seguridad y rate limiting**: el backend implementa rate limiting HTTP y WebSocket, límites de conexiones concurrentes por IP, límites de tamaño de payload, límites de bytes de audio por ventana de tiempo, bloqueo temporal de IPs abusivas, headers de seguridad y logs de abuso estructurados en Cloud Logging.
* **Health checks operativos**: el backend expone `GET /health` como liveness y `GET /ready` como readiness, incluyendo la disponibilidad de Redis cuando se usa.

## Requisitos

* Node.js `>=20.0.0`.
* Una API key de Google Gemini.
* Acceso a un modelo compatible con Gemini Live API.
* Un proyecto de Firebase con Authentication (Google Sign-In) y Firestore habilitados.

La versión mínima de Node se declara en `package.json`. Aunque Vite puede funcionar con Node 18, la versión instalada de `@google/genai` exige Node 20 o superior. Los workflows de CI usan Node 22.

## Configuración Local

### 1. Instalar dependencias

```bash
npm install
```

### 2. Crear variables del backend

Crea `apps/api/.env` con este contenido (consulta `apps/api/.env.example` para la lista completa):

```env
HOST=127.0.0.1
PORT=3000
CORS_ORIGIN=http://localhost:5173
GEMINI_API_KEY=tu_clave_real
GEMINI_MODEL=gemini-3.1-flash-live-preview
REALTIME_PROVIDER=gemini

# Firebase Admin SDK (necesario para Auth y Firestore en el backend)
# En local usa el archivo firebase_service_account.json mediante
# GOOGLE_APPLICATION_CREDENTIALS (también se detecta automáticamente en
# la raíz del proyecto); en Cloud Run se usa la service account adjunta al servicio
FIREBASE_PROJECT_ID=tu_project_id
GOOGLE_APPLICATION_CREDENTIALS=C:\Users\David\Downloads\Programacion\AI_apps\ascuita\firebase_service_account.json
```

`CORS_ORIGIN` admite múltiples orígenes separados por comas. Si no se define, se usan valores por defecto que incluyen `localhost:5173`, `localhost:4173`, `https://localhost` para Capacitor Android y el dominio de producción.
Los parámetros de `LOG_LEVEL`, rate limiting y trial gratuito están fijados como constantes en [`apps/api/src/config.ts`](file:///c:/Users/David/Downloads/Programacion/AI_apps/ascuita/apps/api/src/config.ts), así que ya no se configuran mediante variables de entorno. Los contadores, bloqueos, trials y leases usan Redis cuando `REDIS_URL` está definida. Fuera de Cloud Run, si no se define `REDIS_URL`, se usa un fallback en memoria solo para desarrollo. En Cloud Run Redis es obligatorio. Cada despliegue de backend limpia las claves antiguas del contador de audio (`ws-audio`) mediante un token único del workflow; no se ejecuta `FLUSHDB`, por lo que no se borran trials, bloqueos ni leases.

Para levantar Redis localmente:

```bash
npm run docker:redis:up
```

Los comandos `npm run dev` y `npm run docker:redis:up` comprueban si el daemon de Docker está disponible. Si Docker Desktop está instalado, intentan iniciarlo automáticamente y esperan hasta 60 segundos a que responda. Si ejecutas `npm run dev` y no puede iniciarlo, muestra una instrucción para abrirlo manualmente y la API continúa usando su backend en memoria para desarrollo. `npm run docker:redis:up`, en cambio, termina con error porque ese comando promete levantar Redis. Puedes desactivar el intento automático con `ASCUITA_AUTO_START_DOCKER=0`.

Después añade `REDIS_URL=redis://127.0.0.1:6379` a `apps/api/.env` antes de arrancar el backend con `npm run dev:api`. Para probar directamente un Redis TLS, puedes usar una URL `rediss://...` de Upstash en esa misma variable. Para detener el contenedor local usa `npm run docker:redis:down`.

Con el backend levantado puedes ejecutar el smoke test contra ambos endpoints:

```powershell
npm run smoke:api -- http://localhost:3000
```

### 3. Crear variables del frontend

Crea `apps/web/.env.local` con este contenido:

```env
VITE_API_BASE_URL=http://localhost:3000
VITE_DEBUG_MODE=true
VITE_FIREBASE_CONFIG={"apiKey":"...","authDomain":"...","projectId":"...","storageBucket":"...","messagingSenderId":"...","appId":"...","measurementId":"..."}
```

`VITE_FIREBASE_CONFIG` debe contener el JSON de configuración del SDK de Firebase web (disponible en la consola de Firebase > Project Settings > Web App).

### 4. Arrancar backend y frontend a la vez

```bash
npm run dev
```

Esto levanta:

* backend en `http://localhost:3000`
* frontend en `http://localhost:5173`

### 5. Arrancar cada servicio por separado

Backend:

```bash
npm run dev:api
```

Frontend:

```bash
npm run dev:web
```

### 6. Probar builds locales

```bash
npm run build:api
npm run build:web
```

### Ejecutar backend y Redis en Docker

El backend ya tiene una imagen de producción en [`Dockerfile.api`](Dockerfile.api). Para ejecutarlo localmente junto con Redis usa `compose.local.yaml`:

```powershell
docker compose --env-file apps/api/.env -f compose.local.yaml up --build api
```

También puedes sustituir `apps/api/.env` por `.env.local` si esa es la ubicación de tus variables locales. Compose usa el archivo indicado para interpolar `GEMINI_API_KEY`; no copia esos archivos dentro de la imagen.

El archivo `firebase_service_account.json` debe existir en la raíz del proyecto. El backend queda disponible en `http://localhost:3000` y Redis en `localhost:6379`. Para detenerlos:

```powershell
docker compose -f compose.local.yaml down
```

## Scripts

* `npm run dev`: inicia backend y frontend a la vez.
* `npm run dev:api`: inicia el backend en modo desarrollo.
* `npm run dev:web`: inicia el frontend en modo desarrollo.
* `npm run build:api`: compila el backend.
* `npm run smoke:api -- <url>`: comprueba los endpoints de liveness y readiness del backend.
* `npm run build:web`: compila el frontend.
* `npm run build`: compila frontend y backend.
* `npm run test:rules`: ejecuta los tests de reglas de Firestore mediante el emulador local.
* `npm run preview:web`: sirve localmente el build de producción del frontend.
* `npm run docker:redis:up`: inicia Redis local.
* `npm run docker:redis:down`: detiene los contenedores locales.
* `npm run docker:api:up`: construye y ejecuta el backend junto con Redis en Docker.
* `npm run docker:api:down`: detiene el backend y Redis locales.
* `npm run mobile:sync`: compila la web móvil y sincroniza Capacitor con Android.
* `npm run mobile:open`: abre el proyecto Android en Android Studio.
* `npm run mobile:apk`: genera un APK debug instalable.
* `npm run mobile:apk:release`: genera un APK release si existe la configuración de firma.
* `npm run mobile:aab`: genera el AAB release para Google Play.

### Calidad (en local)

Los controles de calidad se ejecutan en local para no consumir minutos de GitHub Actions.

* `npm run check`: lint + typecheck (web, api y tests de api) + tests. Tarda menos de un minuto; ejecútalo antes de cada push.
* `npm run check:full`: lo anterior más los tests de reglas de Firestore (emulador, requiere Java) y el build completo. Úsalo antes de desplegar.
* `npm run lint` / `npm run lint:fix`: ESLint sobre todo el monorepo.
* `npm run typecheck`: `tsc --noEmit` en `apps/web` y `apps/api`.
* `npm run hooks:install`: activa un hook `pre-push` que ejecuta `npm run check` antes de cada push (opcional; `npm run hooks:uninstall` lo desactiva y `git push --no-verify` lo salta una vez).

## Despliegue

La arquitectura de despliegue actual es esta:

* `apps/web` se despliega a Firebase Hosting mediante GitHub Actions.
* `apps/api` se despliega a Cloud Run mediante GitHub Actions.
* Artifact Registry almacena la imagen del backend.
* Las reglas de Firestore se despliegan con un workflow dedicado.

### Frontend en Firebase

Variables esperadas por el workflow de frontend (configuradas como variables en GitHub):

* `VITE_FIREBASE_CONFIG`
* `VITE_API_BASE_URL`
* `VITE_DEBUG_MODE`

Secrets requeridos por el workflow:

* `FIREBASE_SERVICE_ACCOUNT_ASCUITA`: clave de la cuenta de servicio de Firebase.

### Backend en Cloud Run

Secrets requeridos por el workflow de backend en GitHub:

* `GCP_WORKLOAD_IDENTITY_PROVIDER`: provider de Workload Identity Federation usado por GitHub Actions.
* `GCP_DEPLOYER_SERVICE_ACCOUNT`: service account que GitHub Actions usará para construir y desplegar.

Variables esperadas en GitHub para el workflow de backend:

* `GCP_PROJECT_ID`, `GCP_REGION`
* `ARTIFACT_REGISTRY_REPOSITORY`
* `CLOUD_RUN_SERVICE`
* `CLOUD_RUN_RUNTIME_SERVICE_ACCOUNT`
* `CLOUD_RUN_GEMINI_SECRET`: nombre del secreto de Secret Manager que contiene `GEMINI_API_KEY`
* `CLOUD_RUN_QWEN_SECRET`: nombre del secreto que contiene `QWEN_API_KEY`; opcional con Gemini activo
* `CLOUD_RUN_REDIS_URL_SECRET`: nombre del secreto de Secret Manager que contiene la URL TLS completa de Upstash Redis (`rediss://default:<password>@<endpoint>:6379`)
* `FIREBASE_PROJECT_ID`, `GEMINI_MODEL`, `CORS_ORIGIN`
* `REALTIME_PROVIDER`, `QWEN_WORKSPACE_ID`, `QWEN_MODEL`, `QWEN_VOICE`, `WEB_SEARCH_MODEL`, `MATH_MODEL`; los valores por defecto se describen en [la guía de proveedores](docs/realtime-providers.md)

Para la aplicación Android, `CORS_ORIGIN` debe incluir `https://localhost`, que es el origen utilizado por el WebView de Capacitor Android.

En Cloud Run, el backend usa el `PORT` inyectado por la plataforma y resuelve `HOST=0.0.0.0` automáticamente. Los logs de seguridad se emiten a Cloud Logging mediante `stdout`, por lo que ya no es necesario persistir `logs/security` en disco. Firebase Admin usa la service account adjunta al servicio en producción, mientras que en local puede autenticarse mediante `GOOGLE_APPLICATION_CREDENTIALS`. El workflow inyecta `REDIS_URL` desde el secreto de Secret Manager configurado en `CLOUD_RUN_REDIS_URL_SECRET`; no se requiere VPC específica para Redis.
El workflow ejecuta un smoke test contra `/health` y `/ready` después de cada despliegue. Durante el apagado, el API deja de anunciar readiness, cierra las conexiones HTTP/WebSocket y libera Redis antes de terminar; si el cierre excede el tiempo de gracia, el proceso termina con error para que la plataforma pueda reemplazar la instancia.
El workflow fija en código `CLOUD_RUN_CPU=1`, `CLOUD_RUN_MEMORY=1Gi`, `CLOUD_RUN_CONCURRENCY=80`, `CLOUD_RUN_MIN_INSTANCES=0`, `CLOUD_RUN_MAX_INSTANCES=3` y `CLOUD_RUN_TIMEOUT_SECONDS=3600`. Además, `LOG_LEVEL`, rate limiting y trial gratuito se resuelven directamente desde [`apps/api/src/config.ts`](file:///c:/Users/David/Downloads/Programacion/AI_apps/ascuita/apps/api/src/config.ts).

### Upstash Redis en producción

La base de datos de producción usa Upstash Redis PAYG con presupuesto mensual de US$5. Crea una base sin réplicas, preferiblemente en la región disponible más cercana a Cloud Run, y guarda la URL completa `rediss://default:<password>@<endpoint>:6379` en Secret Manager con el nombre `ascuita-upstash-redis-url`.

Concede al service account de ejecución de Cloud Run el rol `roles/secretmanager.secretAccessor` sobre ese secreto y configura la variable de GitHub Actions `CLOUD_RUN_REDIS_URL_SECRET=ascuita-upstash-redis-url`. El presupuesto de Upstash limita la base cuando se alcanza; esto protege el costo, pero puede provocar errores de disponibilidad para nuevas operaciones Redis.

Para validar una conexión sin modificar claves existentes, define temporalmente `REDIS_URL` y ejecuta:

```powershell
npm run smoke:redis
```

El smoke test usa un prefijo UUID, verifica `PING`, `EVAL`, `PEXPIRE`, `ZADD`, `ZREM`, `SCAN` y `UNLINK`, y nunca ejecuta `FLUSHDB` ni `FLUSHALL`.

### Reglas de Firestore

El workflow `deploy-firestore-rules.yml` despliega las reglas definidas en `firestore.rules` cada vez que cambian. Las reglas permiten que cada usuario solo lea y escriba sus propios datos (agentes, conversaciones, mensajes y memorias) bajo `users/{uid}/...`.

Las memorias se almacenan en `users/{uid}/memories/{memoryId}` con una categoría (`preference`, `personal_fact`, `goal` o `context`), contenido breve y marcas de tiempo. Para usuarios registrados están activadas por defecto, aunque pueden desactivarse desde Configuración. Gemini Live puede solicitar guardar o eliminar una memoria mediante function calling, pero el navegador valida la solicitud y Firestore vuelve a comprobar la autorización y el esquema. Los usuarios invitados no reciben estas herramientas ni tienen almacenamiento de memorias.

`GEMINI_API_KEY` y `QWEN_API_KEY` solo existen en el backend. En producción se inyectan mediante Secret Manager. Gemini sigue siendo necesario con Qwen activo para las búsquedas y los clientes antiguos. Para Firebase Admin se recomienda Application Default Credentials en lugar de guardar una private key.

## Stack Tecnológico

* **Frontend**: React 19, Vite, Three.js, Zustand, Firebase (Auth + Firestore).
* **Backend**: Node.js, Fastify, WebSocket, `@google/genai`, Firebase Admin SDK.
* **Despliegue**: Firebase Hosting (frontend), Cloud Run + Artifact Registry (backend), GitHub Actions (CI/CD).
* **Base de datos**: Cloud Firestore con reglas de seguridad por usuario.

## Aplicación Android

La guía completa de Capacitor, Firebase Android, firma, comandos de APK/AAB y checklist de Play Store está en [docs/mobile-android.md](docs/mobile-android.md).

El `applicationId` Android es `app.ascuita`. Google Play requiere un AAB para nuevas aplicaciones; el APK se usa para pruebas y distribución directa.

## Licencia y Atribución

Este proyecto conserva la licencia Apache 2.0 del código original:

* Código original: Copyright 2024 Google LLC, licenciado bajo Apache License, Version 2.0.
* Modificaciones: publicadas bajo la misma licencia Apache License, Version 2.0.

Consulta [LICENSE](LICENSE) para más detalles.

## Documentos Legales

El Servicio cuenta con los siguientes documentos legales, disponibles tanto en el repositorio como en la web:

| Documento | Archivo | URL pública |
|---|---|---|
| Política de Privacidad (ES) | `docs/privacy-policy-es.md` | `/privacidad` |
| Privacy Policy (EN) | `docs/privacy-policy-en.md` | `/privacy` |
| Términos y Condiciones (ES) | `docs/terms-es.md` | `/terminos` |
| Terms of Service (EN) | `docs/terms-en.md` | `/terms` |
