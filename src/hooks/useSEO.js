import { useEffect } from 'react';

/**
 * Hook personalizado para actualizar dinámicamente el título y descripción del sitio.
 * 
 * @param {Object} params
 * @param {string} params.title - El título específico de la pestaña/página actual.
 * @param {string} params.description - La descripción SEO específica para la vista.
 */
export function useSEO({ title, description } = {}) {
  useEffect(() => {
    document.title = title ? `${title} | Ganancy` : 'Control financiero para PYMEs en Chile | Ganancy';
    
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', description || 'Dashboard y control financiero para PYMEs y profesionales en Chile. Registra ingresos, proyecta tu flujo de caja y separa tus cuentas con asistencia de IA.');
  }, [title, description]);
}

export default useSEO;
