const DB_NAME = 'GestionDB';
const DB_VERSION = 1;
const STORE_CLIENTES = 'clientes';
const STORE_PEDIDOS = 'pedidos';
let db;

const productoInput = document.getElementById('producto-pedido');
const cantidadInput = document.getElementById('cantidad-pedido');
const clienteSelect = document.getElementById('cliente-select');
const pedidoForm = document.getElementById('pedido-form');
const pedidoAddBtn = pedidoForm.querySelector('.small-btn');
const pedidoEditingIdInput = document.createElement('input');
pedidoEditingIdInput.type = 'hidden';
pedidoEditingIdInput.id = 'editing-pedido-id';
pedidoForm.appendChild(pedidoEditingIdInput);

function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_CLIENTES)) {
                db.createObjectStore(STORE_CLIENTES, { keyPath: 'ci' });
            }
            if (!db.objectStoreNames.contains(STORE_PEDIDOS)) {
                const pedidosStore = db.createObjectStore(STORE_PEDIDOS, { keyPath: 'id', autoIncrement: true });
                pedidosStore.createIndex('cliente', 'cliente', { unique: false });
            }
        };

        request.onsuccess = (event) => {
            db = event.target.result;
            console.log('IndexedDB inicializada con éxito.');
            resolve(db);
        };

        request.onerror = (event) => {
            console.error('Error al inicializar IndexedDB:', event.target.error);
            reject(event.target.error);
        };
    });
}

function addData(storeName, data) {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(data);

    request.onsuccess = () => {
        console.log(`${storeName} guardado/actualizado.`);
        if (storeName === STORE_CLIENTES) {
            loadClientsToSelect();
            loadClientesList();
            resetClienteForm();
        }
        if (storeName === STORE_PEDIDOS) {
            loadPedidos();
            resetPedidoForm();
        }
    };

    request.onerror = (event) => {
        console.error(`Error al guardar ${storeName}:`, event.target.error);
        if (storeName === STORE_CLIENTES) {
             alert(`Error: El CI ${data.ci} ya existe o ha ocurrido un problema.`);
        } else {
             alert(`Error al guardar el pedido.`);
        }
    };
}

function getAllData(storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onerror = (event) => {
            reject(event.target.error);
        };
    });
}

function getDataById(storeName, key) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.get(key);

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onerror = (event) => {
            reject(event.target.error);
        };
    });
}

function deleteData(storeName, key) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.delete(key);

        request.onsuccess = () => {
            console.log(`${storeName} con clave ${key} eliminado.`);
            if (storeName === STORE_CLIENTES) {
                loadClientsToSelect();
                loadClientesList();
                loadPedidos();
            } else if (storeName === STORE_PEDIDOS) {
                loadPedidos();
            }
            resolve();
        };

        request.onerror = (event) => {
            console.error(`Error al eliminar ${storeName}:`, event.target.error);
            reject(event.target.error);
        };
    });
}

async function loadClientesList() {
    const tbody = document.getElementById('clientes-lista');
    tbody.innerHTML = '';

    try {
        const clientes = await getAllData(STORE_CLIENTES);

        clientes.forEach(cliente => {
            const row = tbody.insertRow();
            row.insertCell().textContent = cliente.nombre;
            row.insertCell().textContent = cliente.ci;

            const actionsCell = row.insertCell();
            actionsCell.innerHTML = `
                <button class="btn secondary small-btn edit-client" data-ci="${cliente.ci}" data-nombre="${cliente.nombre}">Editar</button>
                <button class="btn danger small-btn delete-client" data-ci="${cliente.ci}">Eliminar</button>
            `;
        });
        attachClientActionEvents();
    } catch (error) {
        console.error('Error al cargar la lista de clientes:', error);
    }
}

