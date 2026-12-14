# Requisitos de Backend Futuro — Mini Juegos con Grandes Premios

**Versión:** 1.0 · **Actualizado:** 2026-12-11 · [Plan Maestro](../PLAN_MAESTRO.md) · [GDD](GDD.md) · [Balance](balance/BALANCE.md) · [Reglas](../REGLAS.MD)

> **Estado:** Documento de especificación técnica de la Fase 6. En la etapa actual (**modo prueba con `PREMIO DEMO`**, D-08 y D-10), el micrositio opera 100 % en el cliente (`localStorage`) sin backend. **Ningún premio con valor comercial real puede habilitarse hasta implementar este backend y cerrar los 5 bloqueantes de la sección 1.**

---

## 1. Alcance y frontera Cliente vs Servidor

### 1.1 Qué corre hoy en el cliente (modo prueba `PREMIO DEMO`)
- **Persistencia local (`src/platform/store.js`):** perfil, saldo de Fichas Parley, progreso de niveles/estrellas, racha de 7 días, misiones, puntos de ranking, comprobantes de premios demo, historial de rondas verificables y ajustes se guardan en `localStorage` (`parley-mini-juegos`, esquema v2).
- **RNG local (`src/rules/rng.js`):** `xoshiro128**` sembrado con `SplitMix64` (BigInt) genera tableros, torres, secuencias de lanzamientos y sobres a partir de una semilla local, con huella `SHA-256` calculada en el navegador (`src/app/games/shared/sha256.js`).
- **Riesgo aceptado solo en modo prueba (D-08, D-10):** cualquier usuario técnico puede inspeccionar o modificar `localStorage` y el reloj del dispositivo. Esto es aceptable mientras no existan premios reales ni dinero involucrado.

### 1.2 Frontera obligatoria para producción con premios reales

| Responsabilidad | Etapa actual (Demo) | Etapa producción (Premios reales) |
|---|---|---|
| Generación de semilla y tablero/torre/lanzamientos | Cliente (`localStorage`) | **Servidor** (*commit-reveal* criptográfico; tablero/torre ocultos hasta cada acción) |
| Billetera de Fichas Parley, entradas, cobros y recarga | Cliente (`wallet.js`) | **Servidor** (ledger inmutable autoritativo) |
| Validación de rondas y liquidación de premios/estrellas | Cliente (`src/rules/*`) | **Servidor** (ejecutando el mismo `src/rules/*.js` en Node.js) |
| Ranking semanal y catálogo/canje de premios | Simulado en cliente | **Servidor** (rivales reales o etiquetados, stock y canje auditado) |
| Pausa voluntaria, +18 y autoexclusión | Cliente (`localStorage`) | **Servidor** (vinculante por cuenta, imposible de evadir borrando cookies) |
| Renderizado UI, Canvas 2D, audio sintetizado y accesibilidad | Cliente (`src/app/`) | **Cliente** (sin cambios visuales ni de UX) |

### 1.3 Los 5 bloqueantes no negociables antes de premios reales (`REGLAS.MD §8`)
1. **Backend autoritativo:** RNG *commit-reveal* criptográfico, billetera/ledger, ranking y antifraude en servidor propio.
2. **Validación legal:** aprobación formal por el área legal de Parley (Licencia SUNAHIP N° 0001 / CNC-OL-25-007) de las bases promocionales y mecánicas de premios.
3. **URL oficial de juego responsable:** sustituir `{URL_JUEGO_RESPONSABLE}` en `src/platform/config.js` por la URL oficial vigente.
4. **Propiedad intelectual:** búsqueda y registro de marcas para la *Liga Estelar Parley*, sus 8 equipos y mascotas (`docs/features/universo/design.md`).
5. **Logos vectoriales:** incorporar versiones `SVG`/`AI`/`EPS` oficiales de los logos de Parley.

---

## 2. RNG verificable *commit-reveal* en servidor

La línea roja ética (`PLAN_MAESTRO.md §3`, `BALANCE.md §1`) prohíbe alterar probabilidades según historial, racha, saldo o tiempo. El servidor debe sostener esa garantía de forma criptográficamente verificable y **100 % compatible con `src/rules/rng.js`**.

