const $ = (id) => document.getElementById(id);
const ventana = $('ventana'), contenido = $('contenido');
let personas = [];

// Crea elementos sin usar HTML escrito por los usuarios.
function el(tag, props = {}, ...hijos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...hijos.filter((h) => h != null));
  return e;
}
const tienda = (link) => new URL(link).hostname.replace(/^www\./, '');
// Presupuesto del intercambio: de S/ 30 a S/ 50.
const nivel = (p) => (p > 50 ? 'rojo' : p > 40 ? 'naranja' : 'verde');
const notaPrecio = { verde: 'Dentro del presupuesto', naranja: 'Cerca del máximo', rojo: 'Pasa el máximo de S/ 50' };
const soles = (p) => `S/ ${Number.isInteger(p) ? p : p.toFixed(2)}`;
function etiqueta(p) {
  if (!p) return null;
  return el('span', { className: `precio ${nivel(p)}`, textContent: soles(p), title: notaPrecio[nivel(p)] });
}
const memoria = {
  leer: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  guardar: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin memoria en este navegador */ } },
};

async function pedir(opciones) {
  let r, d;
  try { r = await fetch('/api/perfiles', opciones); d = await r.json(); }
  catch { throw new Error('No hay conexión. Intenta de nuevo.'); }
  if (!r.ok) throw new Error(d.error || 'Algo falló. Intenta de nuevo.');
  personas = d.personas;
  pintar();
}

function pintar() {
  const listos = personas.filter((p) => p.opciones.length === 3).length;
  $('avance').textContent = `${listos} de ${personas.length} ya pusieron sus 3 regalos`;
  $('cajas').replaceChildren(...personas.map((p, i) => {
    const n = p.opciones.length;
    const b = el('button', { className: `caja p${(i + Math.floor(i / 4)) % 4}${n === 3 ? ' lista' : ''}`, onclick: () => ver(p.id) });
    b.innerHTML = '<svg class="lazo" aria-hidden="true"><use href="#lazo"/></svg><span class="tapa"></span>';
    b.append(el('span', { className: 'cuerpo' }, el('span', { className: 'etiqueta' },
      el('b', { textContent: p.nombre }),
      el('small', { textContent: n === 3 ? 'Ver sus 3 regalos' : n ? `Lleva ${n} de 3` : 'Aún sin regalos' }))));
    return el('li', {}, b);
  }));
}

function abrir(...hijos) {
  const h = el('h3', { id: 'titulo', textContent: hijos.shift() });
  contenido.replaceChildren(h, ...hijos);
  if (!ventana.open) ventana.showModal();
  ventana.scrollTop = 0;
}

function ver(id) {
  const p = personas.find((x) => x.id === id);
  if (!p) return;
  const hay = p.opciones.length > 0;
  const fila = (i) => {
    const o = p.opciones[i];
    const num = el('span', { className: 'num', textContent: i + 1 });
    if (!o) return el('li', { className: 'vacio' }, num, el('div', {}, el('b', { textContent: 'Aún sin elegir' })));
    const ir = (props) => el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', ...props });
    return el('li', {}, num, el('div', {}, el('b', { textContent: o.regalo || `Regalo de ${tienda(o.link)}` }), etiqueta(o.precio),
      ...(o.link ? [
        ir({ className: 'url', textContent: o.link }),
        ir({ className: 'comprar', textContent: `Comprar en ${tienda(o.link)}` }),
      ] : [el('small', { textContent: 'Sin link' })])));
  };
  abrir(p.nombre,
    el('p', { textContent: hay ? 'Estas son sus opciones de regalo. Toca el link para ir a la página y comprarlo.' : 'Todavía no puso sus regalos. Si te tocó, vuelve a mirar más tarde.' }),
    el('ol', { className: 'regalos' }, ...[0, 1, 2].map(fila)),
    el('button', { className: 'boton claro', textContent: hay ? `Soy ${p.nombre}, quiero editarlo` : `Soy ${p.nombre}, quiero poner mis regalos`, onclick: () => formulario(p) }));
}

