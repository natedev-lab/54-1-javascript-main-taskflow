import GestorTareas from "./clases/GestorTareas.js";
import { alertExito, alertConfirmacion } from "./utils/alertas.js";
import { getDataTareas, getDataApi } from "./utils/getData.js";
// 1. Iniciaización aplicación
// Instanciamos nuestra clase principal (POO) para manejar los datos
const gestorTareas = new GestorTareas();

// Referencias a elementos clave para DOM
const formAddTarea = document.getElementById("form-add-tarea");
const tbodyTabla = document.getElementById("cuerpo-tabla");
const inputBuscador = document.getElementById("buscar-tarea"); 

// Variables de estado para Gamificación y Pomodoro
const sonidoCroac = new Audio('https://www.myinstants.com/media/sounds/frog-croak.mp3');
sonidoCroac.volume = 0.5;

let xpActual = 0, nivelActual = 1, xpParaSiguienteNivel = 100, escalaAvatar = 1; 
let temporizador, tiempoRestante = 25 * 60, enEjecucion = false, modoTrabajo = true;

// Referencias del DOM para Gamificación y Pomodoro
const barraXp = document.getElementById('barra-xp');
const textoXpActual = document.getElementById('xp-actual');
const textoXpMeta = document.getElementById('xp-meta');
const textoNivel = document.getElementById('nivel-texto');
const sapito = document.getElementById('sapito');

const tiempoDisplay = document.getElementById('tiempo-display');
const estadoPomodoro = document.getElementById('estado-pomodoro');
const inputTrabajo = document.getElementById('input-trabajo');
const inputDescanso = document.getElementById('input-descanso');
const btnIniciar = document.getElementById('btn-iniciar');
const btnPausar = document.getElementById('btn-pausar');
const btnReiniciar = document.getElementById('btn-reiniciar');

// 2. Lógica de la tabla de tareas: creación de filas, carga de datos y filtrado dinámico

// Construcción dinámica del HTML de una fila de la tabla usando Template Literals
const crearFilaTabla = (tarea) => {
    // Uso de destructuring para la extracción de propiedades del objeto Tarea
    let { id, descripcion, estado, prioridad, categoria, fechaLimite } = tarea;
    let claseCompletada = estado ? "tarea-completada" : "";
    let claseFila = estado ? "fila-completada" : "";

    const mapaCategoria = { "Trabajo": "cat-trabajo", "Personal": "cat-personal", "Estudios": "cat-estudios" };
    let claseCategoriaTag = mapaCategoria[categoria] || "bg-secondary";

    const mapaPrioridadTexto = { "Alta": "prioridad-alta", "Media": "prioridad-media", "Baja": "prioridad-baja" };
    let clasePrioridadTexto = estado ? "" : (mapaPrioridadTexto[prioridad] || ""); 

    const mapaPrioridadBadge = { "Alta": "bg-danger", "Media": "bg-warning text-dark", "Baja": "bg-success" };
    let clasePrioridadBadge = estado ? "bg-secondary" : (mapaPrioridadBadge[prioridad] || "bg-secondary");

    let textoTiempo = "-", claseUrgente = ""; 

    if (fechaLimite) {
        if (typeof moment !== 'undefined') {
            let diasRestantes = moment(fechaLimite).diff(moment().startOf('day'), 'days');
            if (estado) {
                textoTiempo = "Completada"; claseUrgente = "text-muted"; 
            } else {
                if (diasRestantes < 0) { textoTiempo = "¡Vencida!"; claseUrgente = "text-peligro-fuerte"; }
                else if (diasRestantes === 0) { textoTiempo = "Vence hoy"; claseUrgente = "text-alerta-naranja"; }
                else { textoTiempo = `En ${diasRestantes} días`; if(diasRestantes <= 2) claseUrgente = "text-alerta-naranja"; }
            }
        } else {
            textoTiempo = fechaLimite;
        }
    }

    let btnFinalizarHTML = estado ? "" : `<button class="btn btn-outline-success btn-sm btn-finalizar me-1" data-id="${id}">Finalizar</button>`;

    return `
        <tr class="align-middle ${claseFila}">
            <th class="p-2" scope="row">${String(id).substring(0,4)}...</th>
            <td class="tarea-texto p-2 ${claseCompletada} ${clasePrioridadTexto}"><strong>${descripcion}</strong></td>
            <td class="p-2"><span class="badge ${clasePrioridadBadge}">${prioridad}</span></td>
            <td class="p-2"><span class="badge ${claseCategoriaTag}">${categoria}</span></td>
            <td class="p-2 ${claseUrgente}"><strong>${textoTiempo}</strong></td>
            <td class="p-2 text-nowrap">
                ${btnFinalizarHTML}
                <button class="btn btn-outline-danger btn-sm btn-eliminar" data-id="${id}">Eliminar</button>
            </td>
        </tr>
    `;
};

