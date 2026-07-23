# Dockerización de Aurologix-Web

## Qué incluye este paquete

Copia estos archivos dentro de la raíz de tu proyecto `AuroLogix-Web` (respetando las
subcarpetas de `src/`), sobrescribiendo donde corresponda:

```
AuroLogix-Web/
├── Dockerfile
├── docker-compose.yml
├── docker-entrypoint.sh
├── nginx.conf
├── .dockerignore
└── src/
    ├── index.html                       (modificado: 1 línea añadida)
    ├── assets/
    │   └── env.template.js              (nuevo)
    └── environments/
        └── environment.prod.ts          (modificado)
```

## Por qué está hecho así

- **Build multi-stage**: una etapa con Node 22 compila el proyecto (`ng build --configuration production`),
  la otra sirve los archivos estáticos con Nginx. La imagen final no lleva Node ni `node_modules`, solo Nginx
  + los archivos compilados (~30-50MB en vez de +1GB).
- **`dist/aurologix-wms/browser`**: tu `angular.json` usa el builder nuevo (`@angular/build:application`),
  que genera el output dentro de una subcarpeta `browser/` (no hay SSR/server.mjs en este proyecto). El
  Dockerfile ya apunta ahí.
- **`apiUrl` configurable en runtime**: en vez de "hornear" la URL del backend dentro del bundle de JS
  (lo que obligaría a reconstruir la imagen cada vez que cambies de `127.0.0.1:8000` a una IP LAN o a
  producción), `environment.prod.ts` ahora lee `window.__env.apiUrl` si existe. Ese archivo (`assets/env.js`)
  se genera al arrancar el contenedor a partir de `env.template.js`, sustituyendo la variable de entorno
  `API_URL` que le pases a `docker run` / `docker-compose`.
- **nginx.conf**: hace el fallback de rutas típico de una SPA de Angular (`try_files ... /index.html`),
  cachea agresivamente los assets con hash (`main-XXXX.js`, etc.) y desactiva caché en `index.html` y
  `env.js` para que los cambios de configuración/despliegue se reflejen sin problemas de caché del navegador.

## ⚠️ Importante: tu `package-lock.json` estaba desincronizado

Al probar el build en Linux detecté que `npm ci` falla porque el lockfile no está en sync con
`package.json` (probablemente porque se generó/instaló en Windows con dependencias opcionales nativas
distintas a las de Linux). Antes de dockerizar, corre esto una vez en tu máquina y commitea el resultado:

```bash
rm -rf node_modules
npm install
git add package-lock.json
git commit -m "fix: sync package-lock.json"
```

Confirmé que, tras esto, `ng build --configuration production` compila sin errores (incluidos tus módulos
lazy-loaded: dashboard, inventory-admin, rack-create, warehouse-map, picking-*, user-admin, motion-list,
login, main-layout). Solo hay un warning inofensivo porque `exceljs` no es ESM — no rompe el build.

## Build y ejecución

```bash
# Build de la imagen
docker build -t aurologix-web .

# Ejecutar apuntando al backend en tu máquina (Linux/WSL2, ver nota abajo para Mac/Windows)
docker run -p 4200:80 -e API_URL=http://127.0.0.1:8000 aurologix-web

# O con docker-compose (recomendado)
API_URL=http://192.168.1.50:8000 docker-compose up --build
```

Luego abre `http://localhost:4200`.

### Notas sobre `API_URL`

- Si el backend FastAPI corre **en tu misma máquina** fuera de Docker, y estás en **Docker Desktop
  (Mac/Windows)**, usa `http://host.docker.internal:8000` en vez de `127.0.0.1:8000` (dentro del
  contenedor, `127.0.0.1` sería el propio contenedor, no tu host).
- Si estás probando desde un dispositivo Android físico en la misma red, usa la IP LAN de la máquina
  donde corre el backend, igual que ya haces en el proyecto Android
  (`network_security_config.xml` para cleartext).
- Si más adelante contenerizas también el backend FastAPI en la misma red de `docker-compose`, cambia
  `API_URL` al nombre del servicio, p. ej. `http://backend:8000` (hay un bloque comentado en
  `docker-compose.yml` para eso).

### Cambiar el puerto expuesto

El contenedor sirve en el puerto 80 interno. En `docker-compose.yml` está mapeado a `4200:80`; cámbialo
a lo que prefieras (por ejemplo `80:80` para producción).

## Verificar que el contenedor levantó bien

```bash
docker logs aurologix-web
# Deberías ver: "aurologix-env: apiUrl set to http://..."
```

Si ves el warning `env.template.js not found`, revisa que `src/assets/env.template.js` esté incluido
en el glob de `assets` de tu `angular.json` (ya lo está por defecto: `"input": "src/assets"`).