### 2.1 Protocolo *commit-reveal* por ronda
1. **Antes de iniciar la ronda (o al rotar el par de semillas de sesión):**
   - El servidor genera un `serverSeed` aleatorio criptográfico de **256 bits** (`crypto.randomBytes(32).toString('hex')`).
   - Calcula y publica inmediatamente el compromiso: `commit = SHA-256(serverSeed)` (64 caracteres hexadecimales).
   - El cliente aporta o acepta un `clientSeed` (32 caracteres hexadecimales modificable por el jugador antes de la ronda) y un `nonce` entero monotónico por jugador (`1, 2, 3…`).
2. **Derivación determinista compatible con `src/rules/rng.js`:**
   - Nota de `BALANCE.md §1`: `seedFromString()` usa FNV-1a (no criptográfico). En servidor, la semilla de ronda **no** sale de FNV-1a sino de HMAC-SHA256:
     ```js
     // Node.js (crypto nativo)
     const digest = crypto
       .createHmac('sha256', serverSeed)
       .update(`${clientSeed}:${nonce}:${game}:${level}`)
       .digest();
     // Primeros 64 bits sin signo → BigInt compatible con toSeed64() / createRng()
     const roundSeed64 = digest.readBigUInt64BE(0);
     ```
   - `roundSeed64` (`BigInt` de 64 bits) se pasa directamente a `createRng(roundSeed64)` y `childSeed(roundSeed64, label)` de `src/rules/rng.js` (`SplitMix64` → estado inicial de `xoshiro128**`).
   - Esto garantiza que **cualquier cliente o verificador independiente** que ejecute `src/rules/{rng,mines,towers,derby}.js` con `(serverSeed, clientSeed, nonce, game, level)` obtenga **exactamente** el mismo tablero (`generateBoard`), la misma torre (`generateTower`), la misma secuencia de lanzamientos (`pickPitch`) y el mismo sobre (`derbyEnvelopeReward`, flujo hijo `childSeed(roundSeed64, 'sobre')`).
3. **Durante la ronda (secreto en servidor):**
   - El servidor mantiene `serverSeed` privado y nunca envía las posiciones no reveladas de ponches (`mines.js`) ni ujieres (`towers.js`).
   - En cada acción (`/rounds/action`), el servidor responde solo con el resultado de la casilla/piso tocado y el estado actualizado (`picks`/`floor`, `payoutIfCashOut`, `starsReached`).
   - Persistencia DG-02: si el jugador recarga o cambia de dispositivo, `/rounds/start` o `/rounds/active` reanuda la ronda pendiente con la misma `roundSeed64` y acciones acumuladas.
4. **Revelación post-ronda:**
   - Al terminar la ronda (`cashed`, `busted`, `cleared`, `fallen`, `top` o fin de 5 outs / "¡Barrida!"), el servidor revela `serverSeed` en claro junto con el tablero/torre completo o log de lanzamientos.
   - El jugador puede verificar en cualquier momento que `SHA-256(serverSeed) === commit` y reconstruir el resultado exacto con `/api/v1/fairness/verify` o localmente en el navegador.
5. **Aislamiento de la práctica guiada:**
   - Las prácticas (`mines-practice.js`, `towers-practice.js`, `derby-practice.js`) pueden seguir ejecutándose localmente sin consumir entradas ni `nonce` de rondas reales, ya que no otorgan fichas, XP, estrellas ni puntos de ranking.

---

## 3. Billetera autoritativa, idempotencia y antifraude

### 3.1 Ledger inmutable de Fichas Parley
- Nunca actualizar un campo `balance` con `UPDATE balance = balance + X` sin respaldo auditable.
- Usar un **ledger append-only** (`wallet_ledger`):
  - Columnas mínimas: `id (UUIDv7)`, `user_id`, `idempotency_key (UNIQUE)`, `kind` (`welcome`, `entry`, `payout`, `star_reward`, `level_up`, `streak`, `mission`, `envelope`, `bullpen_refill`, `reward_redeem`), `delta_fichas (BIGINT)`, `balance_after (BIGINT)`, `ref_round_id`, `created_at`.
  - Toda operación monetaria de fichas se ejecuta en transacción ACID con bloqueo pesimista sobre la cuenta (`SELECT ... FOR UPDATE`), validando `balance >= entryCost` y truncado entero `floor` (`BigInt`) idéntico a `src/rules/economy.js`.
  - Tope publicado: `ECONOMY.payoutCapFichas = 10000` por ronda; en Derby, tope `1,5 × entrada` por jonrones (`ECONOMY.derbyMaxPayoutMultiple`).