// Iteración sobre el array de tareas y actualización del DOM
const cargarTareasTabla = (tareas) => {
    if(!tbodyTabla) return;
    let acumuladorFilas = "";
    tareas.forEach(tarea => acumuladorFilas += crearFilaTabla(tarea));
    tbodyTabla.innerHTML = acumuladorFilas;
    
    const placeholder = document.getElementById("cuerpo-tabla-placeholder");
    if(placeholder) placeholder.classList.add("d-none");
    tbodyTabla.classList.remove("d-none");
}

// Cálculo del porcentaje de tareas completadas y actualización de la barra de progreso
const actualizarResumen = async () => {
    let tareas = await gestorTareas.obtenerTareas();
    if(!Array.isArray(tareas)) tareas = [];
    
    const total = tareas.length;
    const completadas = tareas.filter(t => t.estado).length;
    const barraProgreso = document.getElementById("barra-progreso");
    const textoResumen = document.getElementById("texto-resumen");
    
    if (total === 0) {
        if(textoResumen) textoResumen.textContent = "No tienes tareas registradas.";
        if(barraProgreso) { barraProgreso.style.width = "0%"; barraProgreso.textContent = "0%"; }
        return;
    }
    const porcentaje = Math.round((completadas / total) * 100);
    if (barraProgreso) {
        barraProgreso.style.width = `${porcentaje}%`;
        barraProgreso.textContent = `${porcentaje}%`;
    }
    if (textoResumen) {
        textoResumen.textContent = `Has completado ${completadas} de ${total} tareas.`;
    }
}

// Filtrado de tareas según los selectores (estado, prioridad, categoría) y el input de búsqueda.
const aplicarFiltros = async () => {
    const fEstado = document.getElementById("filtro-estado") ? document.getElementById("filtro-estado").value : "todas";
    const fPrioridad = document.getElementById("filtro-prioridad") ? document.getElementById("filtro-prioridad").value : "todas";
    const fCategoria = document.getElementById("filtro-categoria") ? document.getElementById("filtro-categoria").value : "todas";
    const fBusqueda = inputBuscador ? inputBuscador.value.toLowerCase() : "";
    
    let filtradas = await gestorTareas.obtenerTareas();
    if(!Array.isArray(filtradas)) filtradas = [];
    
    if (fEstado === "completadas") filtradas = filtradas.filter(t => t.estado);
    if (fEstado === "pendientes") filtradas = filtradas.filter(t => !t.estado);
    if (fPrioridad !== "todas") filtradas = filtradas.filter(t => t.prioridad === fPrioridad);
    if (fCategoria !== "todas") filtradas = filtradas.filter(t => t.categoria === fCategoria);
    if (fBusqueda !== "") filtradas = filtradas.filter(t => t.descripcion.toLowerCase().includes(fBusqueda));
    
    cargarTareasTabla(filtradas);
}

// 3. Eventos del DOM

