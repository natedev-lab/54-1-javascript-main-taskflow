class Tarea {
    constructor(descripcion, prioridad, categoria, fechaLimite) {
        this.id = Date.now().toString(); // Generador simple de ID. Función síncrona compatible con navegadores.
        this.descripcion = descripcion;
        this.estado = false; // false = Pendiente, true = Completada
        this.fechaCreacion = new Date().toISOString(); 
        this.prioridad = prioridad;
        this.categoria = categoria;
        this.fechaLimite = fechaLimite;
    }

    // Método requerido para cambiar estado
    cambiarEstado() {
        this.estado = !this.estado;
    }
}

export default Tarea;