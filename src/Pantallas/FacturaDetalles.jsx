import React, { useState, useEffect } from 'react';
import Input from '../Componentes/Input.jsx';
import PageHeader from '../Componentes/PageHeader.jsx';
import DataTable from '../Componentes/DataTable.jsx';
import { AddButton, EditButton, DeleteButton } from '../Componentes/Button.jsx';
import { apiFetch } from '../Utils/api.js';
import { obtenerRolActual } from '../Routes/Protectedroutes.jsx';
import {
    limpiarTexto,
    validarEnteroPositivo,
    validarMontoPositivo,
} from '../Utils/validaciones.js';
import {
    alertaExito,
    alertaError,
    alertaCamposCaracteres,
    confirmarEliminar,
    toast,
} from '../Utils/Alerts.js';
import '../Estilos/Estilos.css';

const DYNAMO_GET_URL = import.meta.env.VITE_DYNAMO_GET_URL;
const API_VALIDATOR = import.meta.env.VITE_API_VALIDATOR;

export default function FacturaDetalles() {
    const [detalles, setDetalles] = useState([]);
    const [facturas, setFacturas] = useState([]);
    const [servicios, setServicios] = useState([]);
    const [cargando, setCargando] = useState(false);
    const [cfdiJson, setCfdiJson] = useState(null);
    const rol = obtenerRolActual();

    const [formData, setFormData] = useState({
        detalle_id: null,
        factura_id: '',
        servicio_id: '',
        cantidad: '',
        precio_unitario: '',
        subtotal: '',
    });

    const [editando, setEditando] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);

    const cargarServiciosDynamo = async () => {
        if (!DYNAMO_GET_URL) return [];
        try {
            const token = localStorage.getItem('token') || sessionStorage.getItem('token') || '';
            const res = await fetch(DYNAMO_GET_URL, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    ...(API_VALIDATOR ? { 'x-validador': API_VALIDATOR, 'x-api-key': API_VALIDATOR } : {}),
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
            });
            const text = await res.text();
            let parsed = text ? JSON.parse(text) : [];

            // Si la Lambda devuelve { statusCode, body: "..." }
            if (parsed && typeof parsed.body === 'string') {
                parsed = JSON.parse(parsed.body);
            }

            const lista = Array.isArray(parsed)
                ? parsed
                : parsed?.servicios || parsed?.Items || parsed?.data || parsed?.body || [];

            // Normalizar nombres de campos por si varían en DynamoDB
            return Array.isArray(lista)
                ? lista.map((s) => ({
                    servicio_id: s.servicio_id || s.id || s.codigo || '',
                    nombre: s.nombre || s.nombre_servicio || s.titulo || 'Servicio',
                    precio_base: s.precio_base ?? s.precio ?? s.costo ?? 0,
                }))
                : [];
        } catch (err) {
            console.error('Error cargando servicios:', err);
            return [];
        }
    };

    const cargarDatos = async () => {
        setCargando(true);
        try {
            const [dataDetalles, dataFacturas, dataServicios] = await Promise.all([
                apiFetch('/detalles'),
                apiFetch('/facturas').catch(() => []),
                cargarServiciosDynamo(),
            ]);
            setDetalles(Array.isArray(dataDetalles) ? dataDetalles : []);
            setFacturas(Array.isArray(dataFacturas) ? dataFacturas : []);
            setServicios(dataServicios);
        } catch (err) {
            alertaError(err.message);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        const updatedForm = { ...formData, [name]: value };

        // Si selecciona un servicio del catálogo, autocompleta su precio_base si existe
        if (name === 'servicio_id') {
            const srv = servicios.find((s) => String(s.servicio_id) === String(value));
            if (srv && srv.precio_base !== undefined) {
                updatedForm.precio_unitario = parseFloat(srv.precio_base).toFixed(2);
            }
        }

        const cant = parseFloat(updatedForm.cantidad) || 0;
        const precio = parseFloat(updatedForm.precio_unitario) || 0;
        updatedForm.subtotal = (cant * precio).toFixed(2);

        setFormData(updatedForm);
    };

    const resetForm = () => {
        setFormData({
            detalle_id: null,
            factura_id: '',
            servicio_id: '',
            cantidad: '',
            precio_unitario: '',
            subtotal: '',
        });
        setEditando(false);
        setModalOpen(false);
    };

    const handleAbrirCrear = () => {
        resetForm();
        setModalOpen(true);
    };

    const handleEdit = (item) => {
        setFormData({
            ...item,
            factura_id: String(item.factura_id),
            servicio_id: String(item.servicio_id),
            cantidad: String(item.cantidad),
            precio_unitario: String(item.precio_unitario),
            subtotal: parseFloat(item.subtotal || 0).toFixed(2),
        });
        setEditando(true);
        setModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const facturaIdValido = validarEnteroPositivo(formData.factura_id, 'Factura');
        if (!facturaIdValido) return;

        const servicioLimpio = limpiarTexto(formData.servicio_id).toUpperCase();
        if (!servicioLimpio || !/^[A-Z0-9-]{2,20}$/.test(servicioLimpio)) {
            alertaCamposCaracteres('Selecciona un servicio válido.');
            return;
        }

        const cantidadValida = validarEnteroPositivo(formData.cantidad, 'Cantidad');
        if (!cantidadValida) return;

        const precioValido = validarMontoPositivo(formData.precio_unitario, 'Precio Unitario');
        if (!precioValido) return;

        setCargando(true);
        try {
            if (editando) {
                await apiFetch('/detalles', {
                    method: 'PUT',
                    body: JSON.stringify({
                        detalle_id: formData.detalle_id,
                        factura_id: facturaIdValido,
                        servicio_id: servicioLimpio,
                        cantidad: cantidadValida,
                        precio_unitario: precioValido,
                    }),
                });
                resetForm();
                await alertaExito('Detalle actualizado y totales recalculados.');
                await cargarDatos();
            } else {
                await apiFetch('/detalles', {
                    method: 'POST',
                    body: JSON.stringify({
                        factura_id: facturaIdValido,
                        servicio_id: servicioLimpio,
                        cantidad: cantidadValida,
                        precio_unitario: precioValido,
                    }),
                });
                resetForm();
                await alertaExito('Detalle agregado y totales recalculados.');
                await cargarDatos();
            }
        } catch (err) {
            alertaError(err.message);
        } finally {
            setCargando(false);
        }
    };

    const handleEliminar = async (item) => {
        const confirmado = await confirmarEliminar();
        if (!confirmado) return;

        setCargando(true);
        try {
            await apiFetch(`/detalles?id=${item.detalle_id}`, {
                method: 'DELETE',
            });
            if (formData.detalle_id === item.detalle_id) {
                resetForm();
            }
            toast.fire({ icon: 'success', title: 'Detalle eliminado de MySQL' });
            await cargarDatos();
        } catch (err) {
            alertaError(err.message);
        } finally {
            setCargando(false);
        }
    };

    const handleVerCfdi = async (facturaId) => {
        setCargando(true);
        try {
            const data = await apiFetch(`/reportes?tipo=cfdi&factura_id=${facturaId}`);
            setCfdiJson(data);
            const folio = obtenerFolioFactura(facturaId);
            toast.fire({ icon: 'success', title: `CFDI JSON generado para ${folio}` });
        } catch (err) {
            alertaError(err.message);
        } finally {
            setCargando(false);
        }
    };

    const obtenerFolioFactura = (facturaId) => {
        const fac = facturas.find((f) => Number(f.factura_id) === Number(facturaId));
        return fac ? fac.folio : `Factura #${facturaId}`;
    };

    const obtenerNombreServicio = (servicioId) => {
        const srv = servicios.find((s) => String(s.servicio_id) === String(servicioId));
        return srv ? `${srv.servicio_id} - ${srv.nombre}` : servicioId;
    };

    const columnas = [
        { label: 'ID' },
        { label: 'Folio Factura' },
        { label: 'Servicio' },
        { label: 'Cantidad' },
        { label: 'P. Unitario' },
        { label: 'Subtotal' },
        { label: 'Acciones', className: 'col-acciones' },
    ];

    return (
        <div className="pantalla-principal-container">
            <PageHeader
                icon="description"
                title="Detalles de Facturas"
                subtitle={`${detalles.length} ${detalles.length === 1 ? 'detalle registrado' : 'detalles registrados'}`}
            >
                {rol !== 'AUDITOR' && (
                    <AddButton onClick={handleAbrirCrear}>Agregar Detalle</AddButton>
                )}
            </PageHeader>

            {cfdiJson && (
                <div className="modal-contenido" style={{ marginBottom: '16px', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong>Comprobante CFDI JSON (Stored Procedure)</strong>
                        <button type="button" className="btn-cancelar" onClick={() => setCfdiJson(null)}>
                            Cerrar JSON
                        </button>
                    </div>
                    <pre style={{ background: '#1e1b4b', color: '#e0e7ff', padding: '12px', borderRadius: '8px', overflowX: 'auto', fontSize: '12px' }}>
                        {JSON.stringify(cfdiJson, null, 2)}
                    </pre>
                </div>
            )}

            {cargando ? (
                <div className="cargando-texto">
                    <span className="spinner" /> Sincronizando detalles con AWS...
                </div>
            ) : (
                <DataTable
                    columns={columnas}
                    data={detalles}
                    emptyMessage="No hay detalles registrados"
                    renderRow={(item) => (
                        <tr key={item.detalle_id} className="fila-servicio">
                            <td><span className="texto-id">{item.detalle_id}</span></td>
                            <td className="texto-nombre">{obtenerFolioFactura(item.factura_id)}</td>
                            <td>{obtenerNombreServicio(item.servicio_id)}</td>
                            <td>{item.cantidad}</td>
                            <td>${parseFloat(item.precio_unitario || 0).toFixed(2)}</td>
                            <td><strong>${parseFloat(item.subtotal || 0).toFixed(2)}</strong></td>
                            <td>
                                <div className="acciones-tabla">
                                    <button
                                        type="button"
                                        className="btn-icono btn-icono--neutro"
                                        title="Ver CFDI JSON"
                                        onClick={() => handleVerCfdi(item.factura_id)}
                                    >
                                        <span className="material-symbols-outlined">data_object</span>
                                    </button>
                                    {rol !== 'AUDITOR' && (
                                        <>
                                            <EditButton onClick={() => handleEdit(item)} />
                                            <DeleteButton onClick={() => handleEliminar(item)} />
                                        </>
                                    )}
                                </div>
                            </td>
                        </tr>
                    )}
                />
            )}

            {modalOpen && (
                <div className="modal-overlay" onClick={resetForm}>
                    <div className="modal-contenido" onClick={(e) => e.stopPropagation()}>
                        <h3>
                            <span className="material-symbols-outlined">
                                {editando ? 'edit_square' : 'add_circle'}
                            </span>
                            {editando ? 'Editar Detalle' : 'Agregar Detalle'}
                        </h3>

                        <form onSubmit={handleSubmit} className="modal-form">
                            <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                                <label className="label">Factura</label>
                                <select
                                    name="factura_id"
                                    value={formData.factura_id}
                                    onChange={handleChange}
                                    className="modal-input"
                                    required
                                >
                                    <option value="">Seleccionar factura...</option>
                                    {facturas
                                        .filter((f) => f.estatus !== 'CANCELADA' || String(f.factura_id) === String(formData.factura_id))
                                        .map((f) => (
                                            <option key={f.factura_id} value={f.factura_id}>
                                                {f.folio} | Total: ${parseFloat(f.total || 0).toFixed(2)} ({f.estatus})
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                                <label className="label">Servicio (Catálogo DynamoDB)</label>
                                <select
                                    name="servicio_id"
                                    value={formData.servicio_id}
                                    onChange={handleChange}
                                    className="modal-input"
                                    required
                                >
                                    <option value="">Seleccionar servicio...</option>
                                    {servicios.map((srv) => (
                                        <option key={srv.servicio_id} value={srv.servicio_id}>
                                            {srv.servicio_id} - {srv.nombre} (${parseFloat(srv.precio_base || 0).toFixed(2)})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div style={{ display: 'flex', gap: '12px' }}>
                                <Input
                                    label="Cantidad"
                                    type="number"
                                    min="1"
                                    name="cantidad"
                                    value={formData.cantidad}
                                    onChange={handleChange}
                                    required
                                />
                                <Input
                                    label="Precio Unitario ($)"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    name="precio_unitario"
                                    value={formData.precio_unitario}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <Input
                                label="Subtotal Estimado ($)"
                                type="number"
                                step="0.01"
                                name="subtotal"
                                value={formData.subtotal}
                                readOnly
                                disabled
                            />

                            <div className="modal-acciones">
                                <button type="button" className="btn-cancelar" onClick={resetForm}>
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-primario">
                                    {editando ? 'Guardar Cambios' : 'Agregar Detalle'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}