// Evento de creación de tarea: Evita el reinicio, simula asincronía y manejo de errores (try/catch)
if(formAddTarea) {
    formAddTarea.addEventListener("submit", (e) => {
        e.preventDefault();
        const btnSubmit = document.getElementById("btn-crear-tarea");
        const btnSpinner = document.getElementById("btn-crear-tarea-spinner");

        if(btnSubmit) btnSubmit.classList.add("d-none");
        if(btnSpinner) btnSpinner.classList.remove("d-none");

        const data = new FormData(formAddTarea);
        const descripcion = data.get("descripcion");
        const prioridad = data.get("prioridad");
        const categoria = data.get("categoria");
        const fechaLimite = data.get("fechaLimite");

        // Simulación de asincronía con setTimeout
        setTimeout(async () => {
            try {
                gestorTareas.crearTarea(descripcion, prioridad, categoria, fechaLimite);
                await aplicarFiltros();
                await actualizarResumen();
                formAddTarea.reset();

                if(typeof alertExito === "function") {
                    alertExito("¡Tarea agregada exitosamente!");
                } else {
                    alert("¡Tarea agregada exitosamente!");
                }
            } catch (error) {
                if(typeof alertConfirmacion === "function") {
                    alertConfirmacion(`Atención: ${error.message}`);
                } else {
                    alert(`Atención: ${error.message}`);
                }
            } finally {
                if(btnSpinner) btnSpinner.classList.add("d-none");
                if(btnSubmit) btnSubmit.classList.remove("d-none");
            }
        }, 1000); 
    });
}

// Delegación de eventos en la tabla para manejar hover y botones de Finalizar/Eliminar
if(tbodyTabla) {
    tbodyTabla.addEventListener("mouseover", (e) => {
        const fila = e.target.closest("tr");
        if (fila) fila.classList.add("table-active"); 
    });
    tbodyTabla.addEventListener("mouseout", (e) => {
        const fila = e.target.closest("tr");
        if (fila) fila.classList.remove("table-active");
    });
    tbodyTabla.addEventListener("click", (e) => {
        const btnFinalizar = e.target.closest(".btn-finalizar");
        if (btnFinalizar) {
            window.idTareaSeleccionadaParaFinalizar = btnFinalizar.dataset.id;
            const modalElement = document.getElementById('modalFinalizar');
            if(modalElement && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                new bootstrap.Modal(modalElement).show();
            }
            return; 
        }
        
        const btnEliminar = e.target.closest(".btn-eliminar");
        if (btnEliminar) {
            window.idTareaSeleccionadaParaEliminar = btnEliminar.dataset.id;
            const modalElement = document.getElementById('modalEliminar');
            if(modalElement && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                new bootstrap.Modal(modalElement).show();
            } else {
                if(confirm("¿Estás seguro de eliminar esta tarea?")) {
                    gestorTareas.eliminarTarea(window.idTareaSeleccionadaParaEliminar);
                    aplicarFiltros();
                    actualizarResumen();
                }
            }
        }
    });
}

if(inputBuscador) inputBuscador.addEventListener("keyup", aplicarFiltros);

// Confirmación del modal de eliminación
const btnConfirmarEliminar = document.getElementById("btn-confirmar-eliminar");
if(btnConfirmarEliminar) {
    btnConfirmarEliminar.addEventListener("click", async () => {
        if (window.idTareaSeleccionadaParaEliminar) {
            gestorTareas.eliminarTarea(window.idTareaSeleccionadaParaEliminar);
            await aplicarFiltros();
            await actualizarResumen();
            if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                const modal = bootstrap.Modal.getInstance(document.getElementById('modalEliminar'));
                if(modal) modal.hide();
            }
        }
    });
}

// Confirmación del modal para finalizar tarea y sumar puntos de experiencia (Gamificación)
const btnConfirmarFinalizar = document.getElementById("btn-confirmar-finalizar");
if(btnConfirmarFinalizar) {
    btnConfirmarFinalizar.addEventListener("click", async () => {
        if (window.idTareaSeleccionadaParaFinalizar) {
            gestorTareas.finalizarTarea(window.idTareaSeleccionadaParaFinalizar);
            const tareas = await gestorTareas.obtenerTareas();
            const tareaModificada = (Array.isArray(tareas) ? tareas : []).find(t => String(t.id) === String(window.idTareaSeleccionadaParaFinalizar));
            
            if (tareaModificada && tareaModificada.estado) {
                if (typeof sonidoCroac !== 'undefined') { sonidoCroac.currentTime = 0; sonidoCroac.play(); }
                ganarXP(30); 
            }
            await aplicarFiltros();
            await actualizarResumen();
            if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                const modal = bootstrap.Modal.getInstance(document.getElementById('modalFinalizar'));
                if(modal) modal.hide();
            }
        }
    });
}

// Asigna el evento de filtrado a los elementos select del DOM
["filtro-estado", "filtro-prioridad", "filtro-categoria"].forEach(id => {
    const elemento = document.getElementById(id);
    if(elemento) elemento.addEventListener("change", aplicarFiltros);
});