- **Fichas Parley siguen siendo 100 % gratuitas (D-01, `REGLAS.MD §2`):** el ledger no admite depósitos, compras ni retiros de dinero real.

### 3.2 Idempotencia y concurrencia
- Todas las rutas mutantes (`POST /rounds/start`, `/rounds/action`, `/rounds/finish`, `/rewards/redeem`, `/streak/claim`, `/missions/claim`) exigen cabecera HTTP **`Idempotency-Key`** (UUID v4 generado por el cliente por intención de usuario).
- El servidor almacena `(user_id, idempotency_key, request_hash, response_status, response_body)` con TTL mínimo de 24 horas:
  - Mismo `idempotency_key` + mismo payload → devuelve la respuesta original sin cobrar ni acreditar dos veces.
  - Mismo `idempotency_key` + distinto payload → `409 Conflict`.
- **Ronda única activa por juego:** restricción de unicidad parcial (`UNIQUE (user_id, game) WHERE status = 'playing'`) para impedir rondas paralelas simultáneas sobre el mismo juego (evita *race conditions* entre "cobrar" y "destapar").

### 3.3 Control de recarga del bullpen y reloj autoritativo
- **Recarga gratis (`ECONOMY.recharge`: `< 100 → 300`):** solo se concede cuando el saldo en servidor es `< 100` **y** no existe ninguna ronda activa en ninguno de los 3 juegos. Registrar tasa de recargas por cuenta para telemetría económica (sin bloquear jugadores legítimos).
- **Reloj del servidor:** la racha diaria (`streak`), renovación de misiones diarias/semanales y cierre de ranking semanal (`weekKey` ISO lunes–domingo en zona `America/Caracas`, UTC-4) usan **exclusivamente** la hora del servidor, eliminando el vector de adelanto/retroceso de reloj local.

### 3.4 Antifraude y detección de telemetría imposible en Derby de Jonrones
- **Rate limiting:** límites por cuenta e IP en `/rounds/start` (p. ej. máx. 30 rondas/min) y `/rounds/action` (p. ej. máx. 120 acciones/min) con respuesta `429 Retry-After`.
- **Validación temporal en Derby de Jonrones (juego de habilidad):**
  - El servidor conoce el instante exacto de inicio de cada lanzamiento (`pitchStartedAtMs`) y su duración física real (`flightMs = flightTimeMs(mph)` de `src/rules/derby.js`, más el tiempo fijo de preparación `windupMs`).
  - Al recibir un swing del cliente (`{ pitchIndex, clientTimingErrorMs, clientElapsedMs }`), el servidor valida:
    1. **Consistencia de reloj:** el intervalo transcurrido en el servidor (`serverDeltaMs`) debe ser coherente con `windupMs + flightMs + clientTimingErrorMs` dentro de una ventana de latencia de red razonable (p. ej. tolerancia de jitter/RTT medida al inicio de ronda).
    2. **Anomalías estadísticas (detección de bots/scripts):** marcar para revisión (*shadow flag*, nunca alterando probabilidades en vivo) cuentas con desviación estándar `σ < 3 ms` sostenida sobre ≥ 25 lanzamientos consecutivos o precisión perfecta sistemática en Grandes Ligas (nivel 21–30, `perfectWindowMs` 54–70 ms) combinada con `0` variación de latencia.
    3. **Integridad de secuencia:** el cliente nunca envía el tipo de lanzamiento ni la distancia calculada; el servidor recalcula `swingOutcome(timingErrorMs, pitch, level)` con `src/rules/derby.js`.

---

## 4. Contratos de API REST/JSON propuestos

Base URL independiente del micrositio (p. ej. `https://minijuegos-api.parley.com.ve/api/v1`), JSON UTF-8, HTTPS obligatorio (TLS 1.3), sin tocar `parley.com.ve`.