function elegir() {
  const mio = personas.find((p) => p.id === memoria.leer('soy'));
  if (mio) return formulario(mio);
  abrir('¿Quién eres?', el('p', { textContent: 'Toca tu nombre.' }),
    el('div', { className: 'nombres' }, ...personas.map((p) => el('button', { textContent: p.nombre, onclick: () => formulario(p) }))));
}

function campo(texto, nota, props, tipo = 'input') {
  return el('label', {}, texto, nota ? el('span', { textContent: ` ${nota}` }) : null, el(tipo, props));
}

function formulario(p) {
  const error = el('p', { className: 'error', role: 'alert' });
  const guardar = el('button', { className: 'boton', textContent: 'Guardar mis regalos' });
  const ejemplos = ['Ej.: zapatillas blancas, talla 38', 'Ej.: polera azul, talla M', 'Ej.: un perfume dulce'];
  // Si el celular recarga la página al ir a copiar un link, lo escrito se recupera (2 horas).
  const llave = `borrador-${p ? p.id : 'nuevo'}`;
  let borrador = null;
  try { borrador = JSON.parse(memoria.leer(llave) || 'null'); } catch { /* borrador dañado */ }
  if (borrador && Date.now() - borrador.hora > 72e5) borrador = null;
  const f = el('form', { noValidate: true },
    p ? null : campo('Nombre', '', { name: 'nombre', value: borrador?.nombre || '', maxLength: 30, autocomplete: 'off' }),
    ...[0, 1, 2].map((i) => {
      const o = borrador?.opciones[i] || p?.opciones[i] || {};
      return el('fieldset', {}, el('legend', { textContent: `Regalo ${i + 1}` }),
        campo('Link del regalo', '', { name: `link${i}`, value: o.link || '', placeholder: 'Pega aquí el link de la tienda', autocomplete: 'off', autocapitalize: 'off', spellcheck: false }),
        campo('Texto', '(opcional)', { name: `regalo${i}`, value: o.regalo || '', rows: 2, placeholder: ejemplos[i] }, 'textarea'),
        campo('Precio en soles', '(se llena solo si la tienda lo muestra)', { name: `precio${i}`, value: o.precio || '', inputMode: 'decimal', placeholder: 'Ej.: 35', autocomplete: 'off' }),
        el('p', { className: 'vista', id: `vista${i}` }));
    }),
    p?.protegido
      ? campo('Tu clave', '(la que creaste al guardar)', { name: 'clave', type: 'password', value: memoria.leer(`clave-${p.id}`), maxLength: 40, autocomplete: 'off' })
      : campo('Crea una clave', '(opcional, para que nadie cambie tus regalos)', { name: 'clave', maxLength: 40, autocomplete: 'off' }),
    error, guardar);

  const v = (k) => f.elements[k].value.trim();
  const opciones = () => [0, 1, 2].map((i) => ({ regalo: v(`regalo${i}`), link: v(`link${i}`), precio: v(`precio${i}`) }));
  // Vista previa del precio con su color.
  const vista = (i, aviso) => {
    const p = Number(v(`precio${i}`).replace(',', '.').replace(/[^\d.]/g, ''));
    const caja = f.querySelector(`#vista${i}`);
    caja.replaceChildren(...(p > 0 ? [etiqueta(p), ` ${notaPrecio[nivel(p)]}`] : aviso ? [aviso] : []));
  };
  const buscando = {};
  const buscarPrecio = async (i) => {
    const link = v(`link${i}`).match(/https?:\/\/\S+/i)?.[0];
    if (!link || buscando[i] === link) return;
    buscando[i] = link;
    vista(i, 'Buscando el precio…');
    try {
      const { precio } = await (await fetch(`/api/precio?url=${encodeURIComponent(link)}`)).json();
      if (buscando[i] !== link) return;
      if (precio) { f.elements[`precio${i}`].value = precio; f.oninput(); }
      vista(i, precio ? null : 'No pude leer el precio de esa tienda. Escríbelo tú.');
    } catch { vista(i, 'No pude leer el precio. Escríbelo tú.'); }
  };
  const espera = {};
  f.addEventListener('input', (ev) => {
    const i = ev.target.name?.match(/^(link|precio)(\d)$/);
    if (i?.[1] === 'precio') vista(i[2]);
    if (i?.[1] === 'link') { clearTimeout(espera[i[2]]); espera[i[2]] = setTimeout(() => buscarPrecio(i[2]), 700); }
  });
  f.oninput = () => memoria.guardar(llave, JSON.stringify({ hora: Date.now(), nombre: p ? '' : v('nombre'), opciones: opciones() }));
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const nombre = p ? p.nombre : v('nombre'), clave = v('clave');
    error.textContent = '';
    guardar.disabled = true; guardar.textContent = 'Guardando…';
    try {
      const antes = new Set(personas.map((x) => x.id));
      await pedir({
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, clave, nuevo: !p, opciones: opciones() }),
      });
      memoria.guardar(llave, '');
      const id = p ? p.id : personas.find((x) => !antes.has(x.id))?.id;
      if (id) { memoria.guardar('soy', id); if (clave) memoria.guardar(`clave-${id}`, clave); }
      const n = personas.find((x) => x.id === id)?.opciones.length;
      abrir(n ? '¡Guardado!' : 'Lista vacía', el('p', { textContent: !n ? 'Borraste tus regalos. Puedes poner otros cuando quieras.' : n === 3 ? 'Tus 3 regalos ya están en el panel. Ahora abre la caja de la persona que te tocó.' : `Llevas ${n} de 3 regalos. Puedes volver y completar los que faltan.` }),
        el('button', { className: 'boton', textContent: 'Ver el panel', style: 'margin-top:20px', onclick: () => { ventana.close(); $('cajas').scrollIntoView({ behavior: 'smooth' }); } }));
    } catch (e) {
      error.textContent = e.message;
      guardar.disabled = false; guardar.textContent = 'Guardar mis regalos';
    }
  };
  setTimeout(() => [0, 1, 2].forEach((i) => vista(i)));
  const otro = p && memoria.leer('soy') === p.id
    ? el('button', { className: 'enlace', textContent: `No soy ${p.nombre}`, onclick: () => { memoria.guardar('soy', ''); elegir(); } }) : null;
  abrir(p ? `Los regalos de ${p.nombre}` : 'Agregar a una persona',
    ...[el('p', { textContent: 'Pega el link de cada regalo. El texto es opcional. El regalo es de S/ 30 a S/ 50.' }), otro, f].filter(Boolean));
}

