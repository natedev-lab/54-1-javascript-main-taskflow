// Usamos async para que el código "pause" hasta que el usuario responda
export const alertConfirmacion = async (mensaje) => {
    const result = await Swal.fire({
        title: mensaje,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Aceptar",
        cancelButtonText: "Cancelar"
    });

    // result.isConfirmed es true si presionó "Aceptar", false si canceló o cerró
    return result.isConfirmed; 
};

export const alertExito = async (mensaje) => {
    await Swal.fire({
        title: mensaje,
        icon: "success",
        draggable: true,
    });
};