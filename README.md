# Portal RRHH — Evaluador de Currículums PDF

Aplicación modular con arquitectura **totalmente desacoplada** para Recursos Humanos:

- **Backend (`backend/`)**: API REST en **Express + TypeScript** ejecutándose sobre **Node.js v24.15.0** (instalado vía NVM) con base de datos **SQLite** (`node:sqlite` nativo). Se comunica **exclusivamente mediante JSON**, sin renderizar ni servir vistas HTML, permitiendo que cualquier aplicación externa consuma sus endpoints.
- **Frontend (`frontend/`)**: Vista modular separada en **HTML, CSS y JS**, con **Bootstrap 5.3.3**, **Bootstrap Icons 1.11.3** y **jQuery 3.7.1** descargados localmente en `frontend/vendor/`. Consume únicamente los endpoints JSON de la API.

---

## Estructura del Proyecto

```text
RRHH/
├── .nvmrc                         # Versión de Node.js (24.15.0)
├── backend/                       # API REST Express + TypeScript (solo JSON)
│   ├── src/
│   │   ├── config/                # Variables de entorno y esquema/semilla SQLite
│   │   ├── controllers/           # Controladores HTTP (respuestas JSON)
│   │   ├── middlewares/           # Auth JWT, RBAC por rol, Multer PDF, errores JSON
│   │   ├── repositories/          # Consultas SQLite parametrizadas
│   │   ├── routes/                # Definición de endpoints REST
│   │   ├── services/              # Lógica de negocio, extracción PDF y motor evaluador
│   │   ├── types/                 # Interfaces TypeScript
│   │   ├── utils/                 # Criptografía, normalizador de texto, respuestas JSON
│   │   ├── app.ts                 # Ensamblado Express desacoplado
│   │   └── server.ts              # Punto de entrada HTTP
│   ├── tests/                     # Pruebas automatizadas de integración API + PDF
│   └── package.json
└── frontend/                      # Vista desacoplada (HTML + CSS + JS modular)
    ├── vendor/                    # Bootstrap, Bootstrap Icons y jQuery locales
    ├── css/                       # variables.css, layout.css, components.css
    ├── js/
    │   ├── core/                  # config.js, storage.js, apiClient.js, uiHelpers.js
    │   ├── services/              # Clientes por recurso API (auth, profiles, evaluations, reports, users)
    │   ├── modules/               # Módulos UI independientes (uploadCv, profiles, reports, users)
    │   └── app.js                 # Orquestador principal
    ├── index.html
    ├── server.js                  # Servidor estático ligero opcional (puerto 3000)
    └── package.json
```

---

## Roles y Permisos

| Rol | Código | Permisos |
| :--- | :--- | :--- |
| **Administrador de RRHH** | `ADMIN_RRHH` | Acceso total: cargar y evaluar CVs, crear/editar/activar/eliminar perfiles y criterios, ver y eliminar evaluaciones en reportes, gestionar usuarios de RRHH. |
| **Asistente de RRHH** | `ASISTENTE_RRHH` | Acceso operativo: cargar y evaluar CVs en PDF, consultar perfiles activos (solo lectura), consultar y exportar reportes e historial de evaluaciones. |

### Credenciales iniciales sembradas en SQLite

- **Administrador de RRHH**: `admin@rrhh.local` / `Admin123!`
- **Asistente de RRHH**: `asistente@rrhh.local` / `Asistente123!`

---

## Cómo ejecutar el proyecto (Node.js 24.15.0 via NVM)

### 1. Activar Node 24.15.0
```powershell
nvm use 24.15.0
node -v
```

### 2. Iniciar el Backend API (Puerto 3001)
```powershell
cd backend
npm install
npm run build
npm start
```
> Para desarrollo con recarga automática: `npm run dev`
> Para ejecutar pruebas automatizadas: `npm test`

### 3. Iniciar el Frontend desacoplado (Puerto 3000)
En otra terminal:
```powershell
cd frontend
npm start
```
Luego abrir en el navegador: `http://localhost:3000` (o abrir `frontend/index.html` desde cualquier servidor web como Live Server, Apache o Nginx).

---

## Endpoints JSON del Backend

- `GET /api/health` — Estado del servicio
- `POST /api/auth/login` — Autenticación JWT
- `GET /api/auth/me` — Usuario autenticado
- `GET /api/users` · `POST /api/users` · `PATCH /api/users/:id/status` — Gestión de usuarios (`ADMIN_RRHH`)
- `GET /api/profiles` · `GET /api/profiles/:id` — Consulta de perfiles y criterios
- `POST /api/profiles` · `PUT /api/profiles/:id` · `PATCH /api/profiles/:id/status` · `DELETE /api/profiles/:id` — Gestión de perfiles (`ADMIN_RRHH`)
- `POST /api/evaluations` — Carga de currículum PDF (`multipart/form-data` campo `cvPdf` o JSON `pdfBase64`) y evaluación contra criterios del perfil
- `GET /api/reports/summary` — KPIs y resumen por perfil
- `GET /api/reports/evaluations` · `GET /api/reports/evaluations/:id` — Historial filtrable y detalle por criterio
- `DELETE /api/reports/evaluations/:id` — Eliminar evaluación (`ADMIN_RRHH`)
