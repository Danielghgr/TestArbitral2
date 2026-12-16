# Test de Árbitros — FBM

App web con login para que los árbitros de la Federación de Baloncesto de Madrid hagan un test oficial mensual, más un modo de práctica libre sin login. Construida con Next.js + Supabase, desplegada en Vercel.

- **`/practica`** — pública, sin login, tests aleatorios ilimitados para entrenar.
- **`/login` → `/test`** — test oficial, un único intento por periodo abierto.
- **`/admin`** — panel de gestión, con distintas vistas según el rol.

---

## 1. Roles y qué puede hacer cada uno

Hay tres roles, además de cualquiera que no tenga cuenta (visitante anónimo):

| | Visitante (sin login) | Árbitro | Responsable | Admin |
|---|---|---|---|---|
| Hacer tests de práctica (`/practica`) | ✅ | ✅ | ✅ | ✅ |
| Hacer el test oficial (`/test`) | ❌ | ✅ (un intento por periodo) | ❌ | ❌ |
| Ver su propio historial (`/mis-resultados`) | ❌ | ✅ | ❌ | ❌ |
| Cambiar su propia contraseña (`/cuenta`) | ❌ | ✅ | ✅ | ✅ |
| Ver los resultados de **todos** los árbitros | ❌ | ❌ | ✅ | ✅ |
| Filtrar y exportar resultados a Excel | ❌ | ❌ | ✅ | ✅ |
| Dar de alta / baja usuarios | ❌ | ❌ | ❌ | ✅ |
| Cambiar la categoría o el rol de un usuario | ❌ | ❌ | ❌ | ✅ |
| Abrir / cerrar periodos de test | ❌ | ❌ | ❌ | ✅ |
| Ver estadísticas de uso del modo práctica | ❌ | ❌ | ❌ | ✅ |
| Enviar, modificar y borrar partes de actividades («Registro actividades») | ❌ | ❌ | ✅ (los de su grupo) | ❌ |
| Ver todos los partes y las horas por técnico y mes | ❌ | ❌ | ❌ | ✅ |

**Detalle de cada rol:**

- **Árbitro** (rol `usuario` en la base de datos): es el rol por defecto de cualquier usuario que se dé de alta. Solo ve el test oficial, su propio historial y su cuenta. Al iniciar sesión entra directo en `/test`.
- **Responsable**: pensado para alguien que solo necesita **consultar** resultados (por ejemplo, un coordinador), sin poder tocar usuarios ni periodos. Además de los resultados, tiene la pantalla «Registro actividades» (ver apartado 6). Al iniciar sesión entra directo en la pantalla de resultados, y si intenta entrar a cualquier otra URL del panel de admin (usuarios, periodos...) escribiéndola a mano, se le redirige de vuelta — está bloqueado también a nivel de base de datos, no es solo que no vea el botón.
- **Admin**: acceso total al panel. Al iniciar sesión entra en `/admin`, con las 5 pestañas: Resumen, Usuarios, Periodos, Resultados y Uso de práctica.

---

## 2. Cómo dar de alta (o gestionar) usuarios

Todo se hace desde el panel, sin tocar Supabase directamente:

1. Entra como **admin** en `/admin/usuarios`.
2. En "Dar de alta un usuario", rellena:
   - **NICK** — será su identificador único para iniciar sesión (no es un email real, aunque por dentro Supabase lo necesite en ese formato; eso lo gestiona la app sola, tú y los árbitros solo veis y usáis el NICK).
   - **Contraseña inicial** — la eliges tú; no hay ningún email de confirmación, la cuenta queda activa al momento. Anótala en algún sitio seguro para pasársela a la persona, porque tampoco tú podrás volver a consultarla después.
   - **Categoría** — desplegable (1ª Nacional, 1ª Autonómica, Autonómico Grupo A/B/C, Grupo de Tecnificación, Autonómico Primer Año, Escuela, o "Sin categoría").
   - **Rol** — Árbitro / Responsable / Admin.
3. Pulsa "Crear usuario".

**Para editar a alguien que ya existe**, en la tabla de abajo cada fila tiene desplegables de Categoría y Rol que se guardan solos al cambiarlos (sin botón de "guardar"), y un botón "Dar de baja" / "Reactivar" para bloquear o desbloquear el acceso sin borrar su cuenta ni su historial.

**Para dar de alta a varios de golpe**, en esa misma página hay una tarjeta "Importar varios usuarios desde Excel":

