# OptativaFrontend - Sistema de Gestión y Facturación

Aplicación web desarrollada en React y Vite para la administración de facturación electrónica, gestión de emisores, receptores, categorías, impuestos, pagos, usuarios y logs de auditoría. Se conecta mediante API REST (AWS API Gateway) a servicios respaldados por MySQL (RDS) y DynamoDB.

## Arquitectura y Stack Tecnológico

* **Frontend:** React 18, React Router DOM, Vite, SweetAlert2.
* **Backend Serverless:** AWS API Gateway + AWS Lambda (Python 3 / PyMySQL / Boto3).
* **Persistencia Híbrida:**
   * **AWS RDS (MySQL):** Core transaccional (`mysql_facturacion`) y módulo de identidad/RBAC (`mysql_seguridad`) con Stored Procedures atómicos.
   * **AWS DynamoDB:** Catálogo de `Servicios` (100 registros con al menos 50 atrubutos en cada uno) y bitácora inmutable `Logs_auditoria`.
* **Seguridad:** Autenticación stateless mediante **JWT (HS256)**, control de acceso basado en roles (**RBAC**: `ADMIN`, `FACTURADOR`, `AUDITOR`), sanitización de entradas contra XSS.

## Requisitos Previos

* Node.js 18 o superior
* npm 9 o superior


## Dynamo
1. Crear la tabla `Servicios` con clave de partición `servicio_id` de tipo `String`.
2. Crear la tabla `Logs_auditoria` con clave de partición `entidad_id` y clave de ordenación `timestamp_utc` de tipo `String`.


## RDS
1. Crear una instancia de `Aurora & MySQL`.
2. Conectarse desde DataGrip.
3. Crear las bases de datos con los scripts `creationAndInitialData-sql` y `storedProcedures.sql`.

## Lambdas

1. Crear las lambas `lambda_crearServicio`, `lambda_eliminarServicio`, `lambda_facturacion_rds`, `lambda_modificarServicio`, `lambda_mostrarServicio`.
2. Agregar el código de cada lambda.
3. Configurar las variables de entorno `DB_HOST`, `DB_PASS`, `DB_USER`, `JWT_SECRET` en `lambda_facturacion_rds` con los valores necesarios.
4. Configurar la variable de entorno `JWT_SECRET` en las lambdas restantes.

## Instalación y Ejecución Local

1. Clonar el repositorio:
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd OptativaFrontend
   
2. Instalar dependencias
   ```bash
   npm install
   
3. Configurar variables de entorno copiando la plantilla .env.example a .env
   ```bash
   cp .env.example .env
   
4. Iniciar el servidor
   ```bash
   npm run dev