// Guirnalda de luces del ancho de la pantalla
function luces() {
  const w = innerWidth, n = Math.max(3, Math.round(w / 190)), t = w / n, c = ['#f0b13c', '#e8404c', '#fff5e2', '#f5b5ae'];
  let d = 'M0 8', focos = '', k = 0;
  for (let i = 0; i < n; i++) {
    const x = i * t;
    d += ` Q${x + t / 2} 62 ${x + t} 8`;
    for (const s of [0.14, 0.38, 0.62, 0.86]) {
      const y = 8 * (1 - s) ** 2 + 124 * s * (1 - s) + 8 * s * s;
      focos += `<g class="foco" style="animation-delay:${-(k * 0.7) % 2.4}s"><rect x="${x + t * s - 4}" y="${y - 2}" width="8" height="8" rx="2" fill="#093427"/><ellipse cx="${x + t * s}" cy="${y + 14}" rx="7" ry="10" fill="${c[k++ % 4]}"/></g>`;
    }
  }
  $('luces').innerHTML = `<path d="${d}"/>${focos}`;
}
luces();
addEventListener('resize', luces);
for (let i = 0; i < 26; i++) {
  const t = 3 + Math.random() * 5, s = 9 + Math.random() * 12;
  $('nieve').append(el('i', { style: `left:${Math.random() * 100}%;width:${t}px;height:${t}px;animation-duration:${s}s;animation-delay:${-Math.random() * s}s` }));
}

$('compartir').href = `https://wa.me/?text=${encodeURIComponent(`🎁 Intercambio de regalos: entra, toca tu nombre y pon tus 3 opciones de regalo. ${location.origin}`)}`;
$('poner').onclick = () => personas.length && elegir();
$('agregar').onclick = () => formulario(null);
$('cerrar').onclick = () => ventana.close();
const cargar = () => pedir().catch((e) => { if (!personas.length) $('avance').textContent = e.message; });
cargar();
document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