1. Pulsa "Descargar plantilla" para bajarte un Excel de ejemplo con las columnas correctas.
2. Rellena una fila por persona. Columnas: `NICK` y `Contraseña` (obligatorias), y opcionalmente `Categoría` (debe escribirse igual que en la lista de categorías) y `Rol` (Árbitro / Responsable / Admin — si se deja vacío, se crea como Árbitro).
3. Sube el archivo con el selector de archivo. Se crean uno a uno automáticamente, y al terminar se muestra una tabla con el resultado fila por fila (creado correctamente, o el motivo del fallo — por ejemplo un NICK duplicado).

No hace falta terminal ni Node para esto — todo ocurre en el navegador.

**Para resetear la contraseña de alguien que la ha olvidado**, pulsa el botón **"Resetear contraseña"** de su fila en `/admin/usuarios` y confirma. La contraseña pasa a ser siempre `cambiar123` y el cambio es inmediato. Pásasela a esa persona y pídele que la cambie al entrar (arriba a la derecha, "Cambiar contraseña"), porque `cambiar123` la conocéis todos y no debe dejarse como contraseña definitiva. La contraseña por defecto está fijada en el servidor (`app/api/admin/usuarios/reset-password/route.ts`, constante `PASSWORD_POR_DEFECTO`), así que si algún día quieres otra, se cambia ahí.

**Para que alguien cambie su propia contraseña** más adelante, no hace falta que el admin intervenga: cualquier usuario puede hacerlo él mismo desde "Cambiar contraseña" (arriba a la derecha, una vez logueado) → `/cuenta`.

---

## 3. Cómo cambiar las preguntas del test

Las preguntas viven en la tabla `preguntas` de Supabase, y las usan tanto el test oficial como el modo práctica (es el mismo banco). Hay dos formas de tocarlas:

### Opción A — Reemplazar todo el banco desde un Excel (recomendado para cambios grandes)

Usa el script incluido en `scripts/importar-preguntas.mjs`. El Excel debe tener exactamente estas columnas (mismo nombre, no hace falta el mismo orden):

- `Question`
- `Answer 1`
- `Answer 2`
- `Answer 3`
- `Correct Answers` → un número: `1`, `2` o `3` (cuál de las tres es la correcta)
- `Answer Explanation` → opcional, puede ir vacío en algunas filas

Desde tu ordenador (necesitas Node.js instalado):

```bash
npm install xlsx @supabase/supabase-js
SUPABASE_URL=https://tu-proyecto.supabase.co SUPABASE_SERVICE_ROLE_KEY=tu_clave_service_role node scripts/importar-preguntas.mjs ruta/a/tu/excel.xlsx
```

⚠️ Este script **borra todas las preguntas anteriores** y sube las nuevas del Excel (reemplazo completo, no añade). Si prefieres que añada en vez de reemplazar, hay que comentar la línea que hace el `delete` dentro del propio script.

La `SUPABASE_URL` es tu URL de proyecto (sin nada detrás del `.co`), y la `SUPABASE_SERVICE_ROLE_KEY` la sacas de Supabase → Project Settings → API (la fila "service_role", no la "anon"). Es una clave secreta: no la compartas ni la subas a ningún sitio público.

### Opción B — Editar preguntas sueltas directamente en Supabase

Para corregir una pregunta puntual, añadir una nueva, o borrar una:

1. Ve a Supabase → **Table Editor** → tabla `preguntas`.
2. Edita la fila directamente haciendo doble clic en la celda que quieras cambiar, o usa "Insert row" para añadir una pregunta nueva, o el icono de papelera para borrar una.
3. Los cambios se aplican al momento — no hace falta redesplegar nada en Vercel, ya que la app siempre lee las preguntas en tiempo real desde Supabase.

**Columnas de la tabla `preguntas`:** `enunciado` (el texto de la pregunta), `opcion1`/`opcion2`/`opcion3` (las tres respuestas), `correcta` (número 1, 2 o 3), `explicacion` (texto que se muestra al corregir, puede dejarse vacío).

---

## 4. Periodos del test oficial

Solo el admin puede gestionarlos, desde `/admin/periodos`:

- Crea uno nuevo con un nombre (ej. "Marzo 2027"), fecha de inicio y fecha de fin.
- Mientras la fecha de hoy esté dentro de ese rango y el periodo esté activo, el test oficial estará disponible para los árbitros en `/test`.
- Cada árbitro solo puede hacer **un intento** por periodo — está bloqueado tanto en la interfaz como en la propia base de datos, así que no hay forma de saltárselo aunque se manipule la app desde el navegador.
- El número de preguntas del test oficial es fijo (25), configurado en el código (`app/api/test/preguntas/route.ts`), no desde la interfaz.

### Apertura automática cada mes (día 1 al 15)

No hace falta que entres a crear el periodo a mano cada mes: hay un workflow de GitHub Actions (`.github/workflows/abrir-periodo-mensual.yml`) que prepara el periodo del mes siguiente (llamado con el mes y año, ej. "Marzo 2027"), del día 1 al día 15.

