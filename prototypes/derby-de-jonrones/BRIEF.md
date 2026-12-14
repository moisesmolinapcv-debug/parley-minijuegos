# BRIEF — Prototipo en gris del *timing* del Derby de Jonrones

Departamento: D5-Proto · Fase 5 (D-35) · Skill: `prototype-fast` · Fecha: 2026-11-27

```text
QUESTION:   ¿Se siente bien batear a tiempo, y un jugador nuevo conecta su primer jonrón en menos de 30 s?
CORE VERB:  tocar (clic, toque o Espacio) cuando la pelota llega al anillo de contacto.
THROWAWAY:  sí. La plataforma no lo importa. Si el veredicto es "mantener", la producción se reescribe
            en el proyecto real (Canvas 2D + plataforma); no se copia este código.
TIMEBOX:    construcción ≤ 60 min · sesión del Director: 5–10 min, sin explicación previa.
KEEP IF:    (visibles con la tecla D)
            - un jugador nuevo conecta su primer jonrón en < 30 s desde que abre la página
              (cronómetro "primer jonrón" del HUD de depuración);
            - dice que el jonrón "se ganó" por tocar a tiempo y no por suerte;
            - la curva (N13) y el cambio (N6) se distinguen sin que se los expliquen;
            - repite (Revancha) sin que se lo pidan.
KILL IF:    - el toque se siente tarde o incierto ("toqué y no pasó lo que esperaba"): latencia alta o
              error sistemático de signo en el HUD;
            - el anillo no basta para saber cuándo tocar y hace falta explicarlo;
            - los jonrones parecen azar.
RETUNE IF:  un valor está mal: se cambia UNA constante de arriba de main.js (PRACTICE_MPH, WINDUP_MS,
            LATE_GRACE_MS, HITSTOP_MS...). Los números de verdad (ventanas, velocidades, franjas) viven
            en src/rules/ y BALANCE.md y NO se cambian aquí.
RESULT:     (pendiente: veredicto del Director)
```

## Qué mide
- **Cronómetro de carga a primer jonrón** (HUD de depuración, y `localStorage["derby-proto:first-hr"]`
  con `{firstHrMs, where, at, history}` para el Co-Director).
- **Error del último toque** en ms, **franja** según `swingOutcome`, **latencia** evento→cuadro y **fps**.
- El toque se juzga con `event.timeStamp` (mismo reloj que `performance.now`) frente al instante ideal
  (suelta + `flightTimeMs`), nunca con lo pintado. Solo cuenta el primer toque del lanzamiento. Si no se
  batea: strike cantado.

## Cómo jugar
1. Servirlo: `npm run dev` y abrir `http://127.0.0.1:5174/prototypes/derby-de-jonrones/` (cualquier
   servidor estático en la raíz del proyecto sirve).
2. Elegir lanzador (N1, N6 con cambio, N13 con curva, N30 jefe) y tocar "¡A practicar!".
3. **Práctica** (D-35): 3 lanzamientos lentos, sin outs ni fichas, con las 3 indicaciones de Gumersindo.
4. **Ronda**: 5 outs (`OUTS_PER_ROUND`) y la meta del nivel. Pantalla con solo 2 datos: outs que quedan y
   "j de {meta} jonrones". Tras cada toque: palabra (Temprano / ¡Perfecto! / Tarde), marca en la barra de
   timing y el resultado (con distancia en pies si es jonrón).
5. Al final: jonrones, nivel superado o no, "Revancha" y "Otro lanzador".
- **Controles:** tocar o clic en cualquier parte, o Espacio/Enter. **D** abre/cierra el HUD de depuración.
  **R** = Revancha en la pantalla final.

## Valores del prototipo que NO salen de `src/rules/`
- `PRACTICE_MPH = 55` (≈ 669 ms de vuelo; N1 va a 70–73 mph ≈ 520 ms). D-35 pide "lentos" sin cifra.
- `WINDUP_MS = 700` (el diseño dice ~1 s), `FIRST_WINDUP_MS = 900`, `RESULT_MS = 1100`, `HR_RESULT_MS = 1600`.
- `LATE_GRACE_MS = 260`: un toque tras el instante ideal sigue contando (abanicada) hasta ese margen;
  después es strike cantado. Cubre la franja de abanicada tardía de todos los niveles.
- `HITSTOP_MS = 70` (0 con reducir movimiento).
- Trayectorias: curva = arco alto que cae; slider = se desliza de lado; splitter = cae al final;
  cambio = más lento (mph −10 de `PITCH_TYPES`). Estela de color según el tipo.