// 4. Gamificación con sapito de interfaz

// Guarda el progreso actual en el LocalStorage (persistencia de datos)
function guardarProgresoSapito() {
    localStorage.setItem('progresoGamificacion', JSON.stringify({ xp: xpActual, nivel: nivelActual, meta: xpParaSiguienteNivel, escala: escalaAvatar }));
}

// Recupera y renderiza el progreso guardado en el LocalStorage al iniciar la app
function cargarProgresoSapito() {
    const progresoGuardado = localStorage.getItem('progresoGamificacion');
    if (progresoGuardado) {
        try {
            const progreso = JSON.parse(progresoGuardado);
            xpActual = progreso.xp || 0; nivelActual = progreso.nivel || 1; 
            xpParaSiguienteNivel = progreso.meta || 100; escalaAvatar = progreso.escala || 1;
            
            if(sapito) {
                sapito.style.setProperty('--escala-actual', escalaAvatar);
                sapito.style.transform = `scale(${escalaAvatar})`;
                sapito.style.filter = `hue-rotate(${(nivelActual - 1) * 45}deg)`;
            }
            if (nivelActual >= 5) renderizarAmigoEnPantalla('🐌');
            if (nivelActual >= 10) renderizarAmigoEnPantalla('🐥');
            if (nivelActual >= 15) renderizarAmigoEnPantalla('👑');
        } catch(e) {}
    }
    actualizarInterfazSapito();
}

// Lógica de subida de nivel, escalado del avatar y desbloqueo de recompensas
export function ganarXP(cantidad) {
    xpActual += cantidad;
    if (xpActual >= xpParaSiguienteNivel) {
        xpActual = xpActual - xpParaSiguienteNivel; nivelActual++; xpParaSiguienteNivel = Math.floor(xpParaSiguienteNivel * 1.5);
        if (escalaAvatar < 2.5) escalaAvatar += 0.2; 
        if(sapito) {
            sapito.style.setProperty('--escala-actual', escalaAvatar); sapito.style.transform = `scale(${escalaAvatar})`;
            sapito.style.filter = `hue-rotate(${(nivelActual - 1) * 45}deg)`;
            sapito.classList.add('level-up-animation');
            setTimeout(() => sapito.classList.remove('level-up-animation'), 1000);
        }
        if (nivelActual === 5) desbloquearNuevoAmigo('🐌', '¡Nivel 5! Tu sapito ha encontrado un amigo caracol.');
        if (nivelActual === 10) desbloquearNuevoAmigo('🐥', '¡Nivel 10! Un pollito se une al equipo.');
        if (nivelActual === 15) desbloquearNuevoAmigo('👑', '¡Nivel 15! ¡Tu sapito ahora es la realeza de la productividad!');
    }
    actualizarInterfazSapito();
    guardarProgresoSapito();
}

function desbloquearNuevoAmigo(emoji, mensaje) {
    renderizarAmigoEnPantalla(emoji);
    mostrarNotificacionFlotante(`🎉 ${mensaje}`, "info");
    if (typeof sonidoCroac !== 'undefined') { sonidoCroac.currentTime = 0; sonidoCroac.play(); }
}

function renderizarAmigoEnPantalla(emoji) {
    const contenedor = document.querySelector('.avatar-container');
    if(!contenedor) return;
    const nuevoAmigo = document.createElement('div');
    nuevoAmigo.textContent = emoji; nuevoAmigo.className = 'amigo-animacion';
    nuevoAmigo.style.fontSize = '2rem'; nuevoAmigo.style.marginLeft = '15px';
    contenedor.appendChild(nuevoAmigo);
}

function actualizarInterfazSapito() {
    if (textoXpActual) textoXpActual.textContent = xpActual;
    if (textoXpMeta) textoXpMeta.textContent = xpParaSiguienteNivel;
    if (textoNivel) textoNivel.textContent = nivelActual;
    if (barraXp) barraXp.style.width = `${(xpActual / xpParaSiguienteNivel) * 100}%`;
}

// 5. Lógica del Pomodoro

