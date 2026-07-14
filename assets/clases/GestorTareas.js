import Tarea from "./Tarea.js";
import { getDataTareas, getDataApi } from "../utils/getData.js";

class GestorTareas {
    constructor() {
        this.tareas = [];
    }

    crearTarea(descripcion, prioridad, categoria, fechaLimite) {
        if (!descripcion || descripcion.trim() === "") throw new Error("La descripción no puede estar vacía.");
        
        const nuevaTarea = new Tarea(descripcion);
        nuevaTarea.prioridad = prioridad || "Media";
        nuevaTarea.categoria = categoria || "Personal";
        nuevaTarea.fechaLimite = fechaLimite || "";
        nuevaTarea.estado = false; 

        this.tareas.push(nuevaTarea);
        this.#guardarEnLocalStorage();
        return nuevaTarea;
    }

    async obtenerTareas() {
        await this.#leerLocalStorage();
        // Escudo 1: Garantiza que siempre devuelve un array pase lo que pase
        return Array.isArray(this.tareas) ? [...this.tareas].reverse() : [];
    }

    obtenerTareaPorId(id) {
        return this.tareas.find((tarea) => String(tarea.id) === String(id)) || null;
    }

    finalizarTarea(id) {
        const tarea = this.obtenerTareaPorId(id);
        if (tarea) {
            tarea.estado = true;
            this.#guardarEnLocalStorage();
            return tarea;
        }
        return null;
    }

    eliminarTarea(id) {
        const indice = this.tareas.findIndex((tarea) => String(tarea.id) === String(id));
        if (indice === -1) return false;
        
        this.tareas.splice(indice, 1);
        this.#guardarEnLocalStorage();
        return true;
    }

    tareasTotal(){ return this.tareas.length; }
    tareasPendientes(){ return this.tareas.filter(t => !t.estado).length; }
    tareasFinalizadas(){ return this.tareas.filter(t => t.estado).length; }

    #guardarEnLocalStorage() {
        localStorage.setItem("tareas", JSON.stringify(this.tareas));
    }

    async #leerLocalStorage() {
        const tareas = localStorage.getItem("tareas");

        if (tareas) {
            try {
                this.tareas = JSON.parse(tareas);
                if (!Array.isArray(this.tareas)) this.tareas = [];
            } catch (e) {
                this.tareas = [];
            }
        } else {
            try {
                this.tareas = await getDataApi(15);
                if (!Array.isArray(this.tareas)) this.tareas = [];
            } catch (e) {
                this.tareas = [];
            }
        }
    }
}

export default GestorTareas;