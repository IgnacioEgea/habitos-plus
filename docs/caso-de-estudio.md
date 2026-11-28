# Hábitos + · Caso de estudio

*[Read in English](case-study.md)*

![Hoy, un ejercicio por pantalla y el análisis de hábitos y rendimiento](img/hero-es.png)

**Rol:** diseño de producto, ciencia de datos y front-end (proyecto en solitario) · **Cuándo:** noviembre de 2026 · **Tecnología:** React, TypeScript, Vite, IndexedDB, PWA · **En vivo:** [habitos-plus.vercel.app](https://habitos-plus.vercel.app) · **Estado:** v1 completa, 108 tests automáticos y 0 errores de accesibilidad en axe

---

## 1. El problema

Las apps de gimnasio apuntan series. Las de hábitos apuntan el sueño y el café. Quien usa las dos sigue sin poder responder a lo que de verdad le interesa: **¿dormir mejor, o tomarme ese segundo café, cambia cómo entreno?**

Cuando alguna app lo intenta, suele fallar de una de dos maneras. O enseña "conclusiones" con una semana de datos, que en su mayoría son ruido, o compara números en bruto a lo largo del tiempo, de modo que el simple hecho de ir ganando fuerza parece efecto del último hábito que empezaste.

**Objetivo:** un registro de entreno lo bastante rápido para usarlo en mitad de la sesión, que lo cruce con tus hábitos **sin afirmar más de lo que los datos permiten**.

## 2. Contexto de uso

El diseño parte del momento de uso, no del panel de datos:

- **Entre series**: una mano, sudor, el móvil a menudo apoyado en un banco y menos de 90 segundos de atención.
- **Poca cobertura** en gimnasios de sótano.
- **Interrupciones**: la máquina que necesitas está ocupada.
- **El check-in** se hace por la mañana, medio dormido. Si dura más de unos 10 segundos, no se hace.

De ahí salieron tres principios:

1. **Una decisión por pantalla, al alcance del pulgar.**
2. **No perder nunca una serie**: primero sin conexión y primero en local.
3. **No afirmar nunca un efecto que los datos no sostienen.**

## 3. Decisiones clave

### PWA en lugar de app nativa
Se instala, funciona sin conexión, es un solo código, no pasa por la revisión de las tiendas y da un enlace público para quien revise el portfolio.
*Contrapartida:* no hay acceso a HealthKit ni a Google Fit, así que los pasos se escriben a mano. Lo acepté para la v1 porque el check-in ya dura unos 10 segundos.

### Todo en local y sin cuentas
Los datos viven en IndexedDB, en el propio móvil, con exportación e importación en JSON. No hay cuentas, servidores ni rastreo. Cada registro lleva un UUID y `updatedAt`, y al importar gana la versión más reciente, la misma regla que usaría una sincronización futura.

### Una serie es un toque
![Hoy, ejercicio, descanso y resumen](img/flow-es.png)

- **Un ejercicio por pantalla**, con el peso y las repeticiones de la siguiente serie. Vienen **precargados por una regla de progresión** (progresión doble: sumas repeticiones hasta llegar arriba del rango en todas las series y entonces subes el peso). En el caso normal, apuntar una serie es un toque en un botón de 72 px en la zona del pulgar.
- **Botones +/−** para cuando la realidad no coincide con el plan, y el ajuste se mantiene en la siguiente serie.
- **Descanso automático** con +15 s y Saltar. Va con la hora de fin, así que sigue siendo exacto aunque se bloquee el móvil.
- **"Máquina ocupada"** cambia a una alternativa del mismo patrón de movimiento, filtrada por el material que tienes.

![Check-in, máquina ocupada y descanso](img/gym-es.png)

### Check-in de 10 segundos, pensado contra el sesgo
El sueño, la cafeína y los pasos cambian poco, así que **vienen rellenos con los valores del día anterior**. El ánimo y la energía **salen siempre en blanco**: con un valor por defecto, la gente lo aceptaría sin pensar y los datos se aplanarían poco a poco hacia el "3".

### Una rutina a partir de cuatro preguntas
![Configuración, semana generada y biblioteca de ejercicios](img/setup-es.png)

Las preguntas son el objetivo (músculo, fuerza, perder grasa, resistencia o forma general), los días por semana, el material y el nivel. Un **generador determinista** las convierte en una semana construida por patrones de movimiento (sentadilla, bisagra de cadera, empuje horizontal…). Cada hueco toma el mejor ejercicio para tu material y tu nivel. Si empiezas, te da máquinas en los ejercicios principales, porque son más fáciles de aprender con seguridad, y menos ejercicios por sesión. Como la rutina sale directamente del perfil, no se guarda: si cambias una respuesta, se vuelve a generar.

La biblioteca tiene 61 ejercicios, cada uno con su técnica en español e inglés y sus alternativas enlazadas.

### Bilingüe desde el primer día
La app está en español e inglés y sigue el idioma del móvil. Los pesos usan el formato numérico local, así que en español sale 52,5 kg.

## 4. Estadística honesta

![Panel de progreso y pantalla de hábitos y rendimiento](img/data-es.png)

**Qué se mide.** Cada ejercicio tiene su propia línea de tendencia: un ajuste por mínimos cuadrados de log(1RM estimado) a lo largo del tiempo. La puntuación de una sesión es la distancia media de sus ejercicios a esas tendencias, así que +3 % significa que ese día estuviste un 3 % más fuerte de lo que predecía *tu propia línea de progreso*. Sin quitar la tendencia, "las últimas semanas" parecerían "mejores hábitos".

**Cómo se compara.** Cada hábito se convierte en un sí/no que se lee en una línea, por ejemplo "más de 7 h de sueño frente a 7 h o menos". La app muestra la diferencia de medias con un **intervalo de confianza del 95 % de Welch**. La distribución t está programada a mano, sin librerías de estadística.

**Reglas de honestidad, en el producto y no solo en el código:**

| Regla | Por qué |
| --- | --- |
| No se enseña nada antes de **21 días de check-in y 12 entrenos** con check-in ese día | Con una semana de datos casi todo es ruido |
| Al menos 4 entrenos en cada grupo | Si no, el intervalo no significa nada |
| Si el intervalo cruza el 0 dice **"sin diferencia clara"**, nunca "no hay efecto" | No tener pruebas no es probar que no existe |
| "Es una relación, no una prueba de causa" | Dormir bien puede coincidir con días más tranquilos |
| "Se comparan 5 hábitos a la vez, alguno puede salir por azar" | Comparaciones múltiples |

Mientras se acumulan datos, la pantalla dice exactamente qué falta ("faltan 9 días de check-in") en vez de enseñar algo prematuro.

## 5. Plantado frente a detectado

Para comprobar que el análisis funciona, construí un **modo demo**: 12 semanas de datos sintéticos generados **con el propio generador de rutinas y la regla de progresión de la app** y una semilla fija. Lleva plantados efectos de tamaño conocido, y la demo vive en una base de datos aparte para que no se mezcle nunca con datos reales.

| Hábito | Plantado | Detectado (IC 95 %) | Lectura |
| --- | --- | --- | --- |
| Sueño > 7 h | **+5 %** | **+2,7 %** (+1,3 a +4,1) | ✅ Lo encuentra, pero subestima el tamaño |
| 2+ cafés | +1,5 % | +0,7 % (−0,9 a +2,3) | ✅ "Sin diferencia clara": demasiado pequeño para 12 semanas |
| 8.000+ pasos | 0 | −0,7 % (−2,5 a +1,0) | ✅ No se inventa nada |
| Ánimo 4–5 | 0 | +0,3 % (−1,3 a +1,9) | ✅ No se inventa nada |
| Energía 4–5 | 0 *(pero va ligada al sueño)* | −0,3 % (−2,2 a +1,5) | ✅ No lo afirma |

**¿Por qué subestima el sueño?** La app solo ve la fuerza a través de **repeticiones enteras con el peso que toca**, y quien entrena (simulado o real) se para cerca de las repeticiones objetivo. En un gran día, parte de la capacidad extra se queda sin usar y nunca se registra. Al depurar el generador, la puntuación de sesión recogía alrededor del 70 % de la forma real de cada día.

Es un límite de la medición, no un error. Elegí enseñarlo en lugar de ajustar la demo hasta que saliera perfecta. Quedarse corto es la dirección segura para una herramienta que da consejos, y la solución es una decisión de producto: un dato opcional de "repeticiones en reserva".

## 6. Accesibilidad

Revisé cada pantalla con **axe-core (WCAG 2.2 AA)** y las probé a mano con teclado y lector de pantalla. No queda ningún error.

- Todos los controles miden al menos 44 × 44 px, y las acciones principales miden 72 px y están en la zona del pulgar.
- Cada pantalla, descanso o serie nueva lleva el foco a su título para que el lector la anuncie. Los botones +/− dicen "Subir peso" y leen el valor nuevo.
- Los paneles inferiores son diálogos con nombre que retienen el foco, se cierran con Esc y devuelven el foco al botón que los abrió.
- Los gráficos tienen una lectura en texto, una vista de tabla y navegación con flechas, y los veredictos nunca dependen solo del color.
- Se respeta la preferencia de reducir movimiento, y una hoja de estilos cubre el modo de alto contraste de Windows.

## 7. Validación

- **108 tests unitarios**: progresión, generación de rutinas para cada combinación de días, nivel y objetivo, rachas, la distribución t comparada con tablas de referencia y los efectos plantados de la demo.
- **Pruebas de extremo a extremo** en un iPhone simulado: configuración, un entreno completo con cambio de máquina, el panel, el análisis, el cambio de idioma y la recarga sin conexión.
- Los gráficos son SVG hechos a mano y siguen una lista de buenas prácticas de visualización: trazos finos, un solo eje, tabla en cada gráfico y el color nunca como única señal.

## 8. Siguientes pasos

1. **"Repeticiones en reserva"** tras la última serie, para medir del todo los días buenos.
2. **App nativa envolvente** para leer pasos y sueño de HealthKit o Google Fit.
3. Con meses de datos, un **modelo mixto** (hábitos como efectos fijos, ejercicios como aleatorios) en lugar de comparaciones sí/no por separado.
4. **Sincronización** opcional: el modelo de datos ya está preparado para ella.

## 9. Qué aprendí

- **Lo más difícil de diseñar fue el lenguaje, no el gráfico.** "Sin diferencia clara" y "no hay efecto" parecen sinónimos, pero solo la primera frase es verdad.
- **Los datos sintéticos con efectos plantados** son la forma más convincente que he encontrado de demostrar que una función estadística funciona, y de descubrir dónde falla.
- Diseñar para **una mano entre series** eliminó la mitad de la interfaz que había imaginado, y la app mejoró con ello.
