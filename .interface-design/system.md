# Memorias · interfaz de la fase 1

Intención: un estudiante reanuda su trabajo y escribe con tranquilidad; la prioridad es saber dónde está su documento y si se ha guardado.
Dominio: portada, hoja, índice lateral, borrador, archivo, margen, tinta, copia de seguridad.
Mundo de color: blanco de papel, gris de escritorio, azul de tinta, grafito de texto, verde de confirmación y rojo de acciones destructivas.
Firma: la hoja académica aparece en la miniatura de cada documento, el estado vacío, el editor, el esquema lateral y la vista previa del PDF. La portada es contenido propio, no una ilustración decorativa.
Se sustituyen métricas de actividad por documentos recientes, cabeceras promocionales por acciones de escritura y barras de herramientas enormes por grupos compactos con nombres accesibles.

## Tokens y composición

Unidad: 4 px. Fondo de escritorio neutro #f7f8fa, papel blanco, tinta #1e293b, acento #233f66. Cuatro niveles de texto; bordes suaves como estrategia de profundidad; solo la hoja de escritura y los diálogos reciben una sombra ligera. Interfaz: fuentes de sistema; documento: Libertinus Serif local. Radio 8 px para controles, 12 para tarjetas, 16 para diálogo. Foco visible azul. Transiciones breves, desactivadas cuando se pide movimiento reducido.

## Intención por componente

- Dashboard: localizar, crear y recuperar documentos. Gris escritorio y tinta; bordes, superficies continuas; sistema para lectura rápida; espacios 16/24/32. Miniaturas de portada, sin datos precargados que parezcan trabajos reales.
- Modal: confirmar creación, nombre o papelera sin abandonar el contexto. Papel blanco, borde y sombra discretos; controles de sistema, espacios 16/24; foco atrapado mediante dialog nativo.
- TextEditor: escribir sobre papel, elegir pocos formatos visibles. Papel blanco, títulos azul oscuro, margen generoso; fuente serif, espaciado documental; barra compacta fuera de la hoja.
- CoverPanel: editar datos de portada opcionales. Mismos fondo y bordes de la navegación; etiquetas claras, sistema, espacios 12/16; plegable en pantallas pequeñas.
- Workspace: saber documento, esquema y guardado. Misma tinta y escritorio que Dashboard; hoja central con margen, paneles secundarios; jerarquía por posición y tipografía, no por colores distintos.
- App: navegación con guardado antes de salir; errores recuperables y estados de carga explícitos. Sin pantallas vacías silenciosas.

## Fase 2 · universidad y presentación

- AppearancePicker: el estudiante compara familias tipográficas y composiciones de portada; muestras de tinta sobre papel, bordes y selección azul de la interfaz. La plantilla documental aporta su propia familia y acento, sin teñir los controles. Espaciado 8/12/24 y botones con nombres accesibles.
- DesignPanel: agrupa universidad, plantilla, portada y logo local; un panel contextual compartido con Portada, plegable en pantalla estrecha. Conserva el escritorio neutro y el estado de guardado común.
- InstitutionField: catálogo nominal de seis universidades y una opción de nombre propio, sin escudos ni insignias que puedan confundirse con recursos oficiales.
- Miniaturas: aplican familia y acento del preset, alineación de portada y logo del documento. No representan paginación exacta; la vista PDF es la salida final.


## Fase 3 · personalización

- StylePanel: el estudiante ajusta tinta, tipo, márgenes y numeración junto a su hoja, con la tranquilidad del guardado habitual. Mantiene papel, grafito y azul de la interfaz; solo las muestras usan colores documentales. Bordes suaves, fuentes de sistema, unidad 4 px, secciones plegables y medidas en dos columnas. Ancho de 340 px; panel superpuesto en pantalla estrecha.
- ColorField y MeasureField: borrador local para permitir escribir; solo valores completos y válidos actualizan el documento. Los valores incompletos se restauran al salir del campo. Etiquetas y unidades explícitas, foco visible y estado inválido.
- Biblioteca de estilos: configuración independiente del contenido y la portada. Las acciones indican si guardan un estilo reutilizable o modifican el documento; la muestra de tabla está identificada y no se inserta en el trabajo.

## Fase 4 · herramientas académicas

- AcademicDialog: el estudiante introduce matemáticas, celdas, imágenes o series sin programar. Se reutilizan papel, grafito y bordes suaves del diálogo; retícula de 4 px, campos en dos columnas que pasan a una en móvil. Vista previa documental acotada a 480 px para que una tabla extensa no oculte las acciones.
- DataGrid/DataImport: celdas visuales, nombres de fila/columna accesibles, desplazamiento interno y acciones de estructura. La vista previa muestra el tamaño completo y las primeras ocho filas; importar requiere pulsar Usar estos datos. Los avisos explican formato, separador y datos ausentes.
- AcademicView: muestra el elemento real sobre la hoja con acciones compactas para editar, reordenar y eliminar. Los controles no forman parte del PDF. Las fórmulas en línea muestran las acciones al seleccionar el nodo.


## Fase 5 · bibliografía e índice

- ScholarlyPanel: el estudiante reúne fuentes y revisa cómo se enlazan con su memoria. Conserva papel, tinta y bordes; ancho 340 px y secciones plegables. Fichas y números son el contenido principal; no se muestran datos de implementación.
- ReferenceDialog: selección por títulos y etiquetas humanas, localizador opcional y acciones de cancelar/guardar. Las citas y referencias son elementos en línea seleccionables; su número se deriva del documento, sin reescribir texto.
- Índice: jerarquía con sangría y columna de páginas reservada en PDF. La lista rápida omite números hasta generar la paginación real. El recuento y límite orientativo se muestran como resultado de la última generación y se retiran al cambiar el documento.