### 4.1 Autenticación y SSO opcional con `parley.com.ve`
- **Modo cuenta local/ligera (fase intermedia):** sesión anónima firmada (`HttpOnly; Secure; SameSite=Lax`) o JWT de corta duración + refresh token.
- **Modo SSO con `parley.com.ve` (premios reales):** flujo OAuth 2.0 / OIDC (Authorization Code + PKCE) o token firmado por Parley que entregue únicamente `parley_sub` (ID opaco), confirmación `is_adult: true` (+18 verificado) y estado de autoexclusión global. El micrositio **no** accede a saldos reales ni métodos de pago de Parley.

### 4.2 Endpoints principales

| Método y ruta | Propósito | Request clave | Response clave (`200`/`201`) |
|---|---|---|---|
| `POST /api/v1/rounds/start` | Inicia o reanuda una ronda con fichas (`Idempotency-Key`) | `{ game, level, clientSeed? }` | `{ roundId, status, commit, nonce, entryCharged, balanceAfter, state }` (en Derby incluye `pitch0` sin revelar futuros) |
| `POST /api/v1/rounds/action` | Registra toque en Mines, puesto en Towers, swing en Derby o `cashOut` (`Idempotency-Key`) | `{ roundId, action: "reveal"\|"pick"\|"swing"\|"cashout", payload }` | `{ roundId, status, stepOutcome, starsReached, payoutIfCashOut, nextPitch? }` |
| `POST /api/v1/rounds/finish` | Cierra/liquida ronda terminada y revela `serverSeed` (`Idempotency-Key`) | `{ roundId, openEnvelope?: true }` | `{ roundId, serverSeed, commit, clientSeed, nonce, reveal, settlement: { stars, passed, payout, starReward, envelope?, xp, rankingPoints }, balanceAfter }` |
| `GET /api/v1/ranking/weekly` | Ranking semanal (`?game=global\|mines\|towers\|derby&week=YYYY-Www`) | Query params | `{ weekKey, closesAt, isSimulated, optedOut, playerRow, podium, rows[] }` |
| `GET /api/v1/rewards/catalog` | Catálogo de premios vigentes y stock real/demo | — | `{ isDemo, rewards: [{ id, title, description, costFichas, stock, legalTermsUrl, badge }] }` |
| `POST /api/v1/rewards/redeem` | Canjea un premio con Fichas Parley (`Idempotency-Key`) | `{ rewardId }` | `{ receiptId, rewardId, costFichas, balanceAfter, status: "pending_fulfillment"\|"demo", createdAt }` |
| `POST /api/v1/fairness/verify` | Verificación pública e independiente de cualquier ronda terminada | `{ game, level, serverSeed, clientSeed, nonce, commit }` | `{ validCommit, roundSeed64, reconstructed: { strikes? \| rows? \| pitches? } }` |
| `GET /api/v1/responsible-gaming/limits` | Consulta estado de pausa, recordatorio y autoexclusión | — | `{ adultVerifiedAt, pauseUntil, reminderMinutes, rankingOptOut, helpUrl }` |
| `POST /api/v1/responsible-gaming/pause` | Activa pausa voluntaria irreversible (`24h` o `7d`) o actualiza límites | `{ action: "pause"\|"reminder"\|"ranking_opt_out", durationHours? }` | `{ pauseUntil, reminderMinutes, rankingOptOut }` |

**Errores estándar:** formato consistente `{ error: { code, message, details? } }` (`400` validación, `401` sesión, `403` pausa activa / menor de edad, `409` ronda activa / conflicto de idempotencia, `422` saldo insuficiente → cliente ofrece recarga del bullpen, `429` límite de tasa).

---

## 5. Juego responsable, privacidad y cumplimiento en servidor

