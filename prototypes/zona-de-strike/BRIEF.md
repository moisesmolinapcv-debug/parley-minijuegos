# BRIEF — Prototipo en gris de "Zona de Strike"

Departamento: D3-Proto · Fase 3 (D-20) · Skill: `prototype-fast` · Fecha: 2026-11-26

```text
QUESTION:   ¿El bucle destapar → decidir cobrar → Revancha da ganas de jugar "una más" con la curva
            real de niveles y la entrada en fichas?
CORE VERB:  destapar casilla / cobrar.
THROWAWAY:  sí. Si el veredicto es "mantener", la producción se reescribe en el proyecto real
            (la plataforma); no se copia este código.
TIMEBOX:    construcción ≤ 60 min (D3-Proto) · sesión de juego del Director: 20–30 min, sin explicación previa.
KEEP IF:    (todas visibles en el HUD de depuración o en el JSON exportado)
            - jugó ≥ 10 rondas sin que se lo pidieran;
            - usó Revancha tras al menos un ponche ("Revanchas tras ponche" ≥ 1);
            - entendió sin explicación cuándo cobrar: primer cobro en ≤ 60 s desde que abrió el
              prototipo y al menos 1 cobro con la meta cumplida en sus 3 primeras rondas;
            - llegó al menos al nivel 6 ("Nivel máx. superado" ≥ 5);
            - al cerrar dice que quería "una más".
KILL IF:    - deja de jugar antes de 10 rondas o justo tras 1–2 ponches;
            - no hay decisión: cobra siempre con la primera pelota o casi nunca cobra
              (lo que se ve en "Cobros sin meta" frente a "Metas superadas");
            - siente la entrada como castigo y abandona aunque tenga la recarga gratis;
            - necesitó que le explicaran cuándo o por qué cobrar.
RETUNE IF:  un valor está claramente mal (por ejemplo, un tramo se siente demasiado caro o difícil):
            se cambia UNA constante arriba de main.js (FACTOR o ENTRY_SCALE) y se vuelve a jugar. Los
            números de verdad se cambian solo en BALANCE.md y en src/rules/ (D-17), no aquí.
RESULT:     2026-11-26 · Veredicto del Director: MANTENER EL NÚCLEO + REAJUSTAR LA CLARIDAD.
            Sesión: zona-de-strike-sesion-20261126-1003.json (raíz del proyecto), verificada por el
            Co-Director: 14/14 tableros = semilla, pagos y multiplicadores exactos.
            KEEP IF:  14 rondas ✅ · 7 revanchas tras ponche ✅ · primer cobro a los 32 s y meta cobrada
                      en la ronda 1 ✅ · nivel máx. superado: 1 ❌ (≥ 5) · quiso "una más": SÍ ✅
            KILL IF:  no se cumple ninguno. Matiz: "al comienzo, cuando no entiendes, es raro, pero después
                      te acostumbras" → la regla de cobrar no se entiende sola.
            Datos que lo confirman:
              - 6 de los 10 ponches llegaron con la meta ya cumplida y sin cobrar.
              - Jugó 12 de 14 rondas en el N1: al terminar, el botón grande es "Revancha" (en el sitio de
                "Cobrar") y "Siguiente nivel" es secundario, aun tras superar el nivel.
            Comentario del Director: hay que ser más didácticos y tutoriales; hay "muchos números,
            multiplicadores, rachas"; hay que ser lo más simples posible para alguien que nunca ha jugado.
            Esto vale para TODOS los mini juegos (D-21 en PLAN_MAESTRO.md).
            Siguiente paso: propuesta de simplificación y tutorial → aprobación del Director → prototipo v2.
```

## Qué hay (y qué no)
- **Real:** reglas de `src/rules/` (multiplicador, probabilidades, tablero con semilla, cobro truncado con
  tope), los 30 niveles de `MINES_LEVELS`, la entrada por tramo, el saldo inicial y la recarga gratis de `ECONOMY`.
- **Fuera a propósito:** arte, audio, animaciones, mapa, XP, misiones, recompensa por estrellas nuevas,
  tutorial gratis del N1, modo libre, desbloqueos (los 30 niveles están abiertos) y *commit-reveal* en servidor.
- **Línea ética:** sin "¡casi!", sin temporizadores, sin oferta de Parley; al terminar se ve dónde estaban los ponches.

## Qué reportar tras jugar
1. El archivo de **Exportar sesión (JSON)** (botón al pie).
2. Tres respuestas cortas: ¿quisiste jugar una más al final? ¿En algún momento no supiste qué hacer? ¿Qué se sintió raro
   (entrada, dificultad de algún nivel, el momento de cobrar)?
