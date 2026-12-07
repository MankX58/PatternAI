// El asistente "Arma tu taller" se ofrece una sola vez por navegador (UI_AUDIT U-01): al abrirlo o al decir "Ahora no".
const CLAVE = 'confeccia:bienvenida'
export const bienvenidaVista = () => localStorage.getItem(CLAVE) === '1'
export const verBienvenida = () => localStorage.setItem(CLAVE, '1')
