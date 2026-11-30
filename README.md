```markdown
# SIGEA — Sistema Integral de Gestión de Entornos y Activos

Plataforma multiplataforma desarrollada para el **SENA** orientada a administrar de manera automática el uso de los ambientes de formación y de todos los activos tecnológicos (monitor, teclado, mouse y torre) durante las clases de formación. El sistema garantiza trazabilidad completa de cada activo institucional, automatiza procesos operativos y genera evidencia verificable sobre el uso de los recursos institucionales.

---

## Regla de Oro y Principio Arquitectónico

* **Aislamiento entre capas:** Ninguna capa conoce la implementación interna de las demás; los subsistemas se comunican exclusivamente entre sí mediante interfaces y contratos definidos.
* **Automatización de información:** Si el sistema puede obtener o inferir automáticamente una información a partir de la programación académica o de los datos ya registrados, no debe pedirse manualmente al usuario (el instructor no crea manualmente una clase ni selecciona ficha/ambiente, y el aprendiz no busca manualmente su clase ni selecciona ficha/instructor).
* **Independencia del activo:** Un puesto de trabajo no existe como un objeto indivisible en la base de datos, sino como una agrupación de activos independientes (monitor, teclado, mouse y torre cuando aplique), cada uno con su propio ciclo de vida, ubicación dinámica y trazabilidad.
* **Inmutabilidad (Append-Only):** El historial de uso, novedades y auditoría no se sobrescribe ni se elimina; cada nuevo evento genera registros nuevos para conservar la trazabilidad completa.

---

## Stack Tecnológico

* **Backend (API REST):** Bun + Express.js + TypeScript
* **ORM y Base de Datos:** Prisma ORM + PostgreSQL (orquestado con Docker)
* **Frontend Web (Panel Administrativo):** React + Vite + Tailwind CSS + TypeScript
* **Frontend Móvil (App Operativa):** React Native + Expo (SDK 58) + Expo Router + Expo Camera
* **Seguridad y Control de Acceso:** Autenticación basada en tokens (JWT) y separación estricta de entornos por rol (Aprendiz e Instructor en móvil; Administrador en web)

---

## Estructura del Monorepo

```text
SIGEA-V2.0/
├── backend/                   # API REST (Bun + Express + Prisma)
│   ├── prisma/                # Esquema relacional (schema.prisma) y seed
│   └── src/                   # Controladores, servicios, repositorios, rutas y middlewares
├── frontend/
│   ├── web/                   # Panel Web Administrativo (React + Vite)
│   └── mobile/                # Aplicación Móvil (Expo / React Native)
└── docker-compose.yml         # Contenedor de base de datos PostgreSQL

```

---

## Requisitos Previos

* **Bun** (v1.0 o superior): [bun.sh](https://bun.sh)
* **Docker** y **Docker Compose**: [docker.com](https://www.docker.com/)
* **Git**: [git-scm.com](https://git-scm.com/)
* **Expo Go** (en dispositivo móvil para pruebas de escaneo en campo)

Verifica las instalaciones en tu terminal:

```bash
bun --version
docker --version
docker-compose --version
git --version

```

---

## Cómo Correr el Proyecto

### 1. Clonar el repositorio y levantar PostgreSQL con Docker

```bash
git clone [https://github.com/stivensena369-cpu/SIGEA-V2.0.git](https://github.com/stivensena369-cpu/SIGEA-V2.0.git)
cd SIGEA-V2.0
docker-compose up -d

```

### 2. Configurar y ejecutar el Backend

Crea o revisa tu archivo `backend/.env` asegurándote de tener configurada `DATABASE_URL`, `JWT_SECRET` y `PORT`:

```env
DATABASE_URL="postgresql://postgres:postgresql@localhost:5435/SIGEA?schema=public"
JWT_SECRET="cambia_esta_clave_secreta"
PORT=4000

```

Instala dependencias, genera el cliente de Prisma, sincroniza el esquema, carga los datos iniciales y arranca el servidor:

```bash
cd backend
bun install
bunx prisma generate
bunx prisma db push
bun run prisma/seed.ts
bun run dev

```

### 3. Configurar y ejecutar el Frontend Web

Crea o revisa `frontend/web/.env`:

```env
VITE_API_URL=http://localhost:4000/api

```

Instala dependencias y levanta el servidor web:

```bash
cd ../frontend/web
bun install
bun run dev

```

### 4. Configurar y ejecutar la App Móvil (Expo SDK 58)

Crea o revisa `frontend/mobile/.env` (usa la IP local de tu equipo en la red si pruebas desde un dispositivo físico):

```env
EXPO_PUBLIC_API_URL=http://localhost:4000/api

```

Instala dependencias e inicia Expo:

```bash
cd ../mobile
bun install
bunx expo start

```

---

## Flujo de Trabajo Git

* **`main`:** Rama de producción protegida; contiene únicamente código estable y verificado. No se realizan *commits* directos.
* **`develop`:** Rama de integración donde se consolidan los cambios probados antes de pasar a `main`.
* **`feature/*` y `fix/*`:** Ramas aisladas para funcionalidades o correcciones, integradas mediante Pull Request hacia `develop`.

---

## Equipo

* **Stiven** — Líder Backend
* **Astrid** — Líder Frontend

---

## Estado del Proyecto

En desarrollo activo bajo arquitectura modular por capas, con integración continua en `develop` y rama productiva `main`.

```

```