// Muestra el tiempo restante en formato MM:SS
function actualizarDisplay() {
    if(!tiempoDisplay) return;
    if (isNaN(tiempoRestante)) tiempoRestante = 25 * 60; 
    const minutos = Math.floor(tiempoRestante / 60);
    const segundos = tiempoRestante % 60;
    tiempoDisplay.textContent = `${minutos.toString().padStart(2, '0')}:${segundos.toString().padStart(2, '0')}`;
}

// Control asíncrono del reloj usando setInterval
function iniciarTimer() {
    if (enEjecucion) return;
    enEjecucion = true;
    if(estadoPomodoro) estadoPomodoro.textContent = modoTrabajo ? "🧠 ¡Enfocado!" : "☕ Relájate...";
    temporizador = setInterval(() => {
        tiempoRestante--; actualizarDisplay();
        if (tiempoRestante <= 0) { clearInterval(temporizador); enEjecucion = false; cambiarModo(); }
    }, 1000);
}

function pausarTimer() {
    clearInterval(temporizador); enEjecucion = false;
    if(estadoPomodoro) estadoPomodoro.textContent = "⏸ Pausado";
}

function reiniciarTimer() {
    clearInterval(temporizador); enEjecucion = false; modoTrabajo = true;
    tiempoRestante = (inputTrabajo ? (parseInt(inputTrabajo.value) || 25) : 25) * 60;
    if(estadoPomodoro) estadoPomodoro.textContent = "Listo para enfocarte";
    actualizarDisplay();
}

// Alterna entre el tiempo de trabajo y descanso, sumando XP al completar ciclos
function cambiarModo() {
    modoTrabajo = !modoTrabajo;
    if (modoTrabajo) {
        tiempoRestante = (inputTrabajo ? (parseInt(inputTrabajo.value) || 25) : 25) * 60;
        mostrarNotificacionFlotante("🎯 ¡Fin del descanso! A volver al trabajo.", "primary");
    } else {
        tiempoRestante = (inputDescanso ? (parseInt(inputDescanso.value) || 5) : 5) * 60;
        mostrarNotificacionFlotante("☕ ¡Pomodoro completado! Tómate un descanso. (+40 XP)", "success");
        if (typeof sonidoCroac !== 'undefined') { sonidoCroac.currentTime = 0; sonidoCroac.play(); }
        ganarXP(40);
    }
    iniciarTimer();
}

// Crea e inyecta dinámicamente alertas de Bootstrap en el DOM
function mostrarNotificacionFlotante(mensaje, tipo = "success") {
    const alertaPrevia = document.getElementById('alerta-pomodoro-flotante');
    if (alertaPrevia) alertaPrevia.remove();
    const alerta = document.createElement('div');
    alerta.id = 'alerta-pomodoro-flotante';
    alerta.className = `alert alert-${tipo} alert-dismissible fade show position-fixed top-0 start-50 translate-middle-x mt-4 shadow-lg text-center`;
    alerta.style.zIndex = "9999"; alerta.style.minWidth = "300px";
    alerta.innerHTML = `<strong class="fs-5">${mensaje}</strong><button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>`;
    document.body.appendChild(alerta);
    setTimeout(() => {
        if (document.body.contains(alerta)) {
            if (typeof bootstrap !== 'undefined' && bootstrap.Alert) {
                new bootstrap.Alert(alerta).close();
            } else { alerta.remove(); }
        }
    }, 6000);
}

if(btnIniciar) btnIniciar.addEventListener('click', iniciarTimer);
if(btnPausar) btnPausar.addEventListener('click', pausarTimer);
if(btnReiniciar) btnReiniciar.addEventListener('click', reiniciarTimer);
if(inputTrabajo) inputTrabajo.addEventListener('change', reiniciarTimer);

// 6. Arranque e inicio de app.

// Función inicializadora: Carga datos, consumo de API y prepara la interfaz al arrancar
const inicializarAplicacion = async () => {
    
    // Consumo de API asíncrono usando la función fetch() 
    try {
        const tareasDesdeApi = await getDataApi(3);
        console.log("Proceso completado. Datos obtenidos de la API:", tareasDesdeApi);
    } catch (error) {
        console.error("Error al obtener datos de la API:", error);
    }

    await aplicarFiltros();
    await actualizarResumen();
    cargarProgresoSapito();
    actualizarDisplay();
}

inicializarAplicacion();