**Cómo funciona, y por qué es fiable:**

- El test oficial no se "abre" ejecutando nada el día 1: se abre **por fechas** (la app comprueba si hoy está entre el inicio y el fin del periodo). Por eso basta con que el periodo **exista** antes del día 1; crearlo con antelación no lo abre antes de tiempo.
- GitHub no garantiza la hora exacta de los workflows programados y a veces los retrasa varias horas. Para no depender de una única ejecución, el workflow se lanza los **días 26, 27 y 28** de cada mes (existen en todos los meses) y, como red de seguridad, también el **día 1**. Con que se ejecute una sola de esas cuatro veces, el periodo queda creado.
- Es seguro ejecutarlo varias veces: si ya existe un periodo que empiece ese mes (automático o creado por ti con otras fechas), no crea otro. Así que si prefieres un rango distinto un mes concreto (por ejemplo, del 1 al 10), créalo tú mismo desde `/admin/periodos` y el automático lo respetará.
- Lo verás aparecer en `/admin/periodos` ya desde el día 26-28 (como "Programado / cerrado"), así que puedes comprobar con días de margen que el del mes siguiente está listo.
- Si prefieres que un periodo no se vuelva a crear, no lo borres: **desactívalo** desde `/admin/periodos`. Mientras exista la fila, el automático no crea otro para ese mes.

Para activarlo hace falta configurar dos cosas, una vez:

1. **En Vercel** (Settings → Environment Variables), añade una variable `CRON_SECRET` con un texto largo e inventado por ti (a modo de contraseña técnica), marcada para Production. Haz un redeploy después de añadirla.
2. **En GitHub** (Settings → Secrets and variables → Actions), añade dos secrets:
   - `APP_URL` — la URL de tu app en Vercel, sin barra al final (ej. `https://tu-proyecto.vercel.app`).
   - `CRON_SECRET` — el mismo valor exacto que pusiste en Vercel.

A partir de ahí, funciona solo. Si quieres forzarlo manualmente (por ejemplo para probarlo, o si un mes fallara), ve a la pestaña "Actions" de GitHub, entra en "Abrir periodo mensual" y pulsa "Run workflow". Cada ejecución comprueba el mes actual y el siguiente.

Si en algún momento quieres cambiar el rango de fechas (por ejemplo, del 1 al 10 en vez de al 15), edita la línea `fin` en `app/api/cron/crear-periodo/route.ts`.

**Detalle de horario:** la app compara fechas en hora UTC, así que el test se abre y se cierra sobre la 01:00 (invierno) o las 02:00 (verano) de la madrugada, hora de la península, y no justo a las 00:00.

---

## 5. Resultados

En `/admin/resultados` (visible para admin y responsable):

- Filtros combinables: buscador por NICK, periodo, categoría, rango de nota (%), y rango de fechas.
- Botón **"Exportar a Excel"**: descarga un `.xlsx` con exactamente las filas que estés viendo en ese momento (si filtras antes, exporta solo lo filtrado).

Cada árbitro, además, puede ver su propio historial (solo el suyo) en `/mis-resultados`.

---

## 6. Registro de actividades

Los responsables envían partes de las actividades que se realizan con los técnicos (formaciones, sesiones, etc.), y el administrador ve el total.

**Responsable** (pestaña «Registro actividades»). El formulario tiene estos campos:

| Campo | Cómo se rellena |
|---|---|
| RESPONSABLE | No se rellena: es el responsable que envía el parte. |
| GRUPO | No se rellena: es la **categoría del responsable** (la que le pone el admin en `/admin/usuarios`). |
| TÉCNICO(S) | Texto libre: se escribe el nombre (ej. `ASPA`) y se pulsa **Añadir**; los añadidos aparecen al lado, con una × para quitarlos. Hace falta al menos uno. **No tienen que ser usuarios de la aplicación**. Se guardan siempre **en mayúsculas y sin tildes** (la Ñ se conserva) y sin espacios de más (`  pedro  lópez ` se guarda como `PEDRO LOPEZ`), y no se repiten. |
| Nº DE HORAS | Desplegable de 0,5 en 0,5 hasta 12. |
| FECHA | Fecha de la actividad. |
| NÚMERO DE ASISTENTES | Texto libre. |
| LUGAR | Texto libre. |
| COMENTARIO / OBSERVACIONES | Opcional, texto libre. |

Debajo del formulario aparecen **los partes de todo su grupo** (también los enviados por otros responsables de la misma categoría), y puede **modificar o borrar cualquiera** con los botones «Modificar» y «Borrar». El responsable original y el grupo no cambian al modificar; solo queda anotado quién lo modificó y cuándo. **Borrar pide confirmación y es definitivo**: no se puede deshacer, y lo puede hacer cualquier responsable del grupo, aunque no sea quien envió el parte.