- **Verificación +18:** en modo premios reales, la verificación de mayoría de edad debe quedar respaldada por el KYC/SSO de Parley (no solo un botón en el navegador) y persistirse con marca de tiempo (`adult_verified_at`).
- **Pausa voluntaria vinculante (`24h` / `7d`):** el servidor rechaza con `403 PAUSE_ACTIVE` cualquier llamada a `/rounds/start` o `/rounds/action` mientras `now() < pause_until`. Ningún endpoint permite acortar ni cancelar una pausa activa (ni siquiera borrando datos del navegador).
- **Autoexclusión del ranking:** flag `ranking_opt_out` persistido en cuenta; excluye al usuario de todas las consultas de `/ranking/weekly` y de premios de podio semanal.
- **URL de ayuda oficial:** servida dinámicamente en `/responsible-gaming/limits` (`helpUrl`), sustituyendo `{URL_JUEGO_RESPONSABLE}` sin requerir recompilar el frontend.
- **Privacidad y minimización de datos:** el micrositio solo almacena el identificador opaco de cuenta, apodo público, avatar, equipo favorito y registros de juego. No solicita dirección física ni datos bancarios dentro del juego; la entrega de premios reales se gestiona por el canal verificado de Parley.
- **Auditoría y retención regulatoria:**
  - Conservar en almacenamiento inmutable (WORM / backups cifrados) durante el plazo que exija la regulación de SUNAHIP / CNC-OL-25-007 (mínimo recomendado: **5 años**): `rounds` (con `serverSeed`, `commit`, `clientSeed`, `nonce`, versión de `src/rules/`), `wallet_ledger`, `reward_redemptions` y eventos de `responsible_gaming_log`.
  - Versionar el catálogo de niveles/probabilidades (`rules_version`) en cada ronda para que una auditoría futura pueda reproducir exactamente una partida aunque cambien tablas en versiones posteriores.

---

## 6. Plan de migración incremental (reutilización de `src/rules/*.js`)

La arquitectura actual (`src/rules/` → `src/platform/` → `src/app/`) fue diseñada específicamente para migrar al servidor **sin reescribir la matemática de los 3 juegos**.

### 6.1 Reutilización directa en Node.js
Todos los módulos de `src/rules/` son ES Modules puros sin dependencias del navegador ni de npm:
- `rng.js` (`createRng`, `childSeed`, `toSeed64`)
- `economy.js` (`ECONOMY`, `minesPayout`, `towersPayout`, `derbyPayout`, `levelFromXp`, `rankFor`, `FEATURE_UNLOCKS`)
- `levels.js` (`MINES_LEVELS`, `TOWERS_LEVELS`, `DERBY_LEVELS`)
- `mines.js` + `mines-result.js`
- `towers.js` + `towers-result.js`
- `derby.js` + `derby-result.js`
- `ranking.js`, `rewards.js`, `fairness.js` (Fase 6)

El servicio backend en Node.js (≥ 20) importa directamente `src/rules/` (como paquete compartido o monorepo `packages/rules/`), garantizando **cero divergencia** entre las simulaciones (`tools/sim/`), las pruebas unitarias (`node --test src/`), la verificación pública y la liquidación en producción.

### 6.2 Fases de migración recomendada
1. **Fase M1 — Empaquetado compartido de `src/rules/`:** fijar `rules_version` y añadir un helper opcional `seedFromHmacHex(hex64)` que convierta los 64 bits de `HMAC-SHA256` a `BigInt` para `createRng()`, manteniendo 100 % retrocompatibilidad con `src/rules/rng.test.js`.
2. **Fase M2 — Adaptador de transporte en `src/platform/`:** introducir una interfaz `RemoteClient` detrás de `platform.js` (`store.js` / `wallet.js` / `ranking` / `rewards` / `round`) para que las pantallas de `src/app/` y los 3 juegos no cambien su contrato `{ id, mount, unmount }`.
3. **Fase M3 — Despliegue sombra (*shadow mode*) en staging:** ejecutar rondas reales contra el backend en entorno de pruebas con `PREMIO DEMO`, validando latencia (< 150 ms p95 en `/rounds/action`), idempotencia, recuperación tras caída y verificación *commit-reveal* al 100 %.
4. **Fase M4 — Activación de premios reales:** tras completar los 5 bloqueantes de la sección 1.3 (auditoría legal, SSO +18, URL oficial, marcas y logos vectoriales), desactivar `isDemo`, activar catálogo real y habilitar monitoreo continuo de ledger y antifraude.