async function loadClientsToSelect() {
    const select = document.getElementById('cliente-select');
    select.innerHTML = '<option value="">Seleccione un cliente</option>';

    try {
        const clientes = await getAllData(STORE_CLIENTES);
        clientes.forEach(cliente => {
            const option = document.createElement('option');
            option.value = cliente.nombre;
            option.textContent = `${cliente.nombre} (CI: ${cliente.ci})`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar clientes:', error);
    }
}

async function loadPedidos() {
    const tbody = document.getElementById('pedidos-lista');
    tbody.innerHTML = '';

    try {
        const pedidos = await getAllData(STORE_PEDIDOS);

        pedidos.forEach(pedido => {
            const row = tbody.insertRow();
            row.insertCell().textContent = pedido.producto;
            row.insertCell().textContent = pedido.cantidad;
            row.insertCell().textContent = pedido.cliente;

            const actionsCell = row.insertCell();
            actionsCell.innerHTML = `
                <button class="btn secondary small-btn update-pedido" data-id="${pedido.id}">Actualizar</button>
                <button class="btn danger small-btn delete-pedido" data-id="${pedido.id}">Borrar</button>
            `;
        });

        attachPedidoActionEvents();
    } catch (error) {
        console.error('Error al cargar pedidos:', error);
    }
}

function startEditClient(ci, nombre) {
    document.getElementById('nombre-cliente').value = nombre;
    document.getElementById('ci-cliente').value = ci;
    document.getElementById('ci-cliente').disabled = true;
    document.getElementById('editing-ci').value = ci;

    document.getElementById('btn-agregar-cliente').textContent = 'Guardar Cambios';
    document.getElementById('btn-cancelar-cliente').style.display = 'inline-block';
}

function resetClienteForm() {
    document.getElementById('cliente-form').reset();
    document.getElementById('ci-cliente').disabled = false;
    document.getElementById('editing-ci').value = '';
    document.getElementById('btn-agregar-cliente').textContent = 'Agregar';
    document.getElementById('btn-cancelar-cliente').style.display = 'none';
}

function resetPedidoForm() {
    pedidoForm.reset();
    productoInput.value = '';
    cantidadInput.value = 1;
    pedidoEditingIdInput.value = '';
    pedidoAddBtn.textContent = 'Agregar';
    pedidoAddBtn.classList.remove('secondary');
    pedidoAddBtn.classList.add('primary');
}

async function startUpdatePedido(id) {
    try {
        const pedido = await getDataById(STORE_PEDIDOS, parseInt(id));

        if (pedido) {
            productoInput.value = pedido.producto;
            cantidadInput.value = pedido.cantidad;
            
            const options = clienteSelect.options;
            for (let i = 0; i < options.length; i++) {
                if (options[i].value === pedido.cliente) {
                    clienteSelect.selectedIndex = i;
                    break;
                }
            }

            pedidoEditingIdInput.value = id;
            pedidoAddBtn.textContent = 'Guardar';
            pedidoAddBtn.classList.remove('primary');
            pedidoAddBtn.classList.add('secondary');

        } else {
            alert('Pedido no encontrado.');
        }
    } catch (error) {
        console.error('Error al cargar pedido para actualizar:', error);
    }
}

function attachClientActionEvents() {
    const list = document.getElementById('clientes-lista');
    list.querySelectorAll('.edit-client').forEach(button => {
        button.onclick = () => { startEditClient(button.dataset.ci, button.dataset.nombre); };
    });
    list.querySelectorAll('.delete-client').forEach(button => {
        button.onclick = async () => {
            const ci = button.dataset.ci;
            if (confirm(`¿Seguro de eliminar al cliente con CI ${ci}?`)) {
                try {
                    await deleteData(STORE_CLIENTES, ci);
                } catch (e) { alert('Error al eliminar el cliente.'); }
            }
        };
    });
}

function attachPedidoActionEvents() {
    const list = document.getElementById('pedidos-lista');

    list.querySelectorAll('.update-pedido').forEach(button => {
        button.onclick = () => {
            startUpdatePedido(button.dataset.id);
        };
    });

    list.querySelectorAll('.delete-pedido').forEach(button => {
        button.onclick = async () => {
            const id = parseInt(button.dataset.id);
            if (confirm(`¿Seguro de eliminar el pedido ID ${id}?`)) {
                try {
                    await deleteData(STORE_PEDIDOS, id);
                } catch (e) {
                    alert('Error al eliminar el pedido.');
                }
            }
        };
    });
}

document.getElementById('cliente-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const nombre = document.getElementById('nombre-cliente').value;
    const ci = document.getElementById('ci-cliente').value;

    const cliente = { ci: ci, nombre: nombre };
    addData(STORE_CLIENTES, cliente);
});

document.getElementById('btn-cancelar-cliente').addEventListener('click', resetClienteForm);

document.getElementById('pedido-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const producto = productoInput.value;
    const cantidad = parseInt(cantidadInput.value);
    const cliente = clienteSelect.value;
    const editingId = pedidoEditingIdInput.value;

    if (!cliente) {
        alert('Por favor, seleccione un cliente.');
        return;
    }

    const pedido = {
        producto: producto,
        cantidad: cantidad,
        cliente: cliente
    };

    if (editingId) {
        pedido.id = parseInt(editingId);
    }

    addData(STORE_PEDIDOS, pedido);
});

(async () => {
    await initDB();
    loadClientsToSelect();
    loadClientesList();
    loadPedidos();
})();

