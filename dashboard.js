// =========================================================================
// CONEXIÓN A SUPABASE
// =========================================================================
const SUPABASE_URL = 'https://rfhmmkgmghqqhietcwgb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_TqeGkrzld3HnD_kdkCT-sg_u2-jt9Bs';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let usuarioActual = null;
let listaVehiculos = [];
let vehiculoSeleccionadoId = null;

// Comprobar sesión activa al entrar al Dashboard
window.addEventListener('DOMContentLoaded', async () => {
    const { data: { session }, error } = await supabaseClient.auth.getSession();

    if (error || !session) {
        window.location.href = 'index.html';
        return;
    }

    usuarioActual = session.user;
    const nombre = usuarioActual.user_metadata?.nombre || usuarioActual.email;
    document.getElementById('nav-user-name').textContent = `Hola, ${nombre}`;

    await cargarVehiculos();
});

async function cerrarSesion() {
    await supabaseClient.auth.signOut();
    window.location.href = 'index.html';
}

// Control dinámico: Coche (4 tipos) vs Moto (solo Gasolina)
function actualizarOpcionesPropulsion() {
    const tipo = document.getElementById('veh-tipo').value;
    const selectCombustible = document.getElementById('veh-combustible');

    if (tipo === 'Moto') {
        selectCombustible.innerHTML = '<option value="Gasolina">Gasolina (Única opción en moto)</option>';
        selectCombustible.disabled = true;
    } else {
        selectCombustible.disabled = false;
        selectCombustible.innerHTML = `
            <option value="Gasolina">Gasolina</option>
            <option value="Diésel">Diésel</option>
            <option value="Híbrido">Híbrido</option>
            <option value="Eléctrico">Eléctrico</option>
        `;
    }
}

function abrirModalVehiculo() {
    document.getElementById('form-add-vehicle').reset();
    actualizarOpcionesPropulsion();
    document.getElementById('veh-error').style.display = 'none';
    document.getElementById('modal-add-vehicle').style.display = 'flex';
}

function cerrarModalVehiculo() {
    document.getElementById('modal-add-vehicle').style.display = 'none';
}

// Cargar los vehículos de esta cuenta desde Supabase
async function cargarVehiculos() {
    const { data, error } = await supabaseClient
        .from('vehiculos')
        .select('*')
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error cargando vehículos:', error.message);
        return;
    }

    listaVehiculos = data || [];
    renderizarBannerIzquierdo();
}

// Pintar solo las matrículas en el banner izquierdo
function renderizarBannerIzquierdo() {
    const contenedor = document.getElementById('vehicles-list');
    contenedor.innerHTML = '';

    listaVehiculos.forEach((veh) => {
        const item = document.createElement('div');
        item.className = 'vehicle-item' + (veh.id === vehiculoSeleccionadoId ? ' active' : '');
        item.onclick = () => seleccionarVehiculo(veh.id);

        const icono = veh.tipo === 'Moto' ? '🏍️' : '🚗';

        item.innerHTML = `
            <div class="vehicle-plate-group">
                <span class="vehicle-icon">${icono}</span>
                <span class="vehicle-plate">${veh.matricula}</span>
            </div>
            <button class="btn-delete-veh" title="Eliminar vehículo" onclick="eliminarVehiculo(event, '${veh.id}', '${veh.matricula}')">&times;</button>
        `;

        contenedor.appendChild(item);
    });
}

// Guardar nuevo vehículo en Supabase
async function guardarVehiculo(event) {
    event.preventDefault();
    const errorEl = document.getElementById('veh-error');
    const btnSave = document.getElementById('btn-save-veh');

    errorEl.style.display = 'none';
    btnSave.disabled = true;
    btnSave.textContent = 'Guardando...';

    const tipo = document.getElementById('veh-tipo').value;
    const combustible = tipo === 'Moto' ? 'Gasolina' : document.getElementById('veh-combustible').value;
    const marca = document.getElementById('veh-marca').value.trim();
    const modelo = document.getElementById('veh-modelo').value.trim();
    const matricula = document.getElementById('veh-matricula').value.trim().toUpperCase();
    const anio = parseInt(document.getElementById('veh-anio').value);
    const kilometros = parseInt(document.getElementById('veh-km').value);
    const infoAdicional = document.getElementById('veh-info').value.trim();

    const { data, error } = await supabaseClient
        .from('vehiculos')
        .insert([{
            user_id: usuarioActual.id,
            tipo: tipo,
            combustible: combustible,
            marca: marca,
            modelo: modelo,
            matricula: matricula,
            anio: anio,
            kilometros: kilometros,
            info_adicional: infoAdicional
        }])
        .select();

    btnSave.disabled = false;
    btnSave.textContent = 'Guardar Vehículo';

    if (error) {
        errorEl.textContent = 'Error al guardar: ' + error.message;
        errorEl.style.display = 'block';
        return;
    }

    cerrarModalVehiculo();
    await cargarVehiculos();

    // Abrir automáticamente el vehículo recién creado
    if (data && data.length > 0) {
        seleccionarVehiculo(data[0].id);
    }
}

// Cambiar la vista central al pulsar una matrícula del banner izquierdo
function seleccionarVehiculo(id) {
    const veh = listaVehiculos.find(v => v.id === id);
    if (!veh) return;

    vehiculoSeleccionadoId = id;
    renderizarBannerIzquierdo();

    // Ocultar bienvenida y mostrar el espacio del vehículo
    document.getElementById('welcome-screen').style.display = 'none';
    document.getElementById('vehicle-workspace').style.display = 'block';

    document.getElementById('det-matricula').textContent = veh.matricula;
    document.getElementById('det-marca-modelo').textContent = `${veh.marca} ${veh.modelo}`;
    document.getElementById('det-tipo').textContent = veh.tipo;
    document.getElementById('det-combustible').textContent = veh.combustible;
    document.getElementById('det-anio').textContent = `Año: ${veh.anio}`;
    document.getElementById('det-km').textContent = `${veh.kilometros.toLocaleString('es-ES')} km`;

    const infoBox = document.getElementById('det-info-box');
    const infoText = document.getElementById('det-info-text');
    if (veh.info_adicional) {
        infoText.textContent = veh.info_adicional;
        infoBox.style.display = 'block';
    } else {
        infoBox.style.display = 'none';
    }
}

// Volver a la pantalla inicial con logo y eslogan
function mostrarBienvenida() {
    vehiculoSeleccionadoId = null;
    renderizarBannerIzquierdo();
    document.getElementById('vehicle-workspace').style.display = 'none';
    document.getElementById('welcome-screen').style.display = 'block';
}

// Eliminar un vehículo de la cuenta
async function eliminarVehiculo(event, id, matricula) {
    event.stopPropagation();
    if (!confirm(`¿Seguro que quieres eliminar el vehículo con matrícula ${matricula}?`)) {
        return;
    }

    const { error } = await supabaseClient
        .from('vehiculos')
        .delete()
        .eq('id', id);

    if (error) {
        alert('No se pudo eliminar: ' + error.message);
        return;
    }

    if (vehiculoSeleccionadoId === id) {
        mostrarBienvenida();
    }
    await cargarVehiculos();
}