Un responsable sin categoría asignada no puede enviar partes (la pantalla se lo indica): hay que ponerle una categoría en `/admin/usuarios`.

**Administrador** (pestaña «Registro actividades»). Ve dos cosas:

- **Horas por técnico y mes:** una fila por técnico, una columna por mes y el total. Cada técnico suma las **horas completas** de cada parte en el que aparece (un parte de 2 h con 3 técnicos suma 2 h a cada uno). La última fila suma las columnas. Como los técnicos son texto libre, **cada nombre escrito de forma distinta cuenta como una persona distinta** (`JOSÉ` y `JOSE`, o `ASPA` y `ASPA R.`, salen en filas separadas); conviene que los responsables los escriban siempre igual. El botón **«Exportar a Excel»** (arriba a la derecha de la tabla) descarga un `.xlsx` con la misma tabla, incluida la fila y la columna de totales, con las horas como números para poder sumarlas o filtrarlas en Excel.
- **Lista de todos los partes** de todos los grupos. El administrador solo consulta: no envía, modifica ni borra partes.

**Base de datos:** tabla `actividades` (definida en `supabase/schema.sql`; si la base de datos ya existía, basta con ejecutar `supabase/migracion_actividades.sql`). Los responsables y el administrador solo pueden **leer** la tabla desde el navegador (cada responsable, únicamente los partes de su grupo); crear, modificar y borrar partes pasa siempre por el servidor de la aplicación (`app/api/actividades/**`), que comprueba el rol y el grupo de quien lo envía.

---

## 7. Uso de práctica

En `/admin/practica` (solo admin) se ve cuántas veces se ha usado el modo práctica, agrupado por día. No se guarda quién lo hizo ni qué nota sacó — es un contador totalmente anónimo, solo de uso.

---

## 8. Mantenimiento: que Supabase no se pause

El proyecto de Supabase gratuito se pausa automáticamente si pasan 7 días sin ninguna petición a la base de datos. Como el uso de esta app es mensual (por los periodos), hay un workflow de GitHub Actions (`.github/workflows/keep-alive.yml`) que hace una petición de lectura cada 3 días para evitarlo. No requiere que hagas nada una vez configurado — solo asegúrate de que los secrets `SUPABASE_URL` y `SUPABASE_ANON_KEY` están añadidos en el repositorio (GitHub → Settings → Secrets and variables → Actions).

---

## 9. Desplegar desde cero (referencia)

Si algún día necesitas montar el proyecto en un Supabase/Vercel nuevos:

1. **Supabase:** crea el proyecto, ejecuta `supabase/schema.sql` en el SQL Editor (crea tablas, seguridad y funciones), y copia las 3 claves de Project Settings → API.
2. **Primer admin:** para el primerísimo admin (cuando todavía no hay ninguno que pueda entrar al panel para crear a los demás), créalo a mano: ve a Supabase → Authentication → Users → "Add user", y como NICK usa algo simple como `admin` — pon como email `admin@arbitros-fbm.local` (tiene que coincidir exactamente con lo que la app generaría a partir de ese NICK) y la contraseña que quieras. Después, en el SQL Editor:
   ```sql
   update profiles set nick = 'admin', rol = 'admin' where id = (select id from auth.users where email = 'admin@arbitros-fbm.local');
   ```
   A partir de ahí, entra en `/login` con NICK `admin` y esa contraseña, y ya puedes gestionar todo (incluidos más admins/responsables) desde el propio panel, sin volver a tocar SQL.
3. **Preguntas:** importa tu Excel con `scripts/importar-preguntas.mjs` (ver sección 3).
4. **Vercel:** conecta el repo de GitHub, añade las 3 variables de entorno de Supabase en Settings → Environment Variables (marca "Production" en las tres), y despliega. Framework Preset debe detectarse solo como "Next.js".
5. **Keep-alive:** añade los secrets de GitHub Actions (sección 8) para que Supabase no se pause.

Cada `git push` a `main` despliega automáticamente en Vercel.

---

## Notas técnicas

- Stack: Next.js 14 (App Router) + Supabase (Postgres + Auth) + Tailwind, hosting estático/serverless en Vercel.
- La seguridad de quién puede ver/tocar qué está aplicada a nivel de base de datos (Row Level Security de Supabase), no solo ocultando botones en la interfaz — así que aunque alguien manipule el navegador, sigue sin poder acceder a datos que no le correspondan.
- La `service_role key` de Supabase (permisos totales, salta la seguridad) solo se usa en el servidor, en las rutas de `/api/admin/*`, y solo después de comprobar que quien llama ya está autenticado como admin. Nunca llega al navegador.
