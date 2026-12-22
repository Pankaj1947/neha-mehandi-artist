'use strict';
let data = cloneContent(), category = 'All', shown = 12, active = 0, filtered = [];
const $ = id => document.getElementById(id); const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const text = (id, v) => { $(id).textContent = v || ''; };
function setLink(e, url) { const u = safeLink(url); if (u) { e.href = u; e.hidden = false; } else { e.removeAttribute('href'); e.hidden = true; } }
function photo(parent, url, alt, eager = false) {
    const existing = parent.querySelector('img');
    const source = url ? imageLink(url) : '';

    if (!source) {
        existing?.remove();
        return;
    }

    if (existing && existing.src === source) {
        existing.alt = alt;

        if (eager) {
            existing.loading = 'eager';
            existing.fetchPriority = 'high';
        }

        return;
    }

    const img = makeImage(url, alt, eager);

    if (eager) {
        img.fetchPriority = 'high';
    }

    existing?.remove();
    parent.prepend(img);
}
function whatsapp(message) { const n = String(data.settings.whatsapp || '').replace(/\D/g, ''); return /^[1-9]\d{7,14}$/.test(n) ? `https://wa.me/${n}?text=${encodeURIComponent(message)}` : ''; }
function bookingLink(message) { return whatsapp(message) || '#booking'; }
function bookFor(service) { const sel = $('booking-service'); if ([...sel.options].some(o => o.value === service)) sel.value = service; location.hash = 'booking'; }
function enquiryButton(label, service) { const a = el('a', 'btn btn-outline', label + ' ↗'); a.href = bookingLink(`Hi ${data.settings.artist}, I'd like to enquire about ${service}.`); if (a.hash === '#booking') a.addEventListener('click', () => bookFor(service)); else { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; }
function blank(parent, message) { parent.append(el('p', 'empty', message)); }
function render() {
    const s = data.settings; document.querySelectorAll('[data-name]').forEach(e => e.textContent = s.name); text('hero-title', s.heroTitle); text('hero-text', s.heroText); text('artist', s.artist); text('about-copy', s.about); text('class-copy', s.classText); photo($('hero-image'), s.heroImage, 'Mehndi artwork from Neha’s portfolio', true); photo($('about-image'), s.aboutImage, s.artist); photo($('class-image'), s.classImage, 'Mehndi training class'); setLink($('personal-instagram'), s.personalInstagram); for (const id of ['ig-link', 'footer-ig']) setLink($(id), s.instagram); for (const id of ['yt-link', 'footer-yt']) setLink($(id), s.youtube); setLink($('footer-fb'), s.facebook); document.querySelectorAll('[data-email]').forEach(e => { e.textContent = s.email; e.href = 'mailto:' + s.email; e.hidden = !s.email; }); text('location', s.location); $('location').hidden = !s.location; document.querySelectorAll('[data-book],[data-class]').forEach(a => { const cls = a.hasAttribute('data-class'); a.href = bookingLink(cls ? 'Hi, I would like to enquire about Mehndi classes.' : 'Hi, I would like to book a Mehndi appointment.'); if (whatsapp('')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } else { a.removeAttribute('target'); if (cls) a.onclick = () => bookFor('Mehndi classes'); } }); const hasWA = !!whatsapp(''); text('booking-note', hasWA ? 'Your enquiry opens WhatsApp with your details pre-filled. Review and send it there.' : 'Your enquiry opens your email app. Review and send it there. Nothing is stored on this website.'); text('send-enquiry', hasWA ? 'Continue to WhatsApp ↗' : 'Send email enquiry ↗');
    const services = $('service-grid'); services.replaceChildren(); data.services.forEach((v, i) => { const a = el('article', 'service-card'); if (v.image) { const p = el('div', 'photo service-photo'); photo(p, v.image, v.title); a.append(p); } else a.append(el('span', 'service-no', String(i + 1).padStart(2, '0') + ' / ✳')); a.append(el('h3', '', v.title), el('p', '', v.description), enquiryButton('Enquire', v.title)); services.append(a); }); if (!data.services.length) blank(services, 'Please contact me to discuss your requirements.'); const select = $('booking-service'); select.replaceChildren(new Option('Select a service', ''));[...new Set([...data.services.map(v => v.title), 'Mehndi classes', 'Other enquiry'])].forEach(t => select.add(new Option(t, t)));
    const packages = $('package-grid'); packages.replaceChildren(); data.packages.forEach(v => { const a = el('article', 'package-card'); a.append(el('h3', '', v.title), el('div', 'price', v.price || 'Custom quote'), el('p', '', v.description), enquiryButton('Request quotation', v.title)); packages.append(a); }); if (!data.packages.length) blank(packages, 'Contact me for a personalised quotation.'); const reviews = $('review-grid'); reviews.replaceChildren(); data.testimonials.forEach(v => { const a = el('article', 'review-card'); if (v.rating) a.append(el('div', 'stars', '★'.repeat(Math.max(1, Math.min(5, Number(v.rating) || 1))))); a.append(el('p', '', '“' + v.quote + '”'), el('strong', '', v.name), el('small', 'muted', v.occasion || '')); reviews.append(a); }); if (!data.testimonials.length) blank(reviews, 'Client testimonials will be added here as they are shared with permission.'); const faq = $('faq-list'); faq.replaceChildren(); data.faqs.forEach(v => { const d = el('details'); d.append(el('summary', '', v.question), el('p', '', v.answer)); faq.append(d); }); renderGallery(); renderMedia();
}
function renderGallery() { const filters = $('filters'); filters.replaceChildren();['All', ...CATEGORIES].forEach(c => { const b = el('button', 'filter', c); b.type = 'button'; b.setAttribute('aria-pressed', String(c === category)); b.onclick = () => { category = c; shown = 12; renderGallery(); filters.querySelector('[aria-pressed=true]')?.focus(); }; filters.append(b); }); filtered = data.gallery.filter(v => category === 'All' || v.category === category); const g = $('gallery-grid'); g.replaceChildren(); filtered.slice(0, shown).forEach((v, i) => { const b = el('button', 'gallery-item'); b.type = 'button'; const p = el('div', 'photo'); photo(p, v.image, v.title); b.append(p, el('strong', '', v.title), el('small', 'muted', v.category === 'Uncategorized' ? 'Mehndi portfolio' : v.category)); b.onclick = () => openLightbox(i); g.append(b); }); if (!filtered.length) blank(g, 'No artwork has been added to this category yet.'); text('gallery-count', `${filtered.length} design${filtered.length === 1 ? '' : 's'} · Showing ${Math.min(shown, filtered.length)}`); $('more-gallery').hidden = shown >= filtered.length; }
function openLightbox(i) { if (!filtered.length) return; active = (i + filtered.length) % filtered.length; const v = filtered[active]; $('lightbox-image').replaceChildren(makeImage(v.image, v.title, true)); text('lightbox-caption', v.title + (v.description ? ' — ' + v.description : '')); if (!$('lightbox').open) $('lightbox').showModal(); }
function renderMedia() { window.renderVideoGallery(data.media); }
$('more-gallery').onclick = () => { shown += 12; renderGallery(); }; $('lightbox').querySelector('.close').onclick = () => $('lightbox').close(); $('lightbox').querySelector('.prev').onclick = () => openLightbox(active - 1); $('lightbox').querySelector('.next').onclick = () => openLightbox(active + 1); $('lightbox').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') openLightbox(active - 1); if (e.key === 'ArrowRight') openLightbox(active + 1); }); $('lightbox').addEventListener('click', e => { if (e.target === $('lightbox')) $('lightbox').close(); }); const menu = document.querySelector('.menu-toggle'); menu.onclick = () => { const open = $('nav').classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); }; $('nav').addEventListener('click', () => { $('nav').classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }); $('year').textContent = new Date().getFullYear(); const now = new Date(); $('event-date').min = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
$('booking-form').addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target); const msg = ['Hello, I would like to enquire about Mehndi.', `Name: ${f.get('name')}`, `Phone: ${f.get('phone')}`, `Service: ${f.get('service')}`, `Event date: ${f.get('date') || 'To be decided'}`, `Location: ${f.get('location') || 'To be decided'}`, `People: ${f.get('people') || 'Not specified'}`, `Details: ${f.get('message') || '—'}`].join('\n'); const wa = whatsapp(msg); if (wa) { window.open(wa, '_blank', 'noopener,noreferrer'); text('form-status', 'Review and send your message in WhatsApp.'); } else if (data.settings.email) { location.href = 'mailto:' + data.settings.email + '?subject=' + encodeURIComponent('Mehndi booking enquiry') + '&body=' + encodeURIComponent(msg); text('form-status', 'Review and send your message in your email app.'); } else { text('form-status', 'Contact details are not configured yet.'); } });
render(); (async () => { try { const db = getClient(); if (!db) return; const { data: row, error } = await db.from('site_content').select('content').eq('id', 1).maybeSingle(); if (error) throw error; if (row?.content) { data = normalizeContent(row.content); render(); } } catch (e) { console.error('Could not load published content; displaying bundled defaults.', e); } })();
